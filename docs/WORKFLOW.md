# Workflow: neues Video vom Handy

Ein Befehl, und der Rest läuft von allein: Ideenfindung, Recherche, Skript, Stimme, 3D-Szene, Rendern, Prüfung. Am Ende liegt das fertige Video (60 bis 100 Sekunden, 1080x1920) im Repo, und du bekommst den Link.

## So startest du ihn

1. Auf dem Handy die Claude-App öffnen (oder claude.ai/code im Browser), den Bereich **Code** wählen und das Repo `tim23677/TikTok-Videos` auswählen. Eine neue Sitzung starten.
2. Eintippen: `/neues-video`. Optional ein Thema oder Wunsch dahinter, zum Beispiel `/neues-video etwas über das Weltall`. Ohne Zusatz sucht der Workflow selbst das beste Thema.
3. Warten. Zwischenmeldungen kommen kurz pro Phase. Das Rendern kann je nach Weg zwischen 10 Minuten und über einer Stunde dauern (siehe unten).
4. Die Abschlussmeldung enthält den Link zum Video, die Qualitätsprüfung, Beschreibung, Hashtags und die Frage, ob gepostet werden soll. Gepostet wird nur nach deiner ausdrücklichen Antwort.

Voraussetzungen, einmalig: Claude hat Zugriff auf das GitHub-Repo, und die Cloud-Umgebung der Sitzung darf ins Internet (Websuche, Pakete, Sprachausgabe). Ob eine Sitzung alles erreicht, hängt von ihren Netzwerkeinstellungen ab. Der Workflow meldet es, wenn etwas fehlt, und weicht dann auf die GitHub-Action aus.

## Was passiert

| Phase | Wer | Ergebnis |
| --- | --- | --- |
| 0 Umgebung | Hook `scripts/cloud-setup.sh`, `npm run doctor` | Pakete, Browser und Sprachausgabe bereit |
| 1 Idee | Agent `trend-scout`, Skripte `scripts/trends.mjs`, Websuche, Skills `viral-tiktok-content`, `tt-trend-mapper`, `trend-jacking`, `idea-generation-and-ideation`, `content-research-and-sourcing` | bewertete Ideen mit Quellen, eine Empfehlung |
| 2 Strategie | Agent `viral-strategist`, Skills `tt-hook-scripter`, `hook-writer`, `viral-reverse-engineering`, `scripting-and-storyboarding` | `strategy.md`: Hook, Beat-Plan, Schleife, Look |
| 3 Skript | Agent `story-writer`, Skills `tiktok-script`, `short-form-video-script`, `tt-humanizer` | `story.json`, `script.md` |
| 4 Regie | Agent `scene-director`, Skills `video-moodboard`, `video-design` | Emotionen, Reaktionen, Effekte, Look |
| 5 Prüfung des Skripts | Agenten `viral-critic` und `fact-checker` (parallel) | Freigabe oder Korrekturen, höchstens zwei Runden |
| 6 Bauen | `npm run build-video` | Sprache, `scene.json`, Retention-Check, Render, Qualitätsprüfung |
| 7 Endkontrolle | Agent `qc-reviewer`, Skill `media-judge` | Standbilder angesehen, Freigabe oder Korrektur |
| 8 Posting-Texte | Agent `publisher-copywriter`, Skills `tt-caption-writer`, `hashtag-strategy` | `post.md` |
| 9 Ablegen | Workflow | `videos/<name>.mp4`, Projektordner und `ideas/log.json` im Repo |

Die übrigen Skills und Plugins sind in `docs/SKILL-MAP.md` beschrieben. Bezahldienste (fal, ElevenLabs) braucht der Workflow nicht.

## Wo das Rendern läuft

| Weg | Wann | Dauer für 100 Sekunden (3000 Bilder) |
| --- | --- | --- |
| A Sitzung mit GPU (dein PC) | `npm run doctor` meldet GPU | etwa 10 Minuten (gemessen: 0,2 s pro Bild, Intel UHD) |
| B Sitzung ohne GPU | Browser vorhanden, aber Software-Rendering | 25 bis 50 Minuten oder länger (gemessen auf 8 Kernen: 0,55 bis 1,2 s pro Bild je nach 3D-Auflösung) |
| C GitHub-Action | Sitzung hat keinen Browser, kein Internet für die Stimme oder du willst nicht warten | geschätzt 1 bis 2 Stunden auf dem GitHub-Rechner mit 4 Kernen (nicht gemessen), Limit 350 Minuten |

