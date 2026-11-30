#!/usr/bin/env bash
# Richtet Blender 5.3 für Cloud-Sitzungen ein, ohne Admin-Rechte: Tarball mit Prüfsumme in $HOME/blender,
# Addon mcp-for-blender in den Benutzerordner, Server blender in Claude Code. Danach: bash scripts/blender-xvfb.sh &
set -eu
VER=5.3.0
DIR="$HOME/blender"
BIN="$DIR/blender-$VER-linux-x64/blender"
BASE="https://download.blender.org/release/Blender${VER%.*}"
mkdir -p "$DIR"
if [ ! -x "$BIN" ]; then
  cd "$DIR"
  curl -fsSLO "$BASE/blender-$VER-linux-x64.tar.xz"
  want="$(curl -fsSL "$BASE/blender-$VER.sha256" | awk '/linux-x64.tar.xz/{print $1}')"
  have="$(sha256sum "blender-$VER-linux-x64.tar.xz" | awk '{print $1}')"
  [ "$want" = "$have" ] || { echo "Prüfsumme falsch, Abbruch."; exit 1; }
  tar -xf "blender-$VER-linux-x64.tar.xz" && rm "blender-$VER-linux-x64.tar.xz"
fi
"$BIN" -b --version | head -1
ADD="$HOME/.config/blender/${VER%.*}/scripts/addons"
mkdir -p "$ADD"
uvx --from mcp-for-blender mcp-for-blender install-addon --addons-dir "$ADD"
if [ -z "${SKIP_MCP_ADD:-}" ] && command -v claude >/dev/null 2>&1 && ! claude mcp list 2>/dev/null | grep -q '^blender:'; then
  claude mcp add --scope user blender -- "$(command -v uvx)" mcp-for-blender
fi
echo "Fertig. Server starten: bash scripts/blender-xvfb.sh &   (Port 9876)"
