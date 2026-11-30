# Viral-Playbook

Die Regeln, nach denen der Workflow Ideen auswählt, Skripte schreibt und Videos prüft. Alle Agenten lesen diese Datei.

## Ehrlich vorweg

Kein Rezept garantiert, dass ein Video viral geht. Die Verbreitung hängt stark vom Algorithmus, vom Zeitpunkt, vom Konto und vom Zufall ab. Das Playbook erhöht die Chancen, indem es die Dinge verbessert, die sich beeinflussen lassen: wie viele Zuschauer die ersten Sekunden überstehen, wie lange sie bleiben, ob sie das Video noch einmal ansehen, teilen oder kommentieren. Die Regeln sind verbreitete Praxis, keine bewiesenen Gesetze. Ergebnisse nach dem Posten (siehe unten) zeigen, was bei diesem Kanal wirklich funktioniert, und überstimmen dieses Dokument.

Videos über 60 Sekunden sind die Länge, die TikTok für sein Creator-Vergütungsprogramm verlangt. Die Bedingungen ändern sich, bitte in der App prüfen. Lange Videos müssen deshalb stärker fesseln, weil mehr Zeit zum Abspringen bleibt.

## 1. Themenwahl

Jede Idee bekommt 0 bis 5 Punkte in acht Kriterien. Mindestens 26 von 40 Punkten, und kein Kriterium unter 2.

| Kriterium | Frage |
| --- | --- |
| Neugier-Lücke | Weckt der Titel eine Frage, deren Antwort man unbedingt wissen will? |
| Überraschung | Widerspricht das Thema einer verbreiteten Annahme? |
| Breite | Versteht und mag es auch jemand, der sich nicht dafür interessiert? |
| Emotion | Löst es Staunen, Schmunzeln, Empörung oder Gänsehaut aus? |
| Teilbarkeit | Würde jemand es einem Freund schicken ("Das musst du sehen")? |
| 3D-Tauglichkeit | Lässt es sich mit Figuren, Kamerafahrten und einfachen Kulissen zeigen? |
| Aktualität | Gibt es einen Anlass (Jahrestag, Nachricht, Jahreszeit, Trend)? |
| Belegbarkeit | Gibt es mindestens zwei verlässliche Quellen? |

Ausschlüsse: Behauptungen ohne Quelle, lebende Privatpersonen, Gesundheits- und Finanzversprechen, Tragödien als Unterhaltung, Themen, die schon in `ideas/log.json` stehen.

## 2. Hook (Sekunde 0 bis 2)

- Höchstens 9 Wörter. Kein "Hallo", keine Vorstellung, kein Kanalname.
- Gesprochener Satz, Titel im Bild und Bewegung beginnen gleichzeitig.
- Der erste Satz ist ein Widerspruch, eine Frage mit Einsatz oder eine Zahl mit Überraschung.

| Formel | Beispiel |
| --- | --- |
| Widerspruch | "Das Feuer war nicht das Problem." |
| Zahl mit Überraschung | "Diese Stadt gab 1676 allen ihr Geld zurück." |
| Frage mit Einsatz | "Was passiert, wenn niemand mehr zahlt?" |
| Verbotenes Wissen | "Das erzählt dir in der Schule keiner." |
| Mitten in der Szene | "Die Flammen waren schon am Hafen." |
| Gegenüberstellung | "Ein Brand. Zwei Lösungen. Eine hat überlebt." |

Der Workflow schreibt fünf Varianten und wählt die mit dem stärksten Widerspruch.

## 3. Aufbau für 60 bis 100 Sekunden

| Zeit | Aufgabe |
| --- | --- |
| 0 bis 2 s | Hook. |
| 2 bis 10 s | Ausgangslage und Versprechen: Was wird sich klären? Eine Frage offen lassen (offene Schleife 1). |
| 10 bis 40 s | Drei Wendepunkte, jeder höchstens 12 Sekunden. Jeder endet mit einer neuen Frage oder einer Überraschung. |
| Mitte | Musterbruch: Reaktion der zweiten Figur, Kapitelwechsel mit Blende oder ein Effekt. |
| 40 bis 85 s | Auflösung in Stufen. Die wichtigste Antwort kommt spät, nicht früh. |
| Letzte 8 bis 10 s | Pointe oder Wendung, dann ein Satz, der den Hook wieder aufgreift (Schleife, `meta.loop`), und eine Frage zum Kommentieren. |

