import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { composeScene, validateStory, estimateSeconds, hashString, WORDS_PER_SECOND } from '../src/render/compose.mjs';
import { validateScene, normalizeScene } from '../src/render/scene.mjs';
import { lintRetention } from '../src/qc/retention.mjs';
import { makeSfx, renderSfxTrack, writeWav, SAMPLE_RATE } from '../src/render/sfx.mjs';
import { chooseWorkers } from '../src/render/render.mjs';
import { parseTrendsRss, parseWikiTop, parseOnThisDay, decodeXml } from '../scripts/trends.mjs';
import { SFX_TYPES, LIMITS } from '../src/lib/presets.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ---------- Hilfsdaten ----------

const EMOTIONS = ['talk', 'point', 'think', 'shock', 'talk', 'wave', 'talk', 'think', 'point', 'talk', 'shock', 'talk', 'celebrate', 'talk', 'point', 'talk'];

function fakeStory(overrides = {}) {
  return {
    title: 'Testgeschichte',
    idea: { topic: 'Test', sources: ['https://example.org/a', 'https://example.org/b'] },
    hook: { text: 'Das Feuer war nicht das Problem.', formula: 'Widerspruch' },
    setting: { environment: 'studio', lighting: 'threePoint', music: 'neon-pulse', ambient: 'embers' },
    characters: [
      { id: 'robo', preset: 'robo', voice: 'de-DE-ChristophNeural' },
      { id: 'kid', preset: 'kid', voice: 'de-DE-TanjaNeural', pitch: '+15Hz' },
    ],
    beats: EMOTIONS.map((emotion, i) => ({
      speaker: i % 3 === 2 ? 'kid' : 'robo',
      text: `Das ist Satz Nummer ${i} und er ist kurz.`,
      emotion,
      ...(i === 3 ? { cue: 'flash', reaction: { kid: 'shock' } } : {}),
      ...(i === 12 ? { cue: 'confetti', chapter: true } : {}),
      ...(i === 6 ? { chapter: true } : {}),
    })),
    meta: { loop: true, cta: 'Was denkst du?' },
    ...overrides,
  };
}

function fakeTts(story, { beatLength = 3.9, step = 4.4, tail = 1.2 } = {}) {
  const beats = story.beats.map((b, i) => ({ index: i, speaker: b.speaker, start: Math.round((0.3 + i * step) * 1000) / 1000, end: Math.round((0.3 + i * step + beatLength) * 1000) / 1000, text: b.text }));
  const captions = [];
  beats.forEach((b, i) => {
    const mid = (b.start + b.end) / 2;
    captions.push({ start: b.start, end: mid - 0.02, text: 'Erste Hälfte', beat: i, speaker: b.speaker, words: [{ start: b.start, end: mid - 0.02, text: 'Erste' }] });
    captions.push({ start: mid, end: b.end, text: 'Zweite Hälfte', beat: i, speaker: b.speaker, words: [{ start: mid, end: b.end, text: 'Zweite' }] });
  });
  return { duration: Math.round((beats[beats.length - 1].end + tail) * 100) / 100, beats, captions, tracks: { robo: 'audio/vo-robo.mp3', kid: 'audio/vo-kid.mp3' } };
}

// ---------- Story ----------

test('validateStory: gültige Story ohne Fehler, kaputte mit klaren Meldungen', () => {
  assert.deepEqual(validateStory(fakeStory()), []);
  const bad = fakeStory();
  bad.beats[0].emotion = 'tanzen';
  bad.beats[1].speaker = 'niemand';
  bad.beats[2].cue = 'feuerwerk';
  bad.characters[0].preset = 'drache';
  bad.setting.environment = 'mond';
  const e = validateStory(bad).join('\n');
  for (const w of ['tanzen', 'niemand', 'feuerwerk', 'drache', 'mond']) assert.match(e, new RegExp(w));
  assert.ok(validateStory({}).length > 0);
  assert.ok(validateStory(fakeStory({ beats: [] })).some((x) => x.includes('Beats')));
});

test('estimateSeconds rechnet mit der gemessenen Sprechgeschwindigkeit plus Pausen', () => {
  const story = fakeStory();
  const est = estimateSeconds(story);
  assert.equal(est.words, story.beats.reduce((n, b) => n + b.text.split(' ').length, 0));
  assert.ok(est.seconds > est.words / WORDS_PER_SECOND);
  assert.ok(est.seconds >= LIMITS.minDuration && est.seconds <= LIMITS.maxDuration, `${est.seconds}`);
});

