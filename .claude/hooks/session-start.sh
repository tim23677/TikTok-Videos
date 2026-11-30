#!/bin/bash
# SessionStart-Hook für Cloud-Sitzungen: stellt Werkzeuge für die 3D-Videoproduktion bereit.
# Läuft nur in Cloud-Sitzungen, ist idempotent und überspringt fertige Schritte.
# Ausschalten einzelner Teile: SKIP_BLENDER=1, SKIP_NPM=1 (Umgebungsvariable der Cloud-Umgebung).
set -euo pipefail

if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}"
export PATH="$HOME/.local/bin:$PATH"
log() { echo "[session-start] $*"; }

# 1. yt-dlp (für das Plugin video und den Skill media-download), ohne Administratorrechte
if ! command -v yt-dlp >/dev/null 2>&1; then
  log "installiere yt-dlp"
  uv tool install yt-dlp
fi

# 2. Submodul automated-video-generator und seine npm-Pakete
if [ -z "${SKIP_NPM:-}" ]; then
  git submodule update --init --depth 1 tools/automated-video-generator
  avg=tools/automated-video-generator
  hashes="$avg/node_modules/.session-start.sha256"
  if ! sha256sum --check --status "$hashes" 2>/dev/null; then
    log "npm install für automated-video-generator"
    rm -f "$hashes"
    (cd "$avg" && npm install --no-audit --no-fund)
    sha256sum .claude/hooks/session-start.sh "$avg/package-lock.json" "$avg/package.json" 2>/dev/null > "$hashes" || rm -f "$hashes"
  fi
fi

# 3. Blender 5.3 (Tarball im Benutzerordner) und Addon, nur wenn es fehlt
if [ -z "${SKIP_BLENDER:-}" ]; then
  bl="$HOME/blender/blender-5.3.0-linux-x64/blender"
  addon="$HOME/.config/blender/5.3/scripts/addons/blender_mcp.py"
  if [ ! -x "$bl" ] || [ ! -f "$addon" ]; then
    log "installiere Blender 5.3 und das MCP-Addon"
    SKIP_MCP_ADD=1 bash scripts/blender-cloud-setup.sh
  fi
  # 4. Blender mit MCP-Server auf Port 9876 im Hintergrund starten, falls noch nicht erreichbar
  if ! python3 -I -c 'import socket,sys; s=socket.socket(); s.settimeout(1); sys.exit(0 if s.connect_ex(("127.0.0.1",9876))==0 else 1)'; then
    log "starte Blender (virtuelles Display, Port 9876)"
    setsid nohup bash scripts/blender-xvfb.sh > "${TMPDIR:-/tmp}/blender-xvfb.log" 2>&1 < /dev/null &
    for _ in $(seq 1 40); do
      python3 -I -c 'import socket,sys; s=socket.socket(); s.settimeout(1); sys.exit(0 if s.connect_ex(("127.0.0.1",9876))==0 else 1)' && break
      sleep 1
    done
  fi
fi

log "fertig"
