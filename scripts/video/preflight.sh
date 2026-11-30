#!/usr/bin/env bash
# Vorprüfung vor jeder Produktion: alle Werkzeuge der Pipeline. Exit 0 nur, wenn nichts Wichtiges fehlt.
# Aufruf: bash scripts/video/preflight.sh
export PATH="$HOME/.local/bin:$PATH"
fail=0
ok()  { printf "OK      %s\n" "$1"; }
bad() { printf "FEHLT   %s\n" "$1"; fail=1; }
warn(){ printf "HINWEIS %s\n" "$1"; }

for t in ffmpeg ffprobe python3 node npm uv git; do command -v $t >/dev/null && ok "$t ($($t --version 2>&1 | head -1 | cut -c1-50))" || bad "$t"; done
command -v yt-dlp >/dev/null && ok "yt-dlp $(yt-dlp --version)" || warn "yt-dlp fehlt (nur für Recherche aus Fremdvideos nötig): uv tool install yt-dlp"

filters=$(ffmpeg -hide_banner -filters 2>/dev/null)
for f in ass sidechaincompress loudnorm ebur128 tpad; do echo "$filters" | grep -qE " $f " && ok "ffmpeg-Filter $f" || bad "ffmpeg-Filter $f"; done
ffmpeg -hide_banner -encoders 2>/dev/null | grep -q libx264 && ok "ffmpeg-Encoder libx264" || bad "ffmpeg-Encoder libx264"
ffmpeg -hide_banner -encoders 2>/dev/null | grep -qE " aac " && ok "ffmpeg-Encoder aac" || bad "ffmpeg-Encoder aac"

fc-list 2>/dev/null | grep -qi "dejavu sans" && ok "Schrift DejaVu Sans (Untertitel-Standard)" || warn "DejaVu Sans fehlt, make-captions.py mit --font eine vorhandene Schrift geben"

if python3 -I - <<'PY'
import socket,sys
s=socket.socket(); s.settimeout(2); sys.exit(0 if s.connect_ex(("127.0.0.1",9876))==0 else 1)
PY
then ok "Blender-MCP-Port 9876 offen"
     python3 scripts/video/blender-exec.py --inline "import bpy; print('Blender', bpy.app.version_string, bpy.context.scene.render.engine)" 2>&1 | sed 's/^/        /'
else bad "Blender nicht erreichbar (Port 9876). Starten: bash scripts/blender-xvfb.sh &   oder SessionStart-Hook laufen lassen"
fi
[ -d /opt/pw-browsers ] && ok "Chromium für Three.js-Render vorhanden (/opt/pw-browsers)" || warn "kein Chromium unter /opt/pw-browsers (nur für Three.js-Wege nötig)"
free=$(df -Pm . | awk 'NR==2{print $4}'); [ "${free:-0}" -gt 5000 ] && ok "freier Speicher ${free} MB" || warn "wenig freier Speicher (${free} MB), 60 s Frames brauchen mehrere GB"
echo
echo "Manuell prüfen (nicht per Shell testbar): ElevenLabs-Connector, Aufruf creative_list_voices mit languages [\"de\"] muss Stimmen liefern."
[ $fail -eq 0 ] && echo "Vorprüfung bestanden." || echo "Vorprüfung NICHT bestanden."
exit $fail