// ---------- Komposition ----------

test('composeScene: gültige, lückenlose Szene im Längenbereich', () => {
  const story = fakeStory();
  const tts = fakeTts(story);
  const scene = composeScene(story, tts);
  const { errors } = validateScene(normalizeScene(scene));
  assert.deepEqual(errors, []);
  assert.equal(scene.duration, tts.duration);
  assert.equal(scene.shots[0].start, 0);
  assert.equal(scene.shots[scene.shots.length - 1].end, scene.duration);
  scene.shots.forEach((s, i) => {
    assert.ok(s.end > s.start, `Shot ${i} hat Länge 0`);
    if (i) assert.equal(s.start, scene.shots[i - 1].end, `Lücke vor Shot ${i}`);
  });
  assert.equal(scene.hook.text, story.hook.text);
  assert.ok(scene.hook.duration <= LIMITS.hookMaxSeconds);
  assert.equal(scene.meta.loop, true);
  assert.deepEqual(scene.audio.speakerTracks, tts.tracks);
  assert.equal(scene.audio.music, '../../assets/music/neon-pulse.mp3');
});

test('composeScene: Kamera-Abwechslung, Retention-Check besteht', () => {
  const scene = composeScene(fakeStory(), fakeTts(fakeStory()));
  let run = 1;
  for (let i = 1; i < scene.shots.length; i++) {
    run = scene.shots[i].camera === scene.shots[i - 1].camera ? run + 1 : 1;
    assert.ok(run <= 2, `Preset ${scene.shots[i].camera} dreimal hintereinander bei Shot ${i}`);
  }
  const lint = lintRetention(scene);
  assert.ok(lint.score >= 80, `Retention ${lint.score}: ${lint.findings.map((f) => f.msg).join(' | ')}`);
  assert.ok(new Set(scene.shots.map((s) => s.camera)).size >= 4, 'zu wenig verschiedene Kameras');
});

test('composeScene: Aktionen, Reaktionen, Effekte und Soundeffekte', () => {
  const story = fakeStory();
  const scene = composeScene(story, fakeTts(story));
  const robo = scene.characters.find((c) => c.id === 'robo');
  const kid = scene.characters.find((c) => c.id === 'kid');
  assert.equal(robo.position[0] < kid.position[0], true, 'zwei Figuren stehen nebeneinander');
  // Beat 3 hat die Reaktion kid: shock. Sie liegt im Zeitraum dieses Beats (Start 0.3 + 3 * 4.4 = 13.5 s).
  const shock = kid.actions.find((a) => a.anim === 'shock' && a.start < 14 && a.end > 13.5);
  assert.ok(shock, 'Reaktion shock im Zeitraum von Beat 3 fehlt');
  assert.ok(robo.actions.length > 3);
  for (const ch of scene.characters) {
    ch.actions.forEach((a, i) => {
      assert.ok(a.end > a.start);
      if (i) assert.ok(a.start >= ch.actions[i - 1].start);
    });
  }
  assert.ok(scene.particles.some((p) => p.type === 'confetti'));
  assert.ok(scene.particles.some((p) => p.type === 'embers' && p.end === scene.duration), 'Ambient fehlt');
  assert.ok(scene.shots.some((s) => s.transition === 'flash'));
  assert.ok(scene.shots.some((s) => s.transition === 'fade'));
  const times = scene.audio.sfx.map((e) => e.t);
  assert.deepEqual(times, [...times].sort((a, b) => a - b), 'SFX nicht sortiert');
  assert.ok(scene.audio.sfx.length <= 48);
  assert.ok(scene.audio.sfx.every((e) => SFX_TYPES.includes(e.type) && e.t >= 0 && e.t <= scene.duration));
  assert.ok(scene.audio.sfx.some((e) => e.type === 'riser'));
  assert.equal(scene.audio.sfx[0].type, 'hit');
});

test('composeScene ist deterministisch und hängt vom Titel ab', () => {
  const a = JSON.stringify(composeScene(fakeStory(), fakeTts(fakeStory())));
  const b = JSON.stringify(composeScene(fakeStory(), fakeTts(fakeStory())));
  assert.equal(a, b);
  const other = JSON.stringify(composeScene(fakeStory({ title: 'Ganz andere Geschichte' }), fakeTts(fakeStory())));
  assert.notEqual(a, other);
  assert.notEqual(hashString('a'), hashString('b'));
});

