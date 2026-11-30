# TikTok-Videos

Projekt-Repo für deutsche TikTok-Videos, bevorzugt 3D-Animation, mit kostenlosen lokalen Werkzeugen. Skills liegen in .claude/skills, Agenten in .claude/agents, Hooks in .claude/hooks, Plugins in .claude/settings.json, MCP-Server in .mcp.json. Die Produktions-CLI ist `python tiktok.py`. Architektur: docs/architecture.md. Kostenlose Nutzung Schritt für Schritt: docs/free-production-guide.md. Fremde Projekte und ihre Lizenzen: docs/github-integrations.md.

## Grundregeln

Kosten: Alles Neue muss kostenlos und lokal nutzbar sein. Kostenpflichtige oder kontogebundene Dienste (fal, ElevenLabs, Runway, HeyGen, Higgsfield, OpenAI, RunPod, Upload-Post und ähnliche) bleiben nur als optionale Altlast bestehen und werden nie automatisch aufgerufen. Der Hook .claude/hooks/block-paid-tools.sh sperrt sie, bis der Nutzer ALLOW_PAID_TOOLS=1 setzt. Kein neues Werkzeug, keine neue Funktion darf einen bezahlten Dienst voraussetzen. Ist etwas ohne Bezahlung nicht sinnvoll machbar, wird es als optional dokumentiert und es gibt eine kostenlose Alternative.

Schlüssel stehen nur in der lokalen .env und werden in Konfigurationsdateien als ${VARIABLE} referenziert. Niemals Keys, Tokens oder eine .env committen. Gepostet wird nur nach meiner ausdrücklichen Freigabe im aktuellen Chat. Jede Plattform, jeder Zeitpunkt und jede Caption wird vorher von mir bestätigt. Automatisches Veröffentlichen gibt es nicht, nur Vorbereitung.

Das Zielformat ist MP4 (H.264, AAC), 1080x1920, 9:16, 30 fps, 20 bis 60 Sekunden, bei 3D-Animationsvideos standardmäßig 60 Sekunden. Der Hook liegt in den ersten 2 Sekunden. Wichtiges liegt in der Sicherheitszone (x 120 bis 888, y 288 bis 1248).

Lizenzen: Neue Quellen vor der Installation auf Lizenz, Kosten und Schlüsselpflicht prüfen. Ohne Lizenzdatei oder mit Bezahlpflicht wird nichts installiert.

## Ordnerstruktur

Jedes Video bekommt einen Ordner projects/JJJJ-MM-TT-thema/ mit brief.md, script.md, storyboard.md, shotlist.json, project.json (Schema in tiktok/schema/project.schema.json), assets/, audio/, subtitles/, renders/, qa-report.md und production-log.md. Die Vorlage liegt in projects/_vorlage. Fertige Videos landen in output/ (nicht versioniert). Ideenbewertungen in ideas/, Logs in logs/ (beide nicht versioniert). Externe Tools liegen in tools/, archivierte Skills in tools/skills-archiv, archivierte Agenten in tools/agents-archiv.

## Produktion: Kommandozeile

```
python tiktok.py doctor [--costs]        Werkzeuge und Kosten prüfen
python tiktok.py idea "Thema"            Idee mit freien Datenquellen bewerten (ohne Thema: Anregungen)
python tiktok.py create "Thema" [--mode auto|explainer3d|cinematic|threejs|stickman|faceless|horror|product|motion|typography]
python tiktok.py render <projekt>        fehlende Stufen ausführen, nach Abbruch fortsetzen
python tiktok.py qa <projekt> [--fix]    QA 0 bis 100, mit automatischen Korrekturen
python tiktok.py export <projekt>        nach output/ (nur nach bestandener QA)
python tiktok.py status [projekt]        Produktionsstatus
python tiktok.py repurpose <video>       langes Video in Shorts umwandeln
python tiktok.py demo                    kostenloses deutsches Beispielvideo von Anfang bis Ende
```

Einrichtung ohne Administratorrechte: `bash scripts/setup-free-tools.sh`. In Cloud-Sitzungen erledigt der SessionStart-Hook den Rest (Blender, yt-dlp, Submodul, npm-Pakete).

## Agenten und Director

Der Einstieg ist der Skill tiktok-director (Ablauf in .claude/skills/tiktok-director/SKILL.md) oder der Agent tiktok-video-director (`claude --agent tiktok-video-director`). Subagenten können keine weiteren Subagenten starten, deshalb koordiniert die Hauptsitzung und beauftragt die Spezial-Agenten: trend-research, scriptwriting, animation-3d, voiceover, video-editing, asset-research, video-qa, publishing-prep. Dazu der Wissensagent viral-video-expert. Aufgaben, Eingaben und Ausgaben stehen in der jeweiligen Datei in .claude/agents.

## Produktionsprofile

A Faceless (Texttafeln und freie Bilder, FFmpeg), B 3D-Erklärvideo (Three.js, Blender als Ausweichen), C Cinematic 3D (Blender Workbench, Three.js als Ausweichen), D Stickman (2D-Canvas), E Repurposing (Whisper, Schnitt, 9:16). Der Director wählt das Profil aus der Idee (tiktok/profiles.py) und weicht bei fehlender Engine automatisch auf die kostenlose Ausweichkette aus. KI-Video und UGC mit Menschen sind nicht kostenlos und werden durch 3D oder Faceless ersetzt.

