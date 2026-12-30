#!/bin/bash
# prev.sh s01 s02 … — параллельные черновые раскадровки (каждый план = полоса кадров)
S=/tmp/claude-0/s/766751929080/scratchpad/h3d; H=$(dirname "$0"); K=${K:-5}
for s in "$@"; do ( $S/bvenv/bin/python -I $H/shots.py $s prev $K 2>&1 | grep -E "Error|line [0-9]|кадров|рендер|QA" | grep -v CUEW ) & [ $(jobs -r | wc -l) -ge 2 ] && wait -n; done; wait
python3 - "$@" <<'P'
import sys,glob
from PIL import Image
S='/tmp/claude-0/s/766751929080/scratchpad/h3d/'; rows=[sorted(glob.glob(S+f'fr/p_{s}/*.jpg')) for s in sys.argv[1:]]; w=max(map(len,rows))
o=Image.new('RGB',(w*364,len(rows)*644))
for j,r in enumerate(rows):
    for i,f in enumerate(r): o.paste(Image.open(f),(i*364,j*644))
import os; o.save(S+'out/'+os.environ.get('OUT','prev')+'.png')
P
