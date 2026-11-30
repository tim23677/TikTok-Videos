#!/usr/bin/env python3
"""Erzeugt Voiceover und wortgenaue Untertitel (kostenlos, ohne API-Key).

Nutzt edge-tts (Microsoft-Dienst, braucht Internet, aber keinen Schlüssel) und FFmpeg.

Eingabe: story.json (Objekt mit "beats" und optional "characters") oder eine reine Beat-Liste.
  Beat: {"speaker": "robo", "text": "Satz.", "pause": 0.4, "voice": "...", "rate": "+5%", "start": 3.2}
  - Ohne "start" laufen die Beats nacheinander (Standard): Start = Ende des vorigen + Pause.
  - Mit "start" in allen Beats gelten feste Zeiten (alter Modus).
  - Stimme je Figur: characters[].voice (und characters[].pitch, z. B. "+30Hz"), sonst --voices '{"robo":"de-DE-ChristophNeural"}', sonst --voice.

Ausgabe in --out-dir (oder einzeln mit --out / --captions):
  vo.mp3              alle Sprecher gemischt
  vo-<sprecher>.mp3   eine Spur je Sprecher (für die Lippenbewegung)
  captions.json       {duration, beats, captions, tracks}; captions sind in kurze, gut lesbare Häppchen geteilt

Aufruf (ohne Installation):
  uv run --with edge-tts python scripts/tts.py projects/<name>/story.json --out-dir projects/<name>/audio
"""

import argparse
import asyncio
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

try:
    import edge_tts
except ImportError:
    sys.exit("edge-tts fehlt. Aufruf mit: uv run --with edge-tts python scripts/tts.py ... (oder pip install edge-tts)")

ROOT = Path(__file__).resolve().parent.parent
TICK = 1e7  # edge-tts liefert Zeiten in 100-Nanosekunden-Einheiten
SENTENCE_END = re.compile(r"[.!?…;:]$")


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


async def synth(text, voice, rate, path, pitch="+0Hz", retries=3):
    """Spricht den Text, schreibt die MP3 und gibt Wortgrenzen [(start, ende, wort)] zurück."""
    last = None
    for attempt in range(retries):
        try:
            comm = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary="WordBoundary")
            words = []
            with open(path, "wb") as f:
                async for chunk in comm.stream():
                    if chunk["type"] == "audio":
                        f.write(chunk["data"])
                    elif chunk["type"] == "WordBoundary":
                        start = chunk["offset"] / TICK
                        words.append((start, start + chunk["duration"] / TICK, chunk["text"]))
            if os.path.getsize(path) > 0:
                return words
        except Exception as exc:  # Netzwerkfehler und Dienstabbrüche: kurz warten, neu versuchen
            last = exc
        await asyncio.sleep(1.5 * (attempt + 1))
    sys.exit(f"Sprachausgabe fehlgeschlagen für '{text[:40]}...' ({last})")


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


def chunk_words(words, max_words=6, max_chars=36):
    """Teilt Wörter in Untertitel-Häppchen: höchstens max_words Wörter, höchstens max_chars Zeichen,
    bevorzugt nach Satzzeichen."""
    chunks, cur = [], []
    for w in words:
        text_len = sum(len(x[2]) + 1 for x in cur) + len(w[2])
        too_long = cur and (len(cur) >= max_words or text_len > max_chars)
        after_punct = len(cur) >= 2 and SENTENCE_END.search(cur[-1][2])
        if too_long or after_punct:
            chunks.append(cur)
            cur = []
        cur.append(w)
    if cur:
        # Ein einzelnes Rest-Wort an das vorige Häppchen hängen, wenn es noch passt.
        if chunks and len(cur) == 1 and len(chunks[-1]) < max_words + 1 and not SENTENCE_END.search(chunks[-1][-1][2]):
            chunks[-1].extend(cur)
        else:
            chunks.append(cur)
    return chunks


