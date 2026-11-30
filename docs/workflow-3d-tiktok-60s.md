# Workflow: 60-Sekunden-3D-Animationsvideo für TikTok, von der Idee bis zum fertigen Video

Dieser Ablauf ist die Arbeitsanweisung für Claude und für dich. Er hat Vorrang vor der Kurzfassung in der CLAUDE.md. Jeder Schritt nennt Eingabe, Werkzeug, Ergebnis und das Tor, das bestanden sein muss, bevor es weitergeht. Was ich in dieser Umgebung getestet habe und was nicht, steht in Abschnitt 14.

Ein Hinweis vorweg: Kein Ablauf garantiert, dass ein Video viral geht. Der Ablauf sorgt dafür, dass das Video technisch sauber ist, einen starken Anfang hat, zur Plattform passt und dass jede Entscheidung nachvollziehbar ist.

## 0. Überblick

Ergebnis: eine MP4-Datei (H.264, AAC, 1080x1920, 30 fps, 60 Sekunden, Lautheit etwa -14 LUFS) in `output/`, dazu Caption und Hashtags, alles abgenommen und freigegeben.

| Phase | Ergebnis | Verantwortlich | Tor |
|---|---|---|---|
| 1 Idee | `idea.md` mit 3 Kandidaten | hitpop-scout, viral-video-expert | Du wählst eine Idee |
| 2 Konzept | Stil, Figuren, Welt, 60-s-Dramaturgie | hitpop-creative, hitpop-planner | Du gibst das Konzept frei |
| 3 Skript | `script.md` mit Szenenplan | hitpop-writer | hitpop-critic mindestens 20 von 30 |
| 4 Stimme | `audio/voice.mp3` | ElevenLabs-Connector | Länge höchstens 58,5 s, Hörprobe ok |
| 5 Shotliste und Animatic | `shotlist.md`, Animatic-Video | hitpop-planner, Blender | Timing stimmt mit der Stimme |
| 6 3D-Produktion | PNG-Frames in `renders/` | Blender | Alle Frames da, Stichprobe geprüft |
| 7 Zusammenbau | `output/<projekt>.mp4` | assemble.sh | Weiter zu 8 |
| 8 Abnahme | `qc.md` ausgefüllt | qc-video.sh, hitpop-critic, hitpop-reviewer | Harte Prüfungen bestanden, Reviewer empfiehlt |
| 9 Veröffentlichung | Beitrag online | hitpop-promoter, upload-post | Deine ausdrückliche Freigabe im Chat |
| 10 Auswertung | Kennzahlen in `notes.md` | Hauptsitzung | keines |

Die Hauptsitzung koordiniert. Subagenten können keine weiteren Subagenten starten. Die Hauptsitzung ruft also jeden Agenten selbst auf, gibt ihm genau die Dateien mit, die er braucht, und speichert sein Ergebnis im Projektordner. Die Spielregeln dafür stehen in `tools/hitpop/MAIN-soul.md`.

Grundregeln über alle Phasen: Stimme nur von ElevenLabs. Nichts wird gepostet ohne deine ausdrückliche Freigabe im aktuellen Chat. Kostenpflichtige Generierung wird vorher mit Menge und ungefährem Preis genannt, bei größeren Mengen wartet Claude auf deine Bestätigung. Keine Schlüssel im Repo. Zwischenstände liegen im Projektordner.

Zeitrahmen für einen ersten Durchlauf (Cloud, ohne Zeit zum Warten auf dich): Idee 30 Minuten, Konzept 20, Skript 30, Stimme 15, Shotliste und Animatic 45, 3D-Aufbau 2 bis 6 Stunden, Render 40 Minuten bis 3 Stunden, Zusammenbau 10, Abnahme 20.

## 1. Einmalige Vorbereitung und Vorprüfung vor jedem Video

