#!/usr/bin/env node
// Rendert ein Projekt (scene.json) deterministisch zu einem MP4: Three.js-Stage im Headless-Browser,
// Frame für Frame in FFmpeg, danach Audio-Mix mit Loudness-Normalisierung und Mux.
//
// Aufruf: node src/render/render.mjs projects/<name> [--preview] [--scale 0.5] [--still 2.5]
//         [--frames 0-90] [--out datei.mp4] [--png] [--crf 18] [--no-audio] [--software] [--browser pfad]

import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

import { loadScene, validateScene } from './scene.mjs';
import { FFMPEG, buildAudio, mouthEnvelope, ffmpeg } from './ffmpeg.mjs';
import { findBrowser, launchWithFallback } from './browser.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const LIB_DIR = path.join(ROOT, 'src/lib');
const THREE_DIR = path.join(ROOT, 'node_modules/three');
const TEMPLATE = path.join(HERE, 'template.html');

const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html; charset=utf-8', '.json': 'application/json' };
const even = (x) => Math.max(2, Math.round(x / 2) * 2);

export function parseArgs(argv) {
  const opts = { positional: [] };
  const withValue = new Set(['scale', 'still', 'frames', 'out', 'crf', 'browser', 'preset']);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      if (withValue.has(key)) opts[key] = argv[++i];
      else opts[key] = true;
    } else opts.positional.push(a);
  }
  return opts;
}

