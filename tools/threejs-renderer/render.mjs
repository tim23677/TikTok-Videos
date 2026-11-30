// Rendert eine Three.js-Szene Bild für Bild nach PNG (Headless-Chromium, CPU-WebGL).
// Aufruf: node render.mjs --scene scenes/particles-title.html --out ../../projects/x/renders/shot01 \
//           --frames 90 --fps 30 --width 1080 --height 1920 --params '{"title":"HALLO"}' [--start 1]
// Vorhandene PNG-Dateien werden übersprungen (Fortsetzen nach Abbruch).
import { createServer } from 'node:http';
import { readFile, mkdir, access } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a, []));
const here = path.dirname(fileURLToPath(import.meta.url));
const frames = parseInt(args.frames ?? '30'), fps = parseInt(args.fps ?? '30'), start = parseInt(args.start ?? '1');
const W = parseInt(args.width ?? '1080'), H = parseInt(args.height ?? '1920');
const params = JSON.parse(args.params ?? '{}');
if (!args.scene || !args.out) { console.error('--scene und --out sind nötig'); process.exit(2); }
const out = path.resolve(args.out); await mkdir(out, { recursive: true });

const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  try {
    const url = decodeURIComponent(req.url.split('?')[0]);
    const file = path.join(here, url === '/' ? args.scene : url.replace(/^\//, ''));
    if (!path.resolve(file).startsWith(here)) { res.writeHead(403).end(); return; }
    const buf = await readFile(file);
    res.writeHead(200, { 'content-type': mime[path.extname(file)] ?? 'application/octet-stream' }).end(buf);
  } catch { res.writeHead(404).end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch {
  try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch { console.error('playwright nicht gefunden (npm i -g playwright oder im Ordner installieren)'); process.exit(3); }
}
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
page.on('pageerror', e => console.error('Seitenfehler:', e.message));
await page.goto(`http://127.0.0.1:${port}/?w=${W}&h=${H}`);
await page.waitForFunction('window.__ready === true', null, { timeout: 60000 });
await page.evaluate(p => window.__init && window.__init(p), params);
let done = 0, skipped = 0; const t0 = Date.now();
for (let i = 0; i < frames; i++) {
  const n = start + i; const f = path.join(out, `f_${String(n).padStart(4, '0')}.png`);
  try { await access(f); skipped++; continue; } catch {}
  await page.evaluate(([t, i, total]) => window.__render(t, i, total), [i / fps, i, frames]);
  await page.screenshot({ path: f, type: 'png' });
  done++;
}
await browser.close(); server.close();
console.log(`Three.js: ${done} Frames gerendert, ${skipped} übersprungen, ${((Date.now() - t0) / 1000).toFixed(1)} s, Ordner ${out}`);
