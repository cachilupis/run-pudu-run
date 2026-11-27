from PIL import Image, ImageDraw, ImageFont
import numpy as np
F='/usr/share/fonts/truetype/dejavu/'
fB=ImageFont.truetype(F+'DejaVuSans-Bold.ttf',26); fR=ImageFont.truetype(F+'DejaVuSans.ttf',20); fS=ImageFont.truetype(F+'DejaVuSans.ttf',17)
S=2048
CY=(0,220,255,255); RED=(255,70,70,255); YEL=(255,214,0,255); MAG=(255,60,220,255); WH=(255,255,255,255); GRN=(90,255,140,255)
def dashed(d,box,col,w=3,dash=16):
    x0,y0,x1,y1=box
    for x in range(x0,x1,dash*2): d.line([(x,y0),(min(x+dash,x1),y0)],fill=col,width=w); d.line([(x,y1),(min(x+dash,x1),y1)],fill=col,width=w)
    for y in range(y0,y1,dash*2): d.line([(x0,y),(x0,min(y+dash,y1))],fill=col,width=w); d.line([(x1,y),(x1,min(y+dash,y1))],fill=col,width=w)
def label(d,xy,t,f=fR,col=WH):
    x,y=xy; bb=d.textbbox((x,y),t,font=f); d.rectangle((bb[0]-5,bb[1]-4,bb[2]+5,bb[3]+4),fill=(0,0,0,170)); d.text((x,y),t,font=f,fill=col)
def walk(d,x0,x1,y,t='línea de pisada'):
    d.line([(x0,y),(x1,y)],fill=RED,width=4); label(d,(x0+6,y+6),t,fS,RED)
def guides():
    im=Image.new('RGBA',(S,S),(0,0,0,0)); d=ImageDraw.Draw(im)
    # grid 128
    for i in range(0,S+1,128):
        d.line([(i,0),(i,S)],fill=(255,255,255,40),width=1); d.line([(0,i),(S,i)],fill=(255,255,255,40),width=1)
    # --- bloques pequeños
    for i,x in enumerate([0,256,512]):
        dashed(d,(x+4,4,x+252,252),CY); walk(d,x+10,x+246,22,'')
        dashed(d,(x+20,20,x+236,200),YEL,2,10)
    label(d,(10,262),'BLOQUES FLOTANTES 256×256 (sólidos)',fB,CY)
    label(d,(10,300),'amarillo = caja de colisión aprox.',fS,YEL)
    # --- pasto / adornos pequeños
    dashed(d,(4,388,764,508),CY); label(d,(10,516),'PASTOS / ADORNOS PEQUEÑOS (sin colisión) · se apoyan en la base',fS,CY)
    d.line([(4,508),(764,508)],fill=GRN,width=3)
    # --- rampas (nuevas, volumen)
    dashed(d,(1028,4,1532,508),CY); dashed(d,(1540,4,2044,508),CY)
    d.line([(1040,490),(1520,140)],fill=RED,width=4); d.line([(1552,140),(2032,490)],fill=RED,width=4)
    label(d,(1040,20),'NUEVO · RAMPA SUBIDA 512×512',fB,CY); label(d,(1552,20),'NUEVO · RAMPA BAJADA',fB,CY)
    label(d,(1040,60),'pendiente máx. ~35°; bordes izq/der\na la altura del suelo (y=1286)',fS)
    # --- tronco / tocón
    dashed(d,(772,580,1020,1020),CY); label(d,(780,1030),'TOCÓN / OBSTÁCULO',fB,CY)
    dashed(d,(830,640,1015,1020),YEL,2,10); walk(d,830,1015,640,'')
    # --- decoración media
    dashed(d,(1284,516,2044,768),CY); d.line([(1284,768),(2044,768)],fill=GRN,width=3)
    label(d,(1290,776),'DECORACIÓN (helecho, arbustos) · base en la línea verde',fS,CY)
    # --- plataforma con volumen 2.5D
    dashed(d,(1028,832,1788,1232),CY); d.rectangle((1028,832,1788,928),outline=MAG,width=3)
    walk(d,1036,1780,856,'línea de pisada (cara superior)')
    label(d,(1040,940),'NUEVO · PLATAFORMA CON VOLUMEN 768×384',fB,CY)
    label(d,(1040,980),'magenta = cara superior (pasto visto desde arriba, 96 px)\nabajo = cara frontal (tierra, raíces, piedra)\nla colisión es solo la parte superior',fS)
    # --- suelo: centro / bordes
    for (x0,x1,t) in [(4,252,'CENTRO\nrepetible'),(260,508,'BORDE\nDERECHO'),(516,764,'BORDE\nIZQUIERDO')]:
        dashed(d,(x0,1280,x1,2044),CY); label(d,(x0+10,1330),t,fB,CY)
    walk(d,8,760,1292,'línea de pisada  y≈1292')
    for x in (6,250): d.line([(x,1300),(x,2040)],fill=MAG,width=4)
    label(d,(10,1440),'magenta: estos dos\nbordes deben\ncalzar entre sí',fS,MAG)
    label(d,(268,1440),'el pasto sigue\nhasta el borde,\nla tierra se\nrecorta hacia\nadentro',fS)
    label(d,(10,1980),'los últimos 48 px de abajo se repiten hacia abajo en pantallas verticales',fS,YEL)
    # --- isla
    dashed(d,(1028,1284,1532,1540),CY); walk(d,1050,1510,1302,'')
    label(d,(1040,1550),'ISLA FLOTANTE 512×256 · terminar la parte\nde abajo en punta/raíces (se ve desde abajo)',fS,CY)
    # --- espinas nuevas
    dashed(d,(1028,1664,1532,1792),CY); dashed(d,(1540,1664,1788,1792),CY)
    dashed(d,(1080,1720,1480,1792),RED,2,10)
    label(d,(1040,1800),'NUEVO · ESPINAS / PELIGROS (rojo = zona que daña)',fS,CY)
    # --- pilar
    dashed(d,(1792,1284,2044,2044),CY); walk(d,1800,2040,1300,'')
    label(d,(1800,1340),'PILAR',fB,CY); label(d,(1800,1380),'sale del\nprecipicio;\nabajo se\nrepite',fS)
    return im
