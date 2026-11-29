const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');(async () => {
const root = process.cwd(); const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': mime[path.extname(p)] || 'application/octet-stream' }); r.end(d); } }); });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const port = srv.address().port;
const [mode, ...args] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
async function page() { const ctx = await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 }); const p = await ctx.newPage(); p.on('pageerror', e => console.error('PAGEERR', e.message)); p.on('console', m => { if (m.type() === 'error') console.error('CONSOLE', m.text()); }); await p.goto(`http://127.0.0.1:${port}/index.html`); await p.waitForFunction('window.READY===true', null, { timeout: 60000 }); return p; }
if (mode === 'stills') {
  fs.mkdirSync('stills', { recursive: true }); const p = await page();
  for (const t of args.map(Number)) { await p.evaluate(t => window.renderAt(t), t); await p.screenshot({ path: `stills/t${t.toFixed(2)}.png` }); console.log('still', t); }
} else if (mode === 'frames') {
  const [from, to, workers, out] = [+args[0], +args[1], +args[2], args[3]]; fs.mkdirSync(out, { recursive: true });
  const pages = await Promise.all(Array.from({ length: workers }, page)); let next = from; const t0 = Date.now();
  await Promise.all(pages.map(async p => { while (true) { const i = next++; if (i >= to) break; await p.evaluate(t => window.renderAt(t), i / 30); await p.screenshot({ path: `${out}/f${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93 }); if (i % 30 === 0) console.log('frame', i, ((Date.now() - t0) / 1000).toFixed(0) + 's'); } }));
}
await browser.close(); srv.close();
})();
