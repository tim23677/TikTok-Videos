# Der Roboter und das Geheimnis

Referenzprojekt für die 3D-Pipeline. Zeigt alle Bausteine: Hook-Titel, sechs Shots mit fünf verschiedenen Kamera-Presets, Blenden, zwei Figuren, Voiceover mit wortgenauen Untertiteln, Musik, Partikel.

Länge 24 s, 1080x1920, 30 fps. Umgebung neonCity, Licht neon, Bloom 0.4.

## Hook (0 bis 2 s)

Titel-Karte: "Dieser Roboter hat ein Geheimnis". Dazu die Kamera, die auf den winkenden Roboter zufährt.

## Beats

| Zeit | Sprecher (Roboter) | Shot | Figuren |
| --- | --- | --- | --- |
| 0.3 s | Ich sehe harmlos aus. | pushIn auf den Roboter | Roboter winkt |
| 3.2 s | Aber jede Nacht passiert hier etwas Seltsames. | orbit 55 Grad, Blende | Roboter erzählt |
| 7.3 s | Dann kam ein Fremder und wollte es wissen. | dolly neben dem Helden, Handkamera | Held läuft ins Bild |
| 11.2 s | Er hat mich sofort erkannt! | pushIn Zweier-Einstellung, Handkamera | Held erschrickt |
| 15.2 s | Ich bin der Letzte meiner Art. | orbit rückwärts, Weißblitz | Roboter denkt, Held zeigt |
| 19.3 s | Gemeinsam sind wir nicht mehr allein! | pullOut, Konfetti, Ausblendung | beide feiern |

Die komplette Sprache liegt bei einer Figur (dem Roboter), die Lippen bewegen sich nach der Lautstärke der Aufnahme.

## Neu erzeugen

    uv run --with edge-tts python scripts/tts.py projects/2026-11-30-beispiel-neon-roboter/beats.json --out projects/2026-11-30-beispiel-neon-roboter/audio/vo.mp3 --captions projects/2026-11-30-beispiel-neon-roboter/audio/captions.json --duration 24 --speaker robo
    npm run make -- projects/2026-11-30-beispiel-neon-roboter
