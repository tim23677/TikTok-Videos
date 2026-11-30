#!/usr/bin/env node
// Qualitätsprüfung vor dem Posten: Format, Länge, Lautheit, schwarze Frames, Stillstand im Hook.
// Aufruf: node src/qc/qc.mjs videos/<name>.mp4 [--scene projects/<name>/scene.json]
//         [--min 20 --max 45] [--json]
// Exit-Code 1, wenn eine Prüfung FAIL ergibt.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FFMPEG, FFPROBE, run, parseLoudnormJson } from '../render/ffmpeg.mjs';
import { loadScene } from '../render/scene.mjs';
import { LIMITS } from '../lib/presets.js';
import { lintRetention } from './retention.mjs';

export function parseFps(rate) {
  if (!rate) return 0;
  const [a, b] = String(rate).split('/').map(Number);
  return b ? a / b : a;
}

export function parseBlackdetect(stderr) {
  const out = [];
  for (const m of stderr.matchAll(/black_start:([\d.]+)\s+black_end:([\d.]+)\s+black_duration:([\d.]+)/g)) {
    out.push({ start: parseFloat(m[1]), end: parseFloat(m[2]), duration: parseFloat(m[3]) });
  }
  return out;
}

export function parseFreezedetect(stderr, totalDuration) {
  const starts = [...stderr.matchAll(/freeze_start:\s*([\d.]+)/g)].map((m) => parseFloat(m[1]));
  const ends = [...stderr.matchAll(/freeze_end:\s*([\d.]+)/g)].map((m) => parseFloat(m[1]));
  return starts.map((start, i) => {
    const end = ends[i] ?? totalDuration;
    return { start, end, duration: end - start };
  });
}

/** Bewertet gemessene Werte. Rückgabe: Liste {id, level: pass|warn|fail, msg}. */
export function evaluate(m, opts = {}) {
  const min = opts.min ?? LIMITS.minDuration;
  const max = opts.max ?? LIMITS.maxDuration;
  const checks = [];
  const add = (id, level, msg) => checks.push({ id, level, msg });

  // Format
  const v = m.video;
  if (!v) add('video', 'fail', 'Keine Videospur gefunden.');
  else {
    add('codec', v.codec_name === 'h264' ? 'pass' : 'fail', `Video-Codec ${v.codec_name} (Ziel h264)`);
    add('pixfmt', v.pix_fmt === 'yuv420p' ? 'pass' : 'warn', `Pixelformat ${v.pix_fmt} (Ziel yuv420p, sonst Probleme auf manchen Geräten)`);
    const okRes = v.width === LIMITS.targetWidth && v.height === LIMITS.targetHeight;
    add('resolution', okRes ? 'pass' : 'fail', `Auflösung ${v.width}x${v.height} (Ziel ${LIMITS.targetWidth}x${LIMITS.targetHeight})`);
    const fps = parseFps(v.avg_frame_rate);
    add('fps', Math.abs(fps - LIMITS.targetFps) < 0.05 ? 'pass' : 'fail', `${fps.toFixed(2)} fps (Ziel ${LIMITS.targetFps})`);
    if (v.sample_aspect_ratio && v.sample_aspect_ratio !== '1:1' && v.sample_aspect_ratio !== 'N/A') {
      add('sar', 'warn', `Pixel-Seitenverhältnis ${v.sample_aspect_ratio} (Ziel 1:1)`);
    }
  }

  // Länge
  const d = m.duration;
  add('duration', d >= min && d <= max ? 'pass' : 'fail', `Länge ${d.toFixed(1)} s (Ziel ${min}-${max} s)`);
  const mb = m.sizeBytes / 1048576;
  add('size', mb > LIMITS.maxSizeMB ? 'fail' : mb > LIMITS.warnSizeMB ? 'warn' : 'pass',
    `Dateigröße ${mb.toFixed(1)} MB (GitHub lehnt Dateien über 100 MB ab, Ziel unter ${LIMITS.warnSizeMB} MB)`);

  // Audio
  const a = m.audio;
  if (!a) add('audio', 'fail', 'Keine Audiospur. TikTok-Videos brauchen Ton.');
  else {
    add('audio-codec', a.codec_name === 'aac' ? 'pass' : 'fail', `Audio-Codec ${a.codec_name} (Ziel aac)`);
    if (m.loudness) {
      const i = parseFloat(m.loudness.input_i);
      const tp = parseFloat(m.loudness.input_tp);
      if (!Number.isFinite(i) || i < -50) add('loudness', 'warn', 'Tonspur ist stumm. Voiceover oder Musik ergänzen.');
      else {
        const dev = Math.abs(i + 14);
        add('loudness', dev <= 1.5 ? 'pass' : dev <= 3 ? 'warn' : 'fail', `Lautheit ${i.toFixed(1)} LUFS (Ziel -14 ± 1.5)`);
        add('truepeak', tp <= -1 ? 'pass' : 'warn', `True Peak ${tp.toFixed(1)} dBTP (Ziel ≤ -1)`);
      }
    }
  }

  // Schwarze Frames: im Hook (erste 2 s) fatal, sonst Hinweis (Blenden am Anfang/Ende sind ok).
  const hookBlack = m.black.filter((b) => b.start < 2 && b.duration > 0.3);
  add('hook-black', hookBlack.length ? 'fail' : 'pass', hookBlack.length ? `Schwarzes Bild im Hook (${hookBlack[0].start.toFixed(1)}-${hookBlack[0].end.toFixed(1)} s)` : 'Hook ist nicht schwarz');
  const otherBlack = m.black.filter((b) => b.start >= 2 && b.end < d - 0.6 && b.duration > 0.4);
  if (otherBlack.length) add('black', 'warn', `Schwarze Passage bei ${otherBlack.map((b) => b.start.toFixed(1)).join(', ')} s`);

  // Stillstand
  const hookFreeze = m.freeze.find((f) => f.start < 0.2 && f.end > 1.5);
  add('hook-motion', hookFreeze ? 'warn' : 'pass', hookFreeze ? 'Der Hook bewegt sich 1.5 s lang nicht. Mehr Bewegung in den ersten 2 s einbauen.' : 'Bewegung im Hook vorhanden');
  const longFreeze = m.freeze.filter((f) => f.duration > 3 && !(f.start < 0.2 && f.end > 1.5));
  if (longFreeze.length) add('freeze', 'warn', `Standbild länger als 3 s bei ${longFreeze.map((f) => f.start.toFixed(1)).join(', ')} s`);

  // Szenen-Abgleich
  if (m.scene) {
    const s = m.scene;
    add('scene-hook', s.hook ? 'pass' : 'warn', s.hook ? `Hook "${s.hook.text}" (${s.hook.duration} s)` : 'Szene hat keinen Hook-Text');
    if (s.hook && s.hook.duration > LIMITS.hookMaxSeconds) add('scene-hook-len', 'warn', `Hook-Titel ${s.hook.duration} s lang (empfohlen ≤ ${LIMITS.hookMaxSeconds} s)`);
    add('scene-duration', Math.abs(s.duration - d) <= 0.25 ? 'pass' : 'warn', `Szene ${s.duration} s, Video ${d.toFixed(1)} s`);
    add('captions', s.captions.length ? 'pass' : 'warn', `${s.captions.length} Untertitel`);
    const lint = lintRetention(s);
    add('retention', lint.pass ? 'pass' : 'warn', `Retention-Check ${lint.score}/100${lint.findings.length ? `: ${lint.findings.map((f) => f.msg).join(' ')}` : ''}`);
  }
  return checks;
}

