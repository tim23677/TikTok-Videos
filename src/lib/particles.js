// Deterministische Partikel: Position ist eine reine Funktion der Zeit (kein Simulationszustand).

import * as THREE from 'three';
import { rng } from './util.js';

const PALETTE = ['#ff3c7e', '#ffd23f', '#00e5ff', '#7cf29a', '#9a6bff', '#ffffff'];
const dummy = new THREE.Object3D();
const color = new THREE.Color();

const DEFAULTS = {
  confetti: { count: 160, life: 3.2, burst: true },
  sparkles: { count: 90, life: 1.3, burst: true },
  snow: { count: 260, life: 9, burst: false },
  embers: { count: 120, life: 4, burst: false },
};

/** @param spec {type,start,end,origin:[x,y,z],count,seed} */
export function createParticles(spec) {
  const d = DEFAULTS[spec.type];
  if (!d) throw new Error(`Unbekannter Partikeltyp: ${spec.type}`);
  const count = spec.count ?? d.count;
  const life = d.life;
  const origin = spec.origin ?? [0, 1.5, 0];
  const r = rng(spec.seed ?? 1234);

  const geo = spec.type === 'confetti' ? new THREE.PlaneGeometry(0.08, 0.14) : new THREE.IcosahedronGeometry(spec.type === 'snow' ? 0.035 : 0.04, 0);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, toneMapped: false, fog: false });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;

  const p = [];
  for (let i = 0; i < count; i++) {
    const u = r();
    const a = r() * Math.PI * 2;
    p.push({
      delay: d.burst ? r() * 0.15 : r() * life,
      a, u,
      vx: (r() - 0.5) * 2,
      vy: r(),
      vz: (r() - 0.5) * 2,
      spin: [r() * 10, r() * 10, r() * 10],
      x0: (r() - 0.5) * 12,
      z0: (r() - 0.5) * 12,
      phase: r() * 6.28,
    });
    const col = spec.type === 'snow' ? '#ffffff' : spec.type === 'embers' ? (r() < 0.5 ? '#ff9a3c' : '#ffd23f') : PALETTE[Math.floor(r() * PALETTE.length)];
    mesh.setColorAt(i, color.set(col));
  }
  mesh.instanceColor.needsUpdate = true;

  const start = spec.start ?? 0;
  const end = spec.end ?? start + (d.burst ? life + 0.5 : 10);

  function update(t) {
    const live = t >= start && t <= end;
    for (let i = 0; i < count; i++) {
      const q = p[i];
      let tau = t - start - q.delay;
      let vis = live && tau > 0;
      if (!d.burst) tau = ((tau % life) + life) % life;
      else if (tau > life) vis = false;
      if (!vis) {
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const k = tau / life;
      if (spec.type === 'confetti') {
        const sp = 2.4 + q.u * 3.2;
        dummy.position.set(origin[0] + Math.cos(q.a) * sp * 0.6 * tau * (1 - k * 0.4), origin[1] + (3.5 + q.vy * 4) * tau - 4.2 * tau * tau, origin[2] + Math.sin(q.a) * sp * 0.6 * tau * (1 - k * 0.4));
        dummy.rotation.set(q.spin[0] * tau, q.spin[1] * tau, q.spin[2] * tau);
        dummy.scale.setScalar(1);
      } else if (spec.type === 'sparkles') {
        const sp = 0.8 + q.u * 2.2;
        dummy.position.set(origin[0] + Math.cos(q.a) * sp * tau, origin[1] + (q.vy - 0.3) * 1.5 * tau, origin[2] + Math.sin(q.a) * sp * tau);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(Math.max(0.0001, (1 - k) * (1 + 0.6 * Math.sin(tau * 20 + q.phase))));
      } else if (spec.type === 'snow') {
        dummy.position.set(origin[0] + q.x0 + Math.sin(tau * 1.2 + q.phase) * 0.3, origin[1] + 7 - (7 + 1) * k, origin[2] + q.z0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.6 + q.u * 0.8);
      } else {
        dummy.position.set(origin[0] + q.x0 * 0.5 + Math.sin(tau * 2 + q.phase) * 0.4, origin[1] - 1.5 + tau * (0.8 + q.vy), origin[2] + q.z0 * 0.5);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(Math.max(0.0001, (1 - k) * (0.7 + q.u)));
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  update(-1);
  return { mesh, update };
}
