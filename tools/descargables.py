# Genera fondos descargables, miniaturas y fondos de la tarjeta para compartir.
# Requiere las capas originales en /root/raw y las compone con /root/wp/mk.py (w1/b2/w2_full.png)
from PIL import Image, ImageFilter, ImageEnhance, ImageDraw
OUT = '/home/claude/run-pudu-run/assets/descargas/'
A = '/home/claude/run-pudu-run/assets/'
full = {k: Image.open(f'/root/wp/{k}_full.png').convert('RGB') for k in ['w1', 'b2', 'w2']}
logo = Image.open(A + 'logo.png').convert('RGBA')
cover = Image.open('/root/raw/cover_art.png').convert('RGBA')

def crop_fit(im, W, H, fx=0.5, fy=1.0):
    s = max(W / im.width, H / im.height)
    r = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x = round((r.width - W) * fx); y = round((r.height - H) * fy)
    return r.crop((x, y, x + W, y + H))

def paste_logo(img, w, x, y, alpha=1.0):
    l = logo.resize((w, round(logo.height * w / logo.width)), Image.LANCZOS)
    if alpha < 1: l.putalpha(l.getchannel('A').point(lambda a: int(a * alpha)))
    img.paste(l, (x, y), l)

def grad(W, H, stops, horizontal=False):
    g = Image.new('L', (W, H)); d = ImageDraw.Draw(g); n = W if horizontal else H
    for i in range(n):
        t = i / (n - 1); a = 0
        for (t0, a0), (t1, a1) in zip(stops, stops[1:]):
            if t0 <= t <= t1: a = a0 + (a1 - a0) * (t - t0) / max(1e-6, t1 - t0)
        if horizontal: d.line([(i, 0), (i, H)], fill=int(a))
        else: d.line([(0, i), (W, i)], fill=int(a))
    return g

def darken(img, mask, color=(4, 12, 16)):
    img.paste(Image.new('RGB', img.size, color), (0, 0), mask); return img

walls = [('fondo_bosque', 'w1', 0.35), ('fondo_cordillera', 'b2', 0.55), ('fondo_nocturno', 'w2', 0.45)]
for name, k, fx in walls:
    d = crop_fit(full[k], 1920, 1080, fx, 1.0).convert('RGBA')
    paste_logo(d, 230, 1920 - 230 - 48, 1080 - 206 - 40, 0.92)
    d = d.convert('RGB'); d.save(OUT + name + '_1920x1080.jpg', quality=90)
    d.resize((384, 216), Image.LANCZOS).save(OUT + 'thumb_' + name + '.webp', quality=82)
    m = crop_fit(full[k], 1080, 1920, fx, 1.0).convert('RGBA')
    paste_logo(m, 300, 390, 120, 0.95)
    m.convert('RGB').save(OUT + name + '_1080x1920.jpg', quality=90)

# Portada (celular y escritorio): ilustración sobre el bosque oscurecido
def portada(W, H, cw, cx, cy, lw, lx, ly):
    bg = crop_fit(full['w1'], W, H, 0.4, 1.0).filter(ImageFilter.GaussianBlur(6))
    bg = ImageEnhance.Brightness(bg).enhance(0.45).convert('RGBA')
    c = cover.resize((cw, round(cover.height * cw / cover.width)), Image.LANCZOS)
    bg.paste(c, (cx, cy), c)
    paste_logo(bg, lw, lx, ly)
    return bg.convert('RGB')
p = portada(1080, 1920, 1000, 40, 1920 - 1432 + 20, 420, 330, 70)
p.save(OUT + 'portada_1080x1920.jpg', quality=90)
p.resize((216, 384), Image.LANCZOS).save(OUT + 'thumb_portada.webp', quality=82)
portada(1920, 1080, 700, 1100, 1080 - 1002 + 30, 520, 260, 300).save(OUT + 'portada_1920x1080.jpg', quality=90)

# Fondos de la tarjeta para compartir (1080x1350, formato vertical de Instagram)
for i, k in enumerate(['w1', 'b2', 'w2']):
    c = crop_fit(full[k], 1080, 1350, [0.3, 0.55, 0.45][i], 1.0)
    c = ImageEnhance.Brightness(c).enhance(0.7)
    c = darken(c, grad(1080, 1350, [(0, 235), (0.5, 160), (0.75, 30), (1, 0)], horizontal=True))
    c = darken(c, grad(1080, 1350, [(0, 120), (0.15, 0), (0.85, 0), (1, 200)]))
    c = c.convert('RGBA')
    cv = cover.resize((620, round(cover.height * 620 / cover.width)), Image.LANCZOS)
    c.paste(cv, (1080 - 620 + 40, 1350 - cv.height + 10), cv)
    paste_logo(c, 400, 64, 50)
    c.convert('RGB').save(A + f'card_L{i}.jpg', quality=88)
print('ok')
