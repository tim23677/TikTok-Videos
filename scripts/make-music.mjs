#!/usr/bin/env node
// Erzeugt einen lizenzfreien, loopbaren Synthwave-Track (Eigenproduktion, kein Sample, keine Fremdlizenz).
// Aufruf: node scripts/make-music.mjs [ausgabe.mp3] [bpm]
// Standard: assets/music/neon-pulse.mp3 bei 100 BPM, 16 Takte (ca. 38 s).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run, FFMPEG } from '../src/render/ffmpeg.mjs';
import { rng } from '../src/lib/util.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.resolve(process.argv[2] || path.join(ROOT, 'assets/music/neon-pulse.mp3'));
const bpm = Number(process.argv[3] || 100);

const SR = 44100;
const beat = 60 / bpm;
const bars = 16;
const N = Math.round(bars * 4 * beat * SR);
const L = new Float32Array(N);
const R = new Float32Array(N);
const noise = rng(42);

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const saw = (ph) => 2 * (ph - Math.floor(ph + 0.5));
const square = (ph, duty = 0.5) => ((ph - Math.floor(ph)) < duty ? 1 : -1);

// Akkordfolge Am - F - C - G (Moll-Dur-Stimmung), je ein Takt, vier Durchläufe.
const chords = [
  { root: 45, notes: [57, 60, 64] },
  { root: 41, notes: [53, 57, 60] },
  { root: 48, notes: [55, 60, 64] },
  { root: 43, notes: [55, 59, 62] },
];

function add(buf, start, len, fn, gain = 1) {
  const s0 = Math.max(0, Math.floor(start * SR));
  const n = Math.min(Math.floor(len * SR), N - s0);
  for (let i = 0; i < n; i++) buf[s0 + i] += fn(i / SR, i) * gain;
}

for (let bar = 0; bar < bars; bar++) {
  const ch = chords[bar % 4];
  const t0 = bar * 4 * beat;

  // Bass: Achtelpuls mit kurzem Abklingen, einfacher Tiefpass.
  let lp = 0;
  for (let e = 0; e < 8; e++) {
    const st = t0 + e * beat / 2;
    const f = mtof(ch.root + (e % 4 === 3 ? 12 : 0));
    add(L, st, beat / 2, (t) => {
      const raw = saw(f * t) * Math.exp(-t * 7);
      lp += (raw - lp) * 0.09;
      return lp;
    }, 0.55);
  }

  // Pad: je zwei leicht verstimmte Sägezähne pro Akkordton, weiche Hüllkurve über den Takt.
  for (const note of ch.notes) {
    for (const det of [-0.06, 0.06]) {
      const f = mtof(note + det);
      let lpp = 0;
      add(L, t0, 4 * beat, (t) => {
        const env = Math.min(1, t / 0.4) * Math.min(1, (4 * beat - t) / 0.3);
        lpp += (saw(f * t) - lpp) * 0.06;
        return lpp * env;
      }, 0.1);
    }
  }

  // Arpeggio: Sechzehntel, gezupfte Rechteckwelle.
  for (let s = 0; s < 16; s++) {
    const note = ch.notes[s % 3] + 12 + (s % 8 === 7 ? 12 : 0);
    const f = mtof(note);
    const st = t0 + s * beat / 4;
    const pan = s % 2 ? 0.7 : 0.3;
    const gen = (t) => square(f * t, 0.3) * Math.exp(-t * 14);
    add(L, st, 0.25, gen, 0.075 * (1 - pan));
    add(R, st, 0.25, gen, 0.075 * pan);
  }

  // Schlagzeug.
  for (let b = 0; b < 4; b++) {
    const st = t0 + b * beat;
    // Kick: Sinus mit abfallender Frequenz f(t) = 45 + 75*exp(-30t); die Phase ist das Integral davon.
    add(L, st, 0.3, (t) => Math.sin(2 * Math.PI * (45 * t + (75 * (1 - Math.exp(-t * 30))) / 30)) * Math.exp(-t * 11), 0.6);
    if (b % 2 === 1) add(L, st, 0.2, (t) => (noise() * 2 - 1) * Math.exp(-t * 22), 0.2);
  }
  let prevN = 0;
  for (let e = 0; e < 8; e++) {
    if (e % 2 === 0) continue;
    add(L, t0 + e * beat / 2, 0.06, (t) => {
      const x = noise() * 2 - 1;
      const hp = x - prevN;
      prevN = x;
      return hp * Math.exp(-t * 60);
    }, 0.07);
  }
}

// Echo auf dem rechten Kanal (punktierte Achtel). Bass, Pad und Drums liegen auf L und werden zusätzlich nach R gespiegelt (mittig).
const delay = Math.round(beat * 0.75 * SR);
for (let i = 0; i < N; i++) {
  const src = i - delay >= 0 ? R[i - delay] : 0;
  R[i] += src * 0.35;
  R[i] += L[i] * 0.85; // Bass, Pad und Drums mittig
}
for (let i = 0; i < N; i++) {
  // weiches Begrenzen
  L[i] = Math.tanh(L[i] * 1.1);
  R[i] = Math.tanh(R[i] * 1.1);
}
let peak = 0;
for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const norm = peak > 0 ? 0.85 / peak : 1;
const fade = Math.floor(0.01 * SR);

const pcm = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) {
  const g = norm * Math.min(1, i / fade, (N - 1 - i) / fade);
  pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * g)) * 32767), i * 4);
  pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * g)) * 32767), i * 4 + 2);
}

const tmp = path.join(os.tmpdir(), `neon-pulse-${process.pid}.raw`);
fs.writeFileSync(tmp, pcm);
fs.mkdirSync(path.dirname(out), { recursive: true });
const r = await run(FFMPEG, ['-hide_banner', '-y', '-f', 's16le', '-ar', String(SR), '-ac', '2', '-i', tmp, '-c:a', 'libmp3lame', '-q:a', '4', out]);
fs.rmSync(tmp, { force: true });
if (r.code !== 0) {
  console.error(r.stderr.slice(-600));
  process.exit(1);
}
console.log(`Musik geschrieben: ${out} (${(N / SR).toFixed(1)} s, ${bpm} BPM, ${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
