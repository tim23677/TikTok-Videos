"""Profil E: ein langes Video in mehrere vertikale Shorts mit deutschen Untertiteln umwandeln (lokal, kostenlos).
Ablauf: Transkription (Whisper mehrsprachig), Highlights per Sprachdichte und Hook-Merkmalen, Schnitt, 9:16 mit unscharfem Hintergrund, Untertitel, Lautheit."""
from __future__ import annotations
import json, re, subprocess
from pathlib import Path
from . import stt, captions, paths

HOOK = re.compile(r"\b(warum|wieso|wie|was|wusstest|stell dir|niemand|geheimnis|fehler|wahrheit|vorsicht|achtung|nie|immer)\b|\d|\?", re.I)

def sentences_from_words(words):
    out, cur = [], []
    for w in words:
        cur.append(w)
        if re.search(r"[.!?…]$", w["word"]):
            out.append(cur); cur = []
    if cur: out.append(cur)
    return out

def pick_windows(words, count: int, min_s: float = 20, max_s: float = 55):
    sents = sentences_from_words(words); cands = []
    for i in range(len(sents)):
        for j in range(i, len(sents)):
            t0, t1 = sents[i][0]["start"], sents[j][-1]["end"]; d = t1 - t0
            if d > max_s: break
            if d < min_s: continue
            n = sum(len(s) for s in sents[i:j + 1]); dens = n / d
            first = " ".join(w["word"] for w in sents[i][:12])
            score = (2.0 if HOOK.search(first) else 0) + (1.5 if 2.0 <= dens <= 3.4 else 0) + min(d, 45) / 45 + (0.8 if "?" in first else 0)
            cands.append((score, t0, t1))
    cands.sort(reverse=True); chosen = []
    for s, a, b in cands:
        if all(b <= c or a >= d for _, c, d in chosen): chosen.append((s, a, b))
        if len(chosen) >= count: break
    return sorted(chosen, key=lambda x: x[1])

def run(video: Path, out_dir: Path, count: int = 3, language: str = "de", model: str = "small", log=print) -> list[Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    log("Transkription ...")
    tr = stt.transcribe(video, model, language)
    (out_dir / "transcript.json").write_text(json.dumps(tr, ensure_ascii=False, indent=1), encoding="utf-8")
    wins = pick_windows(tr["words"], count)
    if not wins: raise RuntimeError("Keine geeigneten Abschnitte von 20 bis 55 s gefunden (zu wenig Sprache oder keine Satzenden)")
    outs = []
    probe = json.loads(subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "json", str(video)], capture_output=True, text=True).stdout)["streams"][0]
    portrait = probe["height"] >= probe["width"] * 1.7
    manifest = []
    for k, (score, a, b) in enumerate(wins, 1):
        seg = [w for w in tr["words"] if w["start"] >= a - 0.01 and w["end"] <= b + 0.01]
        tw = [(w["word"], w["start"] - a, w["end"] - a, captions.is_important(w["word"], False)) for w in seg]
        ass = out_dir / f"short_{k:02d}.ass"; captions.write(tw, ass)
        esc = str(ass).replace("\\", "\\\\").replace(":", "\\:").replace("'", "\\'")
        if portrait: vf = "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,fps=30,format=yuv420p,ass='%s'[v]" % esc
        else: vf = ("[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=24:6,setsar=1[bg];[0:v]scale=1080:-2,setsar=1[fg];"
                    "[bg][fg]overlay=(W-w)/2:(H-h)/2,fps=30,format=yuv420p,ass='%s'[v]" % esc)
        out = out_dir / f"short_{k:02d}.mp4"
        r = subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{a:.3f}", "-t", f"{b - a:.3f}", "-i", str(video), "-filter_complex", vf, "-map", "[v]", "-map", "0:a:0",
                            "-af", "loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000", "-c:v", "libx264", "-crf", "18", "-profile:v", "high", "-c:a", "aac", "-b:a", "192k", "-ac", "2", "-movflags", "+faststart", str(out)], capture_output=True, text=True)
        if r.returncode != 0: raise RuntimeError("Schnitt fehlgeschlagen: " + r.stderr[-400:])
        manifest.append({"file": out.name, "start": round(a, 2), "end": round(b, 2), "score": round(score, 2), "text": " ".join(w["word"] for w in seg)[:200]})
        outs.append(out); log(f"  {out.name}: {a:.0f}-{b:.0f} s (Wertung {score:.1f})")
    (out_dir / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    return outs