def mix_clips(ffmpeg, clips, total, out_path):
    """Setzt Clips [(pfad, start_sekunden)] an ihre Startzeiten, Gesamtlänge `total`."""
    cmd = [ffmpeg, "-hide_banner", "-y"]
    for clip, _ in clips:
        cmd += ["-i", str(clip)]
    filters = []
    for i, (_, start) in enumerate(clips):
        ms = int(round(start * 1000))
        filters.append(f"[{i}:a]aresample=48000,aformat=channel_layouts=mono,adelay={ms}|{ms}[a{i}]")
    labels = "".join(f"[a{i}]" for i in range(len(clips)))
    if len(clips) == 1:
        filters.append(f"{labels}apad=whole_dur={total},atrim=0:{total}[out]")
    else:
        filters.append(f"{labels}amix=inputs={len(clips)}:duration=longest:normalize=0,apad=whole_dur={total},atrim=0:{total}[out]")
    cmd += ["-filter_complex", ";".join(filters), "-map", "[out]", "-c:a", "libmp3lame", "-q:a", "3", str(out_path)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit(f"FFmpeg-Fehler:\n{r.stderr[-800:]}")


async def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("input", help="story.json oder Beat-Liste")
    ap.add_argument("--out-dir", help="Ausgabeordner (schreibt vo.mp3, vo-<sprecher>.mp3, captions.json)")
    ap.add_argument("--out", help="Ausgabe-MP3 (statt --out-dir)")
    ap.add_argument("--captions", help="Ausgabe-JSON (statt --out-dir)")
    ap.add_argument("--voice", default="de-DE-ChristophNeural", help="Standardstimme, z. B. de-DE-KatjaNeural, en-US-GuyNeural")
    ap.add_argument("--voices", help='JSON: Stimme je Figur, z. B. {"robo":"de-DE-ConradNeural"}')
    ap.add_argument("--rate", default="+10%", help="Sprechtempo, z. B. +10%% oder -5%%")
    ap.add_argument("--lead", type=float, default=0.3, help="Stille vor dem ersten Beat (s)")
    ap.add_argument("--gap", type=float, default=0.25, help="Standardpause zwischen Beats (s)")
    ap.add_argument("--tail", type=float, default=1.2, help="Stille nach dem letzten Beat (s)")
    ap.add_argument("--duration", type=float, help="Gesamtlänge erzwingen (Standard: Ende des letzten Beats + tail)")
    ap.add_argument("--speaker", help="Speaker für Beats ohne Angabe (Standard: erste Figur)")
    ap.add_argument("--ffmpeg")
    args = ap.parse_args()

    if not args.out_dir and not (args.out and args.captions):
        sys.exit("Entweder --out-dir oder --out zusammen mit --captions angeben.")
    out_dir = Path(args.out_dir) if args.out_dir else None
    out_path = Path(args.out) if args.out else out_dir / "vo.mp3"
    cap_path = Path(args.captions) if args.captions else out_dir / "captions.json"
    for p in (out_path, cap_path):
        p.parent.mkdir(parents=True, exist_ok=True)

    ffmpeg = find_ffmpeg(args.ffmpeg)
    data = json.loads(Path(args.input).read_text(encoding="utf-8"))
    beats = data["beats"] if isinstance(data, dict) else data
    characters = data.get("characters", []) if isinstance(data, dict) else []
    voices = {c["id"]: c["voice"] for c in characters if c.get("voice")}
    pitches = {c["id"]: c["pitch"] for c in characters if c.get("pitch")}
    if args.voices:
        voices.update(json.loads(args.voices))
    default_speaker = args.speaker or (characters[0]["id"] if characters else None)
    fixed = all("start" in b for b in beats)

    beat_info, captions, clips = [], [], []
    with tempfile.TemporaryDirectory() as tmp:
        cursor = args.lead
        for i, beat in enumerate(beats):
            speaker = beat.get("speaker") or default_speaker
            voice = beat.get("voice") or voices.get(speaker) or args.voice
            clip = Path(tmp) / f"line{i}.mp3"
            words = await synth(beat["text"], voice, beat.get("rate", args.rate), clip, beat.get("pitch") or pitches.get(speaker) or "+0Hz")
            length = probe_duration(ffmpeg, clip)
            if not words:
                words = fallback_words(beat["text"], length)
            # Der Dienst liefert Wörter ohne Satzzeichen. Passt die Anzahl, kommen sie aus dem Originaltext zurück.
            tokens = beat["text"].split()
            if len(tokens) == len(words):
                words = [(a, b, tok) for (a, b, _), tok in zip(words, tokens)]

            start = float(beat["start"]) if fixed else cursor + (beat.get("pause", args.gap) if i else 0)
            end = start + max(length, words[-1][1])
            cursor = end
            clips.append((clip, start, speaker))
            beat_info.append({"index": i, "speaker": speaker, "start": round(start, 3), "end": round(end, 3), "text": beat["text"]})

            for ch in chunk_words(words):
                entry = {
                    "start": round(start + ch[0][0], 3),
                    "end": round(start + ch[-1][1] + 0.12, 3),
                    "text": " ".join(w[2] for w in ch),
                    "beat": i,
                    "words": [{"start": round(start + a, 3), "end": round(start + b, 3), "text": w} for a, b, w in ch],
                }
                if speaker:
                    entry["speaker"] = speaker
                captions.append(entry)

        # Untertitel dürfen sich nicht überlappen: Ende auf den nächsten Start kürzen.
        for a, b in zip(captions, captions[1:]):
            if a["end"] > b["start"] - 0.02:
                a["end"] = round(b["start"] - 0.02, 3)

        total = args.duration or round(beat_info[-1]["end"] + args.tail, 2)
        mix_clips(ffmpeg, [(c, s) for c, s, _ in clips], total, out_path)
        tracks = {}
        speakers = sorted({sp for _, _, sp in clips if sp})
        if out_dir and len(speakers) > 0:
            for sp in speakers:
                track = out_dir / f"vo-{sp}.mp3"
                mix_clips(ffmpeg, [(c, s) for c, s, who in clips if who == sp], total, track)
                tracks[sp] = f"audio/{track.name}"

    result = {"duration": total, "beats": beat_info, "captions": captions, "tracks": tracks}
    cap_path.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    words_total = sum(len(b["text"].split()) for b in beat_info)
    print(f"Voiceover: {out_path} ({total:.1f}s, {words_total} Wörter, {len(speakers)} Sprecher), Untertitel: {cap_path} ({len(captions)} Häppchen)")


if __name__ == "__main__":
    asyncio.run(main())
