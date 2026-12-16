# Islas anchas para Run Pudu Run: tramos del centro de island.png (sin espejar) unidos con fundido,
# con profundidades y bocados distintos. Genera assets/isl/isl_<ancho>_<variante>.webp para cada isla ancha de los niveles.
# Uso: python3 tools/islas_anchas.py   (lee los niveles de tools/niveles.js)
from PIL import Image, ImageDraw, ImageFilter, ImageOps, ImageEnhance, ImageChops
import math, random
import os
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets')+'/'
isl=Image.open(A+'island.png').convert('RGBA')
H=176; OV=28
def ramp(im, left=True, right=True):
    im=im.copy(); a=im.split()[-1]; f=Image.new('L',im.size,255); d=ImageDraw.Draw(f)
    for i in range(OV):
        v=int(255*(i+0.5)/OV)
        if left: d.line([(i,0),(i,im.height)],fill=v)
        if right: d.line([(im.width-1-i,0),(im.width-1-i,im.height)],fill=v)
    im.putalpha(ImageChops.multiply(a,f)); return im
def wide(w, seed=1):
    R=random.Random(seed)
    srcs=[(36,164),(92,220),(60,188)]           # tramos del centro de la isla (128 px), sin espejar
    capL=isl.crop((0,0,80+OV,H)); capR=isl.crop((176-OV,0,256,H))
    inner=w-160                                  # ancho a cubrir entre los dos extremos
    n=max(1,math.ceil((inner+OV)/(128-OV)))
    step=(inner+OV-128)/(n-1) if n>1 else 0
    c=Image.new('RGBA',(w,H+40))
    c.alpha_composite(capL,(0,0))
    last=None
    for i in range(n):
        k=R.choice([j for j in range(len(srcs)) if j!=last]); last=k
        a,b=srcs[k]; ch=ImageEnhance.Brightness(isl.crop((a,0,b,H))).enhance(R.uniform(0.92,1.06))
        sy=R.uniform(0.84,1.14); top=ch.crop((0,0,128,24)); body=ch.crop((0,24,128,H)).resize((128,int((H-24)*sy))); ch=Image.new('RGBA',(128,24+body.height)); ch.alpha_composite(body,(0,24)); ch.alpha_composite(top,(0,0))
        x=int(80-OV+i*step) if n>1 else int(80+(inner-128)/2)
        c.alpha_composite(ramp(ch,right=False),(x,0))
    c.alpha_composite(ramp(capR,right=False),(w-80-OV,0))
    # bocados suaves en la panza para que el borde no se repita
    m=Image.new('L',c.size,255); d=ImageDraw.Draw(m); ph=[R.uniform(0,6.3) for _ in range(3)]
    pts=[]
    for x in range(0,w+1,4):
        t=x/w; e=min(1,min(t,1-t)*5)
        cut=e*max(0,10+12*math.sin(x*0.023+ph[0])+7*math.sin(x*0.061+ph[1])+4*math.sin(x*0.14+ph[2]))
        pts.append((x,H+40-cut*2.2))
    d.polygon(pts+[(w,H+40),(0,H+40)],fill=0); m=m.filter(ImageFilter.GaussianBlur(1.6))
    a=ImageChops.multiply(c.split()[-1],m)
    # redondea las esquinas de los escalones entre tramos (solo en la panza)
    r=a.filter(ImageFilter.GaussianBlur(3.5)).point(lambda v: max(0,min(255,int((v-110)*2.4+128))))
    r=ImageChops.multiply(r, a.filter(ImageFilter.MaxFilter(3)))
    keep=Image.new('L',a.size,0); ImageDraw.Draw(keep).rectangle([0,0,a.width,118],fill=255); keep=keep.filter(ImageFilter.GaussianBlur(8))
    c.putalpha(Image.composite(a,r,keep))
    return c
if __name__=='__main__' and False:
    bg=Image.new('RGBA',(1500,800),(70,110,118,255)); y=20
    for w,sd in [(300,1),(380,2),(560,3),(820,4)]:
        bg.alpha_composite(wide(w,sd),(40,y)); y+=195
    bg.alpha_composite(isl,(1000,40))
    bg.save('/root/test/wide.png')

if __name__=='__main__':
    import json, os
    here=os.path.dirname(os.path.abspath(__file__)); out=os.path.join(here,'..','assets','isl'); os.makedirs(out,exist_ok=True)
    lv=json.load(open(os.path.join(here,'niveles.js')))
    need=set()
    for L in lv:
        for x,y,w in L.get('islands',[]):
            if w>260: need.add((w, int(x/100+0.5)%2))
        for m in L.get('movers',[]):
            if len(m)>5 and m[5]>260: need.add((m[5], int(m[0]/100+0.5)%2))
    for w,v in sorted(need):
        im=wide(w, seed=w*7+v*131)
        im.save(os.path.join(out,f'isl_{w}_{v}.webp'),'WEBP',quality=88,method=6)
        print(f'isl_{w}_{v}', im.size)
