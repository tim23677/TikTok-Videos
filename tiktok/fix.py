"""Automatische Fehlerbehebung nach der QA. Jede Korrektur ist gezielt, es wird nie das ganze Projekt neu gerendert."""
from __future__ import annotations
import json, re, shutil, subprocess
from pathlib import Path
from . import pipeline, render, qa as qamod

def _ff(args: list[str]):
    r = subprocess.run(["ffmpeg", "-v", "error", "-y"] + args, capture_output=True, text=True)
    if r.returncode != 0: raise RuntimeError(r.stderr[-400:])

def normalize(project):
    f = project.sub("renders", "final.mp4"); tmp = project.sub("renders", "final.fix.mp4")
    _ff(["-i", str(f), "-vf", "scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,setsar=1,fps=30,format=yuv420p",
         "-c:v", "libx264", "-crf", "18", "-profile:v", "high", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", str(tmp)])
    tmp.replace(f); return "Format auf 1080x1920, 30 fps, H.264 normalisiert"

def loudnorm(project):
    f = project.sub("renders", "final.mp4"); tmp = project.sub("renders", "final.fix.mp4")
    _ff(["-i", str(f), "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", str(tmp)])
    tmp.replace(f); return "Lautheit auf -14 LUFS normalisiert"

def captions(project):
    pipeline.stage_subtitles(project, force=True); pipeline.stage_assemble(project); return "Untertitel neu erzeugt und Video neu zusammengesetzt"

def reassemble(project):
    pipeline.stage_assemble(project); return "Video aus den vorhandenen Bausteinen neu zusammengesetzt"

def resync(project):
    # Stimme und Bildlänge neu abgleichen: Shotdauern auf die Stimme anpassen, dann zusammensetzen
    pipeline.fit_to_voice(project); pipeline.stage_assemble(project); return "Shotdauern an die Stimme angepasst und neu zusammengesetzt"

FALLBACK = {"blender": "threejs", "threejs": "ffmpeg", "stickman": "ffmpeg"}

def affected_shots(project, res: dict) -> list[str]:
    """Findet Shots mit fehlenden Frames oder mit Schwarzbild- und Standbild-Zeiten im Video."""
    ids = set()
    sl = project.shotlist()
    for c in res["checks"]:
        if c["id"] == "media" and c["status"] != "ok":
            for m in re.findall(r"(s\d+):", c["detail"]): ids.add(m)
    for key in ("black", "freeze"):
        for t in res.get("extra", {}).get(key, []):
            for s in sl["shots"]:
                if s["start"] - 0.05 <= t < s["start"] + s["duration"] + 0.05: ids.add(s["id"])
    return sorted(ids)

def rerender_scene(project, res: dict, log=print):
    ids = affected_shots(project, res) or []
    if not ids: return "keine betroffene Szene eindeutig bestimmbar, nichts neu gerendert"
    msgs = []
    for sid in ids:
        d = project.sub("renders", sid); clip = project.sub("renders", f"{sid}.mp4")
        shutil.rmtree(d, ignore_errors=True); clip.unlink(missing_ok=True)
        (project.sub("renders", "_clips", f"{sid}.mp4")).unlink(missing_ok=True)
        sl = project.shotlist(); sh = next(s for s in sl["shots"] if s["id"] == sid)
        try:
            render.render_shot(project, sh, sl["fps"], project["engine"]); msgs.append(f"{sid} neu gerendert ({sh['engine']})")
        except Exception as e:
            alt = FALLBACK.get(sh.get("engine", project["engine"]))
            if not alt: msgs.append(f"{sid}: Neurender fehlgeschlagen ({e}), keine Ausweichmethode"); continue
            sh["engine"] = alt; sh["template"] = {"threejs": "particles-title", "ffmpeg": "textcards"}[alt]; project.save_shotlist(sl)
            render.render_shot(project, sh, sl["fps"], project["engine"]); msgs.append(f"{sid}: Ausweichmethode {alt} verwendet ({e})")
    pipeline.stage_assemble(project)
    return "; ".join(msgs)

ACTIONS = {"normalize": normalize, "loudnorm": loudnorm, "captions": captions, "reassemble": reassemble, "resync": resync}

def run(project, max_rounds: int = 3, log=print) -> dict:
    res = pipeline.stage_qa(project)
    for rnd in range(1, max_rounds + 1):
        fixes = res["fixes"]
        if res["passed"] and res["score"] >= 98: break
        if not fixes:
            log("Keine automatisch behebbaren Befunde mehr."); break
        log(f"Korrekturrunde {rnd}: {', '.join(fixes)}")
        # Reihenfolge: erst Inhalt, dann Format, dann Lautheit
        order = ["rerender_scene", "resync", "captions", "reassemble", "normalize", "loudnorm"]
        did = []
        for fx in [f for f in order if f in fixes]:
            try:
                msg = rerender_scene(project, res, log) if fx == "rerender_scene" else ACTIONS[fx](project)
                did.append(msg); project.log(f"Auto-Korrektur {fx}: {msg}"); log(f"  {fx}: {msg}")
            except Exception as e:
                project.log(f"Auto-Korrektur {fx} fehlgeschlagen: {e}"); log(f"  {fx} FEHLER: {e}")
        if not did: break
        new = pipeline.stage_qa(project)
        improved = new["score"] > res["score"] + 0.05
        res = new
        if not improved:
            log("Keine Verbesserung durch die Korrekturen, Abbruch."); break
    return res
