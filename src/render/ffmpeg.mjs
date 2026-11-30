// FFmpeg/FFprobe-Aufrufe und Audio-Aufbereitung (Mix, Ducking, Loudness, Mundöffnung).

import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { renderSfxTrack, writeWav } from './sfx.mjs';

const require = createRequire(import.meta.url);

function resolveBinary(envName, pkg, pick, fallback) {
  if (process.env[envName]) return process.env[envName];
  try {
    const p = pick(require(pkg));
    if (p && fs.existsSync(p)) return p;
  } catch { /* Paket nicht installiert */ }
  return fallback;
}

const TRUE_PEAK_TARGET = -2.0;
const LIMITER_CEILING = 0.75; // linear, entspricht etwa -2.5 dBFS

export const FFMPEG = resolveBinary('FFMPEG_PATH', 'ffmpeg-static', (m) => m, 'ffmpeg');
export const FFPROBE = resolveBinary('FFPROBE_PATH', 'ffprobe-static', (m) => m.path, 'ffprobe');

export function run(cmd, args, { input } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ['pipe', 'pipe', 'pipe'] });
    const out = [];
    const errs = [];
    child.stdout.on('data', (d) => out.push(d));
    child.stderr.on('data', (d) => errs.push(d));
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, stdout: Buffer.concat(out), stderr: Buffer.concat(errs).toString('utf8') }));
    if (input) child.stdin.end(input);
    else child.stdin.end();
  });
}

export async function ffmpeg(args) {
  const r = await run(FFMPEG, ['-hide_banner', '-y', ...args]);
  if (r.code !== 0) throw new Error(`ffmpeg fehlgeschlagen (${r.code}): ${r.stderr.split('\n').slice(-12).join('\n')}`);
  return r;
}

export function parseLoudnormJson(stderr) {
  const start = stderr.lastIndexOf('{');
  const end = stderr.lastIndexOf('}');
  if (start === -1 || end < start) return null;
  try {
    return JSON.parse(stderr.slice(start, end + 1));
  } catch {
    return null;
  }
}

