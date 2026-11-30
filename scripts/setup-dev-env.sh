#!/usr/bin/env bash
# Richtet die lokalen Werkzeuge für die Skills und Plugins dieses Repos ein.
# Idempotent: bereits Vorhandenes wird übersprungen. Keine Keys, keine sudo-Pflicht für den Normalfall.
# Aufruf: bash scripts/setup-dev-env.sh   danach: source scripts/env.sh
set -u
case "$(uname -s)-$(uname -m)" in
  Linux-x86_64) ;;
  *) echo "Dieses Skript lädt Linux-x86_64-Binärdateien (Node, Blender). Unter Windows: powershell -ExecutionPolicy Bypass -File scripts/setup-3d.ps1 (nur die 3D-Pipeline). Abbruch."; exit 1 ;;
esac
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BIN="$HOME/.local/bin"; NODE24="$HOME/.local/node24"; WH="$HOME/.local/share/whisper"
mkdir -p "$BIN" "$WH/models"
export PATH="$BIN:$PATH"
step(){ printf '\n== %s\n' "$*"; }

step "uv"
command -v uv >/dev/null || { curl -LsSf https://astral.sh/uv/install.sh | sh; export PATH="$BIN:$PATH"; }

step "yt-dlp (mit JS-Challenge-Solver) und whisper-ctranslate2"
uv tool install --force "yt-dlp[default]" 2>&1 | tail -1
uv tool install whisper-ctranslate2 2>&1 | tail -1
ln -sf "$BIN/whisper-ctranslate2" "$BIN/whisper"

step "Node 24 (der MakeMyClip-Editor braucht Node ab 24)"
if [ ! -x "$NODE24/bin/node" ]; then
  V=$(curl -sS -m 30 https://nodejs.org/dist/index.json | python3 -c "import json,sys;print([r['version'] for r in json.load(sys.stdin) if r['version'].startswith('v24.')][0])")
  mkdir -p "$NODE24" && curl -sS -L https://nodejs.org/dist/$V/node-$V-linux-x64.tar.xz | tar -xJ -C "$NODE24" --strip-components=1
fi
"$NODE24/bin/node" --version

step "yt-dlp: JS-Runtime eintragen"
mkdir -p "$HOME/.config/yt-dlp"; printf -- "--js-runtimes node:%s/bin/node\n" "$NODE24" > "$HOME/.config/yt-dlp/config"

step "whisper.cpp und Modell base.en"
if [ ! -x "$WH/whisper.cpp/build/bin/whisper-cli" ]; then
  [ -d "$WH/whisper.cpp" ] || git clone -q --depth 1 https://github.com/ggml-org/whisper.cpp.git "$WH/whisper.cpp"
  (cd "$WH/whisper.cpp" && cmake -B build -DCMAKE_BUILD_TYPE=Release >/dev/null && cmake --build build -j"$(nproc)" --config Release 2>&1 | tail -1)
fi
ln -sf "$WH/whisper.cpp/build/bin/whisper-cli" "$BIN/whisper-cli"
[ -s "$WH/models/ggml-base.en.bin" ] || curl -sS -L -o "$WH/models/ggml-base.en.bin" https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin

step "Python-Umgebung (.venv) mit moviepy, edge-tts, requests, kokoro-onnx"
[ -d "$ROOT/.venv" ] || python3 -m venv "$ROOT/.venv"
"$ROOT/.venv/bin/pip" install -q -r "$ROOT/requirements.txt" kokoro-onnx soundfile 2>&1 | grep -vE "notice|WARNING" | tail -2
# HyperFrames sucht kokoro-onnx im System-Python
python3 -m pip install -q kokoro-onnx soundfile 2>&1 | grep -vE "notice|WARNING" | tail -1

step "automated-video-generator (Submodul): Abhängigkeiten und .env ohne Keys"
AVG="$ROOT/tools/automated-video-generator"
[ -f "$AVG/package.json" ] || git -C "$ROOT" submodule update --init tools/automated-video-generator
if [ -f "$AVG/package.json" ]; then
  (cd "$AVG" && npm install --no-audit --no-fund 2>&1 | tail -1)
  [ -f "$AVG/.env" ] || printf 'OPENVERSE_ENABLED=true\nMEDIA_VERIFICATION_ENABLED=false\nPEXELS_API_KEY=\nPIXABAY_API_KEY=\n' > "$AVG/.env"
fi

step "Blender 5.3 (portabel, kostenlos) für die Blender-Skills und blenderwright"
BL="$HOME/.local/blender"
if [ ! -x "$BL/blender-5.3.0-linux-x64/blender" ]; then
  mkdir -p "$BL" && curl -sS -L https://download.blender.org/release/Blender5.3/blender-5.3.0-linux-x64.tar.xz | tar -xJ -C "$BL"
fi
[ -x "$BL/blender-5.3.0-linux-x64/blender" ] && ln -sf "$BL/blender-5.3.0-linux-x64/blender" "$BIN/blender"

step "3D-Pipeline (Three.js, Headless-Browser, ffmpeg-static)"
(cd "$ROOT" && npm install --no-audit --no-fund 2>&1 | tail -1)
command -v chromium >/dev/null || command -v chromium-browser >/dev/null || command -v google-chrome >/dev/null   || echo "Hinweis: Kein Chromium gefunden. Installieren (z. B. apt install chromium) oder BROWSER_PATH setzen. Prüfung: npm run doctor"
python3 -m pip install -q edge-tts 2>&1 | grep -vE "notice|WARNING" | tail -1

step "Umgebungsdatei scripts/env.sh schreiben"
cat > "$ROOT/scripts/env.sh" <<ENV
# Von scripts/setup-dev-env.sh erzeugt. Einlesen mit: source scripts/env.sh
export PATH="$NODE24/bin:$BIN:\$PATH"
export MAKEMYCLIP_FFMPEG_PATH="\$(command -v ffmpeg)"
export MAKEMYCLIP_WHISPER_PATH="$WH/whisper.cpp/build/bin/whisper-cli"
export MAKEMYCLIP_WHISPER_MODEL="$WH/models/ggml-base.en.bin"
export LD_LIBRARY_PATH="$WH/whisper.cpp/build/bin:\${LD_LIBRARY_PATH:-}"
ENV
echo "fertig. Danach: source scripts/env.sh"