function startServer(sceneJson) {
  const server = http.createServer((req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const p = decodeURIComponent(url.pathname);
      let file = null;
      if (p === '/favicon.ico') {
        res.writeHead(204);
        res.end();
        return;
      }
      if (p === '/') file = TEMPLATE;
      else if (p === '/scene.json') {
        res.writeHead(200, { 'Content-Type': MIME['.json'] });
        res.end(sceneJson);
        return;
      } else if (p.startsWith('/lib/')) file = path.join(LIB_DIR, p.slice(5));
      else if (p.startsWith('/three/')) file = path.join(THREE_DIR, p.slice(7));
      const root = p.startsWith('/three/') ? THREE_DIR : LIB_DIR;
      if (!file || (file !== TEMPLATE && !path.resolve(file).startsWith(root + path.sep))) {
        res.writeHead(404);
        res.end('nicht gefunden');
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).on('error', () => res.end()).pipe(res);
    } catch (e) {
      res.writeHead(500);
      res.end(String(e));
    }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

function fmtSeconds(s) {
  const m = Math.floor(s / 60);
  return m ? `${m}m ${Math.round(s % 60)}s` : `${s.toFixed(1)}s`;
}

export async function renderProject(argv) {
  const opts = parseArgs(argv);
  const target = opts.positional[0];
  if (!target) throw new Error('Aufruf: render.mjs <projektordner|scene.json> [Optionen]');
  const scenePath = fs.existsSync(target) && fs.statSync(target).isDirectory() ? path.join(target, 'scene.json') : target;
  if (!fs.existsSync(scenePath)) throw new Error(`scene.json nicht gefunden: ${scenePath}`);

  const log = (m) => console.log(m);
  const { scene, baseDir } = loadScene(scenePath);
  const { errors, warnings } = validateScene(scene, { baseDir });
  warnings.forEach((w) => log(`Warnung: ${w}`));
  if (errors.length) {
    errors.forEach((e) => console.error(`Fehler: ${e}`));
    throw new Error(`scene.json ist ungültig (${errors.length} Fehler).`);
  }

  const name = path.basename(baseDir);
  const outDir = path.join(ROOT, 'output');
  fs.mkdirSync(outDir, { recursive: true });
  const tmpDir = path.join(outDir, `.tmp-${name}`);
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  const scale = opts.preview ? 0.35 : opts.scale ? parseFloat(opts.scale) : 1;
  scene.renderScale = scale;
  scene.renderWidth = even(scene.width * scale);
  scene.renderHeight = even(scene.height * scale);
  const fps = scene.fps;
  const totalFrames = Math.round(scene.duration * fps);

  let first = 0;
  let last = totalFrames;
  if (opts.frames) {
    const [a, b] = String(opts.frames).split('-').map(Number);
    first = Math.max(0, a || 0);
    last = Math.min(totalFrames, b || totalFrames);
  }
  const still = opts.still !== undefined ? Math.round(parseFloat(opts.still) * fps) : null;
  if (still !== null) {
    first = Math.min(totalFrames - 1, Math.max(0, still));
    last = first + 1;
  }

  // Standard-Sprecher für Untertitel ohne speaker (steuert die Lippenbewegung).
  const defaultSpeaker = scene.audio.voiceoverSpeaker ?? scene.characters[0]?.id;
  if (defaultSpeaker) scene.captions.forEach((c) => { c.speaker ??= defaultSpeaker; });

  // Audio zuerst: liefert auch die Hüllkurve für die Lippenbewegung.
  let audio = null;
  if (still === null && !opts['no-audio']) {
    audio = await buildAudio({ scene, baseDir, tmpDir, log });
    if (scene.audio.voiceover && defaultSpeaker) {
      const voPath = path.resolve(baseDir, scene.audio.voiceover);
      scene.mouthEnvelope = { [defaultSpeaker]: await mouthEnvelope(voPath, fps, totalFrames) };
    }
  }

  const browserPath = findBrowser(opts.browser);
  if (!browserPath) throw new Error('Kein Chrome/Edge/Chromium gefunden. Mit "npm run doctor" prüfen oder BROWSER_PATH setzen.');

  const server = await startServer(JSON.stringify(scene));
  const port = server.address().port;
  const t0 = Date.now();
  let browser;
  try {
    const launched = await launchWithFallback({
      executablePath: browserPath, forceSoftware: !!opts.software, width: scene.renderWidth, height: scene.renderHeight, log,
    });
    browser = launched.browser;
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error('Seitenfehler:', e.message));
    page.on('console', (m) => { if (m.type() === 'error') console.error('Browser:', m.text()); });
    await page.setViewport({ width: scene.renderWidth, height: scene.renderHeight, deviceScaleFactor: 1 });
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
    await page.waitForFunction('window.__ready === true || window.__error', { timeout: 60000 });
    const pageError = await page.evaluate('window.__error || null');
    if (pageError) throw new Error(`Stage konnte nicht starten:\n${pageError}`);

    const mime = opts.png || still !== null ? 'image/png' : 'image/jpeg';
    const grab = async (i) => {
      const url = await page.evaluate((frame, type, q) => window.renderFrame(frame, type, q), i, mime, 0.95);
      return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    };

    if (still !== null) {
      const outPng = opts.out || path.join(outDir, `${name}-t${(first / fps).toFixed(2)}.png`);
      fs.writeFileSync(outPng, await grab(first));
      log(`Standbild geschrieben: ${outPng}`);
      return { still: outPng };
    }

    const videoTmp = path.join(tmpDir, 'video.mp4');
    const enc = spawn(FFMPEG, [
      '-hide_banner', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', mime === 'image/png' ? 'png' : 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', opts.preset || 'medium', '-crf', String(opts.crf || 18), '-pix_fmt', 'yuv420p', '-r', String(fps), '-an', videoTmp,
    ], { stdio: ['pipe', 'ignore', 'pipe'] });
    const encErr = [];
    enc.stderr.on('data', (d) => encErr.push(d));
    const encDone = new Promise((resolve, reject) => {
      enc.on('error', reject);
      enc.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`FFmpeg-Encoder Fehler ${code}: ${Buffer.concat(encErr).toString().slice(-600)}`))));
    });
    enc.stdin.on('error', () => {}); // Fehler kommt über encDone

    const count = last - first;
    log(`Rendere ${count} Frames (${scene.renderWidth}x${scene.renderHeight}, ${fps} fps) ...`);
    for (let i = first; i < last; i++) {
      const buf = await grab(i);
      if (!enc.stdin.write(buf)) await once(enc.stdin, 'drain');
      const done = i - first + 1;
      if (done % 30 === 0 || done === count) {
        const el = (Date.now() - t0) / 1000;
        log(`  ${done}/${count} Frames, ${fmtSeconds(el)} vergangen, Rest etwa ${fmtSeconds((el / done) * (count - done))}`);
      }
    }
    enc.stdin.end();
    await encDone;

    // Fertige Videos liegen versioniert in videos/, Zwischendateien und Standbilder in output/ (nicht versioniert).
    const videosDir = path.join(ROOT, 'videos');
    fs.mkdirSync(videosDir, { recursive: true });
    const finalPath = opts.out ? path.resolve(opts.out) : path.join(videosDir, `${name}.mp4`);
    const muxArgs = ['-i', videoTmp];
    if (audio) muxArgs.push('-i', audio.path, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest');
    else muxArgs.push('-c:v', 'copy', '-an');
    muxArgs.push('-movflags', '+faststart', finalPath);
    await ffmpeg(muxArgs);

    const stats = {
      file: finalPath, frames: count, fps, width: scene.renderWidth, height: scene.renderHeight,
      renderer: launched.info.renderer, software: launched.info.software,
      renderSeconds: Math.round((Date.now() - t0) / 100) / 10, silentAudio: audio ? audio.silent : null,
    };
    fs.writeFileSync(path.join(outDir, `${name}.render.json`), JSON.stringify(stats, null, 2)); // enthält lokale Pfade, bleibt in output/
    log(`Fertig: ${finalPath} (${fmtSeconds(stats.renderSeconds)})`);
    return stats;
  } finally {
    if (browser) await browser.close();
    server.close();
    if (!opts['keep-tmp']) fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  renderProject(process.argv.slice(2)).catch((e) => {
    console.error(`\nRender fehlgeschlagen: ${e.message}`);
    process.exit(1);
  });
}
