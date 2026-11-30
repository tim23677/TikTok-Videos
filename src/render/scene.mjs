// Szenen-Datei laden, mit Standardwerten ergänzen und prüfen. Reines Node, ohne Browser.

import fs from 'node:fs';
import path from 'node:path';
import {
  ENVIRONMENTS, LIGHTING, CAMERA_PRESETS, ANIMATIONS, TRANSITIONS, PARTICLE_TYPES, CHARACTER_PRESETS, LIMITS, SFX_TYPES,
} from '../lib/presets.js';

export function normalizeScene(raw) {
  const scene = JSON.parse(JSON.stringify(raw));
  scene.width ??= LIMITS.targetWidth;
  scene.height ??= LIMITS.targetHeight;
  scene.fps ??= LIMITS.targetFps;
  scene.environment ??= 'studio';
  scene.lighting ??= 'threePoint';
  scene.bloom ??= false;
  scene.characters ??= [];
  scene.captions ??= [];
  scene.particles ??= [];
  scene.audio ??= {};
  scene.shots ??= [{ start: 0, end: scene.duration ?? 1, camera: 'static', from: [0, 1.6, 6], target: [0, 1.2, 0] }];
  for (const c of scene.characters) {
    c.position ??= [0, 0, 0];
    c.actions ??= [];
  }
  return scene;
}

