"""Lokale Sprachsynthese mit Piper (GPL-3.0, eigener Prozess). Nur Stimmen mit freier Lizenz (CC0), siehe docs/github-integrations.md."""
from __future__ import annotations
import re, subprocess, sys
from pathlib import Path
from . import paths

# Lizenz laut MODEL_CARD im Repo rhasspy/piper-voices, geprüft am 2026-11-30. Andere Stimmen werden nicht zugelassen.
FREE_VOICES = {"de_DE-thorsten-high": "CC0 (männlich, beste Qualität)",
               "de_DE-thorsten-medium": "CC0 (männlich)",
               "de_DE-kerstin-medium": "CC0 (weiblich)"}

ABBR = [(r"\bz\.\s?B\.", "zum Beispiel"), (r"\bd\.\s?h\.", "das heißt"), (r"\busw\.", "und so weiter"), (r"\bbzw\.", "beziehungsweise"),
        (r"\bca\.", "circa"), (r"\bkm/h\b", "Kilometer pro Stunde"), (r"\bm/s\b", "Meter pro Sekunde"), (r"\bkg\b", "Kilogramm"),
        (r"(\d)\s?%", r"\1 Prozent"), (r"(\d)\s?°C", r"\1 Grad Celsius"), (r"\bEUR\b|€", "Euro"), (r"&", "und")]

def strip_markup(text: str) -> str:
    """Entfernt die Hervorhebungs-Markierung *Wort* und Zeilenumbrüche, die der Sprecher nicht lesen soll."""
    t = re.sub(r"\*{1,2}([^*]+)\*{1,2}", r"\1", text)
    return re.sub(r"\s+", " ", t).strip()

def prepare(text: str) -> str:
    t = strip_markup(text)
    for rx, rep in ABBR:
        t = re.sub(rx, rep, t)
    return t

def voice_path(name: str) -> Path:
    if name not in FREE_VOICES:
        raise SystemExit(f"Stimme {name!r} ist nicht freigegeben. Erlaubt (CC0): {', '.join(FREE_VOICES)}")
    p = paths.VOICE_DIR / f"{name}.onnx"
    if not p.exists():
        raise SystemExit(f"Stimme nicht installiert: {p}. Einrichten: bash scripts/setup-free-tools.sh")
    return p

def installed() -> list[str]:
    return sorted(n for n in FREE_VOICES if (paths.VOICE_DIR / f"{n}.onnx").exists())

def synthesize(text: str, out_wav: Path, voice: str = "de_DE-thorsten-high", length_scale: float = 1.0, sentence_silence: float = 0.3) -> float:
    """Erzeugt eine WAV-Datei und gibt die Länge in Sekunden zurück."""
    model = voice_path(voice)
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    cmd = [sys.executable, "-m", "piper", "-m", str(model), "-f", str(out_wav), "--length-scale", str(length_scale),
           "--sentence-silence", str(sentence_silence)]
    r = subprocess.run(cmd, input=prepare(text), capture_output=True, text=True)
    if r.returncode != 0 or not out_wav.exists() or out_wav.stat().st_size < 1000:
        raise RuntimeError("Piper fehlgeschlagen: " + (r.stderr or r.stdout)[-400:])
    return duration(out_wav)

def duration(path: Path) -> float:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)], capture_output=True, text=True).stdout.strip()
    return float(out)