In einer Cloud-Sitzung startet der Hook `.claude/hooks/session-start.sh` automatisch: er installiert yt-dlp, initialisiert das Submodul und die npm-Pakete von automated-video-generator, lädt Blender 5.3 samt Addon in den Benutzerordner (ohne Administratorrechte) und startet Blender mit dem MCP-Server auf Port 9876. Beim ersten Mal dauert das einige Minuten, danach Sekunden.

Vor jedem Video:

```
bash scripts/video/preflight.sh
```

Das Skript prüft ffmpeg samt der nötigen Filter, Encoder, Schrift, yt-dlp, Node, Blender (Port und Version), Chromium und freien Speicher. Es muss mit "Vorprüfung bestanden" enden. Fehlt etwas, steht der Befehl zur Behebung in der Meldung. Zusätzlich manuell: Der ElevenLabs-Connector muss mit `creative_list_voices` (languages `["de"]`) Stimmen liefern. Ist er getrennt, den Connector in den claude.ai-Einstellungen wieder verbinden. Claude weicht dann nicht auf einen anderen Sprachdienst aus.

Neues Projekt anlegen:

```
bash scripts/video/new-project.sh themenname-in-kleinbuchstaben
```

Das legt `projects/JJJJ-MM-TT-themenname/` an mit `idea.md`, `script.md`, `shotlist.md`, `notes.md`, `qc.md`, `szene.py` und den Ordnern `assets/`, `audio/`, `renders/`. Alle weiteren Dateien dieses Videos liegen dort.

## 2. Phase 1: Idee finden

Ziel: drei belegte Kandidaten, ein gewählter.

Vorgehen der Hauptsitzung:

1. hitpop-scout aufrufen mit dem Auftrag: aktuelle Trends und Formate zu deiner Nische beschreiben und erklären, warum sie laufen, nicht nur auflisten. Quellen: Skills viral-tiktok-content, tt-trend-mapper, trend-jacking, viral-reverse-engineering, content-research-and-sourcing. Werkzeuge der Sitzung für Daten: die vidiq-Werkzeuge für TikTok (`vidiq_tiktok_trending_sound_search`, `vidiq_instagram_tiktok_outlier_search`, `vidiq_tiktok_profile_videos`) und die Web-Suche von Firecrawl. Fremde Videos lassen sich mit dem Plugin video oder yt-dlp auf Rhythmus und Aufbau analysieren (nur Struktur lernen, nichts kopieren).
2. viral-video-expert aufrufen: Hook-Muster, Haltedauer und Plattform-Signale für die drei besten Kandidaten bewerten.
3. Ergebnis in `idea.md` schreiben, jeder Kandidat mit Beleg und Quelle.

Bewertung (je 0 bis 5): Hook-Stärke, Neugier-Lücke, 3D-Eignung (zeigt sich visuell, ohne reale Personen), Machbarkeit in 60 Sekunden, Loop- oder Kommentarpotenzial, Abstand zu bestehenden Videos. Höchstens 30 Punkte. Ein Kandidat braucht mindestens 20.

Auswahlregeln für 3D-Animation: Die Geschichte muss sich in sichtbaren Aktionen erzählen lassen (Veränderung, Größenvergleich, Mechanik, Kettenreaktion, Perspektivwechsel). Reine Texterklärungen taugen nicht. Keine realen Personen, Marken oder Logos ohne Erlaubnis. Keine Nachahmung von Kanalnamen oder Markenzeichen anderer.

Tor: Du wählst im Chat. Claude trägt die Wahl und das Datum in `idea.md` ein.

## 3. Phase 2: Konzept

Ziel: ein Konzept, das mit der Rechenleistung der Cloud umsetzbar ist.

### 3.1 Stil und Engine wählen

Gemessene Renderzeiten in der Cloud (4 CPU-Kerne, keine GPU):

