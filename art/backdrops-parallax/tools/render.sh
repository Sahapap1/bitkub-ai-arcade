#!/bin/bash
# render.sh <area> [layers...] → out/<area>/<area>_<layer>.png + preview
S=/home/claude/ext/pixelcore/skills/pixelcore; A=$1; shift; LS=${@:-sky far mid ground}
mkdir -p out/$A /tmp/r
for L in $LS; do
  node $S/scripts/shot.mjs index.html --out /tmp/r/${A}_$L.png --view final,depth --params "area=$A&layer=$L" --strict --viewport 1400x300 --timeout 150000 2>&1 | grep -E "ERROR|errors, [1-9]|warn" | head -3
  python3 tools/split.py /tmp/r/${A}_$L.png /tmp/r/${A}_${L}_depth.png $L out/$A/${A}_$L.png
done
python3 tools/compose.py out/$A $A /tmp/${A}_prev.png && echo "done $A"
