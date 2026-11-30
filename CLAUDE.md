# TikTok-Videos

Projekt-Repo für KI-generierte TikTok-Videos. Skills liegen in .claude/skills, Plugins in .claude/settings.json, MCP-Server in .mcp.json.

## Grundregeln

Keys stehen nur in der lokalen .env und werden in Konfigurationsdateien als ${VARIABLE} referenziert. Niemals Keys, Tokens oder eine .env committen. Gepostet wird nur nach meiner ausdrücklichen Freigabe im aktuellen Chat. Jede Plattform, jeder Zeitpunkt und jede Caption wird vorher von mir bestätigt.

Das Zielformat ist MP4 (H.264, AAC), 1080x1920, 9:16, 30 fps, 20 bis 45 Sekunden. Der Hook liegt in den ersten 2 Sekunden.

## Ordnerstruktur

Jedes Video bekommt einen Ordner projects/JJJJ-MM-TT-thema/ mit script.md, assets/ und notes.md. Wiederverwendbare Dateien (Logos, Schriften, Musik) liegen in assets/, Musik in assets/music/. Fertige Videos landen in videos/JJJJ-MM-TT-thema.mp4 und liegen immer auch im GitHub-Repo. Zwischendateien und Standbilder liegen in output/ (nicht versioniert). Externe Tools liegen in tools/.

Für 3D-Videos kommen im Projektordner scene.json, beats.json und audio/ (vo.mp3 und captions.json) dazu. Der Code der 3D-Pipeline liegt in src/, die Tests in tests/ (npm test), die Dokumentation in docs/ (3D-PIPELINE.md, SKILL-MAP.md). Die Vorlage ist projects/2026-11-30-beispiel-neon-roboter/.

## Standard-Ablauf pro Video (3D, kostenlos, ohne Key)

Das ist der Normalfall für 3D-Animationsvideos. Er braucht kein Blender, keine GPU und keine Bezahldienste. Die Details stehen in docs/3D-PIPELINE.md, der Skill heißt 3d-pipeline.

1. Idee und Hook recherchieren (Skills siehe docs/SKILL-MAP.md). Projektordner anlegen, script.md und notes.md schreiben.
2. beats.json mit Startzeit und Satz je Zeile festlegen. Hook in den ersten 2 Sekunden, 20 bis 45 Sekunden Gesamtlänge.
3. Sprache und wortgenaue Untertitel erzeugen: uv run --with edge-tts python scripts/tts.py projects/<name>/beats.json --out projects/<name>/audio/vo.mp3 --captions projects/<name>/audio/captions.json --duration <s> --speaker <Figur>.
4. scene.json schreiben und mit npm run validate prüfen. Schlüsselstellen vorher als Standbild ansehen (npm run render -- projects/<name> --still <s> --scale 0.4).
5. Rendern und prüfen: npm run make -- projects/<name> --preview, dann npm run make -- projects/<name>. Der zweite Aufruf endet mit der Qualitätsprüfung (Format, Lautheit, Hook, schwarze Frames).
6. Bei FAIL die Ursache beheben und neu rendern. Erst ein Video ohne FAIL zeige ich dir zur Freigabe.
   Hat ein Video die Qualitätsprüfung ohne FAIL bestanden, committe ich videos/<name>.mp4 zusammen mit dem Projektordner und pushe auf main, damit es im GitHub-Repo liegt. Das ist kein Posten auf TikTok. Das Repo ist öffentlich, das Video ist danach für alle sichtbar. Falls git push nach Zugangsdaten fragt: einmal gh auth setup-git ausführen (setzt voraus, dass gh angemeldet ist).
7. Posten nur nach meiner ausdrücklichen Freigabe mit dem Skill upload-post. Vorher zeige ich die Datei, Caption, Plattform und Zeit zur Bestätigung.

## Alternativer Ablauf (Bezahldienste, Faceless-Videos)

Nur auf ausdrücklichen Wunsch oder wenn die 3D-Pipeline nicht passt (zum Beispiel Videos mit echtem Stock-Footage). Kostenpflichtige Schritte kündige ich vorher mit Kosten an.

1. Idee und Hook recherchieren. Skills: viral-tiktok-content, tiktok-marketing mit tt-trend-mapper und tt-hook-scripter.
2. Skript schreiben, 9:16, 20 bis 45 Sekunden, Hook in den ersten 2 Sekunden. Skills: repurpose-tiktok, tt-hook-scripter, tt-caption-writer, tt-humanizer. Ergebnis in projects/.../script.md.
3. Voiceover erzeugen mit ElevenLabs (MCP-Server elevenlabs, Skill elevenlabs).
4. Bilder und Clips erzeugen mit fal (MCP-Server fal-official). Weitere Generatoren: Skills ugc-video-generation, tiktok-ad-creative-generation, ltx2.
5. Video mit Untertiteln zusammensetzen mit HyperFrames (Plugin hyperframes) oder Remotion (Plugin remotion). Für schnelle Faceless-Videos alternativ automated-video-generator (MCP-Server, siehe unten) oder MoneyPrinterTurbo (siehe tools/moneyprinter-setup.md).
6. Nachbearbeitung und Export als MP4 1080x1920 mit dem Plugin ffmpeg-skill und dem Skill ffmpeg. Einen Skill video-edit von HeyGen gibt es im Quell-Repo heygen-com/skills nicht, er ist deshalb nicht installiert.
7. Posten nur nach meiner ausdrücklichen Freigabe mit dem Skill upload-post. Vorher zeige ich die Datei, Caption, Plattform und Zeit zur Bestätigung.