test('composeScene: Längenfehler mit Hilfetext, Ausnahme mit allowLength, Beat-Anzahl wird geprüft', () => {
  const story = fakeStory();
  const short = fakeTts(story, { step: 1.5, beatLength: 1.2, tail: 1 });
  assert.throws(() => composeScene(story, short), /Beats ergänzen oder verlängern/);
  const long = fakeTts(story, { step: 8, beatLength: 7.5 });
  assert.throws(() => composeScene(story, long), /Beats kürzen/);
  assert.doesNotThrow(() => composeScene(story, short, { allowLength: true }));
  const wrong = fakeTts(story);
  wrong.beats.pop();
  assert.throws(() => composeScene(story, wrong), /passt nicht zur story\.json/);
  assert.throws(() => composeScene({ ...story, beats: [] }, fakeTts(story)), /ungültig/);
});

test('composeScene: Bewegung (move) setzt to und Laufanimation', () => {
  const story = fakeStory();
  story.beats[4].move = { id: 'kid', to: [0.5, 1.2] };
  const scene = composeScene(story, fakeTts(story));
  const kid = scene.characters.find((c) => c.id === 'kid');
  const walk = kid.actions.find((a) => a.to);
  assert.ok(walk && walk.anim === 'walk');
  assert.deepEqual(walk.to, [0.5, 1.2]);
  assert.deepEqual(validateScene(normalizeScene(scene)).errors, []);
});

test('composeScene: eine Figur steht mittig, drei Figuren werden verteilt', () => {
  const one = fakeStory({ characters: [{ id: 'robo', preset: 'robo' }] });
  one.beats.forEach((b) => { b.speaker = 'robo'; delete b.reaction; });
  const s1 = composeScene(one, { ...fakeTts(one), tracks: {} });
  assert.deepEqual(s1.characters[0].position, [0, 0, 0]);
  assert.equal(s1.audio.speakerTracks, undefined);
  const three = fakeStory({ characters: [{ id: 'a', preset: 'robo' }, { id: 'b', preset: 'kid' }, { id: 'c', preset: 'hero' }] });
  three.beats.forEach((b, i) => { b.speaker = ['a', 'b', 'c'][i % 3]; delete b.reaction; });
  const s3 = composeScene(three, { ...fakeTts(three), tracks: {} });
  assert.equal(new Set(s3.characters.map((c) => c.position[0])).size, 3);
});

// ---------- Retention ----------

function goodScene() {
  return normalizeScene({
    duration: 72,
    hook: { text: 'Kurzer Hook hier', duration: 2 },
    shots: Array.from({ length: 20 }, (_, i) => ({ start: i * 3.6, end: (i + 1) * 3.6, camera: ['closeUp', 'orbit', 'dolly', 'pushIn'][i % 4] })),
    captions: [{ start: 0.2, end: 36, text: 'a' }, { start: 36.5, end: 71, text: 'b' }],
    audio: { voiceover: 'x.mp3' },
    meta: { loop: true },
  });
}

test('lintRetention: gute Szene bekommt volle Punktzahl, schlechte wird bestraft', () => {
  const good = lintRetention(goodScene());
  assert.equal(good.score, 100, JSON.stringify(good.findings));
  assert.ok(good.pass);
  const bad = goodScene();
  delete bad.hook;
  bad.shots = [{ start: 0, end: 36, camera: 'static' }, { start: 36, end: 72, camera: 'static' }];
  bad.captions = [{ start: 0, end: 5, text: 'x' }];
  bad.audio = {};
  bad.meta = {};
  const r = lintRetention(bad);
  assert.ok(!r.pass);
  assert.ok(r.score < 50, `${r.score}`);
  const ids = r.findings.map((f) => f.id);
  for (const id of ['hook', 'avg-shot', 'long-shot', 'cut-rate', 'caption-coverage', 'dead-air', 'voiceover', 'loop']) assert.ok(ids.includes(id), `${id} fehlt in ${ids}`);
});

test('lintRetention: Kamera-Wiederholung, lange Hook-Wörter, Länge außerhalb', () => {
  const s = goodScene();
  s.shots.forEach((x) => { x.camera = 'static'; });
  s.hook.text = 'eins zwei drei vier fünf sechs sieben acht neun zehn elf';
  s.duration = 30;
  const ids = lintRetention(s).findings.map((f) => f.id);
  assert.ok(ids.includes('camera-variety'));
  assert.ok(ids.includes('hook-words'));
  assert.ok(ids.includes('duration'));
  const override = goodScene();
  override.duration = 30;
  override.qc = { min: 20, max: 45 };
  assert.ok(!lintRetention(override).findings.some((f) => f.id === 'duration'));
});

