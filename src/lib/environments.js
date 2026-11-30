// Prozedurale Umgebungen. Alles seedbar und ohne externe Dateien.

import * as THREE from 'three';
import { rng } from './util.js';

function canvasTexture(w, h, draw, { repeat, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.anisotropy = 4;
  return tex;
}

function skyDome(stops) {
  const tex = canvasTexture(8, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    stops.forEach(([p, col]) => g.addColorStop(p, col));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), mat);
  dome.renderOrder = -10;
  return dome;
}

function floorDisc(radius, color, { roughness = 0.5, metalness = 0.1 } = {}) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 64),
    new THREE.MeshStandardMaterial({ color, roughness, metalness }),
  );
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
}

function ring(r0, r1, color) {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(r0, r1, 64),
    new THREE.MeshBasicMaterial({ color, toneMapped: false, side: THREE.DoubleSide }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.01;
  return m;
}

const BUILDERS = {
  studio() {
    const group = new THREE.Group();
    group.add(skyDome([[0, '#1a1650'], [0.55, '#3a2f8f'], [1, '#6b4fc2']]));
    group.add(floorDisc(14, 0x2b2a63, { roughness: 0.32, metalness: 0.25 }));
    group.add(ring(2.6, 2.7, 0x7cf2ff));
    group.add(ring(5.2, 5.25, 0xff7ad9));
    const r = rng(11);
    const shapes = [];
    for (let i = 0; i < 16; i++) {
      const geo = i % 2 ? new THREE.OctahedronGeometry(0.5 + r() * 0.6) : new THREE.IcosahedronGeometry(0.4 + r() * 0.5);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        color: i % 3 === 0 ? 0xff7ad9 : 0x7cf2ff, emissive: i % 3 === 0 ? 0xff3fb4 : 0x20c8ff, emissiveIntensity: 0.55, roughness: 0.35,
      }));
      const a = r() * Math.PI * 2;
      const d = 7 + r() * 6;
      m.position.set(Math.cos(a) * d, 1 + r() * 6, -Math.abs(Math.sin(a)) * d - 4);
      m.userData.spin = 0.2 + r() * 0.5;
      m.userData.phase = r() * 6;
      m.userData.baseY = m.position.y;
      group.add(m);
      shapes.push(m);
    }
    return {
      group,
      fog: new THREE.Fog(0x2a2470, 18, 60),
      update(t) {
        for (const s of shapes) {
          s.rotation.x = t * s.userData.spin;
          s.rotation.y = t * s.userData.spin * 1.3;
          s.position.y = s.userData.baseY + Math.sin(t * 0.8 + s.userData.phase) * 0.3;
        }
      },
    };
  },

  neonCity() {
    const group = new THREE.Group();
    group.add(skyDome([[0, '#06021a'], [0.5, '#1a0838'], [0.78, '#5a1478'], [1, '#c2307e']]));

    const gridTex = canvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#120f26';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#2fe4ff';
      ctx.lineWidth = 6;
      ctx.strokeRect(0, 0, w, h);
      ctx.strokeStyle = '#a24cff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h);
      ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2);
      ctx.stroke();
    }, { repeat: [30, 40] });
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 160),
      new THREE.MeshStandardMaterial({
        color: 0xffffff, roughness: 0.55, metalness: 0.05, map: gridTex,
        emissive: 0xffffff, emissiveMap: gridTex, emissiveIntensity: 0.55,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.z = -40;
    ground.receiveShadow = true;
    group.add(ground);

    const winTextures = [1, 2, 3, 4].map((seed) => {
      const r = rng(seed * 101);
      return canvasTexture(128, 256, (ctx, w, h) => {
        ctx.fillStyle = '#080614';
        ctx.fillRect(0, 0, w, h);
        for (let y = 0; y < 32; y++) {
          for (let x = 0; x < 16; x++) {
            if (r() < 0.38) {
              const warm = r() < 0.55;
              ctx.fillStyle = warm ? '#ffd27a' : r() < 0.5 ? '#38e8ff' : '#ff4fb0';
              ctx.fillRect(x * 8 + 1, y * 8 + 1, 5, 5);
            }
          }
        }
      });
    });

    const r = rng(7);
    const signs = [];
    for (const side of [-1, 1]) {
      let z = 6;
      while (z > -90) {
        const w = 3 + r() * 3;
        const d = 3 + r() * 3;
        const h = 8 + r() * 26;
        const x = side * (5.5 + w / 2 + r() * 2.5);
        const mat = new THREE.MeshStandardMaterial({
          color: 0x14122a, roughness: 0.7, metalness: 0.2,
          map: winTextures[Math.floor(r() * 4)], emissiveMap: winTextures[Math.floor(r() * 4)],
          emissive: 0xffffff, emissiveIntensity: 0.85,
        });
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        b.position.set(x, h / 2, z - d / 2);
        b.castShadow = false;
        group.add(b);
        if (r() < 0.45) {
          const col = r() < 0.5 ? 0xff2ea6 : 0x00e5ff;
          const sign = new THREE.Mesh(
            new THREE.BoxGeometry(0.25, 1.2 + r() * 2.5, 1.2 + r() * 1.8),
            new THREE.MeshBasicMaterial({ color: col, toneMapped: false }),
          );
          sign.position.set(x - side * (w / 2 + 0.15), 3 + r() * 6, z - d / 2);
          sign.userData.phase = r() * 10;
          group.add(sign);
          signs.push(sign);
        }
        z -= d + 0.6 + r() * 1.5;
      }
    }
    return {
      group,
      fog: new THREE.FogExp2(0x2a0a45, 0.028),
      update(t) {
        for (const s of signs) {
          const flick = 0.85 + 0.15 * Math.sin(t * 7 + s.userData.phase) * (Math.sin(t * 0.9 + s.userData.phase) > 0.8 ? 3 : 1);
          s.scale.setScalar(Math.min(1, flick));
        }
      },
    };
  },

  space() {
    const group = new THREE.Group();
    group.add(skyDome([[0, '#02030c'], [0.6, '#070a22'], [1, '#150a33']]));

    const r = rng(23);
    const N = 2200;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const u = r() * 2 - 1;
      const a = r() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const rad = 80;
      pos[i * 3] = Math.cos(a) * s * rad;
      pos[i * 3 + 1] = u * rad;
      pos[i * 3 + 2] = Math.sin(a) * s * rad;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, toneMapped: false }));
    group.add(stars);

    const planetTex = canvasTexture(512, 256, (ctx, w, h) => {
      const rr = rng(5);
      for (let y = 0; y < h; y += 4) {
        const t = y / h;
        const hue = 15 + 25 * Math.sin(t * 9) + rr() * 8;
        ctx.fillStyle = `hsl(${hue}, ${55 + 20 * Math.sin(t * 5)}%, ${38 + 14 * Math.sin(t * 13)}%)`;
        ctx.fillRect(0, y, w, 4);
      }
    });
    const planet = new THREE.Mesh(new THREE.SphereGeometry(9, 48, 32), new THREE.MeshStandardMaterial({ map: planetTex, roughness: 0.9 }));
    planet.position.set(-16, 7, -34);
    const rings = new THREE.Mesh(
      new THREE.RingGeometry(12, 17, 80),
      new THREE.MeshBasicMaterial({ color: 0xd9b88c, transparent: true, opacity: 0.45, side: THREE.DoubleSide, fog: false }),
    );
    rings.position.copy(planet.position);
    rings.rotation.x = Math.PI / 2 - 0.35;
    rings.rotation.y = 0.2;
    group.add(planet, rings);

    const platform = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.6, 0.4, 48),
      new THREE.MeshStandardMaterial({ color: 0x3a4262, roughness: 0.35, metalness: 0.8 }),
    );
    platform.position.y = -0.2;
    platform.receiveShadow = true;
    group.add(platform);
    group.add(ring(3.7, 3.85, 0x00e5ff));

    const rocks = [];
    for (let i = 0; i < 14; i++) {
      const rock = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.4 + r() * 1.1, 0),
        new THREE.MeshStandardMaterial({ color: 0x6d6a78, roughness: 0.95, flatShading: true }),
      );
      const a = r() * Math.PI * 2;
      const d = 7 + r() * 14;
      rock.position.set(Math.cos(a) * d, -3 + r() * 9, -Math.abs(Math.sin(a)) * d - 3);
      rock.userData.spin = [r() * 0.4, r() * 0.4, r() * 0.4];
      rock.userData.base = rock.position.y;
      rock.userData.phase = r() * 6;
      group.add(rock);
      rocks.push(rock);
    }
    return {
      group,
      fog: null,
      update(t) {
        planet.rotation.y = t * 0.04;
        stars.rotation.y = t * 0.002;
        for (const k of rocks) {
          k.rotation.set(t * k.userData.spin[0], t * k.userData.spin[1], t * k.userData.spin[2]);
          k.position.y = k.userData.base + Math.sin(t * 0.5 + k.userData.phase) * 0.35;
        }
      },
    };
  },

  room() {
    const group = new THREE.Group();
    group.add(skyDome([[0, '#cdb8e6'], [1, '#f2dcc8']]));

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 12),
      new THREE.MeshStandardMaterial({
        color: 0xffffff, roughness: 0.6,
        map: canvasTexture(256, 256, (ctx, w, h) => {
          ctx.fillStyle = '#9a6a45';
          ctx.fillRect(0, 0, w, h);
          const rr = rng(3);
          for (let i = 0; i < 8; i++) {
            ctx.fillStyle = `hsl(28, ${40 + rr() * 15}%, ${34 + rr() * 12}%)`;
            ctx.fillRect(0, (i * h) / 8, w, h / 8 - 2);
          }
        }, { repeat: [3, 3] }),
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = -2;
    floor.receiveShadow = true;
    group.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe8dcf5, roughness: 0.95 });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), wallMat);
    back.position.set(0, 3, -5);
    back.receiveShadow = true;
    const side = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshStandardMaterial({ color: 0xd9c9ee, roughness: 0.95 }));
    side.position.set(-7, 3, -2);
    side.rotation.y = Math.PI / 2;
    side.receiveShadow = true;
    group.add(back, side);

    const win = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, toneMapped: false }));
    win.position.set(-1.2, 3.1, -4.97);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.5, 0.08), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    frame.position.set(-1.2, 3.1, -4.99);
    group.add(frame, win);

    const sofaMat = new THREE.MeshStandardMaterial({ color: 0x6a5acd, roughness: 0.85 });
    const sofa = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(3, 0.5, 1.2), sofaMat);
    seat.position.y = 0.45;
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(3, 0.9, 0.3), sofaMat);
    backrest.position.set(0, 0.95, -0.45);
    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.8, 1.2), sofaMat);
      arm.position.set(sx * 1.6, 0.6, 0);
      sofa.add(arm);
    }
    sofa.add(seat, backrest);
    sofa.position.set(2.8, 0, -3.8);
    sofa.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    group.add(sofa);

    const rug = new THREE.Mesh(new THREE.CircleGeometry(2.4, 48), new THREE.MeshStandardMaterial({ color: 0xff8fb8, roughness: 1 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.01, -1);
    rug.receiveShadow = true;
    group.add(rug);

    const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.5), new THREE.MeshStandardMaterial({ color: 0x8b5a3c }));
    shelf.position.set(-5.2, 2.3, -4.7);
    group.add(shelf);
    const rr = rng(9);
    for (let i = 0; i < 7; i++) {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.4 + rr() * 0.2, 0.3),
        new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(rr(), 0.6, 0.55) }),
      );
      book.position.set(-6.1 + i * 0.16, 2.54, -4.7);
      group.add(book);
    }
    return { group, fog: null, update() {} };
  },
};

export function createEnvironment(name) {
  const make = BUILDERS[name];
  if (!make) throw new Error(`Unbekannte Umgebung: ${name}`);
  const e = make();
  return { group: e.group, fog: e.fog ?? null, update: e.update ?? (() => {}) };
}
