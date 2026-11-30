// Prüft eine scene.json auf Regeln für Zuschauerbindung (Retention). Rein rechnerisch, ohne Render.
// Das ist ein Werkzeug gegen häufige Fehler (lange Einstellungen, Leerlauf, fehlender Hook),
// keine Vorhersage, ob ein Video viral geht. Die Regeln und ihre Begründung stehen in docs/VIRAL-PLAYBOOK.md.

import { RETENTION, LIMITS } from '../lib/presets.js';

export function lintRetention(scene) {
  const findings = [];
  let penalty = 0;
  const dur = scene.duration || 0;
  const add = (level, id, msg, p = 0) => {
    findings.push({ level, id, msg, penalty: p });
    penalty += p;
  };

  const shots = [...(scene.shots || [])].sort((a, b) => a.start - b.start);
  const lengths = shots.map((s) => s.end - s.start);
  const avg = lengths.length ? lengths.reduce((a, b) => a + b, 0) / lengths.length : 0;
  const longest = lengths.length ? Math.max(...lengths) : 0;
  const perMinute = dur ? (shots.length / dur) * 60 : 0;

  // Hook
  const hook = scene.hook;
  if (!hook) add('warn', 'hook', 'Kein Hook-Titel. Die ersten 2 Sekunden entscheiden, ob jemand weiterschaut.', 20);
  else {
    if (hook.duration > LIMITS.hookMaxSeconds) add('warn', 'hook-length', `Hook-Titel ${hook.duration} s lang (empfohlen höchstens ${LIMITS.hookMaxSeconds} s).`, 5);
    const words = hook.text.trim().split(/\s+/).length;
    if (words > 9) add('warn', 'hook-words', `Hook hat ${words} Wörter. Unter 9 Wörtern ist er in 2 Sekunden lesbar.`, 5);
  }

  // Tempo der Schnitte
  if (avg > RETENTION.maxAvgShotSeconds) add('warn', 'avg-shot', `Einstellungen im Schnitt ${avg.toFixed(1)} s lang (Ziel höchstens ${RETENTION.maxAvgShotSeconds} s). Häufiger schneiden.`, Math.min(20, Math.round((avg - RETENTION.maxAvgShotSeconds) * 8)));
  const tooLong = lengths.filter((l) => l > RETENTION.maxShotSeconds);
  if (tooLong.length) add('warn', 'long-shot', `${tooLong.length} Einstellung(en) länger als ${RETENTION.maxShotSeconds} s (längste ${longest.toFixed(1)} s).`, Math.min(15, tooLong.length * 5));
  if (dur >= 30 && perMinute < RETENTION.minShotsPerMinute) add('warn', 'cut-rate', `Nur ${perMinute.toFixed(1)} Einstellungen pro Minute (Ziel mindestens ${RETENTION.minShotsPerMinute}).`, 10);

  // Kamera-Abwechslung
  let run = 1;
  let runPenalty = 0;
  for (let i = 1; i < shots.length; i++) {
    run = (shots[i].camera ?? 'static') === (shots[i - 1].camera ?? 'static') ? run + 1 : 1;
    if (run > RETENTION.maxSameCameraInRow) runPenalty += 3;
  }
  if (runPenalty) add('warn', 'camera-variety', `Dasselbe Kamera-Preset mehr als ${RETENTION.maxSameCameraInRow}-mal hintereinander.`, Math.min(9, runPenalty));

  // Untertitel: Abdeckung und Leerlauf
  const caps = [...(scene.captions || [])].sort((a, b) => a.start - b.start);
  const covered = caps.reduce((sum, c) => sum + Math.max(0, c.end - c.start), 0);
  const coverage = dur ? covered / dur : 0;
  if (dur && coverage < RETENTION.minCaptionCoverage) add('warn', 'caption-coverage', `Untertitel decken nur ${(coverage * 100).toFixed(0)} % der Zeit ab (Ziel mindestens ${RETENTION.minCaptionCoverage * 100} %).`, Math.min(20, Math.round((RETENTION.minCaptionCoverage - coverage) * 50)));
  let gaps = 0;
  let cursor = 0;
  for (const c of caps) {
    if (c.start - cursor > RETENTION.maxCaptionGapSeconds) gaps++;
    cursor = Math.max(cursor, c.end);
  }
  if (dur && dur - cursor > RETENTION.maxCaptionGapSeconds + 1) gaps++;
  if (gaps) add('warn', 'dead-air', `${gaps} Stelle(n) mit mehr als ${RETENTION.maxCaptionGapSeconds} s ohne Text oder Sprache.`, Math.min(12, gaps * 3));

  // Länge, Ton, Schleife
  const minLen = scene.qc?.min ?? LIMITS.minDuration;
  const maxLen = scene.qc?.max ?? LIMITS.maxDuration;
  if (dur && (dur < minLen || dur > maxLen)) add('warn', 'duration', `Länge ${dur.toFixed(0)} s liegt außerhalb ${minLen}-${maxLen} s.`, 15);
  if (!scene.audio?.voiceover) add('warn', 'voiceover', 'Keine Sprache. Videos mit Stimme halten die Zuschauer länger.', 10);
  if (!scene.meta?.loop) add('warn', 'loop', 'Das Ende führt nicht zurück zum Anfang (meta.loop). Eine Schleife erhöht Wiederholungen.', 5);

  const score = Math.max(0, 100 - penalty);
  return {
    score,
    pass: score >= RETENTION.minPassScore,
    findings,
    stats: {
      shots: shots.length, avgShotSeconds: round(avg), longestShotSeconds: round(longest), shotsPerMinute: round(perMinute),
      captionCoverage: round(coverage), deadAirSpots: gaps, duration: dur,
    },
  };
}

const round = (v) => Math.round(v * 100) / 100;

export function formatLint(result) {
  const lines = [`Retention-Check: ${result.score}/100 (${result.pass ? 'bestanden' : `unter ${RETENTION.minPassScore}, überarbeiten`})`];
  const s = result.stats;
  lines.push(`  ${s.shots} Einstellungen, im Schnitt ${s.avgShotSeconds} s, ${s.shotsPerMinute} pro Minute, Untertitel-Abdeckung ${(s.captionCoverage * 100).toFixed(0)} %`);
  for (const f of result.findings) lines.push(`  - ${f.msg} (-${f.penalty})`);
  return lines.join('\n');
}