| Engine | Auflösung | Zeit pro Frame | 1800 Frames (60 s bei 30 fps) |
|---|---|---|---|
| Workbench | 1080x1920 | 1,2 s | etwa 36 Minuten |
| Workbench | 540x960 | 0,3 s | etwa 9 Minuten |
| EEVEE, 16 Samples | 1080x1920 | 20,6 s | etwa 10,3 Stunden |
| EEVEE, 16 Samples | 540x960 | 11,9 s | etwa 6 Stunden |
| EEVEE, Standardwerte | 540x960 | etwa 38 s | etwa 19 Stunden |

Daraus folgen die Regeln:

- Standard ist Workbench mit flacher, stilisierter Optik (Toon, Low-Poly, Blocky, Papier-Look) in 1080x1920. Das ist in unter einer Stunde gerendert und erlaubt Korrekturen.
- EEVEE nur für wenige Schlüssel-Shots (zum Beispiel 3 Shots zu je 3 Sekunden, 270 Frames, etwa 1,5 Stunden bei 16 Samples).
- Animation auf Zweien (15 statt 30 Bilder pro Sekunde rendern, beim Zusammenbau verdoppeln) halbiert die Renderzeit und passt zum Stil von Trickfilmen. `assemble.sh --fps 15` erledigt die Verdopplung.
- Cycles und Fotorealismus sind in der Cloud nicht praktikabel. Wer das will, rendert auf einem Rechner mit GPU und liefert die Frames in `renders/`.
- Alternative Wege ohne Blender: Three.js-Szenen im Stil von low-poly, minecraft, kurzgesagt oder claude-3d-animated-shorts. Rendern mit Chromium (vorhanden unter `/opt/pw-browsers`), die Skills beschreiben den Ablauf. Dieser Weg ist hier nicht getestet.

### 3.2 Konzept festlegen (hitpop-creative und hitpop-planner)

Das Konzept enthält: Look (Farbpalette mit 3 bis 5 Farben, Formensprache, Licht), Figuren (höchstens 2 Hauptfiguren, einfach genug zum Animieren), Welt (ein bis zwei Schauplätze), Kamera-Sprache (Brennweite 35 mm als Standard, ruhige Fahrten, harte Schnitte bei Pointen), Tonfall und Ton-Konzept (Stimme, Musik, 5 bis 8 Soundeffekte an den Wendepunkten).

### 3.3 Dramaturgie für 60 Sekunden

| Zeit | Funktion | Inhalt |
|---|---|---|
| 0 bis 2 s | Hook | Stärkstes Bild plus Satz, der eine Frage öffnet oder ein Versprechen macht. Keine Begrüßung, kein Logo. |
| 2 bis 8 s | Einsatz | Worum geht es, was steht auf dem Spiel. |
| 8 bis 25 s | Steigerung | Drei Wendungen oder Stufen, jede neu und größer als die vorige. |
| 25 bis 45 s | Kern | Beweis, Demonstration oder Höhepunkt der Aktion. |
| 45 bis 55 s | Auflösung | Überraschung oder Antwort auf die Hook-Frage. |
| 55 bis 60 s | Schluss | Rückbezug auf den Anfang für den Loop oder eine Frage, die zu Kommentaren einlädt. |

Haltepunkte: Alle 3 bis 5 Sekunden kommt ein neuer Reiz (Schnitt, Kamerawechsel, Text, Wendung). Die Geschichte ist auch ohne Ton verständlich (Untertitel). Das letzte Bild passt visuell zum ersten, damit die Wiederholung nahtlos wirkt.

Tor: Du gibst das Konzept frei.

## 4. Phase 3: Skript

Ziel: `script.md` mit Szenenplan und Sprechtext.

Wortbudget: 60 Sekunden entsprechen etwa 150 bis 165 deutschen Wörtern (rund 2,6 Wörter pro Sekunde). Gemessen wird später an der echten Sprachdatei, nicht an der Schätzung.

Vorgehen:

