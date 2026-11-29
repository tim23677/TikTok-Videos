# Notizen: Sonnensystem im echten Maßstab

Ergebnis: /home/user/TikTok-Videos/output/2026-11-29-sonnensystem-massstab.mp4 (nicht versioniert), 1080x1920, 30 fps, H.264/AAC, 60,0 s, -14,3 LUFS.

Abweichung von CLAUDE.md: Länge 60 s statt 20 bis 45 s, auf ausdrücklichen Wunsch für diesen Lauf.

## Recherche
- Revid search_viral_videos (TikTok, Animation): 3D-Erklärvideos mit Größen- und Maßstabsvergleichen erreichen 0,9 bis 2,1 Mio. Aufrufe bei 60 bis 71 s (zackdfilm082, wow.vldeos, streamtheory zum Maßstab des Sonnensystems).
- Vidiq-Outlier- und Sound-Suche nicht möglich, nur 4 Credits übrig.
- Voyager 1: NASA meldet einen Lichttag Abstand am 18.11.2026 (25.902.068 km von der Erde).

## Werkzeuge im Lauf
- Faktenprüfung durch unabhängigen Agenten: PASS WITH FIXES, eingearbeitet (factsheet.md, Kritiker-Log).
- Stimme: edge-tts, de-DE-ChristophNeural (kostenlos, Proxy-CA per Monkeypatch in build/tts.py).
- 3D: Three.js 0.170 (build/main.js), kamerarelatives Rendering in echten Einheiten, Headless-Chromium über Playwright (build/capture.cjs), 1800 Frames als JPEG, ffmpeg-Encode.
- Ton: Klangteppich, Fahrtgeräusche und Akzente per numpy (build/audio.py), Sidechain unter der Stimme, loudnorm.
- Blender, fal, ElevenLabs: nicht verwendet (Blender nicht installiert, fal-official und elevenlabs nicht autorisiert, keine Kosten entstanden).

## Prüfung (media-judge, unabhängiger Agent plus eigene Nachmessung)
- Behoben: Flacker-Übergang bei 5,8 s, Voyager-Zähler sprang auf 0,1 cm, Kameraflüge mit Sprung bei Abflug und Ankunft (Jupiter 23,8 s, Proxima), Titel von Frame 0 an sichtbar und im Loop-Ende identisch, Stimme für Voyager phonetisch (Woijädscher), Text größer und aus den Randzonen.
- Bewusst belassen: OCR-Rechtschreibtreffer (deutsche Wörter gegen englisches Wörterbuch), Kontrasttreffer beim Ein- und Ausblenden der Labels, Safe-Zone-Treffer (Tool sperrt untere 34 %, Untertitel enden bei y 1416 von 1920).
- Nicht gemessen: Banding (libvmaf fehlt, Hintergrund ist reines Schwarz), echte Aussprache (nur per Whisper gegengehört, nicht abgehört), echter TikTok-Encoder.
- Lautheit -14,3 LUFS, True Peak -1,5 dBFS.

## Neu erzeugen
cd build && npm i && python3 tts.py && python3 audio.py && node capture.cjs frames 0 1800 3 frames
ffmpeg -framerate 30 -i frames/f%05d.jpg -i mix.wav -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart -t 60 ../../../output/2026-11-29-sonnensystem-massstab.mp4

## Offen
- Caption, Plattform und Zeitpunkt: warten auf Freigabe (script.md enthält einen Entwurf). Es wurde nichts gepostet.