// ---------- Soundeffekte ----------

test('Soundeffekte: alle Typen endlich, im Pegel begrenzt, nicht stumm', () => {
  for (const type of SFX_TYPES) {
    const b = makeSfx(type);
    let peak = 0;
    for (const v of b) {
      assert.ok(Number.isFinite(v), `${type} enthält NaN`);
      peak = Math.max(peak, Math.abs(v));
    }
    assert.ok(peak > 0.2, `${type} ist fast stumm`);
    assert.ok(peak <= 1.05, `${type} übersteuert (${peak})`);
  }
  assert.throws(() => makeSfx('laser'), /Unbekannter Soundeffekt/);
});

test('renderSfxTrack setzt Effekte sample-genau und begrenzt weich', () => {
  const track = renderSfxTrack([{ t: 1, type: 'pop', gain: 1 }], 3);
  assert.equal(track.length, 3 * SAMPLE_RATE);
  const before = track.slice(0, SAMPLE_RATE - 1).every((v) => v === 0);
  assert.ok(before, 'vor dem Einsatz muss Stille sein');
  assert.ok(track.slice(SAMPLE_RATE, SAMPLE_RATE + 2000).some((v) => Math.abs(v) > 0.1));
  const loud = renderSfxTrack([{ t: 0, type: 'hit', gain: 5 }, { t: 0, type: 'hit', gain: 5 }], 1);
  assert.ok(loud.every((v) => Math.abs(v) <= 1));
  // Ereignis hinter dem Ende wird nicht geschrieben und wirft nicht
  assert.doesNotThrow(() => renderSfxTrack([{ t: 99, type: 'ding' }], 2));
});

test('writeWav schreibt einen gültigen WAV-Kopf', () => {
  const file = path.join(ROOT, 'output', `test-${process.pid}.wav`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeWav(file, new Float32Array([0, 0.5, -0.5, 1]));
  const buf = fs.readFileSync(file);
  fs.rmSync(file);
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buf.toString('ascii', 8, 12), 'WAVE');
  assert.equal(buf.readUInt32LE(24), SAMPLE_RATE);
  assert.equal(buf.readUInt32LE(40), 8);
  assert.equal(buf.length, 44 + 8);
});

// ---------- Render-Optionen und Trends ----------

test('chooseWorkers: Standard 1, ausdrücklich begrenzt auf die Bildzahl', () => {
  assert.equal(chooseWorkers(undefined, 3000), 1);
  assert.equal(chooseWorkers('4', 3000), 4);
  assert.equal(chooseWorkers('9', 3), 3);
  assert.equal(chooseWorkers('0', 100), 1);
  assert.equal(chooseWorkers('abc', 100), 1);
});

test('Trend-Parser: Google-Trends-RSS, Wikipedia, "An diesem Tag"', () => {
  const xml = `<rss><channel>
    <item><title>gta 6 update</title><ht:approx_traffic>2000+</ht:approx_traffic>
      <ht:news_item><ht:news_item_title>GTA 6: Neues Update &amp; mehr</ht:news_item_title></ht:news_item></item>
    <item><title><![CDATA[Biontech & Co]]></title></item>
    <item><title></title></item></channel></rss>`;
  const items = parseTrendsRss(xml);
  assert.equal(items.length, 2);
  assert.equal(items[0].traffic, '2000+');
  assert.equal(items[0].news[0], 'GTA 6: Neues Update & mehr');
  assert.equal(items[1].title, 'Biontech & Co');
  assert.equal(decodeXml('a &lt;b&gt; &quot;c&quot;'), 'a <b> "c"');

  const wiki = parseWikiTop({ items: [{ articles: [{ article: 'Hauptseite', views: 9 }, { article: 'Spezial:Suche', views: 8 }, { article: 'Elvis_Presley', views: 7 }, { article: 'Wikipedia:Hilfe', views: 6 }] }] });
  assert.deepEqual(wiki, [{ title: 'Elvis Presley', views: 7 }]);
  assert.deepEqual(parseWikiTop({}), []);

  const otd = parseOnThisDay({ selected: [{ year: 1676, text: 'Feuerkasse gegründet.', pages: [{ normalizedtitle: 'Hamburger Feuerkasse' }, { title: 'Feuer' }, { title: 'drittes' }] }] });
  assert.deepEqual(otd, [{ year: 1676, text: 'Feuerkasse gegründet.', pages: ['Hamburger Feuerkasse', 'Feuer'] }]);
});