async function probe(file) {
  const r = await run(FFPROBE, ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', file]);
  if (r.code !== 0) throw new Error(`ffprobe fehlgeschlagen: ${r.stderr}`);
  return JSON.parse(r.stdout.toString('utf8'));
}

export async function measure(file, sceneInfo) {
  const info = await probe(file);
  const video = info.streams.find((s) => s.codec_type === 'video') || null;
  const audio = info.streams.find((s) => s.codec_type === 'audio') || null;
  const duration = parseFloat(info.format.duration);
  const sizeBytes = Number(info.format.size);

  const vf = await run(FFMPEG, ['-hide_banner', '-i', file, '-vf', 'blackdetect=d=0.25:pic_th=0.97:pix_th=0.10,freezedetect=n=0.001:d=0.7', '-an', '-f', 'null', '-']);
  const black = parseBlackdetect(vf.stderr);
  const freeze = parseFreezedetect(vf.stderr, duration);

  let loudness = null;
  if (audio) {
    const lr = await run(FFMPEG, ['-hide_banner', '-i', file, '-vn', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-']);
    loudness = parseLoudnormJson(lr.stderr);
  }
  return { video, audio, duration, sizeBytes, black, freeze, loudness, scene: sceneInfo || null };
}

const ICON = { pass: 'PASS', warn: 'WARN', fail: 'FAIL' };

export async function main(argv) {
  const args = { positional: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') args.json = true;
    else if (a === '--scene' || a === '--min' || a === '--max') args[a.slice(2)] = argv[++i];
    else args.positional.push(a);
  }
  const file = args.positional[0];
  if (!file || !fs.existsSync(file)) {
    console.error('Aufruf: qc.mjs <video.mp4> [--scene scene.json] [--min 20 --max 45] [--json]');
    return 2;
  }
  let sceneInfo = null;
  if (args.scene) sceneInfo = loadScene(args.scene).scene;
  const m = await measure(file, sceneInfo);
  const checks = evaluate(m, {
    min: args.min ? Number(args.min) : sceneInfo?.qc?.min,
    max: args.max ? Number(args.max) : sceneInfo?.qc?.max,
  });
  const fails = checks.filter((c) => c.level === 'fail').length;
  const warns = checks.filter((c) => c.level === 'warn').length;
  if (args.json) console.log(JSON.stringify({ file, fails, warns, checks }, null, 2));
  else {
    console.log(`QC: ${path.basename(file)}`);
    for (const c of checks) console.log(`  ${ICON[c.level]}  ${c.msg}`);
    console.log(`\nErgebnis: ${fails ? 'NICHT FREIGEBEN' : 'bereit zur Freigabe'} (${fails} Fehler, ${warns} Warnungen)`);
  }
  return fails ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => process.exit(code), (e) => {
    console.error(`QC-Fehler: ${e.message}`);
    process.exit(2);
  });
}
