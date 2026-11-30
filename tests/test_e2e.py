"""Import- und Gesamttest. Der Gesamttest läuft lokal und kostenlos ohne Schlüssel: deutsches Skript, Stimme, Szene, Render, Untertitel, QA, Export."""
import importlib, shutil, subprocess, sys
from pathlib import Path
import pytest
ROOT = Path(__file__).resolve().parent.parent


@pytest.mark.parametrize("mod", ["paths", "project", "profiles", "tts", "stt", "captions", "render", "compose", "pipeline", "qa", "fix",
                                 "idea", "assets", "repurpose", "doctor", "cost_audit", "cli"])
def test_import(mod):
    importlib.import_module(f"tiktok.{mod}")


@pytest.mark.slow
def test_end_to_end_stickman_german(tmp_path, monkeypatch):
    """Kurzes deutsches Video (Stickman, nur Chromium und FFmpeg), prüft die ganze Kette inklusive QA und Export."""
    from tiktok import paths, project, pipeline, render, cli
    if not render.available()["stickman"]:
        pytest.skip("Three.js-Renderer nicht installiert")
    monkeypatch.setattr(paths, "PROJECTS", tmp_path / "projects"); monkeypatch.setattr(paths, "OUTPUT", tmp_path / "output")
    (tmp_path / "projects").mkdir()
    shutil.copytree(ROOT / "projects" / "_vorlage", tmp_path / "projects" / "_vorlage")
    text = "Wusstest du, dass *Größe* nicht alles ist? Ein kleiner Würfel kann schwerer sein als ein großer Ballon."
    p = project.create("Test Größe", "stickman", "D", "stickman", 10.0, day="2099-02-02")
    s = p.sub("script.md"); s.write_text(s.read_text(encoding="utf-8").split("## Sprechtext")[0] + "## Sprechtext\n\n" + text + "\n", encoding="utf-8")
    rc = cli.run_all(p, fix=True, export=True)
    assert rc == 0, p.sub("qa-report.md").read_text(encoding="utf-8")
    assert p["quality"]["status"] == "passed" and p["quality"]["score"] >= 80
    out = paths.OUTPUT / f"{p.name}.mp4"
    assert out.exists()
    probe = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate", "-of", "csv=p=0", str(out)], capture_output=True, text=True).stdout.strip()
    assert probe == "1080,1920,30/1"
