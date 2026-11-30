#!/usr/bin/env node
// Von der Story zum fertigen Video in einem Befehl:
//   story.json -> Sprache und Untertitel (tts.py) -> scene.json (compose) -> Prüfung -> Render -> Qualitätsprüfung
//
// Aufruf: npm run build-video -- projects/<name> [--preview] [--skip-tts] [--compose-only] [--no-render] [--allow-length]
// Postet nie etwas. Gibt am Ende eine kurze Zusammenfassung aus (Exit-Code 1 bei Fehlern oder FAIL).

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { composeScene, validateStory } from './compose.mjs';
import { loadScene, validateScene } from './scene.mjs';
import { lintRetention, formatLint } from '../qc/retention.mjs';
import { renderProject } from './render.mjs';
import { main as qc } from '../qc/qc.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** Findet einen Aufruf für Python mit edge-tts: vorhandene Installation, sonst uv, sonst Fehler. */
export function findTtsRunner(env = process.env) {
  if (env.TTS_PYTHON) return { cmd: env.TTS_PYTHON, args: [] };
  const probe = (cmd, args) => spawnSync(cmd, [...args, '-c', 'import edge_tts'], { stdio: 'ignore' }).status === 0;
  // Unter Windows ist "python3" meist nur ein Platzhalter des Microsoft Store und lässt sich nicht sauber aus Node starten.
  const candidates = process.platform === 'win32' ? [['python', []], ['py', ['-3']]] : [['python3', []], ['python', []]];
  for (const [cmd, args] of candidates) {
    if (probe(cmd, args)) return { cmd, args };
  }
  const uvCandidates = ['uv', path.join(process.env.APPDATA || '', 'Python/Python312/Scripts/uv.exe'), path.join(process.env.HOME || '', '.local/bin/uv')];
  for (const uv of uvCandidates) {
    if (uv && spawnSync(uv, ['--version'], { stdio: 'ignore' }).status === 0) return { cmd: uv, args: ['run', '--with', 'edge-tts', 'python'] };
  }
  return null;
}

export function runTts(projectDir) {
  const runner = findTtsRunner();
  if (!runner) throw new Error('Weder Python mit edge-tts noch uv gefunden. Installieren mit: pip install edge-tts');
  const r = spawnSync(runner.cmd, [...runner.args, path.join(ROOT, 'scripts/tts.py'), path.join(projectDir, 'story.json'), '--out-dir', path.join(projectDir, 'audio')], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('Sprachausgabe fehlgeschlagen (siehe Meldung oben). Das braucht eine Internetverbindung.');
}

export async function build(argv) {
  // Flags ohne Wert (--preview) und mit Wert (--scale3d 0.6) trennen.
  const withValue = new Set(['--scale3d', '--scale', '--workers', '--crf']);
  const flags = new Set();
  const values = {};
  let target = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) target = target ?? a;
    else if (withValue.has(a)) values[a] = argv[++i];
    else flags.add(a);
  }
  if (!target) throw new Error('Aufruf: build.mjs <projektordner> [--preview] [--skip-tts] [--compose-only] [--no-render] [--allow-length] [--software] [--scale3d 0.6]');
  const projectDir = path.resolve(target);
  const storyPath = path.join(projectDir, 'story.json');
  if (!fs.existsSync(storyPath)) throw new Error(`story.json nicht gefunden: ${storyPath}`);

  const story = JSON.parse(fs.readFileSync(storyPath, 'utf8'));
  const storyErrors = validateStory(story);
  if (storyErrors.length) throw new Error(`story.json ist ungültig:\n- ${storyErrors.join('\n- ')}`);

  const capPath = path.join(projectDir, 'audio/captions.json');
  if (!flags.has('--skip-tts') || !fs.existsSync(capPath)) {
    console.log('== 1/4 Sprache und Untertitel');
    runTts(projectDir);
  } else {
    console.log('== 1/4 Sprache: vorhandene Dateien werden verwendet (--skip-tts)');
  }
  const tts = JSON.parse(fs.readFileSync(capPath, 'utf8'));

  console.log('== 2/4 Szene zusammenbauen');
  const scene = composeScene(story, tts, { allowLength: flags.has('--allow-length') });
  fs.writeFileSync(path.join(projectDir, 'scene.json'), JSON.stringify(scene, null, 2));
  console.log(`   ${scene.shots.length} Einstellungen, ${scene.characters.length} Figur(en), ${scene.audio.sfx.length} Soundeffekte, ${scene.duration.toFixed(1)} s`);

  console.log('== 3/4 Prüfung');
  const loaded = loadScene(path.join(projectDir, 'scene.json'));
  const { errors, warnings } = validateScene(loaded.scene, { baseDir: loaded.baseDir });
  warnings.forEach((w) => console.log(`   Warnung: ${w}`));
  if (errors.length) throw new Error(`scene.json ist ungültig:\n- ${errors.join('\n- ')}`);
  const lint = lintRetention(loaded.scene);
  console.log(formatLint(lint).replace(/^/gm, '   '));
  if (flags.has('--compose-only') || flags.has('--no-render')) return { scene: loaded.scene, lint, rendered: false };

  console.log('== 4/4 Rendern und Qualitätsprüfung');
  const renderArgs = [projectDir, ...[...flags].filter((f) => ['--preview', '--software'].includes(f)), ...Object.entries(values).flat()];
  const stats = await renderProject(renderArgs);
  const reduced = flags.has('--preview') || '--scale' in values;
  const code = reduced ? 0 : await qc([stats.file, '--scene', path.join(projectDir, 'scene.json')]);
  if (reduced) console.log('Vorschau-Render: Formatprüfung übersprungen. Für die Freigabe ohne --preview bauen.');
  return { scene: loaded.scene, lint, stats, qcCode: code, rendered: true };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  build(process.argv.slice(2)).then((r) => process.exit(r.qcCode ? 1 : 0), (e) => {
    console.error(`\nFehlgeschlagen: ${e.message}`);
    process.exit(1);
  });
}
