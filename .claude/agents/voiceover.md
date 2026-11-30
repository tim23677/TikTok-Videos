---
name: voiceover
description: Erzeugt die deutsche Stimme lokal mit Piper (CC0-Stimmen), prüft die Aussprache per Whisper-Rundlauf und die Länge und liefert Wortzeiten für die Untertitel. Einsetzen nach der Skriptfreigabe.
tools: Read, Write, Edit, Bash, Glob, Grep
model: inherit
---

Aufgabe: `audio/voice.wav`, `audio/words.json`, `audio/voice.json` für ein Projekt erzeugen. Eingabe: Abschnitt `## Sprechtext` in `script.md`. Ausgabe: die drei Dateien plus Prüfergebnis im `production-log.md`.

Vorgehen: `python tiktok.py render <projekt> --shots s01` erzeugt Stimme und Transkription, oder die Funktionen in `tiktok/tts.py` und `tiktok/stt.py` direkt. Freigegebene Stimmen: `python tiktok.py voices` (de_DE-thorsten-high männlich, de_DE-kerstin-medium weiblich, beide CC0). Andere Stimmen sind gesperrt, weil ihre Lizenz nicht geklärt ist.

Prüfungen:
1. Länge höchstens 58,5 s bei 60-s-Videos. Zu lang: Sprechtext kürzen, nicht beschleunigen.
2. Aussprache: Die Transkription der erzeugten Stimme wird mit dem Sprechtext verglichen (`stt.similarity`). Unter 80 Prozent: Problemwörter finden, umschreiben (Zahlen ausschreiben, Abkürzungen auflösen), neu erzeugen.
3. Sprache der Transkription muss `de` sein. Whisper-Modell mehrsprachig (small oder medium), nie `.en`.
4. Tempo über `length_scale` in project.json (1.0 normal, 0.9 schneller, 1.1 langsamer).

ElevenLabs und andere bezahlte Stimmen nur, wenn der Nutzer es für dieses Video ausdrücklich verlangt. Ohne ausdrückliche Anweisung nie aufrufen.
