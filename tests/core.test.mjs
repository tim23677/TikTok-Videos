import test from 'node:test';
import assert from 'node:assert/strict';

import { rng, clamp, lerp3, ease, smoothNoise, activeAt } from '../src/lib/util.js';
import { poseAtTime, samplePose, placementAtTime, mouthOpen, blink, JOINTS, neutralPose } from '../src/lib/poses.js';
import { resolveShotCamera, activeShot, transitionAt } from '../src/lib/cameras.js';
import { ANIMATIONS } from '../src/lib/presets.js';

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);
const staticTarget = (spec) => (Array.isArray(spec) ? spec : [0, 1, 0]);

test('rng ist deterministisch und liegt in [0,1)', () => {
  const a = rng(7);
  const b = rng(7);
  for (let i = 0; i < 100; i++) {
    const v = a();
    assert.equal(v, b());
    assert.ok(v >= 0 && v < 1);
  }
  assert.notEqual(rng(7)(), rng(8)());
});

test('Easing: Randwerte und Monotonie', () => {
  for (const fn of [ease.linear, ease.inOutCubic, ease.outCubic]) {
    near(fn(0), 0);
    near(fn(1), 1);
  }
  let prev = -1;
  for (let i = 0; i <= 20; i++) {
    const v = ease.inOutCubic(i / 20);
    assert.ok(v >= prev);
    prev = v;
  }
  near(ease.outBack(1), 1);
});

test('smoothNoise bleibt beschränkt und ist stetig', () => {
  for (let x = 0; x < 50; x += 0.37) assert.ok(Math.abs(smoothNoise(x, 3)) <= 1);
  assert.ok(Math.abs(smoothNoise(1.0001, 1) - smoothNoise(1.0, 1)) < 0.01);
});

test('activeAt findet das aktive Element', () => {
  const items = [{ start: 0, end: 1 }, { start: 2, end: 3 }];
  assert.equal(activeAt(items, 0.5).index, 0);
  assert.equal(activeAt(items, 1.5), null);
  assert.equal(activeAt(items, 2.0).index, 1);
});

test('Jede Animation liefert alle Gelenke als endliche Zahlen', () => {
  for (const anim of ANIMATIONS) {
    for (const t of [0, 0.3, 1.7, 9.9]) {
      const p = samplePose(anim, t);
      for (const j of JOINTS) assert.ok(Number.isFinite(p[j]), `${anim}.${j} bei t=${t}`);
    }
  }
  assert.throws(() => samplePose('moonwalk', 0), /Unbekannte Animation/);
});

test('poseAtTime überblendet stetig zwischen Aktionen', () => {
  const actions = [{ start: 0, end: 2, anim: 'idle' }, { start: 2, end: 4, anim: 'celebrate' }];
  const before = poseAtTime(actions, 1.999);
  const mid = poseAtTime(actions, 2.1);
  const after = poseAtTime(actions, 2.5);
  // Direkt nach dem Wechsel liegt die Pose näher an idle als später.
  const d = (p, q) => Math.abs(p.armRZ - q.armRZ);
  assert.ok(d(mid, before) < d(after, before));
  assert.deepEqual(Object.keys(mid).sort(), [...JOINTS].sort());
  assert.deepEqual(poseAtTime([], 1), samplePose('idle', 1));
});

test('placementAtTime: Laufweg, Blickrichtung und Endposition', () => {
  const base = { position: [-4, 0, 1], rotationY: 0 };
  const actions = [{ start: 1, end: 3, anim: 'walk', to: [0, 1] }];
  assert.deepEqual(Object.values(placementAtTime(base, actions, 0)).slice(0, 2), [-4, 1]);
  const half = placementAtTime(base, actions, 2);
  near(half.x, -2);
  near(half.rotY, Math.PI / 2); // Gehen nach +x = Blick nach +x
  const end = placementAtTime(base, actions, 5);
  near(end.x, 0);
  near(end.z, 1);
});

test('placementAtTime: face dreht auf dem kürzesten Weg', () => {
  const base = { position: [0, 0, 0], rotationY: 170 };
  const r = placementAtTime(base, [{ start: 0, end: 1, anim: 'idle', face: -170 }], 1);
  // 170° -> -170° sind nur 20° Differenz über die 180°-Grenze.
  const deg = (((r.rotY * 180) / Math.PI) + 360) % 360;
  near(deg, 190, 0.01);
});

