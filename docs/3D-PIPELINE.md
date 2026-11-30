# 3D-Pipeline

Aus einer `scene.json` wird ein fertiges MP4 (H.264, AAC, 1080x1920, 30 fps, Ziellänge 60 bis 100 Sekunden). Die `scene.json` schreibt meist nicht ein Mensch: `npm run build-video` erzeugt sie automatisch aus einer `story.json` (siehe `docs/WORKFLOW.md`). Dieses Dokument beschreibt das Format dahinter. Die Szene läuft in Three.js in einem Headless-Browser, jedes Bild wird einzeln gerendert und an FFmpeg übergeben. Die Pipeline braucht keinen Key, kein Blender und keine Bezahldienste. Alles ist deterministisch: gleiche Szene und gleiche Frame-Nummer ergeben exakt dasselbe Bild (durch einen Test abgesichert).

Die Optik ist stilisiert (Toon-Figuren mit Umriss, Neon, Bloom), nicht fotorealistisch.

## Schnellstart

```
npm install
npm run doctor                                   # prüft Node, FFmpeg, Browser, WebGL
npm run make -- projects/2026-11-30-beispiel-neon-roboter --preview   # 0.35-fache Auflösung, wenige Sekunden
npm run make -- projects/2026-11-30-beispiel-neon-roboter             # Vollauflösung plus Qualitätsprüfung
```

Das Video liegt danach in `videos/<projektname>.mp4` und wird mit ins Repo committet (Zwischendateien und Standbilder liegen in `output/`, nicht versioniert). Jedes Video ist rund 20 MB groß, das Repo wächst entsprechend. GitHub lehnt einzelne Dateien über 100 MB ab. Windows-Einrichtung: `powershell -ExecutionPolicy Bypass -File scripts\setup-3d.ps1`.

Gemessen auf einem Laptop mit Intel UHD Graphics (GPU-WebGL über Edge): 24 Sekunden in 1080x1920 brauchen etwa 2,5 Minuten, die Vorschau etwa 20 Sekunden. Ohne GPU fällt der Renderer automatisch auf Software-Rendering zurück und ist dann deutlich langsamer (nicht gemessen). In Claude Code Web ist die Pipeline noch nicht getestet. `npm run doctor` zeigt dort, ob ein Browser mit WebGL vorhanden ist.

## Ablauf pro Video

1. Projektordner `projects/JJJJ-MM-TT-thema/` anlegen, `script.md` und `notes.md` schreiben.
2. `beats.json` anlegen: Liste aus `{ "start": Sekunden, "text": "Satz" }`. Jede Zeile bekommt einen festen Startzeitpunkt, der zu den Shots passt.
3. Sprache und Untertitel erzeugen (kostenlos, braucht Internet, keinen Key):
   `uv run --with edge-tts python scripts/tts.py projects/<name>/beats.json --out projects/<name>/audio/vo.mp3 --captions projects/<name>/audio/captions.json --duration 24 --speaker robo`
   Das Skript liefert wortgenaue Zeiten. Die Untertitel heben das gesprochene Wort hervor.
4. `scene.json` schreiben (Referenz unten). Prüfen mit `npm run validate -- projects/<name>`.
5. Einzelne Momente ansehen: `npm run render -- projects/<name> --still 7.5 --scale 0.5` schreibt ein PNG nach `output/`.
6. Vorschau: `npm run make -- projects/<name> --preview`. Danach Vollauflösung: `npm run make -- projects/<name>`.
7. Die Qualitätsprüfung läuft automatisch am Ende und kann einzeln aufgerufen werden: `npm run qc -- videos/<name>.mp4 --scene projects/<name>/scene.json`.
8. Posten nur nach ausdrücklicher Freigabe, siehe CLAUDE.md.

## scene.json

Alle Zeiten in Sekunden, Positionen in Metern (y ist oben), Winkel `rotationY` und `face` in Grad.

