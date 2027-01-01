"""Кадры (шаг 2) → RIFE → клип 1080×1920, 30 к/с. python3 post.py <имя плана> <выход.mp4> [звук.wav] [gamma]"""
import subprocess, sys, os, glob, shutil, numpy as np
S = '/tmp/claude-0/s/766751929080/scratchpad/h3d'; R = f'{S}/rife/bin/rife-ncnn-vulkan-20221029-ubuntu'; sh, out = sys.argv[1:3]; snd = sys.argv[3] if len(sys.argv) > 3 and sys.argv[3] != '-' else None; gm = sys.argv[4] if len(sys.argv) > 4 else '1.0'
W, H, PW = 720, 1280, 768; fr = sorted(glob.glob(f'{S}/fr/{sh}/*.jpg')); nums = [int(os.path.basename(f)[:-4]) for f in fr]; step = nums[1]-nums[0]; assert all(b-a == step for a, b in zip(nums, nums[1:])), nums
t = f'{S}/tmp_{sh}'; shutil.rmtree(t, ignore_errors=True); os.makedirs(t+'/i'); os.makedirs(t+'/o')
rd = lambda p: np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], capture_output=True).stdout, 'u1').reshape(H, W, 3)
for k, f in enumerate(fr): a = np.pad(rd(f), ((0, 0), (0, PW-W), (0, 0)), 'edge'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{PW}x{H}', '-i', '-', f'{t}/i/{k+1:04d}.png'], input=a.tobytes())
if step == 2: subprocess.run(['./rife-ncnn-vulkan', '-i', t+'/i', '-o', t+'/o', '-m', 'rife-v4.6', '-g', '-1', '-j', '1:2:1'], cwd=R, capture_output=True); src = f'{t}/o/%08d.png'; n = len(glob.glob(t+'/o/*.png')); assert n == 2*len(fr), (n, len(fr))
else: src = f'{t}/i/%04d.png'; n = len(fr)
vf = f'crop={W}:{H}:0:0,hqdn3d=1.2:1.0:3.0:3.0,scale=1080:1920:flags=lanczos,cas=.45,eq=gamma={gm}:saturation=1.03,noise=alls=4:allf=t,format=yuv420p'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '30', '-i', src]+(['-i', snd, '-c:a', 'aac', '-b:a', '192k', '-shortest'] if snd else [])+['-vf', vf, '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', out], check=True); shutil.rmtree(t); print(sh, 'шаг', step, 'кадров', n, os.path.getsize(out)//1024, 'КБ')