Nie "folge mir für mehr" als Ende. Besser eine echte Frage, bei der Menschen eine Meinung haben.

## 4. Tempo (wird vom Retention-Check geprüft)

- Alle 3 bis 4 Sekunden ändert sich etwas: Schnitt, Kameraart, Emotion der Figur, Effekt.
- Eine Einstellung dauert höchstens 7 Sekunden, im Schnitt höchstens 4,5. Mindestens 11 Einstellungen pro Minute.
- Dasselbe Kamera-Preset höchstens zweimal hintereinander.
- Untertitel decken mindestens 80 % der Zeit ab, keine Lücke über 2,5 Sekunden ohne Sprache oder Text.
- Wortgenaue Hervorhebung im Untertitel ist Standard.

## 5. Sprache

- Kurze Sätze, höchstens 12 Wörter. Ein Gedanke pro Beat, höchstens zwei Sätze pro Beat.
- Sprechtempo etwa 2,1 Wörter pro Sekunde, gemessen mit den Standardstimmen (deutsche Wörter sind lang). Inklusive Pausen entsprechen 60 Sekunden rund 125 Wörtern und 100 Sekunden höchstens rund 190. Ziel: 125 bis 180 Wörter.
- Du-Ansprache, konkrete Zahlen und Namen, aktive Verben. Keine Füllwörter, keine Floskeln ("Heute möchte ich euch zeigen").
- Aussprechbar schreiben: Abkürzungen ausschreiben, Fremdwörter vermeiden, wenn die Stimme sie falsch betont.
- Fakten klar von Vermutungen trennen ("Vermutlich", "Historiker streiten darüber").

## 6. Bild und Ton

- Emotion jedes Beats bestimmt die Animation: `shock` für Überraschung, `think` für Rätsel, `celebrate` für die Auflösung, `point` zum Zeigen, `walk` für Bewegung, `talk` sonst.
- Zwei Figuren: Gastgeber erklärt, die Mitspielerin stellt die Fragen der Zuschauer und reagiert (`reaction`).
- Höhepunkte (`cue`: `confetti`, `sparkles`, `flash`) höchstens zwei bis drei pro Video, sonst nutzen sie sich ab.
- Umgebung und Musik zum Thema: Rätsel und Geschichte `mystery-drift` mit `noir` oder `rim`, Technik und Weltraum `neon-pulse` mit `space` oder `neonCity`, leichte Themen `upbeat-spark` mit `studio` oder `room`.
- Soundeffekte betonen Schnitte und Höhepunkte. Die Musik liegt leise unter der Stimme und wird beim Sprechen abgesenkt.
- Hook-Titel und Untertitel bleiben in der Safe-Zone (oben 150 px, unten 480 px, rechts 120 px).

## 7. Beschreibung und Hashtags

- Beschreibung höchstens 150 Zeichen. Das wichtigste Suchwort steht im ersten Satz (TikTok wird auch als Suchmaschine genutzt).
- Drei bis fünf Hashtags: ein breiter, zwei zur Nische, einer zur Serie. Keine Hashtag-Wand.
- Erster Kommentar (selbst geschrieben): eine Frage, die zur Pointe passt.
- Titelbild: ein Bild mit klarem Gesichtsausdruck und lesbarem Text.
- Zeitpunkt: abends zwischen 18 und 21 Uhr ist eine Annahme für deutschsprachige Nutzer. Eigene Statistiken ersetzen sie.

## 8. Recht und Kennzeichnung

- Nur belegbare Fakten, Quellen in `story.json` unter `idea.sources`.
- Stimme und Bilder sind KI-erzeugt. TikTok verlangt für KI-generierte Inhalte, die realistisch wirken, eine Kennzeichnung. Die Figuren sind stilisiert, die Stimme ist synthetisch. Im Zweifel beim Hochladen das KI-Label setzen.
- Keine fremde Musik, keine fremden Bilder. Alle Bestandteile entstehen im Repo.
- Posten geschieht nie automatisch, sondern nur nach ausdrücklicher Freigabe.

## 9. Lernschleife

48 Stunden nach dem Posten die Zahlen in `ideas/log.json` zum jeweiligen Eintrag ergänzen (`results`): Aufrufe, Haltequote nach 3 Sekunden, durchschnittliche Wiedergabedauer in Prozent, Shares, Kommentare. Der Workflow liest diese Werte bei der nächsten Ideensuche und bevorzugt, was gut lief. Bis dahin sind die Bewertungen oben Annahmen.
