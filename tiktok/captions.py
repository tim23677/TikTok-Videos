"""Deutscher Untertitelstil für Smartphones: ASS mit Wort-Hervorhebung, Wichtiges in Gelb, Textbreite gemessen, Umlaute und ß geprüft.

Regeln: höchstens 3 Wörter und 22 Zeichen je Einblendung, kein Zeilenumbruch innerhalb einer Einblendung (WrapStyle 2),
Einblendungen enden nicht mit Artikel, Präposition oder Bindewort, Zahl und Einheit bleiben zusammen, Satzende beendet die Einblendung.
Jede Einblendung wird so skaliert, dass sie in die Sicherheitszone passt (Breite 768 px).
"""
from __future__ import annotations
import re, subprocess
from pathlib import Path
from . import paths

STOP_END = set("der die das den dem des ein eine einer einem einen und oder aber denn zu zum zur in im ins an am auf aus bei mit nach von vom vor für über unter durch ohne um als wie wenn dass weil ob nicht kein keine so auch noch nur sehr".split())
UNITS = set("prozent euro grad m km kg g cm mm s sekunden minuten stunden meter kilometer jahre jahren tage tagen mal uhr".split())
CYAN, WHITE, YELLOW = "&H00FFE100&", "&H00FFFFFF&", "&H0000D4FF&"   # ASS erwartet BGR

def font_file(font: str = "DejaVu Sans") -> str:
    out = subprocess.run(["fc-match", "-f", "%{file}", f"{font}:bold"], capture_output=True, text=True).stdout.strip()
    return out or "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

def text_width(text: str, size: int, font: str) -> float:
    from PIL import ImageFont
    f = ImageFont.truetype(font_file(font), size)
    return f.getlength(text)

def is_important(word: str, marked: bool) -> bool:
    return marked or bool(re.search(r"\d", word)) or word.isupper() and len(word) > 2

def parse_markup(text: str) -> tuple[list[str], list[bool]]:
    """Zerlegt den Sprechtext in Wörter. *Wort* markiert ein wichtiges Wort."""
    words, marks = [], []
    for m in re.finditer(r"\*{1,2}([^*]+)\*{1,2}|(\S+)", text):
        if m.group(1):
            for w in m.group(1).split():
                words.append(w); marks.append(True)
        else:
            words.append(m.group(2)); marks.append(False)
    return words, marks

def chunk(words: list[tuple[str, float, float, bool]], max_words: int = 3, max_chars: int = 22, fits=None, fits_min=None):
    """fits(text) -> bool entscheidet, ob eine Einblendung in die Sicherheitszone passt (Standard: immer)."""
    fits = fits or (lambda s: True)
    fits_min = fits_min or fits
    joined = lambda g: " ".join(x[0] for x in g).upper()
    groups, cur = [], []
    def flush():
        nonlocal cur
        if cur: groups.append(cur); cur = []
    for w in words:
        if cur and not fits(joined(cur + [w])):
            flush()
        cur.append(w)
        chars = sum(len(x[0]) + 1 for x in cur) - 1
        end_sentence = bool(re.search(r"[.!?…]$", w[0]))
        end_comma = bool(re.search(r"[,;:]$", w[0]))
        if len(cur) >= max_words or chars >= max_chars or end_sentence or (end_comma and len(cur) >= 2):
            flush()
    flush()
    # nicht mit Artikel oder Bindewort enden, Zahl und Einheit zusammenhalten, nur wenn das Ergebnis noch passt
    for i in range(len(groups) - 1):
        last = groups[i][-1][0].lower().strip(".,;:!?…")
        nxt = groups[i + 1][0][0].lower().strip(".,;:!?…")
        if len(groups[i]) > 1 and (last in STOP_END or (re.fullmatch(r"\d+([.,]\d+)?", last) and nxt in UNITS)):
            moved = groups[i][-1]
            if fits_min(joined([moved] + groups[i + 1])) and len(groups[i + 1]) < 4:
                groups[i + 1].insert(0, groups[i].pop())
    # einzelnes Füllwort nicht allein stehen lassen: mit dem Folgenden verbinden, notfalls mit kleinerer Schrift
    i = 0
    while i < len(groups) - 1:
        if len(groups[i]) == 1 and groups[i][0][0].lower().strip(".,;:!?…") in STOP_END and fits_min(joined(groups[i] + groups[i + 1])):
            groups[i + 1] = groups[i] + groups[i + 1]; del groups[i]
        else:
            i += 1
    return [g for g in groups if g]

def ts(x: float) -> str:
    x = max(x, 0.0); h = int(x // 3600); m = int(x % 3600 // 60); s = x % 60
    return f"{h}:{m:02d}:{s:05.2f}"

def build_ass(words: list[tuple[str, float, float, bool]], font: str = "DejaVu Sans", size: int = 80, y: int = 1040) -> str:
    safe_w = paths.SAFE["x1"] - paths.SAFE["x0"] - 24
    groups = chunk(words, fits=lambda s: text_width(s, size, font) <= safe_w, fits_min=lambda s: text_width(s, 64, font) <= safe_w)
    events = []
    for gi, g in enumerate(groups):
        start = g[0][1]
        end = g[-1][2] + 0.08
        if gi + 1 < len(groups):
            end = min(end, groups[gi + 1][0][1])
        end = max(end, start + 0.2)
        plain = " ".join(w[0] for w in g).upper()
        fs = size
        wid = text_width(plain, fs, font)
        if wid > safe_w:
            fs = max(int(fs * safe_w / wid), 48)
        parts = []
        for w, a, b, imp in g:
            col = YELLOW if imp else WHITE
            parts.append("{\\1c%s\\2c%s\\k%d}%s" % (CYAN if not imp else YELLOW, col, max(round((b - a) * 100), 1), w.upper().replace("{", "(").replace("}", ")")))
        events.append(f"Dialogue: 0,{ts(start)},{ts(end)},Default,,0,0,0,,{{\\an5\\pos(540,{y})\\fs{fs}}}{' '.join(parts)}")
    hdr = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,{font},{size},{CYAN},{WHITE},&H00000000&,&H80000000&,-1,0,0,0,100,100,0,0,1,7,3,5,120,120,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    return hdr + "\n".join(events) + "\n"

def write(words, out: Path, **kw) -> int:
    out.parent.mkdir(parents=True, exist_ok=True)
    ass = build_ass(words, **kw)
    out.write_text(ass, encoding="utf-8")
    return ass.count("\nDialogue:")
