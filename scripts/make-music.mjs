#!/usr/bin/env node
// Erzeugt lizenzfreie, loopbare Hintergrundmusik (Eigenproduktion per Code, kein Sample, keine Fremdlizenz).
// Aufruf: node scripts/make-music.mjs [stil|all] [ausgabe.mp3]
// Stile: neon (Synthwave, 100 BPM), mystery (düster, 76 BPM), upbeat (hell, 118 BPM). Ohne Argument: alle drei
// nach assets/music/<name>.mp3. Die Stücke sind per Code erzeugt und nicht von Hand abgehört worden.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { run, FFMPEG } from '../src/render/ffmpeg.mjs';
import { rng } from '../src/lib/util.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 44100;

// Akkorde: root = Basston (MIDI), notes = Akkordtöne für Pad und Arpeggio.
const STYLES = {
  neon: {
    name: 'neon-pulse', bpm: 100, bass: 'pulse', arpSteps: 16, drums: 'full', padGain: 0.1, arpGain: 0.075, arpDuty: 0.3,
    chords: [{ root: 45, notes: [57, 60, 64] }, { root: 41, notes: [53, 57, 60] }, { root: 48, notes: [55, 60, 64] }, { root: 43, notes: [55, 59, 62] }],
  },
  mystery: {
    name: 'mystery-drift', bpm: 76, bass: 'long', arpSteps: 8, drums: 'soft', padGain: 0.17, arpGain: 0.06, arpDuty: 0.5,
    chords: [{ root: 38, notes: [50, 53, 57] }, { root: 34, notes: [50, 53, 58] }, { root: 41, notes: [53, 57, 60] }, { root: 45, notes: [49, 52, 57] }],
  },
  upbeat: {
    name: 'upbeat-spark', bpm: 118, bass: 'pulse', arpSteps: 16, drums: 'full', padGain: 0.08, arpGain: 0.08, arpDuty: 0.25,
    chords: [{ root: 48, notes: [60, 64, 67] }, { root: 43, notes: [55, 59, 62] }, { root: 45, notes: [57, 60, 64] }, { root: 41, notes: [53, 57, 60] }],
  },
};

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const saw = (ph) => 2 * (ph - Math.floor(ph + 0.5));
const square = (ph, duty = 0.5) => ((ph - Math.floor(ph)) < duty ? 1 : -1);

