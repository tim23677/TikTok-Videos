#!/usr/bin/env bash
# Richtet mcp-for-blender auf macOS oder Linux ein: uv prüfen, Addon installieren, Server in Claude Code eintragen.
# Aufruf aus dem Repo-Ordner: bash scripts/blender-mcp-setup.sh [--addons-dir PFAD]
set -u

ADDONS_DIR=""
if [ "${1:-}" = "--addons-dir" ] && [ -n "${2:-}" ]; then ADDONS_DIR="$2"; fi

echo "== System =="
uname -srm

echo "== uv / uvx =="
if ! command -v uvx >/dev/null 2>&1; then
  echo "uvx fehlt."
  if [ "$(uname)" = "Darwin" ] && command -v brew >/dev/null 2>&1; then
    read -r -p "uv mit brew installieren? [j/N] " a
    [ "$a" = "j" ] && brew install uv
  else
    read -r -p "uv mit dem offiziellen Installer (astral.sh) installieren? [j/N] " a
    [ "$a" = "j" ] && curl -LsSf https://astral.sh/uv/install.sh | sh
  fi
  export PATH="$HOME/.local/bin:$HOME/.cargo/bin:$PATH"
fi
if ! command -v uvx >/dev/null 2>&1; then
  echo "FEHLER: uvx nicht im PATH. Neue Shell öffnen oder PATH um \$HOME/.local/bin erweitern, dann erneut starten."
  exit 1
fi
UVX="$(command -v uvx)"
echo "uvx: $UVX ($(uv --version))"

echo "== Blender-Addon-Ordner =="
uvx --from mcp-for-blender mcp-for-blender addon-paths

echo "== Addon installieren =="
if [ -n "$ADDONS_DIR" ]; then
  uvx --from mcp-for-blender mcp-for-blender install-addon --addons-dir "$ADDONS_DIR"
else
  uvx --from mcp-for-blender mcp-for-blender install-addon
fi
rc=$?
if [ $rc -ne 0 ]; then
  echo "Addon-Installation fehlgeschlagen (Exit $rc)."
  echo "Fallback: Ordner mit 'addon-paths' prüfen und den Pfad mit --addons-dir übergeben,"
  echo "oder in Blender: Edit > Preferences > Add-ons > Install from Disk."
fi

echo "== Claude Code =="
if command -v claude >/dev/null 2>&1; then
  if claude mcp list 2>/dev/null | grep -q '^blender:'; then
    echo "Server 'blender' ist schon eingetragen."
  else
    claude mcp add --scope user blender -- "$UVX" mcp-for-blender
  fi
  claude mcp list
else
  echo "claude CLI nicht gefunden, Server nicht eingetragen."
fi

echo
echo "Weiter in Blender: Addon aktivieren, "MCP for Blender" aktivieren, im N-Panel (Tab "MCP for Blender") "Connect to MCP server" klicken. Siehe tools/blender-mcp-setup.md."
