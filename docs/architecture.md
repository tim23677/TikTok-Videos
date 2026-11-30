# Architektur

Ziel: Aus einer Videoidee entsteht ein deutsches, vertikales TikTok-Video (MP4, 1080x1920, 30 fps, bis 60 Sekunden) mit kostenlosen lokalen Werkzeugen. Claude Code übernimmt die kreativen Schritte, eine Python-CLI die deterministischen. Nichts verlangt einen bezahlten Dienst.

## Übersicht

```
Idee ──> Director (Skill oder Agent) ──> Spezial-Agenten (Recherche, Skript, 3D, Stimme, Schnitt, Assets, QA, Veröffentlichung)
                │
                └──> python tiktok.py  (Projektformat, Stufen, Wiederaufnahme)
                        brief → script → storyboard → voiceover → subtitles → render → assemble → qa → export
                            │         │            │           │         │         │
                         project.json  Piper   faster-whisper  ASS   Three.js / Blender / Stickman / FFmpeg   FFmpeg
```

## Komponenten

### Produktions-CLI (`tiktok.py`, Paket `tiktok/`)

| Modul | Aufgabe |
|---|---|
| `cli.py` | Befehle doctor, idea, create, render, qa, export, status, repurpose, demo, voices. Fehler verständlich, Log in `logs/`, Wiederaufnahme durch erneuten Aufruf |
| `project.py`, `schema/project.schema.json` | Projektordner und `project.json` mit JSON-Schema. Das Schema erzwingt 1080x1920, 30 fps, geschätzte Kosten 0 |
| `profiles.py` | Profile A bis E, Auswahl des Modus aus der Idee, Ausweichkette der Engines |
| `tts.py` | Piper, nur freigegebene CC0-Stimmen, Text-Vorbereitung (Prozent, Abkürzungen) |
| `stt.py` | faster-whisper mehrsprachig, Ausrichtung des Skripttexts an die Wortzeiten, Ähnlichkeitsmaß |
| `captions.py` | deutscher Untertitelstil (ASS) mit Textmessung, Zeilenregeln, Hervorhebung |
| `render.py` | Backends Three.js, Blender, Stickman, FFmpeg-Texttafeln, Frame-Reparatur und Fortsetzen |
| `blender_lib.py` | läuft in Blender: Materialien, Licht, Kamerafahrten, 3D-Titel, 8 Vorlagen |
| `compose.py`, `scripts/video/assemble.sh` | Übergänge (xfade), Mischung, Untertitel, Lautheit, Export |
| `qa.py`, `fix.py` | QA mit Punktzahl 0 bis 100 und gezielte Auto-Korrekturen |
| `idea.py` | Ideenbewertung mit Wikipedia-Seitenaufrufen und Google-News-RSS |
| `assets.py` | CC0- und Public-Domain-Bilder über Openverse mit Quellenvermerk |
| `repurpose.py` | Profil E: Highlights aus einem langen Video, 9:16, Untertitel |
| `cost_audit.py`, `doctor.py` | Kostenprüfung und Systemprüfung |

### Agenten

Der Director ist ein Skill (`tiktok-director`) und ein Agent (`tiktok-video-director`, Start mit `claude --agent tiktok-video-director`). Subagenten können in Claude Code keine weiteren Subagenten starten. Deshalb läuft der Director in der Hauptsitzung und beauftragt die Spezial-Agenten einzeln.

| Agent | Eingabe | Ausgabe |
|---|---|---|
| trend-research | Thema, Nische | Bewertungsraster in `brief.md`, Hook-Varianten |
| scriptwriting | `brief.md` | `script.md` (Sprechtext, Szenenplan), `storyboard.md` |
| animation-3d | Skript, Shotliste | verfeinerte `shotlist.json`, neue Szenen, Renderprobe |
| voiceover | Sprechtext | `audio/voice.wav`, `words.json`, Aussprache-Prüfung |
| video-editing | Shots, Stimme, Musik | `renders/final.mp4` |
| asset-research | Bedarf | Dateien in `assets/` mit Quelle und Lizenz |
| video-qa | fertiges Video | `qa-report.md`, korrigiertes Video |
| publishing-prep | fertiges Video | Caption, Hashtags, Kennzeichnungshinweis (veröffentlicht nie) |

Dazu der Wissensagent viral-video-expert. Die früheren hitpop- und Remotion-Agenten liegen in `tools/agents-archiv`.

### Skills, Plugins und MCP-Server

- 126 Skills sind geladen (Recherche, Skript, 3D, Schnitt, Untertitel). 61 weniger passende liegen in `tools/skills-archiv`. Quellen und Hashes: `skills-lock.json`, `tools/third-party-skills.md`.
- Plugins (`.claude/settings.json`): hyperframes, remotion, ffmpeg-skill, makemyclip-editor, video, blender-agent-skills, threejs-product-showcases laufen ohne Bezahldienst. Das Plugin fal-ai ist kostenpflichtig und optional.
- MCP-Server (`.mcp.json`): lokal und kostenlos sind blender, blenderwright, automated-video-generator und kinocut. fal-official und elevenlabs sind kostenpflichtig, optional und gesperrt.

### Kostenschutz

`.claude/hooks/block-paid-tools.sh` läuft vor jedem MCP- und Bash-Aufruf. Er sperrt Werkzeuge bekannter Bezahldienste, wenn ihr Name nicht nach reiner Abfrage klingt, und Bash-Befehle, die deren Programmierschnittstellen ansprechen. Freigabe nur durch den Nutzer mit `ALLOW_PAID_TOOLS=1`. Zusätzlich verlangt `tests/test_structure.py`, dass neue MCP-Server keinen Bezahldienst ansprechen, und das Projektschema erzwingt geschätzte Kosten von 0.

