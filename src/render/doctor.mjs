#!/usr/bin/env node
// Prüft, ob die Render-Umgebung vollständig ist. Aufruf: npm run doctor

import { spawnSync } from 'node:child_process';
import { FFMPEG, FFPROBE, run } from './ffmpeg.mjs';
import { findBrowser, launchWithFallback } from './browser.mjs';

let failed = false;
const row = (ok, label, detail = '') => {
  if (!ok) failed = true;
  console.log(`${ok ? 'OK    ' : 'FEHLT '} ${label}${detail ? `: ${detail}` : ''}`);
};

const major = Number(process.versions.node.split('.')[0]);
row(major >= 18, 'Node.js', `v${process.versions.node} (ab 18 nötig)`);

for (const [label, bin] of [['FFmpeg', FFMPEG], ['FFprobe', FFPROBE]]) {
  try {
    const r = await run(bin, ['-version']);
    row(r.code === 0, label, r.stdout.toString().split('\n')[0]);
  } catch (e) {
    row(false, label, `${bin} nicht ausführbar (${e.code || e.message}). npm install ausführen.`);
  }
}

const browserPath = findBrowser();
row(!!browserPath, 'Browser', browserPath || 'Chrome, Edge oder Chromium installieren oder BROWSER_PATH setzen');
if (browserPath) {
  try {
    const { browser, info } = await launchWithFallback({ executablePath: browserPath, width: 360, height: 640 });
    row(true, 'WebGL2', `${info.renderer} (${info.software ? 'Software, langsamer' : 'GPU'})`);
    await browser.close();
  } catch (e) {
    row(false, 'WebGL2', e.message);
  }
}

// Optionale Werkzeuge
const py = spawnSync(process.platform === 'win32' ? 'python' : 'python3', ['-c', 'import edge_tts;print(edge_tts.__file__)'], { encoding: 'utf8' });
console.log(`${py.status === 0 ? 'OK    ' : 'optional'} edge-tts (Sprachausgabe): ${py.status === 0 ? 'installiert' : 'pip install edge-tts oder: uv run --with edge-tts python scripts/tts.py'}`);

console.log(failed ? '\nUmgebung unvollständig.' : '\nUmgebung bereit.');
process.exit(failed ? 1 : 0);
