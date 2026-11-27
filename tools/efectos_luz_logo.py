from PIL import Image, ImageFilter, ImageDraw
import numpy as np
A='/root/g3/assets/'; R='/root/raw/'
# logo nuevo (transparente)
lg=Image.open(R+'ui2/logo.png'); lg=lg.crop(lg.split()[-1].getbbox()); s=560/lg.width
lg=lg.resize((560,round(lg.height*s)),Image.LANCZOS); lg.save(A+'logo.png',optimize=True); print('logo',lg.size)
# derrota
df=Image.open(R+'ui2/defeat_frame.png').resize((1280,720),Image.LANCZOS); df.save(A+'defeat_frame.png',optimize=True)
dt=Image.open(R+'ui2/defeat_title.png'); dt=dt.crop(dt.split()[-1].getbbox()); dt=dt.resize((round(dt.width*0.4),round(dt.height*0.4)),Image.LANCZOS); dt.save(A+'defeat_title.png',optimize=True); print('dtitle',dt.size)
rng=np.random.default_rng(7)
# haces de luz direccionales (fuente abajo-centro)
def rays(seed,W=1024,H=820,n=15):
    r=np.random.default_rng(seed)
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
    dx=xx-W/2; dy=(H-1)-yy
    ang=np.degrees(np.arctan2(dx,dy+1e-3)); rad=np.hypot(dx,dy)/H
    I=np.zeros((H,W),np.float32)
    for _ in range(n):
        c=r.uniform(-62,62); w=r.uniform(1.5,6.5); a=r.uniform(0.25,1.0); L=r.uniform(0.55,1.0)
        I+=a*np.exp(-((ang-c)/w)**2)*np.clip(1-rad/L,0,1)**1.6
    I+=0.5*np.exp(-((ang)/55)**2)*np.clip(1-rad/0.5,0,1)**2   # resplandor base
    I*=np.clip(rad/0.04,0,1)**0.5
    I=np.clip(I/I.max(),0,1)
    im=Image.fromarray((I*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))
    al=np.array(im)
    rgb=np.dstack([np.full_like(al,255),np.full_like(al,232),np.full_like(al,196),al])
    return Image.fromarray(rgb,'RGBA')
rays(1).save(A+'rays_a.png',optimize=True); rays(5,n=11).save(A+'rays_b.png',optimize=True)
# nubes pintadas
def cloud(seed,W=640,H=240):
    r=np.random.default_rng(seed)
    m=Image.new('L',(W,H),0); d=ImageDraw.Draw(m)
    base=H*0.72
    for i in range(int(r.integers(9,15))):
        cx=r.uniform(W*0.12,W*0.88); rr=r.uniform(H*0.16,H*0.36)*(1-abs(cx-W/2)/W)
        cy=base-r.uniform(0,H*0.35)
        d.ellipse((cx-rr*1.3,cy-rr,cx+rr*1.3,cy+rr),fill=255)
    d.ellipse((W*0.14,base-H*0.12,W*0.86,base+H*0.08),fill=255)
    m=m.filter(ImageFilter.GaussianBlur(9)); a=np.array(m).astype(np.float32)/255
    yy=np.linspace(0,1,H)[:,None]*np.ones((1,W))
    top=np.array([255,250,242],np.float32); bot=np.array([176,196,210],np.float32)
    col=top*(1-yy[...,None])+bot*yy[...,None]
    # textura suave
    n=Image.fromarray((r.random((H//8,W//8))*255).astype(np.uint8)).resize((W,H),Image.BICUBIC).filter(ImageFilter.GaussianBlur(6))
    col*= (0.92+0.08*np.array(n)[...,None]/255)
    out=np.dstack([np.clip(col,0,255),a*235]).astype(np.uint8)
    return Image.fromarray(out,'RGBA')
for i in range(4): cloud(10+i).save(A+f'cloud_{i}.png',optimize=True)
