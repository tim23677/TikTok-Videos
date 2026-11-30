# Kostenlose Produktion: Anleitung

Mit dieser Anleitung entsteht ein deutsches TikTok-Video ohne einen einzigen API-Schlüssel, ohne Abonnement und ohne Administratorrechte. Alles läuft lokal. Wo etwas Geld kosten würde, steht es als optional dabei und wird nie automatisch aufgerufen.

## 1. Voraussetzungen

- Linux oder macOS mit Python 3.11 oder neuer, Node.js 18 oder neuer, FFmpeg (mit libass und freetype), git.
- Etwa 3 GB Speicher für Modelle und Werkzeuge, mehrere GB für Frames während des Renderns.
- Keine GPU nötig. Rendern läuft auf der CPU.
- Einmalig Internet für Downloads (Stimmen von Hugging Face, Whisper-Modell, npm-Pakete). Danach läuft die Produktion offline, bis auf Ideenrecherche (Wikipedia, Google News) und freie Bilder (Openverse).

## 2. Einrichtung

```
git clone --recurse-submodules https://github.com/tim23677/TikTok-Videos.git
cd TikTok-Videos
bash scripts/setup-free-tools.sh        # .venv, Piper-Stimmen (CC0), Whisper small, Three.js-Renderer
python tiktok.py doctor                 # muss "alle wichtigen Werkzeuge vorhanden" melden
```

Optionen: `--whisper medium` lädt das genauere Modell (etwa 1,5 GB, langsamer), `--with-manim` versucht die optionale Manim-Installation (braucht Pango-Entwicklungsdateien).

In einer Claude-Code-Cloud-Sitzung erledigt der SessionStart-Hook Blender, yt-dlp, Submodul und npm-Pakete von selbst. Die Python-Werkzeuge installiert `setup-free-tools.sh`.

Blender (optional, für Cinematic-Videos): Cloud-Sitzung mit Hook, sonst `bash scripts/blender-cloud-setup.sh` und `bash scripts/blender-xvfb.sh &` oder Blender selbst starten und das Addon "MCP for Blender" verbinden (`tools/blender-mcp-setup.md`).

## 3. Ein Befehl: das Beispielvideo

```
python tiktok.py demo
```

Das erzeugt ein deutsches Beispielvideo von Anfang bis Ende: Sprechtext, Stimme (Piper), Transkription (Whisper), Untertitel, 3D-Szenen (Three.js), Zusammenbau, QA mit automatischer Korrektur und Export nach `output/`. Auf einem Rechner mit 4 Kernen dauert das etwa 10 bis 15 Minuten. Gemessen in der Cloud: Stimme 33 s Länge in 4 s erzeugt, Rendern und Zusammenbau mehrere Minuten, QA 100 von 100 Punkten nach Auto-Korrektur.

## 4. Ein eigenes Video

### Mit Claude Code (empfohlen)

```
claude --agent tiktok-video-director
> Mach ein 60-Sekunden-3D-Video auf Deutsch: Warum Flugzeuge nicht abstürzen
```

oder in einer normalen Sitzung den Skill `tiktok-director` aufrufen. Claude bewertet die Idee, schreibt Hook und Skript, wählt Modus und Engine, ruft die CLI auf, prüft per QA und liefert die Datei samt Produktionsbericht. Veröffentlicht wird nichts, dafür braucht es deine ausdrückliche Freigabe im Chat.

### Ohne Claude, nur mit der CLI

```
python tiktok.py idea "Flugzeuge Turbulenzen"                 # Bewertung mit freien Datenquellen
python tiktok.py create "Warum Flugzeuge nicht abstürzen" --text "Dein Sprechtext mit *wichtigen* Wörtern ..." --fix --export
```

Oder in zwei Schritten: `python tiktok.py create "Thema"` legt das Projekt an, du schreibst den Abschnitt `## Sprechtext` in `projects/<projekt>/script.md`, dann `python tiktok.py render <projekt> --fix`. Danach `python tiktok.py qa <projekt>` und `python tiktok.py export <projekt>`.

Länge: 60 Sekunden entsprechen etwa 150 bis 165 deutschen Wörtern. Die Dauer des Videos folgt der Länge der Stimme.

### Langes Video in Shorts umwandeln

```
python tiktok.py repurpose mein-video.mp4 --count 3
```

Whisper transkribiert, die Highlights werden nach Sprechdichte und Hook-Merkmalen gewählt, die Clips bekommen 9:16 mit unscharfem Hintergrund, deutsche Untertitel und normalisierte Lautheit. Ergebnis in `output/repurpose-<name>/`.

## 5. Produktionsprofile

| Profil | Wann | Kette |
|---|---|---|
| A Faceless | Listen, Zitate, Nachrichten | Skript, Piper, Texttafeln und freie Bilder, FFmpeg, Untertitel, QA |
| B 3D-Erklärvideo | Wissen, Zahlen, Technik | Skript, Storyboard, Three.js (Ausweichen Blender), Piper, FFmpeg, QA |
| C Cinematic 3D | filmischer Look, Mystery | Blender Workbench (Ausweichen Three.js), Kamera und Licht, Rendern, QA |
| D Stickman | einfache Erklärungen | Storyboard, 2D-Figur, Piper, Untertitel, QA |
| E Repurposing | langes Video zerlegen | Whisper, Highlights, Schnitt, 9:16, Untertitel |

