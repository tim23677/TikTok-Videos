// Kleine, reine Hilfsfunktionen. Kein Math.random: alle Szenen müssen deterministisch sein.

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const deg = (d) => (d * Math.PI) / 180;

export const ease = {
  linear: (t) => t,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  outBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
};

// Mulberry32: kleiner, schneller, seedbarer Zufallsgenerator.
export function rng(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Glattes, deterministisches Pseudo-Rauschen (Summe von Sinus-Schwingungen), Betrag < 1.
export function smoothNoise(x, seed = 0) {
  return (
    Math.sin(x * 1.0 + seed * 12.9898) * 0.5 +
    Math.sin(x * 2.3 + seed * 78.233 + 1.7) * 0.3 +
    Math.sin(x * 4.1 + seed * 37.719 + 4.2) * 0.2
  );
}

// Aktives Element einer Liste mit {start,end} zum Zeitpunkt t.
export function activeAt(items, t) {
  for (let i = 0; i < items.length; i++) {
    if (t >= items[i].start && t < items[i].end) return { item: items[i], index: i };
  }
  return null;
}