1. hitpop-writer schreibt das Skript. Skills: tiktok-script, short-form-video-script, hook-writer, tt-hook-scripter, scripting-and-storyboarding. Der Hook wird zuerst geschrieben und kommt in 3 Varianten, du wählst.
2. Sprache natürlich machen mit tt-humanizer. Kurze Sätze, gesprochenes Deutsch, keine Floskeln.
3. Im Szenenplan jede Szene mit Zeitfenster, Bild und Kamera, Sprechtext, Text im Bild und Ton füllen. Summe der Zeitfenster ist 60 Sekunden.
4. Sprechtext am Stück ans Ende von `script.md` schreiben. Das ist die Vorlage für ElevenLabs.
5. hitpop-critic bewertet nach IMPACT (mindestens 20 von 30 Punkten). Bei weniger Punkten kommt das Skript mit den Einwänden zurück zum Autor. Höchstens 3 Durchläufe, dann entscheidest du.

Audio-Tags für eleven_v4 (zum Beispiel `[whispering]`, `[laughs softly]`) sparsam und nur dort, wo sie der Geschichte dienen.

Tor: Skript steht, Critic mindestens 20 von 30, du hast den Sprechtext gelesen.

## 5. Phase 4: Stimme mit ElevenLabs

Die Stimme kommt immer von ElevenLabs über den claude.ai-Connector (Werkzeuge `mcp__ElevenLabs__creative_*`).

1. Stimme wählen: `creative_list_voices` mit `languages: ["de"]` und passenden Filtern (zum Beispiel `use_cases: ["narrative_story"]` oder `social_media`). Claude nennt dir die gewählte Stimme mit Namen und Beschreibung. Eine voice_id kommt nur aus dieser Liste oder von dir, nie aus dem Gedächtnis. Hörproben über die `preview_url` der Treffer.
2. Kosten nennen: `creative_generate_speech` mit `estimate_only: true`. Das Konto hat im Tarif Starter 40.000 Zeichen pro Monat. Ein Skript mit 160 Wörtern hat rund 1000 Zeichen, ein Lauf mit den Standard-Varianten (2 Takes) verbraucht also rund 2000 Zeichen. Claude nennt dir die Zahl, bevor es erzeugt.
3. Erzeugen: `creative_generate_speech`, Modell `eleven_v4`, Standardanzahl der Varianten. Nie denselben Aufruf wiederholen, um es erneut zu versuchen, das startet und bezahlt eine zweite Generierung. Fortschritt mit `creative_get_flow_run_status` abfragen, bis alles fertig ist.
4. Auswählen: Du hörst die Varianten und wählst eine. Die gewählte Datei wird nach `projects/<projekt>/audio/voice.mp3` heruntergeladen (`curl -L -o ... "<URL aus dem Ergebnis>"`).
5. Messen:

```
ffprobe -v error -show_entries format=duration -of csv=p=0 projects/<projekt>/audio/voice.mp3
```

Die Länge darf höchstens 58,5 Sekunden betragen, denn `assemble.sh` hängt 0,5 Sekunden Nachlauf an. Ist sie länger, wird der Sprechtext gekürzt und neu erzeugt (nach Rückfrage wegen der Zeichen), nicht die Datei beschleunigt. Ist sie deutlich kürzer als 55 Sekunden, entweder Bildszenen straffen oder eine Szene ergänzen.

6. Wortzeiten für Untertitel: Genau werden sie über eine Transkription der Sprachdatei mit dem Connector (`creative_attach_reference_file` für eine öffentliche URL der Datei, dann `creative_transcribe_audio`). Das Ergebnis als `audio/words.json` speichern im Format `[{"word":"Hallo","start":0.12,"end":0.48}]`. Ohne diese Datei verteilt `make-captions.py` die Zeiten nach Zeichenanzahl, das ist eine Näherung mit sichtbarer Abweichung bei langen Pausen.

Tor: Länge im Rahmen, du hast die Stimme gehört und freigegeben.

## 6. Phase 5: Shotliste und Animatic

Ziel: ein grobes Video, das Timing und Aufbau prüft, bevor viel gerendert wird.

