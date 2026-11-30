import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { normalizeScene, validateScene, loadScene } from '../src/render/scene.mjs';
import { parseBlackdetect, parseFreezedetect, parseFps, evaluate } from '../src/qc/qc.mjs';
import { parseLoudnormJson } from '../src/render/ffmpeg.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXAMPLE = path.join(ROOT, 'projects/2026-11-30-beispiel-neon-roboter/scene.json');

function goodScene() {
  return normalizeScene({
    duration: 24,
    environment: 'studio',
    lighting: 'threePoint',
    hook: { text: 'Hallo', duration: 2 },
    characters: [{ id: 'a', preset: 'hero', position: [0, 0, 0], actions: [{ start: 0, end: 5, anim: 'wave' }] }],
    shots: [{ start: 0, end: 12, camera: 'pushIn', target: 'a' }, { start: 12, end: 24, camera: 'orbit', target: 'a' }],
    captions: [{ start: 0, end: 2, text: 'Eins', speaker: 'a' }, { start: 2.5, end: 4, text: 'Zwei' }],
    audio: { musicVolume: 0.2 },
  });
}
const errs = (scene) => validateScene(scene).errors;

test('Beispielprojekt ist gültig und lädt Untertitel aus Datei', () => {
  const { scene, baseDir } = loadScene(EXAMPLE);
  const { errors, warnings } = validateScene(scene, { baseDir });
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
  assert.ok(Array.isArray(scene.captions) && scene.captions.length >= 5);
  assert.ok(scene.captions[0].words.length > 0);
});

test('gültige Szene hat keine Fehler', () => {
  assert.deepEqual(errs(goodScene()), []);
});

test('Hook fehlt: Warnung, kein Fehler', () => {
  const s = goodScene();
  delete s.hook;
  const r = validateScene(s);
  assert.equal(r.errors.length, 0);
  assert.ok(r.warnings.some((w) => w.includes('hook')));
});

test('Länge außerhalb 20-45 s warnt', () => {
  const s = goodScene();
  s.duration = 10;
  s.shots = [{ start: 0, end: 10, camera: 'static' }];
  assert.ok(validateScene(s).warnings.some((w) => w.includes('außerhalb')));
});

test('Lücke zwischen Shots, falscher Start und zu frühes Ende sind Fehler', () => {
  const gap = goodScene();
  gap.shots[1].start = 13;
  assert.ok(errs(gap).some((e) => e.includes('Lücke')));
  const late = goodScene();
  late.shots[0].start = 1;
  assert.ok(errs(late).some((e) => e.includes('bei 0 beginnen')));
  const short = goodScene();
  short.shots[1].end = 20;
  assert.ok(errs(short).some((e) => e.includes('enden bei')));
});

test('unbekannte Namen werden mit Liste der erlaubten Werte gemeldet', () => {
  const s = goodScene();
  s.environment = 'mond';
  s.lighting = 'disco';
  s.characters[0].preset = 'drache';
  s.characters[0].actions[0].anim = 'moonwalk';
  s.shots[0].camera = 'fliegen';
  s.shots[0].transition = 'wirbel';
  const e = errs(s).join('\n');
  for (const word of ['mond', 'disco', 'drache', 'moonwalk', 'fliegen', 'wirbel']) assert.match(e, new RegExp(word));
  assert.match(e, /Erlaubt:/);
});

test('Referenzen auf Figuren werden geprüft', () => {
  const s = goodScene();
  s.shots[0].target = 'niemand';
  s.captions[0].speaker = 'niemand';
  s.audio.voiceoverSpeaker = 'niemand';
  const e = errs(s);
  assert.equal(e.filter((x) => x.includes('niemand')).length, 3);
});

test('Untertitel: Überlappung ist Fehler, zu langer Text eine Warnung', () => {
  const s = goodScene();
  s.captions[1].start = 1.5;
  assert.ok(errs(s).some((e) => e.includes('überlappt')));
  const long = goodScene();
  long.captions[0].text = 'x'.repeat(120);
  assert.ok(validateScene(long).warnings.some((w) => w.includes('Zeichen')));
});

test('doppelte Figuren-IDs, ungültige Zeiten und fehlende Audiodatei', () => {
  const s = goodScene();
  s.characters.push({ id: 'a', preset: 'robo', position: [1, 0, 0], actions: [{ start: 3, end: 2, anim: 'idle' }] });
  const e = errs(s).join('\n');
  assert.match(e, /doppelt/);
  assert.match(e, /start\/end ungültig/);
  const withAudio = goodScene();
  withAudio.audio.voiceover = 'gibt-es-nicht.mp3';
  assert.ok(validateScene(withAudio, { baseDir: ROOT }).errors.some((x) => x.includes('nicht gefunden')));
});

test('normalizeScene setzt Standardwerte und verändert die Eingabe nicht', () => {
  const raw = { duration: 5 };
  const s = normalizeScene(raw);
  assert.equal(s.width, 1080);
  assert.equal(s.height, 1920);
  assert.equal(s.fps, 30);
  assert.equal(s.shots.length, 1);
  assert.equal(raw.width, undefined);
});

