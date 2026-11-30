# GitHub-Integrationen: Prüfung und Entscheidung

Stand 30.11.2026. Geprüft wurden Existenz, Lizenzdatei (Inhalt gelesen), Funktionen laut README, Kosten und Schlüsselpflicht, Pflegezustand (letzter Commit) und lokale Lauffähigkeit. Regel: Nur kostenlose, lokal nutzbare Projekte mit freier Lizenz werden installiert. Was ich nicht selbst gestartet habe, steht als ungetestet da.

## Entscheidung auf einen Blick

| Projekt | Lizenz | Ergebnis |
|---|---|---|
| KyaniteLabs/kinocut | Apache-2.0 | installiert (pip, lokal) |
| ManimCommunity/manim | MIT | geprüft, in der Cloud nicht installierbar, optional |
| el-frontend/video-wizard | MIT | nicht installiert |
| khan-ashifur/hooklayer | MIT (nur Client) | nicht installiert, Dienst kostet |
| Zulgo/video-generation-automation | AGPL-3.0 | nicht installiert |
| nPowers/openmontage | AGPL-3.0 | nicht installiert, frühere Installation entfernt |
| Upload-Post/skill-autoshorts | keine Lizenzdatei | nicht installiert |

## Installiert

### kinocut (KyaniteLabs/kinocut)

- URL: https://github.com/KyaniteLabs/kinocut, letzter Commit 24.11.2026, Version 2.2.0 auf PyPI.
- Lizenz: Apache-2.0 (Lizenzdatei und PyPI-Metadaten gelesen).
- Kostenloser Umfang: vollständig. Laut README läuft alles lokal, ohne Konto, ohne Upload, ohne Guthaben. In einer Stichwortsuche nach Telemetrie im installierten Paket fand sich nur die Einstellung für das optionale HyperFrames, die ausdrückliche Zustimmung verlangt (`KINOCUT_HYPERFRAMES_TELEMETRY`). Eine vollständige Code-Prüfung ist nicht erfolgt.
- Voraussetzungen: Python 3.11 oder neuer, FFmpeg im PATH.
- Integrierte Funktionen: CLI `kino` (Video-Infos, Schnitt, Zusammenfügen, Größe, Tempo, Konvertierung, Vorschau, Storyboard, Farbkorrektur, Vorlagen, Repurposing-Plan) und MCP-Server (`kino --mcp`, eingetragen in `.mcp.json` als `kinocut`). Getestet: `kino doctor` (alle Kernprüfungen OK), `kino info` auf einem fertigen Video, MCP-Handshake (Server meldet sich als kinocut 2.2.0). Nicht getestet: die einzelnen Schnitt- und Repurposing-Werkzeuge im Produktionsablauf.
- Abhängigkeiten (pip): anyio, click, cryptography, mcp, pydantic, pydantic-settings, pyjwt, python-multipart, rich, starlette.
- Installation: `bash scripts/setup-free-tools.sh` (steht in `requirements-free.txt`).
- Deinstallation: Zeile `kinocut` aus `requirements-free.txt` und den Eintrag `kinocut` aus `.mcp.json` entfernen, dann `.venv/bin/pip uninstall kinocut`.
- Einschränkungen: Groß (laut README 208 MCP-Werkzeuge), überschneidet sich teilweise mit unserer QA und mit FFmpeg-Skripten. Wir nutzen es für Schnittaufgaben und als zweite Meinung zu Qualitätskontrollen, nicht als Ersatz der eigenen Pipeline.

## Geprüft, aber nicht installiert

### ManimCommunity/manim

- URL: https://github.com/ManimCommunity/manim, letzter Commit 30.11.2026, aktiv gepflegt.
- Lizenz: MIT (3Blue1Brown LLC und Community).
- Kosten: keine, lokal.
- Befund: `pip install manim` scheitert in der Cloud-Umgebung (Python 3.13 und 3.12). Die Abhängigkeit `manimpango` hat für Linux kein fertiges Rad für diese Versionen, der Bau aus dem Quelltext braucht die Pango-Entwicklungsdateien (`libpango1.0-dev`). Für die Installation per `apt` sind Administratorrechte nötig, die dieses Projekt nicht voraussetzt. Auch die Vorabversion von manimpango brachte kein Binärrad.
- Entscheidung: nicht Teil der Standardinstallation. Wer lokal Administratorrechte hat: `bash scripts/setup-free-tools.sh --with-manim`. Der Doktor meldet Manim als optional. Für 2D-Wissenschaftsanimationen gibt es in der Cloud die Three.js-Szene `orbit-data` und die Blender-Vorlage `science`.
- Nicht geprüft: Renderqualität und deutsche Texte mit Manim.

### el-frontend/video-wizard

- URL: https://github.com/el-frontend/video-wizard, letzter Commit 27.10.2026.
- Lizenz: MIT.
- Befund: Web-Anwendung (Next.js, PostgreSQL, Docker, Remotion). Das Auswählen viraler Clips nutzt GPT-4o und braucht einen OpenAI-Schlüssel (laut README `OPENAI_API_KEY` Pflicht). Der Untertitel-Generator ist ohne OpenAI nutzbar, aber die ganze Anwendung braucht Datenbank und Docker.
- Entscheidung: nicht installiert. Der bezahlte Teil ist nicht optional, der freie Teil dupliziert unsere lokale Transkription und Untertitel. Das Highlight-Erkennen leistet `tiktok/repurpose.py` lokal und ohne Schlüssel.

