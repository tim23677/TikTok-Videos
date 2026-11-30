# TikTok-Videos

Kostenlose, lokale Produktionsumgebung für deutsche TikTok-Videos mit Claude Code, bevorzugt 3D-Animation. Aus einer Idee entstehen Skript, Stimme (Piper), Untertitel (Whisper), 3D-Szenen (Three.js oder Blender), Schnitt, Qualitätskontrolle und eine fertige 1080x1920-MP4. Es braucht keinen API-Schlüssel, kein Abonnement und keine Administratorrechte.

## Schnellstart

```
git clone --recurse-submodules https://github.com/tim23677/TikTok-Videos.git && cd TikTok-Videos
bash scripts/setup-free-tools.sh      # .venv, deutsche CC0-Stimmen, Whisper, Three.js-Renderer
python tiktok.py doctor               # Werkzeuge prüfen
python tiktok.py demo                 # kostenloses deutsches Beispielvideo, Ergebnis in output/
```

Eigenes Video mit Claude Code: `claude --agent tiktok-video-director` und die Idee eingeben. Ohne Claude: `python tiktok.py create "Thema" --text "Sprechtext ..." --fix --export`.

## Dokumentation

- docs/free-production-guide.md: Einrichtung, Befehle, Profile, Renderzeiten, Kosten, Fehlerbehebung
- docs/architecture.md: Aufbau, Agenten, Produktionsstufen, QA-Punkte, Auto-Korrekturen, Grenzen
- docs/github-integrations.md: geprüfte Fremdprojekte mit Lizenz und Entscheidung
- docs/workflow-3d-tiktok-60s.md: manueller Ablauf im Detail
- docs/cost-audit.md: wo im Repo bezahlte Dienste erwähnt werden (automatisch erzeugt)
- CLAUDE.md: Regeln für Claude Code in diesem Repo

## Kostenregel

Alles Neue ist kostenlos und lokal. Bezahlte Dienste (fal, ElevenLabs, Runway, HeyGen und ähnliche) sind nur optionale Altlast. Der Hook `.claude/hooks/block-paid-tools.sh` sperrt sie, bis du `ALLOW_PAID_TOOLS=1` setzt. Veröffentlicht wird nie automatisch.

## Ältere Einrichtung (Rechner mit Administratorrechten)

Die folgenden Schritte stammen aus der früheren Einrichtung und sind für die kostenlose Produktion nicht nötig:

1. Klonen, inklusive Submodul MoneyPrinterTurbo:
   git clone --recurse-submodules https://github.com/tim23677/TikTok-Videos.git
   Falls ohne --recurse-submodules geklont wurde: git submodule update --init
2. .env aus der Vorlage anlegen und Keys eintragen: cp .env.example .env
3. Voraussetzungen: git, node ab 18, python3 ab 3.10, uv, ffmpeg und docker.
4. Claude Code im Repo-Ordner starten, damit die Variablen aus der .env verfügbar sind:
   set -a; . ./.env; set +a; claude
5. Beim ersten Start die Projekt-Plugins (hyperframes, remotion, ffmpeg-skill, fal-ai) und die MCP-Server aus .mcp.json (fal-official, elevenlabs, automated-video-generator) bestätigen. fal-official und elevenlabs melden sich danach per /mcp im Browser an.
6. Der Server automated-video-generator braucht npm install im Submodul, das erledigt scripts/setup-dev-env.sh.
7. Optional: MoneyPrinterTurbo einrichten nach tools/moneyprinter-setup.md.

Hinweis zu Skill-Medien: Die .gitignore schließt MP4, MOV, WAV und MP3 aus. Dadurch fehlen in einem frischen Klon die Audio- und Beispieldateien einiger Skills (vor allem directing-stickman-videos und video-shotcraft). Mit npx skills experimental_install stellt der skills-CLI sie aus der skills-lock.json wieder her. Für das Plugin video (video-analyzer) wird yt-dlp benötigt.

Lokale Werkzeuge einrichten: bash scripts/setup-dev-env.sh installiert yt-dlp, Node 24, whisper.cpp mit Modell, whisper-ctranslate2, die Python-Umgebung .venv (moviepy, edge-tts, kokoro-onnx) und schreibt scripts/env.sh. Danach source scripts/env.sh ausführen, bevor claude gestartet wird.

Der vollständige Ablauf für ein 60-Sekunden-3D-Video von der Idee bis zum fertigen MP4 steht in docs/workflow-3d-tiktok-60s.md, die Hilfsskripte dazu in scripts/video (preflight.sh, new-project.sh, blender-exec.py, make-captions.py, assemble.sh, qc-video.sh) und die Projektvorlage in projects/_vorlage. In Cloud-Sitzungen richtet der SessionStart-Hook .claude/hooks/session-start.sh Blender, yt-dlp und die npm-Pakete von automated-video-generator selbst ein. Die Regeln stehen in CLAUDE.md. Hinweis: setup-dev-env.sh installiert auch edge-tts und kokoro-onnx. Für Stimmen gilt trotzdem die Regel in CLAUDE.md, nur ElevenLabs. Fertige Videos landen in output/ und werden nicht versioniert, der Ordner wird bei Bedarf mit mkdir output angelegt.