1. hitpop-planner und die Hauptsitzung teilen das Skript in Shots (etwa 12 bis 25 Shots zu je 2 bis 5 Sekunden) und füllen `shotlist.md`: Start und Ende in Sekunden, globale Frame-Nummern (Sekunde mal 30), Kamera, Figuren, Animation, Engine, Auflösung.
2. Animatic: Alle Shots mit Platzhaltern (Würfel und Kugel statt fertiger Figuren), Workbench, `RES_PERCENT = 50` (540x960). Das sind 1800 Frames in etwa 9 Minuten. Wichtig: `OUT_DIR` dafür auf `projects/<projekt>/renders-animatic` setzen, nie auf `renders/`. Sonst überspringt der spätere Endrender die Animatic-Frames, weil sie schon existieren. Zusammenbau mit der Stimme, ohne Musik:

```
bash scripts/video/assemble.sh --video "projects/<projekt>/renders-animatic/f_%04d.png" --voice projects/<projekt>/audio/voice.mp3 --out output/animatic.mp4
```

3. Prüfen: Kommen Bildwechsel zu den Wörtern, passen die Pausen, ist jede Szene lang genug zum Lesen? Verschiebungen in `shotlist.md` nachtragen.

Tor: Timing stimmt, du hast die Animatic gesehen oder Claude hat den Kontaktbogen geprüft.

## 7. Phase 6: 3D-Produktion in Blender

### 7.1 Technik

Blender läuft in der Cloud unter einem virtuellen Display und lauscht auf Port 9876. Skripte laufen mit:

```
python3 scripts/video/blender-exec.py projects/<projekt>/shot01.py --timeout 7200
```

Wichtig:

- Der Aufruf blockiert, bis Blender fertig ist. Render-Aufrufe deshalb als Hintergrundauftrag starten (run_in_background) und den Fortschritt an den Frame-Dateien verfolgen: `ls projects/<projekt>/renders | wc -l`.
- Läuft die Zeitüberschreitung ab, rendert Blender trotzdem weiter. Neue Befehle warten, bis der Render fertig ist.
- Die Vorlage `szene.py` stellt `use_overwrite = False` ein. Ein abgebrochener Render setzt mit demselben Aufruf fort und überspringt vorhandene Frames (getestet). Eine Kopie pro Shot, mit eigenen Werten für `FRAME_START` und `FRAME_END` in globaler Zählung. Alle Shots schreiben in denselben Ordner `renders/`, die Frames sind durchgehend `f_0001.png` bis `f_1800.png`.
- Es gibt zwei Blender-MCP-Server. Hier aktiv ist `blender` (mcp-for-blender, Addon "MCP for Blender"). Blender-Werkzeuge stehen nach einem Neustart der Sitzung als Werkzeuge bereit, der Weg über `blender-exec.py` funktioniert immer.

### 7.2 Aufbau, Schritt für Schritt

1. Look festlegen: Materialien mit flachen Farben aus der Palette des Konzepts. In der Vorlage zeigt Workbench "Flat" mit Materialfarbe.
2. Figuren bauen: einfache Körper aus Grundformen, Skills `blender`, `beta-version-toon-studio`, `beta-version-blox-studio`, `make-short`, `brief2mp4` und die Plugin-Skills von blender-agent-skills (Modellieren, Rigging, Animation, Licht). Für Bewegung genügen Keyframes auf Position, Drehung und Skalierung.
3. Assets: Eigene Modelle sind rechtlich am sichersten. Fremdes nur mit passender Lizenz, Quelle und Lizenz in `notes.md`. Poly Haven steht unter CC0. Bei Sketchfab und Co. gilt die Lizenz des einzelnen Modells.
4. Animation nach `claude-animation-skill` (Kamera, Brennweite, Timing), ausschließlich in den Zeitfenstern der Shotliste.
5. Jeden Shot erst als Einzelbild prüfen (ein Frame rendern, ansehen), dann den ganzen Shot rendern.
6. Stichprobe nach jedem Shot: erster, mittlerer, letzter Frame ansehen. Nichts außerhalb der Sicherheitszone (siehe 9.2), keine abgeschnittenen Figuren, keine Texturfehler.

