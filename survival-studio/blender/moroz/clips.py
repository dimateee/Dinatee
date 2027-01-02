"""Кадры планов → RIFE (каждый план отдельно) → оптика глазка → клипы 1080×1920, 30 к/с для Remotion.
python3 clips.py <приставка кадров> [s01 s02 …]   — если кадры с шагом 4 (проба), просто держим кадр."""
import subprocess, sys, os, glob, shutil, json, re, numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
H_ = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H_); from peep_post import peep
S = '/tmp/claude-0/s/766751929080/scratchpad/h3d'; R = f'{S}/rife/bin/rife-ncnn-vulkan-20221029-ubuntu'; OUT = os.path.normpath(H_+'/../../video/public/moroz/clips'); os.makedirs(OUT, exist_ok=True)
SH = {s['id']: s for s in json.load(open(os.path.normpath(H_+'/../../video/src/captions/moroz1.shots.json')))}; PEEP = ('s01', 's04', 's05', 's19', 's24', 's26'); GM = json.load(open(H_+'/gamma.json')) if os.path.exists(H_+'/gamma.json') else {}
def clip(pre, sid):
    N = round(SH[sid]['t1']*30)-round(SH[sid]['t0']*30); fr = sorted(glob.glob(f'{S}/fr/{pre}{sid}/*.jpg')); nums = [int(os.path.basename(f)[:-4]) for f in fr]; step = nums[1]-nums[0]; assert all(b-a == step for a, b in zip(nums, nums[1:])) and nums[0] == 1 and nums[-1]+step > N, (sid, N, nums[-3:])
    t = f'{S}/tmp_{sid}'; shutil.rmtree(t, ignore_errors=True); [os.makedirs(t+d) for d in ('/i', '/o', '/p')]; W, H = Image.open(fr[0]).size; PW = -(-W//64)*64; PH = -(-H//64)*64
    for k, f in enumerate(fr): a = np.asarray(Image.open(f).convert('RGB')); Image.fromarray(np.pad(a, ((0, PH-H), (0, PW-W), (0, 0)), 'edge')).save(f'{t}/i/{k+1:04d}.png', compress_level=1)
    if step == 2:
        subprocess.run(['./rife-ncnn-vulkan', '-i', t+'/i', '-o', t+'/o', '-m', 'rife-v4.6', '-g', '-1', '-j', '1:3:2'], cwd=R, capture_output=True); fs = sorted(glob.glob(t+'/o/*.png')); assert len(fs) == 2*len(fr), (sid, len(fs), len(fr))
    else: fs = [f for f in sorted(glob.glob(t+'/i/*.png')) for _ in range(step)]
    fs = fs[:N]
    def one(i):
        im = Image.open(fs[i]).convert('RGB').crop((0, 0, W, H)); im = peep(im, seed=i) if sid in PEEP else im; im.save(f'{t}/p/{i+1:04d}.png', compress_level=1)
    with ThreadPoolExecutor(4) as ex: list(ex.map(one, range(N)))
    g = GM.get(sid, 1.0); vf = f'hqdn3d=1.2:1.0:2.5:2.5,scale=1080:1920:flags=lanczos,cas=.40,eq=gamma={g}:saturation=1.03,noise=alls=4:allf=t,format=yuv420p'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '30', '-i', t+'/p/%04d.png', '-vf', vf, '-c:v', 'libx264', '-preset', 'fast', '-crf', '15', '-g', '15', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', f'{OUT}/{sid}.mp4'], check=True); shutil.rmtree(t); print(sid, 'шаг', step, 'кадров', N, os.path.getsize(f'{OUT}/{sid}.mp4')//1024, 'КБ', flush=True)
if __name__ == '__main__':
    for sid in sys.argv[2:] or SH: clip(sys.argv[1], sid)
