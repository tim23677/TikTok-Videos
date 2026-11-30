#!/usr/bin/env bash
# Startet Blender ohne Oberfläche (virtuelles Display, kein Admin nötig) mit laufendem MCP-Server auf Port 9876.
# Aufruf: bash scripts/blender-xvfb.sh   (läuft im Vordergrund, mit & oder run_in_background starten)
BL="${BLENDER_BIN:-$HOME/blender/blender-5.3.0-linux-x64/blender}"
exec xvfb-run -a -s "-screen 0 1280x720x24" "$BL" --python "$(dirname "$0")/blender-start-server.py"
