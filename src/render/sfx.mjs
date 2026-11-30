// Soundeffekte per Code (deterministisch, lizenzfrei, keine Samples): Whoosh, Hit, Pop, Riser, Ding.
// Die Effekte werden zu einer Spur zusammengesetzt, die buildAudio in den Mix einbindet.

import fs from 'node:fs';
import { rng } from '../lib/util.js';

export const SAMPLE_RATE = 48000;
const TAU = Math.PI * 2;

const onePole = (fc) => 1 - Math.exp((-TAU * fc) / SAMPLE_RATE);

function noiseBuffer(n, seed) {
  const r = rng(seed);
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) b[i] = r() * 2 - 1;
  return b;
}

const GENERATORS = {
  // Rauschen mit erst steigender, dann fallender Filterfrequenz: klingt wie ein Luftzug.
  whoosh() {
    const n = Math.round(0.55 * SAMPLE_RATE);
    const x = noiseBuffer(n, 11);
    const out = new Float32Array(n);
    let fast = 0;
    let slow = 0;
    for (let i = 0; i < n; i++) {
      const p = i / n;
      const fc = 250 + 4500 * Math.sin(Math.PI * Math.min(1, p * 1.15));
      fast += onePole(fc) * (x[i] - fast);
      slow += onePole(fc / 3.5) * (fast - slow);
      out[i] = (fast - slow) * Math.pow(Math.sin(Math.PI * p), 1.6) * 1.35;
    }
    return out;
  },
  // Tiefer Schlag mit fallender Tonhöhe und kurzem Klick.
  hit() {
    const n = Math.round(0.8 * SAMPLE_RATE);
    const out = new Float32Array(n);
    const click = noiseBuffer(Math.round(0.03 * SAMPLE_RATE), 5);
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      phase += (TAU * (45 + 60 * Math.exp(-t * 18))) / SAMPLE_RATE;
      out[i] = Math.sin(phase) * Math.exp(-t * 5.5) * 0.8 + (i < click.length ? click[i] * (1 - i / click.length) * 0.2 : 0);
    }
    return out;
  },
  pop() {
    const n = Math.round(0.18 * SAMPLE_RATE);
    const out = new Float32Array(n);
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      phase += (TAU * (250 + 650 * Math.exp(-t * 22))) / SAMPLE_RATE;
      out[i] = Math.sin(phase) * Math.exp(-t * 28) * 0.8;
    }
    return out;
  },
  // Anschwellendes Rauschen und steigender Ton, endet abrupt (danach folgt meist ein Hit).
  riser() {
    const n = Math.round(2.0 * SAMPLE_RATE);
    const x = noiseBuffer(n, 21);
    const out = new Float32Array(n);
    let fast = 0;
    let slow = 0;
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const p = i / n;
      const fc = 300 + 7000 * p * p;
      fast += onePole(fc) * (x[i] - fast);
      slow += onePole(fc / 4) * (fast - slow);
      phase += (TAU * (180 * Math.pow(8, p))) / SAMPLE_RATE;
      out[i] = ((fast - slow) * 1.15 + Math.sin(phase) * 0.15) * Math.pow(p, 2.2);
    }
    return out;
  },
  ding() {
    const n = Math.round(1.0 * SAMPLE_RATE);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      const env = Math.min(1, t / 0.003) * Math.exp(-t * 5);
      out[i] = (Math.sin(TAU * 1046.5 * t) + 0.55 * Math.sin(TAU * 1568 * t) + 0.25 * Math.sin(TAU * 2093 * t)) * env * 0.35;
    }
    return out;
  },
};

export function makeSfx(type) {
  const gen = GENERATORS[type];
  if (!gen) throw new Error(`Unbekannter Soundeffekt: ${type}`);
  return gen();
}

/** Setzt Effekte [{t, type, gain}] zu einer Mono-Spur der Länge `duration` Sekunden zusammen. */
export function renderSfxTrack(events, duration) {
  const total = Math.round(duration * SAMPLE_RATE);
  const track = new Float32Array(total);
  const cache = new Map();
  for (const ev of events) {
    if (!cache.has(ev.type)) cache.set(ev.type, makeSfx(ev.type));
    const buf = cache.get(ev.type);
    const start = Math.round(ev.t * SAMPLE_RATE);
    const gain = ev.gain ?? 1;
    for (let i = 0; i < buf.length && start + i < total; i++) {
      if (start + i >= 0) track[start + i] += buf[i] * gain;
    }
  }
  for (let i = 0; i < total; i++) track[i] = Math.tanh(track[i]); // weiches Begrenzen statt Übersteuern
  return track;
}

export function writeWav(file, samples, rate = SAMPLE_RATE) {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), i * 2);
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); // PCM
  head.writeUInt16LE(1, 22); // mono
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([head, data]));
}
