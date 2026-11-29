#!/bin/bash
# usage: sheet.sh out.png file1 file2 ...
out=$1; shift; n=$#; args=(); for f in "$@"; do args+=(-i "$f"); done
ffmpeg -v error -y "${args[@]}" -filter_complex "$(for i in $(seq 0 $((n-1))); do printf "[%d:v]scale=360:-1[s%d];" $i $i; done)$(for i in $(seq 0 $((n-1))); do printf "[s%d]" $i; done)hstack=inputs=$n" -frames:v 1 $out
