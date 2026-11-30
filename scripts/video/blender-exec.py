#!/usr/bin/env python3
"""Führt ein Python-Skript im laufenden Blender aus (MCP-Addon, Port 9876).

Aufruf:  python3 scripts/video/blender-exec.py szene.py [--timeout 7200]
         python3 scripts/video/blender-exec.py --inline "print(1+1)"

Wichtig: Der Aufruf blockiert, bis Blender fertig ist. Ein Render-Skript gehört deshalb in einen
Hintergrundauftrag. Läuft die Zeitüberschreitung ab, rendert Blender trotzdem weiter. Den Fortschritt
sieht man an den Frame-Dateien im Ausgabeordner. Neue Befehle warten, bis der Render fertig ist.
"""
import argparse, json, socket, sys

ap = argparse.ArgumentParser()
ap.add_argument("script", nargs="?", help="Python-Datei, die in Blender laufen soll")
ap.add_argument("--inline", help="Python-Code direkt übergeben")
ap.add_argument("--timeout", type=int, default=7200, help="Sekunden, Standard 7200")
ap.add_argument("--host", default="127.0.0.1")
ap.add_argument("--port", type=int, default=9876)
a = ap.parse_args()
if not a.script and not a.inline:
    ap.error("Skriptdatei oder --inline angeben")
code = a.inline if a.inline else open(a.script, encoding="utf-8").read()

try:
    s = socket.create_connection((a.host, a.port), timeout=10)
except OSError as e:
    sys.exit(f"Blender nicht erreichbar auf {a.host}:{a.port} ({e}). Starten: bash scripts/blender-xvfb.sh &")
s.settimeout(a.timeout)
s.sendall(json.dumps({"type": "execute_code", "params": {"code": code}}).encode())
buf = b""
try:
    while True:
        chunk = s.recv(65536)
        if not chunk:
            break
        buf += chunk
        try:
            resp = json.loads(buf)
            break
        except ValueError:
            continue
    else:
        resp = None
except socket.timeout:
    sys.exit(f"Zeitüberschreitung nach {a.timeout} s. Blender arbeitet vermutlich weiter, Fortschritt an den Ausgabedateien prüfen.")
finally:
    s.close()
try:
    resp = json.loads(buf)
except ValueError:
    sys.exit("Antwort von Blender unlesbar: " + buf[:300].decode("utf-8", "replace"))
if resp.get("status") != "success":
    sys.exit("Fehler aus Blender: " + str(resp.get("message") or resp)[:2000])
res = resp.get("result", {})
print((res.get("result") if isinstance(res, dict) else res) or "", end="")