### 7.3 Render-Plan

Reihenfolge: zuerst alle Workbench-Shots in 1080x1920, dann die EEVEE-Schlüssel-Shots. Rechne vorher mit den Tabellenwerten aus 3.1 und nenne dir die erwartete Dauer, bevor ein langer Render startet. Ein Render über eine Stunde läuft nur nach deiner Bestätigung.

Tor: Alle Frames vorhanden (`1800` Dateien bei 60 s und 30 fps, bei Zweien 900), Stichproben bestanden.

## 8. Phase 7: Zusammenbau

### 8.1 Untertitel

```
python3 scripts/video/make-captions.py --words projects/<projekt>/audio/words.json --out projects/<projekt>/audio/captions.ass
```

Ohne Wortzeiten stattdessen `--text sprechtext.txt --duration <Sekunden der Stimme>`. Der Stil: Großbuchstaben, 3 Wörter pro Einblendung, gesprochenes Wort in Cyan hervorgehoben, Position mittig bei y=1040, Schrift DejaVu Sans Bold 80. Abweichungen mit `--font`, `--size`, `--highlight`.

### 8.2 Musik und Effekte

Musik gehört nach `assets/music/` mit Lizenznachweis in `notes.md`. Quellen und Prüfregeln: Skill video-asset-sources. KI-Musik ist hier nicht eingerichtet (acestep braucht eine GPU). Die Musik wird beim Zusammenbau 20 dB leiser gemischt und weicht der Stimme aus (Sidechain). Soundeffekte an den Wendepunkten kommen als einzelne Dateien dazu. Dafür gibt es kein Standard-Werkzeug im Skript, mit ffmpeg `amix` oder in Remotion einbauen.

### 8.3 Export

```
bash scripts/video/assemble.sh \
  --video "projects/<projekt>/renders/f_%04d.png" --fps 30 \
  --voice projects/<projekt>/audio/voice.mp3 \
  --music assets/music/<datei>.mp3 \
  --captions projects/<projekt>/audio/captions.ass \
  --out output/<projekt>.mp4
```

Das Skript skaliert und beschneidet auf 1080x1920, gleicht die Bildrate auf 30 fps an (`--fps 15` für Animation auf Zweien), brennt die Untertitel ein, mischt Stimme und Musik, blendet am Ende 1 Sekunde aus, normalisiert auf -14 LUFS (Zielwert dieses Projekts, keine Plattformvorgabe) und schreibt H.264 mit High-Profil, Constant Rate Factor 18, AAC 192 kbit/s und Faststart. Die Länge ergibt sich aus der Stimme plus 0,5 Sekunden Nachlauf. Ist das Bild kürzer, hält das letzte Bild.

Für aufwendigere Texteffekte (animierte Titel, Formen) alternativ Remotion oder HyperFrames, siehe Plugins in `.claude/settings.json`. Diese Wege sind hier nicht getestet.

## 9. Phase 8: Abnahme

### 9.1 Technik

```
bash scripts/video/qc-video.sh output/<projekt>.mp4
```

Harte Prüfungen: MP4, H.264, yuv420p, 1080x1920, 30 fps, AAC, 48 kHz Stereo, Länge 20 bis 61 Sekunden, Lautheit -16 bis -12 LUFS, True Peak höchstens -1 dBTP. Weiche Prüfungen (Warnung): Faststart, Dateigröße unter 200 MB, Ton in der ersten Sekunde, kein Schwarzbild in den ersten 2 Sekunden. Zusätzlich entsteht `output/<projekt>.qc.png`, ein Kontaktbogen mit einem Bild alle 5 Sekunden. Den Bogen mit dem Read-Werkzeug ansehen, das Ergebnis in `qc.md` eintragen. Bei 60 Sekunden gilt `--min 55 --max 61`, damit zu kurze Videos auffallen.

