#!/usr/bin/env bash
# Richtet die Render-Umgebung in einer Cloud-Sitzung ein (Claude Code im Web, Handy-Workflow).
# Läuft als SessionStart-Hook und tut lokal nichts, außer mit --force.
# Idempotent und tolerant: Fehlende Teile werden gemeldet, brechen die Sitzung aber nicht ab.
set -u
if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ] && [ "${1:-}" != "--force" ]; then exit 0; fi
cd "$(dirname "$0")/.." || exit 0

say() { echo "[cloud-setup] $*"; }

# 1. Node-Pakete (three, puppeteer-core, ffmpeg-static)
if [ ! -d node_modules/three ] || [ ! -d node_modules/ffmpeg-static ]; then
  say "installiere Node-Pakete ..."
  npm ci --no-audit --no-fund >/dev/null 2>&1 || npm install --no-audit --no-fund >/dev/null 2>&1 || say "npm install fehlgeschlagen"
fi

# 2. Sprachausgabe
if ! python3 -c "import edge_tts" >/dev/null 2>&1; then
  say "installiere edge-tts ..."
  python3 -m pip install -q edge-tts >/dev/null 2>&1 || pip install -q edge-tts >/dev/null 2>&1 || say "edge-tts konnte nicht installiert werden"
fi

# 3. Browser mit WebGL (Chrome, Chromium oder Edge)
browser_ok() { node -e "import('./src/render/browser.mjs').then(m=>process.exit(m.findBrowser()?0:1))" >/dev/null 2>&1; }
if ! browser_ok; then
  say "kein Browser gefunden, versuche Installation ..."
  if [ "$(id -u)" = "0" ] && command -v apt-get >/dev/null 2>&1; then
    (apt-get update -qq && apt-get install -y -qq chromium fonts-liberation >/dev/null 2>&1) || (apt-get install -y -qq chromium-browser >/dev/null 2>&1) || true
  fi
  if ! browser_ok; then
    npx --yes @puppeteer/browsers install chrome@stable --path "$HOME/.cache/puppeteer" >/dev/null 2>&1 || true
  fi
fi

# 4. Ergebnis melden
if browser_ok; then
  say "bereit: Browser gefunden."
else
  say "KEIN Browser verfügbar. Rendern in der Sitzung geht nicht. Weg über die GitHub-Action nutzen (docs/WORKFLOW.md)."
fi
python3 -c "import edge_tts" >/dev/null 2>&1 && say "Sprachausgabe (edge-tts) vorhanden." || say "edge-tts fehlt."
exit 0
