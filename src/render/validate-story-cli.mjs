#!/usr/bin/env node
// Prüft eine story.json und schätzt die Länge aus der Wortzahl, noch vor der Sprachausgabe.
// Aufruf: npm run validate-story -- projects/<name>

import fs from 'node:fs';
import path from 'node:path';
import { validateStory, estimateSeconds, WORDS_PER_SECOND } from './compose.mjs';
import { LIMITS } from '../lib/presets.js';

const target = process.argv[2];
if (!target) {
  console.error('Aufruf: validate-story-cli.mjs <projektordner|story.json>');
  process.exit(2);
}
const file = fs.existsSync(target) && fs.statSync(target).isDirectory() ? path.join(target, 'story.json') : target;
const story = JSON.parse(fs.readFileSync(file, 'utf8'));
const errors = validateStory(story);
const est = estimateSeconds(story);
const hookWords = (story.hook?.text || '').trim().split(/\s+/).filter(Boolean).length;
const notes = [];
if (hookWords > 9) notes.push(`Hook hat ${hookWords} Wörter (empfohlen höchstens 9).`);
if (est.seconds < LIMITS.minDuration) notes.push(`Geschätzte Länge ${est.seconds} s ist kürzer als ${LIMITS.minDuration} s. Etwa ${Math.ceil((LIMITS.minDuration + 3 - est.seconds) * WORDS_PER_SECOND)} Wörter ergänzen.`);
if (est.seconds > LIMITS.maxDuration) notes.push(`Geschätzte Länge ${est.seconds} s ist länger als ${LIMITS.maxDuration} s. Etwa ${Math.ceil((est.seconds - LIMITS.maxDuration + 3) * WORDS_PER_SECOND)} Wörter kürzen.`);
if (!story.meta?.loop) notes.push('meta.loop ist nicht gesetzt: das Ende sollte den Hook wieder aufgreifen.');
if (!story.idea?.sources?.length) notes.push('idea.sources fehlt: Fakten brauchen Quellen.');
const long = (story.beats || []).filter((b) => (b.text || '').split(/\s+/).length > 24);
if (long.length) notes.push(`${long.length} Beat(s) mit mehr als 24 Wörtern. Kürzer teilen.`);
const cues = (story.beats || []).filter((b) => b.cue).length;
if (cues > 3) notes.push(`${cues} Höhepunkt-Effekte (cue). Höchstens 2 bis 3 wirken stark.`);

console.log(`${story.beats?.length ?? 0} Beats, ${est.words} Wörter, geschätzt ${est.seconds} s (Ziel ${LIMITS.minDuration}-${LIMITS.maxDuration} s)`);
notes.forEach((n) => console.log(`Hinweis: ${n}`));
errors.forEach((e) => console.log(`Fehler:  ${e}`));
console.log(errors.length ? `\n${errors.length} Fehler.` : '\nstory.json ist gültig.');
process.exit(errors.length ? 1 : 0);
