// Findet einen Chromium-basierten Browser und startet ihn mit WebGL (GPU, sonst Software).

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

function globDirs(root, prefix) {
  try {
    return fs.readdirSync(root).filter((d) => d.startsWith(prefix)).map((d) => path.join(root, d));
  } catch {
    return [];
  }
}

export function findBrowser(explicit) {
  const env = explicit || process.env.BROWSER_PATH || process.env.CHROME_PATH || process.env.PUPPETEER_EXECUTABLE_PATH;
  if (env) return fs.existsSync(env) ? env : null;
  const home = os.homedir();
  const candidates = [];
  if (process.platform === 'win32') {
    const pf = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
    for (const base of pf) {
      candidates.push(path.join(base, 'Google/Chrome/Application/chrome.exe'));
      candidates.push(path.join(base, 'Microsoft/Edge/Application/msedge.exe'));
      candidates.push(path.join(base, 'Chromium/Application/chrome.exe'));
    }
  } else if (process.platform === 'darwin') {
    candidates.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
    candidates.push('/Applications/Chromium.app/Contents/MacOS/Chromium');
    candidates.push('/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge');
  } else {
    candidates.push('/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/opt/google/chrome/chrome');
    for (const d of globDirs(path.join(home, '.cache/ms-playwright'), 'chromium')) {
      candidates.push(path.join(d, 'chrome-linux/chrome'), path.join(d, 'chrome-linux64/chrome'));
    }
    for (const d of globDirs(path.join(home, '.cache/puppeteer/chrome'), 'linux')) {
      candidates.push(path.join(d, 'chrome-linux64/chrome'));
    }
    for (const d of globDirs('/opt/pw-browsers', 'chromium')) {
      candidates.push(path.join(d, 'chrome-linux/chrome'), path.join(d, 'chrome-linux64/chrome'));
    }
  }
  return candidates.find((c) => fs.existsSync(c)) || null;
}

const BASE_ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--ignore-gpu-blocklist', '--enable-webgl', '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb'];
const GPU_ARGS = ['--use-gl=angle'];
const SOFT_ARGS = ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader'];

export async function launch({ executablePath, software = false, width, height }) {
  const args = [...BASE_ARGS, ...(software ? SOFT_ARGS : GPU_ARGS), `--window-size=${width},${height}`];
  const browser = await puppeteer.launch({ executablePath, headless: true, args, defaultViewport: { width, height, deviceScaleFactor: 1 } });
  return browser;
}

/** Prüft, ob WebGL2 verfügbar ist, und gibt den Grafiktreiber-Namen zurück. */
export async function probeWebGL(browser) {
  const page = await browser.newPage();
  try {
    return await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return { ok: false, renderer: null };
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return { ok: true, renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unbekannt' };
    });
  } finally {
    await page.close();
  }
}

/** Startet mit GPU und fällt bei fehlendem WebGL auf Software-Rendering (SwiftShader) zurück. */
export async function launchWithFallback({ executablePath, forceSoftware = false, width, height, log = () => {} }) {
  const order = forceSoftware ? [true] : [false, true];
  let lastInfo = null;
  for (const software of order) {
    const browser = await launch({ executablePath, software, width, height });
    const info = await probeWebGL(browser);
    if (info.ok) {
      log(`WebGL: ${info.renderer} (${software ? 'Software' : 'GPU'})`);
      return { browser, info: { ...info, software } };
    }
    lastInfo = info;
    await browser.close();
  }
  throw new Error(`Kein WebGL2 im Browser verfügbar (${JSON.stringify(lastInfo)}).`);
}
