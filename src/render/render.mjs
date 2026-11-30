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
import { findBrowser, launch, launchWithFallback } from './browser.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const LIB_DIR = path.join(ROOT, 'src/lib');
const THREE_DIR = path.join(ROOT, 'node_modules/three');
const TEMPLATE = path.join(HERE, 'template.html');

const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html; charset=utf-8', '.json': 'application/json' };
const even = (x) => Math.max(2, Math.round(x / 2) * 2);

export function parseArgs(argv) {
  const opts = { positional: [] };
  const withValue = new Set(['scale', 'still', 'frames', 'out', 'crf', 'browser', 'preset', 'workers', 'scale3d']);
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
  server.setScene = (json) => { sceneJson = json; }; // Szene darf vor dem ersten Seitenaufruf noch angepasst werden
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
    // Lippenbewegung: pro Sprecher eine eigene Spur (speakerTracks), sonst die Gesamtspur für den Standard-Sprecher.
    const tracks = scene.audio.speakerTracks
      ? Object.entries(scene.audio.speakerTracks)
      : scene.audio.voiceover && defaultSpeaker ? [[defaultSpeaker, scene.audio.voiceover]] : [];
    if (tracks.length) {
      const envs = await Promise.all(tracks.map(async ([id, file]) => [id, await mouthEnvelope(path.resolve(baseDir, file), fps, totalFrames)]));
      scene.mouthEnvelope = Object.fromEntries(envs);
    }
  }

  const browserPath = findBrowser(opts.browser);
  if (!browserPath) throw new Error('Kein Chrome/Edge/Chromium gefunden. Mit "npm run doctor" prüfen oder BROWSER_PATH setzen.');

  if (opts.profile) scene.profile = true;
  const server = await startServer(JSON.stringify(scene));
  const port = server.address().port;
  const t0 = Date.now();
  const browsers = [];
  try {
    const launched = await launchWithFallback({
      executablePath: browserPath, forceSoftware: !!opts.software, width: scene.renderWidth, height: scene.renderHeight, log,
    });
    browsers.push(launched.browser);
    const mime = opts.png || still !== null ? 'image/png' : 'image/jpeg';

    // Ohne GPU rechnet die 3D-Szene standardmäßig in 0.67-facher Auflösung (siehe stage.js, scale3d).
    if (opts.scale3d !== undefined || (launched.info.software && scene.quality?.scale3d === undefined)) {
      scene.quality = { ...(scene.quality || {}), scale3d: opts.scale3d !== undefined ? parseFloat(opts.scale3d) : SOFTWARE_SCALE3D };
      log(`3D-Szene wird mit Faktor ${scene.quality.scale3d} berechnet (Hook und Untertitel bleiben scharf).`);
      server.setScene(JSON.stringify(scene));
    }

    if (still !== null) {
      const page = await openStage(launched.browser, port, scene);
      const url = await page.evaluate((frame, type, q) => window.renderFrame(frame, type, q), first, mime, 0.95);
      const outPng = opts.out || path.join(outDir, `${name}-t${(first / fps).toFixed(2)}.png`);
      fs.writeFileSync(outPng, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
      log(`Standbild geschrieben: ${outPng}`);
      return { still: outPng };
    }

    const count = last - first;
    const workers = chooseWorkers(opts.workers, count);
    for (let i = 1; i < workers; i++) {
      browsers.push(await launch({ executablePath: browserPath, software: launched.info.software, width: scene.renderWidth, height: scene.renderHeight }));
    }
    const chunk = Math.ceil(count / workers);
    const segments = [];
    for (let w = 0; w < workers; w++) {
      const a = first + w * chunk;
      const b = Math.min(last, a + chunk);
      if (a < b) segments.push({ index: w, first: a, last: b, file: path.join(tmpDir, `seg${w}.mp4`) });
    }
    log(`Rendere ${count} Frames (${scene.renderWidth}x${scene.renderHeight}, ${fps} fps) mit ${segments.length} ${segments.length === 1 ? 'Prozess' : 'parallelen Prozessen'} ...`);

    let done = 0;
    const onFrame = () => {
      done++;
      if (done % 60 === 0 || done === count) {
        const el = (Date.now() - t0) / 1000;
        log(`  ${done}/${count} Frames (${Math.round((done / count) * 100)} %), ${fmtSeconds(el)} vergangen, Rest etwa ${fmtSeconds((el / done) * (count - done))}`);
      }
    };
    const profs = await Promise.all(segments.map((s) => renderSegment({
      browser: browsers[s.index], port, scene, first: s.first, last: s.last, mime, fps, outFile: s.file,
      preset: opts.preset || 'medium', crf: opts.crf || DEFAULT_CRF, onFrame,
    })));
    if (opts.profile) {
      for (const p of profs.filter(Boolean)) log(`Profil: Rendern ${(p.render / p.frames).toFixed(0)} ms, Auslesen+JPEG ${(p.encode / p.frames).toFixed(0)} ms pro Frame (${p.frames} Frames)`);
    }

    let videoTmp = segments[0].file;
    if (segments.length > 1) {
      videoTmp = path.join(tmpDir, 'video.mp4');
      const list = path.join(tmpDir, 'segments.txt');
      fs.writeFileSync(list, segments.map((s) => `file '${s.file.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'));
      await ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', videoTmp]);
    }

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
      file: finalPath, frames: count, fps, width: scene.renderWidth, height: scene.renderHeight, workers: segments.length,
      renderer: launched.info.renderer, software: launched.info.software, sizeMB: Math.round(fs.statSync(finalPath).size / 104857.6) / 10,
      renderSeconds: Math.round((Date.now() - t0) / 100) / 10, silentAudio: audio ? audio.silent : null,
    };
    fs.writeFileSync(path.join(outDir, `${name}.render.json`), JSON.stringify(stats, null, 2)); // enthält lokale Pfade, bleibt in output/
    log(`Fertig: ${finalPath} (${stats.sizeMB} MB, ${fmtSeconds(stats.renderSeconds)})`);
    return stats;
  } finally {
    await Promise.all(browsers.map((b) => b.close().catch(() => {})));
    server.close();
    if (!opts['keep-tmp']) fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

const DEFAULT_CRF = 20;
const SOFTWARE_SCALE3D = 0.67;

/** Anzahl paralleler Browser. Standard 1: SwiftShader nutzt schon alle Kerne, mehr Prozesse waren in Messungen langsamer. */
export function chooseWorkers(requested, frameCount) {
  if (requested === undefined) return 1;
  return Math.max(1, Math.min(Number(requested) || 1, frameCount));
}

async function openStage(browser, port, scene) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('Seitenfehler:', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.error('Browser:', m.text()); });
  await page.setViewport({ width: scene.renderWidth, height: scene.renderHeight, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true || window.__error', { timeout: 60000 });
  const pageError = await page.evaluate('window.__error || null');
  if (pageError) throw new Error(`Stage konnte nicht starten:\n${pageError}`);
  return page;
}

/** Rendert die Frames [first, last) in einem eigenen Browser und kodiert sie zu einem Videosegment. */
async function renderSegment({ browser, port, scene, first, last, mime, fps, outFile, preset, crf, onFrame }) {
  const page = await openStage(browser, port, scene);
  const enc = spawn(FFMPEG, [
    '-hide_banner', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', mime === 'image/png' ? 'png' : 'mjpeg', '-i', '-',
    // Begrenzte Bitrate hält ein 100-Sekunden-Video deutlich unter GitHubs Grenze von 100 MB pro Datei.
    '-c:v', 'libx264', '-preset', preset, '-crf', String(crf), '-maxrate', '5M', '-bufsize', '10M',
    '-pix_fmt', 'yuv420p', '-r', String(fps), '-an', outFile,
  ], { stdio: ['pipe', 'ignore', 'pipe'] });
  const encErr = [];
  enc.stderr.on('data', (d) => encErr.push(d));
  const encDone = new Promise((resolve, reject) => {
    enc.on('error', reject);
    enc.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`FFmpeg-Encoder Fehler ${code}: ${Buffer.concat(encErr).toString().slice(-600)}`))));
  });
  enc.stdin.on('error', () => {}); // Fehler kommt über encDone
  for (let i = first; i < last; i++) {
    const url = await page.evaluate((frame, type, q) => window.renderFrame(frame, type, q), i, mime, 0.95);
    const buf = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    if (!enc.stdin.write(buf)) await once(enc.stdin, 'drain');
    onFrame();
  }
  enc.stdin.end();
  await encDone;
  return page.evaluate('window.__prof || null');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  renderProject(process.argv.slice(2)).catch((e) => {
    console.error(`\nRender fehlgeschlagen: ${e.message}`);
    process.exit(1);
  });
}
