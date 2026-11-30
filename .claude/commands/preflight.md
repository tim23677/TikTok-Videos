---
description: Fertiges Video technisch und inhaltlich vor dem Posten prüfen
argument-hint: <pfad/zum/video.mp4>
---

Prüfe das Video $ARGUMENTS.

1. Führe `bash scripts/check-video.sh $ARGUMENTS` aus und nenne jede Abweichung.
2. Extrahiere Standbilder bei 0 s, 1 s, 2 s, Mitte und Ende mit ffmpeg und sieh sie dir an: Hook sichtbar, Untertitel im sicheren Bereich, nichts abgeschnitten, Gesichter lesbar.
3. Führe den Skill media-judge aus.
4. Vergleiche mit der Qualitätsliste im Skill viral-3d-video und nenne die Punkte, die nicht erfüllt sind.
5. Poste nichts. Zeige am Ende Datei, Caption, Plattform und Vorschlag für die Zeit und warte auf ausdrückliche Freigabe.
