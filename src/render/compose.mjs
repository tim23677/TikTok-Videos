// Baut aus story.json (Idee, Figuren, Beats mit Emotion) und den Sprach-Zeiten (captions.json von tts.py)
// automatisch eine vollständige scene.json: Schnittfolge mit abwechslungsreichen Kameras, Figuren-Aktionen,
// Reaktionen, Partikel, Soundeffekte und Untertitel. Rein rechnerisch und deterministisch (gleiche Eingabe,
// gleiche Szene), damit sich Ergebnisse testen und wiederholen lassen.

import { ANIMATIONS, CHARACTER_PRESETS, ENVIRONMENTS, LIGHTING, LIMITS } from '../lib/presets.js';
import { rng, clamp } from '../lib/util.js';

const CUES = ['confetti', 'sparkles', 'flash'];
const TARGET_SHOT_SECONDS = 3.0;
const MIN_SHOT_SECONDS = 1.8;
const CUT_LEAD = 0.1; // Der Schnitt kommt kurz vor dem ersten Wort des neuen Beats.

export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Prüft die Story. Gibt eine Liste verständlicher Fehler zurück. */
export function validateStory(story) {
  const errors = [];
  if (!story || typeof story !== 'object') return ['story.json ist leer oder kein Objekt.'];
  if (!story.title) errors.push('title fehlt.');
  if (!story.hook?.text) errors.push('hook.text fehlt (der Titel in den ersten 2 Sekunden).');
  const chars = story.characters || [];
  if (!chars.length) errors.push('Mindestens eine Figur in characters nötig.');
  if (chars.length > 3) errors.push('Höchstens 3 Figuren werden automatisch platziert.');
  const ids = new Set();
  for (const c of chars) {
    if (!c.id) errors.push('Eine Figur hat keine id.');
    else if (ids.has(c.id)) errors.push(`Figur "${c.id}" ist doppelt.`);
    ids.add(c.id);
    if (!CHARACTER_PRESETS[c.preset]) errors.push(`Figur "${c.id}": preset "${c.preset}" unbekannt. Erlaubt: ${Object.keys(CHARACTER_PRESETS).join(', ')}`);
  }
  const s = story.setting || {};
  if (s.environment && !ENVIRONMENTS.includes(s.environment)) errors.push(`setting.environment "${s.environment}" unbekannt. Erlaubt: ${ENVIRONMENTS.join(', ')}`);
  if (s.lighting && !LIGHTING.includes(s.lighting)) errors.push(`setting.lighting "${s.lighting}" unbekannt. Erlaubt: ${LIGHTING.join(', ')}`);
  const beats = story.beats || [];
  if (beats.length < 6) errors.push(`Nur ${beats.length} Beats. Für 60 bis 100 Sekunden braucht ein Video etwa 12 bis 30 Beats.`);
  beats.forEach((b, i) => {
    const at = `beats[${i}]`;
    if (!b.text || !b.text.trim()) errors.push(`${at}.text fehlt.`);
    if (b.speaker && !ids.has(b.speaker)) errors.push(`${at}.speaker "${b.speaker}" ist keine Figur.`);
    if (b.emotion && !ANIMATIONS.includes(b.emotion)) errors.push(`${at}.emotion "${b.emotion}" unbekannt. Erlaubt: ${ANIMATIONS.join(', ')}`);
    if (b.cue && !CUES.includes(b.cue)) errors.push(`${at}.cue "${b.cue}" unbekannt. Erlaubt: ${CUES.join(', ')}`);
    for (const [id, anim] of Object.entries(b.reaction || {})) {
      if (!ids.has(id)) errors.push(`${at}.reaction: "${id}" ist keine Figur.`);
      if (!ANIMATIONS.includes(anim)) errors.push(`${at}.reaction.${id} "${anim}" unbekannt.`);
    }
    if (b.move && (!ids.has(b.move.id) || !Array.isArray(b.move.to) || b.move.to.length !== 2)) errors.push(`${at}.move braucht { id, to: [x, z] }.`);
  });
  return errors;
}

// Gemessen mit den Standardstimmen (edge-tts, Tempo +10 %): 196 Wörter ergaben 100,7 s inklusive Pausen, also etwa 2,1 Wörter pro Sekunde reine Sprechzeit.
export const WORDS_PER_SECOND = 2.1;