| Feld | Bedeutung |
| --- | --- |
| `duration` | Länge der Szene. Zielformat 60 bis 100 s (sonst Warnung). Mit `qc: { "min": 20, "max": 45 }` lässt sich der Bereich bewusst überschreiben. |
| `width`, `height`, `fps` | Standard 1080, 1920, 30. |
| `environment` | `studio`, `neonCity`, `space`, `room` |
| `lighting` | `threePoint`, `rim`, `neon`, `sunset`, `noir` |
| `bloom` | `true`, `false` oder eine Stärke (z. B. `0.4`). Lässt Neon leuchten. |
| `exposure` | Faktor auf die Belichtung des Licht-Presets (Standard 1). |
| `endFade` | Ausblendung am Ende in Sekunden. |
| `style.accent` | Akzentfarbe für Hook und hervorgehobenes Wort (Standard `#ffe14d`). |
| `hook` | `{ "text": "...", "duration": 2 }`. Titel-Karte in den ersten Sekunden, empfohlen höchstens 2.5 s. |
| `captions` | Liste oder Pfad zu einer JSON-Datei (z. B. `"audio/captions.json"`). |
| `particles` | `[{ "type": "confetti|sparkles|snow|embers", "start", "end", "origin": [x,y,z], "count" }]` |
| `audio` | `voiceover`, `voiceoverSpeaker` (Figur-ID für die Lippen), `music`, `musicVolume` (0 bis 1). Pfade relativ zum Projektordner. |

### characters

```json
{ "id": "robo", "preset": "robo", "position": [0.9, 0, 0], "rotationY": -20, "scale": 1,
  "look": { "outfit": "#ff0000", "accessory": "glasses" },
  "actions": [ { "start": 0, "end": 3, "anim": "wave" },
               { "start": 3, "end": 6.5, "anim": "walk", "to": [-0.9, 0.6] } ] }
```

- Presets: `hero`, `robo`, `villain`, `kid`. Mit `look` lassen sich `skin`, `outfit`, `pants`, `accent`, `headScale`, `bodyScale`, `headShape` (`sphere` oder `box`) und `accessory` (`cap`, `antenna`, `horns`, `glasses`, `none`) überschreiben.
- Animationen: `idle`, `wave`, `walk`, `talk`, `jump`, `celebrate`, `think`, `point`, `shock`. Zwischen Aktionen wird 0.25 s übergeblendet. Vor der ersten Aktion gilt `idle`.
- `to: [x, z]` bewegt die Figur während der Aktion dorthin und dreht sie in Laufrichtung. `face: Grad` dreht sie auf dem kürzesten Weg.
- Die Lippen folgen der Lautstärke der Voiceover-Datei (Figur aus `audio.voiceoverSpeaker`). Ohne Audio öffnen sie sich im Sprechmuster, solange ein Untertitel mit dieser Figur als `speaker` aktiv ist. Es gibt nur einen Sprecher mit echter Lippenbewegung pro Video.

### shots

Die Shots müssen bei 0 beginnen, lückenlos aneinander anschließen und bis `duration` reichen.

```json
{ "start": 3, "end": 7, "camera": "orbit", "from": [0.9, 1.4, 4.6], "target": "robo",
  "degrees": 55, "fov": 38, "shake": 0.2, "transition": "fade" }
```

| Preset | Verhalten |
| --- | --- |
| `static` | Kamera bleibt bei `from`. |
| `pushIn` | Fährt von `from` nach `to` (ohne `to`: 45 % zum Ziel). |
| `pullOut` | Fährt von `from` nach `to` (ohne `to`: 1,7-fache Entfernung). |
| `orbit` | Kreist `degrees` Grad um das Ziel, Höhe von `from.y` nach `to.y`. |
| `dolly` | Seitliche Fahrt von `from` nach `to` (ohne `to`: 3 m nach rechts). |
| `craneUp` | Hebt die Kamera von `from` nach `to` (ohne `to`: 2,5 m höher). |

- `target` ist `[x, y, z]` oder eine Figur-ID (die Kamera folgt der Figur auf Brusthöhe).
- `ease`: `inOutCubic` (Standard), `linear`, `outCubic`, `outBack`. Für Fahrten neben einer laufenden Figur `linear` nehmen.
- `shake` (0 bis 1) fügt Handkamera-Wackeln hinzu. `roll` kippt die Kamera (Bogenmaß). `fov` ist der vertikale Blickwinkel.
- `transition`: `cut` (Standard), `fade` (Schwarzblende) oder `flash` (Weißblitz) am Beginn des Shots.
- Hochformat ist schmal. Bei zwei Figuren nebeneinander braucht es etwa 7 bis 9 m Abstand bei `fov` 48, sonst werden sie am Rand abgeschnitten. Ein Standbild mit `--still` zeigt das sofort.

