#!/bin/bash
# PreToolUse-Hook: sperrt kostenpflichtige oder kontogebundene Werkzeuge, solange ALLOW_PAID_TOOLS nicht auf 1 steht.
# Gesperrt werden MCP-Werkzeuge bekannter Bezahldienste, sofern ihr Name nicht nach reiner Abfrage klingt (list, get, search, status ...),
# und Bash-Befehle, die deren APIs direkt aufrufen. Exit 2 blockiert den Aufruf und gibt die Meldung an Claude zurück.
# Freigabe nur durch den Nutzer: ALLOW_PAID_TOOLS=1 in der Umgebung der Sitzung.
if [ "${ALLOW_PAID_TOOLS:-}" = "1" ]; then exit 0; fi
PYCODE=$(cat <<'PY'
import json, re, sys
try:
    d = json.load(sys.stdin)
except Exception:
    sys.exit(0)
name = d.get("tool_name", "")
PAID_MCP = re.compile(r"^mcp__(?:plugin_[^_]*_)?(fal|fal-official|fal-ai|elevenlabs|runway|higgsfield|heygen|openart|picsart|comfy|revid|autoclips|videozero|"
                      r"metricool|zapier|composio|hooklayer|vidiq|tini_fish|undetectableai|walter_writes|aip|ai_producer_by_opusclip|hyperframes_by_heygen|"
                      r"transcriptmagic|firecrawl|exa|semrush|botspot)__", re.I)
READ_ONLY = re.compile(r"_(list|get|search|browse|show|estimate|check|status|balance|pricing|whoami|read|query|inspect|recommend|resolve|poll|"
                       r"wait|describe|find|open|view|account|usage|presets)(_|$)", re.I)
PAID_HOSTS = re.compile(r"api\.elevenlabs\.io|fal\.run|queue\.fal\.run|api\.runwayml\.com|api\.dev\.runwayml\.com|api\.heygen\.com|api\.openai\.com|"
                        r"api\.replicate\.com|api\.runpod\.(ai|io)|api\.upload-post\.com|api\.bigmodel\.cn|open\.bigmodel\.cn|api\.eachlabs|api\.ideogram\.ai|"
                        r"api\.apify\.com|hooklayer\.dev", re.I)
msg = None
if PAID_MCP.match(name) and not READ_ONLY.search(name):
    msg = f"Gesperrt: {name} gehört zu einem kostenpflichtigen oder kontogebundenen Dienst."
elif name == "Bash" and PAID_HOSTS.search(json.dumps(d.get("tool_input", {}))):
    msg = "Gesperrt: Der Befehl ruft die API eines kostenpflichtigen Dienstes auf."
if msg:
    print(msg + " Dieses Projekt arbeitet kostenlos und lokal (siehe CLAUDE.md). Nur der Nutzer kann dies freigeben, indem er ALLOW_PAID_TOOLS=1 setzt. Nutze die lokale Alternative (python tiktok.py doctor --costs).", file=sys.stderr)
    sys.exit(2)
PY
)
python3 -I -c "$PYCODE"
