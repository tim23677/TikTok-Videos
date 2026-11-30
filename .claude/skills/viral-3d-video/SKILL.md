---
name: viral-3d-video
description: Haupt-Workflow für virale 3D-Animationsvideos auf TikTok (9:16, 20 bis 45 s, Blender oder Three.js, deutsches Voiceover, Untertitel). Verwenden bei jedem neuen Video, bei Themenwahl, Hook, Shot-Liste, Render, Schnitt und Qualitätsprüfung vor dem Posten. Legt fest, welcher Skill in welchem Schritt der Hauptskill ist.
---

# Virale 3D-Videos

Grundlage sind brand.md (Kanalprofil) und die Regeln in CLAUDE.md. Dieser Skill ordnet die vorhandenen Skills und gibt die Qualitätsmaßstäbe vor. Er ersetzt sie nicht.

## Qualitätsmaßstab

Ein Video gilt als fertig, wenn alle Punkte erfüllt sind.

1. Hook: Im ersten Frame ist schon etwas Ungewöhnliches zu sehen (Bewegung, Konflikt, Frage als Bildtext). Kein Titel, kein Aufbau, keine Begrüßung. Der Hook steht in den ersten 2 Sekunden fest im Skript.
2. Tempo: Alle 1,5 bis 3 Sekunden ändert sich etwas Sichtbares (Schnitt, Kamerawinkel, Zoom, Textwechsel). Keine Einstellung über 4 Sekunden ohne Bewegung im Bild.
3. Eine Idee pro Video. Wenn der Kern nicht in einem Satz steht, ist das Thema zu groß.
4. Pointe oder Fakt spätestens bei 70 Prozent der Laufzeit, danach nur noch Auflösung und Loop-Übergang.
5. Loop: Letzter Frame und erster Frame passen zusammen, oder das Ende stellt eine Frage, die Kommentare auslöst.
6. Ton: Sprechtext, Musik und Soundeffekte auf den Bewegungen (Treffer, Wischer, Aufprall). Musik leiser als Stimme. Das Video funktioniert ohne Ton über Untertitel.
7. Untertitel: Wortweise hervorgehoben, im sicheren Bereich (Mitte bis unteres Drittel, nicht in den untersten 250 und nicht in den obersten 150 Pixeln, nicht am rechten Rand).
8. Bildqualität: Kein Flackern, keine Objekte, die durch andere laufen, keine abgeschnittenen Köpfe oder Gesichter in Nahaufnahmen, Gesichter lesbar auf Handygröße.
9. Technik: MP4, H.264, AAC, 1080x1920, 30 fps, 20 bis 45 Sekunden. Prüfung mit scripts/check-video.sh.

## Hauptskills pro Schritt

Die Tabelle legt fest, welcher Skill zuerst genommen wird. Die übrigen Skills in .claude/skills sind Ergänzung, wenn der Hauptskill etwas nicht abdeckt.

| Schritt | Hauptskill | Ergänzung |
|---|---|---|
| Thema und Trend | tt-trend-mapper, viral-reverse-engineering | trend-jacking, competitor-analysis, Plugin video (Befehl /video) |
| Hook | tt-hook-scripter | hook-writer |
| Skript und Shot-Liste | scripting-and-storyboarding | tt-humanizer für den Sprechtext |
| Caption und Hashtags | tt-caption-writer | hashtag-strategy |
| Voiceover | elevenlabs (MCP elevenlabs) | ai-voiceover für Regie der Sprechweise |
| 3D-Figuren und Szenen | blender (Toolkit in tools/claude-code-video-toolkit) | blender-agent-skills, blenderwright |
| 3D ohne Blender | code-3d-explainer, threejs-animatic | threejs-animation, particle-system, shader-glsl |
| Untertitel und Overlays | caption-styles | social-overlays, title-design, kinetic-type-art |
| Schnitt und Montage | Remotion (Plugin remotion) oder HyperFrames | edit-footage-with-code, transition-craft, footage-effects |
| Musik und Soundeffekte | video-asset-sources | acestep, elevenlabs |
| Export und Prüfung | short-form-ffmpeg-cookbook, scripts/check-video.sh | media-judge, platform-specs-and-validation |
| Posten | upload-post, nur nach Freigabe | tiktok-video-publishing |

Skills, die auf WoopSocial oder brand-profile verweisen, bekommen stattdessen brand.md. Die Verweise auf WoopSocial werden ignoriert.

## Ablauf

1. Projekt anlegen mit dem Befehl /neues-video oder bash scripts/new-video.sh thema. Das erzeugt projects/JJJJ-MM-TT-thema mit script.md, notes.md, spec.json und assets/.
2. Thema, Linie (aus brand.md) und Hook festlegen. Mindestens drei Hook-Varianten schreiben, eine wählen, die Wahl in notes.md begründen.
3. script.md ausfüllen: Sprechtext, Bildtext, Shot-Liste mit Dauer pro Shot, Sound pro Shot. Summe der Shot-Dauern gleich Sprechdauer.
4. Voiceover erzeugen (Kosten vorher nennen, siehe CLAUDE.md). Dauer der Audiodatei messen und die Shot-Dauern daran anpassen, nicht umgekehrt.
5. 3D-Spec anpassen (spec.json, 1080x1920, 30 fps). Zuerst `check` (Standbilder und Kontaktbogen, Sekunden), erst nach Sichtprüfung `render`. Beim Rendern zuerst ein Entwurf mit kleiner Auflösung (--res 540x960), um Bewegung zu beurteilen, dann der volle Render. Ohne GPU nur kurze Shots vollständig rendern und die Spec-Länge klein halten.
6. Montage mit Untertiteln und Sound in Remotion oder HyperFrames. Voiceover, Musik und Effekte auf die Bewegung legen.
7. Export und Prüfung: bash scripts/check-video.sh output/<datei>.mp4. Danach media-judge. Alle Fehler beheben, bevor das Video gezeigt wird.
8. Freigabe: Datei, Caption, Plattform und Zeit dem Nutzer zeigen und auf ausdrückliche Bestätigung warten.

## Blender in diesem Repo

Das Blender-Skill-Gerüst (tools/blender_render.py, lib/blender) liegt im Submodul tools/claude-code-video-toolkit. Befehle aus dem Skill werden im Ordner tools/claude-code-video-toolkit ausgeführt, zum Beispiel:

cd tools/claude-code-video-toolkit && uv run tools/blender_render.py doctor

Spec-Pfade sind dann relativ zu diesem Ordner, am einfachsten mit absolutem Pfad zur spec.json im Projektordner. Blender 5.3 liefert scripts/setup-dev-env.sh nach ~/.local/blender. Die Render-Engine steht in der Spec (eevee oder cycles). EEVEE braucht eine GPU oder Software-OpenGL, deshalb vor dem ersten langen Render einen Testframe rendern. Cycles läuft auf der CPU, ist aber deutlich langsamer.

## Häufige Fehler, die Videos nicht viral machen

Lange Einleitung vor der Handlung. Eine Kameraeinstellung, die sich nicht ändert. Untertitel, die nicht zum Sprechtext passen oder zu früh verschwinden. Musik, die die Stimme überdeckt. Figur, die in jedem Video anders aussieht. Mehr als eine Idee pro Video. Rendern in voller Länge, bevor ein Kontaktbogen geprüft wurde.
