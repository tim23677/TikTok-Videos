#!/usr/bin/env bash
# Setzt Bild, Stimme, Musik und Untertitel zum fertigen MP4 zusammen (H.264, AAC, 1080x1920, 30 fps).
#
# Aufruf:
#   bash scripts/video/assemble.sh --video "projects/X/renders/f_%04d.png" --voice stimme.mp3 \
#        --captions captions.ass --out output/X.mp4 [--music assets/music/x.mp3] [--fps 30] [--fade-out 1.0]
#   --video  Bildfolge (mit %04d) oder Videodatei
#   --fps    Bildrate der Bildfolge (Standard 30). Bei Render mit weniger Bildern pro Sekunde den echten Wert angeben,
#            der Export wird dann auf 30 fps aufgefüllt.
#   Die Länge richtet sich nach der Stimme plus 0,5 s Nachlauf. Ist das Bild kürzer, hält das letzte Bild an.
set -euo pipefail
VIDEO=""; VOICE=""; MUSIC=""; CAPS=""; OUT=""; FPS=30; FADE=1.0; TAIL=0.5; LUFS=-14
while [ $# -gt 0 ]; do case "$1" in
  --video) VIDEO="$2"; shift 2;; --voice) VOICE="$2"; shift 2;; --music) MUSIC="$2"; shift 2;;
  --captions) CAPS="$2"; shift 2;; --out) OUT="$2"; shift 2;; --fps) FPS="$2"; shift 2;;
  --fade-out) FADE="$2"; shift 2;; --tail) TAIL="$2"; shift 2;; --lufs) LUFS="$2"; shift 2;;
  *) echo "unbekannte Option $1"; exit 2;; esac; done
[ -n "$VIDEO" ] && [ -n "$VOICE" ] && [ -n "$OUT" ] || { sed -n '2,11p' "$0"; exit 2; }
[ -f "$VOICE" ] || { echo "Stimme nicht gefunden: $VOICE"; exit 1; }
[ -z "$CAPS" ] || [ -f "$CAPS" ] || { echo "Untertitel nicht gefunden: $CAPS"; exit 1; }
[ -z "$MUSIC" ] || [ -f "$MUSIC" ] || { echo "Musik nicht gefunden: $MUSIC"; exit 1; }
mkdir -p "$(dirname "$OUT")"

vdur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$VOICE")
total=$(python3 -c "print(round($vdur + $TAIL, 3))")
fo=$(python3 -c "print(max(round($total - $FADE, 3), 0))")
echo "Stimme ${vdur}s, Gesamtlänge ${total}s"

if [[ "$VIDEO" == *%* ]]; then vin=(-framerate "$FPS" -i "$VIDEO"); else vin=(-i "$VIDEO"); fi

vf="scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920,setsar=1"
[ "$FPS" = "30" ] || vf="$vf,fps=30"
vf="$vf,fps=30,tpad=stop_mode=clone:stop_duration=${total},format=yuv420p"
if [ -n "$CAPS" ]; then
  esc=${CAPS//\\/\\\\}; esc=${esc//:/\\:}; esc=${esc//\'/\\\'}
  vf="$vf,ass='${esc}'"
fi
vf="$vf,trim=duration=${total},setpts=PTS-STARTPTS"

inputs=("${vin[@]}" -i "$VOICE")
if [ -n "$MUSIC" ]; then
  inputs+=(-stream_loop -1 -i "$MUSIC")
  af="[1:a]aresample=48000,apad,atrim=0:${total},asplit=2[v1][v2];[2:a]aresample=48000,volume=-20dB,atrim=0:${total}[m];[m][v2]sidechaincompress=threshold=0.04:ratio=8:attack=20:release=400[md];[v1][md]amix=inputs=2:duration=first:normalize=0,afade=t=out:st=${fo}:d=${FADE},loudnorm=I=${LUFS}:TP=-1.0:LRA=11[a]"
else
  af="[1:a]aresample=48000,apad,atrim=0:${total},afade=t=out:st=${fo}:d=${FADE},loudnorm=I=${LUFS}:TP=-1.0:LRA=11[a]"
fi

ffmpeg -v error -stats -y "${inputs[@]}" -filter_complex "[0:v]${vf}[v];${af}" -map "[v]" -map "[a]" \
  -c:v libx264 -preset medium -crf 18 -profile:v high -pix_fmt yuv420p -r 30 -g 60 \
  -c:a aac -b:a 192k -ar 48000 -ac 2 -movflags +faststart -t "$total" "$OUT"
echo "fertig: $OUT"