### Safe-Zone

Die TikTok-Oberfläche verdeckt Teile des Bildes. Hook und Untertitel halten sich deshalb an Abstände von oben 150 px, unten 480 px, links 60 px, rechts 120 px (bei 1080x1920). Die Untertitel stehen unten bündig 520 px über dem Rand. Wichtige Bildinhalte (Gesichter) sollten nicht im unteren Viertel liegen. Hook-Karte und Untertitel überdecken sonst den Kopf der Figur, deshalb in kurzen Shots das Ziel etwas höher setzen.

## Qualitätsprüfung (`npm run qc`)

Prüft und gibt PASS, WARN oder FAIL aus. Bei FAIL endet das Programm mit Exit-Code 1.

- Format: H.264, yuv420p, 1080x1920, 30 fps, AAC, Länge 60 bis 100 s (anpassbar mit `--min` und `--max` oder `qc` in der Szene), Dateigröße unter 80 MB (Warnung) und 95 MB (Fehler).
- Lautheit: -14 LUFS mit ±1,5 (WARN bis ±3, danach FAIL), True Peak höchstens -1 dBTP. Stumme Tonspur ist WARN.
- Hook: kein schwarzes Bild in den ersten 2 s (FAIL), Bewegung vorhanden (sonst WARN).
- Schwarze Passagen und lange Standbilder mitten im Video (WARN).
- Mit `--scene`: Hook-Text vorhanden, Länge passt zur Szene, Untertitel vorhanden.

Die Audiokette beim Rendern: Mix aus Sprache und Musik (die Musik wird unter der Sprache abgesenkt), sanfter Kompressor, Limiter, dann Loudness-Normalisierung in zwei Durchgängen auf -14 LUFS.

## Dateien

| Pfad | Inhalt |
| --- | --- |
| `src/lib/` | Szenen-Bausteine: `characters.js`, `environments.js`, `lights.js`, `particles.js`, `overlay.js`, `stage.js`. Reine Mathematik ohne Three.js: `poses.js`, `cameras.js`, `util.js`, `presets.js` (diese sind in Node getestet). |
| `src/render/` | `render.mjs` (Rendern), `scene.mjs` (Laden und Prüfen), `ffmpeg.mjs` (Audio), `browser.mjs`, `make.mjs`, `doctor.mjs`. |
| `src/qc/qc.mjs` | Qualitätsprüfung. |
| `scripts/tts.py` | Sprache und Untertitel aus `beats.json` (edge-tts). |
| `scripts/make-music.mjs` | Erzeugt den lizenzfreien Track `assets/music/neon-pulse.mp3`. Die Musik ist per Code erzeugt und nicht von Hand abgehört worden. |
| `tests/` | `npm test`. |

## Erweitern

- Neue Figur: Eintrag in `CHARACTER_PRESETS` in `src/lib/presets.js`.
- Neue Animation: Funktion in `ANIMS` in `src/lib/poses.js` und Name in `ANIMATIONS` in `src/lib/presets.js`. Konventionen für die Drehrichtungen stehen am Dateianfang von `poses.js`.
- Neue Umgebung: Builder in `src/lib/environments.js` und Name in `ENVIRONMENTS`.
- Neues Licht: Preset in `src/lib/lights.js` und Name in `LIGHTING`.
- Ladbare 3D-Modelle (glTF) gibt es bisher nicht. Das ist die nächste sinnvolle Ausbaustufe, wenn die Primitiv-Figuren nicht reichen.

## Fehlersuche

| Meldung | Ursache und Lösung |
| --- | --- |
| `Kein Chrome/Edge/Chromium gefunden` | Browser installieren oder `BROWSER_PATH` auf die Programmdatei setzen. |
| `Kein WebGL2 im Browser verfügbar` | Grafiktreiber aktualisieren. Mit `--software` erzwingt man Software-Rendering. |
| `scene.json ist ungültig` | Die Fehlerliste darüber lesen. Sie nennt Feld und erlaubte Werte. |
| FFmpeg nicht ausführbar | `npm install` erneut ausführen, oder `FFMPEG_PATH` und `FFPROBE_PATH` setzen. |
| `edge-tts fehlt` | `uv run --with edge-tts python scripts/tts.py ...` oder `pip install edge-tts`. |
