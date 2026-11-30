"""Render-Backends: Three.js (Headless-Chromium), Blender (laufender Blender per MCP-Addon), Stickman (Canvas), FFmpeg-Texttafeln.
Alle Backends schreiben pro Shot nach projects/<projekt>/renders/<shot-id>/f_%04d.png oder renders/<shot-id>.mp4 und
überspringen vorhandene Frames, ein abgebrochener Render lässt sich also mit demselben Aufruf fortsetzen."""
from __future__ import annotations
import json, os, re, shutil, socket, subprocess, sys
from pathlib import Path
from . import paths

PALETTES = [("#00e1ff", "#ff3d81", "#0a0a1a"), ("#ffd400", "#ff6b00", "#101820"), ("#7cff6b", "#00b3a4", "#06130f"),
            ("#c77dff", "#4cc9f0", "#10002b"), ("#ff595e", "#ffca3a", "#1a1a2e")]

def have_node() -> bool: return shutil.which("node") is not None and (paths.THREEJS / "node_modules" / "three").exists()
def blender_up(port: int = 9876) -> bool:
    s = socket.socket(); s.settimeout(1)
    try: return s.connect_ex(("127.0.0.1", port)) == 0
    finally: s.close()

def available() -> dict[str, bool]:
    return {"threejs": have_node(), "stickman": have_node(), "blender": blender_up(), "ffmpeg": shutil.which("ffmpeg") is not None, "repurpose": shutil.which("ffmpeg") is not None}

def frames_needed(shot: dict, fps: int) -> int:
    return max(1, round((shot["duration"] + shot.get("overlap", 0)) * fps))

def count_frames(d: Path) -> int:
    return len(list(d.glob("f_*.png"))) if d.exists() else 0

def purge_bad_frames(d: Path) -> int:
    """Löscht leere oder abgeschnittene PNG-Dateien, damit sie neu gerendert werden."""
    bad = 0
    for f in d.glob("f_*.png"):
        try:
            if f.stat().st_size < 200 or f.read_bytes()[-8:-4] != b"IEND" and f.read_bytes()[-12:-8] != b"IEND":
                f.unlink(); bad += 1
        except OSError:
            bad += 1
    return bad

def render_shot(project, shot: dict, fps: int, engine: str, resolution: tuple[int, int] = (1080, 1920), log=print) -> dict:
    out = project.sub("renders", shot["id"]); out.mkdir(parents=True, exist_ok=True)
    purged = purge_bad_frames(out)
    need = frames_needed(shot, fps)
    if count_frames(out) >= need:
        return {"id": shot["id"], "frames": need, "skipped": True, "purged": purged}
    eng = shot.get("engine", engine)
    if eng in ("threejs", "stickman"):
        _threejs(shot, out, need, fps, resolution, eng)
    elif eng == "blender":
        _blender(shot, out, need, fps, resolution)
    elif eng == "ffmpeg":
        _textcard(shot, project.sub("renders", f"{shot['id']}.mp4"), shot["duration"] + shot.get("overlap", 0), fps, resolution)
        return {"id": shot["id"], "clip": True}
    else:
        raise RuntimeError(f"Unbekannte Engine {eng!r} im Shot {shot['id']}")
    got = count_frames(out)
    if got < need:
        raise RuntimeError(f"Shot {shot['id']}: nur {got} von {need} Frames gerendert")
    return {"id": shot["id"], "frames": got, "purged": purged}