### khan-ashifur/hooklayer

- URL: https://github.com/khan-ashifur/hooklayer, letzter Commit 22.08.2026.
- Lizenz: MIT, aber nur für den dünnen Client. Die Analysen laufen auf einem gehosteten Dienst.
- Kosten laut README: 100 Credits einmalig beim Anmelden, danach 49 Dollar pro Monat (Starter) bis 499 Dollar pro Monat (Agency) oder Credits auf Vorrat. Schlüssel nötig.
- Entscheidung: nicht installiert, weil nicht dauerhaft kostenlos und nicht lokal. Der Trend-Recherche-Agent nutzt stattdessen Wikipedia-Aufrufe, Google-News-RSS und die Web-Suche.

### Zulgo/video-generation-automation und nPowers/openmontage

- URLs: https://github.com/Zulgo/video-generation-automation (Initial Commit 01.11.2026), https://github.com/nPowers/openmontage (letzter Commit 05.09.2026). Beide haben dieselbe Dateistruktur (README, AGENTS.md, AGENT_GUIDE.md, PROJECT_CONTEXT.md, PROMPT_GALLERY.md) wie das Projekt OpenMontageInc/OpenMontage und weichen nur in einzelnen Dateien ab. Ihr Verhältnis zueinander (Fork, Umbenennung) ist nicht geklärt.
- Lizenz: AGPL-3.0 (Lizenzdatei gelesen).
- Befund: Ein agentenbasiertes Gesamtsystem mit eigener Pipeline-Architektur und 141 Skills, das viele bezahlte Anbieter ansteuert. Es würde unsere Architektur duplizieren. Die starke Copyleft-Lizenz AGPL-3.0 ist für ein Repo, das Teile weitergeben soll, ein zusätzliches Risiko.
- Entscheidung: nicht installiert. Die frühere Installation von OpenMontageInc/OpenMontage in `tools/OpenMontage` wurde entfernt. Ihre Ideen (Prüfschleife, Selbstkontrolle des fertigen Videos) sind in `tiktok/qa.py` und `tiktok/fix.py` unabhängig neu umgesetzt, ohne Code zu übernehmen.

### Upload-Post/skill-autoshorts

- URL: https://github.com/Upload-Post/skill-autoshorts, letzter Commit 02.05.2026.
- Lizenz: keine Lizenzdatei im Repository. Ohne Lizenz darf der Code nicht weiterverwendet werden.
- Befund: Braucht GEMINI_API_KEY und ein Upload-Post-Konto, erwartet fertige 9:16-Videos mit eingebrannten Untertiteln und veröffentlicht über den Dienst.
- Entscheidung: nicht installiert. Repurposing und Untertitel leistet `python tiktok.py repurpose`, Veröffentlichen wird bewusst nur vorbereitet.

## Eingesetzte Werkzeuge von Drittanbietern (kostenlos, lokal)

| Werkzeug | Lizenz | Prüfung | Rolle |
|---|---|---|---|
| Piper (piper-tts 1.8.0) | GPL-3.0-or-later | pip-Metadaten | Sprachsynthese, wird nur als eigener Prozess aufgerufen, kein Code im Repo |
| Piper-Stimmen de_DE-thorsten-high, de_DE-kerstin-medium | CC0 | MODEL_CARD im Repo rhasspy/piper-voices | deutsche Stimmen. Gesperrt: pavoque (CC BY-NC-SA, nichtkommerziell), karlsson, ramona, eva_k (Lizenz nur per Verweis, nicht geklärt) |
| faster-whisper 1.2.1, ctranslate2 4.9.1 | MIT | pip-Metadaten | lokale Transkription |
| Whisper-Modelle small und medium (Systran/faster-whisper-*) | MIT | Modellkarte | mehrsprachig, Standard für Deutsch |
| Three.js 0.170.0 | MIT | npm | 3D im Browser, CPU-WebGL |
| Playwright | Apache-2.0 | npm | Headless-Chromium für den Three.js-Render |
| Blender 5.3 | GPL | beiliegende Lizenzdateien | 3D-Szenen und Rendern |
| FFmpeg 6.1 | LGPL/GPL je nach Build | Systempaket | Schnitt, Audio, Export |
| Pillow (MIT-CMU), NumPy (BSD-3-Clause), jsonschema (MIT), soundfile (BSD-3-Clause), pytest (MIT) | frei | pip-Metadaten | Hilfsbibliotheken |
| Wikipedia-Seitenaufrufe, Google-News-RSS | frei zugänglich, ohne Schlüssel | Aufruf getestet | Ideenbewertung |
| Openverse (nur CC0 und Public Domain Mark) | je Werk | API-Abfrage | freie Bilder |

Kosten: Alle genannten Werkzeuge sind kostenlos nutzbar. Es gibt keine Generierungslimits und keine Testzeiträume. Wikipedia und Openverse begrenzen Anfragen pro Zeit (Rate-Limit, bei zu vielen Anfragen kommt Fehler 429). Das Modul `tiktok/idea.py` wartet und versucht es erneut.
