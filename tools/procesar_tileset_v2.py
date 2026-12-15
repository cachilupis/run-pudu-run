# Recorta el tileset redibujado (misma distribución que tiles2.png) a los assets del juego.
# Uso: python3 tools/procesar_tileset_v2.py <tileset.png> <carpeta assets>
import sys
from PIL import Image, ImageOps, ImageFilter
import numpy as np
T = Image.open(sys.argv[1]).convert('RGBA'); A = sys.argv[2].rstrip('/') + '/'
def save(im, n): im.save(A + n)
def crop(box, k=0.5):
    c = T.crop(box); return c.resize((round(c.width * k), round(c.height * k)), Image.LANCZOS)
def tight(box, pad=2):
    c = T.crop(box); bb = c.split()[-1].point(lambda v: 255 if v > 8 else 0).getbbox()
    return (box[0] + bb[0] - pad, box[1] + bb[1] - pad, box[0] + bb[2] + pad, box[1] + bb[3] + pad)
def mirror2(im):
    o = Image.new('RGBA', (im.width * 2, im.height)); o.paste(im, (0, 0)); o.paste(ImageOps.mirror(im), (im.width, 0)); return o
TOP = 1235   # 40 px de origen (20 en juego) sobre la superficie para que entren las briznas de pasto
gm = crop((6, TOP, 262, 2042)); save(mirror2(gm), 'g_mid.png')
save(crop((262, TOP, 512, 2042)), 'g_edgeR.png')
el = crop((512, TOP, 770, 2042))
# el borde derecho de esta pieza trae un filo claro de 3-4 px que se ve como línea al unirse con el tramo central
a = np.array(el); a[:, -3:] = a[:, -4:-3]; el = Image.fromarray(a); save(el, 'g_edgeL.png')
for n in ['g_mid', 'g_edgeR', 'g_edgeL']:
    im = Image.open(A + n + '.png'); save(im.crop((0, im.height - 48, im.width, im.height)), n + '_ext.png')
pil = crop((1780, 1280, 2046, 2042)); save(pil, 'pillar.png'); save(pil.crop((0, pil.height - 48, pil.width, pil.height)), 'pillar_ext.png')
save(crop((1024, 1239, 1536, 1591)), 'island.png')
for i, b in enumerate([(6, 6, 251, 253), (253, 6, 504, 252), (517, 6, 769, 251)]): save(crop(b), f'block_{"abc"[i]}.png')
save(crop(tight((745, 560, 1056, 1040))), 'stump.png')
save(crop(tight((1250, 545, 1548, 780))), 'fern.png')
save(crop(tight((1540, 495, 1815, 780))), 'bush_big.png')
save(crop(tight((1820, 650, 2012, 780))), 'bush_s.png')
save(crop(tight((310, 395, 402, 522))), 'tuft_a.png'); save(crop(tight((520, 450, 610, 520))), 'tuft_b.png'); save(crop(tight((134, 465, 204, 525))), 'tuft_c.png')
# nuevas: arbustos de ramas secas
save(crop(tight((1100, 895, 1280, 1040))), 'dry_a.png')
save(crop(tight((1285, 895, 1480, 1040))), 'dry_b.png')
save(crop(tight((1570, 935, 1655, 1040))), 'dry_c.png')
# versiones suaves (borde difuso, algo transparentes) para capas delanteras
for src, dst in [('bush_big', 'soft_bush'), ('fern', 'soft_fern')]:
    im = Image.open(A + src + '.png'); r, g, b, a = im.split()
    a = a.filter(ImageFilter.GaussianBlur(2)).point(lambda v: int(v * 0.74))
    im = Image.merge('RGBA', (r, g, b, a)).filter(ImageFilter.GaussianBlur(0.8)); save(im, dst + '.png')
for n in ['g_mid','g_edgeL','g_edgeR','pillar','island','stump','fern','bush_big','bush_s','dry_a','dry_b','dry_c','block_a']:
    print(n, Image.open(A + n + '.png').size)
