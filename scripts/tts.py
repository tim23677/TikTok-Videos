#!/usr/bin/env python3
"""Erzeugt Voiceover und wortgenaue Untertitel aus einer Beat-Liste (kostenlos, ohne API-Key).

Nutzt edge-tts (Microsoft-Dienst, braucht Internet, aber keinen Schlüssel) und FFmpeg.

Eingabe (beats.json): [{"start": 0.3, "text": "Erster Satz."}, {"start": 3.2, "text": "Zweiter Satz."}]
Ausgabe: vo.mp3 (alle Zeilen an ihren Startzeiten) und captions.json (Format der scene.json).

Aufruf (ohne Installation):
  uv run --with edge-tts python scripts/tts.py projects/<name>/beats.json \\
      --out projects/<name>/audio/vo.mp3 --captions projects/<name>/audio/captions.json --duration 24
"""

import argparse
import asyncio
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

try:
    import edge_tts
except ImportError:
    sys.exit("edge-tts fehlt. Aufruf mit: uv run --with edge-tts python scripts/tts.py ...")

ROOT = Path(__file__).resolve().parent.parent
TICK = 1e7  # edge-tts liefert Zeiten in 100-Nanosekunden-Einheiten


def find_ffmpeg(explicit):
    if explicit:
        return explicit
    if os.environ.get("FFMPEG_PATH"):
        return os.environ["FFMPEG_PATH"]
    for name in ("ffmpeg.exe", "ffmpeg"):
        p = ROOT / "node_modules" / "ffmpeg-static" / name
        if p.exists():
            return str(p)
    found = shutil.which("ffmpeg")
    if found:
        return found
    sys.exit("FFmpeg nicht gefunden. 'npm install' ausführen oder FFMPEG_PATH setzen.")


async def synth(text, voice, rate, path):
    """Spricht den Text, schreibt die MP3 und gibt Wortgrenzen [(start, ende, wort)] zurück."""
    comm = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary")
    words = []
    with open(path, "wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start = chunk["offset"] / TICK
                words.append((start, start + chunk["duration"] / TICK, chunk["text"]))
    return words


def fallback_words(text, length):
    """Falls der Dienst keine Wortgrenzen liefert: Wörter gleichmäßig nach Zeichenzahl verteilen."""
    parts = text.split()
    total = sum(len(p) for p in parts) or 1
    t = 0.0
    out = []
    for p in parts:
        d = length * len(p) / total
        out.append((t, t + d, p))
        t += d
    return out


def probe_duration(ffmpeg, path):
    r = subprocess.run([ffmpeg, "-hide_banner", "-i", str(path)], capture_output=True, text=True)
    for line in r.stderr.splitlines():
        if "Duration:" in line:
            h, m, s = line.split("Duration:")[1].split(",")[0].strip().split(":")
            return int(h) * 3600 + int(m) * 60 + float(s)
    return 0.0


async def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("beats", help="JSON-Datei mit [{start, text}]")
    ap.add_argument("--out", required=True, help="Ausgabe-MP3")
    ap.add_argument("--captions", required=True, help="Ausgabe-JSON mit Untertiteln")
    ap.add_argument("--voice", default="de-DE-ConradNeural", help="z. B. de-DE-KatjaNeural, de-DE-ConradNeural, en-US-GuyNeural")
    ap.add_argument("--rate", default="+0%", help="Sprechtempo, z. B. +10%% oder -5%%")
    ap.add_argument("--duration", type=float, help="Gesamtlänge in Sekunden (Standard: Ende der letzten Zeile)")
    ap.add_argument("--speaker", help="Figur-ID, die in den Untertiteln als speaker gesetzt wird")
    ap.add_argument("--ffmpeg")
    args = ap.parse_args()

    ffmpeg = find_ffmpeg(args.ffmpeg)
    beats = json.loads(Path(args.beats).read_text(encoding="utf-8"))
    beats.sort(key=lambda b: b["start"])
    out_path = Path(args.out)
    cap_path = Path(args.captions)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    cap_path.parent.mkdir(parents=True, exist_ok=True)

    captions = []
    with tempfile.TemporaryDirectory() as tmp:
        clips = []
        for i, beat in enumerate(beats):
            clip = Path(tmp) / f"line{i}.mp3"
            words = await synth(beat["text"], args.voice, args.rate, clip)
            length = probe_duration(ffmpeg, clip)
            if not words:
                words = fallback_words(beat["text"], length)
            # Der Dienst liefert Wörter ohne Satzzeichen. Passt die Anzahl, kommen sie aus dem Originaltext zurück.
            tokens = beat["text"].split()
            if len(tokens) == len(words):
                words = [(a, b, tok) for (a, b, _), tok in zip(words, tokens)]
            start = float(beat["start"])
            clips.append((clip, start, length))
            entry = {
                "start": round(start + words[0][0], 3),
                "end": round(start + max(length, words[-1][1]) + 0.1, 3),
                "text": beat["text"],
                "words": [{"start": round(start + a, 3), "end": round(start + b, 3), "text": w} for a, b, w in words],
            }
            if args.speaker:
                entry["speaker"] = args.speaker
            captions.append(entry)

        # Untertitel dürfen sich nicht überlappen: Ende auf den nächsten Start kürzen.
        for a, b in zip(captions, captions[1:]):
            if a["end"] > b["start"]:
                print(f"Hinweis: Zeile '{a['text'][:30]}...' läuft in die nächste hinein, Ende gekürzt.", file=sys.stderr)
                a["end"] = round(b["start"] - 0.02, 3)

        total = args.duration or max(c[1] + c[2] for c in clips)
        cmd = [ffmpeg, "-hide_banner", "-y"]
        for clip, _, _ in clips:
            cmd += ["-i", str(clip)]
        filters = []
        for i, (_, start, _) in enumerate(clips):
            ms = int(round(start * 1000))
            filters.append(f"[{i}:a]aresample=48000,aformat=channel_layouts=mono,adelay={ms}|{ms}[a{i}]")
        labels = "".join(f"[a{i}]" for i in range(len(clips)))
        filters.append(f"{labels}amix=inputs={len(clips)}:duration=longest:normalize=0,apad=whole_dur={total},atrim=0:{total}[out]")
        cmd += ["-filter_complex", ";".join(filters), "-map", "[out]", "-c:a", "libmp3lame", "-q:a", "3", str(out_path)]
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode != 0:
            sys.exit(f"FFmpeg-Fehler:\n{r.stderr[-800:]}")

    cap_path.write_text(json.dumps({"duration": total, "captions": captions}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Voiceover: {out_path} ({total:.1f}s), Untertitel: {cap_path} ({len(captions)} Zeilen)")


if __name__ == "__main__":
    asyncio.run(main())
