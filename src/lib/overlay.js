// 2D-Overlay in der Stage: Hook-Titel, Untertitel mit Wort-Hervorhebung, Überblendungen.
// Alles wird in die WebGL-Leinwand gezeichnet, damit das Ergebnis ohne Schriftdatei und
// ohne DOM-Screenshot deterministisch bleibt. Layout in 1080x1920-Koordinaten (SAFE_ZONE).

import * as THREE from 'three';
import { SAFE_ZONE } from './presets.js';
import { activeAt, ease, clamp } from './util.js';
import { transitionAt } from './cameras.js';

const FONT_STACK = '"Segoe UI Black", "Arial Black", "Segoe UI", Arial, "Helvetica Neue", "DejaVu Sans", sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function layoutWords(ctx, words, maxW) {
  const space = ctx.measureText(' ').width;
  const lines = [];
  let cur = [];
  let width = 0;
  words.forEach((text, index) => {
    const w = ctx.measureText(text).width;
    if (cur.length && width + space + w > maxW) {
      lines.push({ items: cur, width });
      cur = [];
      width = 0;
    }
    width += (cur.length ? space : 0) + w;
    cur.push({ text, w, index });
  });
  if (cur.length) lines.push({ items: cur, width });
  return { lines, space };
}

export function createOverlay(config, W, H) {
  const u = W / 1080; // Skalierung vom 1080x1920-Layout auf echte Pixel

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const textQuad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
  );
  const fadeMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false });
  const fadeQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fadeMat);
  textQuad.renderOrder = 1;
  fadeQuad.renderOrder = 2;
  scene.add(textQuad, fadeQuad);

  const style = { accent: '#ffe14d', ...(config.style || {}) };
  const captions = config.captions || [];
  const hook = config.hook || null;
  const shots = config.shots;
  const centerX = 540;
  const maxTextW = 1080 - 120 - 120;

  let lastKey = null;

  function drawCaption(t) {
    const hit = activeAt(captions, t);
    if (!hit) return 'c-';
    const cap = hit.item;
    const words = cap.words && cap.words.length ? cap.words.map((w) => w.text) : cap.text.split(/\s+/).filter(Boolean);
    let active = -1;
    if (cap.words && cap.words.length) {
      cap.words.forEach((w, i) => { if (t >= w.start) active = i; });
    }
    const key = `c${hit.index}-${active}`;
    return { key, words, active };
  }

  function paintCaption(info) {
    ctx.save();
    ctx.scale(u, u);
    const fontPx = 74;
    ctx.font = `900 ${fontPx}px ${FONT_STACK}`;
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    const { lines, space } = layoutWords(ctx, info.words, maxTextW);
    const lineH = fontPx * 1.2;
    const bottom = 1920 - SAFE_ZONE.bottom - 40;
    let y = bottom - (lines.length - 1) * lineH;
    for (const line of lines) {
      let x = centerX - line.width / 2;
      for (const it of line.items) {
        ctx.lineWidth = 16;
        ctx.strokeStyle = '#000000';
        ctx.strokeText(it.text, x, y);
        ctx.fillStyle = it.index === info.active ? style.accent : '#ffffff';
        ctx.fillText(it.text, x, y);
        x += it.w + space;
      }
      y += lineH;
    }
    ctx.restore();
  }

  function paintHook(t) {
    if (!hook || t >= hook.duration) return;
    const dur = hook.duration;
    const inP = clamp(t / 0.28);
    const outP = clamp((dur - t) / 0.2);
    const scale = ease.outBack(inP) * (outP < 1 ? outP : 1);
    if (scale <= 0.001) return;
    ctx.save();
    ctx.scale(u, u);
    const fontPx = 104;
    ctx.font = `900 ${fontPx}px ${FONT_STACK}`;
    const words = hook.text.split(/\s+/).filter(Boolean);
    const { lines } = layoutWords(ctx, words, maxTextW - 40);
    const lineH = fontPx * 1.15;
    const blockH = lines.length * lineH + 60;
    const blockW = Math.max(...lines.map((l) => l.width)) + 90;
    const cx = centerX;
    const cy = SAFE_ZONE.top + 110 + blockH / 2;
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.rotate(-0.025);
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = style.accent;
    roundRect(ctx, -blockW / 2, -blockH / 2, blockW, blockH, 44);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#12121c';
    ctx.textBaseline = 'alphabetic';
    let y = -blockH / 2 + 30 + fontPx * 0.88;
    for (const line of lines) {
      ctx.fillText(line.items.map((i) => i.text).join(' '), -line.width / 2, y);
      y += lineH;
    }
    ctx.restore();
  }

  function update(t) {
    const cap = drawCaption(t);
    const hookKey = hook && t < hook.duration ? `h${Math.round(t * 60)}` : 'h-';
    const key = `${typeof cap === 'string' ? cap : cap.key}|${hookKey}`;
    if (key !== lastKey) {
      lastKey = key;
      ctx.clearRect(0, 0, W, H);
      if (typeof cap !== 'string') paintCaption(cap);
      paintHook(t);
      tex.needsUpdate = true;
    }

    // Überblendungen am Schnitt und optionales Ausblenden am Ende.
    let alpha = 0;
    let col = 0x000000;
    const tr = transitionAt(shots, t);
    if (tr) {
      alpha = tr.alpha;
      col = tr.kind === 'flash' ? 0xffffff : 0x000000;
    }
    if (config.endFade) {
      const d = config.duration;
      const e = clamp((t - (d - config.endFade)) / config.endFade);
      if (e > alpha) {
        alpha = e;
        col = 0x000000;
      }
    }
    fadeMat.color.setHex(col);
    fadeMat.opacity = alpha;
    fadeQuad.visible = alpha > 0.001;
  }

  return { scene, camera, update };
}