// ---------- Vollständigkeit von Agenten, Skills und Konfiguration ----------

const AGENTS = ['trend-scout', 'viral-strategist', 'story-writer', 'scene-director', 'viral-critic', 'fact-checker', 'qc-reviewer', 'publisher-copywriter'];

test('Agenten: Datei, Frontmatter und Aufruf im Workflow-Skill vorhanden', () => {
  const workflow = fs.readFileSync(path.join(ROOT, '.claude/skills/neues-video/SKILL.md'), 'utf8');
  for (const name of AGENTS) {
    const file = path.join(ROOT, '.claude/agents', `${name}.md`);
    assert.ok(fs.existsSync(file), `${name}.md fehlt`);
    const text = fs.readFileSync(file, 'utf8');
    const fm = text.match(/^---\r?\nname: (.+)\r?\ndescription: (.+)\r?\n---/);
    assert.ok(fm, `${name}: Frontmatter fehlerhaft`);
    assert.equal(fm[1].trim(), name);
    assert.ok(fm[2].length > 40, `${name}: Beschreibung zu kurz`);
    assert.ok(workflow.includes(`\`${name}\``), `${name} wird im Skill neues-video nicht aufgerufen`);
  }
});

test('Skills und Dateien, auf die Agenten und Workflow verweisen, existieren', () => {
  const used = ['viral-tiktok-content', 'tt-trend-mapper', 'trend-jacking', 'idea-generation-and-ideation', 'content-research-and-sourcing', 'audience-research',
    'tt-hook-scripter', 'hook-writer', 'viral-reverse-engineering', 'scripting-and-storyboarding', 'tiktok-script', 'short-form-video-script', 'tt-humanizer',
    'video-moodboard', 'video-design', 'title-design', 'media-judge', 'platform-specs-and-validation', 'tt-caption-writer', 'hashtag-strategy', 'tt-profile-optimizer',
    'upload-post', '3d-pipeline', 'neues-video'];
  for (const s of used) assert.ok(fs.existsSync(path.join(ROOT, '.claude/skills', s, 'SKILL.md')), `Skill ${s} fehlt`);
  for (const f of ['channel.json', 'ideas/log.json', 'docs/VIRAL-PLAYBOOK.md', 'docs/WORKFLOW.md', 'docs/3D-PIPELINE.md', 'docs/SKILL-MAP.md', '.claude/commands/neues-video.md']) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} fehlt`);
  }
  // Jeder in den Agenten genannte npm-Befehl existiert in package.json
  const scripts = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).scripts;
  const text = AGENTS.map((a) => fs.readFileSync(path.join(ROOT, '.claude/agents', `${a}.md`), 'utf8')).join('\n') + fs.readFileSync(path.join(ROOT, '.claude/skills/neues-video/SKILL.md'), 'utf8');
  for (const m of text.matchAll(/npm run ([a-z-]+)/g)) assert.ok(scripts[m[1]], `npm run ${m[1]} existiert nicht`);
});

test('channel.json, Musik und Stimmen sind konsistent', () => {
  const channel = JSON.parse(fs.readFileSync(path.join(ROOT, 'channel.json'), 'utf8'));
  assert.equal(channel.length.minSeconds, LIMITS.minDuration);
  assert.equal(channel.length.maxSeconds, LIMITS.maxDuration);
  for (const m of channel.visual.music) assert.ok(fs.existsSync(path.join(ROOT, 'assets/music', `${m}.mp3`)), `Musik ${m} fehlt`);
  for (const c of channel.cast) assert.ok(c.voice && c.preset, `${c.id}: Stimme oder Preset fehlt`);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(ROOT, 'ideas/log.json'), 'utf8')).constructor, Array);
});

test('Einstellungen und GitHub-Action: Hook, Auslöser und Marker vorhanden', () => {
  const settings = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude/settings.json'), 'utf8'));
  assert.ok(settings.hooks.SessionStart[0].hooks[0].command.includes('cloud-setup.sh'));
  assert.ok(fs.existsSync(path.join(ROOT, 'scripts/cloud-setup.sh')));
  const wf = fs.readFileSync(path.join(ROOT, '.github/workflows/video-bauen.yml'), 'utf8');
  for (const needle of ['workflow_dispatch', 'render.request', 'contents: write', 'npm run build-video', '--software', 'videos/']) assert.ok(wf.includes(needle), `${needle} fehlt im Workflow`);
});
