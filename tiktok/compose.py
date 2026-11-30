"""Zusammenbau: Shot-Clips mit Übergängen (xfade), Stimme, Musik, Untertitel, Lautheit. Ergebnis ist die fertige MP4."""
from __future__ import annotations
import subprocess
from pathlib import Path
from . import paths

TRANS = {"cut": ("fade", 1 / 30), "fade": ("fade", 0.30), "dip": ("fadeblack", 0.30), "wipe": ("wipeup", 0.30), "iris": ("circleopen", 0.35), "zoom": ("zoomin", 0.35)}

def overlap_for(transition: str) -> float:
    return TRANS.get(transition, TRANS["cut"])[1]

def encode_clip(frames_dir: Path, out: Path, fps: int):
    r = subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", str(fps), "-i", str(frames_dir / "f_%04d.png"), "-c:v", "libx264", "-preset", "veryfast", "-crf", "14", "-pix_fmt", "yuv420p", str(out)],
                       capture_output=True, text=True)
    if r.returncode != 0: raise RuntimeError("Clip-Kodierung fehlgeschlagen: " + r.stderr[-400:])

def clips_for(project, shotlist: dict) -> list[tuple[dict, Path]]:
    fps = shotlist.get("fps", 30); out = []
    cdir = project.sub("renders", "_clips"); cdir.mkdir(exist_ok=True)
    for sh in shotlist["shots"]:
        mp4 = project.sub("renders", f"{sh['id']}.mp4")
        if not mp4.exists():
            d = project.sub("renders", sh["id"])
            mp4 = cdir / f"{sh['id']}.mp4"
            encode_clip(d, mp4, fps)
        out.append((sh, mp4))
    return out

def join(project, shotlist: dict, out: Path) -> Path:
    clips = clips_for(project, shotlist); fps = shotlist.get("fps", 30)
    if len(clips) == 1:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(clips[0][1]), "-c", "copy", str(out)], check=True); return out
    cmd = ["ffmpeg", "-v", "error", "-y"]
    for _, c in clips: cmd += ["-i", str(c)]
    f, last, cum = [], "[0:v]", 0.0
    for i in range(1, len(clips)):
        prev = clips[i - 1][0]
        eff, td = TRANS.get(prev.get("transition", "cut"), TRANS["cut"])
        cum += prev["duration"]
        f.append(f"{last}[{i}:v]xfade=transition={eff}:duration={td:.4f}:offset={cum:.4f}[x{i}]"); last = f"[x{i}]"
    cmd += ["-filter_complex", ";".join(f), "-map", last, "-r", str(fps), "-c:v", "libx264", "-preset", "veryfast", "-crf", "14", "-pix_fmt", "yuv420p", str(out)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0: raise RuntimeError("Übergänge fehlgeschlagen: " + r.stderr[-500:])
    return out

def final(video: Path, voice: Path, out: Path, captions: Path | None = None, music: Path | None = None, lufs: float = -14, tail: float = 0.5, fade: float = 1.0) -> Path:
    cmd = ["bash", str(paths.SCRIPTS / "video" / "assemble.sh"), "--video", str(video), "--voice", str(voice), "--out", str(out), "--lufs", str(lufs), "--tail", str(tail), "--fade-out", str(fade)]
    if captions: cmd += ["--captions", str(captions)]
    if music: cmd += ["--music", str(music)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0: raise RuntimeError("Zusammenbau fehlgeschlagen: " + (r.stderr or r.stdout)[-600:])
    return out
