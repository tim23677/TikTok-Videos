# TikTok-Videos

Projekt-Repo für KI-generierte virale 3D-Animationsvideos auf TikTok. Skills liegen in .claude/skills, Plugins und Berechtigungen in .claude/settings.json, MCP-Server in .mcp.json, Befehle in .claude/commands. Kanalprofil: brand.md, Look: assets/style.md, Stimme: assets/voice.md.

## Grundregeln

Keys stehen nur in der lokalen .env und werden in Konfigurationsdateien als ${VARIABLE} referenziert. Niemals Keys, Tokens oder eine .env committen. Gepostet wird nur nach meiner ausdrücklichen Freigabe im aktuellen Chat. Jede Plattform, jeder Zeitpunkt und jede Caption wird vorher von mir bestätigt. Die Publish-Werkzeuge und die kostenpflichtigen Generatoren stehen in .claude/settings.json unter permissions.ask und fragen bei jedem Aufruf nach.

Das Zielformat ist MP4 (H.264, AAC), 1080x1920, 9:16, 30 fps, 20 bis 45 Sekunden, Ziel 25 bis 35. Der Hook liegt in den ersten 2 Sekunden. Videosprache ist Deutsch.

## Ordnerstruktur

Jedes Video bekommt einen Ordner projects/JJJJ-MM-TT-thema/ mit script.md, notes.md, spec.json (Blender-Vorlage 1080x1920, 30 fps) und assets/. Angelegt wird er mit /neues-video oder bash scripts/new-video.sh thema. Die Vorlagen liegen in projects/_vorlage. Wiederverwendbare Dateien (Logos, Schriften, Musik) liegen in assets/, Musik in assets/music/ mit Lizenzeintrag in assets/music/LIZENZEN.md. Fertige Videos landen in output/ (nicht versioniert). Externe Tools liegen in tools/.

## Standard-Ablauf pro Video

Der Haupt-Workflow mit Qualitätsmaßstab und der Zuordnung Schritt zu Hauptskill steht im Skill viral-3d-video. Kurzfassung:

1. Idee und Hook recherchieren (tt-trend-mapper, viral-reverse-engineering, tt-hook-scripter).
2. Skript und Shot-Liste in script.md (scripting-and-storyboarding, tt-humanizer, tt-caption-writer).
3. Voiceover mit ElevenLabs (MCP-Server elevenlabs, Skill elevenlabs), immer mit der Stimme aus assets/voice.md.
4. 3D-Szenen: Blender über den Skill blender und das Toolkit in tools/claude-code-video-toolkit (Figuren, Sets, Kameras aus einer JSON-Spec), oder Three.js ohne Blender (code-3d-explainer, threejs-animatic). Zusätzliche Bilder und Clips mit fal-official.
5. Montage mit Untertiteln, Musik und Soundeffekten in Remotion oder HyperFrames. Für schnelle Faceless-Videos ohne eigene 3D-Szene alternativ automated-video-generator.
6. Export als MP4 1080x1920 mit ffmpeg-skill und dem Skill ffmpeg.
7. Prüfung mit /preflight: scripts/check-video.sh, Standbilder, media-judge. Fehler beheben, bevor das Video gezeigt wird.
8. Posten nur nach meiner ausdrücklichen Freigabe mit dem Skill upload-post. Vorher zeige ich die Datei, Caption, Plattform und Zeit zur Bestätigung.

Einen Skill video-edit von HeyGen gibt es im Quell-Repo heygen-com/skills nicht, er ist deshalb nicht installiert.

## MCP-Server

fal-official (https://mcp.fal.ai/mcp-relay, OAuth) ist der Standard für alle fal-Aufgaben. Das Plugin fal-ai ist nicht mehr aktiv, weil es fünf nicht benötigte Zusatzserver startet.

elevenlabs (https://api.elevenlabs.io/v1/mcp, OAuth) ist der gehostete ElevenLabs-Server. Der alte lokale Server elevenlabs-mcp ist veraltet und nicht eingerichtet.

automated-video-generator (lokaler MCP-Server aus dem Submodul tools/automated-video-generator) erzeugt Faceless-Videos aus einem Skript mit Szenen, Stimme (Kokoro, Edge-TTS als Fallback), Untertiteln und Remotion-Rendering. Für Deutsch ist Edge-TTS (Stimmen de-DE-ConradNeural, de-DE-KatjaNeural) vorgesehen, Kokoro deckt Deutsch nicht ab. Stock-Footage kommt ohne Pexels-Key von Wikimedia, Internet Archive, Openverse und NASA, oder aus eigenen Dateien in input/visuals/. Gefährliche Werkzeuge bleiben gesperrt (ALLOW_UNSAFE_MCP_TOOLS nicht setzen).

blenderwright (gepinnt auf 3.1.1) braucht ein laufendes Blender mit dem blenderwright-Addon, sonst bleibt er ohne Verbindung.

## Werkzeuge und Skills

Recherche: Plugin video (MCP-Server video-analyzer, Befehl /video) liest Transkript, Frames und Zeitleiste aus YouTube-, TikTok- und Instagram-Videos und braucht yt-dlp. Ergänzend viral-reverse-engineering, trend-jacking, competitor-analysis, audience-research, content-research-and-sourcing, idea-generation-and-ideation.

Skripte und Texte: Hauptskills stehen im Skill viral-3d-video, die übrigen Text-Skills (hook-writer, tiktok-script, short-form-video-script, caption-writer, hashtag-strategy, content-calendar, tiktok-growth) sind Ergänzung. Verweise auf WoopSocial und brand-profile werden ignoriert, brand.md ersetzt das Profil.

Schnitt und Untertitel: Plugin makemyclip-editor (Stille und Wiederholungen schneiden, Untertitel lokal) und die Skills caption-styles, edit-footage-with-code, short-form-ffmpeg-cookbook, footage-effects, transition-craft, title-design, kinetic-type-art, motion-formats, social-overlays, video-asset-sources, video-moodboard, media-download, media-judge.

3D: Blender-Skill blender mit Toolkit-Submodul, Plugin blender-agent-skills (28 Skills für Modellieren, Rigging, Licht, Materialien, Animation, Rendern), MCP-Server blenderwright. Ohne GPU rendert Blender mit Cycles nur auf der CPU. Für 9:16-Clips zuerst Entwürfe in kleiner Auflösung (--res 540x960) und wenige Samples. Three.js: threejs-animation, particle-system, shader-glsl, Plugin threejs-product-showcases, threejs-animatic, code-3d-explainer, code-path-traced-film. Sie rendern per Code ohne GPU, die Optik ist stilisiert.

Strichmännchen und Produktvideos ohne Videomodell: directing-stickman-videos, video-shotcraft.

Fotorealistisches KI-Video ist nicht kostenlos. Der Skill ltx2 braucht eine eigene GPU oder RunPod, die Hosted-Anbieter (fal, Runway) rechnen pro Generierung ab. Das nur nach meiner Bestätigung nutzen.

## Arbeitsweise

Vor dem Erzeugen kostenpflichtiger Medien (fal, ElevenLabs, ugc-video-generation) nenne ich kurz, was erzeugt wird und was es etwa kostet, und warte bei größeren Mengen auf meine Bestätigung. Die Kosten pro Video trage ich in notes.md ein. Zwischenstände speichere ich im Projektordner des jeweiligen Videos. Vor jedem langen Render prüfe ich zuerst Standbilder und Kontaktbogen.
