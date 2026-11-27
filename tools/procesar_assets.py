from PIL import Image, ImageOps, ImageFilter
import numpy as np
from scipy import ndimage
A='/root/g3/assets/'
R='/root/raw/'
def save(im,n,q=None):
    if n.endswith('.webp'): im.save(A+n,quality=q or 82,method=6)
    else: im.save(A+n,optimize=True)
def mirror2(im):
    o=Image.new('RGBA',(im.width*2,im.height)); o.paste(im,(0,0)); o.paste(ImageOps.mirror(im),(im.width,0)); return o
LH=540
# ---- World 1 backgrounds: far=bg1+bg2, mount=bg3, trees=bg5, near=bg6
def lay(files,size=(3840,1080)):
    b=Image.new('RGBA',size,(0,0,0,0))
    for f in files: b.alpha_composite(Image.open(f).convert('RGBA'))
    return b
for name,files in [('w1_far',['bg1','bg2']),('w1_mount',['bg3']),('w1_trees',['bg5']),('w1_near',['bg6'])]:
    im=lay([R+f+'.png' for f in files]).resize((1920,LH),Image.LANCZOS)
    save(mirror2(im),name+'.webp')
# sky colour for portrait fill
far=Image.open(R+'bg1.png').convert('RGB'); print('w1 sky top', far.getpixel((1920,4)))
# ---- World 2
W2=R+'w2/'
for name,files in [('w2_far',['12b','12','11']),('w2_mid',['10','9']),('w2_rays',['8']),('w2_near',['7','6']),('w2_front',['3','2','1','0'])]:
    im=lay([W2+f+'.png' for f in files],(3840,1500)).resize((1382,LH),Image.LANCZOS)
    save(mirror2(im),name+'.webp')
print('w2 sky top', Image.open(W2+'12b.png').convert('RGB').getpixel((100,4)))
# ---- Tiles from updated tileset (k=0.5)
T=Image.open(R+'tiles2.png')
def crop(box,k=0.5):
    c=T.crop(box); return c.resize((round(c.width*k),round(c.height*k)),Image.LANCZOS)
gm=crop((6,1275,262,2042)); save(mirror2(gm),'g_mid.png')
er=crop((262,1275,512,2042)); save(er,'g_edgeR.png')
el=crop((512,1275,770,2042)); save(el,'g_edgeL.png')
# extensions (bottom slices) for tall views
for n in ['g_mid','g_edgeR','g_edgeL']:
    im=Image.open(A+n+'.png'); save(im.crop((0,im.height-48,im.width,im.height)),n+'_ext.png')
pil=crop((1790,1286,2042,2042)); save(pil,'pillar.png'); save(pil.crop((0,pil.height-48,pil.width,pil.height)),'pillar_ext.png')
save(crop((1024,1279,1536,1538)),'island.png')
for i,b in enumerate([(6,6,251,253),(253,6,504,252),(517,6,769,251)]): save(crop(b),f'block_{"abc"[i]}.png')
save(crop((755,576,1041,1030)),'stump.png')
save(crop((1262,561,1538,772)),'fern.png'); save(crop((1552,507,1804,770)),'bush_big.png'); save(crop((1832,664,2001,769)),'bush_s.png')
save(crop((324,408,389,512)),'tuft_a.png'); save(crop((532,463,599,511)),'tuft_b.png'); save(crop((145,477,193,515)),'tuft_c.png')
for n in ['spikes_a','spikes_b','spike_c','spike_d']:
    Image.open('/root/game/assets/t_'+n+'.png').save(A+n+'.png',optimize=True)
# ---- Pause UI
P=R+'pause/'
mad=Image.open(P+'madera.png'); mad=mad.crop(mad.split()[-1].getbbox()); mad=mad.resize((round(mad.width*0.46),round(mad.height*0.46)),Image.LANCZOS); save(mad,'board.png'); print('board',mad.size)
t=Image.open(P+'titulo.png'); t=t.crop(t.split()[-1].getbbox()); t=t.resize((round(t.width*0.42),round(t.height*0.42)),Image.LANCZOS); save(t,'pausa_title.png'); print('ptitle',t.size)
for n in ['0396','0397','0398','0399','0400','0401']:
    im=Image.open(P+n+'.png'); bb=im.split()[-1].getbbox()
    # keep full height, crop horizontally
    im=im.crop((bb[0],0,bb[2],im.height)); s=760/im.height
    im=im.resize((round(im.width*s),760),Image.LANCZOS); save(im,'fol_'+n+'.png'); print(n,bb,im.size)
# ---- blank pill from hover button
h=Image.open(R+'btn_reanudar_h.png'); w=h.width
L=h.crop((0,0,52,h.height)); Rr=h.crop((w-52,0,w,h.height)); mid=h.crop((52,0,56,h.height)).resize((40,h.height))
pill=Image.new('RGBA',(144,h.height)); pill.paste(L,(0,0)); pill.paste(mid,(52,0)); pill.paste(Rr,(92,0)); save(pill,'pill.png')
# ---- shared UI
for n in ['perdiste_titulo','maqui','victoria_titulo.webp','victory_frame.webp']:
    src='/root/game/assets/'+(n if '.' in n else n+'.png')
    Image.open(src).save(A+(n if '.' in n else n+'.png'))
Image.open('/root/game/assets/pudu_run.png').save(A+'pudu_run.png',optimize=True)
