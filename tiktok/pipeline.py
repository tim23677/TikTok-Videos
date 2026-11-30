"""Produktionsstufen: Storyboard, Stimme, Untertitel, Render, Zusammenbau, QA, Export. Jede Stufe ist wiederholbar und setzt fort."""
from __future__ import annotations
import json, math, re, shutil
from datetime import datetime
from pathlib import Path
from . import paths, tts, stt, captions, render, compose, profiles, qa as qamod

TAIL = 0.5
WPS = 2.6   # deutsche Wörter pro Sekunde, nur für die Vorschätzung vor der Stimme
TEMPLATES = {"explainer3d": ["particles-title", "orbit-data"], "threejs": ["particles-title", "orbit-data"], "motion": ["particles-title", "orbit-data"],
             "product": ["product-turntable"], "horror": ["fog-corridor"], "cinematic": ["cinematic", "abstract", "futuristic"],
             "stickman": ["stickman"], "faceless": ["textcards"], "typography": ["textcards"], "ugc": ["textcards"], "ai-video": ["particles-title"]}
BLENDER_TEMPLATES = {"explainer3d": ["science", "abstract"], "threejs": ["abstract"], "motion": ["abstract"], "product": ["product"], "horror": ["horror"],
                     "cinematic": ["cinematic", "futuristic", "storytelling"], "ai-video": ["abstract"]}
ROTATION = ["cut", "wipe", "cut", "fade", "cut", "iris", "cut", "dip"]

def sentences(text: str) -> list[str]:
    t = captions_clean(text)
    return [s.strip() for s in re.split(r"(?<=[.!?…])\s+", t) if s.strip()]

