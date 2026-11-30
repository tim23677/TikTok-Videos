#!/usr/bin/env python3
"""Erzeugt Untertitel im TikTok-Stil (ASS, 1080x1920, Wort-für-Wort-Hervorhebung).

Aufruf:
  python3 scripts/video/make-captions.py --text sprechtext.txt --duration 58.4 --out captions.ass
  python3 scripts/video/make-captions.py --words woerter.json --out captions.ass

woerter.json: Liste aus {"word": "Hallo", "start": 0.12, "end": 0.48} (Sekunden), z. B. aus einer Transkription.
Ohne Wortzeiten (--text) werden die Zeiten nach Zeichenanzahl über --duration verteilt, Satzenden bekommen
eine kurze Pause. Das ist eine Näherung. Für genaue Zeiten die Wortzeiten einer Transkription verwenden.

Lage: Text liegt mittig bei y=1040 und damit in der Sicherheitszone (x 120-888, y 288-1248, siehe
.claude/skills/social-overlays/references/platform-safe-zones.md).
"""
import argparse, json, re, sys

ap = argparse.ArgumentParser()
ap.add_argument("--text", help="Textdatei mit dem Sprechtext")
ap.add_argument("--words", help="JSON-Datei mit Wortzeiten")
ap.add_argument("--duration", type=float, help="Länge der Sprachdatei in Sekunden (nur mit --text)")
ap.add_argument("--start", type=float, default=0.0, help="Versatz, wenn die Stimme später beginnt")
ap.add_argument("--out", required=True)
ap.add_argument("--font", default="DejaVu Sans")
ap.add_argument("--size", type=int, default=80)
ap.add_argument("--max-words", type=int, default=3, help="Wörter pro Einblendung")
ap.add_argument("--max-chars", type=int, default=18, help="Zeichen pro Einblendung")
ap.add_argument("--highlight", default="00E1FF", help="Farbe des gesprochenen Worts als RRGGBB")
a = ap.parse_args()

def bgr(rgb):  # ASS erwartet &HBBGGRR&
    return f"&H00{rgb[4:6]}{rgb[2:4]}{rgb[0:2]}"

words = []
if a.words:
    for w in json.load(open(a.words, encoding="utf-8")):
        words.append((str(w["word"]).strip(), float(w["start"]), float(w["end"])))
elif a.text and a.duration:
    toks = re.findall(r"\S+", open(a.text, encoding="utf-8").read())
    if not toks:
        sys.exit("Textdatei ist leer")
    weights = []
    for t in toks:
        wgt = max(len(t), 2) + (4 if re.search(r"[.!?…]$", t) else 2 if re.search(r"[,;:]$", t) else 0)
        weights.append(wgt)
    total = sum(weights); t0 = 0.0
    for t, wgt in zip(toks, weights):
        dur = a.duration * wgt / total
        words.append((t, t0 + a.start, t0 + a.start + dur * (0.85 if wgt > len(t) + 1 else 1.0)))
        t0 += dur
else:
    ap.error("entweder --words oder --text zusammen mit --duration angeben")

# in Einblendungen gruppieren
groups, cur = [], []
for w in words:
    cur_chars = sum(len(x[0]) + 1 for x in cur) + len(w[0])
    if cur and (len(cur) >= a.max_words or cur_chars > a.max_chars):
        groups.append(cur); cur = []
    cur.append(w)
    if re.search(r"[.!?…]$", w[0]):
        groups.append(cur); cur = []
if cur:
    groups.append(cur)

def ts(x):
    x = max(x, 0); h = int(x // 3600); m = int(x % 3600 // 60); s = x % 60
    return f"{h}:{m:02d}:{s:05.2f}"

hdr = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,{a.font},{a.size},{bgr(a.highlight)},&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,7,3,5,120,120,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
lines = []
for i, g in enumerate(groups):
    start = g[0][1]
    end = g[-1][2] + 0.08
    if i + 1 < len(groups):
        end = min(end, groups[i + 1][0][1])  # keine Überlappung mit der nächsten Einblendung
    end = max(end, start + 0.2)
    text = ""
    for w, s, e in g:
        text += "{\\k%d}%s " % (max(round((e - s) * 100), 1), w.replace("{", "(").replace("}", ")").upper())
    lines.append(f"Dialogue: 0,{ts(start)},{ts(end)},Default,,0,0,0,,{{\\an5\\pos(540,1040)}}{text.strip()}")
open(a.out, "w", encoding="utf-8").write(hdr + "\n".join(lines) + "\n")
print(f"{len(words)} Wörter, {len(groups)} Einblendungen -> {a.out}")
