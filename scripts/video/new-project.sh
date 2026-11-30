#!/usr/bin/env bash
# Legt ein neues Videoprojekt an. Ersetzt durch die CLI: python tiktok.py create "Thema" [--mode ...]
# Dieser Aufruf bleibt als Abkürzung erhalten und reicht alle Argumente an die CLI weiter.
exec python3 "$(cd "$(dirname "$0")/../.." && pwd)/tiktok.py" create "$@"