def _threejs(shot, out: Path, frames: int, fps: int, res, eng: str):
    scene = "stickman" if eng == "stickman" else shot.get("template", "particles-title")
    scene_file = paths.THREEJS / "scenes" / f"{scene}.html"
    if not scene_file.exists():
        raise RuntimeError(f"Three.js-Szene fehlt: {scene_file.name}")
    params = dict(shot.get("params", {})); params.setdefault("title", shot.get("text", ""))
    r = subprocess.run(["node", "render.mjs", "--scene", f"scenes/{scene}.html", "--out", str(out), "--frames", str(frames), "--fps", str(fps),
                        "--width", str(res[0]), "--height", str(res[1]), "--params", json.dumps(params, ensure_ascii=False)],
                       cwd=paths.THREEJS, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError("Three.js-Render fehlgeschlagen: " + (r.stderr or r.stdout)[-500:])

def blender_exec(code: str, timeout: int = 7200) -> str:
    s = socket.create_connection(("127.0.0.1", 9876), timeout=10); s.settimeout(timeout)
    s.sendall(json.dumps({"type": "execute_code", "params": {"code": code}}).encode()); buf = b""
    try:
        while True:
            c = s.recv(65536)
            if not c: break
            buf += c
            try: json.loads(buf); break
            except ValueError: continue
    finally: s.close()
    resp = json.loads(buf)
    if resp.get("status") != "success":
        raise RuntimeError("Blender-Fehler: " + str(resp.get("message"))[:800])
    return (resp.get("result") or {}).get("result", "")

def _blender(shot, out: Path, frames: int, fps: int, res):
    if not blender_up():
        raise RuntimeError("Blender nicht erreichbar (Port 9876). Starten: bash scripts/blender-xvfb.sh &")
    params = dict(shot.get("params", {})); params.setdefault("title", shot.get("text", ""))
    code = (f"import sys\nsys.path.insert(0, {str(paths.ROOT)!r})\nimport importlib\nfrom tiktok import blender_lib as L\nimportlib.reload(L)\n"
            f"print(L.render_shot({shot.get('template', 'cinematic')!r}, {params!r}, {str(out)!r}, {frames}, {fps}, {res[0]}, {res[1]}, "
            f"engine={shot.get('quality', 'workbench')!r}))\n")
    blender_exec(code)

def _textcard(shot, out_mp4: Path, dur: float, fps: int, res):
    """Texttafel ohne Grafikkarte: Verlaufshintergrund mit Titel, leichtem Zoom und Einblendung (nur FFmpeg)."""
    from .captions import font_file
    p = shot.get("params", {}); c1, c2, bg = (p.get("color1", "#00e1ff"), p.get("color2", "#ff3d81"), p.get("bg", "#0a0a1a"))
    text = (shot.get("text") or p.get("title") or "").replace("\\", "\\\\").replace(":", "\\:").replace("'", "’").replace("%", "\\%")
    words = text.split(); lines = []; cur = ""
    for w in words:
        if len(cur) + len(w) + 1 > 16 and cur: lines.append(cur); cur = w
        else: cur = (cur + " " + w).strip()
    if cur: lines.append(cur)
    txt = "\n".join(lines).upper()
    tf = Path(str(out_mp4) + ".txt"); tf.write_text(txt, encoding="utf-8")
    ff = font_file().replace(":", "\\:")
    vf = (f"format=yuv420p,drawbox=x=0:y=0:w=iw:h=ih:color={c2}@0.18:t=fill,"
          f"drawtext=fontfile='{ff}':textfile='{tf}':fontsize=96:fontcolor=white:borderw=6:bordercolor=black:line_spacing=18:"
          f"x=(w-text_w)/2:y=(h-text_h)/2-60+30*(1-min(t/0.4\\,1)):alpha=min(t/0.3\\,1)")
    r = subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"gradients=s={res[0]}x{res[1]}:c0={bg}:c1={c1}:x0=0:y0=0:x1={res[0]}:y1={res[1]}:d={dur:.3f}:r={fps}:speed=0.02",
                        "-vf", vf, "-t", f"{dur:.3f}", "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", str(out_mp4)], capture_output=True, text=True)
    tf.unlink(missing_ok=True)
    if r.returncode != 0 or not out_mp4.exists():
        raise RuntimeError("Texttafel fehlgeschlagen: " + r.stderr[-400:])
