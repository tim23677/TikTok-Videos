import * as THREE from 'three';

/* ---------- Konstanten (Modell: Sonne = 10 cm, 1 Einheit = 1 m) ---------- */
const W = 1080, HP = 1920, FOV = 40, TAN = Math.tan(FOV * Math.PI / 360);
const R_SUN = 0.05;
const EARTH_Y = 10.742, JUP_Y = 55.90, NEP_Y = 322.76, VOY_Y = 1860.0, PRX_Y = 2884.7e3;
const R_EARTH = 0.4575e-3, R_JUP = 5.02e-3, R_NEP = 1.77e-3, R_PRX = 7.71e-3;
const EX0 = 0.045, EY0 = 0.085, WIDE_H = 12.0, WIDE_CY = EARTH_Y / 2 + 0.146 * 12.6;

const ease = u => { u = Math.min(1, Math.max(0, u)); return u * u * u * (u * (u * 6 - 15) + 10); };
const lerp = (a, b, u) => a + (b - a) * u;
const lerpLog = (a, b, u) => a * Math.pow(b / a, u);
const f3 = u => 1 - Math.pow(1 - clamp01(u), 3);
const clamp01 = u => Math.min(1, Math.max(0, u));

/* ---------- Renderer ---------- */
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, HP, false); renderer.autoClear = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- Texturen ---------- */
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const glowTex = canvasTex(256, 256, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.12, 'rgba(255,255,255,.75)'); r.addColorStop(.35, 'rgba(255,255,255,.22)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
const ringTex = canvasTex(256, 256, (g, w, h) => { g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 7; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 12, 0, 6.2832); g.stroke(); });
const earthTex = canvasTex(1024, 512, (g, w, h) => {
  const r = rng(7); const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#dcecff'); gr.addColorStop(.1, '#0e4fb0'); gr.addColorStop(.9, '#0e4fb0'); gr.addColorStop(1, '#dcecff'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) { const x = r() * w, y = 90 + r() * 330, rad = 18 + r() * 60; g.fillStyle = r() < .62 ? '#2f8a3f' : '#9a8650'; g.beginPath(); for (let k = 0; k < 11; k++) { const a = k / 11 * 6.2832, rr = rad * (.55 + r() * .75); g.lineTo(x + Math.cos(a) * rr * 1.4, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
  g.lineCap = 'round'; for (let i = 0; i < 70; i++) { g.strokeStyle = 'rgba(255,255,255,' + (.22 + r() * .28) + ')'; g.lineWidth = 3 + r() * 7; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 40 + r() * 60, y + (r() - .5) * 40, x + 90 + r() * 120, y + (r() - .5) * 30); g.stroke(); }
});
const jupTex = canvasTex(1024, 512, (g, w, h) => {
  const r = rng(11); const cols = ['#e9d3b0', '#c79a68', '#f2e4cc', '#a8744a', '#dcbf92', '#8f5e3c', '#efe0c4'];
  let y = 0; while (y < h) { const bh = 14 + r() * 40; g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(0, y, w, bh); y += bh; }
  g.globalAlpha = .35; for (let i = 0; i < 160; i++) { g.strokeStyle = cols[Math.floor(r() * cols.length)]; g.lineWidth = 3 + r() * 9; const yy = r() * h, x = r() * w; g.beginPath(); g.moveTo(x, yy); g.bezierCurveTo(x + 40, yy - 10, x + 90, yy + 12, x + 160 + r() * 120, yy); g.stroke(); } g.globalAlpha = 1;
  g.fillStyle = '#b4452a'; g.beginPath(); g.ellipse(640, 330, 62, 34, 0, 0, 6.2832); g.fill();
});
const nepTex = canvasTex(1024, 512, (g, w, h) => {
  const r = rng(23); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a63d6'); gr.addColorStop(.5, '#2b4fc4'); gr.addColorStop(1, '#3a63d6'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.globalAlpha = .28; for (let i = 0; i < 40; i++) { g.fillStyle = r() < .5 ? '#a9c3ff' : '#1d2f8f'; g.fillRect(0, r() * h, w, 4 + r() * 18); } g.globalAlpha = .55; g.fillStyle = '#122066'; g.beginPath(); g.ellipse(300, 280, 70, 36, 0, 0, 6.2832); g.fill();
});

