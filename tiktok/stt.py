"""Lokale Transkription mit faster-whisper (mehrsprachiges Modell, Standard Deutsch) und Ausrichtung des Skripttexts an die Wortzeiten."""
from __future__ import annotations
import difflib, re, subprocess
from pathlib import Path

_MODELS: dict = {}
TOKEN = re.compile(r"[a-zäöüß0-9]+", re.I)

def _audio(path: Path):
    import numpy as np
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)

def transcribe(path: Path, model: str = "small", language: str = "de") -> dict:
    """Wörter mit Zeiten. Das Modell 'small.en' oder 'base.en' wird für Deutsch abgelehnt."""
    if model.endswith(".en") and language != "en":
        raise SystemExit(f"Das englische Modell {model!r} darf nicht für Sprache {language!r} verwendet werden. Nimm 'small' oder 'medium'.")
    from faster_whisper import WhisperModel
    m = _MODELS.get(model) or _MODELS.setdefault(model, WhisperModel(model, device="cpu", compute_type="int8"))
    segs, info = m.transcribe(_audio(path), language=language, word_timestamps=True, vad_filter=False, beam_size=5)
    words = [{"word": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)} for s in segs for w in (s.words or [])]
    return {"language": info.language, "language_probability": round(info.language_probability, 3), "words": words,
            "text": " ".join(w["word"] for w in words), "model": model}

def norm(tok: str) -> str:
    t = tok.lower()
    return "#" if t.isdigit() else t

def tokens(text: str) -> list[str]:
    return TOKEN.findall(text)

def similarity(reference: str, hypothesis: str) -> float:
    """Anteil übereinstimmender Wörter (0 bis 1), Zahlen gelten als gleich, Prozent und % werden ignoriert."""
    drop = {"prozent", "euro", "grad", "celsius"}
    r = [norm(t) for t in tokens(reference) if t.lower() not in drop]
    h = [norm(t) for t in tokens(hypothesis) if t.lower() not in drop]
    if not r:
        return 1.0
    return difflib.SequenceMatcher(None, r, h, autojunk=False).ratio()

def align(script_words: list[str], stt_words: list[dict]) -> list[tuple[str, float, float]]:
    """Ordnet jedem Skriptwort eine Zeit zu. Gleiche Wörter übernehmen die Whisper-Zeiten, Lücken werden gleichmäßig aufgeteilt."""
    s_tok = [norm(next(iter(TOKEN.findall(w)), w)) for w in script_words]
    h_tok = [norm(next(iter(TOKEN.findall(w["word"])), w["word"])) for w in stt_words]
    times: list[tuple[float, float] | None] = [None] * len(script_words)
    sm = difflib.SequenceMatcher(None, s_tok, h_tok, autojunk=False)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                times[i1 + k] = (stt_words[j1 + k]["start"], stt_words[j1 + k]["end"])
    end_all = stt_words[-1]["end"] if stt_words else 0.0
    i = 0
    while i < len(times):
        if times[i] is not None:
            i += 1; continue
        j = i
        while j < len(times) and times[j] is None:
            j += 1
        t0 = times[i - 1][1] if i > 0 and times[i - 1] else 0.0
        t1 = times[j][0] if j < len(times) and times[j] else end_all
        n = j - i; step = max(t1 - t0, 0.05 * n) / n
        for k in range(n):
            times[i + k] = (t0 + k * step, t0 + (k + 1) * step)
        i = j
    return [(w, a, b) for w, (a, b) in zip(script_words, times)]
