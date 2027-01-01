"""Оптика глазка для кадра: сдвиг круга вверх, размытие и цветная кайма к краю, зерно. python3 peep_post.py in.jpg out.png [сдвиг доля высоты]"""
import sys, numpy as np
from PIL import Image, ImageFilter
def peep(im, up=.105, seed=0, fov_r=None):
    W, H = im.size; a = np.asarray(im).astype('f4')/255; yy, xx = np.mgrid[0:H, 0:W].astype('f4'); cx, cy = W/2, H/2; r = np.hypot(xx-cx, yy-cy)/(W/2)
    bl = [a]+[np.asarray(im.filter(ImageFilter.GaussianBlur(W*s))).astype('f4')/255 for s in (.0022, .006, .013)]; k = np.clip((r-.70)/.5, 0, 1)*3; o = np.zeros_like(a)
    for i in range(4): w = np.clip(1-np.abs(k-i), 0, 1)[..., None]; o += bl[i]*w
    def scale(ch, s):   # хроматическая кайма: каналы чуть разного увеличения
        x = np.clip(cx+(xx-cx)/s, 0, W-1); y = np.clip(cy+(yy-cy)/s, 0, H-1); return ch[y.astype(int), x.astype(int)]
    o[..., 0] = scale(o[..., 0], 1.006); o[..., 2] = scale(o[..., 2], .994)
    R = 1.16; v = np.clip((R-r)/.17, 0, 1); v = v*v*(3-2*v); o *= v[..., None]*(1-.35*np.clip(r-.5, 0, 1))[..., None]; ring = np.exp(-((r-R-.01)/.012)**2)*.16*(1+.6*np.sin(np.arctan2(yy-cy, xx-cx)*1+2)); o += ring[..., None]*np.array([.9, .7, .4])
    d = int(H*up); q = np.zeros_like(o); q[:H-d] = o[d:]; q += np.random.default_rng(seed).normal(0, .016, (H, W, 1)).astype('f4')*(.35+q.mean(-1, keepdims=True)); return Image.fromarray((np.clip(q, 0, 1)*255).astype('u1'))
if __name__ == '__main__': peep(Image.open(sys.argv[1]).convert('RGB'), float(sys.argv[3]) if len(sys.argv) > 3 else .105).save(sys.argv[2])
