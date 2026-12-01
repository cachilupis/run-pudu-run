# Píldora de los botones a 4x (576x252) con borde de pincel, para que se vea nítida en pantallas de alta densidad.
# Mantiene el look del PNG original: relleno verde azulado translúcido y trazo café dorado con motas claras.
from PIL import Image, ImageDraw, ImageFilter
import numpy as np, random
random.seed(7)
S = 4; W, H = 144 * S, 63 * S
img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
r = lambda inset: (inset, inset, W - 1 - inset, H - 1 - inset)
d.rounded_rectangle(r(3 * S), radius=H / 2 - 3 * S, fill=(1, 20, 21, 178))
st = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ds = ImageDraw.Draw(st)
ds.rounded_rectangle(r(1.4 * S), radius=H / 2 - 1.4 * S, outline=(92, 56, 18, 245), width=round(2.4 * S))
ds.rounded_rectangle(r(2.2 * S), radius=H / 2 - 2.2 * S, outline=(128, 86, 38, 150), width=round(0.8 * S))
# irregularidad: borra pequeños tramos del trazo y agrega motas claras repartidas por todo el contorno
a = np.asarray(st)[:, :, 3]; ys, xs = np.nonzero(a > 100)
for _ in range(7):
    i = random.randrange(len(xs)); x, y = xs[i], ys[i]; rr = random.uniform(0.7, 1.1) * S
    ds.ellipse((x - rr, y - rr, x + rr, y + rr), fill=(0, 0, 0, 0))
for _ in range(34):
    i = random.randrange(len(xs)); x, y = xs[i], ys[i]; rr = random.uniform(0.35, 0.8) * S
    ds.ellipse((x - rr, y - rr, x + rr, y + rr), fill=(214, 180, 128, random.randint(70, 160)))
st = st.filter(ImageFilter.GaussianBlur(0.3 * S))
img.alpha_composite(st)
img.save('/home/claude/run-pudu-run/assets/pill.png', optimize=True)
img.save('/root/wp/pill_hd_preview.png')
print(img.size)
