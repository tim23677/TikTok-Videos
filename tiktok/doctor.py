"""Systemprüfung: findet fehlende Werkzeuge, nennt den Befehl zur Behebung und prüft Kosten."""
from __future__ import annotations
import importlib.util, json, shutil, subprocess
from pathlib import Path
from . import paths, tts, render, cost_audit

def _ver(cmd):
    try: return subprocess.run(cmd, capture_output=True, text=True, timeout=15).stdout.splitlines()[0][:60]
    except Exception: return ""

def checks() -> list[dict]:
    out = []
    def add(name, ok, detail="", fix="", essential=True):
        out.append({"name": name, "ok": bool(ok), "detail": detail, "fix": fix, "essential": essential})
    add("ffmpeg", shutil.which("ffmpeg"), _ver(["ffmpeg", "-version"]), "ffmpeg installieren (apt install ffmpeg oder Download von ffmpeg.org)")
    if shutil.which("ffmpeg"):
        flt = subprocess.run(["ffmpeg", "-hide_banner", "-filters"], capture_output=True, text=True).stdout
        miss = [f for f in ("ass", "xfade", "sidechaincompress", "loudnorm", "ebur128", "blackdetect", "freezedetect", "silencedetect", "drawtext") if f" {f} " not in flt]
        add("ffmpeg-Filter", not miss, "fehlt: " + ", ".join(miss) if miss else "alle nötigen Filter vorhanden", "ffmpeg mit libass und libfreetype nutzen")
    for mod, pkg in (("piper", "piper-tts"), ("faster_whisper", "faster-whisper"), ("PIL", "pillow"), ("numpy", "numpy"), ("jsonschema", "jsonschema")):
        add(f"Python-Paket {pkg}", importlib.util.find_spec(mod), "", "bash scripts/setup-free-tools.sh")
    inst = tts.installed()
    add("Piper-Stimme (CC0)", bool(inst), ", ".join(inst) or "keine installiert", "bash scripts/setup-free-tools.sh")
    hf = paths.WHISPER_DIR / "hub"
    models = sorted(p.name.split("faster-whisper-")[-1] for p in hf.glob("models--Systran--faster-whisper-*")) if hf.exists() else []
    multi = [m for m in models if not m.endswith(".en")]
    add("Whisper-Modell mehrsprachig", bool(multi), ", ".join(models) or "keines geladen", "bash scripts/setup-free-tools.sh [--whisper medium]")
    if models and not multi:
        add("Whisper nur Englisch", False, "nur .en-Modelle vorhanden, für Deutsch ungeeignet", "bash scripts/setup-free-tools.sh", essential=True)
    av = render.available()
    add("Three.js-Renderer (node, three, playwright)", av["threejs"], "", "bash scripts/setup-free-tools.sh", essential=False)
    add("Blender erreichbar (Port 9876)", av["blender"], "", "bash scripts/blender-xvfb.sh &   (Einrichtung: scripts/blender-cloud-setup.sh)", essential=False)
    add("kino (kinocut, optional)", shutil.which("kino") or (paths.VENV / "bin" / "kino").exists(), _ver([str(paths.VENV / "bin" / "kino"), "--version"]), "bash scripts/setup-free-tools.sh", essential=False)
    add("yt-dlp (Recherche)", shutil.which("yt-dlp"), _ver(["yt-dlp", "--version"]), "uv tool install yt-dlp", essential=False)
    add("Manim (optional)", importlib.util.find_spec("manim"), "braucht Pango-Entwicklungsdateien", "bash scripts/setup-free-tools.sh --with-manim", essential=False)
    engine_ok = av["threejs"] or av["blender"] or av["ffmpeg"]
    add("mindestens eine Render-Engine", engine_ok, "", "")
    return out

def run(costs: bool = False, as_json: bool = False) -> int:
    res = checks()
    if as_json:
        print(json.dumps(res, ensure_ascii=False, indent=1)); return 0 if all(c["ok"] or not c["essential"] for c in res) else 1
    bad = 0
    for c in res:
        tag = "OK     " if c["ok"] else ("FEHLT  " if c["essential"] else "optional")
        print(f"{tag} {c['name']}" + (f": {c['detail']}" if c["detail"] else "") + ("" if c["ok"] or not c["fix"] else f"\n        beheben: {c['fix']}"))
        bad += (not c["ok"]) and c["essential"]
    if costs:
        print(); print(cost_audit.report(paths.ROOT))
        print("Regel: Kostenpflichtige Werkzeuge werden nie automatisch aufgerufen. Der Hook .claude/hooks/block-paid-tools.sh sperrt sie, bis ALLOW_PAID_TOOLS=1 gesetzt ist.")
    print("\nErgebnis:", "alle wichtigen Werkzeuge vorhanden" if not bad else f"{bad} wichtige(s) Werkzeug(e) fehlen")
    return 1 if bad else 0