test('mouthOpen: Hüllkurve gewinnt, ohne Sprecher geschlossen, Sprechmuster in [0,1]', () => {
  assert.equal(mouthOpen(1, false, 0.7), 0.7);
  assert.equal(mouthOpen(1, false, undefined), 0);
  assert.equal(mouthOpen(1, true, 5), 1);
  for (let t = 0; t < 5; t += 0.05) {
    const v = mouthOpen(t, true, undefined);
    assert.ok(v >= 0 && v <= 1);
  }
  assert.equal(blink(1), 1);
  assert.equal(blink(3.05), 0.1);
});

test('Kamera pushIn: Anfang = from, Ende = to', () => {
  const shot = { start: 0, end: 2, camera: 'pushIn', from: [0, 1, 8], to: [0, 1, 4], target: [0, 1, 0] };
  assert.deepEqual(resolveShotCamera(shot, 0, staticTarget).pos, [0, 1, 8]);
  assert.deepEqual(resolveShotCamera(shot, 2, staticTarget).pos, [0, 1, 4]);
  near(resolveShotCamera(shot, 1, staticTarget).pos[2], 6);
});

test('Kamera pushIn ohne to nähert sich dem Ziel', () => {
  const shot = { start: 0, end: 1, camera: 'pushIn', from: [0, 1, 10], target: [0, 1, 0] };
  near(resolveShotCamera(shot, 1, staticTarget).pos[2], 5.5);
});

test('Kamera orbit: Radius bleibt konstant, Winkel läuft', () => {
  const shot = { start: 0, end: 2, camera: 'orbit', from: [3, 1.5, 4], target: [0, 1, 0], degrees: 90, ease: 'linear' };
  for (const t of [0, 0.5, 1, 1.5, 2]) {
    const p = resolveShotCamera(shot, t, staticTarget).pos;
    near(Math.hypot(p[0], p[2]), 5, 1e-9);
  }
  const end = resolveShotCamera(shot, 2, staticTarget).pos;
  const start = resolveShotCamera(shot, 0, staticTarget).pos;
  assert.notDeepEqual(start, end);
});

test('Kamera shake ist deterministisch und klein; ohne shake keine Abweichung', () => {
  const base = { start: 0, end: 2, camera: 'static', from: [0, 1, 5], target: [0, 1, 0] };
  const a = resolveShotCamera({ ...base, shake: 1 }, 0.7, staticTarget).pos;
  const b = resolveShotCamera({ ...base, shake: 1 }, 0.7, staticTarget).pos;
  assert.deepEqual(a, b);
  const deviation = Math.hypot(a[0] - 0, a[1] - 1, a[2] - 5);
  assert.ok(deviation > 0, 'shake bewegt die Kamera');
  assert.ok(deviation < 0.1, `shake ist klein (${deviation})`);
  assert.deepEqual(resolveShotCamera(base, 0.7, staticTarget).pos, [0, 1, 5]);
});

test('Kamera: unbekanntes Preset wirft, Ziel kann eine Funktion der Zeit sein', () => {
  assert.throws(() => resolveShotCamera({ start: 0, end: 1, camera: 'fliegen' }, 0, staticTarget), /Unbekanntes Kamera-Preset/);
  const follow = (spec, t) => [t, 1, 0];
  const cam = resolveShotCamera({ start: 0, end: 4, camera: 'static', from: [0, 1, 5], target: 'x' }, 3, follow);
  assert.deepEqual(cam.target, [3, 1, 0]);
});

test('activeShot und transitionAt', () => {
  const shots = [{ start: 0, end: 2 }, { start: 2, end: 4, transition: 'fade' }, { start: 4, end: 6, transition: 'cut' }];
  assert.equal(activeShot(shots, 1.9), shots[0]);
  assert.equal(activeShot(shots, 2), shots[1]);
  assert.equal(activeShot(shots, 99), shots[2]);
  near(transitionAt(shots, 2).alpha, 1); // Schnitt im Maximum der Blende
  assert.equal(transitionAt(shots, 3), null);
  assert.equal(transitionAt(shots, 4), null); // cut hat keine Blende
});

test('neutralPose und lerp3 Grundlagen', () => {
  assert.equal(Object.keys(neutralPose()).length, JOINTS.length);
  assert.deepEqual(lerp3([0, 0, 0], [2, 4, 6], 0.5), [1, 2, 3]);
  assert.equal(clamp(5, 0, 1), 1);
});
