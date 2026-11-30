// Startet alle Tests unter tests/*.test.mjs. Eine eigene Liste statt "node --test <ordner>",
// weil sich das Verhalten des Ordner-Arguments zwischen Node 18, 20 und 22 unterscheidet
// und ein Scan des Repos sonst in .claude/skills und tools/ fremde Tests einsammeln würde.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.test.mjs')).map((f) => path.join(dir, f));
const r = spawnSync(process.execPath, ['--test', ...files, ...process.argv.slice(2)], { stdio: 'inherit' });
process.exit(r.status ?? 1);
