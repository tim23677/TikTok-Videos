# Richtet mcp-for-blender unter Windows ein: uv prüfen, Addon installieren, Server in Claude Code eintragen.
# Aufruf aus dem Repo-Ordner in PowerShell: .\scripts\blender-mcp-setup.ps1 [-AddonsDir "C:\Pfad\scripts\addons"]
param([string]$AddonsDir = "")

Write-Host "== System =="
[System.Environment]::OSVersion.VersionString

Write-Host "== Blender-Installationen =="
$roots = @("$env:ProgramFiles\Blender Foundation", "${env:ProgramFiles(x86)}\Blender Foundation")
foreach ($r in $roots) { if (Test-Path $r) { Get-ChildItem $r -Directory | ForEach-Object { $_.FullName } } }

Write-Host "== uv / uvx =="
if (-not (Get-Command uvx -ErrorAction SilentlyContinue)) {
  Write-Host "uvx fehlt."
  if (Get-Command winget -ErrorAction SilentlyContinue) {
    $a = Read-Host "uv mit winget installieren? [j/N]"
    if ($a -eq "j") { winget install --id=astral-sh.uv -e }
  } else {
    $a = Read-Host "uv mit dem offiziellen Installer (astral.sh) installieren? [j/N]"
    if ($a -eq "j") { powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex" }
  }
  # PATH der laufenden Sitzung aus der Registry auffrischen
  $env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")
}
$uvx = Get-Command uvx -ErrorAction SilentlyContinue
if (-not $uvx) { Write-Host "FEHLER: uvx nicht im PATH. Neue PowerShell öffnen und erneut starten."; exit 1 }
Write-Host "uvx: $($uvx.Source)"

Write-Host "== Blender-Addon-Ordner =="
uvx --from mcp-for-blender mcp-for-blender addon-paths

Write-Host "== Addon installieren =="
if ($AddonsDir) { uvx --from mcp-for-blender mcp-for-blender install-addon --addons-dir $AddonsDir }
else { uvx --from mcp-for-blender mcp-for-blender install-addon }
if ($LASTEXITCODE -ne 0) {
  Write-Host "Addon-Installation fehlgeschlagen (Exit $LASTEXITCODE)."
  Write-Host "Fallback: Ordner mit addon-paths prüfen und mit -AddonsDir übergeben,"
  Write-Host "oder in Blender: Edit > Preferences > Add-ons > Install from Disk."
  Write-Host "Blockiert Smart App Control oder die Firewall den Download, die genaue Meldung notieren."
}

Write-Host "== Claude Code =="
if (Get-Command claude -ErrorAction SilentlyContinue) {
  $list = claude mcp list 2>$null
  if ($list -match "^blender:") { Write-Host "Server 'blender' ist schon eingetragen." }
  else { claude mcp add --scope user blender -- $uvx.Source mcp-for-blender }
  claude mcp list
} else { Write-Host "claude CLI nicht gefunden, Server nicht eingetragen." }

Write-Host ""
Write-Host "Weiter in Blender: Addon aktivieren, "MCP for Blender" aktivieren, im N-Panel (Tab "MCP for Blender") "Connect to MCP server" klicken. Siehe tools/blender-mcp-setup.md."