def jumps(d, ox=440, base=1286):
    # referencias de salto (unidades del tileset: 2× las del juego)
    for h,t,c in [(434,'salto  434 px',GRN),(786,'doble salto  786 px',YEL)]:
        d.line([(ox,base),(ox,base-h)],fill=c,width=4); d.line([(ox-20,base-h),(ox+60,base-h)],fill=c,width=4)
        label(d,(ox+10,base-h-34),t,fS,c)
        ox+=110
g=guides(); d=ImageDraw.Draw(g)
# pudú de referencia a escala real del tileset
sp=Image.open('/root/g3/assets/pudu_run.png').crop((177*6,0,177*7,208))
a=np.array(sp); bb=Image.fromarray(a).split()[-1].getbbox(); sp=sp.crop(bb)
k=374/ (208*0.9) * 0.9  # frame→tileset: juego muestra 0.9×, tileset = 2× juego
sp=sp.resize((round(sp.width*k*1.0),round(sp.height*k*1.0)),Image.LANCZOS)
sil=Image.new('RGBA',sp.size,(255,255,255,0)); al=np.array(sp)[:,:,3]
sil=Image.fromarray(np.dstack([np.full(al.shape,255),np.full(al.shape,255),np.full(al.shape,255),(al*0.55).astype(np.uint8)]).astype(np.uint8),'RGBA')
g.alpha_composite(sil,(40,1286-sil.height+18))
label(d,(30,1286-sil.height-20),'PUDÚ a escala',fS,WH)
jumps(d)
label(d,(1040,1880),'Lienzo 2048×2048 · en el juego todo se ve al 50%\nSalto sin impulso ≈ 660 px de distancia · doble ≈ 1070 px\nExportar PNG con fondo transparente, oculta esta capa',fS,WH)
g.save('/home/claude/plantilla/plantilla_tileset_guias.png',optimize=True)
# versión de referencia con tu tileset actual debajo
t=Image.open('/root/raw/tiles2.png').convert('RGBA'); base=Image.new('RGBA',(S,S),(38,44,46,255))
tt=np.array(t); tt[:,:,3]=(tt[:,:,3]*0.55).astype(np.uint8); base.alpha_composite(Image.fromarray(tt)); base.alpha_composite(g)
base.convert('RGB').save('/home/claude/plantilla/plantilla_tileset_referencia.jpg',quality=88)
base.convert('RGB').resize((1024,1024)).save('/root/proc/template_prev.png')
