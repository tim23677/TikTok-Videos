# TikTok-Videos

Arbeitsumgebung für KI-generierte TikTok-Videos mit Claude Code. Das Repo enthält Skills (.claude/skills), Plugin-Einstellungen (.claude/settings.json), MCP-Server (.mcp.json) und die Arbeitsanweisungen in CLAUDE.md.

## Auf einem neuen Rechner einrichten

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
