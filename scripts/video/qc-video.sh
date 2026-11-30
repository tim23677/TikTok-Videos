#!/usr/bin/env bash
# Technische Qualitätsprüfung eines fertigen Videos gegen das Zielformat und eine Kontaktbogen-Datei zum Ansehen.
# Aufruf: bash scripts/video/qc-video.sh output/video.mp4 [--min 20] [--max 61] [--lufs-min -16] [--lufs-max -12]
# Exit 0 nur, wenn alle harten Prüfungen bestehen. Der Kontaktbogen liegt neben dem Video (.qc.png).
set -uo pipefail
F="${1:-}"; shift || true
MIN=20; MAX=61; LMIN=-16; LMAX=-12
while [ $# -gt 0 ]; do case "$1" in --min) MIN="$2"; shift 2;; --max) MAX="$2"; shift 2;; --lufs-min) LMIN="$2"; shift 2;; --lufs-max) LMAX="$2"; shift 2;; *) shift;; esac; done
[ -f "$F" ] || { echo "Datei fehlt: $F"; exit 2; }
python3 -I - "$F" "$MIN" "$MAX" "$LMIN" "$LMAX" <<'PY'
import json,subprocess,sys,re,os
f,mn,mx,lmin,lmax=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]),float(sys.argv[4]),float(sys.argv[5])
p=json.loads(subprocess.run(["ffprobe","-v","error","-print_format","json","-show_format","-show_streams",f],capture_output=True,text=True).stdout)
v=next((s for s in p["streams"] if s["codec_type"]=="video"),None); a=next((s for s in p["streams"] if s["codec_type"]=="audio"),None)
dur=float(p["format"]["duration"]); res=[]
def chk(name,ok,val,hard=True): res.append((name,ok,val,hard))
chk("Container MP4","mp4" in p["format"]["format_name"],p["format"]["format_name"])
chk("Videocodec H.264",bool(v) and v["codec_name"]=="h264",v and v["codec_name"])
chk("Pixelformat yuv420p",bool(v) and v["pix_fmt"]=="yuv420p",v and v["pix_fmt"])
chk("Auflösung 1080x1920",bool(v) and (v["width"],v["height"])==(1080,1920),v and f'{v["width"]}x{v["height"]}')
num,den=(map(int,v["r_frame_rate"].split("/")) if v else (0,1))
chk("30 fps",den and num/den==30,v and v["r_frame_rate"])
chk("Audiocodec AAC",bool(a) and a["codec_name"]=="aac",a and a["codec_name"])
chk("Audio 48 kHz Stereo",bool(a) and a["sample_rate"]=="48000" and a["channels"]==2,a and f'{a["sample_rate"]} Hz, {a["channels"]} Kanäle')
chk(f"Länge {mn:g} bis {mx:g} s",mn<=dur<=mx,f"{dur:.2f} s")
# faststart: moov vor mdat
head=open(f,"rb").read(65536); chk("Faststart (moov vorn)",b"moov" in head and (head.find(b"moov")<head.find(b"mdat") or head.find(b"mdat")==-1),"ja" if b"moov" in head else "nein",False)
chk("Dateigröße unter 200 MB",os.path.getsize(f)<200e6,f"{os.path.getsize(f)/1e6:.1f} MB",False)
if a:
    r=subprocess.run(["ffmpeg","-nostats","-i",f,"-af","ebur128=peak=true","-f","null","-"],capture_output=True,text=True).stderr
    summ=r[r.rfind("Summary:"):]
    I=re.search(r"I:\s+(-?[\d.]+) LUFS",summ); T=re.search(r"Peak:\s+(-?[\d.]+) dBFS",summ)
    if I: chk(f"Lautheit {lmin:g} bis {lmax:g} LUFS",lmin<=float(I.group(1))<=lmax,f"{I.group(1)} LUFS")
    if T: chk("True Peak höchstens -1 dBTP",float(T.group(1))<=-1.0,f"{T.group(1)} dBTP")
    s=subprocess.run(["ffmpeg","-nostats","-t","1","-i",f,"-af","silencedetect=n=-45dB:d=0.8","-f","null","-"],capture_output=True,text=True).stderr
    chk("Kein Stille-Start (erste Sekunde)","silence_start: 0" not in s,"Stille am Anfang" if "silence_start: 0" in s else "Ton von Beginn an",False)
b=subprocess.run(["ffmpeg","-nostats","-t","2","-i",f,"-vf","blackdetect=d=0.4:pix_th=0.1","-an","-f","null","-"],capture_output=True,text=True).stderr
chk("Kein Schwarzbild in den ersten 2 s (Hook)","black_start:0" not in b,"Schwarzbild am Anfang" if "black_start:0" in b else "Bild von Beginn an",False)
bad=0
for n,ok,val,hard in res:
    tag="OK     " if ok else ("FEHLER " if hard else "WARNUNG")
    print(f"{tag} {n}: {val}"); bad+= (not ok) and hard
print("Ergebnis:", "bestanden" if not bad else f"{bad} harte Prüfung(en) nicht bestanden")
sys.exit(1 if bad else 0)
PY
rc=$?
sheet="${F%.*}.qc.png"
ffmpeg -v error -y -i "$F" -vf "fps=1/5,scale=270:-1,tile=6x2:padding=4:margin=4" -frames:v 1 "$sheet" && echo "Kontaktbogen: $sheet (alle 5 s ein Bild, mit Read ansehen)"
exit $rc