def captions_clean(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()

def key_phrase(sentence: str, maxlen: int = 26) -> str:
    marked = re.findall(r"\*{1,2}([^*]+)\*{1,2}", sentence)
    if marked:
        return marked[0][:maxlen].strip()
    words = [w for w in re.findall(r"[A-Za-zÄÖÜäöüß0-9%]+", sentence) if len(w) > 3 or w.isdigit()]
    best = sorted(words, key=len, reverse=True)[:2]
    ordered = [w for w in words if w in best][:2]
    return " ".join(ordered)[:maxlen] or sentence[:maxlen]

def plan_shots(project, force: bool = False) -> dict:
    """Aus dem Sprechtext eine Shotliste ableiten (Standard-Planung, Claude kann shotlist.json danach von Hand verfeinern)."""
    sl_path = project.sub("shotlist.json")
    if sl_path.exists() and not force:
        cur = project.shotlist()
        if cur.get("shots"):
            return cur
    text = project.spoken_text()
    if not text:
        raise SystemExit("script.md hat keinen Abschnitt '## Sprechtext' mit Inhalt. Skript schreiben, dann erneut starten.")
    target = project["format"]["target_duration_s"]; total_est = max(len(re.findall(r"\S+", text)) / WPS, 1.0)
    sents = sentences(text); groups, cur, cur_w = [], [], 0
    for i, s in enumerate(sents):
        w = len(s.split()); cur.append(s); cur_w += w
        if (i == 0 and w >= 4) or cur_w / WPS >= 3.2 or (cur_w / WPS >= 2.2 and len(cur) >= 2):
            groups.append(cur); cur, cur_w = [], 0
    if cur:
        if groups and sum(len(x.split()) for x in cur) / WPS < 1.5: groups[-1] += cur
        else: groups.append(cur)
    mode = project["mode"]; eng = project["engine"]
    tpl_list = (BLENDER_TEMPLATES if eng == "blender" else TEMPLATES).get(mode, ["particles-title"])
    if eng == "ffmpeg": tpl_list = ["textcards"]
    if eng == "stickman": tpl_list = ["stickman"]
    shots = []
    for i, g in enumerate(groups):
        words = sum(len(x.split()) for x in g); dur = words / WPS
        c1, c2, bg = render.PALETTES[i % len(render.PALETTES)]
        tr = "cut" if i == 0 else ROTATION[i % len(ROTATION)]
        if i == len(groups) - 1: tr = "cut"
        shots.append({"id": f"s{i + 1:02d}", "start": 0, "duration": round(dur, 3), "engine": eng, "template": tpl_list[i % len(tpl_list)],
                      "text": key_phrase(g[0]), "narration": " ".join(g), "transition": tr, "overlap": 0,
                      "params": {"title": key_phrase(g[0]), "color1": c1, "color2": c2, "bg": bg, "seed": i + 1}, "notes": ""})
    sl = {"fps": 30, "target_duration_s": target, "estimated_total_s": round(total_est, 2), "shots": shots}
    _retime(sl, sum(s["duration"] for s in shots))
    project.save_shotlist(sl)
    (project.sub("storyboard.md")).write_text(storyboard_md(project, sl), encoding="utf-8")
    return sl

def _retime(sl: dict, total: float):
    """Dauern auf die Gesamtlänge skalieren, auf ganze Frames runden, Überlappung (Übergang) und Startzeit setzen."""
    fps = sl.get("fps", 30); shots = sl["shots"]; cur = sum(s["duration"] for s in shots) or 1
    frames = [max(round(s["duration"] * total / cur * fps), 6) for s in shots]
    diff = round(total * fps) - sum(frames); frames[frames.index(max(frames))] += diff
    t = 0.0
    for s, n in zip(shots, frames):
        s["duration"] = n / fps; s["start"] = round(t, 4); t += n / fps
    for i, s in enumerate(shots):
        s["overlap"] = round(compose.overlap_for(s.get("transition", "cut")), 4) if i < len(shots) - 1 else 0
    sl["total_s"] = round(t, 3)

def storyboard_md(project, sl: dict) -> str:
    L = [f"# Storyboard: {project['title']}", "", f"Modus {project['mode']}, Profil {project['profile']}, Engine {project['engine']}. Gesamtlänge {sl.get('total_s', sl.get('estimated_total_s'))} s.", "",
         "| Shot | Zeit | Engine und Vorlage | Bildtext | Übergang | Sprechtext |", "|---|---|---|---|---|---|"]
    for s in sl["shots"]:
        L.append(f"| {s['id']} | {s['start']:.1f} bis {s['start'] + s['duration']:.1f} s | {s['engine']} / {s['template']} | {s['text']} | {s['transition']} | {s['narration'][:90]} |")
    return "\n".join(L) + "\n"

def stage_voiceover(project, force: bool = False, log=print) -> dict:
    wav = project.sub("audio", "voice.wav"); words = project.sub("audio", "words.json"); meta = project.sub("audio", "voice.json")
    text = project.spoken_text()
    if not text: raise SystemExit("Kein Sprechtext in script.md")
    if wav.exists() and words.exists() and not force:
        return json.loads(meta.read_text())
    v = project["voice"]
    if v["engine"] != "piper":
        raise SystemExit(f"Stimme {v['engine']!r} wird von dieser Stufe nicht automatisch erzeugt. Eigene Datei als audio/voice.wav ablegen oder auf piper stellen (kostenlos).")
    dur = tts.synthesize(text, wav, v["model"], v.get("length_scale", 1.0))
    log(f"Stimme: {dur:.1f} s mit {v['model']}")
    tr = stt.transcribe(wav, project["stt"]["model"], project["stt"]["language"])
    words.write_text(json.dumps(tr, ensure_ascii=False, indent=1), encoding="utf-8")
    m = {"duration": dur, "voice": v["model"], "stt_model": tr["model"], "language": tr["language"], "words": len(tr["words"])}
    meta.write_text(json.dumps(m, indent=1)); project.log(f"Stimme erzeugt: {dur:.1f} s, {len(tr['words'])} Wörter erkannt ({tr['model']})")
    return m

def stage_subtitles(project, force: bool = False) -> int:
    out = project.sub("subtitles", "captions.ass")
    if not project["subtitles"]["enabled"]: return 0
    if out.exists() and not force: return out.read_text(encoding="utf-8").count("\nDialogue:")
    tr = json.loads(project.sub("audio", "words.json").read_text(encoding="utf-8"))
    words, marks = captions.parse_markup(project.spoken_text())
    al = stt.align(words, tr["words"])
    tw = [(w, a, b, captions.is_important(w, m)) for (w, a, b), m in zip(al, marks)]
    s = project["subtitles"]
    n = captions.write(tw, out, font=s.get("font", "DejaVu Sans"), size=s.get("size", 80))
    project.log(f"Untertitel erzeugt: {n} Einblendungen")
    return n

def fit_to_voice(project) -> dict:
    sl = plan_shots(project)
    d = json.loads(project.sub("audio", "voice.json").read_text())["duration"]
    _retime(sl, d + TAIL)
    project.save_shotlist(sl)
    project.sub("storyboard.md").write_text(storyboard_md(project, sl), encoding="utf-8")
    return sl

def stage_render(project, only: list[str] | None = None, log=print) -> dict:
    sl = fit_to_voice(project); fps = sl["fps"]; avail = render.available()
    done = 0; failed = []
    for sh in sl["shots"]:
        if only and sh["id"] not in only: continue
        eng = sh.get("engine", project["engine"])
        try:
            if not avail.get(eng): raise RuntimeError(f"Engine {eng} nicht verfügbar")
            r = render.render_shot(project, sh, fps, project["engine"]); done += 1
            log(f"  {sh['id']} {eng}/{sh['template']}: " + ("übersprungen (vorhanden)" if r.get("skipped") else "gerendert"))
        except Exception as e:
            failed.append((sh["id"], str(e))); project.log(f"Render {sh['id']} fehlgeschlagen: {e}"); log(f"  {sh['id']} FEHLER: {e}")
    project.data["render"].update({"shots_total": len(sl["shots"]), "shots_done": len(sl["shots"]) - len(failed)})
    project.save()
    return {"done": done, "failed": failed}

def stage_assemble(project, log=print) -> Path:
    sl = fit_to_voice(project)
    joined = project.sub("renders", "joined.mp4"); final = project.sub("renders", "final.mp4")
    compose.join(project, sl, joined)
    caps = project.sub("subtitles", "captions.ass") if project["subtitles"]["enabled"] else None
    music = None
    if project["music"]:
        m = Path(project["music"]); music = m if m.is_absolute() else project.path / m
        if not music.exists(): music = paths.ROOT / project["music"]
    compose.final(joined, project.sub("audio", "voice.wav"), final, captions=caps, music=music, tail=TAIL)
    project.log(f"Zusammengebaut: {final.name}")
    return final

def stage_qa(project, deep: bool = True, log=print) -> dict:
    final = project.sub("renders", "final.mp4")
    if not final.exists(): raise SystemExit("Kein finales Video. Erst render ausführen.")
    q = qamod.QA(final, project=project, target_s=project.shotlist().get("total_s", project["format"]["target_duration_s"]) if project.sub("shotlist.json").exists() else project["format"]["target_duration_s"],
                 language=project["language"], stt_model=project["stt"]["model"], captions=project.sub("subtitles", "captions.ass") if project["subtitles"]["enabled"] else None,
                 script_text=captions_strip(project.spoken_text()), subtitles_enabled=project["subtitles"]["enabled"], threshold=project["quality"]["threshold"])
    res = q.run(deep=deep)
    project.sub("renders", "qa.json").write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    project.sub("qa-report.md").write_text(qamod.report_md(res, project["title"]), encoding="utf-8")
    project.data["quality"].update({"status": "passed" if res["passed"] else "failed", "score": res["score"], "checked_at": datetime.now().isoformat(timespec="seconds")})
    project.stage("qa", "done" if res["passed"] else "failed")
    project.log(f"QA: {res['score']} Punkte, {'bestanden' if res['passed'] else 'nicht bestanden'}; Korrekturen vorgeschlagen: {', '.join(res['fixes']) or 'keine'}")
    return res

def captions_strip(text: str) -> str:
    return tts.strip_markup(text)

def stage_export(project, force: bool = False) -> Path:
    if project["quality"]["status"] != "passed" and not force:
        raise SystemExit(f"QA nicht bestanden (Punktzahl {project['quality']['score']}). Korrigieren mit: python tiktok.py qa {project.name} --fix   (oder --force zum Exportieren trotzdem)")
    paths.OUTPUT.mkdir(exist_ok=True)
    out = paths.OUTPUT / f"{project.name}.mp4"
    shutil.copy2(project.sub("renders", "final.mp4"), out)
    shutil.copy2(project.sub("qa-report.md"), paths.OUTPUT / f"{project.name}.qa-report.md")
    project.data["output"] = str(out.relative_to(paths.ROOT)); project.stage("export", "done")
    project.log(f"Export: {out.name}" + (" (erzwungen)" if force and project["quality"]["status"] != "passed" else ""))
    return out
