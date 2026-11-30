#!/usr/bin/env bash
# Richtet die kostenlosen lokalen Produktionswerkzeuge ein: .venv, Piper mit deutschen CC0-Stimmen, Whisper-Modell.
# Ohne Administratorrechte, idempotent. Aufruf:  bash scripts/setup-free-tools.sh [--whisper medium] [--with-manim]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT"
WHISPER=small; MANIM=0
while [ $# -gt 0 ]; do case "$1" in --whisper) WHISPER="$2"; shift 2;; --with-manim) MANIM=1; shift;; *) echo "unbekannt: $1"; exit 2;; esac; done
export PATH="$HOME/.local/bin:$PATH"
say() { printf "\n== %s\n" "$*"; }

say "Python-Umgebung .venv"
if [ ! -x .venv/bin/python ]; then
  if command -v uv >/dev/null 2>&1; then uv venv .venv; else python3 -m venv .venv; fi
fi
hashf=.venv/.free-tools.sha256
if ! sha256sum --check --status "$hashf" 2>/dev/null; then
  rm -f "$hashf"
  if command -v uv >/dev/null 2>&1; then uv pip install -q --python .venv/bin/python -r requirements-free.txt; else .venv/bin/pip install -q -r requirements-free.txt; fi
  sha256sum requirements-free.txt scripts/setup-free-tools.sh > "$hashf"
else echo "Pakete schon aktuell"; fi

say "Deutsche Piper-Stimmen (nur CC0-Datensätze, Lizenz laut MODEL_CARD)"
V="${TIKTOK_VOICE_DIR:-$HOME/.local/share/piper-voices}"; mkdir -p "$V"
for entry in "thorsten/high:de_DE-thorsten-high" "kerstin/medium:de_DE-kerstin-medium"; do
  p=${entry%%:*}; n=${entry##*:}
  for ext in onnx onnx.json; do
    [ -s "$V/$n.$ext" ] || curl -fsSL -m 280 -o "$V/$n.$ext" "https://huggingface.co/rhasspy/piper-voices/resolve/main/de/de_DE/$p/$n.$ext"
  done
  echo "$n: $(du -h "$V/$n.onnx" | cut -f1)"
done

say "Whisper-Modell $WHISPER (mehrsprachig, MIT) vorladen"
.venv/bin/python - "$WHISPER" <<'PY'
import sys
from faster_whisper import WhisperModel
WhisperModel(sys.argv[1], device="cpu", compute_type="int8"); print("Modell bereit:", sys.argv[1])
PY

say "Three.js-Renderer (npm, MIT)"
( cd tools/threejs-renderer && [ -d node_modules/three ] || npm install --no-audit --no-fund 2>&1 | tail -1 )

if [ "$MANIM" = 1 ]; then
  say "Manim (optional, braucht Pango-Entwicklungsdateien im System)"
  .venv/bin/python -m pip install manim 2>&1 | tail -2 || echo "Manim nicht installierbar: libpango1.0-dev und Cairo-Entwicklungsdateien fehlen (Administratorrechte nötig)."
fi
say "fertig. Prüfen mit: .venv/bin/python tiktok.py doctor"
