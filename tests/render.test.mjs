// Integrationstests mit echtem Browser und FFmpeg. Werden übersprungen, wenn kein Browser vorhanden ist.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { findBrowser } from '../src/render/browser.mjs';
import { renderProject } from '../src/render/render.mjs';
import { run, FFPROBE } from '../src/render/ffmpeg.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROJECT = path.join(ROOT, 'projects/2026-11-30-beispiel-neon-roboter');
const skip = findBrowser() ? false : 'Kein Chrome/Edge/Chromium gefunden';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tiktok-render-test-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('Standbild: gleiche Zeit ergibt zweimal exakt dasselbe Bild (deterministisch)', { skip, timeout: 120000 }, async () => {
  const a = path.join(tmp, 'a.png');
  const b = path.join(tmp, 'b.png');
  await renderProject([PROJECT, '--still', '5.0', '--scale', '0.25', '--out', a]);
  await renderProject([PROJECT, '--still', '5.0', '--scale', '0.25', '--out', b]);
  const A = fs.readFileSync(a);
  assert.ok(A.length > 5000, 'Bild ist nicht leer');
  assert.ok(A.equals(fs.readFileSync(b)), 'Frames unterscheiden sich zwischen zwei Läufen');
});

test('Verschiedene Zeiten ergeben verschiedene Bilder (Szene bewegt sich)', { skip, timeout: 120000 }, async () => {
  const a = path.join(tmp, 't1.png');
  const b = path.join(tmp, 't2.png');
  await renderProject([PROJECT, '--still', '1.0', '--scale', '0.25', '--out', a]);
  await renderProject([PROJECT, '--still', '13.0', '--scale', '0.25', '--out', b]);
  assert.ok(!fs.readFileSync(a).equals(fs.readFileSync(b)));
});

test('Kurzer Render erzeugt gültiges H.264-Video mit geraden Maßen', { skip, timeout: 180000 }, async () => {
  const out = path.join(tmp, 'kurz.mp4');
  const stats = await renderProject([PROJECT, '--frames', '0-12', '--scale', '0.25', '--no-audio', '--out', out]);
  assert.equal(stats.frames, 12);
  const r = await run(FFPROBE, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,width,height,nb_frames,pix_fmt', '-of', 'json', out]);
  const s = JSON.parse(r.stdout.toString()).streams[0];
  assert.equal(s.codec_name, 'h264');
  assert.equal(s.pix_fmt, 'yuv420p');
  assert.equal(s.width % 2, 0);
  assert.equal(s.height % 2, 0);
  assert.equal(Number(s.nb_frames), 12);
});

test('Ungültige Szene bricht mit klarer Meldung ab, ohne Browser zu starten', { timeout: 30000 }, async () => {
  const bad = path.join(tmp, 'bad');
  fs.mkdirSync(bad);
  fs.writeFileSync(path.join(bad, 'scene.json'), JSON.stringify({ duration: 5, environment: 'mond' }));
  await assert.rejects(() => renderProject([bad]), /ungültig/);
});