/* ---------- Szenen ---------- */
const starScene = new THREE.Scene(); const starCam = new THREE.PerspectiveCamera(FOV, W / HP, 0.1, 5000);
{
  const r = rng(99), N = 1400, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const th = r() * 6.2832, ph = Math.acos(2 * r() - 1); pos.set([1000 * Math.sin(ph) * Math.cos(th), 1000 * Math.cos(ph), 1000 * Math.sin(ph) * Math.sin(th)], i * 3); const b = .35 + r() * .65, t = r(); col.set([b * (t < .25 ? 1 : .85), b * .9, b * (t > .75 ? 1 : .88)], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  starScene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: .9, depthTest: false })));
}

const scene = new THREE.Scene(); const camera = new THREE.PerspectiveCamera(FOV, W / HP, 0.01, 100);
const sun = new THREE.DirectionalLight(0xfff1dd, 3.2); sun.position.set(0, -1, .35); scene.add(sun);
scene.add(new THREE.AmbientLight(0x6f86b8, .5));

const sunMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  vertexShader: 'varying vec3 vN; varying vec3 vP; void main(){ vN=normalize(normalMatrix*normal); vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader: `varying vec3 vN; varying vec3 vP; uniform float uTime;
  float h(vec3 p){ p=fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float nz(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
    return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*nz(p); p*=2.03; a*=.5; } return s; }
  void main(){ vec3 p=normalize(vP)*2.6+vec3(0.,uTime*.05,uTime*.03);
    float n=fbm(p*2.0+fbm(p*1.3+uTime*.04)*1.4);
    vec3 col=mix(vec3(.95,.28,.03),vec3(1.,.82,.32),smoothstep(.25,.8,n));
    float mu=max(dot(normalize(vN),vec3(0.,0.,1.)),0.);
    col*=.55+.6*pow(mu,.55); col+=vec3(1.,.55,.15)*pow(1.-mu,3.)*.5;
    gl_FragColor=vec4(col*1.25,1.); }`
});
const sunMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 96), sunMat); scene.add(sunMesh);

const prxMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } }, vertexShader: sunMat.vertexShader,
  fragmentShader: sunMat.fragmentShader.replace('vec3(.95,.28,.03),vec3(1.,.82,.32)', 'vec3(.55,.08,.01),vec3(1.,.42,.12)')
});
const prxMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 64), prxMat); scene.add(prxMesh);

const mkPlanet = (map, tilt) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 64), new THREE.MeshStandardMaterial({ map, roughness: .85, metalness: 0 })); m.rotation.z = tilt; scene.add(m); return m; };
const earthMesh = mkPlanet(earthTex, .41), jupMesh = mkPlanet(jupTex, .05), nepMesh = mkPlanet(nepTex, .5);

const spr = (tex, color, blend = THREE.AdditiveBlending) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, blending: blend, depthTest: false, depthWrite: false })); s.renderOrder = 10; scene.add(s); return s; };
const B = {
  sun: { y: 0, r: R_SUN, col: 0xffa63a, halo: spr(glowTex, 0xffa040), core: spr(glowTex, 0xfff0c0), ring: null },
  earth: { r: R_EARTH, col: 0x7fc4ff, halo: spr(glowTex, 0x6fb8ff), core: spr(glowTex, 0xdff1ff), ring: spr(ringTex, 0x9fd4ff), mesh: earthMesh },
  jup: { y: JUP_Y, r: R_JUP, col: 0xe8c9a0, halo: spr(glowTex, 0xe6c394), core: spr(glowTex, 0xfff2dc), ring: spr(ringTex, 0xf0d8b0), mesh: jupMesh },
  nep: { y: NEP_Y, r: R_NEP, col: 0x5b8cff, halo: spr(glowTex, 0x4f7dff), core: spr(glowTex, 0xd8e4ff), ring: spr(ringTex, 0x8fb0ff), mesh: nepMesh },
  voy: { y: VOY_Y, r: 0, col: 0xffffff, halo: spr(glowTex, 0xcfe4ff), core: spr(glowTex, 0xffffff), ring: spr(ringTex, 0xffffff) },
  prx: { y: PRX_Y, r: R_PRX, col: 0xff7a4a, halo: spr(glowTex, 0xff6a3a), core: spr(glowTex, 0xffd2b0), ring: spr(ringTex, 0xff9a6a), mesh: prxMesh },
};
const pulse = [spr(glowTex, 0xffe08a), spr(glowTex, 0xffd05a), spr(glowTex, 0xffc040), spr(glowTex, 0xffb030)];

const ruler = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]), new THREE.LineBasicMaterial({ color: 0x7fb6ff, transparent: true, opacity: .28, depthTest: false }));
ruler.renderOrder = 5; scene.add(ruler);
const tickGeo = new THREE.BufferGeometry(); tickGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(300 * 3), 3));
const ticks = new THREE.Points(tickGeo, new THREE.PointsMaterial({ color: 0x9cc8ff, size: 6, sizeAttenuation: false, transparent: true, opacity: .85, depthTest: false })); ticks.renderOrder = 6; ticks.frustumCulled = false; scene.add(ticks);
const majGeo = new THREE.BufferGeometry(); majGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(60 * 3), 3));
const major = new THREE.Points(majGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 11, sizeAttenuation: false, transparent: true, opacity: .95, depthTest: false })); major.renderOrder = 6; major.frustumCulled = false; scene.add(major);

/* ---------- Zeitleiste ---------- */
const T_HOOK_END = 5.3, T_CUT = 56.0, T_END = 60.0;
const S = [0.0, 5.3, 12.8, 17.6, 25.3, 34.0, 48.5, 56.0];
const SUB = [
  [[0.10, 0.95, 'Die Sonne ist hier'], [0.96, 2.9, '10 Zentimeter groß.'], [2.99, 4.75, 'Finde die Erde.']],
  [[0.10, 1.1, 'Da.'], [1.17, 3.2, 'Nicht mal ein Millimeter.'], [3.34, 4.65, 'Und sie steht nicht daneben,'], [4.70, 7.06, 'sondern 11 Meter entfernt.']],
  [[0.10, 1.5, 'Das Licht braucht für diesen Weg'], [1.55, 3.43, 'gut 8 Minuten.']],
  [[0.10, 1.9, 'Jupiter, der größte Planet,'], [1.93, 3.6, 'ist eine Erbse.'], [3.69, 6.24, '56 Meter weit weg.']],
  [[0.10, 3.4, 'Neptun liegt 323 Meter draußen.'], [3.56, 4.78, 'Das Licht ist dorthin'], [4.82, 6.89, 'über 4 Stunden unterwegs.']],
  [[0.10, 1.38, 'Und am 18. November'], [1.40, 2.34, 'hat Voyager 1'], [2.36, 3.55, 'einen Lichttag Abstand'], [3.58, 5.4, 'von der Erde erreicht.'], [5.54, 6.6, 'Das ist die Strecke,'], [6.62, 9.1, 'die Licht an einem Tag zurücklegt.'], [9.22, 10.3, 'In diesem Maßstab:'], [10.38, 12.46, 'knapp 2 Kilometer.']],
  [[0.10, 1.28, 'Der nächste Stern,'], [1.30, 3.45, 'Proxima Centauri?'], [3.5, 6.46, 'Knapp 2.900 Kilometer.']],
  [[0.10, 2.16, 'Such die Erde nochmal.']],
];
const SUBS = []; SUB.forEach((l, i) => l.forEach(c => SUBS.push([S[i] + c[0], S[i] + c[1] + 0.12, c[2]])));

function earthState(t) {
  if (t < 8.6 || t >= T_CUT) return { x: EX0, y: EY0 };
  if (t >= 12.0) return { x: 0, y: EARTH_Y };
  const w = ease((t - 8.6) / 3.4); return { x: EX0 * (1 - w), y: lerpLog(EY0, EARTH_Y, w) };
}
const hookCam = t => ({ cx: 0, cy: 0.0, H: 0.148 * (1 + 0.006 * t) });
function flight(t, t0, dur, cy0, cy1, H0, H1, B, a = 0.15, b = 0.85) {
  const s = clamp01((t - t0) / dur), g = 1 - (1 - s) * (1 - s), pc = ease((s - a) / (b - a));
  return { cx: 0, cy: lerpLog(cy0, cy1, pc), H: lerpLog(H0, H1, ease(s)) * (1 + B * Math.pow(Math.sin(Math.PI * g), 2)) };
}
function warp(t, t0, dur, cy0, cy1, H0, H1) {
  const s = clamp01((t - t0) / dur);
  return { cx: 0, cy: lerpLog(cy0, cy1, ease(s / 0.75)), H: lerpLog(H0, H1, ease((s - 0.55) / 0.45)) };
}
function camAt(t) {
  if (t >= T_CUT) return hookCam(t - T_CUT);
  if (t < 5.3) return hookCam(t);
  if (t < 6.4) { const u = ease((t - 5.3) / 1.1); return { cx: EX0 * f3(u), cy: lerp(0.0, EY0, f3(u)), H: lerpLog(0.148 * 1.032, 0.00235, u) }; }
  if (t < 8.6) return { cx: EX0, cy: EY0, H: 0.00235 * (1 - 0.05 * (t - 6.4) / 2.2) };
  if (t < 12.0) { const w = ease((t - 8.6) / 3.4), e = lerpLog(EY0, EARTH_Y, w); const cy0 = e * (1 - 0.5 * w), H = Math.max(lerpLog(0.00223, WIDE_H, w), 1.45 * (e - cy0) + 0.0008); return { cx: EX0 * (1 - w), cy: cy0 + 0.146 * H * w, H }; }
  if (t < 16.4) { const H = WIDE_H * (1 + 0.012 * (t - 12.0)); return { cx: 0, cy: EARTH_Y / 2 + 0.146 * H, H }; }
  if (t < 18.4) return flight(t, 16.4, 2.0, WIDE_CY, JUP_Y, WIDE_H * 1.05, 0.0215, 18, 0, 0.85);
  if (t < 23.8) return { cx: 0, cy: JUP_Y, H: lerp(0.0215, 0.0185, (t - 18.4) / 5.4) };
  if (t < 25.6) return flight(t, 23.8, 1.8, JUP_Y, NEP_Y, 0.0185, 0.0157, 30);
  if (t < 32.2) return { cx: 0, cy: NEP_Y, H: lerp(0.0157, 0.0140, (t - 25.6) / 6.6) };
  if (t < 34.4) return flight(t, 32.2, 2.2, NEP_Y, VOY_Y, 0.014, 2.0, 6);
  if (t < 36.0) return { cx: 0, cy: VOY_Y, H: 2.0 };
  if (t < 46.5) { const u = ease((t - 36.0) / 8.0); return { cx: 0, cy: lerpLog(VOY_Y, 725, u), H: lerpLog(2.0, 3027, u) }; }
  if (t < 48.8) return warp(t, 46.5, 2.3, 725, PRX_Y, 3027, 0.0685);
  return { cx: 0, cy: PRX_Y, H: lerp(0.0685, 0.060, clamp01((t - 48.8) / 6.2)) };
}
function pulseState(t) {
  if (t >= 12.9 && t <= 16.4) { const u = ease((t - 12.9) / 3.0); return { y: EARTH_Y * u, sec: 499 * u, kind: 'e' }; }
  if (t >= 37.0 && t <= 45.5) { const u = ease((t - 37.0) / 7.0); return { y: VOY_Y * u, sec: 86400 * u, kind: 'v' }; }
  return null;
}

/* ---------- Formatierung ---------- */
const de = (x, d) => x.toFixed(d).replace('.', ',');
const thou = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
function fmtDist(m) {
  if (m < 1) return de(m * 100, m < 0.1 ? 1 : 0) + ' cm';
  if (m < 20) return de(m, 1) + ' m';
  if (m < 1000) return Math.round(m) + ' m';
  if (m < 10000) return de(m / 1000, 2) + ' km';
  return thou(m / 1000) + ' km';
}
function fmtLight(s) { if (s < 3600) { const m = Math.floor(s / 60), r = Math.round(s % 60); return m + ' min ' + (r < 10 ? '0' : '') + r + ' s'; } return de(s / 3600, s < 36000 ? 1 : 0) + ' h'; }

/* ---------- DOM ---------- */
const $ = id => document.getElementById(id);
const el = { chip: $('chip'), scale: $('scale'), dist: $('dist'), distsub: $('distsub'), light: $('light'), tag: $('tag'), sub: $('sub'), flash: $('flash') };
const tagN = el.tag.querySelector('.n'), tagS = el.tag.querySelector('.s');
const mkNames = { sun: ['SONNE', 'l', 16], earth: ['ERDE', 'r', 2], jup: ['JUPITER', 'l', -26], nep: ['NEPTUN', 'r', 0], voy: ['VOYAGER 1', 'l', 0] };
const mks = {}; for (const k in mkNames) { const d = document.createElement('div'); d.className = 'mk'; d.textContent = mkNames[k][0]; $('mks').appendChild(d); mks[k] = d; }
const op = (e, v) => { e.style.opacity = v.toFixed(3); };
const win = (t, a, b, f = 0.25) => clamp01(Math.min((t - a) / f, (b - t) / f));

const TAGS = [
  [6.2, 8.9, 'ERDE', '0,9 Millimeter groß'],
  [18.5, 23.8, 'JUPITER', '1 Zentimeter · so groß wie eine Erbse'],
  [25.8, 32.2, 'NEPTUN', '3,5 Millimeter groß'],
  [34.5, 38.4, 'VOYAGER 1', '25,9 Milliarden km von der Erde'],
  [49.0, 55.9, 'PROXIMA CENTAURI', 'nächster Stern · 4,25 Lichtjahre'],
];
const LIGHTS = [[16.4, 18.4, 'Licht: 8 min 19 s'], [18.6, 23.8, 'Licht: 43 min'], [25.8, 32.2, 'Licht: 4 h 10 min'], [49.0, 55.9, 'Licht: 4,2 Jahre']];

let lastSub = null, lastTag = null, lastLight = null;
function updateDom(t, cam) {
  const hookLike = t < T_HOOK_END || t >= T_CUT;
  const chipA = t < 5.0 ? clamp01((5.0 - t) / 0.3) : (t >= T_CUT ? 1 : 0);
  op(el.chip, chipA); op(el.scale, 0.9);
  // Abstand
  let dm = null;
  if (t >= 8.6 && t < 16.4) dm = earthState(t).y;
  else if (t >= 16.4 && t < 34.4) dm = cam.cy;
  else if (t >= 34.4 && t < 36) dm = VOY_Y;
  else if (t >= 36 && t < 46.5) dm = VOY_Y;
  else if (t >= 46.5 && t < 48.8) dm = lerpLog(VOY_Y, PRX_Y, ease((t - 46.5) / 2.3));
  else if (t >= 48.8 && t < T_CUT) dm = PRX_Y;
  const showD = dm !== null ? win(t, 8.6, 55.9, 0.4) : 0;
  if (dm !== null) { el.dist.textContent = fmtDist(Math.max(dm, 1e-3)); }
  op(el.dist, showD); op(el.distsub, showD * .9);
  // Lichtzeit
  let lt = null, la = 0; const p = pulseState(t);
  if (p) { lt = 'Licht: ' + (p.kind === 'v' ? de(p.sec / 3600, 1) + ' h' : fmtLight(p.sec)); la = 1; }
  else { for (const L of LIGHTS) if (t >= L[0] && t <= L[1]) { lt = L[2]; la = win(t, L[0], L[1], 0.3); } }
  if (lt && t >= 34.4 && t < 36.9) lt = null;
  if (lt !== null && lt !== lastLight) { el.light.textContent = lt; lastLight = lt; } op(el.light, lt ? la : 0);
  // Tag
  let ta = 0, tg = null; for (const g of TAGS) if (t >= g[0] && t <= g[1]) { tg = g; ta = win(t, g[0], g[1], 0.3); }
  if (tg && tg !== lastTag) { tagN.textContent = tg[2]; tagS.textContent = tg[3]; lastTag = tg; } op(el.tag, tg ? ta : 0);
  // Untertitel
  let sub = null; for (const c of SUBS) if (t >= c[0] && t < c[1]) sub = c;
  if (sub !== lastSub) { el.sub.textContent = sub ? sub[2] : ''; lastSub = sub; }
  op(el.sub, sub ? clamp01((t - sub[0]) / 0.06) : 0);
  // Flash beim Loop-Schnitt
  op(el.flash, t >= T_CUT && t < T_CUT + 0.25 ? 0.55 * (1 - (t - T_CUT) / 0.25) : 0);
  // Karten-Beschriftungen (Gesamtansicht)
  const mapA = win(t, 44.0, 46.2, 0.4);
  for (const k in mks) {
    const b = B[k], y = k === 'earth' ? EARTH_Y : b.y, sy = HP / 2 - (y - cam.cy) / cam.H * (HP / 2);
    const left = mkNames[k][1] === 'l'; mks[k].style.left = (left ? 500 : 580) + 'px'; mks[k].style.top = (sy + mkNames[k][2]) + 'px';
    mks[k].style.transform = 'translate(' + (left ? '-100%' : '0') + ',-50%)';
    op(mks[k], mapA * (sy > 580 && sy < 1640 ? 1 : 0));
  }
}

/* ---------- Rendern ---------- */
const v3 = new THREE.Vector3();
function placeBody(b, wx, wy, cam, wpp, opts) {
  const dz = cam.H / TAN, rx = wx - cam.cx, ry = wy - cam.cy, vis = Math.abs(ry) < cam.H * 1.6 + b.r * 3.0 && Math.abs(rx) < cam.H + b.r * 3.0;
  const pr = b.r / wpp; // Pixelradius
  const all = [b.halo, b.core, b.ring, b.mesh].filter(Boolean);
  if (!vis) { all.forEach(o => o.visible = false); return; }
  if (b.mesh) { b.mesh.visible = pr > 0.8; b.mesh.position.set(rx, ry, -dz); b.mesh.scale.setScalar(b.r); }
  const small = pr < 4; const a = opts.alpha ?? 1;
  b.halo.visible = true; b.halo.position.set(rx, ry, -dz);
  const hpx = b === B.sun ? Math.max(2.6 * pr * 2, 150) : (small ? 56 + 14 * Math.sin(opts.t * 3 + wy) : pr * 2 * 1.5);
  b.halo.scale.setScalar(hpx * wpp); b.halo.material.opacity = (small ? .55 : .12) * a * (b === B.sun ? 1.1 : 1);
  b.core.visible = small || b === B.sun; b.core.position.set(rx, ry, -dz);
  b.core.scale.setScalar((b === B.sun ? Math.max(pr * 2.0, 38) : 20) * wpp); b.core.material.opacity = (b === B.sun ? .75 : .95) * a;
  if (b.ring) { const ringOn = small && opts.ring; b.ring.visible = ringOn; if (ringOn) { b.ring.position.set(rx, ry, -dz); const k = 1 + .12 * Math.sin(opts.t * 4.2); b.ring.scale.setScalar(78 * k * wpp); b.ring.material.opacity = .85 * (opts.ringA ?? 1) * a; } }
}

function ringFlags(t) {
  const hookRing = (t >= 2.95 && t < 5.3) || (t >= T_CUT + 0.2 && t < T_CUT + 3.8) ? clamp01(Math.min((t - (t < 10 ? 2.95 : T_CUT + 0.2)) / 0.3, 1)) : 0;
  const mapPhase = t >= 36.5 && t < 46.5;
  return {
    earth: hookRing || ((t >= 11.6 && t < 16.8) ? 1 : 0), jup: (t >= 16.6 && t < 18.6) ? 1 : 0, nep: (t >= 24.0 && t < 25.9) ? 1 : 0,
    voy: (t >= 32.6 && t < 46.5) && !mapPhase ? 1 : 0, prx: (t >= 46.8 && t < 49.3) ? 1 : 0
  };
}

function frame(t) {
  const cam = camAt(t), dz = cam.H / TAN, wpp = 2 * cam.H / HP;
  camera.near = dz * 0.02; camera.far = dz * 40; camera.updateProjectionMatrix(); camera.position.set(0, 0, 0);
  sunMat.uniforms.uTime.value = t; prxMat.uniforms.uTime.value = t;
  starCam.rotation.set(0.02 * Math.log10(cam.cy + 1.0) + 0.002 * t, 0.003 * t, 0);
  const es = earthState(t), rf = ringFlags(t);
  // Sonne
  B.sun.y = 0; sunMesh.visible = R_SUN / wpp > 0.8 && Math.abs(0 - cam.cy) - R_SUN < cam.H * 1.3 && Math.abs(cam.cx) - R_SUN < cam.H * 0.8;
  sunMesh.position.set(-cam.cx, -cam.cy, -dz); sunMesh.scale.setScalar(R_SUN);
  placeBody(B.sun, 0, 0, cam, wpp, { t, alpha: 1 });
  // Erde (rückt in der Karte etwas zurück)
  B.earth.y = es.y; placeBody(B.earth, es.x, es.y, cam, wpp, { t, ring: rf.earth, ringA: rf.earth });
  placeBody(B.jup, 0, JUP_Y, cam, wpp, { t, ring: rf.jup, ringA: rf.jup });
  placeBody(B.nep, 0, NEP_Y, cam, wpp, { t, ring: rf.nep, ringA: rf.nep });
  placeBody(B.voy, 0, VOY_Y, cam, wpp, { t, ring: rf.voy, ringA: rf.voy });
  placeBody(B.prx, 0, PRX_Y, cam, wpp, { t, ring: rf.prx, ringA: rf.prx });
  for (const [m, spd] of [[earthMesh, .5], [jupMesh, .35], [nepMesh, .3]]) m.rotation.y = t * spd;
  // Lichtimpuls
  const ps = pulseState(t);
  pulse.forEach((p, i) => { p.visible = !!ps; if (ps) { p.position.set(-cam.cx, ps.y - cam.cy - i * 0.012 * cam.H, -dz); p.scale.setScalar((64 - i * 12) * wpp); p.material.opacity = .95 - i * .22; } });
  // Lineal & Marken
  const yTop = Math.min(cam.cy + cam.H * 1.3, 3.0e6), yBot = Math.max(cam.cy - cam.H * 1.3, 0);
  const rulerOn = t >= 8.6 && t < T_CUT && cam.H > 0.1; ruler.visible = rulerOn && yTop > yBot && cam.H > 0.01;
  if (ruler.visible) { ruler.position.set(-cam.cx, yBot - cam.cy, -dz); ruler.scale.set(1, yTop - yBot, 1); }
  const sp = Math.pow(10, Math.floor(Math.log10(cam.H / 3)));
  const tp = tickGeo.attributes.position.array, mp = majGeo.attributes.position.array; let n = 0, m = 0;
  if (rulerOn && cam.H > 0.01) for (let k = Math.ceil(yBot / sp); k * sp <= yTop && n < 295; k++) { const y = k * sp; if (y < 0) continue; if (k % 10 === 0 && m < 58) { mp.set([-cam.cx, y - cam.cy, -dz], m * 3); m++; } else { tp.set([-cam.cx, y - cam.cy, -dz], n * 3); n++; } }
  tickGeo.setDrawRange(0, n); majGeo.setDrawRange(0, m); tickGeo.attributes.position.needsUpdate = true; majGeo.attributes.position.needsUpdate = true;
  ticks.visible = n > 0; major.visible = m > 0;
  renderer.clear(); renderer.render(starScene, starCam); renderer.clearDepth(); renderer.render(scene, camera);
  updateDom(t, cam);
}

window.renderAt = t => { frame(t); return true; };
window.READY = true;
if (new URLSearchParams(location.search).has('dev')) { window.addEventListener('keydown', e => { window.__t = (window.__t || 0) + (e.key === 'ArrowRight' ? 1 / 30 : e.key === 'ArrowLeft' ? -1 / 30 : 0); frame(window.__t); }); }
frame(0);
