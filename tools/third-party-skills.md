# Externe Skills und Kits

Alle hier verbliebenen Quellen stehen unter der MIT-Lizenz (Lizenzdatei gelesen). Vor dem Kopieren habe ich die Repos auf Schadmuster geprüft (Pipe-to-Shell, Zugriff auf Schlüsseldateien, Prompt-Injection), ohne Treffer. Demo-Videos, GIFs und WebP-Dateien habe ich weggelassen.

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

## Agenten und Koordination (zweite Runde)

Lizenzdatei jeweils gelesen: MIT, mit den unten genannten Ausnahmen, die entfernt wurden. Geprüft auf Schadmuster ohne Treffer. Medien-Demos wurden weggelassen. Die Hooks, Settings und MCP-Konfigurationen der Quell-Repos habe ich nicht übernommen.

| Quelle | Commit | Installiert als |
|---|---|---|
| dojocodinglabs/remotion-superpowers | 970efd2 | Subagenten video-director, media-scout, post-producer in .claude/agents, die 15 Skills mit Präfix rs- in .claude/skills |
| josiahsiegel/claude-plugin-marketplace (nur Plugin viral-video-master) | 5a1b112 | Subagent viral-video-expert, vier Skills viral-video-* |
| hitpopai/hitpop | f85f02e | acht Subagenten hitpop-* in .claude/agents (umgewandelt aus soul.md und agent.md), 25 Skills hitpop-*, Hauptrolle in tools/hitpop/MAIN-soul.md |
| SallyRS/video-director | 21efe30 | Skill video-director |
| DisturbedMediaGroup/claude-animation-skill | f7db48f | Skill claude-animation-skill |
| nebrass/hve-spielberg | 2b1bac9 | Skill hve-video-director |
| Aaryan-Kapoor/video-production-skill | 662738c | Skill video-production |
| kangarooking/director-skills | 301e6e7 | fünf Skills (action-fight-prompt, cinematic-asset-prompts, emotion-performance-director, miora-video-studio, seedance-motion-studio), die beiden Reise-Skills ausgelassen |
| edenfunf/reelmimic | 0c3bfa1 | tools/reelmimic (App mit eigenen Skills und Harness) |

Grenzen:

- Subagenten können in Claude Code keine weiteren Subagenten starten. Die Koordination übernimmt die Hauptsitzung. Die Rolle Main von hitpop (tools/hitpop/MAIN-soul.md) dient deshalb als Spielanleitung für die Hauptsitzung und ist kein eigener Subagent.
- hitpop-gen-image, hitpop-gen-video, hitpop-director und hitpop-consistency-check sind auf die Zhipu-API (eigener Schlüssel) ausgelegt, hitpop-voiceover nimmt standardmäßig GLM-TTS und Edge TTS. Es gilt die Regel Stimme: ElevenLabs.
- remotion-superpowers erwartet MCP-Server für Pexels, KIE und TwelveLabs. Sie sind nicht eingetragen, die Skills rs-find-footage, rs-generate-clip, rs-analyze-footage und rs-review-video laufen deshalb erst nach Einrichtung der Schlüssel in der .env.
- reelmimic ist ein eigenständiges Programm (MIT, ElevenLabs nur optional). Es ist nicht eingerichtet und nicht in die Pipeline eingebunden.
- hve-video-director und video-director arbeiten mit HyperFrames, video-production mit Manim.

## Aufräumen und Lock-Datei

- 61 Skills liegen in tools/skills-archiv und werden nicht geladen, Gründe und Wiederaktivierung stehen dort in der README.
- skills-lock.json enthält jetzt alle geladenen Skills. Für die 50 nachträglich ergänzten Einträge stammt der Hash aus einem eigenen Verfahren (SHA-256 über Dateinamen und Inhalt des Skill-Ordners) und kann vom skills-CLI als geändert gemeldet werden.
- Fehlende Verweisdateien der Skills aus digitalsamba, claude-repurpose, vargHQ und webgl-animation-skills wurden aus den Quell-Repos in die Skill-Ordner nachgeliefert (docs, examples, templates, scripts, references). Der Skill video_toolkit enthält jetzt auch die Dokumente des Toolkits.
- In directing-stickman-videos habe ich nur Arbeitsdateien entfernt (assets/b6/hong-kong-v90/source/work, 33 MB). Die übrigen 100 MB sind freigegebene Stilbeispiele, die der Skill als Vorlagen nutzt.

## Korrektur und Entfernung (30.11.2026)

Bei der Lizenzprüfung nach dem Kostenauftrag zeigte sich: OpenMontage (tools/OpenMontage) steht unter AGPL-3.0, nicht unter MIT, wie hier zuvor behauptet. Es dupliziert außerdem die Architektur dieses Repos und setzt viele bezahlte Anbieter voraus. WaiGenie/BlenderMCP-AI-AGNO-agent hat keine Lizenzdatei und darf ohne Lizenz nicht weiterverwendet werden. Beide wurden aus dem Repo entfernt (Git-Verlauf bleibt). Wiederherstellen aus dem Commit d970926: `git checkout d970926 -- tools/OpenMontage` (nur nach eigener Prüfung der AGPL-Pflichten).
