---
name: 3d-pipeline
description: Erzeugt stilisierte 3D-Videos im Hochformat (1080x1920, TikTok) aus einer scene.json mit Three.js, Headless-Browser und FFmpeg, inklusive Voiceover, Untertiteln, Musik und Qualitätsprüfung. Kostenlos, ohne API-Key. Verwenden, wenn ein 3D-Animationsvideo, ein Video mit Toon-Figuren oder ein Video mit programmierter Kamera erstellt, gerendert oder geprüft werden soll.
---

# 3D-Pipeline

Die vollständige Referenz steht in `docs/3D-PIPELINE.md`. Lies sie, bevor du eine `scene.json` schreibst, und halte dich an die dort genannten Namen. Ungültige Werte meldet `npm run validate` mit der Liste der erlaubten Werte.

## Ablauf

1. Umgebung prüfen, falls noch nicht geschehen: `npm install`, dann `npm run doctor`.
2. Projektordner `projects/JJJJ-MM-TT-thema/` mit `script.md` und `notes.md` anlegen. Als Vorlage dient `projects/2026-11-30-beispiel-neon-roboter/`.
3. Für ein neues Video den Skill `neues-video` verwenden (`/neues-video`): Er schreibt `story.json` und baut alles mit `npm run build-video -- projects/<name>`. Die folgenden Schritte gelten für Handarbeit an einer `scene.json` und für Technikfragen. Gesamtlänge 60 bis 100 Sekunden, Hook in den ersten 2 Sekunden.
4. Sprache und Untertitel: `uv run --with edge-tts python scripts/tts.py projects/<name>/beats.json --out projects/<name>/audio/vo.mp3 --captions projects/<name>/audio/captions.json --duration <Sekunden> --speaker <Figur-ID>`. Die Zeilen dürfen nicht in die nächste hineinlaufen. Das Skript meldet es.
5. `scene.json` schreiben. Jeden Shot an die Beats anpassen. `npm run validate -- projects/<name>`.
6. Vor dem vollen Render Standbilder an den Schlüsselstellen ansehen: `npm run render -- projects/<name> --still <Sekunde> --scale 0.4`, dann die PNG-Datei aus `output/` öffnen. Prüfen: Figuren nicht am Rand abgeschnitten, Hook und Untertitel verdecken keine Gesichter, Licht nicht überbelichtet.
7. `npm run make -- projects/<name> --preview`, danach `npm run make -- projects/<name>`. Der zweite Aufruf rendert in voller Auflösung und führt die Qualitätsprüfung aus.
8. Das Ergebnis liegt in `videos/<name>.mp4`. Bei bestandener Qualitätsprüfung (kein FAIL) `videos/<name>.mp4` und den Projektordner committen und auf `main` pushen, damit das Video im GitHub-Repo liegt. Das Repo ist öffentlich, das dem Nutzer in der Antwort sagen. Dem Nutzer Pfad, QC-Ergebnis und Warnungen zeigen. Posten auf TikTok nie ohne ausdrückliche Freigabe im aktuellen Chat.

## Regeln

- Bei FAIL in der Qualitätsprüfung nicht zur Freigabe vorlegen, sondern die Ursache beheben und neu rendern.
- Nur eingebaute Presets verwenden. Neue Figuren, Animationen, Umgebungen oder Lichter kommen in `src/lib/` und werden mit einem Test abgesichert (`npm test`).
- Keine Zufallswerte (`Math.random`) und keine Systemzeit in Szenencode, sonst ist der Render nicht mehr wiederholbar.
- Kostenpflichtige Dienste (fal, ElevenLabs) sind für diesen Pfad nicht nötig. Nur auf ausdrücklichen Wunsch und nach Nennung der Kosten.
- Die Optik ist stilisiert. Fotorealismus verspricht diese Pipeline nicht.