export function synthesize(style) {
  const beat = 60 / style.bpm;
  const bars = 16;
  const N = Math.round(bars * 4 * beat * SR);
  const L = new Float32Array(N);
  const R = new Float32Array(N);
  const noise = rng(42);

  function add(buf, start, len, fn, gain = 1) {
    const s0 = Math.max(0, Math.floor(start * SR));
    const n = Math.min(Math.floor(len * SR), N - s0);
    for (let i = 0; i < n; i++) buf[s0 + i] += fn(i / SR) * gain;
  }

  for (let bar = 0; bar < bars; bar++) {
    const ch = style.chords[bar % style.chords.length];
    const t0 = bar * 4 * beat;

    // Bass
    if (style.bass === 'pulse') {
      let lp = 0;
      for (let e = 0; e < 8; e++) {
        const f = mtof(ch.root + (e % 4 === 3 ? 12 : 0));
        add(L, t0 + (e * beat) / 2, beat / 2, (t) => {
          lp += (saw(f * t) * Math.exp(-t * 7) - lp) * 0.09;
          return lp;
        }, 0.55);
      }
    } else {
      let lp = 0;
      const f = mtof(ch.root);
      add(L, t0, 4 * beat, (t) => {
        lp += (saw(f * t) - lp) * 0.05;
        return lp * Math.min(1, t / 0.2) * Math.min(1, (4 * beat - t) / 0.4);
      }, 0.5);
    }

    // Pad: je zwei leicht verstimmte Sägezähne pro Akkordton
    for (const note of ch.notes) {
      for (const det of [-0.06, 0.06]) {
        const f = mtof(note + det);
        let lp = 0;
        add(L, t0, 4 * beat, (t) => {
          lp += (saw(f * t) - lp) * 0.06;
          return lp * Math.min(1, t / 0.4) * Math.min(1, (4 * beat - t) / 0.3);
        }, style.padGain);
      }
    }

    // Arpeggio
    const steps = style.arpSteps;
    for (let s = 0; s < steps; s++) {
      const f = mtof(ch.notes[s % 3] + 12 + (s % 8 === 7 ? 12 : 0));
      const pan = s % 2 ? 0.7 : 0.3;
      const gen = (t) => square(f * t, style.arpDuty) * Math.exp(-t * (steps === 16 ? 14 : 8));
      const st = t0 + (s * 4 * beat) / steps;
      add(L, st, 0.4, gen, style.arpGain * (1 - pan));
      add(R, st, 0.4, gen, style.arpGain * pan);
    }

    // Schlagzeug
    const kick = (st, g) => add(L, st, 0.3, (t) => Math.sin(2 * Math.PI * (45 * t + (75 * (1 - Math.exp(-t * 30))) / 30)) * Math.exp(-t * 11), g);
    if (style.drums === 'full') {
      for (let b = 0; b < 4; b++) {
        kick(t0 + b * beat, 0.6);
        if (b % 2 === 1) add(L, t0 + b * beat, 0.2, (t) => (noise() * 2 - 1) * Math.exp(-t * 22), 0.2);
      }
      let prev = 0;
      for (let e = 1; e < 8; e += 2) {
        add(L, t0 + (e * beat) / 2, 0.06, (t) => {
          const x = noise() * 2 - 1;
          const hp = x - prev;
          prev = x;
          return hp * Math.exp(-t * 60);
        }, 0.07);
      }
    } else if (style.drums === 'soft') {
      kick(t0, 0.4);
      kick(t0 + 2 * beat, 0.3);
    }
  }

  // Echo rechts (punktierte Achtel). Bass, Pad und Drums liegen auf L und werden nach R gespiegelt (mittig).
  const delay = Math.round(beat * 0.75 * SR);
  for (let i = 0; i < N; i++) {
    R[i] += (i - delay >= 0 ? R[i - delay] : 0) * 0.35 + L[i] * 0.85;
  }
  let peak = 0;
  for (let i = 0; i < N; i++) {
    L[i] = Math.tanh(L[i] * 1.1);
    R[i] = Math.tanh(R[i] * 1.1);
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  }
  const norm = peak > 0 ? 0.85 / peak : 1;
  const fade = Math.floor(0.01 * SR);
  const pcm = Buffer.alloc(N * 4);
  for (let i = 0; i < N; i++) {
    const g = norm * Math.min(1, i / fade, (N - 1 - i) / fade);
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * g)) * 32767), i * 4);
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * g)) * 32767), i * 4 + 2);
  }
  return { pcm, seconds: N / SR };
}

async function writeStyle(key, out) {
  const style = STYLES[key];
  const { pcm, seconds } = synthesize(style);
  const tmp = path.join(os.tmpdir(), `music-${key}-${process.pid}.raw`);
  fs.writeFileSync(tmp, pcm);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const r = await run(FFMPEG, ['-hide_banner', '-y', '-f', 's16le', '-ar', String(SR), '-ac', '2', '-i', tmp, '-c:a', 'libmp3lame', '-q:a', '4', out]);
  fs.rmSync(tmp, { force: true });
  if (r.code !== 0) throw new Error(r.stderr.slice(-600));
  console.log(`Musik geschrieben: ${out} (${style.name}, ${seconds.toFixed(1)} s, ${style.bpm} BPM, ${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = process.argv[2] || 'all';
  const keys = arg === 'all' ? Object.keys(STYLES) : [arg];
  for (const key of keys) {
    if (!STYLES[key]) {
      console.error(`Unbekannter Stil "${key}". Erlaubt: ${Object.keys(STYLES).join(', ')}, all`);
      process.exit(2);
    }
    await writeStyle(key, path.resolve(arg !== 'all' && process.argv[3] ? process.argv[3] : path.join(ROOT, 'assets/music', `${STYLES[key].name}.mp3`)));
  }
}