// ---------- QC ----------

test('QC-Parser für blackdetect, freezedetect, fps und loudnorm', () => {
  const black = parseBlackdetect('[blackdetect @ 0x1] black_start:0 black_end:0.5 black_duration:0.5\nrauschen\n[blackdetect @ 0x1] black_start:10.2 black_end:11 black_duration:0.8');
  assert.equal(black.length, 2);
  assert.equal(black[1].start, 10.2);
  const freeze = parseFreezedetect('lavfi.freezedetect.freeze_start: 0\nlavfi.freezedetect.freeze_end: 2.5\nlavfi.freezedetect.freeze_start: 20', 24);
  assert.deepEqual(freeze.map((f) => [f.start, f.end]), [[0, 2.5], [20, 24]]);
  assert.equal(parseFps('30000/1001').toFixed(2), '29.97');
  assert.equal(parseFps('30/1'), 30);
  const ln = parseLoudnormJson('Parsed_loudnorm\n{\n"input_i" : "-14.2",\n"input_tp" : "-1.5"\n}\n');
  assert.equal(ln.input_i, '-14.2');
  assert.equal(parseLoudnormJson('kein json'), null);
});

function goodMetrics() {
  return {
    video: { codec_name: 'h264', pix_fmt: 'yuv420p', width: 1080, height: 1920, avg_frame_rate: '30/1', sample_aspect_ratio: '1:1' },
    audio: { codec_name: 'aac' },
    duration: 72, sizeBytes: 5e6, black: [], freeze: [],
    loudness: { input_i: '-14.1', input_tp: '-2.0' },
    scene: null,
  };
}
const level = (checks, id) => checks.find((c) => c.id === id)?.level;

test('QC: gutes Video besteht ohne Fehler', () => {
  const checks = evaluate(goodMetrics());
  assert.equal(checks.filter((c) => c.level !== 'pass').length, 0);
});

test('QC: falsche Auflösung, fps, Codec und Länge sind FAIL', () => {
  const m = goodMetrics();
  m.video.width = 720;
  m.video.height = 1280;
  m.video.avg_frame_rate = '24/1';
  m.video.codec_name = 'hevc';
  m.duration = 12;
  m.sizeBytes = 120 * 1048576;
  const c = evaluate(m);
  for (const id of ['resolution', 'fps', 'codec', 'duration']) assert.equal(level(c, id), 'fail', id);
  assert.equal(level(evaluate(m, { min: 5, max: 20 }), 'duration'), 'pass');
  assert.equal(level(c, 'size'), 'fail', 'Datei über 95 MB muss scheitern');
  m.sizeBytes = 85 * 1048576;
  assert.equal(level(evaluate(m), 'size'), 'warn');
});

test('QC: Lautheit, stumme Tonspur, fehlendes Audio', () => {
  const quiet = goodMetrics();
  quiet.loudness.input_i = '-20';
  assert.equal(level(evaluate(quiet), 'loudness'), 'fail');
  const slightly = goodMetrics();
  slightly.loudness.input_i = '-16.5';
  assert.equal(level(evaluate(slightly), 'loudness'), 'warn');
  const silent = goodMetrics();
  silent.loudness.input_i = '-inf';
  assert.equal(level(evaluate(silent), 'loudness'), 'warn');
  const peak = goodMetrics();
  peak.loudness.input_tp = '0.1';
  assert.equal(level(evaluate(peak), 'truepeak'), 'warn');
  const none = goodMetrics();
  none.audio = null;
  assert.equal(level(evaluate(none), 'audio'), 'fail');
});

test('QC: schwarzer Hook ist FAIL, Ein-/Ausblendung ist erlaubt, Stillstand im Hook warnt', () => {
  const blackHook = goodMetrics();
  blackHook.black = [{ start: 0.5, end: 1.5, duration: 1 }];
  assert.equal(level(evaluate(blackHook), 'hook-black'), 'fail');
  const fadeOut = goodMetrics();
  fadeOut.black = [{ start: 71.6, end: 72, duration: 0.4 }];
  const c = evaluate(fadeOut);
  assert.equal(level(c, 'hook-black'), 'pass');
  assert.equal(level(c, 'black'), undefined);
  const mid = goodMetrics();
  mid.black = [{ start: 10, end: 11, duration: 1 }];
  assert.equal(level(evaluate(mid), 'black'), 'warn');
  const frozen = goodMetrics();
  frozen.freeze = [{ start: 0, end: 2, duration: 2 }];
  assert.equal(level(evaluate(frozen), 'hook-motion'), 'warn');
});

test('QC: Szenen-Abgleich prüft Hook, Länge und Untertitel', () => {
  const m = goodMetrics();
  m.scene = { hook: { text: 'x', duration: 4 }, duration: 30, captions: [] };
  const c = evaluate(m);
  assert.equal(level(c, 'scene-hook-len'), 'warn');
  assert.equal(level(c, 'scene-duration'), 'warn');
  assert.equal(level(c, 'captions'), 'warn');
});