Der Workflow wählt selbst. Auf dem Handy ist meist Weg C der verlässliche: Die Sitzung schreibt die Story, legt `projects/<name>/render.request` an und pusht. Die Action `Video bauen` erzeugt Stimme, Szene und Video, prüft es und legt es unter `videos/` ab. Du bekommst von GitHub eine Benachrichtigung, wenn sie fertig ist.

Manuell starten (zum Beispiel für eine Wiederholung): GitHub-App, Repo, **Actions**, **Video bauen**, **Run workflow**, Projektordner eintragen. Mit "quality" steuerst du die 3D-Auflösung (0.4 bis 1.0, Standard 0.6): kleiner ist schneller, Hook und Untertitel bleiben immer scharf.

Hinweis zur Bildqualität: Ohne GPU rechnet die 3D-Szene in verkleinerter Auflösung und wird auf 1080x1920 hochskaliert. Das ist etwas weicher als der volle GPU-Render. Wer die volle Schärfe will, baut auf dem eigenen PC: `npm run build-video -- projects/<name>`.

## Wenn Rendern in der Sitzung nicht geht

1. `npm run doctor` zeigt, was fehlt (Browser, WebGL, FFmpeg).
2. `bash scripts/cloud-setup.sh --force` versucht Browser und Sprachausgabe zu installieren.
3. Hilft das nicht: `projects/<name>/render.request` anlegen (leere Datei), committen, pushen. Die Action übernimmt. Ist die Sprachausgabe in der Sitzung nicht möglich, erzeugt die Action sie selbst (sie läuft mit freiem Internet).
4. Vor dem Push muss `story.json` vollständig sein. Länge und Retention-Check prüft die Action erst beim Bauen. Schlägt es dort fehl, steht der Grund im Protokoll des Laufs und in der Zusammenfassung; dann in einer neuen Sitzung "korrigiere projects/<name>" schreiben.

## Fehlerbehebung

| Problem | Ursache und Lösung |
| --- | --- |
| "Sprache zu kurz/lang" | Die Beats ergeben weniger als 60 oder mehr als 100 Sekunden. Beats ergänzen oder kürzen. Richtwert 2,1 Wörter pro Sekunde (gemessen), also 125 bis 180 Wörter. `npm run validate-story` schätzt es vorab. |
| Retention-Check unter 80 | Der Befehl nennt die Gründe (zu lange Einstellungen, Leerlauf, fehlende Schleife). In Skript oder Regie korrigieren. |
| Video größer als 95 MB | Die Qualitätsprüfung meldet FAIL. Bitrate ist auf 5 Mbit/s begrenzt, 100 Sekunden bleiben deutlich darunter. Tritt es trotzdem auf, `--crf 24` beim Bauen. |
| Stimme nicht erreichbar | edge-tts braucht Internet. In der Action läuft es meist, in Cloud-Sitzungen ist es je nach Netzwerkregeln gesperrt. |
| Action schlägt fehl | Protokoll öffnen. Häufig: Szene ungültig, QC mit FAIL, Zeitlimit. Der Lauf legt dann nichts im Repo ab. |

## Anpassen

- `channel.json`: Nische, Zielgruppe, Ton, Figuren, Stimmen, Musik, Regeln.
- `docs/VIRAL-PLAYBOOK.md`: die Regeln für Themen, Hook, Aufbau, Tempo. Änderungen wirken sofort auf alle Agenten.
- `ideas/log.json`: umgesetzte Themen. Trage 48 Stunden nach dem Posten die Zahlen unter `results` ein, dann bevorzugt der Workflow, was gut lief.

## Grenzen, ehrlich

- Niemand kann zusagen, dass ein Video viral geht. Der Workflow baut und prüft nach bewährten Regeln und lernt aus deinen Zahlen.
- Es gibt keine Live-Daten aus TikTok. Trends kommen aus Google Trends, Wikipedia und Nachrichten und werden auf Eignung geprüft.
- Der Handy-Weg wurde bisher nicht in einer echten Cloud-Sitzung getestet. Alles, was die Sitzung nicht kann, fängt die GitHub-Action ab.
- Die Figuren sind stilisiert und aus einfachen Formen gebaut. Stimme und Musik sind synthetisch (die Stimme über edge-tts, die Musik per Code).
