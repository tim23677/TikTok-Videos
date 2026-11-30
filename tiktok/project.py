"""Projektformat: anlegen, laden, speichern, validieren, protokollieren."""
from __future__ import annotations
import json, re, shutil, subprocess, sys
from datetime import date, datetime
from pathlib import Path
from . import paths

SCHEMA = json.loads((Path(__file__).parent / "schema" / "project.schema.json").read_text(encoding="utf-8"))
STAGES = ["brief", "script", "storyboard", "voiceover", "subtitles", "render", "assemble", "qa", "export"]

def slugify(text: str) -> str:
    t = text.lower()
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")):
        t = t.replace(a, b)
    t = re.sub(r"[^a-z0-9]+", "-", t).strip("-")
    return "-".join(t.split("-")[:7]) or "video"

def software_versions() -> dict[str, str]:
    v = {"python": sys.version.split()[0]}
    def run(cmd):
        try:
            return subprocess.run(cmd, capture_output=True, text=True, timeout=15).stdout.splitlines()[0]
        except Exception:
            return None
    ff = run(["ffmpeg", "-version"])
    if ff: v["ffmpeg"] = ff.split()[2]
    for mod, key in (("piper", "piper-tts"), ("faster_whisper", "faster-whisper")):
        try:
            from importlib.metadata import version
            v[key] = version(key)
        except Exception:
            pass
    return v

class Project:
    def __init__(self, path: Path):
        self.path = Path(path)
        self.file = self.path / "project.json"
        self.data = json.loads(self.file.read_text(encoding="utf-8"))

    # --- Zugriff
    def __getitem__(self, k): return self.data[k]
    def sub(self, *p) -> Path: return self.path.joinpath(*p)
    @property
    def name(self) -> str: return self.path.name
    def save(self):
        validate(self.data)
        self.file.write_text(json.dumps(self.data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    def stage(self, name: str, state: str):
        self.data["status"][name] = state
        self.save()

    def log(self, msg: str):
        stamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        with open(self.sub("production-log.md"), "a", encoding="utf-8") as f:
            f.write(f"- {stamp} {msg}\n")

    # --- Inhalte
    def spoken_text(self) -> str:
        """Sprechtext: alles unter der Überschrift '## Sprechtext' in script.md bis zur nächsten Überschrift."""
        t = self.sub("script.md").read_text(encoding="utf-8")
        m = re.search(r"^##\s+Sprechtext\s*\n(.*?)(?=^##\s|\Z)", t, re.S | re.M)
        body = (m.group(1) if m else "").strip()
        body = re.sub(r"<!--.*?-->", "", body, flags=re.S).strip()
        return body

    def shotlist(self) -> dict:
        return json.loads(self.sub("shotlist.json").read_text(encoding="utf-8"))

    def save_shotlist(self, d: dict):
        self.sub("shotlist.json").write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

def validate(data: dict):
    import jsonschema
    jsonschema.validate(data, SCHEMA)

def resolve_project(name_or_path: str) -> Project:
    p = Path(name_or_path)
    if (p / "project.json").exists():
        return Project(p)
    cand = paths.PROJECTS / name_or_path
    if (cand / "project.json").exists():
        return Project(cand)
    matches = sorted(m for m in paths.PROJECTS.glob(f"*{name_or_path}*") if (m / "project.json").exists())
    if len(matches) == 1:
        return Project(matches[0])
    if len(matches) > 1:
        raise SystemExit(f"Mehrere Projekte passen zu {name_or_path!r}: " + ", ".join(m.name for m in matches))
    raise SystemExit(f"Projekt {name_or_path!r} nicht gefunden. Vorhandene: python tiktok.py status")

def create(topic: str, mode: str, profile: str, engine: str, duration: float, language: str = "de",
           voice: str = "de_DE-thorsten-high", title: str | None = None, day: str | None = None) -> Project:
    slug = slugify(topic)
    path = paths.PROJECTS / f"{day or date.today().isoformat()}-{slug}"
    if path.exists():
        raise SystemExit(f"Projekt existiert schon: {path.name}. Weiterarbeiten: python tiktok.py render {path.name}")
    shutil.copytree(paths.PROJECTS / "_vorlage", path, ignore=shutil.ignore_patterns("__pycache__"))
    for d in ("assets", "audio", "subtitles", "renders"):
        (path / d).mkdir(exist_ok=True)
    data = {
        "schema_version": 1, "title": title or topic, "topic": topic, "slug": slug, "created": datetime.now().isoformat(timespec="seconds"),
        "audience": "", "language": language, "platform": "tiktok",
        "format": {"aspect": "9:16", "width": 1080, "height": 1920, "fps": 30, "target_duration_s": duration},
        "mode": mode, "profile": profile, "engine": engine,
        "voice": {"engine": "piper", "model": voice, "length_scale": 1.0},
        "stt": {"engine": "faster-whisper", "model": "small", "language": language},
        "subtitles": {"style": "de-mobile", "enabled": True, "font": "DejaVu Sans", "size": 80},
        "music": None, "assets": [],
        "status": {s: "pending" for s in STAGES},
        "render": {"engine": engine, "shots_done": 0, "shots_total": 0},
        "quality": {"status": "unchecked", "score": None, "threshold": 80, "checked_at": None},
        "costs": {"estimated_eur": 0, "actual_eur": 0, "paid_services_used": []},
        "software": software_versions(), "output": None,
    }
    validate(data)
    (path / "project.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    proj = Project(path)
    for f in ("brief.md", "script.md", "storyboard.md", "qa-report.md", "production-log.md"):
        txt = (path / f).read_text(encoding="utf-8")
        (path / f).write_text(txt.replace("{{THEMA}}", topic).replace("{{SLUG}}", slug).replace("{{DAUER}}", str(duration)), encoding="utf-8")
    proj.log(f"Projekt angelegt (Modus {mode}, Profil {profile}, Engine {engine}, Ziel {duration} s)")
    return proj
