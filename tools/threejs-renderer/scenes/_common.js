// Gemeinsame Hilfen für alle Szenen: deterministischer Zufall, Beschriftung als Sprite, Standard-Renderer.
import * as THREE from 'three';
export const q = new URLSearchParams(location.search);
export const W = +q.get('w'), H = +q.get('h');
export function rnd(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
export function makeRenderer() {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(W, H); r.setPixelRatio(1); document.body.appendChild(r.domElement); return r;
}
// Beschriftung liegt im oberen Drittel, innerhalb der Sicherheitszone (y 288 bis 1248 bei 1920 Pixeln Höhe).
export function label(text, scene, camera, color = '#ffffff', yFrac = 0.22) {
  if (!text) return null;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  g.font = 'bold 120px DejaVu Sans, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 120; while (g.measureText(text.toUpperCase()).width > 960 && size > 48) { size -= 6; g.font = `bold ${size}px DejaVu Sans, sans-serif`; }
  g.lineWidth = 14; g.strokeStyle = '#000'; g.strokeText(text.toUpperCase(), 512, 128); g.fillStyle = color; g.fillText(text.toUpperCase(), 512, 128);
  const tex = new THREE.CanvasTexture(c); const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  m.renderOrder = 10; m.userData.yFrac = yFrac; camera.add(m); scene.add(camera);
  const place = () => { const d = 3, hh = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); const ww = hh * camera.aspect; m.scale.set(ww * 0.85, ww * 0.85 / 4, 1); m.position.set(0, hh * (0.5 - yFrac), -d); };
  place(); return m;
}
