# TikTok-Videos

Arbeitsumgebung für KI-generierte TikTok-Videos mit Claude Code. Das Repo enthält Skills (.claude/skills), Plugin-Einstellungen (.claude/settings.json), MCP-Server (.mcp.json) und die Arbeitsanweisungen in CLAUDE.md.

## Neues Video vom Handy (komplett automatisch)

In der Claude-App (Bereich Code) das Repo öffnen und `/neues-video` eintippen, optional mit einem Thema. Der Workflow findet selbst eine Idee mit Quellen, schreibt Skript und Stimme, baut und rendert ein 60 bis 100 Sekunden langes 3D-Video, prüft es und legt es unter videos/ im Repo ab. Am Ende kommt der Link zum Video. Gepostet wird nur nach ausdrücklicher Freigabe. Ablauf, Agenten und Fehlerbehebung: docs/WORKFLOW.md. Regeln für Hook, Aufbau und Tempo: docs/VIRAL-PLAYBOOK.md. Kanal, Figuren und Stimmen: channel.json.

Niemand kann zusagen, dass ein Video viral geht. Der Workflow baut und prüft nach bewährten Regeln und lernt aus den Zahlen, die in ideas/log.json eingetragen werden.

## 3D-Videos erzeugen (kostenlos, ohne Key)

Die Pipeline in src/ rendert aus einer scene.json ein fertiges MP4 (1080x1920, 30 fps, H.264/AAC) mit Toon-Figuren, Kamerafahrten, Hook, Untertiteln, Voiceover und Musik und prüft es anschließend.

    npm install
    npm run doctor
    npm run build-video -- projects/<name>        # story.json -> fertiges Video, mit Stimme und Prüfung
    npm run trends                                # aktuelle Themen als Rohmaterial
    npm run make -- projects/2026-11-30-beispiel-neon-roboter --preview
    npm run make -- projects/2026-11-30-beispiel-neon-roboter
    npm test

Unter Windows richtet scripts/setup-3d.ps1 alles ein. Voraussetzungen: Node ab 18 und ein Chrome, Edge oder Chromium. FFmpeg bringt npm mit. Referenz: docs/3D-PIPELINE.md. Welcher Skill wofür gilt: docs/SKILL-MAP.md.

## Auf einem neuen Rechner einrichten (alle Werkzeuge)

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

Der Ablauf pro Video und die Regeln stehen in CLAUDE.md. Fertige Videos landen in videos/ und werden mit ins Repo committet. Zwischendateien und Standbilder liegen in output/ und werden nicht versioniert.