/** Lädt scene.json. Ist `captions` ein Text, wird er als Pfad zu einer Untertitel-Datei gelesen. */
export function loadScene(scenePath) {
  const baseDir = path.dirname(path.resolve(scenePath));
  const raw = JSON.parse(fs.readFileSync(scenePath, 'utf8'));
  if (typeof raw.captions === 'string') {
    const capPath = path.resolve(baseDir, raw.captions);
    const loaded = JSON.parse(fs.readFileSync(capPath, 'utf8'));
    raw.captions = Array.isArray(loaded) ? loaded : loaded.captions;
  }
  return { scene: normalizeScene(raw), baseDir };
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isVec = (v, n) => Array.isArray(v) && v.length === n && v.every(isNum);

export function validateScene(scene, { baseDir } = {}) {
  const errors = [];
  const warnings = [];
  const err = (m) => errors.push(m);
  const warn = (m) => warnings.push(m);

  if (!isNum(scene.duration) || scene.duration <= 0) err('duration muss eine Zahl > 0 sein (Sekunden).');
  const dur = isNum(scene.duration) ? scene.duration : 0;
  // Eine Szene darf den Längenbereich über qc.min/qc.max bewusst überschreiben (z. B. ein kurzes Beispiel).
  const minLen = scene.qc?.min ?? LIMITS.minDuration;
  const maxLen = scene.qc?.max ?? LIMITS.maxDuration;
  if (dur && (dur < minLen || dur > maxLen)) {
    warn(`duration ${dur}s liegt außerhalb ${minLen}-${maxLen}s (Zielformat).`);
  }
  if (scene.width !== LIMITS.targetWidth || scene.height !== LIMITS.targetHeight) {
    warn(`Auflösung ${scene.width}x${scene.height} weicht vom Zielformat ${LIMITS.targetWidth}x${LIMITS.targetHeight} ab.`);
  }
  if (scene.fps !== LIMITS.targetFps) warn(`fps ${scene.fps} weicht vom Zielwert ${LIMITS.targetFps} ab.`);
  if (!ENVIRONMENTS.includes(scene.environment)) err(`environment "${scene.environment}" unbekannt. Erlaubt: ${ENVIRONMENTS.join(', ')}`);
  if (!LIGHTING.includes(scene.lighting)) err(`lighting "${scene.lighting}" unbekannt. Erlaubt: ${LIGHTING.join(', ')}`);

  // Hook
  if (!scene.hook) {
    warn('Kein hook definiert. Der Hook muss in den ersten 2 Sekunden stehen.');
  } else {
    if (typeof scene.hook.text !== 'string' || !scene.hook.text.trim()) err('hook.text fehlt.');
    if (!isNum(scene.hook.duration) || scene.hook.duration <= 0) err('hook.duration muss > 0 sein.');
    else if (scene.hook.duration > LIMITS.hookMaxSeconds) warn(`hook.duration ${scene.hook.duration}s ist länger als ${LIMITS.hookMaxSeconds}s.`);
  }

  // Figuren
  const ids = new Set();
  scene.characters.forEach((c, i) => {
    const tag = `characters[${i}]`;
    if (!c.id || typeof c.id !== 'string') err(`${tag}.id fehlt.`);
    else if (ids.has(c.id)) err(`${tag}.id "${c.id}" ist doppelt.`);
    else ids.add(c.id);
    if (!CHARACTER_PRESETS[c.preset]) err(`${tag}.preset "${c.preset}" unbekannt. Erlaubt: ${Object.keys(CHARACTER_PRESETS).join(', ')}`);
    if (!isVec(c.position, 3)) err(`${tag}.position muss [x,y,z] sein.`);
    let prevStart = -Infinity;
    (c.actions || []).forEach((a, j) => {
      const at = `${tag}.actions[${j}]`;
      if (!ANIMATIONS.includes(a.anim)) err(`${at}.anim "${a.anim}" unbekannt. Erlaubt: ${ANIMATIONS.join(', ')}`);
      if (!isNum(a.start) || !isNum(a.end) || a.end <= a.start) err(`${at}: start/end ungültig.`);
      else {
        if (a.end > dur + 0.01) warn(`${at}.end liegt nach dem Ende der Szene.`);
        if (a.start < prevStart) warn(`${at}: Aktionen sollten nach start sortiert sein.`);
        prevStart = a.start;
      }
      if (a.to !== undefined && !isVec(a.to, 2)) err(`${at}.to muss [x,z] sein.`);
    });
  });

  // Kamera-Einstellungen
  const shots = [...scene.shots].sort((a, b) => a.start - b.start);
  if (!shots.length) err('Mindestens ein Shot nötig.');
  shots.forEach((s, i) => {
    const at = `shots[${i}]`;
    if (!isNum(s.start) || !isNum(s.end) || s.end <= s.start) err(`${at}: start/end ungültig.`);
    if (!CAMERA_PRESETS.includes(s.camera ?? 'static')) err(`${at}.camera "${s.camera}" unbekannt. Erlaubt: ${CAMERA_PRESETS.join(', ')}`);
    if (s.transition && !TRANSITIONS.includes(s.transition)) err(`${at}.transition "${s.transition}" unbekannt. Erlaubt: ${TRANSITIONS.join(', ')}`);
    if (typeof s.target === 'string' && !ids.has(s.target)) err(`${at}.target "${s.target}" ist keine Figur.`);
    if (s.target !== undefined && typeof s.target !== 'string' && !isVec(s.target, 3)) err(`${at}.target muss [x,y,z] oder eine Figur-ID sein.`);
    if (s.from !== undefined && !isVec(s.from, 3)) err(`${at}.from muss [x,y,z] sein.`);
    if (s.to !== undefined && !isVec(s.to, 3)) err(`${at}.to muss [x,y,z] sein.`);
    if (s.fov !== undefined && (!isNum(s.fov) || s.fov < 15 || s.fov > 100)) warn(`${at}.fov sollte zwischen 15 und 100 liegen.`);
    if (i > 0 && isNum(s.start) && isNum(shots[i - 1].end) && Math.abs(s.start - shots[i - 1].end) > 0.001) {
      err(`${at}: Lücke oder Überlappung zum vorherigen Shot (${shots[i - 1].end} -> ${s.start}).`);
    }
  });
  if (shots.length) {
    if (Math.abs(shots[0].start) > 0.001) err('Der erste Shot muss bei 0 beginnen.');
    if (dur && shots[shots.length - 1].end < dur - 0.01) err(`Die Shots enden bei ${shots[shots.length - 1].end}s, die Szene dauert ${dur}s.`);
  }

  // Untertitel
  const caps = scene.captions;
  caps.forEach((c, i) => {
    const at = `captions[${i}]`;
    if (typeof c.text !== 'string' || !c.text.trim()) err(`${at}.text fehlt.`);
    else if (c.text.length > LIMITS.captionMaxChars) warn(`${at}.text hat ${c.text.length} Zeichen (empfohlen ≤ ${LIMITS.captionMaxChars}).`);
    if (!isNum(c.start) || !isNum(c.end) || c.end <= c.start) err(`${at}: start/end ungültig.`);
    else {
      if (c.end > dur + 0.01) warn(`${at}.end liegt nach dem Ende der Szene.`);
      if (i > 0 && isNum(caps[i - 1].end) && c.start < caps[i - 1].end - 0.001) err(`${at} überlappt den vorherigen Untertitel.`);
    }
    if (c.speaker !== undefined && !ids.has(c.speaker)) err(`${at}.speaker "${c.speaker}" ist keine Figur.`);
  });

  scene.particles.forEach((p, i) => {
    if (!PARTICLE_TYPES.includes(p.type)) err(`particles[${i}].type "${p.type}" unbekannt. Erlaubt: ${PARTICLE_TYPES.join(', ')}`);
  });

  // Audio
  const a = scene.audio;
  for (const id of Object.keys(a.speakerTracks || {})) {
    if (!ids.has(id)) err(`audio.speakerTracks: "${id}" ist keine Figur.`);
  }
  for (const [i, s] of (a.sfx || []).entries()) {
    if (!SFX_TYPES.includes(s.type)) err(`audio.sfx[${i}].type "${s.type}" unbekannt. Erlaubt: ${SFX_TYPES.join(', ')}`);
    if (!isNum(s.t) || s.t < 0 || s.t > dur) err(`audio.sfx[${i}].t liegt außerhalb der Szene.`);
  }
  if (a.musicVolume !== undefined && (!isNum(a.musicVolume) || a.musicVolume < 0 || a.musicVolume > 1)) err('audio.musicVolume muss zwischen 0 und 1 liegen.');
  if (a.voiceoverSpeaker !== undefined && !ids.has(a.voiceoverSpeaker)) err(`audio.voiceoverSpeaker "${a.voiceoverSpeaker}" ist keine Figur.`);
  if (baseDir) {
    for (const key of ['voiceover', 'music']) {
      if (a[key] && !fs.existsSync(path.resolve(baseDir, a[key]))) err(`audio.${key}: Datei nicht gefunden (${a[key]}).`);
    }
    for (const [id, file] of Object.entries(a.speakerTracks || {})) {
      if (!fs.existsSync(path.resolve(baseDir, file))) err(`audio.speakerTracks.${id}: Datei nicht gefunden (${file}).`);
    }
  }
  if (!a.voiceover && !a.music) warn('Keine Audiodateien. Das Video bekommt eine stille Tonspur.');

  return { errors, warnings };
}
