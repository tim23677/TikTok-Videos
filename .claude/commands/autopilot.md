---
description: Ein 3D-TikTok-Video vollautomatisch von der Ideensuche bis zum geprüften MP4 erzeugen
argument-hint: [optional: Linie oder Thema] [Budget in Euro]
---

Erzeuge ein komplettes Video nach dem Skill viral-3d-video, ohne zwischendurch Rückfragen, außer an den drei Stellen unten. Argumente: $ARGUMENTS

Vorbereitung. Lies brand.md, assets/style.md, assets/voice.md und den Skill viral-3d-video. Ist kein Budget in den Argumenten, frage genau einmal nach dem Höchstbetrag für kostenpflichtige Medien dieses Videos und arbeite danach im Rahmen dieses Betrags weiter. Prüfe mit `which ffmpeg ffprobe blender uv node`, was installiert ist, und nenne fehlende Werkzeuge sofort mit dem Befehl, der sie einrichtet (bash scripts/setup-dev-env.sh). Läuft kein MCP-Server für fal oder ElevenLabs, sage das und nutze den Fallback (Edge-TTS für Stimme, Three.js statt Blender, wenn Blender fehlt).

Ablauf, jeweils mit Zwischenstand in projects/JJJJ-MM-TT-thema/notes.md:

1. Ideensuche. Ist kein Thema angegeben, recherchiere mit tt-trend-mapper, viral-reverse-engineering und dem Plugin video aktuelle Formate und Themen in den Linien aus brand.md. Schreibe fünf Ideen mit Hook, wähle die mit dem stärksten Hook und der einfachsten 3D-Umsetzung und begründe die Wahl in zwei Sätzen in notes.md.
2. Projekt anlegen mit scripts/new-video.sh, Skript und Shot-Liste in script.md, Hook in drei Varianten, Caption und Hashtags.
3. Voiceover mit der Stimme aus assets/voice.md. Ist dort noch keine voice_id eingetragen, wähle eine deutsche Stimme, nenne sie im Abschlussbericht und trage sie ein. Messe die Dauer und passe die Shot-Dauern an.
4. spec.json anpassen, `check` im Toolkit ausführen, Kontaktbogen ansehen, Fehler beheben, Entwurf in 540x960 rendern und prüfen, dann vollen Render.
5. Montage mit Untertiteln, Musik (nur mit Eintrag in assets/music/LIZENZEN.md oder selbst erzeugt) und Soundeffekten auf den Bewegungen. Export nach output/.
6. Prüfung wie im Befehl /preflight. Behebe jeden Fehler und exportiere neu, bis scripts/check-video.sh besteht und media-judge keine Mängel nennt, höchstens dreimal.
7. Abschlussbericht: Pfad der Datei, Dauer, Kosten gegenüber dem Budget, Caption, Hashtags, empfohlener Zeitpunkt, offene Mängel.

Du hältst nur an diesen Stellen an: wenn die geschätzten Kosten das Budget übersteigen, wenn ein Werkzeug fehlt, das sich nicht ersetzen lässt, und vor dem Posten. Gepostet wird nie ohne meine ausdrückliche Freigabe im aktuellen Chat.