### 9.2 Sicherheitszone

Wichtiges (Text, Gesichter, Knöpfe) liegt im Kasten x 120 bis 888, y 288 bis 1248. Unterhalb von y 840 zusätzlich x höchstens 780, damit die TikTok-Leiste rechts nichts verdeckt. Quelle: `.claude/skills/social-overlays/references/platform-safe-zones.md` (Maße der veröffentlichten Anzeigen-Vorlagen, die Oberfläche kann sich ändern). Die Untertitel liegen bei y=1040 und halten den Kasten ein.

### 9.3 Inhalt

hitpop-critic bewertet das fertige Video nach IMPACT (mindestens 20 von 30), hitpop-reviewer sieht es wie ein Fremder im Feed und gibt eine Empfehlung. Zusätzlich der Skill media-judge. Die Checkliste in `qc.md` wird vollständig abgehakt. Bei Mängeln geht es in die Phase, die den Mangel verursacht hat (Schnitt: 7, Bild: 6, Text: 3), danach wieder Abnahme.

Tor: Alle harten Prüfungen bestanden, Reviewer empfiehlt die Veröffentlichung, `qc.md` ist ausgefüllt.

## 10. Phase 9: Veröffentlichung

Nichts wird ohne deine ausdrückliche Freigabe im aktuellen Chat gepostet.

1. hitpop-promoter schreibt Caption (Hook im ersten Satz), 3 bis 5 Hashtags und einen Vorschlag für den Zeitpunkt. Skills: tt-caption-writer, caption-writer, hashtag-strategy. Das ist ein Entwurf.
2. Claude zeigt dir die Datei, Caption, Plattform und Zeit zur Bestätigung und füllt den Freigabeblock in `qc.md`.
3. Kennzeichnung: Laut der installierten Referenz `.claude/skills/tiktok-video-publishing/references/video-publishing-2026-reality.md` verlangt TikTok sichtbare Kennzeichnungen für KI-generierte oder KI-veränderte Personen, Stimmen und realistische Szenen. Die Stimme ist KI-erzeugt, also wird beim Posten die KI-Kennzeichnung gesetzt. Prüfe die aktuellen Regeln vor dem Posten selbst nach.
4. Nach deinem "ja" im Chat: Veröffentlichen mit dem Skill upload-post (braucht einen Upload-Post-Schlüssel in der lokalen `.env`, in der Cloud-Umgebung derzeit nicht vorhanden) oder dem Weg, den du bevorzugst. Verfügbar sind außerdem die Connectors Higgsfield (TikTok-Konto und Veröffentlichung), Metricool und Vidiq (Social-Posts). Alle sind hier nicht getestet. Alternativ lädst du die Datei selbst hoch.
5. Jede Plattform, jeder Zeitpunkt und jede Caption braucht ihre eigene Bestätigung. Eine Freigabe für einen Beitrag gilt nicht für den nächsten.

## 11. Phase 10: Auswertung und Lernen

Nach 24 Stunden und nach 72 Stunden die Kennzahlen eintragen (Aufrufe, durchschnittliche Sehdauer, Abschlussrate, Likes, Kommentare, Shares) in `notes.md`. Quellen: TikTok Studio, die Vidiq-Werkzeuge für das Profil. Danach drei Fragen schriftlich beantworten: Wo sind die Zuschauer ausgestiegen (Hook, Mitte, Schluss)? Was würde ich im Skript ändern? Was war am Aufwand der Produktion unnötig? Die Antworten fließen in das nächste Konzept.

## 12. Aufgabenverteilung zwischen den Agenten

