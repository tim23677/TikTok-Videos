"""Produktionsprofile A bis E und die automatische Auswahl von Profil, Modus und Engine."""
from __future__ import annotations
import re

PROFILES = {
    "A": {"name": "Kostenloses Faceless-Video", "engine": "ffmpeg", "template": "textcards",
          "steps": ["Skript", "lokale TTS (Piper)", "Texttafeln und freie Bilder (Openverse, Wikimedia)", "FFmpeg", "automatische Untertitel", "QA"]},
    "B": {"name": "3D-Erklärvideo", "engine": "threejs", "template": "particles-title",
          "steps": ["Skript", "Storyboard", "Three.js oder Blender", "lokale TTS", "FFmpeg", "QA"]},
    "C": {"name": "Cinematic 3D", "engine": "blender", "template": "cinematic",
          "steps": ["Blender", "Kamera- und Lichtplanung", "Animation", "Materialien", "Rendern", "Sounddesign", "QA"]},
    "D": {"name": "Stickman-Video", "engine": "stickman", "template": "stickman",
          "steps": ["Storyboard", "Figurenanimation (2D-Canvas)", "lokale TTS", "Untertitel", "QA"]},
    "E": {"name": "Repurposing", "engine": "repurpose", "template": "repurpose",
          "steps": ["Video analysieren", "Highlights erkennen", "Clips schneiden", "Untertitel", "9:16", "mehrere Shorts"]},
}

# Modus -> (Profil, Engine, Vorlage, Ausweichkette)
MODES = {
    "explainer3d": ("B", "threejs", "particles-title", ["blender", "ffmpeg"]),
    "threejs":     ("B", "threejs", "particles-title", ["ffmpeg"]),
    "product":     ("B", "threejs", "product-turntable", ["blender", "ffmpeg"]),
    "motion":      ("B", "threejs", "particles-title", ["ffmpeg"]),
    "cinematic":   ("C", "blender", "cinematic", ["threejs", "ffmpeg"]),
    "horror":      ("C", "threejs", "fog-corridor", ["blender", "ffmpeg"]),
    "stickman":    ("D", "stickman", "stickman", ["ffmpeg"]),
    "faceless":    ("A", "ffmpeg", "textcards", []),
    "typography":  ("A", "ffmpeg", "textcards", []),
    "ugc":         ("A", "ffmpeg", "textcards", []),         # UGC-Look ohne bezahlte Avatare nicht möglich: Faceless-Ersatz
    "ai-video":    ("B", "threejs", "particles-title", ["ffmpeg"]),  # KI-Video ist kostenpflichtig: kostenloser 3D-Ersatz
    "repurpose":   ("E", "repurpose", "repurpose", []),
}
NOT_FREE = {"ai-video": "KI-generiertes Video braucht bezahlte Dienste und wird nie automatisch ausgeführt. Ersatz: kostenloser 3D-Weg.",
            "ugc": "UGC-Videos mit Menschen oder Avataren brauchen bezahlte Dienste. Ersatz: Faceless-Video mit Texttafeln."}

KEYWORDS = [
    ("repurpose", r"\b(shorts? aus|umwandeln|zerschneid|clips? aus|highlights?|langes video|podcast)\b"),
    ("horror", r"\b(horror|grusel|mystery|unheimlich|geist|spuk|verschwunden|creepy|dunkel)\b"),
    ("stickman", r"\b(stickman|strichm[aä]nn|strichfigur)\b"),
    ("product", r"\b(produkt|gadget|review|unboxing|kaufen|test von)\b"),
    ("typography", r"\b(zitat|typografie|spruch|text-video|kinetic)\b"),
    ("cinematic", r"\b(cinematic|filmisch|trailer|kinoreif|blender)\b"),
    ("threejs", r"\b(three\.?js|browser-3d|webgl)\b"),
    ("faceless", r"\b(faceless|stock|nachrichten|liste|top ?\d+)\b"),
    ("explainer3d", r"\b(warum|wie funktioniert|erkl[aä]r|wissenschaft|physik|weltraum|k[oö]rper|geschichte|fakten?)\b"),
]

def select_mode(topic: str, hint: str | None = None) -> str:
    if hint and hint != "auto":
        if hint in MODES:
            return hint
        alias = {"blender": "cinematic", "3d": "explainer3d", "stock": "faceless", "text": "typography"}
        if hint in alias:
            return alias[hint]
        raise ValueError(f"Unbekannter Modus {hint!r}. Möglich: {', '.join(MODES)}")
    low = topic.lower()
    for mode, rx in KEYWORDS:
        if re.search(rx, low):
            return mode
    return "explainer3d"

def resolve(mode: str, available: dict[str, bool]) -> tuple[str, str, str, str | None]:
    """Gibt (Profil, Engine, Vorlage, Hinweis) zurück. Fehlt die Wunsch-Engine, wird die kostenlose Ausweichkette abgearbeitet."""
    prof, eng, tpl, chain = MODES[mode]
    note = NOT_FREE.get(mode)
    if available.get(eng, False):
        return prof, eng, tpl, note
    for alt in chain:
        if available.get(alt, False):
            fallback_tpl = {"threejs": "particles-title", "blender": "cinematic", "ffmpeg": "textcards"}[alt]
            return prof, alt, fallback_tpl, (note + " " if note else "") + f"Engine {eng} nicht verfügbar, Ausweichen auf {alt}."
    raise RuntimeError(f"Keine Engine verfügbar für Modus {mode}. Prüfe: python tiktok.py doctor")
