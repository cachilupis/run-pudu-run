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
# versiones suaves (borde difuso, algo transparentes) para capas delanteras
for src, dst in [('bush_big', 'soft_bush'), ('fern', 'soft_fern')]:
    im = Image.open(A + src + '.png'); r, g, b, a = im.split()
    a = a.filter(ImageFilter.GaussianBlur(2)).point(lambda v: int(v * 0.74))
    im = Image.merge('RGBA', (r, g, b, a)).filter(ImageFilter.GaussianBlur(0.8)); save(im, dst + '.png')
for n in ['g_mid','g_edgeL','g_edgeR','pillar','island','stump','fern','bush_big','bush_s','block_a']:
    print(n, Image.open(A + n + '.png').size)
# ---- espinas: los arbustos de ramas secas, a tamaño de juego y con un realce sutil
def thorn(box, width, name):
    b = tight(box); c = T.crop(b); k = width / c.width
    c = c.resize((round(c.width * k), round(c.height * k)), Image.LANCZOS)
    a = np.array(c).astype(np.float32); rgb, al = a[..., :3], a[..., 3:4] / 255
    lum = rgb.mean(-1, keepdims=True)
    warm = np.clip((rgb[..., 0:1] - rgb[..., 2:3]) / 40, 0, 1)          # ramas pardas, no el pasto de la base
    rgb = rgb + warm * (np.array([34, 6, -4]) + (rgb - lum) * 0.35)      # pardo un poco más rojizo y saturado
    # contorno cálido muy fino para que la silueta se lea sobre fondos oscuros
    A8 = Image.fromarray((al[..., 0] * 255).astype(np.uint8))
    ring = np.array(A8.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.6))).astype(np.float32)[..., None] / 255
    ring = np.clip(ring - al, 0, 1) * 0.45 * (0.4 + 0.6 * np.clip(warm * 1.5, 0, 1))
    out_a = al + ring * (1 - al)
    out_rgb = (rgb * al + np.array([214, 132, 96]) * ring * (1 - al)) / np.maximum(out_a, 1e-3)
    o = np.concatenate([np.clip(out_rgb, 0, 255), out_a * 255], -1).astype(np.uint8)
    save(Image.fromarray(o), name + '.png'); print(name, o.shape[1::-1])
thorn((1100, 895, 1280, 1040), 108, 'thorn_a')
thorn((1285, 895, 1480, 1040), 114, 'thorn_b')
thorn((1570, 935, 1655, 1040), 58, 'thorn_c')
