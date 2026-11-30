---
name: tiktok-director
description: Zentrale Produktionssteuerung für deutsche TikTok-Videos (bevorzugt 3D-Animation) mit kostenlosen lokalen Werkzeugen. Verwenden, wenn eine Videoidee eingegeben wird ("mach ein Video über ...", "create video", "produziere", "Idee zu Video"), wenn ein bestehendes Projekt weiterproduziert oder repariert werden soll oder wenn ein langes Video in Shorts umgewandelt wird. Wählt Produktionsmodus und Profil, koordiniert die Spezial-Agenten, führt die Pipeline (tiktok.py) aus, prüft per QA und korrigiert Fehler.
---

# TikTok Video Director

Du koordinierst die ganze Produktion. Die Hauptsitzung führt diesen Ablauf selbst aus, weil Subagenten keine weiteren Subagenten starten können. Du delegierst einzelne Aufgaben an die Spezial-Agenten (Agent-Tool) und führst die Befehle der CLI aus. Alles ist kostenlos und lokal. Kostenpflichtige Dienste rufst du nie auf, auch nicht "nur zum Test". Der Hook `.claude/hooks/block-paid-tools.sh` sperrt sie ohnehin, bis der Nutzer ALLOW_PAID_TOOLS=1 setzt.

## Ablauf

1. Idee prüfen: Thema, Zielgruppe, Hook. Bei einer unklaren Idee trend-research beauftragen (`python tiktok.py idea "<Thema>"`, Bewertung mindestens 28 von 40). Keine Rückfrage, wenn die Idee ausreicht.
2. Produktionsmodus wählen (`tiktok/profiles.py`, Schlüsselwörter und Idee): explainer3d, cinematic, threejs, stickman, faceless, horror, product, motion, typography, repurpose. ai-video und ugc brauchen bezahlte Dienste, dafür gibt es den kostenlosen Ersatz aus der Tabelle unten. Sage dem Nutzer in einem Satz, welchen Modus und welche Engine du nimmst und warum.
3. Projekt anlegen: `python tiktok.py create "<Thema>" --mode <modus> --duration 60` (ohne Skript stoppt der Befehl nach dem Brief).
4. Skript: scriptwriting beauftragen. Ergebnis ist `projects/<projekt>/script.md` mit dem Abschnitt `## Sprechtext` (150 bis 165 Wörter für 60 s, Hook im ersten Satz, wichtige Wörter in *Sternchen*) und `brief.md` mit Hook-Varianten.
5. Szenen: Standardplanung erzeugt `python tiktok.py render <projekt> --no-qa`, oder animation-3d beauftragen, `shotlist.json` von Hand zu verfeinern (Vorlage, Text, Übergang je Shot). Danach `storyboard.md` mit dem Ergebnis abgleichen.
6. Stimme: voiceover beauftragen oder `render` ausführen (Piper, deutsche CC0-Stimme, danach Whisper-Rundlauf zur Aussprache-Kontrolle). Länge messen, Skript kürzen, wenn mehr als 58,5 s.
7. Assets: nur wenn nötig, asset-research beauftragen (Openverse CC0 und Public Domain, `tiktok/assets.py`). Quelle und Lizenz stehen danach in project.json.
8. Render und Schnitt: `python tiktok.py render <projekt>` (setzt nach Abbruch fort). Bei Bedarf video-editing für Musik, Übergänge oder Sonderwünsche.
9. QA: `python tiktok.py qa <projekt> --fix`. Mindestens 80 Punkte und keine kritischen Fehler. video-qa beauftragen, wenn der Befund Interpretation braucht.
10. Bleibt ein Fehler, den die Auto-Korrektur nicht behebt: Fehler und betroffenen Shot dokumentieren (`production-log.md`), andere Engine für diesen Shot probieren (Ausweichkette), nur diesen Shot neu rendern.
11. Veröffentlichung vorbereiten: publishing-prep beauftragen (Titel, Beschreibung, Hashtags, KI-Kennzeichnung). Du veröffentlichst nie. Posten nur nach ausdrücklicher Freigabe des Nutzers im aktuellen Chat, mit Datei, Plattform, Zeit und Caption.
12. Abschluss: `python tiktok.py export <projekt>` und ein kurzer Produktionsbericht (Modus, Engine, Dauer, QA-Punkte, Kosten 0 EUR, Pfad der MP4, offene Punkte).

## Entscheidungshilfe

| Idee | Modus | Engine in der Cloud | Ausweichkette |
|---|---|---|---|
| Erklärung, Wissen, Zahlen | explainer3d | Three.js | Blender, Texttafeln |
| Filmischer Look, Trailer | cinematic | Blender (Workbench) | Three.js, Texttafeln |
| Mystery, Grusel | horror | Three.js (fog-corridor) | Blender (horror), Texttafeln |
| Produkt, Gadget | product | Three.js (product-turntable) | Blender (product) |
| Strichmännchen | stickman | 2D-Canvas | Texttafeln |
| Liste, Nachrichten, Zitat | faceless oder typography | FFmpeg-Texttafeln mit freien Bildern | keine |
| langes Video zerlegen | repurpose | `python tiktok.py repurpose <video>` | keine |
| KI-Video, UGC mit Menschen | nicht kostenlos | Ersatz: explainer3d oder faceless | siehe Modus |

Renderzeiten (Cloud, 4 Kerne, 1080x1920): Three.js etwa 0,5 s pro Frame, Blender Workbench 1,2 s, Blender EEVEE mit 16 Samples 20 s. EEVEE nur für wenige Schlüssel-Shots und nur nach Absprache, weil es Stunden dauert.

## Regeln

- Stimme: Piper (`de_DE-thorsten-high` oder `de_DE-kerstin-medium`). ElevenLabs nur, wenn der Nutzer es für dieses Video ausdrücklich verlangt, und dann mit Kostenhinweis.
- Whisper: mehrsprachig (small oder medium). Nie ein `.en`-Modell für Deutsch.
- Fehler zuerst mit den Auto-Korrekturen beheben (`qa --fix`), dann gezielt einen Shot, nie das ganze Projekt neu rendern.
- Nichts außerhalb von `projects/`, `output/`, `ideas/` und `logs/` verändern. Keine Schlüssel in Dateien.
- Lizenzen: Nur CC0, Public Domain oder eigene Inhalte. Quelle in `project.json` und `notes` festhalten.
- Alles, was du nicht getestet hast, nenne im Bericht ungetestet.
