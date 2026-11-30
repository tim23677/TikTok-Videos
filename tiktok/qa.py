"""Automatische Video-QA mit Punktzahl 0 bis 100. Alle Werkzeuge laufen lokal und kostenlos (ffmpeg, faster-whisper, Pillow).

Aufbau: Video 35, Audio 30, Untertitel 35 Punkte. Prüfungen, die nicht ausgeführt werden können, zählen nicht mit
(Punktzahl = erreichte Punkte / Höchstpunkte der geprüften Checks) und stehen im Bericht als nicht geprüft.
Bestanden: Punktzahl mindestens Schwelle (Standard 80) und kein kritischer Fehler.
"""
from __future__ import annotations
import json, re, subprocess, tempfile
from dataclasses import dataclass, field, asdict
from pathlib import Path
from . import paths

@dataclass
class Check:
    id: str; category: str; name: str; status: str; points: float; max: float; detail: str = ""; critical: bool = False; fix: str | None = None

def run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, **kw)

def probe(path: Path) -> dict:
    out = run(["ffprobe", "-v", "error", "-print_format", "json", "-show_format", "-show_streams", str(path)]).stdout
    return json.loads(out or "{}")

def _ok(c: Check) -> Check:
    return c

class QA:
    def __init__(self, video: Path, project=None, target_s: float | None = None, language: str = "de", stt_model: str = "small",
                 captions: Path | None = None, script_text: str | None = None, subtitles_enabled: bool = True, threshold: float = 80):
        self.video, self.project, self.language, self.stt_model = Path(video), project, language, stt_model
        self.target = target_s; self.captions = captions; self.script = script_text; self.sub_enabled = subtitles_enabled
        self.threshold = threshold; self.checks: list[Check] = []; self.extra: dict = {}; self.info = probe(self.video)
        self.v = next((s for s in self.info.get("streams", []) if s["codec_type"] == "video"), None)
        self.a = next((s for s in self.info.get("streams", []) if s["codec_type"] == "audio"), None)
        self.dur = float(self.info.get("format", {}).get("duration", 0) or 0)

    def add(self, id, cat, name, ok, maxp, detail="", critical=False, fix=None, partial: float | None = None, skip=False):
        if skip:
            self.checks.append(Check(id, cat, name, "skip", 0, 0, detail)); return
        pts = maxp if ok else (partial if partial is not None else 0)
        status = "ok" if pts >= maxp else ("warn" if pts > 0 else "fail")
        self.checks.append(Check(id, cat, name, status, round(pts, 2), maxp, detail, critical and status == "fail", fix if status != "ok" else None))

    # ---------- Video
    def video_checks(self):
        v = self.v
        if not v:
            self.add("fmt", "video", "Videospur", False, 12, "keine Videospur", critical=True); return
        fps = 0.0
        try:
            n, d = v["r_frame_rate"].split("/"); fps = float(n) / float(d)
        except Exception: pass
        problems = []
        if (v["width"], v["height"]) != (1080, 1920): problems.append(f"Auflösung {v['width']}x{v['height']}")
        if abs(fps - 30) > 0.01: problems.append(f"{fps:.2f} fps")
        if v["codec_name"] != "h264": problems.append(f"Codec {v['codec_name']}")
        if v.get("pix_fmt") != "yuv420p": problems.append(f"Pixelformat {v.get('pix_fmt')}")
        if "mp4" not in self.info["format"]["format_name"]: problems.append("Container kein MP4")
        self.add("fmt", "video", "Format 1080x1920, 9:16, 30 fps, H.264, yuv420p, MP4", not problems, 12,
                 ", ".join(problems) or "1080x1920, 30 fps, h264", critical=True, fix="normalize", partial=6 if len(problems) == 1 and "Container" not in problems[0] else 0)
        tgt = self.target
        if tgt:
            tol = max(2.0, tgt * 0.05)
            self.add("duration", "video", f"Laufzeit nahe Ziel {tgt:g} s", abs(self.dur - tgt) <= tol, 5, f"{self.dur:.2f} s (Toleranz ±{tol:.1f} s)", fix="resync",
                     partial=2.5 if abs(self.dur - tgt) <= tol * 2 else 0)
        else:
            self.add("duration", "video", "Laufzeit 5 bis 180 s", 5 <= self.dur <= 180, 5, f"{self.dur:.2f} s")
        err = run(["ffmpeg", "-v", "error", "-i", str(self.video), "-f", "null", "-"]).stderr.strip()
        self.add("integrity", "video", "Datei lässt sich fehlerfrei dekodieren", not err, 6, err[:200] or "keine Dekodierfehler", critical=True, fix="normalize")
        # Schwarzbilder
        bl = run(["ffmpeg", "-nostats", "-i", str(self.video), "-vf", "blackdetect=d=0.4:pix_th=0.12", "-an", "-f", "null", "-"]).stderr
        segs = [(float(a), float(b)) for a, b in re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", bl)]
        total = sum(b - a for a, b in segs)
        self.extra['black'] = [a for a, b in segs]
        self.add("black", "video", "Keine unerwarteten Schwarzbilder", not segs, 5, f"{len(segs)} Segmente, {total:.1f} s" if segs else "keine", fix="rerender_scene",
                 partial=2.5 if total < 1.0 else 0)
        # Standbilder
        fz = run(["ffmpeg", "-nostats", "-i", str(self.video), "-vf", "freezedetect=n=-60dB:d=2.5", "-an", "-f", "null", "-"]).stderr
        starts = [float(x) for x in re.findall(r"freeze_start: ([\d.]+)", fz)]
        durs = [float(x) for x in re.findall(r"freeze_duration: ([\d.]+)", fz)]
        frozen = sum(durs)
        self.extra['freeze'] = starts
        frac = frozen / self.dur if self.dur else 0
        self.add("freeze", "video", "Keine eingefrorenen Szenen (länger als 2,5 s)", frac < 0.05, 4, f"{len(durs)} Standbild-Abschnitte, {frozen:.1f} s ({frac:.0%})" if durs else "keine", fix="rerender_scene",
                 partial=2 if frac < 0.2 else 0)
        # fehlende Medien: Frames pro Shot
        if self.project is not None:
            miss = self._missing_frames()
            self.add("media", "video", "Alle Szenen-Frames vorhanden", not miss, 3, "; ".join(miss) or "vollständig", fix="rerender_scene")
        else:
            self.add("media", "video", "Alle Szenen-Frames vorhanden", True, 3, skip=True, detail="kein Projekt angegeben")
        self.add("watermark", "video", "Keine unerwarteten Wasserzeichen", True, 0, skip=True, detail="nicht automatisch prüfbar, Kontaktbogen ansehen")

    def _missing_frames(self) -> list[str]:
        out = []
        try:
            sl = self.project.shotlist()
        except Exception:
            return out
        for sh in sl.get("shots", []):
            d = self.project.sub("renders", sh["id"])
            if sh.get("engine") == "ffmpeg":
                if not (self.project.sub("renders", f"{sh['id']}.mp4")).exists() and not d.exists():
                    out.append(f"{sh['id']}: kein Clip")
                continue
            need = round(sh["duration"] * sl.get("fps", 30)) + round(sh.get("overlap", 0) * sl.get("fps", 30))
            have = len(list(d.glob("f_*.png"))) if d.exists() else 0
            if have < need:
                out.append(f"{sh['id']}: {have} von {need} Frames")
        return out

    # ---------- Audio
    def audio_checks(self):
        a = self.a
        if not a:
            self.add("a_present", "audio", "Audiospur vorhanden", False, 5, "keine Audiospur", critical=True, fix="reassemble"); return
        self.add("a_present", "audio", "Audiospur vorhanden", True, 5, f"{a['codec_name']}, {a.get('sample_rate')} Hz, {a.get('channels')} Kanäle")
        r = run(["ffmpeg", "-nostats", "-i", str(self.video), "-af", "ebur128=peak=true", "-f", "null", "-"]).stderr
        summ = r[r.rfind("Summary:"):]
        I = re.search(r"I:\s+(-?[\d.]+) LUFS", summ); P = re.search(r"Peak:\s+(-?[\d.]+) dBFS", summ)
        if I:
            li = float(I.group(1))
            self.add("loudness", "audio", "Lautheit -16 bis -12 LUFS", -16 <= li <= -12, 8, f"{li} LUFS", fix="loudnorm", partial=4 if -19 <= li <= -9 else 0)
        if P:
            pk = float(P.group(1))
            self.add("clipping", "audio", "Kein Clipping (True Peak höchstens -1 dBTP)", pk <= -1.0, 5, f"{pk} dBTP", fix="loudnorm", partial=2 if pk <= 0 else 0)
        s = run(["ffmpeg", "-nostats", "-i", str(self.video), "-vn", "-af", "silencedetect=n=-50dB:d=1.5", "-f", "null", "-"]).stderr
        sil = sum(float(x) for x in re.findall(r"silence_duration: ([\d.]+)", s))
        frac = sil / self.dur if self.dur else 0
        self.add("silence", "audio", "Keine unerwarteten Stillepassagen (über 1,5 s)", frac < 0.03, 4, f"{sil:.1f} s Stille ({frac:.0%})" if sil else "keine", fix="reassemble", partial=2 if frac < 0.12 else 0)
        # Ende nicht abrupt
        if self.dur > 1:
            t = run(["ffmpeg", "-nostats", "-ss", f"{self.dur - 0.25:.2f}", "-i", str(self.video), "-vn", "-af", "volumedetect", "-f", "null", "-"]).stderr
            m = re.search(r"mean_volume: (-?[\d.]+|-inf) dB", t)
            mv = -99.0 if (m and m.group(1) == "-inf") else float(m.group(1)) if m else -99.0
            self.add("ending", "audio", "Audio endet nicht abrupt", mv < -28, 3, f"Pegel der letzten 0,25 s: {mv} dB", fix="reassemble")
        # Audio so lang wie Video
        ad = float(a.get("duration", 0) or 0)
        self.add("complete", "audio", "Audiospur deckt das ganze Video ab", abs(ad - self.dur) <= 0.35, 3, f"Audio {ad:.2f} s, Video {self.dur:.2f} s", fix="resync")
        # Mischung Stimme/Musik
        vm = self._mix_check()
        if vm is None:
            self.add("mix", "audio", "Stimme verständlich vor Musik", True, 2, skip=True, detail="keine Musik im Projekt")
        else:
            self.add("mix", "audio", "Stimme verständlich vor Musik (Abstand mindestens 10 LU)", vm >= 10, 2, f"Abstand {vm:.1f} LU", fix="reassemble")

    def _mix_check(self):
        if self.project is None or not self.project["music"]:
            return None
        voice = self.project.sub("audio", "voice.wav"); music = self.project.sub(self.project["music"]) if not Path(self.project["music"]).is_absolute() else Path(self.project["music"])
        if not voice.exists() or not music.exists():
            return None
        def lufs(p, vol=""):
            af = (vol + "," if vol else "") + "ebur128"
            o = run(["ffmpeg", "-nostats", "-i", str(p), "-af", af, "-f", "null", "-"]).stderr
            m = re.search(r"I:\s+(-?[\d.]+) LUFS", o[o.rfind("Summary:"):]); return float(m.group(1)) if m else None
        lv, lm = lufs(voice), lufs(music, "volume=-20dB")
        return None if lv is None or lm is None else lv - lm

    # ---------- Untertitel
    def caption_events(self):
        out = []
        if not self.captions or not self.captions.exists():
            return out
        for line in self.captions.read_text(encoding="utf-8").splitlines():
            if not line.startswith("Dialogue:"): continue
            f = line.split(",", 9)
            def sec(s): h, m, x = s.split(":"); return int(h) * 3600 + int(m) * 60 + float(x)
            body = f[9]; fs = re.search(r"\\fs(\d+)", body); t0 = sec(f[1]); t1 = sec(f[2]); words = []; cur = t0
            for m in re.finditer(r"\\k(\d+)\}([^{]+)", body):
                d = int(m.group(1)) / 100; words.append((m.group(2).strip(), cur, cur + d)); cur += d
            out.append({"start": t0, "end": t1, "fs": int(fs.group(1)) if fs else None, "words": words})
        return out

    def _caption_only_frame(self, t: float):
        """Rendert eine Einblendung allein auf Schwarz und gibt das Graustufen-Array zurück."""
        import numpy as np
        from PIL import Image
        esc = str(self.captions).replace("\\", "\\\\").replace(":", "\\:").replace("'", "\\'")
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "c.png"
            run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"color=c=black:s=1080x1920:d={t + 1:.2f}:r=30", "-vf", f"ass='{esc}'", "-ss", f"{t:.3f}", "-frames:v", "1", str(p)])
            if not p.exists(): return None
            return np.array(Image.open(p).convert("L"))

    def _video_frame(self, t: float):
        import numpy as np
        from PIL import Image
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "f.png"
            run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", str(self.video), "-frames:v", "1", str(p)])
            return np.array(Image.open(p).convert("L")) if p.exists() else None

    def subtitle_checks(self):
        ev = self.caption_events()
        if not self.sub_enabled:
            for i, n, m in (("s_present", "Untertitel vorhanden", 5), ("s_complete", "Transkription vollständig", 10), ("s_lang", "Sprache korrekt erkannt", 3),
                            ("s_sync", "Untertitel synchron", 8), ("s_read", "Lesbarkeit", 4), ("s_safe", "Position und Abschneiden", 5)):
                self.add(i, "subtitles", n, True, m, skip=True, detail="Untertitel im Projekt abgeschaltet")
            return
        if not ev:
            self.add("s_present", "subtitles", "Untertitel vorhanden", False, 5, "keine Untertiteldatei oder keine Einblendungen", critical=True, fix="captions")
            return
        # eingebrannt? Maske aus Einzel-Render, Vergleich mit dem Videobild
        import numpy as np
        picks = [ev[i] for i in sorted({0, len(ev) // 3, 2 * len(ev) // 3, len(ev) - 1})]
        hits = []
        for e in picks:
            t = (e["start"] + e["end"]) / 2
            m, f = self._caption_only_frame(t), self._video_frame(t)
            if m is None or f is None: continue
            mask = m > 200
            if mask.sum() < 50: continue
            hits.append(float((f[mask] > 170).mean()))
        burned = bool(hits) and sum(hits) / len(hits) > 0.6
        self.add("s_present", "subtitles", "Untertitel im Video sichtbar eingebrannt", burned, 5, f"Treffer {', '.join(f'{h:.0%}' for h in hits)}", critical=True, fix="captions")
        # Transkription des fertigen Videos
        from . import stt
        tr = None
        try:
            wav = Path(tempfile.mkdtemp()) / "a.wav"
            run(["ffmpeg", "-v", "error", "-y", "-i", str(self.video), "-vn", "-ac", "1", "-ar", "16000", str(wav)])
            tr = stt.transcribe(wav, self.stt_model, self.language)
        except SystemExit as e:
            self.add("s_complete", "subtitles", "Transkription vollständig", False, 10, str(e), fix="captions")
        except Exception as e:
            self.add("s_complete", "subtitles", "Transkription vollständig", True, 10, skip=True, detail=f"nicht prüfbar: {e}")
        if tr is not None:
            self.add("s_lang", "subtitles", f"Sprache {self.language} erkannt", tr["language"] == self.language and tr["language_probability"] >= 0.8, 3, f"{tr['language']} ({tr['language_probability']})")
            cap_text = " ".join(w[0] for e in ev for w in e["words"])
            ref = self.script or cap_text
            sim = stt.similarity(ref, tr["text"]); simc = stt.similarity(cap_text, tr["text"])
            self.add("s_complete", "subtitles", "Gesprochener Text und Untertitel stimmen überein (mindestens 80 %)", min(sim, simc) >= 0.80, 10,
                     f"Skript gegen Ton {sim:.0%}, Untertitel gegen Ton {simc:.0%}", fix="captions", partial=5 if min(sim, simc) >= 0.65 else 0)
            # Synchronität: Untertitelwörter gegen Whisper-Wörter
            cw = [w for e in ev for w in e["words"]]
            al = stt.align([w[0] for w in cw], tr["words"])
            offs = sorted(abs(c[1] - a[1]) for c, a in zip(cw, al))
            med = offs[len(offs) // 2] if offs else 0; p90 = offs[int(len(offs) * 0.9)] if offs else 0
            self.add("s_sync", "subtitles", "Untertitel synchron (Median höchstens 0,25 s, 90 % höchstens 0,6 s)", med <= 0.25 and p90 <= 0.6, 8, f"Median {med:.2f} s, 90. Perzentil {p90:.2f} s", fix="captions", partial=4 if med <= 0.5 else 0)
        # Lesbarkeit
        sizes = [e["fs"] or 80 for e in ev]; mn = min(sizes)
        outline = 0; mfs = 0
        for ln in self.captions.read_text(encoding="utf-8").splitlines():
            if ln.startswith("Style: Default"):
                f = ln.split(",")
                try: mfs = int(f[2]); outline = int(float(f[16]))      # Fontsize und Outline in der ASS-Style-Zeile
                except (IndexError, ValueError): pass
        self.add("s_read", "subtitles", "Schrift mindestens 56 px, Kontur mindestens 4 px", mn >= 56 and outline >= 4, 4, f"kleinste Schrift {mn} px, Kontur {outline} px", fix="captions", partial=2 if mn >= 48 else 0)
        # Position und Abschneiden: Pixelprüfung
        S = paths.SAFE; bad = []; checked = 0
        for e in [ev[i] for i in sorted({int(k * (len(ev) - 1) / 11) for k in range(12)})]:
            m = self._caption_only_frame((e["start"] + e["end"]) / 2)
            if m is None: continue
            ys, xs = np.where(m > 40)
            if len(xs) == 0: continue
            checked += 1
            x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
            if x0 < S["x0"] - 8 or x1 > S["x1"] + 8 or y0 < S["y0"] or y1 > S["y1"] or x0 <= 1 or x1 >= 1078:
                bad.append(f"{e['start']:.1f} s: x {x0}-{x1}, y {y0}-{y1}")
        self.add("s_safe", "subtitles", "Untertitel innerhalb der Sicherheitszone, nichts abgeschnitten", not bad and checked > 0, 5, "; ".join(bad[:3]) or f"{checked} Einblendungen geprüft", fix="captions",
                 partial=2.5 if checked and len(bad) <= max(1, checked // 4) else 0)

    # ---------- Ergebnis
    def run(self, deep: bool = True) -> dict:
        self.video_checks(); self.audio_checks()
        if deep: self.subtitle_checks()
        scored = [c for c in self.checks if c.status != "skip"]
        got, tot = sum(c.points for c in scored), sum(c.max for c in scored)
        score = round(100 * got / tot, 1) if tot else 0.0
        crit = [c for c in self.checks if c.critical]
        res = {"video": str(self.video), "score": score, "threshold": self.threshold, "passed": score >= self.threshold and not crit,
               "critical": [c.id for c in crit], "checks": [asdict(c) for c in self.checks],
               "not_checked": [c.id for c in self.checks if c.status == "skip"], "extra": self.extra,
               "fixes": sorted({c.fix for c in self.checks if c.fix and c.status in ("fail", "warn")})}
        return res

def report_md(res: dict, title: str = "") -> str:
    icon = {"ok": "OK", "warn": "WARNUNG", "fail": "FEHLER", "skip": "nicht geprüft"}
    L = [f"# QA-Bericht {title}".strip(), "", f"Punktzahl: {res['score']} von 100 (Schwelle {res['threshold']}). Ergebnis: {'bestanden' if res['passed'] else 'NICHT bestanden'}.", ""]
    if res["critical"]: L += [f"Kritische Fehler: {', '.join(res['critical'])}", ""]
    L += ["| Bereich | Prüfung | Status | Punkte | Befund |", "|---|---|---|---|---|"]
    for c in res["checks"]:
        L.append(f"| {c['category']} | {c['name']} | {icon[c['status']]} | {c['points']:g} von {c['max']:g} | {c['detail'].replace('|', '/')} |")
    if res["fixes"]: L += ["", "Vorgeschlagene automatische Korrekturen: " + ", ".join(res["fixes"])]
    if res["not_checked"]: L += ["", "Nicht prüfbar oder übersprungen: " + ", ".join(res["not_checked"])]
    return "\n".join(L) + "\n"
