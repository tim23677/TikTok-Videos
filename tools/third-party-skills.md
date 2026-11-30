# Externe Skills und Kits

Alle Quellen stehen unter der MIT-Lizenz. Vor dem Kopieren habe ich die Repos auf Schadmuster geprüft (Pipe-to-Shell, Zugriff auf Schlüsseldateien, Prompt-Injection), ohne Treffer. Demo-Videos, GIFs und WebP-Dateien habe ich weggelassen.

| Quelle | Commit | Installiert als |
|---|---|---|
| artemnovitckii/claude-animation-skills | 7142ea3 | .claude/skills: breakdown, dan-koe, graph, kurzgesagt, low-poly, map-route, minecraft, minimalistic-graphics, stick-figure, zach-3d-films, zach-d-films |
| thuann-vn/claude-3d-animated-shorts | 8b12ed5 | .claude/skills/claude-3d-animated-shorts |
| mromidev/claude-animated-shorts | 5e1268a | .claude/skills/claude-animated-shorts |
| mromidev/claude-blender-skills | 93b6c19 | .claude/skills: blender-car-film, blender-film, blender-forest |
| BetaVersionHQ/beta-version-toon-studio | 86f7010 | Skill in .claude/skills, Kit in tools/beta-version-toon-studio |
| BetaVersionHQ/beta-version-blox-studio | 59e3edc | Skill in .claude/skills, Kit in tools/beta-version-blox-studio |
| goinsidemachines/blender-shorts-agent | e8ba1f4 | Skill make-short, Python-Paket in tools/blender-shorts-agent |
| qualixar/brief2mp4 | e3b817b | .claude/skills/brief2mp4 |
| ChrisHKAI/ChrisHKAI-Video | 567116b | .claude/skills/creator-toy-intro |
| yoruuuchan/create-blender-story-video | 641682e | .claude/skills/create-blender-story-video |
| MengTo/Skills | f5b4c4a | 30 Skills aus agent-skills/3d und room-short-9x16 |

Nicht installiert: iart-ai/motion-skills (nur Verzeichnis ohne eigene Skills, die Pakete liegen in Einzel-Repos) und die beiden Sammellisten.

## Was beim Nutzen zu beachten ist

- Die 3d-Skills von MengTo (Wasser, Holz, Metall, Papier, Himmel und weitere) sind für Three.js-Webszenen geschrieben, nicht für fertige Videos. Sie helfen nur, wenn ein Clip aus einer Three.js-Szene gerendert wird.
- room-short-9x16 beschreibt einen persönlichen Ablauf des Autors mit Blender auf gemieteter GPU (RunPod), Seedance, Seedream und HeyGen. Alles davon kostet pro Lauf und braucht eigene Konten.
- Die Kits beta-version-toon-studio und beta-version-blox-studio erwarten einen Ordner Reels unter Windows (siehe SETUP.md im jeweiligen Kit). blender-shorts-agent braucht Blender 4.5 oder neuer und `uv sync` im Kit-Ordner. Beides habe ich nicht eingerichtet.
- creator-toy-intro schlägt in der Einrichtung die Installation eines x.ai-CLI per Skript vor. Das wird nur nach deiner Bestätigung ausgeführt.
- Mehrere Skills schlagen eigene Stimmen vor (Cartesia, Kokoro, Seed Audio). Es gilt die Regel Stimme in der CLAUDE.md: immer ElevenLabs.
