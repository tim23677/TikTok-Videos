// Reine Pose-Mathematik, unabhängig von Three.js (daher in Node testbar).
// Konventionen: Figur blickt nach +z. Linker Arm hängt bei -x.
//  - Arm oder Bein nach vorn schwingen = negative X-Rotation.
//  - Linken Arm seitlich heben = negative Z-Rotation, rechten = positive.
//  - Knie beugen = positive X-Rotation, Ellbogen beugen = negative X-Rotation.

import { clamp, lerp } from './util.js';

export const JOINTS = [
  'rootY', 'spineX', 'spineZ', 'headX', 'headY', 'headZ',
  'armLX', 'armLZ', 'elbowLX', 'armRX', 'armRZ', 'elbowRX',
  'legLX', 'kneeLX', 'legRX', 'kneeRX',
];

export function neutralPose() {
  const p = Object.fromEntries(JOINTS.map((j) => [j, 0]));
  p.armLZ = -0.12;
  p.armRZ = 0.12;
  p.elbowLX = -0.1;
  p.elbowRX = -0.1;
  return p;
}

const TAU = Math.PI * 2;
const S = Math.sin;
const C = Math.cos;

const ANIMS = {
  idle(t) {
    const p = neutralPose();
    p.rootY = 0.012 * S(t * 2);
    p.spineX = 0.02 * S(t * 2);
    p.headY = 0.08 * S(t * 0.8);
    p.headX = 0.02 * S(t * 1.3);
    p.armLX = 0.04 * S(t * 2);
    p.armRX = -0.04 * S(t * 2);
    return p;
  },
  walk(t) {
    const p = neutralPose();
    const ph = t * TAU * 1.0;
    p.legLX = -0.55 * S(ph);
    p.legRX = 0.55 * S(ph);
    p.kneeLX = 0.8 * Math.max(0, C(ph));
    p.kneeRX = 0.8 * Math.max(0, -C(ph));
    p.armLX = 0.5 * S(ph);
    p.armRX = -0.5 * S(ph);
    p.elbowLX = -0.3;
    p.elbowRX = -0.3;
    p.rootY = 0.04 * Math.abs(S(ph)) - 0.02;
    p.spineZ = 0.03 * S(ph);
    p.spineX = 0.05;
    p.headY = -0.03 * S(ph);
    return p;
  },
  wave(t) {
    const p = ANIMS.idle(t);
    p.armRZ = 2.55 + 0.22 * S(t * 10);
    p.elbowRX = -0.35;
    p.headZ = -0.08;
    p.headY = 0.1;
    return p;
  },
  talk(t) {
    const p = ANIMS.idle(t);
    p.headX = 0.05 * S(t * 3);
    p.headY = 0.07 * S(t * 1.7);
    p.armRX = -0.55 + 0.25 * S(t * 3.1);
    p.elbowRX = -1.0 + 0.3 * S(t * 3.1 + 1);
    p.armLX = -0.2 + 0.12 * S(t * 2.3);
    p.elbowLX = -0.6 + 0.2 * S(t * 2.3 + 2);
    p.spineX = 0.03 * S(t * 3);
    return p;
  },
  jump(t) {
    const p = neutralPose();
    const ph = ((t % 1) + 1) % 1;
    const air = 4 * ph * (1 - ph); // 0 am Boden, 1 oben
    p.rootY = 0.6 * air - 0.12 * (1 - air);
    p.kneeLX = p.kneeRX = 1.0 * (1 - air);
    p.legLX = p.legRX = -0.5 * (1 - air);
    p.armLZ = -0.2 - 2.0 * air;
    p.armRZ = 0.2 + 2.0 * air;
    p.spineX = 0.12 * (1 - air);
    return p;
  },
  celebrate(t) {
    const p = neutralPose();
    p.rootY = 0.14 * Math.abs(S(t * 6));
    p.armLZ = -2.55 + 0.15 * S(t * 12);
    p.armRZ = 2.55 - 0.15 * S(t * 12);
    p.elbowLX = p.elbowRX = -0.3;
    p.kneeLX = p.kneeRX = 0.25 * (1 - Math.abs(S(t * 6)));
    p.headX = -0.15;
    p.headZ = 0.1 * S(t * 3);
    p.spineX = -0.08;
    return p;
  },
  think(t) {
    const p = ANIMS.idle(t);
    p.armRX = -1.15;
    p.armRZ = 0.25;
    p.elbowRX = -2.1;
    p.headZ = 0.14;
    p.headX = 0.1;
    p.headY = -0.15 + 0.05 * S(t);
    p.spineZ = 0.04;
    return p;
  },
  point(t) {
    const p = ANIMS.idle(t);
    p.armRX = -1.5;
    p.armRZ = 0.08;
    p.elbowRX = -0.05;
    p.spineX = 0.04;
    p.headY = 0.1;
    return p;
  },
  shock(t) {
    const p = neutralPose();
    const tremble = 0.025 * S(t * 32);
    p.spineX = -0.15 + tremble;
    p.armLX = p.armRX = -0.9 + tremble;
    p.elbowLX = p.elbowRX = -1.3;
    p.armLZ = -0.45;
    p.armRZ = 0.45;
    p.headX = -0.18;
    p.kneeLX = p.kneeRX = 0.2;
    p.rootY = -0.03;
    return p;
  },
};

