---
name: neues-video
description: Kompletter Workflow vom Handy aus. Findet selbst eine Idee, schreibt Skript und Stimme, rendert ein 60 bis 100 Sekunden langes 3D-Video, prüft es und legt es im GitHub-Repo ab. Verwenden bei "neues Video", "mach ein Video", "/neues-video" oder wenn ohne weitere Angaben ein TikTok-Video entstehen soll.
---

# Workflow: neues Video, von der Idee bis zum fertigen MP4

Du führst den gesamten Ablauf selbst aus und fragst nur, wenn dir etwas fehlt, das du nicht entscheiden kannst. Ein optionales Thema oder eine Vorgabe steht im Auftrag. Der Nutzer sitzt am Handy: halte Zwischenmeldungen kurz (eine Zeile pro Phase), und liefere am Ende den Link zum Video.

Bezugsdateien: `channel.json` (Kanal, Figuren, Stimmen), `docs/VIRAL-PLAYBOOK.md` (Regeln), `docs/3D-PIPELINE.md` (Technik), `docs/WORKFLOW.md` (Ablauf und Fehlerbehebung).

## Agenten aufrufen

Rufe die Agenten mit dem Agent-Werkzeug über ihren Namen auf (`trend-scout`, `viral-strategist`, `story-writer`, `scene-director`, `viral-critic`, `fact-checker`, `qc-reviewer`, `publisher-copywriter`). Stehen sie in dieser Sitzung nicht als Agententyp zur Verfügung, starte einen `general-purpose`-Agenten und gib ihm die Anweisung, zuerst `.claude/agents/<name>.md` zu lesen und genau zu befolgen. Unabhängige Agenten startest du gleichzeitig.

Der Auftrag an jeden Agenten nennt den Projektordner `projects/JJJJ-MM-TT-<kurzname>/` (Datum mit `date +%F`, Kurzname aus dem Thema in Kleinbuchstaben ohne Sonderzeichen), die Eingaben aus den Vorphasen und was zurückkommen soll.

## Phasen

**0. Umgebung**
- `npm install`, falls `node_modules/` fehlt. Dann `npm run doctor`. Meldet es ein Problem mit dem Browser, lies `docs/WORKFLOW.md` Abschnitt "Wenn Rendern in der Sitzung nicht geht".
- Lies `channel.json` und `ideas/log.json`.

**1. Idee** → Agent `trend-scout`. Übergib Thema/Vorgabe des Nutzers, falls vorhanden. Du bekommst eine bewertete Rangliste mit Quellen. Nimm die Empfehlung, außer sie verletzt eine Regel aus `channel.json`. Frage den Nutzer nicht, entscheide selbst und nenne die Wahl in einer Zeile.

**2. Strategie** → Agent `viral-strategist` mit der gewählten Idee. Ergebnis: `projects/<name>/strategy.md`.

**3. Skript** → Agent `story-writer`. Ergebnis: `story.json` und `script.md`. Prüfe danach selbst: `npm run validate-story -- projects/<name>`. Liegt die geschätzte Länge außerhalb 60 bis 100 Sekunden oder gibt es Fehler, lass den Autor nachbessern.

**4. Regie** → Agent `scene-director` verfeinert `story.json` (Emotionen, Reaktionen, Höhepunkte, Look).

**5. Prüfung des Skripts** → `viral-critic` und `fact-checker` gleichzeitig.
- Urteil ÜBERARBEITEN oder STOPP: Korrekturen an `story-writer` zurückgeben (und bei Bedarf `scene-director`). Höchstens zwei Runden, dann mit dem besten Stand weiter und die offenen Punkte in der Abschlussmeldung nennen.
- Bei STOPP wegen eines falschen oder unbelegten Kernfakts oder wegen einer lebenden Privatperson: Idee verwerfen, die Reserve-Idee aus Phase 1 nehmen und ab Phase 2 neu beginnen.

