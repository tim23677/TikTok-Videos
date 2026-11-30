// Licht-Presets. Jedes Preset liefert eine Gruppe, einen Update-Hook und eine Belichtung.

import * as THREE from 'three';

function dir(color, intensity, pos, shadow = false) {
  const l = new THREE.DirectionalLight(color, intensity);
  l.position.set(...pos);
  if (shadow) {
    l.castShadow = true;
    l.shadow.mapSize.set(1024, 1024);
    const c = l.shadow.camera;
    c.left = -8;
    c.right = 8;
    c.top = 8;
    c.bottom = -8;
    c.near = 0.5;
    c.far = 30;
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.03;
    l.shadow.radius = 3;
  }
  return l;
}

const PRESETS = {
  threePoint() {
    const g = new THREE.Group();
    g.add(new THREE.HemisphereLight(0xffffff, 0x445066, 0.9));
    g.add(dir(0xfff1de, 2.3, [4, 6, 5], true));
    g.add(dir(0xaecbff, 0.9, [-5, 3, 3]));
    g.add(dir(0xffffff, 1.6, [0, 5, -6]));
    return { group: g, exposure: 1.0 };
  },
  rim() {
    const g = new THREE.Group();
    g.add(new THREE.HemisphereLight(0x6a78b0, 0x15182a, 0.5));
    g.add(dir(0xffffff, 1.0, [3, 4, 5], true));
    g.add(dir(0x00e5ff, 3.0, [-5, 3, -4]));
    g.add(dir(0xff2ea6, 3.0, [5, 3, -4]));
    return { group: g, exposure: 1.0 };
  },
  neon() {
    const g = new THREE.Group();
    g.add(new THREE.HemisphereLight(0x5b3a9a, 0x0b0620, 0.45));
    g.add(dir(0xd9ccff, 0.9, [3, 6, 5], true));
    const magenta = new THREE.PointLight(0xff2ea6, 26, 0, 2);
    magenta.position.set(-3, 2.5, 2.5);
    const cyan = new THREE.PointLight(0x00e5ff, 26, 0, 2);
    cyan.position.set(3.2, 2.2, 1.5);
    g.add(magenta, cyan);
    return {
      group: g,
      exposure: 1.05,
      update(t) {
        magenta.intensity = 26 * (1 + 0.08 * Math.sin(t * 3.1));
        cyan.intensity = 26 * (1 + 0.08 * Math.sin(t * 2.3 + 1));
      },
    };
  },
  sunset() {
    const g = new THREE.Group();
    g.add(new THREE.HemisphereLight(0xffb48a, 0x5a3b6b, 1.0));
    g.add(dir(0xff9a4d, 3.2, [6, 2.5, 3], true));
    g.add(dir(0x9a6bff, 1.4, [-4, 3, -5]));
    return { group: g, exposure: 1.0 };
  },
  noir() {
    const g = new THREE.Group();
    g.add(new THREE.HemisphereLight(0x39435c, 0x07080d, 0.35));
    g.add(dir(0xffffff, 3.6, [5, 6, 2], true));
    g.add(dir(0x4d6cff, 1.2, [-4, 2, -4]));
    return { group: g, exposure: 0.95 };
  },
};

export function createLighting(name) {
  const make = PRESETS[name];
  if (!make) throw new Error(`Unbekanntes Licht-Preset: ${name}`);
  const r = make();
  return { group: r.group, exposure: r.exposure ?? 1, update: r.update ?? (() => {}) };
}