export function samplePose(anim, t) {
  const fn = ANIMS[anim];
  if (!fn) throw new Error(`Unbekannte Animation: ${anim}`);
  return fn(t);
}

export function blendPose(a, b, w) {
  const out = {};
  for (const j of JOINTS) out[j] = lerp(a[j], b[j], w);
  return out;
}

// Pose zum Zeitpunkt t aus einer Aktionsliste [{start,end,anim}].
// Zwischen zwei Aktionen wird `fade` Sekunden lang übergeblendet. Vor der
// ersten Aktion gilt idle, nach der letzten Aktion bleibt deren Animation aktiv.
export function poseAtTime(actions, t, fade = 0.25) {
  if (!actions || actions.length === 0) return samplePose('idle', t);
  let idx = -1;
  for (let i = 0; i < actions.length; i++) if (t >= actions[i].start) idx = i;
  if (idx === -1) return samplePose('idle', t);
  const cur = actions[idx];
  const curPose = samplePose(cur.anim, t - cur.start);
  const w = clamp((t - cur.start) / fade);
  if (w >= 1) return curPose;
  if (idx === 0) return blendPose(samplePose('idle', t), curPose, w);
  const prev = actions[idx - 1];
  return blendPose(samplePose(prev.anim, t - prev.start), curPose, w);
}

// Position und Blickrichtung der Figur aus den Aktionen (to: [x,z], face: Grad).
export function placementAtTime(base, actions, t) {
  let x = base.position[0];
  let z = base.position[2];
  let rotY = ((base.rotationY ?? 0) * Math.PI) / 180;
  for (const a of actions || []) {
    if (a.to) {
      const dx = a.to[0] - x;
      const dz = a.to[1] - z;
      const moves = Math.hypot(dx, dz) > 1e-6;
      if (t >= a.end) {
        x = a.to[0];
        z = a.to[1];
        if (moves) rotY = Math.atan2(dx, dz);
      } else if (t >= a.start) {
        const p = (t - a.start) / (a.end - a.start);
        if (moves) rotY = Math.atan2(dx, dz);
        x += dx * p;
        z += dz * p;
        break;
      } else {
        break;
      }
    }
    if (a.face !== undefined && t >= a.start) {
      const target = (a.face * Math.PI) / 180;
      const p = clamp((t - a.start) / 0.35);
      let d = target - rotY;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      rotY = rotY + d * p;
    }
  }
  return { x, z, rotY };
}

// Mundöffnung 0..1. Mit Hüllkurve (aus echter Audiospur) oder als Silben-Muster.
export function mouthOpen(t, speaking, envelopeValue) {
  if (envelopeValue !== undefined && envelopeValue !== null) return clamp(envelopeValue);
  if (!speaking) return 0;
  const v = Math.abs(S(t * 17.0)) * (0.55 + 0.45 * S(t * 5.3 + 1.1));
  return clamp(v * 1.1);
}

// Lidschlag: kurzer Blink etwa alle 3.1 Sekunden. Rückgabe 1 = offen, 0.1 = zu.
export function blink(t) {
  const phase = ((t % 3.1) + 3.1) % 3.1;
  return phase > 3.0 ? 0.1 : 1;
}
