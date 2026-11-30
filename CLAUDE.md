# TikTok-Videos

Projekt-Repo für KI-generierte TikTok-Videos. Skills liegen in .claude/skills, Agenten in .claude/agents, Plugins in .claude/settings.json, MCP-Server in .mcp.json. Der vollständige Ablauf für ein 60-Sekunden-3D-Animationsvideo steht in docs/workflow-3d-tiktok-60s.md und hat Vorrang vor der Kurzfassung weiter unten. Weniger passende Skills liegen in tools/skills-archiv und werden nicht geladen (Liste und Wiederaktivierung dort in der README).

## Grundregeln

Keys stehen nur in der lokalen .env und werden in Konfigurationsdateien als ${VARIABLE} referenziert. Niemals Keys, Tokens oder eine .env committen. Gepostet wird nur nach meiner ausdrücklichen Freigabe im aktuellen Chat. Jede Plattform, jeder Zeitpunkt und jede Caption wird vorher von mir bestätigt.

Das Zielformat ist MP4 (H.264, AAC), 1080x1920, 9:16, 30 fps, 20 bis 60 Sekunden, bei 3D-Animationsvideos standardmäßig 60 Sekunden. Der Hook liegt in den ersten 2 Sekunden.

## Ordnerstruktur

Jedes Video bekommt einen Ordner projects/JJJJ-MM-TT-thema/ mit script.md, assets/ und notes.md. Wiederverwendbare Dateien (Logos, Schriften, Musik) liegen in assets/, Musik in assets/music/. Fertige Videos landen in output/ (nicht versioniert). Externe Tools liegen in tools/.

## Standard-Ablauf pro Video

1. Idee und Hook recherchieren. Skills: viral-tiktok-content, tiktok-marketing mit tt-trend-mapper und tt-hook-scripter.
2. Skript schreiben, 9:16, 20 bis 60 Sekunden, Hook in den ersten 2 Sekunden. Skills: repurpose-tiktok, tt-hook-scripter, tt-caption-writer, tt-humanizer. Ergebnis in projects/.../script.md.
3. Voiceover erzeugen mit ElevenLabs (claude.ai-Connector ElevenLabs, Tools mcp__ElevenLabs__creative_*, sonst MCP-Server elevenlabs oder Skill elevenlabs). Siehe Abschnitt Stimme.
4. Bilder und Clips erzeugen mit fal (MCP-Server fal-official). Weitere Generatoren: Skills ugc-video-generation, tiktok-ad-creative-generation, ltx2.
5. Video mit Untertiteln zusammensetzen mit HyperFrames (Plugin hyperframes) oder Remotion (Plugin remotion). Für schnelle Faceless-Videos alternativ automated-video-generator (MCP-Server, siehe unten) oder MoneyPrinterTurbo (siehe tools/moneyprinter-setup.md).
6. Nachbearbeitung und Export als MP4 1080x1920 mit dem Plugin ffmpeg-skill und dem Skill ffmpeg. Einen Skill video-edit von HeyGen gibt es im Quell-Repo heygen-com/skills nicht, er ist deshalb nicht installiert.
7. Posten nur nach meiner ausdrücklichen Freigabe mit dem Skill upload-post. Vorher zeige ich die Datei, Caption, Plattform und Zeit zur Bestätigung.

## MCP-Server

