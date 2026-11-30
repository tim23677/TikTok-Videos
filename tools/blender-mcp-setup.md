# Blender-MCP einrichten

Zwei Blender-Server stehen in der .mcp.json: `blender` (mcp-for-blender, Addon von ahujasid) und `blenderwright` (3.1.1, eigenes Addon). Beide sprechen mit einer laufenden Blender-Oberfläche über einen lokalen Socket. Der Server und Blender müssen deshalb auf demselben Rechner laufen. In einer Cloud-Sitzung ohne Blender bleiben sie ohne Verbindung. Aktiv ist immer nur einer, in Blender nur das passende Addon einschalten.

## Cloud-Sitzung (ohne Admin-Rechte, ohne Oberfläche)

Blender läuft hier mit einem virtuellen Display (xvfb) und nur auf der CPU. Die Installation liegt komplett im Benutzerordner, verifiziert mit Prüfsumme.

1. `bash scripts/blender-cloud-setup.sh` lädt Blender 5.3 nach `~/blender`, installiert das Addon nach `~/.config/blender/5.3/scripts/addons` und trägt `blender` in Claude Code ein.
2. `bash scripts/blender-xvfb.sh &` startet Blender und den MCP-Server auf Port 9876.
3. Claude Code neu starten oder `/mcp` prüfen, dann stehen die Blender-Tools bereit.

Die Container sind flüchtig, nach einer neuen Sitzung muss Schritt 1 und 2 wiederholt werden. Getestet: EEVEE rendert unter xvfb ein 540x960-Bild.

## Einmalige Einrichtung auf deinem Rechner

Aus dem Repo-Ordner:

- Windows (PowerShell): `.\scripts\blender-mcp-setup.ps1`
- macOS oder Linux: `bash scripts/blender-mcp-setup.sh`

Das Skript prüft System und uv, installiert uv nach Rückfrage (winget, brew oder offizieller Installer von astral.sh, kein pip), installiert das Addon mit `uvx --from mcp-for-blender mcp-for-blender install-addon` und trägt den Server mit vollem Pfad zu `uvx` in Claude Code ein, falls `blender` nicht schon aus der .mcp.json bekannt ist.

Von Hand geht dasselbe mit:

1. `uvx --from mcp-for-blender mcp-for-blender addon-paths` zeigt die gefundenen Addon-Ordner.
2. `uvx --from mcp-for-blender mcp-for-blender install-addon` kopiert das Addon. Bei mehreren Blender-Versionen mit `--addons-dir "<Pfad>\scripts\addons"` die gewünschte wählen.
3. `claude mcp add --scope user blender -- <voller Pfad zu uvx> mcp-for-blender`, den Pfad liefern `where uvx` (Windows) oder `which uvx`.
4. `claude mcp list` muss `blender` zeigen. Beim ersten Start in Claude Code den Server freigeben.

## Fehlerfälle

- Kein Admin-Recht: uv und Addon liegen im Benutzerordner, das reicht. Für winget fehlt es dann, den offiziellen Installer nehmen.
- Smart App Control oder Firewall blockiert uv oder den Download: genaue Meldung notieren, uv manuell von astral.sh laden, danach `--addons-dir` nutzen oder das Addon in Blender über Edit > Preferences > Add-ons > Install from Disk einspielen.
- Mehrere Blender-Versionen: `addon-paths` listet alle, `--addons-dir` wählt eine. Das Addon in genau der Version aktivieren, die du startest.
- `uvx` nicht gefunden, obwohl installiert: neue Shell öffnen oder den vollen Pfad in der Server-Konfiguration verwenden.

## In Blender (jedes Mal)

1. Blender starten, Edit > Preferences > Add-ons, das Addon "MCP for Blender" aktivieren.
2. Im 3D-Viewport `N` drücken, Tab "MCP for Blender", Port prüfen (Standard 9876) und "Connect to MCP server" klicken. Zum Beenden "Disconnect".
3. In Claude Code `/mcp` öffnen, `blender` muss verbunden sein.

## Schneller Test-Blockout

Prompt in Claude Code:

> Baue in Blender einen Test-Blockout im Format 9:16: Bodenfläche, ein Würfel und eine Kugel in der Mitte, eine Kamera mit 1080x1920, ein Sonnenlicht. Rendere ein Bild mit EEVEE in 540x960 und zeig mir das Ergebnis.

Klappt das, ist die Kette in Ordnung. Ohne GPU für Clips die Auflösung klein halten und wenig Samples nutzen (siehe CLAUDE.md).

## KI-Video-Vorbereitung

Aus Blender kommen Startbilder, Tiefen- und Kamerapfade für die Bild-zu-Video-Modelle:

1. Szene als Blockout bauen, Kamera in 1080x1920 animieren.
2. Einzelbild oder kurze Sequenz mit EEVEE rendern und nach `projects/JJJJ-MM-TT-thema/assets/` legen.
3. Das Bild als Startbild für fal oder ltx2 verwenden. Die Stimme kommt wie immer von ElevenLabs.
