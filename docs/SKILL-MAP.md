# Skill-Übersicht: welcher Skill für welchen Schritt

Das Repo enthält 76 Skills aus mehreren Quellen. Viele überschneiden sich. Diese Tabelle nennt pro Aufgabe einen Skill, den man zuerst nimmt. Die übrigen bleiben installiert, weil `skills-lock.json` sie verwaltet. Die Zuordnung beruht auf Namen und Beschreibungen, nicht auf einem Vergleich der Ergebnisse. Wenn ein Skill für einen Fall besser passt, gilt der.

Für ein komplettes neues Video gilt der Skill **neues-video** (`/neues-video`). Er ruft die Agenten in `.claude/agents` auf und diese die Skills der Tabelle. Für Technikfragen zum 3D-Video gilt der Skill **3d-pipeline** und `docs/3D-PIPELINE.md`.

| Schritt | Zuerst nehmen | Alternativen mit Überschneidung |
| --- | --- | --- |
| Idee, Hook, Trend | `viral-tiktok-content`, `tt-hook-scripter` | `hook-writer`, `tt-trend-mapper`, `trend-jacking`, `idea-generation-and-ideation`, `viral-reverse-engineering`, `competitor-analysis`, `audience-research` |
| Skript und Beats | `tiktok-script`, `scripting-and-storyboarding` | `short-form-video-script`, `video-script`, `reels-script`, `repurpose-tiktok`, `tt-repurposer` |
| Caption und Hashtags | `tt-caption-writer` | `caption-writer`, `hashtag-strategy` |
| Planung über mehrere Videos | `tt-content-planner` | `content-calendar`, `content-pillars`, `tiktok-growth`, `tiktok-marketing`, `tt-profile-optimizer` |
| Text auf natürlich trimmen | `tt-humanizer` | – |
| Sprache | `scripts/tts.py` (kostenlos) | `elevenlabs`, `ai-voiceover` (kostenpflichtig, vorher Kosten nennen) |
| 3D-Szene und Render | `3d-pipeline` | `threejs-animation`, `particle-system`, `shader-glsl`, `code-3d-explainer`, `threejs-animatic`, `blender` (Blender nicht installiert) |
| Untertitel-Stil, Titel, Typografie | `caption-styles`, `title-design` | `kinetic-type-art`, `social-overlays`, `video-design` |
| Schnitt und Übergänge für Fremdmaterial | `short-form-ffmpeg-cookbook`, `ffmpeg` | `edit-footage-with-code`, `transition-craft`, `footage-effects`, `moviepy`, `captions-and-clipping` |
| Prüfung vor dem Posten | `npm run qc` (misst), dann `media-judge` (bewertet) | `platform-specs-and-validation` |
| Posten | `upload-post`, nur nach ausdrücklicher Freigabe | `tiktok-video-publishing` |

## Agenten

| Agent | Aufgabe | Eingesetzte Skills |
| --- | --- | --- |
| `trend-scout` | Ideen finden, belegen, bewerten | `viral-tiktok-content`, `tt-trend-mapper`, `trend-jacking`, `idea-generation-and-ideation`, `content-research-and-sourcing`, `audience-research` |
| `viral-strategist` | Hook, Beat-Plan, Schleife, Look | `tt-hook-scripter`, `hook-writer`, `viral-reverse-engineering`, `scripting-and-storyboarding` |
| `story-writer` | `story.json` und `script.md` schreiben | `tiktok-script`, `short-form-video-script`, `scripting-and-storyboarding`, `tt-hook-scripter`, `tt-humanizer` |
| `scene-director` | Emotionen, Reaktionen, Effekte, Look | `video-moodboard`, `video-design`, `title-design` |
| `viral-critic` | Skript und Szene streng bewerten | Playbook, Retention-Check |
| `fact-checker` | Fakten gegen Quellen prüfen | Websuche |
| `qc-reviewer` | fertiges Video ansehen und prüfen | `media-judge`, `platform-specs-and-validation` |
| `publisher-copywriter` | Beschreibung, Hashtags, erster Kommentar | `tt-caption-writer`, `hashtag-strategy`, `tt-profile-optimizer` |

Nicht in den Workflow eingebunden, weil sie hier keinen Nutzen bringen oder Geld kosten: die Plugins `hyperframes`, `remotion`, `makemyclip-editor` (anderer Schnittweg), `fal-ai` und `elevenlabs` (kostenpflichtig). Das Plugin `video` (video-analyzer) kann Claude zusätzlich nutzen, um erfolgreiche fremde Videos auszuwerten, wenn es in der Sitzung verfügbar ist.

## Nur für andere Videoarten

`directing-stickman-videos` (Strichmännchen), `video-shotcraft` (Produktvideos), `ugc-video-generation`, `tiktok-ad-creative-generation`, `tiktok-photo-mode`, `parody-short`, `synthetic-ui-demo`, `playwright-recording`.

## Kostenpflichtig oder mit Fremdkonto

`fal` (Plugin und MCP), `elevenlabs`, `runpod`, `ltx2`, `qwen-edit`, `acestep`, `ugc-video-generation`, `tiktok-ad-creative-generation`, `upload-post`, `ideogram4`. Vor der Nutzung nennt Claude, was erzeugt wird und was es etwa kostet.
