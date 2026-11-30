// Kamera-Presets als reine Mathematik (Arrays statt Three.js-Vektoren).

import { clamp, lerp, lerp3, deg, ease, smoothNoise } from './util.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];

/**
 * @param shot  {start,end,camera,from,to,target,fov,degrees,shake,ease,roll}
 * @param t     Zeit in Sekunden
 * @param resolveTarget  (spec, t) => [x,y,z]  (spec ist ein Array oder eine Figur-ID)
 * @returns {pos, target, fov, roll}
 */
export function resolveShotCamera(shot, t, resolveTarget) {
  const dur = Math.max(1e-6, shot.end - shot.start);
  const raw = clamp((t - shot.start) / dur);
  const easeFn = ease[shot.ease || 'inOutCubic'] || ease.inOutCubic;
  const p = easeFn(raw);
  const target = resolveTarget(shot.target ?? [0, 1.2, 0], t);
  const from = shot.from ?? [0, 1.6, 6];
  const preset = shot.camera ?? 'static';

  let pos = from;
  switch (preset) {
    case 'static':
      pos = from;
      break;
    case 'pushIn': {
      const to = shot.to ?? add(from, scale(sub(target, from), 0.45));
      pos = lerp3(from, to, p);
      break;
    }
    case 'pullOut': {
      const to = shot.to ?? add(target, scale(sub(from, target), 1.7));
      pos = lerp3(from, to, p);
      break;
    }
    case 'orbit': {
      const r = Math.hypot(from[0] - target[0], from[2] - target[2]);
      const a0 = Math.atan2(from[0] - target[0], from[2] - target[2]);
      const a = a0 + deg(shot.degrees ?? 60) * p;
      const y = lerp(from[1], shot.to ? shot.to[1] : from[1], p);
      pos = [target[0] + r * Math.sin(a), y, target[2] + r * Math.cos(a)];
      break;
    }
    case 'dolly': {
      const to = shot.to ?? add(from, [3, 0, 0]);
      pos = lerp3(from, to, p);
      break;
    }
    case 'craneUp': {
      const to = shot.to ?? add(from, [0, 2.5, 0]);
      pos = lerp3(from, to, p);
      break;
    }
    default:
      throw new Error(`Unbekanntes Kamera-Preset: ${preset}`);
  }

  // Handkamera-Wackeln für jedes Preset über shake (0..1).
  const shake = shot.shake ?? 0;
  let tgt = target;
  if (shake > 0) {
    const a = shake * 0.04;
    pos = add(pos, [a * smoothNoise(t * 1.3, 1), a * smoothNoise(t * 1.7, 2), a * smoothNoise(t * 1.1, 3)]);
    tgt = add(target, [a * 0.6 * smoothNoise(t * 1.9, 4), a * 0.6 * smoothNoise(t * 1.5, 5), 0]);
  }
  return { pos, target: tgt, fov: shot.fov ?? 40, roll: shot.roll ?? 0 };
}

export function activeShot(shots, t) {
  let found = shots[0];
  for (const s of shots) if (t >= s.start) found = s;
  return found;
}

// Überblendung am Schnitt: {kind, alpha} oder null. Der Schnitt liegt im Maximum.
export function transitionAt(shots, t) {
  for (let i = 1; i < shots.length; i++) {
    const kind = shots[i].transition ?? 'cut';
    if (kind === 'cut') continue;
    const w = kind === 'flash' ? 0.2 : 0.4;
    const d = Math.abs(t - shots[i].start);
    if (d < w / 2) return { kind, alpha: 1 - d / (w / 2) };
  }
  return null;
}