/** Schätzt die Länge aus der Wortzahl, noch bevor die Sprache erzeugt wird. */
export function estimateSeconds(story, { wordsPerSecond = WORDS_PER_SECOND, gap = 0.25, lead = 0.3, tail = 1.2 } = {}) {
  const beats = story.beats || [];
  const words = beats.reduce((n, b) => n + (b.text || '').trim().split(/\s+/).filter(Boolean).length, 0);
  const pauses = beats.reduce((n, b, i) => n + (i ? b.pause ?? gap : 0), 0);
  return { words, seconds: Math.round((words / wordsPerSecond + pauses + lead + tail) * 10) / 10 };
}

function defaultHomes(count) {
  if (count === 1) return [[0, 0, 0]];
  if (count === 2) return [[-1.0, 0, 0.3], [1.0, 0, 0]];
  return [[-1.7, 0, 0.5], [0, 0, 0], [1.7, 0, 0.5]];
}

function bodyScale(c) {
  return (c.scale ?? 1) * CHARACTER_PRESETS[c.preset].bodyScale;
}

/** Kamera-Vorlagen. ctx: { home, scale, others, dir, id, mid, hasMove } */
const CAMERAS = {
  closeUp: (c) => ({ camera: 'pushIn', from: [c.home[0] + 0.5 * c.dir, 1.7 * c.scale, c.home[2] + 4.1], to: [c.home[0] + 0.2 * c.dir, 1.65 * c.scale, c.home[2] + 3.0], target: c.hasMove ? c.id : [c.home[0], 1.5 * c.scale, c.home[2]], fov: 36, shake: 0.15 }),
  medium: (c) => ({ camera: 'orbit', from: [c.home[0] + 1.6 * c.dir, 1.5 * c.scale, c.home[2] + 4.3], target: c.id, degrees: 42 * c.dir, fov: 38 }),
  wide: (c) => ({ camera: 'pullOut', from: [c.mid[0], 1.7, c.mid[2] + 7.4], to: [c.mid[0], 2.5, c.mid[2] + 10.4], target: [c.mid[0], 1.2, c.mid[2]], fov: 48 }),
  dolly: (c) => ({ camera: 'dolly', from: [c.home[0] - 2.4 * c.dir, 1.3, c.home[2] + 5.2], to: [c.home[0] + 2.4 * c.dir, 1.6, c.home[2] + 5.2], target: c.id, ease: 'linear', fov: 42, shake: 0.2 }),
  crane: (c) => ({ camera: 'craneUp', from: [c.home[0] + 0.8 * c.dir, 0.8, c.home[2] + 5.5], to: [c.home[0] + 0.4 * c.dir, 2.7, c.home[2] + 5.5], target: c.id, fov: 40 }),
  low: (c) => ({ camera: 'pushIn', from: [c.home[0] + 1.3 * c.dir, 0.45, c.home[2] + 4.0], to: [c.home[0] + 0.8 * c.dir, 0.75, c.home[2] + 3.1], target: [c.home[0], 1.6 * c.scale, c.home[2]], fov: 42, shake: 0.1 }),
  reaction: (c) => {
    const o = c.others[0] || { home: c.home, scale: c.scale, id: c.id };
    return { camera: 'pushIn', from: [o.home[0] + 0.4 * c.dir, 1.7 * o.scale, o.home[2] + 4.2], to: [o.home[0] + 0.1 * c.dir, 1.6 * o.scale, o.home[2] + 3.1], target: [o.home[0], 1.5 * o.scale, o.home[2]], fov: 36, shake: 0.25 };
  },
};

const POOLS = {
  shock: ['closeUp', 'low', 'reaction', 'dolly'],
  think: ['medium', 'closeUp', 'crane', 'low'],
  celebrate: ['wide', 'crane', 'low', 'dolly'],
  jump: ['wide', 'crane', 'low'],
  walk: ['dolly', 'wide', 'medium'],
  point: ['medium', 'closeUp', 'dolly'],
  wave: ['closeUp', 'wide', 'medium'],
  default: ['medium', 'closeUp', 'dolly', 'wide', 'crane', 'low'],
};

function pickCamera(pool, last, rand, forced) {
  if (forced && CAMERAS[forced]) return forced;
  const options = pool.filter((k) => k !== last);
  return options[Math.floor(rand() * options.length)] ?? pool[0];
}

function mergeActions(actions) {
  const out = [];
  for (const a of actions) {
    const prev = out[out.length - 1];
    if (prev && prev.anim === a.anim && !a.to && !prev.to && Math.abs(prev.end - a.start) < 1e-6) prev.end = a.end;
    else out.push({ ...a });
  }
  return out;
}

const r3 = (v) => Math.round(v * 1000) / 1000;

/**
 * @param story  Inhalt von story.json
 * @param tts    Inhalt von captions.json (duration, beats, captions, tracks)
 * @param opts   { min, max, allowLength, music } Längenbereich in Sekunden
 */