## Stimme und Untertitel

Standard ist die lokale deutsche Stimme Piper (de_DE-thorsten-high männlich, de_DE-kerstin-medium weiblich, beide CC0). Nach der Erzeugung prüft Whisper die Aussprache (Rundlauf). Transkription und Untertitel nutzen ein mehrsprachiges faster-whisper-Modell (small, für die Endkontrolle medium), nie ein englisches `.en`-Modell. Der Untertitelstil de-mobile steht in tiktok/captions.py: Großbuchstaben, höchstens 3 Wörter pro Einblendung, Wort-Hervorhebung, Wichtiges gelb (im Sprechtext *so* markiert), Umlaute und ß geprüft, keine Umbrüche, Textbreite in der Sicherheitszone. ElevenLabs und andere bezahlte Stimmen nur, wenn ich es für ein Video ausdrücklich verlange. Die eigene Sprachausgabe von automated-video-generator (Kokoro, Edge-TTS) wird nicht verwendet, Edge-TTS ist ein Online-Dienst.

## MCP-Server und Plugins

Lokal und kostenlos: blender (mcp-for-blender, braucht laufendes Blender mit Addon, startet in Cloud-Sitzungen per Hook), blenderwright (alternative Blender-Anbindung, immer nur eine aktiv), automated-video-generator (lokaler Server aus dem Submodul, Faceless-Videos aus Skript, Stock-Footage ohne Schlüssel von Wikimedia, Internet Archive, Openverse und NASA, gefährliche Werkzeuge bleiben gesperrt: ALLOW_UNSAFE_MCP_TOOLS nicht setzen). Optional und kostenpflichtig oder kontogebunden, nie automatisch: fal-official, elevenlabs, das Plugin fal-ai. Plugins ohne Bezahldienst: hyperframes, remotion, ffmpeg-skill, makemyclip-editor, video (braucht yt-dlp), blender-agent-skills, threejs-product-showcases.

Schnitt und Werkzeuge: kinocut (`kino`, Apache-2.0, lokal) ist in .venv installiert und über `kino --mcp` als MCP-Server nutzbar. Three.js-Renderer: tools/threejs-renderer. Blender-Bibliothek mit 8 Vorlagen: tiktok/blender_lib.py.

## 3D und Renderzeiten

Gemessen in der Cloud (4 CPU-Kerne, keine GPU, 1080x1920 pro Frame): Three.js etwa 0,5 s, Blender Workbench 1,2 s, Blender EEVEE mit 16 Samples 20 s. Für 60 s bei 30 fps (1800 Frames) sind das etwa 15 Minuten, 36 Minuten und 10 Stunden. Deshalb sind Three.js und Blender Workbench der Standard. EEVEE nur für wenige Schlüssel-Shots. Cycles und Fotorealismus sind ohne GPU nicht praktikabel. Blender-Einrichtung: tools/blender-mcp-setup.md. Manim ist ohne Pango-Entwicklungsdateien (Administratorrechte) in der Cloud nicht installierbar und optional (`setup-free-tools.sh --with-manim`).

## Zusätzliche kostenlose Werkzeuge (Skills)

Recherche: viral-tiktok-content, tiktok-marketing, trend-jacking, viral-reverse-engineering, competitor-analysis, audience-research, content-research-and-sourcing, idea-generation-and-ideation (Skills mit WoopSocial- oder brand-profile-Verweisen: diese Verweise ignorieren). Skript: hook-writer, tiktok-script, short-form-video-script, scripting-and-storyboarding, caption-writer, hashtag-strategy, content-calendar, tt-*-Skills. Schnitt und Look: caption-styles, edit-footage-with-code, short-form-ffmpeg-cookbook, footage-effects, transition-craft, title-design, kinetic-type-art, motion-formats, social-overlays, video-asset-sources, media-judge. 3D und Animation: blender, threejs-animation, particle-system, shader-glsl, code-3d-explainer, code-path-traced-film, claude-3d-animated-shorts, claude-animated-shorts, beta-version-toon-studio, beta-version-blox-studio, make-short, brief2mp4, blender-film, low-poly, minecraft, kurzgesagt, breakdown, map-route, stick-figure, directing-stickman-videos, video-shotcraft, die 3d-Material-Skills. Quellen und Grenzen der Fremd-Skills: tools/third-party-skills.md. Skills, die bezahlte Dienste nennen (ugc-video-generation, tiktok-ad-creative-generation, ltx2, runpod, ai-video, elevenlabs), sind optional und werden nicht ausgeführt.

## Arbeitsweise

Zwischenstände speichere ich im Projektordner. Fehler zuerst mit `qa --fix` beheben, dann gezielt einen Shot neu rendern, nie das ganze Projekt. Alles, was ich nicht getestet habe, nenne ich ungetestet. Der ausführliche manuelle Ablauf steht in docs/workflow-3d-tiktok-60s.md, die CLI automatisiert ihn.