fal-official (https://mcp.fal.ai/mcp-relay, OAuth) ist der Standard für alle fal-Aufgaben. Das Plugin fal-ai bringt zusätzlich einen lokalen fal-Server mit (erscheint als plugin:fal-ai:fal-ai, hier fal-plugin genannt, braucht FAL_KEY). Nur verwenden, wenn fal-official etwas nicht kann.

Der ElevenLabs-Connector in claude.ai (Tools mcp__ElevenLabs__creative_generate_speech, creative_list_voices, creative_design_voice und weitere) ist der Standard für alle ElevenLabs-Aufgaben. Er braucht keinen Key im Repo und muss in den claude.ai-Connector-Einstellungen verbunden bleiben.

elevenlabs (https://api.elevenlabs.io/v1/mcp, OAuth) ist der gehostete ElevenLabs-Server aus der .mcp.json und nur der Ersatz, wenn der Connector fehlt. Der alte lokale Server elevenlabs-mcp ist veraltet und nicht eingerichtet.

## Stimme

Für jede gesprochene Stimme (Voiceover, Erzähler, Dialog) wird immer ElevenLabs verwendet. Keine anderen TTS-Dienste wie Kokoro, Edge-TTS, Runway-Speech, HeyGen-Speech oder Higgsfield-Audio einsetzen, auch nicht in den Faceless-Werkzeugen. Der Weg: Voice mit creative_list_voices wählen (nur eine ID aus dieser Liste oder von mir, nie aus dem Gedächtnis), Sprache mit creative_generate_speech erzeugen, Modell eleven_v4, falls ich nichts anderes sage. Ich nenne vorher kurz, welche Stimme ich nehme. Fehlt der Connector, sage ich das und weiche nicht stillschweigend auf einen anderen Dienst aus. Der API-Key steht nie im Repo.

automated-video-generator (lokaler MCP-Server aus dem Submodul tools/automated-video-generator) erzeugt Faceless-Videos aus einem Skript mit Szenen, Untertiteln und Remotion-Rendering. Seine eigene Sprachausgabe (Kokoro, Edge-TTS) wird nicht verwendet. Die Stimme kommt als fertige ElevenLabs-Datei in input/voiceover/, so beschreibt es tools/automated-video-generator/AGENT_EXECUTION_GUIDE.md; ob das Werkzeug damit den eigenen TTS-Schritt vollständig überspringt, ist nicht geprüft. Im Zweifel baue ich das Video mit dem Ablauf aus docs/workflow-3d-tiktok-60s.md. Stock-Footage kommt ohne Pexels-Key von Wikimedia, Internet Archive, Openverse und NASA, oder aus eigenen Dateien in input/visuals/. Gefährliche Werkzeuge bleiben gesperrt (ALLOW_UNSAFE_MCP_TOOLS nicht setzen). Der Docker-Server short-video-maker (tools/short-video-maker) ist nicht eingetragen, weil er einen Pexels-Key braucht und Pexels keine neuen Keys vergibt.

Das Plugin fal-ai startet außerdem die Server playwright, memory, allpepper-memory-bank, sequential-thinking und fal-ai-docker aus der .mcp.json seines Quell-Repos. Sie sind für dieses Projekt nicht nötig.

## Zusätzliche kostenlose Werkzeuge

Recherche: Das Plugin video (MCP-Server video-analyzer, Befehl /video) liest Transkript, Frames und Zeitleiste aus YouTube-, TikTok- und Instagram-Videos. Es braucht yt-dlp auf dem Rechner, für eigene Transkription zusätzlich einen Whisper-Backend. Die Skills viral-reverse-engineering, trend-jacking, competitor-analysis, audience-research, content-research-and-sourcing und idea-generation-and-ideation ergänzen Schritt 1.

Skripte und Texte: hook-writer, tiktok-script, short-form-video-script, scripting-and-storyboarding, caption-writer, hashtag-strategy, content-calendar und tiktok-growth ergänzen Schritt 2. Einige dieser Skills verweisen auf den Dienst WoopSocial und auf Skills wie brand-profile, die hier nicht installiert sind. Diese Verweise ignorieren.

Schnitt und Untertitel: Das Plugin makemyclip-editor schneidet Stille und Wiederholungen heraus, schneidet per Transkript und erzeugt Untertitel lokal ohne Key. Die Skills caption-styles, edit-footage-with-code, short-form-ffmpeg-cookbook, footage-effects, transition-craft, title-design, kinetic-type-art, motion-formats, social-overlays, video-asset-sources, video-moodboard, media-download und media-judge ergänzen die Schritte 5 und 6. media-judge prüft ein fertiges Video vor dem Posten.

Faceless-Videos ohne Videomodell: directing-stickman-videos (Strichmännchen) und video-shotcraft (Produktvideos mit Remotion).

## 3D und realistischere Optik (kostenlos)

Blender: Das Plugin blender-agent-skills (28 Skills für Modellieren, Rigging, Licht, Materialien, Animation, Rendern) und der bereits vorhandene Skill blender steuern Blender 5.3. Der MCP-Server blenderwright (gepinnt auf 3.1.1) braucht ein laufendes Blender mit dem blenderwright-Addon, sonst bleibt er ohne Verbindung. Zusätzlich steht der Server blender (mcp-for-blender) in der .mcp.json, mit eigenem Addon "MCP for Blender". Es ist immer nur einer der beiden in Blender aktiv. Einrichtung auf dem eigenen Rechner: tools/blender-mcp-setup.md und scripts/blender-mcp-setup.ps1 oder .sh. In einer Cloud-Sitzung ohne Blender bleiben beide ohne Verbindung. Ohne GPU rendert Blender nur auf der CPU. Gemessen in der Cloud bei 540x960 und 4 Kernen: Workbench 0,3 s pro Frame, EEVEE mit 16 Samples 11,9 s, EEVEE mit Standardwerten etwa 38 s. Für 60 Sekunden bei 30 fps (1800 Frames) heißt das 9 Minuten, 6 Stunden oder 19 Stunden. Deshalb wird in der Cloud mit Workbench oder wenigen EEVEE-Samples gerendert, Details und Alternativen in docs/workflow-3d-tiktok-60s.md. Blender startet in einer Cloud-Sitzung über den SessionStart-Hook (.claude/hooks/session-start.sh), von Hand mit scripts/blender-cloud-setup.sh und scripts/blender-xvfb.sh.

Three.js im Browser: threejs-animation, particle-system, shader-glsl, das Plugin threejs-product-showcases (3D-Drehteller, Mockups mit Screenshot oder Video), threejs-animatic, code-3d-explainer und code-path-traced-film. Sie rendern per Code und brauchen weder Blender noch eine GPU, die Optik ist stilisiert und nicht fotorealistisch.

Fotorealistisches KI-Video ist nicht kostenlos. Der Skill ltx2 braucht eine eigene GPU oder RunPod, die Hosted-Anbieter (fal, Runway) rechnen pro Generierung ab. Das nur nach meiner Bestätigung nutzen.

## 3D-Animationsvideos

Für 3D-Shorts stehen zusätzlich Skills aus fremden Repos bereit (Quellen und Hinweise in tools/third-party-skills.md): claude-3d-animated-shorts und claude-animated-shorts (three.js mit Remotion), beta-version-toon-studio und beta-version-blox-studio (Blender), make-short (Blender, Erklär-Shorts), brief2mp4 (HyperFrames, Three.js, Blender mit Prüfung der fertigen Datei), blender-film, blender-car-film und blender-forest, create-blender-story-video, creator-toy-intro, low-poly, minecraft, kurzgesagt, breakdown, map-route, graph, stick-figure, zach-3d-films, zach-d-films, minimalistic-graphics, dan-koe, dazu die 3d-Skills für Three.js-Materialien und Szenen. Blender läuft in Cloud-Sitzungen nach tools/blender-mcp-setup.md. Vorlagen im Stil benannter Kanäle oder Personen (dan-koe, zach-d-films, claude-3d-animated-shorts) übernehmen nur die Technik, keine Namen, Logos oder Markenzeichen. Bezahlte Dienste in diesen Skills (RunPod, Seedance, HeyGen, Higgsfield) nur nach meiner Bestätigung, die Stimme kommt immer von ElevenLabs.

## Agenten

In .claude/agents liegen zwölf Subagenten: video-director, media-scout und post-producer (Remotion-Produktion), viral-video-expert (Hooks, Retention, Plattform-Algorithmen) und acht hitpop-Rollen: hitpop-planner, hitpop-creative, hitpop-writer, hitpop-scout, hitpop-producer, hitpop-critic, hitpop-reviewer, hitpop-promoter. Subagenten können keine weiteren starten, die Hauptsitzung koordiniert nach tools/hitpop/MAIN-soul.md: Scout, Planner, Creative und Writer vor der Produktion, Producer für die Umsetzung, Critic mit Vetorecht und Reviewer vor jeder Freigabe an mich. Dieselben Regeln wie überall: Stimme nur von ElevenLabs, Posten nur nach meiner Freigabe, kostenpflichtige Generierung nur nach meiner Bestätigung. Weitere Koordinations-Kits (tools/OpenMontage, tools/reelmimic, tools/blendermcp-agno-agent) sind abgelegt, aber nicht eingerichtet. Quellen und Grenzen: tools/third-party-skills.md.

## Arbeitsweise

Vor dem Erzeugen kostenpflichtiger Medien (fal, ElevenLabs, ugc-video-generation) nenne ich kurz, was erzeugt wird und was es etwa kostet, und warte bei größeren Mengen auf meine Bestätigung. Zwischenstände speichere ich im Projektordner des jeweiligen Videos.