Der Modus wird aus der Idee erkannt (`--mode auto`) oder gesetzt: `explainer3d`, `cinematic`, `threejs`, `stickman`, `faceless`, `horror`, `product`, `motion`, `typography`. Beispiele: `python tiktok.py create "Mystery Story" --mode horror`, `create "3D Erklärvideo" --mode explainer3d`, `create "Produktvideo" --mode product`. KI-generiertes Video und UGC mit Menschen sind nicht kostenlos. Dafür wird automatisch ein kostenloser Ersatz gewählt und im Projekt vermerkt.

## 6. Renderzeiten und Hardware

Gemessen in der Cloud mit 4 CPU-Kernen, pro Frame in 1080x1920:

| Engine | Zeit pro Frame | 60 s bei 30 fps (1800 Frames) |
|---|---|---|
| Three.js (Chromium, CPU-WebGL) | etwa 0,5 s | etwa 15 Minuten |
| Blender Workbench | 1,2 s | etwa 36 Minuten |
| Blender EEVEE, 16 Samples | 20,6 s | etwa 10 Stunden |

Mehr Kerne verkürzen die Zeiten ungefähr im gleichen Maß. Auf einer GPU sind Blender-EEVEE und Cycles deutlich schneller, das ist aber nicht nötig. Zum Sparen: kürzere Videos, Animation auf Zweien (15 Bilder pro Sekunde rendern und verdoppeln), EEVEE nur für einzelne Schlüssel-Shots.

## 7. Kosten

| Bereich | Kosten |
|---|---|
| Stimme (Piper mit CC0-Stimmen), Transkription (faster-whisper), Untertitel, Rendern (Three.js, Blender, FFmpeg), QA, Repurposing | 0 EUR, lokal |
| Ideenbewertung (Wikipedia, Google-News-RSS), freie Bilder (Openverse CC0) | 0 EUR, ohne Schlüssel, mit Anfrage-Limits |
| GitHub Actions für die Tests | kostenlos im Rahmen des GitHub-Kontingents |
| fal, ElevenLabs, Runway, HeyGen, Higgsfield, OpenAI, RunPod, Upload-Post, Firecrawl-Credits und ähnliche | kostenpflichtig oder kontogebunden, optional, nie automatisch, vom Hook gesperrt |

Der Hook `.claude/hooks/block-paid-tools.sh` sperrt diese Dienste, bis du `ALLOW_PAID_TOOLS=1` setzt. `python tiktok.py doctor --costs` listet auf, wo im Repo bezahlte Dienste erwähnt werden (Stichwortsuche, enthält auch Erwähnungen in Dokumentation von Fremd-Skills): `docs/cost-audit.md`. Jedes Projekt hat in `project.json` die Felder `costs.estimated_eur` (immer 0, das Schema erzwingt es), `costs.actual_eur` und `costs.paid_services_used`.

## 8. Fehlerbehebung

| Symptom | Ursache | Lösung |
|---|---|---|
| `doctor` meldet Piper-Stimme fehlt | Download nicht gelaufen | `bash scripts/setup-free-tools.sh` (braucht Zugriff auf huggingface.co) |
| `doctor` meldet Whisper nur Englisch | nur ein `.en`-Modell vorhanden | `setup-free-tools.sh` lädt `small` (mehrsprachig). Die CLI lehnt `.en` für Deutsch ab |
| Stimme klingt falsch bei Abkürzungen oder Fachwörtern | Aussprache von Piper | Wort im Sprechtext ausschreiben (zum Beispiel "Kilometer pro Stunde"), neu erzeugen |
| QA: Untertitel "nicht synchron" | Näherung ohne Wortzeiten | `python tiktok.py render <projekt> --fix`, Untertitel werden aus Whisper-Zeiten gebaut |
| QA: Transkription unter 80 Prozent | schlechte Aussprache oder Whisper small ungenau | Skript vereinfachen oder `--whisper medium` verwenden |
| Render bricht ab | Absturz, kein Speicher | `python tiktok.py render <projekt>` erneut, fehlende Frames werden nachgerendert, defekte gelöscht |
| Blender nicht erreichbar | nicht gestartet | `bash scripts/blender-xvfb.sh &` (Cloud: Hook), `python tiktok.py doctor` |
| Three.js-Render: "playwright nicht gefunden" | Chromium-Treiber fehlt | `npm i -g playwright` und `npx playwright install chromium`, oder Cloud-Umgebung nutzen |
| `qa` meldet Wasserzeichen nicht geprüft | nicht automatisch prüfbar | Kontaktbogen ansehen: `bash scripts/video/qc-video.sh output/<datei>.mp4` |
| Wikipedia oder Google News: Fehler 429 | Anfrage-Limit | kurz warten, die Funktion versucht es mehrfach, Bewertung manuell ergänzen |
| Hook sperrt einen Befehl | Name oder Befehl gehört zu einem Bezahldienst | gewollt. Lokale Alternative nutzen oder bewusst `ALLOW_PAID_TOOLS=1` setzen |
| Manim lässt sich nicht installieren | Pango-Entwicklungsdateien fehlen | optional, Administratorrechte nötig. Three.js-Szene `orbit-data` oder Blender-Vorlage `science` nutzen |

## 9. Tests

```
python -m pytest -q -m "not slow"      # schnelle Tests, etwa 10 Sekunden
python -m pytest -q                    # inklusive Stimme-und-Whisper-Rundlauf (lädt Modelle)
```

Die Tests prüfen Struktur (Skills, Agenten, Hooks, MCP, Schlüssel), Profile, Projektformat, Untertitelregeln, Ausrichtung, QA mit gutem und schlechtem Video, Auto-Korrektur, den Kostenhook und die CLI. Für den Gesamtdurchlauf gibt es `python tiktok.py demo`.
