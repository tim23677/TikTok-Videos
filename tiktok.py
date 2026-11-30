#!/usr/bin/env python3
"""Einstiegspunkt der Produktions-CLI. Startet automatisch in der Projekt-Umgebung .venv, falls vorhanden."""
import os, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VENV_PY = ROOT / ".venv" / "bin" / "python"
if VENV_PY.exists() and Path(sys.prefix).resolve() != (ROOT / ".venv").resolve() and not os.environ.get("TIKTOK_NO_REEXEC"):
    os.execv(str(VENV_PY), [str(VENV_PY), str(ROOT / "tiktok.py"), *sys.argv[1:]])
sys.path.insert(0, str(ROOT))
from tiktok.cli import main  # noqa: E402
sys.exit(main())