### Sitzungsstart

`.claude/hooks/session-start.sh` (nur Cloud, idempotent, mit Prüfsummen): yt-dlp, Submodul und npm-Pakete von automated-video-generator, Blender 5.3 samt Addon im Benutzerordner, Start von Blender mit MCP-Port 9876. Die Python-Werkzeuge installiert `scripts/setup-free-tools.sh`.

## Produktionsstufen im Detail

| Stufe | Werkzeug | Ergebnis | Wiederaufnahme |
|---|---|---|---|
| brief | Director, trend-research | `brief.md` | Datei bleibt |
| script | scriptwriting | `## Sprechtext` in `script.md` | Datei bleibt |
| storyboard | `pipeline.plan_shots` | `shotlist.json`, `storyboard.md` | vorhandene Shotliste wird beibehalten |
| voiceover | Piper, Whisper | `voice.wav`, `words.json`, `voice.json` | vorhandene Dateien werden übersprungen |
| subtitles | `captions.py` | `subtitles/captions.ass` | vorhanden: übersprungen |
| render | `render.py` | `renders/<shot>/f_%04d.png` oder `<shot>.mp4` | vorhandene Frames werden übersprungen, defekte gelöscht und neu gerendert |
| assemble | `compose.py`, `assemble.sh` | `renders/final.mp4` | wird neu gebaut |
| qa | `qa.py` | `qa-report.md`, `renders/qa.json`, Status in `project.json` | beliebig wiederholbar |
| export | `pipeline.stage_export` | `output/<projekt>.mp4` | nur nach bestandener QA (oder `--force`) |

Shotdauern werden nach der Stimme auf ganze Frames skaliert, sodass Bild und Ton gleich lang sind. Übergänge (cut, fade, dip, wipe, iris, zoom) rendern ihre Überlappung in die Shots ein, die Gesamtlänge bleibt erhalten.

## QA-Punktesystem

Video 35 Punkte (Format 12, Laufzeit 5, Dekodierung 6, Schwarzbilder 5, Standbilder 4, Frames vorhanden 3), Audio 30 (vorhanden 5, Lautheit 8, Clipping 5, Stille 4, Ende 3, Länge 3, Mischung 2), Untertitel 35 (eingebrannt 5, Vollständigkeit 10, Sprache 3, Synchronität 8, Lesbarkeit 4, Position 5). Nicht ausführbare Prüfungen zählen nicht mit. Bestanden bei mindestens 80 Punkten und ohne kritischen Fehler (Format, Dekodierung, Audio fehlt, Untertitel fehlen). Die Untertitel-Position wird auf Pixelebene geprüft: Jede Einblendung wird allein auf Schwarz gerendert und ihr Umriss gegen die Sicherheitszone gemessen. Nicht automatisch prüfbar sind Wasserzeichen und Gestaltung, sie stehen im Bericht als nicht geprüft.

## Auto-Korrekturen

| Befund | Korrektur |
|---|---|
| Format, Auflösung, FPS, Pixelformat | `normalize`: neu skalieren, croppen, konvertieren |
| Lautheit oder Clipping | `loudnorm`: auf -14 LUFS normalisieren |
| Untertitel fehlen, falsch oder asynchron | `captions`: aus den Wortzeiten neu erzeugen und neu zusammenbauen |
| Audio und Video unterschiedlich lang | `resync`: Shotdauern an die Stimme anpassen |
| Stille, Ende abrupt, Mischung | `reassemble`: aus den Bausteinen neu bauen |
| fehlende Frames, Schwarzbild, Standbild | `rerender_scene`: nur betroffene Shots neu rendern, bei Fehlschlag Ausweichengine |

Die Korrekturen laufen höchstens dreimal und brechen ab, wenn die Punktzahl nicht steigt.

## Grenzen

- Die kreativen Schritte (Idee, Skript, Szenenverfeinerung) macht Claude. Die CLI erzeugt ohne Skript nur Projekt und Brief.
- Rendern ohne GPU: Three.js etwa 0,5 s pro Frame, Blender Workbench 1,2 s, EEVEE mit 16 Samples 20 s (1080x1920, 4 Kerne). Fotorealismus und Cycles sind nicht praktikabel.
- Piper klingt natürlich, ist aber kein Sprecher aus Fleisch und Blut. Die Aussprache wird per Rundlauf geprüft, aber nicht von einem Menschen.
- Vollständige Durchläufe bis zur exportierten MP4 sind für Three.js (`demo`, 33,7 s, QA 100 nach Auto-Korrektur) und Stickman (QA 100) getestet. Für Horror, Produkt und Cinematic (Blender) liegt nur die Renderprobe der Szenen vor. Ein Horror-Durchlauf mit 20 s lief über zehn Minuten ohne Ergebnis und wurde abgebrochen, die Ursache ist offen (vermutlich die CPU-Last der Nebel-Szene fog-corridor bei 1080x1920). Der Standardweg für Horror ist deshalb ungetestet.
- Ungetestet: Remotion- und HyperFrames-Render, die Plugins in dieser Sitzung, Musik-Mischung mit echtem Musikstück im Gesamtdurchlauf, die kinocut-Schnittwerkzeuge im Ablauf, Manim.
