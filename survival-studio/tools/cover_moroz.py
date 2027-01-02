"""Обложка «Деда Мороза»: кадр → оптика глазка → наезд → надпись. python3 cover_moroz.py кадр.jpg cover.png "ОН ЕЩЁ|У ВАС" [наезд] [y лица 0–1 в кадре]"""
import sys, os; H_ = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H_+'/../blender/moroz')
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance
from peep_post import peep
src, out, text = sys.argv[1:4]; z = float(sys.argv[4]) if len(sys.argv) > 4 else 1.12; fy = float(sys.argv[5]) if len(sys.argv) > 5 else .44
W, H = 1080, 1920; im = peep(Image.open(src).convert('RGB').resize((W, H), Image.LANCZOS), up=0)
im = im.resize((round(W*z), round(H*z)), Image.LANCZOS); x = (im.width-W)//2; y = round(fy*im.height-740); o = Image.new('RGB', (W, H)); o.paste(im, (-x, -y))   # лицо на y = 740
o = ImageEnhance.Contrast(ImageEnhance.Brightness(o).enhance(1.12)).enhance(1.06)
g = Image.new('L', (1, H)); [g.putpixel((0, q), int(130*max(0, 1-abs(q-1060)/220))) for q in range(H)]; o = Image.composite(Image.new('RGB', (W, H)), o, g.resize((W, H)))
L = text.split('|'); F = H_+'/../video/public/fonts/InterDisplay-Black.ttf'; sz = 158
while max(ImageFont.truetype(F, sz).getlength(l) for l in L) > 860: sz -= 2
ft = ImageFont.truetype(F, sz); lh = round(sz*1.0); y0 = 1200-lh*len(L); sh = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(sh); pos = [((W-ft.getlength(l))/2, y0+i*lh) for i, l in enumerate(L)]
for l, p in zip(L, pos): d.text((p[0], p[1]+8), l, font=ft, fill=(0, 0, 0, 220), stroke_width=16, stroke_fill=(0, 0, 0, 220))
o.paste(sh.filter(ImageFilter.GaussianBlur(14)), (0, 0), sh.filter(ImageFilter.GaussianBlur(14))); d = ImageDraw.Draw(o)
for i, (l, p) in enumerate(zip(L, pos)): d.text(p, l, font=ft, fill=(255, 255, 255) if i == 0 else (255, 59, 48), stroke_width=10, stroke_fill=(10, 12, 18))
o.save(out, optimize=True); bb = [d.textbbox(p, l, font=ft) for l, p in zip(L, pos)]; print('кегль', sz, 'текст y', round(min(b[1] for b in bb)), '–', round(max(b[3] for b in bb)))
