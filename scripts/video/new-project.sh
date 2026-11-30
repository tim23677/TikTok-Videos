#!/usr/bin/env bash
# Legt einen Projektordner aus der Vorlage an: projects/JJJJ-MM-TT-thema
# Aufruf: bash scripts/video/new-project.sh thema-in-kleinbuchstaben [JJJJ-MM-TT]
set -euo pipefail
slug="${1:-}"; day="${2:-$(date +%F)}"
[[ "$slug" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]] || { echo "Thema nur aus Kleinbuchstaben, Ziffern und Bindestrichen, z. B. kuehlschrank-geheimnis"; exit 2; }
dir="projects/${day}-${slug}"
[ ! -e "$dir" ] || { echo "existiert schon: $dir"; exit 1; }
cp -r projects/_vorlage "$dir"
mkdir -p "$dir"/assets "$dir"/renders "$dir"/audio
sed -i "s/{{THEMA}}/${slug}/g; s/{{DATUM}}/${day}/g" "$dir"/*.md "$dir"/*.py
echo "angelegt: $dir"; ls "$dir"
