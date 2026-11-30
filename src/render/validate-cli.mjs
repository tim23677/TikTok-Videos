#!/usr/bin/env node
// Prüft eine scene.json, ohne zu rendern. Aufruf: npm run validate -- projects/<name>

import fs from 'node:fs';
import path from 'node:path';
import { loadScene, validateScene } from './scene.mjs';
import { lintRetention, formatLint } from '../qc/retention.mjs';

const target = process.argv[2];
if (!target) {
  console.error('Aufruf: validate-cli.mjs <projektordner|scene.json>');
  process.exit(2);
}
const p = fs.existsSync(target) && fs.statSync(target).isDirectory() ? path.join(target, 'scene.json') : target;
const { scene, baseDir } = loadScene(p);
const { errors, warnings } = validateScene(scene, { baseDir });
warnings.forEach((w) => console.log(`Warnung: ${w}`));
errors.forEach((e) => console.log(`Fehler:  ${e}`));
if (!errors.length) console.log(`
${formatLint(lintRetention(scene))}`);
console.log(errors.length ? `\n${errors.length} Fehler, ${warnings.length} Warnungen.` : `\nOK (${warnings.length} Warnungen).`);
process.exit(errors.length ? 1 : 0);