| Aufgabe | Agent oder Werkzeug | Eingabe | Ausgabe |
|---|---|---|---|
| Trends, Wettbewerb | hitpop-scout | Nische, Zeitraum | Erkenntnisse mit Quellen |
| Hook- und Plattformwissen | viral-video-expert | Kandidaten | Bewertung, Hook-Muster |
| Look und Konzept | hitpop-creative | gewählte Idee | Konzept |
| Phasenplan, Shotliste | hitpop-planner | Konzept, Skript, Stimme | `shotlist.md` |
| Skript | hitpop-writer | Konzept | `script.md` |
| Qualitäts-Veto | hitpop-critic | Skript oder Video | Punkte, Einwände |
| Umsetzung (Blender, Schnitt) | hitpop-producer und Hauptsitzung | freigegebene Shotliste | Frames, Video |
| Endabnahme | hitpop-reviewer | fertiges Video | Empfehlung |
| Caption, Hashtags | hitpop-promoter | fertiges Video | Entwurf |
| Remotion-Variante | video-director, media-scout, post-producer | Konzept | Remotion-Projekt (nicht getestet) |

Aufruf immer mit klarer Aufgabe, den benötigten Dateien und dem erwarteten Ausgabeformat. Jedes Ergebnis wird im Projektordner gespeichert, bevor der nächste Agent startet.

## 13. Fehlerbehebung

| Symptom | Ursache | Behebung |
|---|---|---|
| `blender-exec.py`: Blender nicht erreichbar | Blender nicht gestartet | `bash scripts/blender-xvfb.sh &`, 10 Sekunden warten, `preflight.sh` |
| Aufruf hängt lange | Ein früherer Render läuft noch, neue Befehle warten | Frames im Ordner zählen, warten oder Blender neu starten (`pkill -f blender-5.3.0`, dann Hook-Skript) |
| Render viel langsamer als gedacht | EEVEE oder hohe Samples | Auf Workbench wechseln, Samples senken, auf Zweien rendern |
| Render nach Abbruch fortsetzen | Frames fehlen | Dasselbe Skript noch einmal starten, vorhandene Frames werden übersprungen |
| ElevenLabs-Werkzeuge fehlen | Connector getrennt | In claude.ai wieder verbinden, kein anderer Sprachdienst |
| Sprachdatei länger als 58,5 s | Skript zu lang | Sprechtext kürzen, neu erzeugen nach Rückfrage |
| Untertitel laufen der Stimme davon | Näherung ohne Wortzeiten | Transkription der Stimme verwenden (`words.json`) |
| Untertitel fehlen im Video | Schrift fehlt oder Pfad mit Sonderzeichen | `--font` auf vorhandene Schrift, Pfad ohne Anführungszeichen |
| `qc-video.sh`: Lautheit außerhalb | Musik zu laut oder Stimme zu leise | Musikpegel in `assemble.sh` (`volume=-20dB`) senken, erneut zusammenbauen |
| qc: Faststart fehlt | Datei anders erzeugt | Mit `assemble.sh` neu bauen oder `ffmpeg -i in.mp4 -c copy -movflags +faststart out.mp4` |
| `git submodule`-Pfade leer | Submodul nicht initialisiert | `git submodule update --init --depth 1 tools/automated-video-generator` |
| `yt-dlp` fehlt | Hook nicht gelaufen | `uv tool install yt-dlp` |

## 14. Was getestet ist und was nicht

Getestet in dieser Cloud-Umgebung: Vorprüfung, Hook (zweimal laufen lassen, zweiter Lauf überspringt alles), Blender-Start und -Ausführung per Skript, Szenenvorlage mit mehreren Shots und globaler Frame-Zählung, Fortsetzen eines Renders, Renderzeiten, Zusammenbau mit Musik-Ducking und Untertiteln, Qualitätsprüfung inklusive Kontaktbogen, ElevenLabs-Stimmenliste.

Nicht getestet: eine echte Sprachgenerierung samt Download und Transkription (kostet Zeichen), Remotion- und HyperFrames-Render, Three.js-Render mit Chromium, die Plugins in dieser Sitzung, die Vidiq-, Higgsfield- und Metricool-Werkzeuge, jede Form des Postens, EEVEE-Qualität auf einem echten Schlüssel-Shot. Diese Punkte beim ersten echten Video prüfen und Abweichungen hier eintragen.
