"""Лист проб: python3 sheetpv.py <выход.png> s01 s02 … (по всем кадрам каждого плана, глазок — с оптикой)"""
import sys, glob, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image, ImageDraw
from peep_post import peep
F = '/tmp/claude-0/s/766751929080/scratchpad/h3d/fr/'; pre = os.environ.get('OUT', 'pv_'); w = int(os.environ.get('CW', 270)); rows = []; out, names = sys.argv[1], sys.argv[2:]; per = int(os.environ.get('PER', 6))
L = []
for n in names:
    for f in sorted(glob.glob(f'{F}{pre}{n}/*.jpg')):
        im = Image.open(f).convert('RGB'); im = peep(im) if n in ('s01', 's04', 's05', 's19', 's24', 's26') else im; im = im.resize((w, w*16//9)); ImageDraw.Draw(im).text((6, 4), f'{n} {os.path.basename(f)[:-4]}', fill=(255, 220, 0)); L.append(im)
R = -(-len(L)//per); o = Image.new('RGB', (per*(w+4), R*(w*16//9+4)))
for i, im in enumerate(L): o.paste(im, ((i % per)*(w+4), (i//per)*(w*16//9+4)))
o.save(out); print(len(L), o.size)
