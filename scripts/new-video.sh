#!/usr/bin/env bash
# Legt projects/JJJJ-MM-TT-thema aus projects/_vorlage an.
# Aufruf: bash scripts/new-video.sh thema-in-kebab-case
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
[ $# -ge 1 ] || { echo "Aufruf: bash scripts/new-video.sh thema-in-kebab-case" >&2; exit 2; }
SLUG="$(printf '%s' "$*" | sed -e 's/Ä/ae/g;s/Ö/oe/g;s/Ü/ue/g;s/ä/ae/g;s/ö/oe/g;s/ü/ue/g;s/ß/ss/g' | tr '[:upper:]' '[:lower:]' | sed -e 's/[^a-z0-9]\{1,\}/-/g;s/^-//;s/-$//')"
[ -n "$SLUG" ] || { echo "Thema ergibt keinen gültigen Namen." >&2; exit 2; }
DIR="$ROOT/projects/$(date +%F)-$SLUG"
[ ! -e "$DIR" ] || { echo "Existiert schon: $DIR" >&2; exit 1; }
mkdir -p "$DIR/assets"
cp "$ROOT/projects/_vorlage/script.md" "$ROOT/projects/_vorlage/notes.md" "$ROOT/projects/_vorlage/spec.json" "$DIR/"
touch "$DIR/assets/.gitkeep"
echo "$DIR"
