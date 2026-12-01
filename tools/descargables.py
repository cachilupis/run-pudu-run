# Genera los fondos descargables (versión celular 1080x1920 y escritorio 1920x1080), sus miniaturas
# y los fondos de la tarjeta para compartir. Fuentes: capas originales en /root/raw (compuestas por /root/wp/mk.py)
# e ilustraciones de Drive en /root/raw/drive.
from PIL import Image, ImageFilter, ImageEnhance, ImageDraw
import numpy as np
OUT = '/home/claude/run-pudu-run/assets/descargas/'
A = '/home/claude/run-pudu-run/assets/'
D = '/root/raw/drive/'
full = {k: Image.open(f'/root/wp/{k}_full.png').convert('RGB') for k in ['w1', 'b2', 'w2']}
logo = Image.open(A + 'logo.png').convert('RGBA')
cover = Image.open('/root/raw/cover_art.png').convert('RGBA')

def fit(im, W, H, fx=0.5, fy=1.0):          # escala para cubrir y recorta
    s = max(W / im.width, H / im.height)
    r = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x = round((r.width - W) * fx); y = round((r.height - H) * fy)
    return r.crop((x, y, x + W, y + H))

def contain(im, W, H, bg, cx=0.5, cy=0.5, scale=1.0):   # escala para caber, sobre un fondo liso
    s = min(W / im.width, H / im.height) * scale
    r = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS).convert('RGBA')
    c = Image.new('RGBA', (W, H), bg + (255,))
    c.paste(r, (round(W * cx - r.width / 2), round(H * cy - r.height / 2)), r)
    return c

def paste_logo(img, w, cx, y, alpha=1.0):
    l = logo.resize((w, round(logo.height * w / logo.width)), Image.LANCZOS)
    if alpha < 1: l.putalpha(l.getchannel('A').point(lambda a: int(a * alpha)))
    img.paste(l, (round(cx - w / 2), round(y)), l)

def grad(W, H, stops, horizontal=False):
    n = W if horizontal else H
    t = np.linspace(0, 1, n); xs, ys = zip(*stops)
    v = np.interp(t, xs, ys).astype('uint8')
    a = np.tile(v, (H, 1)) if horizontal else np.tile(v[:, None], (1, W))
    return Image.fromarray(a, 'L')

def darken(img, mask, color=(4, 12, 16)):
    img = img.copy(); img.paste(Image.new(img.mode, img.size, color + ((255,) if img.mode == 'RGBA' else ())), (0, 0), mask); return img

def save(name, desk, mob, thumb_from='desk'):
    desk.convert('RGB').save(OUT + name + '_1920x1080.jpg', quality=90)
    mob.convert('RGB').save(OUT + name + '_1080x1920.jpg', quality=90)
    t = desk if thumb_from == 'desk' else fit(mob, 1920, 1080, 0.5, 0.45)
    t.convert('RGB').resize((384, 216), Image.LANCZOS).save(OUT + 'thumb_' + name + '.webp', quality=82)

# ---- Fondos de los niveles ----
# Celular: el paisaje se usa a resolución real (sin agrandarlo) en la parte baja, y el cielo se prolonga
# hacia arriba con su propio color, donde va el logo. Así no se pixela ni se deforma.
def world_mobile(src, fx):
    W, H = 1080, 1920
    s = 1350 / src.height                                   # el paisaje ocupa los 1350 px inferiores
    land = src.resize((round(src.width * s), 1350), Image.LANCZOS)
    x = round((land.width - W) * fx); land = land.crop((x, 0, x + W, 1350))
    # cielo: reflejo de la parte alta del propio paisaje, muy difuminado, fundido hacia arriba
    sh = H - 1350 + 420
    sky = land.crop((0, 0, W, sh)).transpose(Image.FLIP_TOP_BOTTOM).filter(ImageFilter.GaussianBlur(60))
    sky = ImageEnhance.Brightness(sky).enhance(0.92)
    c = Image.new('RGB', (W, H)); c.paste(sky, (0, 0))
    c.paste(land, (0, H - 1350), grad(W, 1350, [(0, 0), (0.3, 255), (1, 255)]))
    c = c.convert('RGBA'); paste_logo(c, 420, W / 2, 190, 0.95)
    return c