export function composeScene(story, tts, opts = {}) {
  const storyErrors = validateStory(story);
  if (storyErrors.length) throw new Error(`story.json ist ungültig:\n- ${storyErrors.join('\n- ')}`);

  const min = opts.min ?? LIMITS.minDuration;
  const max = opts.max ?? LIMITS.maxDuration;
  const duration = r3(tts.duration);
  if (!opts.allowLength && (duration < min || duration > max)) {
    const words = story.beats.reduce((n, b) => n + b.text.split(/\s+/).length, 0);
    throw new Error(`Die Sprache dauert ${duration.toFixed(0)} s (${words} Wörter), erlaubt sind ${min} bis ${max} s. ${duration < min ? 'Beats ergänzen oder verlängern' : 'Beats kürzen'}: Richtwert ${WORDS_PER_SECOND.toString().replace('.', ',')} Wörter pro Sekunde.`);
  }
  if (tts.beats.length !== story.beats.length) throw new Error(`captions.json passt nicht zur story.json (${tts.beats.length} statt ${story.beats.length} Beats). Sprache neu erzeugen.`);

  const rand = rng(hashString(story.title));
  const setting = { environment: 'studio', lighting: 'threePoint', bloom: 0.3, music: 'neon-pulse', musicVolume: 0.16, ...(story.setting || {}) };
  const homes = defaultHomes(story.characters.length);
  const chars = story.characters.map((c, i) => ({
    ...c,
    home: c.home ?? homes[i],
    dir: homes[i][0] > 0 ? -1 : 1, // Figuren links schauen nach rechts und umgekehrt
    sc: bodyScale(c),
  }));
  const byId = Object.fromEntries(chars.map((c) => [c.id, c]));
  const mid = [chars.reduce((s, c) => s + c.home[0], 0) / chars.length, 0, chars.reduce((s, c) => s + c.home[2], 0) / chars.length];

  // Zeitabschnitt je Beat: vom (leicht vorgezogenen) Start bis zum Start des nächsten Beats.
  const starts = tts.beats.map((b, i) => (i === 0 ? 0 : r3(Math.max(tts.beats[i - 1].start + 0.4, b.start - CUT_LEAD))));
  const segs = starts.map((s, i) => ({ start: s, end: i === starts.length - 1 ? duration : starts[i + 1], beat: story.beats[i], speaker: story.beats[i].speaker ?? chars[0].id }));

  // Schnittfolge
  const shots = [];
  const sfx = [{ t: 0.05, type: 'hit', gain: 0.9 }];
  const particles = [];
  let lastKind = null;
  let cutCounter = 0;
  segs.forEach((seg, i) => {
    const len = seg.end - seg.start;
    const n = Math.max(1, Math.min(Math.round(len / TARGET_SHOT_SECONDS), Math.floor(len / MIN_SHOT_SECONDS)));
    const emotion = seg.beat.emotion ?? 'talk';
    const pool = POOLS[emotion] ?? POOLS.default;
    const sp = byId[seg.speaker];
    const ctxBase = { home: sp.home, scale: sp.sc, dir: sp.dir, id: sp.id, mid, others: chars.filter((c) => c.id !== sp.id).map((c) => ({ id: c.id, home: c.home, scale: c.sc })), hasMove: !!seg.beat.move };
    for (let k = 0; k < n; k++) {
      const a = r3(seg.start + (len * k) / n);
      const b = k === n - 1 ? seg.end : r3(seg.start + (len * (k + 1)) / n);
      const isFirstShotOfVideo = i === 0 && k === 0;
      const establishing = seg.beat.chapter && k === 0; // neues Kapitel beginnt mit einer Übersicht
      let kind;
      if (isFirstShotOfVideo) kind = seg.beat.camera || 'closeUp'; // der Anfang ist immer nah und bewegt
      else if (establishing) kind = 'wide';
      else kind = pickCamera(pool, lastKind, rand, k === 0 ? seg.beat.camera : null);
      lastKind = kind;
      const shot = { start: a, end: b, ...CAMERAS[kind](ctxBase) };
      if (k === 0 && i > 0) {
        if (seg.beat.cue === 'flash') shot.transition = 'flash';
        else if (seg.beat.chapter) shot.transition = 'fade';
      }
      if (['shock', 'celebrate', 'jump'].includes(emotion) && !shot.shake) shot.shake = 0.35;
      shots.push(shot);
      cutCounter++;
      if (shot.transition) sfx.push({ t: Math.max(0.05, r3(a - 0.2)), type: 'whoosh', gain: 0.8 });
      else if (!isFirstShotOfVideo && cutCounter % 3 === 0) sfx.push({ t: Math.max(0.05, r3(a - 0.12)), type: 'whoosh', gain: 0.3 });
    }

    // Höhepunkte: Konfetti oder Funken mit Riser und Hit
    const cue = seg.beat.cue;
    if (cue === 'confetti' || cue === 'sparkles') {
      const origin = [sp.home[0], 2.2 * sp.sc, sp.home[2] + 0.3];
      particles.push({ type: cue, start: r3(seg.start), end: r3(Math.min(duration, seg.start + 4)), origin, count: cue === 'confetti' ? 180 : 80 });
      sfx.push({ t: Math.max(0.05, r3(seg.start - 1.6)), type: 'riser', gain: 0.7 }, { t: r3(seg.start), type: 'hit', gain: 0.85 }, { t: r3(seg.start + 0.1), type: 'ding', gain: 0.5 });
    } else if (cue === 'flash') {
      sfx.push({ t: Math.max(0.05, r3(seg.start - 0.2)), type: 'whoosh', gain: 0.9 }, { t: r3(seg.start), type: 'hit', gain: 0.6 });
    }
  });
  if (setting.ambient && ['embers', 'snow', 'sparkles'].includes(setting.ambient)) {
    particles.push({ type: setting.ambient, start: 0, end: duration, origin: [mid[0], 0, mid[2]], count: 80 });
  }

  // Aktionen der Figuren
  const characters = chars.map((c, idx) => {
    const actions = [];
    segs.forEach((seg) => {
      const isSpeaker = seg.speaker === c.id;
      const anim = isSpeaker ? seg.beat.emotion ?? 'talk' : seg.beat.reaction?.[c.id] ?? 'idle';
      const action = { start: r3(seg.start), end: r3(seg.end), anim };
      if (seg.beat.move?.id === c.id) {
        action.anim = 'walk';
        action.to = seg.beat.move.to;
        action.end = r3(Math.min(seg.end, seg.start + Math.max(1.5, Math.hypot(seg.beat.move.to[0] - c.home[0], seg.beat.move.to[1] - c.home[2]) / 1.4)));
        actions.push(action);
        if (action.end < seg.end) actions.push({ start: action.end, end: r3(seg.end), anim: isSpeaker ? 'talk' : 'idle' });
        return;
      }
      actions.push(action);
    });
    return {
      id: c.id, preset: c.preset, position: c.home, rotationY: c.rotationY ?? (chars.length > 1 ? 28 * c.dir : 0),
      ...(c.scale ? { scale: c.scale } : {}), ...(c.look ? { look: c.look } : {}), blinkOffset: r3(idx * 0.9 + 0.3),
      actions: mergeActions(actions),
    };
  });

  const speakers = Object.keys(tts.tracks || {});
  const sceneAudio = {
    voiceover: 'audio/vo.mp3',
    voiceoverSpeaker: speakers[0] ?? chars[0].id,
    music: `../../assets/music/${setting.music}.mp3`,
    musicVolume: setting.musicVolume,
    sfx: dedupeSfx(sfx).slice(0, 48),
    sfxVolume: 0.5,
  };
  if (speakers.length) sceneAudio.speakerTracks = tts.tracks;

  const hookDuration = r3(clamp(story.hook.duration ?? 2.0, 1, LIMITS.hookMaxSeconds));
  return {
    title: story.title,
    duration,
    environment: setting.environment,
    lighting: setting.lighting,
    bloom: setting.bloom,
    endFade: 0.6,
    style: { accent: setting.accent ?? '#ffe14d' },
    hook: { text: story.hook.text, duration: hookDuration },
    characters,
    shots,
    captions: tts.captions.map(({ start, end, text, words, speaker }) => ({ start, end, text, words, speaker })),
    particles,
    audio: sceneAudio,
    meta: { loop: !!story.meta?.loop, cta: story.meta?.cta ?? null, formula: story.hook.formula ?? null, topic: story.idea?.topic ?? story.title },
    ...(opts.min !== undefined || opts.max !== undefined ? { qc: { min, max } } : {}),
  };
}

function dedupeSfx(list) {
  const sorted = [...list].sort((a, b) => a.t - b.t);
  const out = [];
  for (const e of sorted) {
    const prev = out[out.length - 1];
    // Zwei gleiche Effekte näher als 0.4 s sind meist ein Fehler: nur den lauteren behalten.
    if (prev && prev.type === e.type && e.t - prev.t < 0.4) {
      if ((e.gain ?? 1) > (prev.gain ?? 1)) out[out.length - 1] = e;
      continue;
    }
    out.push(e);
  }
  return out;
}
