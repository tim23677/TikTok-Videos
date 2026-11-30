"""Pfade und gemeinsame Konstanten. Alles relativ zum Repo-Stamm, nichts außerhalb des Projektbereichs außer den Modell-Caches."""
from __future__ import annotations
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROJECTS = ROOT / "projects"
OUTPUT = ROOT / "output"
SCRIPTS = ROOT / "scripts"
TEMPLATES = ROOT / "templates"
THREEJS = ROOT / "tools" / "threejs-renderer"
VENV = ROOT / ".venv"
VOICE_DIR = Path(os.environ.get("TIKTOK_VOICE_DIR", Path.home() / ".local" / "share" / "piper-voices"))
WHISPER_DIR = Path(os.environ.get("TIKTOK_WHISPER_DIR", Path.home() / ".cache" / "huggingface"))

# Sicherheitsbereich für 1080x1920 (siehe .claude/skills/social-overlays/references/platform-safe-zones.md)
SAFE = {"x0": 120, "x1": 888, "y0": 288, "y1": 1248}
W, H, FPS = 1080, 1920, 30