for name, k, fx, mfx in [('fondo_bosque', 'w1', 0.35, 0.42), ('fondo_cordillera', 'b2', 0.55, 0.5), ('fondo_nocturno', 'w2', 0.45, 0.46)]:
    d = fit(full[k], 1920, 1080, fx, 1.0).convert('RGBA')
    paste_logo(d, 230, 1920 - 115 - 48, 1080 - 206 - 40, 0.92)
    save(name, d, world_mobile(full[k], mfx))

# ---- Splash art del pudú (ilustración original sobre negro) ----
sp = Image.open(D + 'splash.png').convert('RGBA')
m = contain(sp, 1080, 1920, (0, 0, 0), cy=0.56, scale=1.0); paste_logo(m, 380, 540, 40)
dk = contain(sp, 1920, 1080, (0, 0, 0), cx=0.64, scale=0.98); paste_logo(dk, 520, 560, 330)
save('splash', dk, m)

# ---- Diseño de personaje (sin la foto de referencia del pudú real) ----
pe = Image.open(D + 'personaje.png').convert('RGBA')
bgc = (14, 17, 15)
chars = pe.crop((120, 660, 1060, 1510))
m = contain(chars, 1080, 1920, bgc, cy=0.56, scale=0.98); paste_logo(m, 380, 540, 150, 0.95)
dk = contain(chars, 1920, 1080, bgc, cx=0.67, scale=0.96); paste_logo(dk, 440, 400, 340, 0.95)
save('personaje', dk, m)

# ---- Arte conceptual de los niveles (storyboard) ----
co = Image.open(D + 'conceptual.png').convert('RGB')
bgc = (10, 11, 18)
strips = [co.crop((65, a, 2806, b + 1)) for a, b in [(145, 492), (614, 959), (1034, 1379)]]
dk = Image.new('RGBA', (1920, 1080), bgc + (255,))
sw = 1780
for i, s in enumerate(strips):
    r = s.resize((sw, round(s.height * sw / s.width)), Image.LANCZOS)
    dk.paste(r, (70, 200 + i * (r.height + 36)))
paste_logo(dk, 210, 960, 14, 0.95)
m = Image.new('RGBA', (1080, 1920), bgc + (255,))
segs = [(strips[0], 0.18), (strips[0], 0.72), (strips[1], 0.22), (strips[1], 0.7), (strips[2], 0.3), (strips[2], 0.86)]
y = 330
for s, fx in segs:          # trozos de cada franja, a resolución casi original
    h = 230; sc = h / s.height; r = s.resize((round(s.width * sc), h), Image.LANCZOS)
    x = round((r.width - 1000) * fx); m.paste(r.crop((x, 0, x + 1000, h)), (40, y)); y += h + 26
paste_logo(m, 360, 540, 40, 0.95)
save('conceptual', dk, m)

# ---- Fondos de la tarjeta para compartir (1080x1350) ----
for i, k in enumerate(['w1', 'b2', 'w2']):
    c = fit(full[k], 1080, 1350, [0.3, 0.55, 0.45][i], 1.0)
    c = ImageEnhance.Brightness(c).enhance(0.7)
    c = darken(c, grad(1080, 1350, [(0, 235), (0.5, 160), (0.75, 30), (1, 0)], horizontal=True))
    c = darken(c, grad(1080, 1350, [(0, 120), (0.15, 0), (0.85, 0), (1, 200)]))
    c = c.convert('RGBA')
    cv = cover.resize((620, round(cover.height * 620 / cover.width)), Image.LANCZOS)
    c.paste(cv, (1080 - 620 + 40, 1350 - cv.height + 10), cv)
    paste_logo(c, 400, 64 + 200, 50)
    c.convert('RGB').save(A + f'card_L{i}.jpg', quality=88)
print('ok')
