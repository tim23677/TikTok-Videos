# Richtet die 3D-Pipeline unter Windows ein (PowerShell). Kein Admin nötig.
# Aufruf im Repo-Ordner:  powershell -ExecutionPolicy Bypass -File scripts\setup-3d.ps1

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)

function Step($t) { Write-Host "`n== $t" -ForegroundColor Cyan }

Step 'Node.js'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw 'Node.js fehlt. Installieren mit: winget install OpenJS.NodeJS.LTS'
}
node --version

Step 'Abhängigkeiten (three, puppeteer-core, ffmpeg-static, ffprobe-static)'
npm install --no-audit --no-fund

Step 'edge-tts für kostenlose Sprachausgabe (optional)'
if (Get-Command py -ErrorAction SilentlyContinue) {
    py -m pip install --user --quiet edge-tts
} elseif (Get-Command python -ErrorAction SilentlyContinue) {
    python -m pip install --user --quiet edge-tts
} else {
    Write-Host 'Python nicht gefunden. Alternative: uv run --with edge-tts python scripts/tts.py ...'
}

Step 'Umgebung prüfen'
node src/render/doctor.mjs
Write-Host "`nFertig. Beispiel rendern: npm run make -- projects/2026-11-30-beispiel-neon-roboter --preview"