/** Mischt Sprecher und Musik (mit Ducking), normalisiert auf -14 LUFS. Gibt den WAV-Pfad zurück. */
export async function buildAudio({ scene, baseDir, tmpDir, log = () => {} }) {
  const dur = scene.duration;
  const a = scene.audio || {};
  const vo = a.voiceover ? path.resolve(baseDir, a.voiceover) : null;
  const music = a.music ? path.resolve(baseDir, a.music) : null;
  const mixPath = path.join(tmpDir, 'mix.wav');
  const outPath = path.join(tmpDir, 'audio.wav');

  const sfxEvents = a.sfx || [];
  if (!vo && !music && !sfxEvents.length) {
    await ffmpeg(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', String(dur), outPath]);
    return { path: outPath, silent: true };
  }

  const inputs = [];
  const filters = [];
  const norm = 'aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo';
  const nextIndex = () => inputs.filter((x) => x === '-i').length - 1;
  let voLabel = null;
  let muLabel = null;
  let sxLabel = null;
  if (vo) {
    inputs.push('-i', vo);
    filters.push(`[${nextIndex()}:a]${norm},apad[vo]`);
    voLabel = 'vo';
  }
  if (music) {
    inputs.push('-i', music);
    const vol = a.musicVolume ?? 0.18;
    filters.push(`[${nextIndex()}:a]${norm},volume=${vol},aloop=loop=-1:size=2147483647,atrim=0:${dur}[mu]`);
    muLabel = 'mu';
  }
  if (sfxEvents.length) {
    const sfxPath = path.join(tmpDir, 'sfx.wav');
    writeWav(sfxPath, renderSfxTrack(sfxEvents, dur));
    inputs.push('-i', sfxPath);
    filters.push(`[${nextIndex()}:a]${norm},volume=${a.sfxVolume ?? 0.5}[sx]`);
    sxLabel = 'sx';
  }
  let last;
  if (voLabel && muLabel) {
    filters.push('[vo]asplit[vo1][vo2]');
    filters.push('[mu][vo1]sidechaincompress=threshold=0.04:ratio=8:attack=20:release=400[mud]');
    filters.push('[vo2][mud]amix=inputs=2:duration=longest:normalize=0[mix]');
    last = 'mix';
  } else {
    last = voLabel || muLabel;
  }
  if (sxLabel) {
    if (last) {
      filters.push(`[${last}][${sxLabel}]amix=inputs=2:duration=longest:normalize=0[mixsx]`);
      last = 'mixsx';
    } else {
      last = sxLabel;
    }
  }
  filters.push(`[${last}]atrim=0:${dur},apad=whole_dur=${dur}[out]`);
  await ffmpeg([...inputs, '-filter_complex', filters.join(';'), '-map', '[out]', '-ar', '48000', '-ac', '2', mixPath]);

  // Loudness in zwei Durchgängen (Ziel -14 LUFS). Ein Limiter vorab fängt Spitzen ab, damit die
  // lineare Normalisierung das Ziel erreicht. TP -2 dB lässt Reserve für das spätere AAC-Encoding,
  // das Spitzen um 1 bis 2 dB anheben kann.
  const target = `I=-14:TP=${TRUE_PEAK_TARGET}:LRA=11`;
  const limited = path.join(tmpDir, 'mix-limited.wav');
  // Sanfter Kompressor verringert den Abstand zwischen Sprachspitzen und Durchschnitt, der Limiter fängt den Rest.
  const dynamics = `acompressor=threshold=-24dB:ratio=3:attack=8:release=140:makeup=5dB,alimiter=limit=${LIMITER_CEILING}:attack=4:release=60:level=disabled`;
  await ffmpeg(['-i', mixPath, '-af', dynamics, '-ar', '48000', '-ac', '2', limited]);
  const p1 = await run(FFMPEG, ['-hide_banner', '-i', limited, '-af', `loudnorm=${target}:print_format=json`, '-f', 'null', '-']);
  const m = parseLoudnormJson(p1.stderr);
  if (!m || !Number.isFinite(parseFloat(m.input_i))) {
    log('Audio ist (fast) stumm, Loudness-Normalisierung übersprungen.');
    fs.copyFileSync(mixPath, outPath);
    return { path: outPath, silent: true };
  }
  const af = `loudnorm=${target}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
  await ffmpeg(['-i', limited, '-af', af, '-ar', '48000', '-ac', '2', outPath]);
  log(`Audio normalisiert: Eingang ${parseFloat(m.input_i).toFixed(1)} LUFS -> -14 LUFS.`);
  return { path: outPath, silent: false };
}

/** Lautstärke-Hüllkurve pro Video-Frame (0..1) für die Lippenbewegung. */
export async function mouthEnvelope(audioFile, fps, frames) {
  const rate = 16000;
  const r = await run(FFMPEG, ['-hide_banner', '-i', audioFile, '-f', 's16le', '-ac', '1', '-ar', String(rate), '-']);
  if (r.code !== 0) throw new Error(`Hüllkurve konnte nicht berechnet werden: ${r.stderr.slice(-300)}`);
  const buf = r.stdout;
  const samples = new Int16Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 2));
  const per = rate / fps;
  const rms = new Array(frames).fill(0);
  for (let f = 0; f < frames; f++) {
    const s = Math.floor(f * per);
    const e = Math.min(samples.length, Math.floor((f + 1) * per));
    if (e <= s) continue;
    let sum = 0;
    for (let i = s; i < e; i++) sum += (samples[i] / 32768) ** 2;
    rms[f] = Math.sqrt(sum / (e - s));
  }
  const sorted = [...rms].sort((x, y) => x - y);
  const ref = Math.max(1e-4, sorted[Math.floor(sorted.length * 0.95)] || 0);
  const gate = ref * 0.08;
  let prev = 0;
  return rms.map((v) => {
    const raw = v < gate ? 0 : Math.min(1, v / ref);
    prev = raw > prev ? prev + (raw - prev) * 0.7 : prev + (raw - prev) * 0.35;
    return Math.round(prev * 1000) / 1000;
  });
}
