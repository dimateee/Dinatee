"""Кадры плана → клип 1080×1920, 24 к/с: RIFE достраивает пропущенные кадры (шаг 2), лёгкий шумодав, лупа.
python3 post.py <план…>   (без аргументов — всё, что уже отрендерено по очереди q.txt.done)"""
import subprocess, sys, os, glob, shutil
import numpy as np
S = '/tmp/claude-0/s/766751929080/scratchpad/h3d'; R = f'{S}/rife/bin/rife-ncnn-vulkan-20221029-ubuntu'; OUT = f'{S}/clips'; os.makedirs(OUT, exist_ok=True)
W, H, PW = 720, 1280, 768
GAM = dict(s43=1.08, s44=1.08, s42=1.14, s01=1.14, s02=1.16, s27=1.16, s28=1.14, s29=1.10, s30=1.06, s41=1.14, s35=1.15, s36=1.12, s23=1.15, s22=1.10, s24=1.10)   # подъём тёмных планов: телефон, дневной свет
def rd(p): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-pix_fmt','rgb24','-f','rawvideo','-'], capture_output=True).stdout, 'u1').reshape(H, -1, 3)
def wr(p, a): subprocess.run(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{a.shape[1]}x{a.shape[0]}','-i','-',p], input=a.tobytes())
Q = dict(l.split()[:2] for l in open(f'{S}/q.txt.done') if l.strip())
for sh in sys.argv[1:] or list(Q):
    out = f'{OUT}/{sh}.mp4'; fr = sorted(glob.glob(f'{S}/fr/{sh}/*.jpg')); nums = [int(os.path.basename(f)[:-4]) for f in fr]
    if not fr or (len(sys.argv) < 2 and os.path.exists(out) and os.path.getmtime(out) > os.path.getmtime(fr[-1])): continue
    step = nums[1]-nums[0]; t = f'{S}/tmp_{sh}'; shutil.rmtree(t, ignore_errors=True); os.makedirs(t+'/i'); os.makedirs(t+'/o'); os.makedirs(t+'/f')
    assert all(b-a == step for a, b in zip(nums, nums[1:])), f'{sh}: пропуски кадров {nums}'
    if step == 2:
        for k, f in enumerate(fr): a = rd(f); wr(f'{t}/i/{k+1:04d}.png', np.pad(a, ((0,0),(0,PW-W),(0,0)), 'edge'))
        subprocess.run(['./rife-ncnn-vulkan','-i',t+'/i','-o',t+'/o','-m','rife-v4.6','-g','-1','-j','1:2:1'], cwd=R, capture_output=True)
        src = f'{t}/o/%08d.png'; n = len(glob.glob(t+'/o/*.png')); assert n == 2*len(fr), (n, len(fr))
    else:
        for k, f in enumerate(fr): os.symlink(f, f'{t}/f/{k+1:04d}.jpg')
        src = f'{t}/f/%04d.jpg'; n = len(fr)
    # hqdn3d гасит мерцание шумодава; cas — резкость (зерно — в финальном кодировании)
    vf = f'crop={W}:{H}:0:0,hqdn3d=1.2:1.0:3.0:3.0,scale=1080:1920:flags=lanczos,cas=.45'+(f',eq=gamma={GAM[sh]}:saturation=1.05' if sh in GAM else '')+',format=yuv420p'
    subprocess.run(['ffmpeg','-v','error','-y','-framerate','24','-i',src,'-vf',vf,'-c:v','libx264','-preset','fast','-crf','14','-g','12','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',out], check=True)
    shutil.rmtree(t); print(sh, 'шаг', step, 'кадров', n, os.path.getsize(out)//1024, 'КБ')