## MCP-Server

fal-official (https://mcp.fal.ai/mcp-relay, OAuth) ist der Standard für alle fal-Aufgaben. Das Plugin fal-ai bringt zusätzlich einen lokalen fal-Server mit (erscheint als plugin:fal-ai:fal-ai, hier fal-plugin genannt, braucht FAL_KEY). Nur verwenden, wenn fal-official etwas nicht kann.

elevenlabs (https://api.elevenlabs.io/v1/mcp, OAuth) ist der gehostete ElevenLabs-Server. Der alte lokale Server elevenlabs-mcp ist veraltet und nicht eingerichtet.

automated-video-generator (lokaler MCP-Server aus dem Submodul tools/automated-video-generator) erzeugt Faceless-Videos aus einem Skript mit Szenen, Stimme (Kokoro, Edge-TTS als Fallback), Untertiteln und Remotion-Rendering. Stock-Footage kommt ohne Pexels-Key von Wikimedia, Internet Archive, Openverse und NASA, oder aus eigenen Dateien in input/visuals/. Gefährliche Werkzeuge bleiben gesperrt (ALLOW_UNSAFE_MCP_TOOLS nicht setzen). Der frühere Docker-Server short-video-maker wurde entfernt, weil er einen Pexels-Key braucht und Pexels keine neuen Keys vergibt.

Das Plugin fal-ai startet außerdem die Server playwright, memory, allpepper-memory-bank, sequential-thinking und fal-ai-docker aus der .mcp.json seines Quell-Repos. Sie sind für dieses Projekt nicht nötig.

## Zusätzliche kostenlose Werkzeuge

Recherche: Das Plugin video (MCP-Server video-analyzer, Befehl /video) liest Transkript, Frames und Zeitleiste aus YouTube-, TikTok- und Instagram-Videos. Es braucht yt-dlp auf dem Rechner, für eigene Transkription zusätzlich einen Whisper-Backend. Die Skills viral-reverse-engineering, trend-jacking, competitor-analysis, audience-research, content-research-and-sourcing und idea-generation-and-ideation ergänzen Schritt 1.

Skripte und Texte: hook-writer, tiktok-script, short-form-video-script, scripting-and-storyboarding, caption-writer, hashtag-strategy, content-calendar und tiktok-growth ergänzen Schritt 2. Einige dieser Skills verweisen auf den Dienst WoopSocial und auf Skills wie brand-profile, die hier nicht installiert sind. Diese Verweise ignorieren.

Schnitt und Untertitel: Das Plugin makemyclip-editor schneidet Stille und Wiederholungen heraus, schneidet per Transkript und erzeugt Untertitel lokal ohne Key. Die Skills caption-styles, edit-footage-with-code, short-form-ffmpeg-cookbook, footage-effects, transition-craft, title-design, kinetic-type-art, motion-formats, social-overlays, video-asset-sources, video-moodboard, media-download und media-judge ergänzen die Schritte 5 und 6. media-judge prüft ein fertiges Video vor dem Posten.

Faceless-Videos ohne Videomodell: directing-stickman-videos (Strichmännchen) und video-shotcraft (Produktvideos mit Remotion).

## 3D und realistischere Optik (kostenlos)

Eigene 3D-Pipeline (src/, Skill 3d-pipeline): Toon-Figuren mit Rig, vier Umgebungen, fünf Licht-Presets, programmierbare Kamera, Partikel, Hook-Titel, Untertitel mit Wort-Hervorhebung, Lippenbewegung nach der Voiceover-Lautstärke, Musik mit Ducking und Loudness-Normalisierung. Gerendert wird deterministisch in einem Headless-Browser, die Qualitätsprüfung steht in src/qc. Die Optik ist stilisiert, nicht fotorealistisch. Grenzen: ein Sprecher mit echter Lippenbewegung pro Video, keine importierten 3D-Modelle (glTF) bisher, in Claude Code Web noch nicht getestet.

Die folgenden Werkzeuge ergänzen das für Sonderfälle.

Blender: Das Plugin blender-agent-skills (28 Skills für Modellieren, Rigging, Licht, Materialien, Animation, Rendern) und der bereits vorhandene Skill blender steuern Blender 5.3. Der MCP-Server blenderwright (gepinnt auf 3.1.1) braucht ein laufendes Blender mit dem blenderwright-Addon, sonst bleibt er ohne Verbindung. Ohne GPU rendert Blender mit Cycles nur auf der CPU und braucht entsprechend lange. Für 9:16-Clips die Auflösung klein halten und wenig Samples verwenden.

Three.js im Browser: threejs-animation, particle-system, shader-glsl, das Plugin threejs-product-showcases (3D-Drehteller, Mockups mit Screenshot oder Video), threejs-animatic, code-3d-explainer und code-path-traced-film. Sie rendern per Code und brauchen weder Blender noch eine GPU, die Optik ist stilisiert und nicht fotorealistisch.

Fotorealistisches KI-Video ist nicht kostenlos. Der Skill ltx2 braucht eine eigene GPU oder RunPod, die Hosted-Anbieter (fal, Runway) rechnen pro Generierung ab. Das nur nach meiner Bestätigung nutzen.

## Arbeitsweise

Vor dem Erzeugen kostenpflichtiger Medien (fal, ElevenLabs, ugc-video-generation) nenne ich kurz, was erzeugt wird und was es etwa kostet, und warte bei größeren Mengen auf meine Bestätigung. Zwischenstände speichere ich im Projektordner des jeweiligen Videos.
