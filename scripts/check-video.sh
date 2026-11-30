#!/usr/bin/env bash
# Prüft ein fertiges Video gegen die Vorgaben dieses Projekts.
# Aufruf: bash scripts/check-video.sh output/video.mp4
# Rückgabe: 0 wenn alles passt, 1 bei Abweichungen, 2 bei Aufruffehlern.
set -u
F="${1:-}"
[ -n "$F" ] && [ -f "$F" ] || { echo "Aufruf: bash scripts/check-video.sh <video.mp4>" >&2; exit 2; }
command -v ffprobe >/dev/null || { echo "ffprobe fehlt (ffmpeg installieren)" >&2; exit 2; }
command -v ffmpeg >/dev/null || { echo "ffmpeg fehlt" >&2; exit 2; }

FAIL=0
bad(){ echo "FEHLER: $*"; FAIL=1; }
ok(){ echo "ok:     $*"; }
warn(){ echo "Hinweis: $*"; }

v(){ ffprobe -v error -select_streams v:0 -show_entries "stream=$1" -of default=nw=1:nk=1 "$F" | head -n1; }
a(){ ffprobe -v error -select_streams a:0 -show_entries "stream=$1" -of default=nw=1:nk=1 "$F" | head -n1; }

CONT="$(ffprobe -v error -show_entries format=format_name -of default=nw=1:nk=1 "$F")"
case "$CONT" in *mp4*) ok "Container mp4";; *) bad "Container ist $CONT, erwartet mp4";; esac

VC="$(v codec_name)"; [ "$VC" = "h264" ] && ok "Video h264" || bad "Videocodec $VC, erwartet h264"
PF="$(v pix_fmt)"; [ "$PF" = "yuv420p" ] && ok "Pixelformat yuv420p" || bad "Pixelformat $PF, erwartet yuv420p (sonst spielen manche Geräte das Video nicht ab)"
W="$(v width)"; H="$(v height)"
[ "$W" = "1080" ] && [ "$H" = "1920" ] && ok "Auflösung 1080x1920" || bad "Auflösung ${W}x${H}, erwartet 1080x1920"
FR="$(v r_frame_rate)"
FPS="$(awk -F/ '{ if ($2>0) printf "%.2f", $1/$2; else print $1 }' <<<"$FR")"
[ "$FPS" = "30.00" ] && ok "30 fps" || bad "Bildrate $FPS, erwartet 30"

AC="$(a codec_name)"
if [ -z "$AC" ]; then bad "keine Tonspur"; else
  [ "$AC" = "aac" ] && ok "Ton aac" || bad "Tonformat $AC, erwartet aac"
fi

DUR="$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$F")"
if awk -v d="$DUR" 'BEGIN{exit !(d>=20 && d<=45)}'; then ok "Dauer $(printf '%.1f' "$DUR") s"; else bad "Dauer $(printf '%.1f' "$DUR") s, erwartet 20 bis 45"; fi
awk -v d="$DUR" 'BEGIN{exit !(d>35)}' && warn "Dauer über 35 s, Ziel sind 25 bis 35 s"

SIZE="$(stat -c %s "$F" 2>/dev/null || stat -f %z "$F")"
awk -v s="$SIZE" 'BEGIN{exit !(s>287*1024*1024)}' && bad "Datei über 287 MB"
BR="$(ffprobe -v error -show_entries format=bit_rate -of default=nw=1:nk=1 "$F")"
awk -v b="$BR" 'BEGIN{exit !(b>0 && b<4000000)}' && warn "Bitrate unter 4 Mbit/s, Bild kann matschig wirken"

if [ -n "$AC" ]; then
  LOUD="$(ffmpeg -nostats -hide_banner -i "$F" -af ebur128=peak=true -f null - 2>&1 | awk '/I:/ {i=$2} /Peak:/ {p=$2} END{print i" "p}')"
  I="${LOUD% *}"; P="${LOUD#* }"
  if [ -n "$I" ] && [ "$I" != " " ]; then
    awk -v i="$I" 'BEGIN{exit !(i<-20)}' && warn "Lautheit $I LUFS, eher leise (Ziel um -14 LUFS)"
    awk -v i="$I" 'BEGIN{exit !(i>-9)}' && warn "Lautheit $I LUFS, eher laut (Ziel um -14 LUFS)"
    awk -v p="$P" 'BEGIN{exit !(p>-0.5)}' && bad "True Peak $P dBTP, Übersteuerung"
    ok "Lautheit $I LUFS, True Peak $P dBTP"
  fi
fi

BLACK="$(ffmpeg -nostats -hide_banner -i "$F" -vf blackdetect=d=0.3:pix_th=0.05 -an -f null - 2>&1 | grep -c 'black_start')"
[ "$BLACK" = "0" ] && ok "keine schwarzen Bilder über 0,3 s" || bad "$BLACK schwarze Stelle(n) über 0,3 s"
FREEZE="$(ffmpeg -nostats -hide_banner -i "$F" -vf freezedetect=n=0.003:d=2 -an -f null - 2>&1 | grep -c 'freeze_start')"
[ "$FREEZE" = "0" ] && ok "keine Standbilder über 2 s" || bad "$FREEZE Standbild(er) über 2 s (Tempo)"

CUTS="$(ffmpeg -nostats -hide_banner -i "$F" -vf "select='gt(scene,0.3)',showinfo" -an -f null - 2>&1 | grep -c 'pts_time')"
if awk -v c="$CUTS" -v d="$DUR" 'BEGIN{exit !(d>0 && c/d < 0.2)}'; then warn "Nur $CUTS erkannte Schnitte in $(printf '%.0f' "$DUR") s, mehr Bildwechsel prüfen (Ziel alle 1,5 bis 3 s)"; else ok "$CUTS erkannte Bildwechsel"; fi

echo
[ "$FAIL" = 0 ] && echo "Ergebnis: bestanden" || echo "Ergebnis: nicht bestanden"
exit "$FAIL"
