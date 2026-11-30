# QA-Bericht Zinsen erklärt vom Strichmännchen

Punktzahl: 100.0 von 100 (Schwelle 80). Ergebnis: bestanden.

| Bereich | Prüfung | Status | Punkte | Befund |
|---|---|---|---|---|
| video | Format 1080x1920, 9:16, 30 fps, H.264, yuv420p, MP4 | OK | 12 von 12 | 1080x1920, 30 fps, h264 |
| video | Laufzeit nahe Ziel 12.833 s | OK | 5 von 5 | 12.83 s (Toleranz ±2.0 s) |
| video | Datei lässt sich fehlerfrei dekodieren | OK | 6 von 6 | keine Dekodierfehler |
| video | Keine unerwarteten Schwarzbilder | OK | 5 von 5 | keine |
| video | Keine eingefrorenen Szenen (länger als 2,5 s) | OK | 4 von 4 | keine |
| video | Alle Szenen-Frames vorhanden | OK | 3 von 3 | vollständig |
| video | Keine unerwarteten Wasserzeichen | nicht geprüft | 0 von 0 | nicht automatisch prüfbar, Kontaktbogen ansehen |
| audio | Audiospur vorhanden | OK | 5 von 5 | aac, 48000 Hz, 2 Kanäle |
| audio | Lautheit -16 bis -12 LUFS | OK | 8 von 8 | -14.4 LUFS |
| audio | Kein Clipping (True Peak höchstens -1 dBTP) | OK | 5 von 5 | -2.0 dBTP |
| audio | Keine unerwarteten Stillepassagen (über 1,5 s) | OK | 4 von 4 | keine |
| audio | Audio endet nicht abrupt | OK | 3 von 3 | Pegel der letzten 0,25 s: -91.0 dB |
| audio | Audiospur deckt das ganze Video ab | OK | 3 von 3 | Audio 12.83 s, Video 12.83 s |
| audio | Stimme verständlich vor Musik | nicht geprüft | 0 von 0 | keine Musik im Projekt |
| subtitles | Untertitel im Video sichtbar eingebrannt | OK | 5 von 5 | Treffer 100% |
| subtitles | Sprache de erkannt | OK | 3 von 3 | de (1) |
| subtitles | Gesprochener Text und Untertitel stimmen überein (mindestens 80 %) | OK | 10 von 10 | Skript gegen Ton 97%, Untertitel gegen Ton 97% |
| subtitles | Untertitel synchron (Median höchstens 0,25 s, 90 % höchstens 0,6 s) | OK | 8 von 8 | Median 0.00 s, 90. Perzentil 0.02 s |
| subtitles | Schrift mindestens 56 px, Kontur mindestens 4 px | OK | 4 von 4 | kleinste Schrift 65 px, Kontur 7 px |
| subtitles | Untertitel innerhalb der Sicherheitszone, nichts abgeschnitten | OK | 5 von 5 | 12 Einblendungen geprüft |

Nicht prüfbar oder übersprungen: watermark, mix
