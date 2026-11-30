#!/usr/bin/env node
// Ein Befehl für Render und Qualitätsprüfung: npm run make -- projects/<name> [Render-Optionen]
// Gibt am Ende die Freigabe-Zusammenfassung aus. Postet nie etwas.

import path from 'node:path';
import fs from 'node:fs';
import { renderProject } from './render.mjs';
import { main as qc } from '../qc/qc.mjs';

const argv = process.argv.slice(2);
const target = argv.find((a) => !a.startsWith('--'));
if (!target) {
  console.error('Aufruf: make.mjs <projektordner> [--preview] [--scale 0.5] [--out datei.mp4]');
  process.exit(2);
}

try {
  const stats = await renderProject(argv);
  if (stats.still) process.exit(0);
  const dir = fs.statSync(target).isDirectory() ? target : path.dirname(target);
  const sceneFile = path.join(dir, 'scene.json');
  console.log('\n--- Qualitätsprüfung ---');
  // Vorschau (--preview/--scale) hat absichtlich nicht das Zielformat, daher dort nur die Länge prüfen.
  const reduced = argv.includes('--preview') || argv.includes('--scale') || argv.includes('--frames');
  const code = reduced ? 0 : await qc([stats.file, '--scene', sceneFile]);
  if (reduced) console.log('Vorschau-Render: Formatprüfung übersprungen. Für die Freigabe ohne --preview rendern.');
  process.exit(code);
} catch (e) {
  console.error(`\nFehlgeschlagen: ${e.message}`);
  process.exit(1);
}