**6. Bauen** → `npm run build-video -- projects/<name>`. Das erzeugt Sprache und Untertitel, baut `scene.json`, führt den Retention-Check aus, rendert und prüft das Video (der Befehl nennt jeden Schritt). Zusätzliche Optionen: `--skip-tts` (vorhandene Sprache nutzen), `--preview` (schnelle Vorschau in kleiner Auflösung), `--software` (ohne GPU), `--scale3d 0.6` (kleinere 3D-Auflösung, schneller).
- Für die Länge des Rendern gilt: mit GPU etwa 0,2 Sekunden pro Bild (100 Sekunden Video in rund 10 Minuten), ohne GPU etwa 0,5 bis 1 Sekunde pro Bild (100 Sekunden Video in 25 bis 50 Minuten oder mehr). Starte langes Rendern im Hintergrund (`run_in_background`) und warte auf die Benachrichtigung, frage nicht in kurzen Abständen nach.
- Scheitert die Länge (Sprache zu kurz oder zu lang) oder der Retention-Check bleibt unter 80, geh zurück zu Phase 3 oder 4 und korrigiere dort. Verlängere nie durch Füllmaterial.
- Geht Rendern oder Sprachausgabe in dieser Sitzung nicht (kein Browser, kein Internet für die Stimme), nutze den Weg über die GitHub-Action: siehe `docs/WORKFLOW.md`. Dann legst du `projects/<name>/render.request` an, committest Projekt und Marker und pushst. Die Action baut das Video und legt es im Repo ab.

**7. Endkontrolle** → Agent `qc-reviewer` (sieht sich Standbilder aus dem fertigen Video an). Bei KORREKTUR: Änderungen in `story.json` umsetzen und Phase 6 mit `--skip-tts` wiederholen (neue Sprache nur, wenn sich Text geändert hat). Höchstens zwei Durchläufe.

**8. Posting-Texte** → Agent `publisher-copywriter` schreibt `projects/<name>/post.md`. Du postest nichts.

**9. Ablegen im Repo**
- Trage das Thema in `ideas/log.json` ein: `{ "date", "slug", "topic", "hook", "score" (Retention-Check), "sources", "video": "videos/<name>.mp4", "results": null }`.
- Committe `videos/<name>.mp4`, den Projektordner und `ideas/log.json` mit einer deutschen Nachricht und pushe. Versuche `git push` auf den aktuellen Branch und zusätzlich `git push origin HEAD:main`. Scheitert das Zweite (zum Beispiel weil die Sitzung nur auf ihren Branch schreiben darf), sage es ehrlich und nenne den Branch.
- Das Repo ist öffentlich: das Video ist danach für alle sichtbar. Erwähne das in der Abschlussmeldung.

**10. Abschlussmeldung** (kurz, für das Handy, auf Deutsch)
1. Link zum Video: `https://github.com/<Besitzer>/<Repo>/blob/<Branch>/videos/<name>.mp4` (Besitzer und Repo aus `git remote get-url origin`). Auf GitHub spielt es direkt im Browser.
2. Thema und Hook in einer Zeile, Länge in Sekunden.
3. Ergebnis der Qualitätsprüfung (Fehler, Warnungen) und Retention-Punktzahl.
4. Empfohlene Beschreibung, Hashtags, erster Kommentar aus `post.md`.
5. Offene Punkte, falls es welche gibt (Kritiker-Runden, Warnungen), ehrlich.
6. Die Frage, ob gepostet werden soll. Posten nur nach ausdrücklicher Freigabe im aktuellen Chat mit dem Skill `upload-post`, mit Datei, Beschreibung, Plattform und Zeit zur Bestätigung. Ohne Freigabe nicht posten.

Sage nie, ein Video werde viral. Du lieferst ein Video, das nach dem Playbook gebaut und geprüft ist.

## Weitere Skills und Werkzeuge

Die Agenten setzen die passenden Skills selbst ein (Übersicht in `docs/SKILL-MAP.md`). Du kannst zusätzlich nutzen: `3d-pipeline` für Technikfragen, `media-judge` für eine zweite Meinung zum fertigen Video, `video-analyzer` (Plugin `video`) um erfolgreiche fremde Videos auszuwerten, falls das Plugin in der Sitzung verfügbar ist. Bezahldienste (fal, ElevenLabs) sind nicht nötig und werden nur auf ausdrücklichen Wunsch und nach Nennung der Kosten genutzt.
