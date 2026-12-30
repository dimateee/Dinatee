from PIL import Image
import sys
O='/tmp/claude-0/s/766751929080/scratchpad/h3d/out/'
for a in sys.argv[1:]:
    i=Image.open(O+a+'.png'); w,h=i.size; n=h//644; c=(n+1)//2; o=Image.new('RGB',(w*2+20,c*644))
    for k in range(n): o.paste(i.crop((0,k*644,w,k*644+644)),((k//c)*(w+20),(k%c)*644))
    o.resize((o.width*2//3,o.height*2//3)).save(O+a+'2.png')
