# Versión "ejemplo" de las 3 plantillas del kit orgánico: cada caja lleva un boceto de referencia de lo que va ahí,
# con la profundidad (valor/color) con que se verá en el juego, y una escena chica que muestra todas las capas juntas.
# Las líneas guía (pisada, colisión, suelo) se vuelven a poner encima del boceto para que sigan visibles.
import json, math, random
import cairocffi as cairo
from PIL import Image

ROOT = '/home/claude/run-pudu-run'
S = 4096
LAY = json.load(open(f'{ROOT}/kit/kit_layout.json'))['sheets']
BASE = {'F': 1180, 'L': 1540}   # línea de suelo de F y L (no está en el json)

# Paleta tomada del juego: terreno (verdes y tierra), capa media (teal claro) y primer plano (casi negro)
TER = dict(moss=(73, 112, 58), moss2=(104, 140, 72), moss3=(56, 84, 52), earth=(74, 60, 48), earth2=(58, 46, 38),
           earth3=(42, 34, 30), rock=(96, 100, 92), rock2=(70, 74, 70), bark=(78, 58, 44), bark2=(56, 42, 32),
           root=(64, 50, 40), dry=(118, 92, 66), dry2=(86, 64, 46), cap=(150, 92, 70), cap2=(120, 70, 54), stem=(196, 184, 160))
MID = dict(a=(79, 116, 120), b=(64, 100, 104), c=(98, 134, 136))
FG = dict(a=(14, 26, 28), b=(22, 38, 40), c=(30, 50, 50), rim=(50, 76, 72))

rnd = random.Random(7)
def R(a, b): return rnd.uniform(a, b)

def rgb(ctx, c, a=1.0): ctx.set_source_rgba(c[0] / 255, c[1] / 255, c[2] / 255, a)

def smooth(ctx, pts, closed=True):
    """Curva suave (Catmull-Rom) por los puntos."""
    n = len(pts)
    if n < 3: ctx.move_to(*pts[0]); [ctx.line_to(*p) for p in pts[1:]]; return
    P = lambda i: pts[i % n] if closed else pts[max(0, min(n - 1, i))]
    ctx.move_to(*P(0))
    for i in range(n if closed else n - 1):
        p0, p1, p2, p3 = P(i - 1), P(i), P(i + 1), P(i + 2)
        ctx.curve_to(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, *p2)
    if closed: ctx.close_path()

def blob(ctx, cx, cy, rx, ry, n=10, j=0.22, c=None, a=1.0):
    pts = [(cx + math.cos(t) * rx * (1 + R(-j, j)), cy + math.sin(t) * ry * (1 + R(-j, j))) for t in [i / n * math.tau for i in range(n)]]
    smooth(ctx, pts); rgb(ctx, c, a); ctx.fill()

def poly(ctx, pts, c, a=1.0, sm=True):
    (smooth(ctx, pts) if sm else (ctx.move_to(*pts[0]), [ctx.line_to(*p) for p in pts[1:]], ctx.close_path())); rgb(ctx, c, a); ctx.fill()

def blade(ctx, x, y, h, lean, wid, c, a=1.0):
    ctx.move_to(x - wid, y); ctx.curve_to(x - wid * 0.4, y - h * 0.5, x + lean * 0.6, y - h * 0.8, x + lean, y - h)
    ctx.curve_to(x + lean * 0.5, y - h * 0.75, x + wid * 0.5, y - h * 0.45, x + wid, y); ctx.close_path(); rgb(ctx, c, a); ctx.fill()

def grass(ctx, x0, x1, y, hmin, hmax, step, cols, wrap=None):
    x = x0
    while x < x1:
        for xx in ([x] if wrap is None else [x, x - wrap, x + wrap]):
            blade(ctx, xx, y + R(0, 6), R(hmin, hmax), R(-hmax * 0.35, hmax * 0.35), R(3, 7), rnd.choice(cols))
        x += step * R(0.5, 1.3)

def taper(ctx, pts, w0, w1, c, a=1.0):
    """Trazo que se adelgaza (raíces, ramas, lianas)."""
    n = len(pts); L, Rr = [], []
    for i, (x, y) in enumerate(pts):
        x2, y2 = pts[min(i + 1, n - 1)]; x1, y1 = pts[max(i - 1, 0)]
        dx, dy = x2 - x1, y2 - y1; d = math.hypot(dx, dy) or 1; nx, ny = -dy / d, dx / d
        w = (w0 + (w1 - w0) * i / (n - 1)) / 2
        L.append((x + nx * w, y + ny * w)); Rr.append((x - nx * w, y - ny * w))
    smooth(ctx, L + Rr[::-1]); rgb(ctx, c, a); ctx.fill()

def wiggle(x, y, ang, length, segs=8, bend=0.35):
    pts = [(x, y)]
    for i in range(segs):
        ang += R(-bend, bend); x += math.cos(ang) * length / segs; y += math.sin(ang) * length / segs; pts.append((x, y))
    return pts

def root(ctx, x, y, length, c, w=10, fork=True):
    pts = wiggle(x, y, math.pi / 2 + R(-0.3, 0.3), length)
    taper(ctx, pts, w, 1.5, c)
    if fork and length > 60:
        k = rnd.randint(2, 4); root(ctx, *pts[k], length * 0.45, c, w * 0.55, False)

def vine(ctx, x, y, length, c, leaf, w=5, leaves=True):
    pts = wiggle(x, y, math.pi / 2 + R(-0.15, 0.15), length, 10, 0.18)
    taper(ctx, pts, w, 2, c)
    if leaves:
        for (px, py) in pts[1::1]:
            for s in (-1, 1):
                if rnd.random() < 0.7:
                    ctx.save(); ctx.translate(px, py); ctx.rotate(s * R(0.5, 1.1) + math.pi / 2); ctx.scale(1, 0.45)
                    ctx.arc(R(8, 14), 0, R(9, 14), 0, math.tau); ctx.restore(); rgb(ctx, leaf); ctx.fill()

def fern(ctx, x, y, size, ang, c, c2=None):
    """Fronda de helecho: tallo curvo con foliolos."""
    pts = []; a = ang
    for i in range(14):
        a += 0.06; pts.append((x + math.cos(a) * size * i / 13, y + math.sin(a) * size * i / 13 + (size * 0.18) * (i / 13) ** 2))
    taper(ctx, pts, 6, 1.5, c2 or c)
    for i, (px, py) in enumerate(pts[1:-1], 1):
        L = size * 0.32 * math.sin(math.pi * i / 13) + 6
        for s in (-1, 1):
            ctx.save(); ctx.translate(px, py); ctx.rotate(a + s * 1.05); ctx.scale(1, 0.32)
            ctx.arc(L / 2, 0, L / 2, 0, math.tau); ctx.restore(); rgb(ctx, c); ctx.fill()

def stones(ctx, x0, x1, y, n, rmin, rmax, cols, wrap=None):
    for _ in range(n):
        x = R(x0, x1); r = R(rmin, rmax); c = rnd.choice(cols)
        for xx in ([x] if wrap is None else [x, x - wrap, x + wrap]):
            blob(ctx, xx, y + r * 0.2, r * 1.3, r * 0.75, 8, 0.15, c)

def ground_body(ctx, x, top_pts, bottom, c):
    """Relleno de tierra bajo una línea irregular."""
    pts = list(top_pts) + [(top_pts[-1][0], bottom), (top_pts[0][0], bottom)]
    ctx.move_to(*pts[0]); [ctx.line_to(*p) for p in pts[1:]]; ctx.close_path(); rgb(ctx, c); ctx.fill()

def wavy(x0, x1, y, amp, n, wrap=False):
    k = [R(-amp, amp) for _ in range(n)]
    if wrap: k[-1] = k[0]
    return [(x0 + (x1 - x0) * i / (n - 1), y + k[i]) for i in range(n)]

def strata(ctx, x0, x1, y0, y1, c, n=6):
    for _ in range(n):
        yy = R(y0, y1); taper(ctx, wiggle(R(x0, x1 - 120), yy, R(-0.1, 0.1), R(80, 200), 5, 0.08), 5, 2, c, 0.7)

def pudu_img(scale):
    im = Image.open(f'{ROOT}/assets/pudu_run.png').convert('RGBA').crop((6 * 177, 0, 7 * 177, 208))
    return im.resize((round(177 * scale), round(208 * scale)))

# ======================= HOJA 1 · TERRENO =======================
def A(ctx, b, v):
    x, y, w, h, wk = b['x'], b['y'], b['w'], b['h'], b['walk']; t = y + wk
    top = [(x + p[0] - x, p[1]) for p in wavy(x, x + w, t + 4, 5, 9, True)]
    ground_body(ctx, x, top, y + h, TER['earth'])
    strata(ctx, x, x + w, t + 60, y + h - 10, TER['earth2'], 5)
    stones(ctx, x, x + w, y + h - 40, 5 + v, 8, 20, [TER['rock2'], TER['earth3']], w)
    # musgo que cae un poco por el borde de la pisada
    for i in range(14):
        xx = x + i * w / 13 + R(-10, 10); blob(ctx, xx, t + 16, R(26, 44), R(12, 22), 9, 0.25, TER['moss3'])
    poly(ctx, [(x - 5, t - 6)] + wavy(x, x + w, t - 2, 4, 9, True) + [(x + w + 5, t - 6), (x + w + 5, t + 14), (x - 5, t + 14)], TER['moss'], sm=False)
    grass(ctx, x - 20, x + w + 20, t + 4, 14, 44 if v != 3 else 30, 9, [TER['moss'], TER['moss2'], TER['moss3']], w)
    if v == 1: stones(ctx, x, x + w, t - 2, 3, 12, 18, [TER['rock']], w)
    if v == 2:
        for k in range(3): root(ctx, x + 60 + k * 170, t + 30, R(50, 90), TER['root'], 9)
        fern(ctx, x + 300, t + 4, 70, -2.3, TER['moss2'])
    if v == 3:
        for k in range(7): blob(ctx, x + R(20, w - 20), t - R(14, 30), 6, 6, 6, 0.1, (214, 196, 120))   # florcitas

def B(ctx, b, left):
    x, y, w, h, wk = b['x'], b['y'], b['w'], b['h'], b['walk']; t = y + wk; cx0, cx1 = b['col'][0], b['col'][2]
    # pared irregular: desde el borde sólido hacia afuera
    edge = x + (cx0 if left else cx1); out = -1 if left else 1
    wall = [(edge + out * R(-6, 26), t + i * (h - wk) / 9) for i in range(10)]
    inner = x + (w if left else 0)
    pts = [(inner, t), (edge + out * 18, t)] + wall + [(inner, y + h)]
    poly(ctx, pts, TER['earth'], sm=False)
    strata(ctx, min(edge, inner) + 20, max(edge, inner) - 20, t + 80, y + h - 200, TER['earth2'], 6)
    for k in range(4): blob(ctx, edge - out * R(30, 90), t + R(120, h - 300), R(26, 40), R(20, 30), 8, 0.2, TER['rock2'])
    # musgo y raíces colgando por la cara de la pared
    for k in range(5): root(ctx, edge + out * R(0, 12), t + R(10, 160), R(60, 140), TER['root'], 8)
    for k in range(6): blob(ctx, edge + out * R(-4, 8), t + R(0, 220), R(18, 30), R(26, 44), 8, 0.3, TER['moss3'])
    poly(ctx, [(inner, t - 6), (edge + out * 30, t - 10), (edge + out * 36, t + 12), (edge + out * 10, t + 26), (inner, t + 16)], TER['moss'])
    grass(ctx, min(edge, inner), max(edge, inner) + (30 if not left else 0), t + 4, 14, 40, 9, [TER['moss'], TER['moss2'], TER['moss3']])
    # abajo se funde con el color de relleno
    g = cairo.LinearGradient(0, y + h - 260, 0, y + h)
    g.add_color_stop_rgba(0, *[v / 255 for v in TER['earth3']], 0); g.add_color_stop_rgba(1, *[v / 255 for v in TER['earth3']], 1)
    ctx.rectangle(x, y + h - 260, w, 260); ctx.set_source(g); ctx.fill()

def D(ctx, b, v):
    x, y, w, h, wk = b['x'], b['y'], b['w'], b['h'], b['walk']; t = y + wk
    cx0, cx1 = x + 40, x + w - 40; tip = y + h - R(30, 70)
    under = [(cx1 + 10, t + 10), (cx1 - 30, t + 120), (x + w * 0.66, t + 190), (x + w * (0.45 + v * 0.05), tip), (x + w * 0.34, t + 200), (cx0 + 30, t + 110), (cx0 - 10, t + 10)]
    poly(ctx, [(cx0 - 10, t)] + wavy(cx0, cx1, t, 4, 7) + under, TER['earth'])
    strata(ctx, cx0 + 60, cx1 - 160, t + 50, t + 150, TER['earth2'], 4)
    for k in range(2 + v): blob(ctx, R(x + w * 0.35, x + w * 0.6), R(t + 90, t + 180), 22, 16, 8, 0.2, TER['rock2'])
    for k in range(5): root(ctx, R(x + w * 0.3, x + w * 0.7), R(t + 120, tip - 40), R(40, 90), TER['root'], 7)
    for i in range(10): blob(ctx, cx0 + i * (cx1 - cx0) / 9, t + 14, R(22, 36), R(12, 20), 8, 0.25, TER['moss3'])
    poly(ctx, [(cx0 - 22, t - 4)] + wavy(cx0, cx1, t - 3, 3, 7) + [(cx1 + 22, t - 4), (cx1 + 16, t + 16), (cx0 - 16, t + 16)], TER['moss'])
    grass(ctx, cx0 - 20, cx1 + 20, t + 3, 12, 36, 10, [TER['moss'], TER['moss2'], TER['moss3']])

def C(ctx, b, v):
    x, y, w, h = b['x'], b['y'], b['w'], b['h']
    for i in range(9): blob(ctx, x + 30 + i * (w - 60) / 8, y + R(4, 18), R(24, 40), R(16, 28), 8, 0.25, TER['moss3'])
    n = [7, 5, 9][v]
    for k in range(n):
        xx = x + 40 + k * (w - 80) / (n - 1) + R(-12, 12)
        if v == 1: vine(ctx, xx, y + 10, R(140, h - 30), TER['moss3'], TER['moss'], 5)
        else: root(ctx, xx, y + 12, R(90, h - 40), TER['root'] if v == 0 else TER['earth2'], R(8, 13))
    if v == 2:
        for k in range(6): blob(ctx, x + R(60, w - 60), y + R(40, 160), 10, 26, 7, 0.2, TER['moss2'], 0.9)   # musgo goteando

def P(ctx, b, v):
    x, y, w, h = b['x'], b['y'], b['w'], b['h']; base = y + h
    # matorral de ramas secas con espinas (el peligro del juego)
    poly(ctx, [(x + 20, base), (x + 40, base - 26), (x + w - 40, base - 30), (x + w - 20, base)], TER['dry2'])
    for k in range(7 + v):
        sx = x + R(40, w - 40); ang = -math.pi / 2 + R(-0.9, 0.9)
        pts = wiggle(sx, base - 8, ang, R(55, 85), 5, 0.25); taper(ctx, pts, 7, 2, TER['dry'] if k % 2 else TER['dry2'])
        for (px, py) in pts[1:]:
            for s in (-1, 1):
                ctx.move_to(px, py - 2); ctx.line_to(px + s * R(9, 14), py - R(6, 12)); ctx.line_to(px, py + 3); ctx.close_path(); rgb(ctx, (200, 180, 140)); ctx.fill()

def E(ctx, b, kind):
    x, y, w, h, wk = b['x'], b['y'], b['w'], b['h'], b['walk']; t = y + wk; c0, c1, c2, c3 = [b['col'][i] for i in range(4)]
    if kind == 1:   # tronco caído
        top, bot = t, y + c3 + 70
        poly(ctx, [(x + c0, top + 6), (x + c2, top + 2), (x + c2 + 20, (top + bot) / 2), (x + c2, bot), (x + c0, bot + 4), (x + c0 - 18, (top + bot) / 2)], TER['bark'], sm=False)
        for k in range(9): taper(ctx, wiggle(x + R(c0 + 80, c2 - 260), R(top + 25, bot - 25), R(-0.05, 0.05), R(150, 260), 6, 0.05), 6, 2, TER['bark2'])
        blob(ctx, x + c2 + 2, (top + bot) / 2, 30, (bot - top) / 2 - 4, 12, 0.06, (150, 118, 86))   # corte
        for r in (40, 26, 12): ctx.arc(x + c2 + 2, (top + bot) / 2, r, 0, math.tau); rgb(ctx, (120, 92, 66)); ctx.set_line_width(3); ctx.stroke()
        for k in range(12): blob(ctx, x + R(c0 + 20, c2 - 20), top + 8, R(24, 50), R(10, 18), 8, 0.3, TER['moss'])
        grass(ctx, x + c0, x + c2, top + 6, 8, 22, 22, [TER['moss2'], TER['moss']])
        fern(ctx, x + c0 + 30, bot, 110, -2.2, TER['moss3']); fern(ctx, x + c2 - 100, bot, 90, -1.0, TER['moss3'])
        for k in range(3): blob(ctx, x + R(c0 + 200, c2 - 200), bot - 4, 30, 14, 8, 0.2, TER['moss3'])
    if kind == 2:   # roca grande
        pts = [(x + c0 + 10, y + h), (x + c0, t + 140), (x + c0 + 50, t + 20), (x + w * 0.45, t - 6), (x + c2 - 70, t + 8), (x + c2, t + 110), (x + c2 + 10, y + h)]
        poly(ctx, pts, TER['rock'])
        poly(ctx, [(x + w * 0.5, t + 30), (x + c2 - 30, t + 90), (x + c2 - 10, y + h), (x + w * 0.62, y + h), (x + w * 0.55, t + 220)], TER['rock2'])
        for k in range(5): taper(ctx, wiggle(x + R(c0 + 60, c2 - 160), R(t + 60, y + h - 60), R(0.3, 1.2), R(60, 140), 4, 0.3), 4, 1.5, (60, 62, 58))
        poly(ctx, [(x + c0 + 30, t + 40), (x + w * 0.45, t - 4), (x + c2 - 60, t + 10), (x + c2 - 80, t + 36), (x + w * 0.45, t + 30), (x + c0 + 50, t + 60)], TER['moss'])
        grass(ctx, x + c0 + 60, x + c2 - 80, t + 10, 8, 22, 26, [TER['moss2']])
    if kind == 3:   # hongo gigante: solo el sombrero es sólido
        stem = [(x + w * 0.42, t + 60), (x + w * 0.58, t + 60), (x + w * 0.62, y + h - 20), (x + w * 0.66, y + h), (x + w * 0.34, y + h), (x + w * 0.38, y + h - 20)]
        poly(ctx, stem, TER['stem'])
        poly(ctx, [(x + w * 0.4, t + 90), (x + w * 0.6, t + 90), (x + w * 0.58, t + 110), (x + w * 0.42, t + 110)], (170, 156, 130))   # anillo
        cap = [(x + c0, t + c3 - c1 - 6), (x + c0 + 30, t + 20), (x + w * 0.5, t - 8), (x + c2 - 30, t + 20), (x + c2, t + c3 - c1 - 6), (x + w * 0.5, t + c3 - c1 + 8)]
        poly(ctx, cap, TER['cap'])
        poly(ctx, [(x + c0 + 20, t + 50), (x + c2 - 20, t + 50), (x + c2, t + c3 - c1 - 6), (x + w * 0.5, t + c3 - c1 + 8), (x + c0, t + c3 - c1 - 6)], TER['cap2'])
        for k in range(8): blob(ctx, x + R(c0 + 50, c2 - 50), t + R(8, 40), R(8, 16), R(6, 10), 7, 0.2, (230, 214, 180))
        grass(ctx, x + w * 0.2, x + w * 0.8, y + h, 14, 46, 12, [TER['moss'], TER['moss3']])
    if kind == 4:   # tocón
        poly(ctx, [(x + c0 + 10, t + 10), (x + c2 - 10, t + 4), (x + c2, y + h - 80), (x + c2 + 30, y + h), (x + c0 - 30, y + h), (x + c0, y + h - 80)], TER['bark'], sm=False)
        for k in range(7): taper(ctx, wiggle(x + R(c0 + 30, c2 - 30), t + R(40, 80), math.pi / 2 + R(-0.05, 0.05), R(250, 420), 6, 0.04), 7, 3, TER['bark2'])
        blob(ctx, x + w / 2, t + 8, (c2 - c0) / 2 - 4, 18, 14, 0.06, (150, 118, 86))
        for r in (110, 70, 34): ctx.save(); ctx.translate(x + w / 2, t + 8); ctx.scale(1, 0.16); ctx.arc(0, 0, r, 0, math.tau); ctx.restore(); rgb(ctx, (120, 92, 66)); ctx.set_line_width(3); ctx.stroke()
        for k in range(3): root(ctx, x + R(c0 - 10, c2 + 10), y + h - 70, 60, TER['bark2'], 14)
        for k in range(6): blob(ctx, x + R(c0, c2), t + R(60, 300), R(16, 30), R(12, 22), 8, 0.3, TER['moss3'])
        fern(ctx, x + c2 - 10, y + h, 90, -1.0, TER['moss'])

# ======================= HOJA 2 · SILUETAS =======================
def F(ctx, b, v):
    x, y, w, h = b['x'], b['y'], b['w'], b['h']; base = y + BASE['F']
    # capa media: plana, color teal claro y poco contraste (se ve detrás, más lejos que el terreno)
    poly(ctx, [(x, base - 40)] + wavy(x, x + w, base - 60, 20, 8) + [(x + w, y + h), (x, y + h)], MID['b'], sm=False)
    if v == 0:   # árboles altos (coihues/araucarias)
        for k, (tx, th) in enumerate([(0.18, 980), (0.5, 1080), (0.8, 900)]):
            cx = x + w * tx; taper(ctx, [(cx, base), (cx + R(-10, 10), base - th * 0.6), (cx + R(-20, 20), base - th)], 46, 14, MID['a'])
            for j in range(6):
                yy = base - th + j * th * 0.12; blob(ctx, cx + R(-30, 30), yy, R(110, 160) * (0.6 + j * 0.08), R(40, 60), 10, 0.3, MID['a'])
    if v == 1:   # cerro rocoso con árboles chicos
        poly(ctx, [(x + 20, base), (x + w * 0.25, base - 520), (x + w * 0.4, base - 600), (x + w * 0.6, base - 420), (x + w * 0.8, base - 470), (x + w - 20, base)], MID['a'])
        poly(ctx, [(x + w * 0.4, base - 600), (x + w * 0.48, base - 380), (x + w * 0.6, base - 420), (x + w * 0.52, base - 520)], MID['c'], 0.6)
        for k in range(8): cx = x + R(w * 0.1, w * 0.9); blob(ctx, cx, base - R(120, 420), R(30, 50), R(70, 110), 9, 0.25, MID['b'])
    if v == 2:   # helechos y hongos gigantes
        for k in range(5): fern(ctx, x + R(80, w - 80), base, R(380, 560), -math.pi / 2 + R(-0.9, 0.9), MID['a'])
        for (mx, mh, mr) in [(0.3, 520, 150), (0.72, 380, 110)]:
            cx = x + w * mx; taper(ctx, [(cx, base), (cx, base - mh)], 50, 36, MID['c'])
            blob(ctx, cx, base - mh, mr, mr * 0.45, 12, 0.08, MID['a'])
    g = cairo.LinearGradient(0, y + 100, 0, base); g.add_color_stop_rgba(0, .9, .92, .9, 0.0); g.add_color_stop_rgba(1, .9, .92, .9, 0.0)

def G(ctx, b, v):
    x, y, w, h = b['x'], b['y'], b['w'], b['h']; mid = y + h * 0.5
    # primer plano: casi negro, solo en la mitad inferior; formas grandes y simples
    poly(ctx, [(x, y + h)] + wavy(x, x + w, y + h * 0.78, 20, 9) + [(x + w, y + h)], FG['a'], sm=False)
    if v == 0:
        for k in range(7): fern(ctx, x + 60 + k * (w - 120) / 6 + R(-30, 30), y + h + 10, R(240, 330), -math.pi / 2 + R(-0.9, 0.9), FG['a'] if k % 2 else FG['b'])
    if v == 1:
        for k in range(4): blob(ctx, x + R(100, w - 100), y + h - R(40, 90), R(120, 180), R(70, 110), 10, 0.25, FG['b'])
        grass(ctx, x, x + w, y + h - 20, 60, 160, 16, [FG['a'], FG['b']])
    if v == 2:
        for k in range(4): blob(ctx, x + 120 + k * (w - 240) / 3 + R(-40, 40), y + h - 30, R(110, 170), R(90, 150), 11, 0.2, FG['a'] if k % 2 else FG['b'])   # rocas
        grass(ctx, x, x + w, y + h - 10, 50, 190, 14, [FG['a'], FG['b']])
    rgb(ctx, FG['rim'], 0.0)

def H(ctx, b, v):
    x, y, w, h = b['x'], b['y'], b['w'], b['h']
    if v == 0:   # rama con barba de viejo (líquen colgando)
        taper(ctx, [(x - 10, y + 60), (x + w * 0.4, y + 95), (x + w + 10, y + 50)], 60, 34, FG['a'])
        for k in range(7):   # mechones de barba de viejo
            cx = x + 40 + k * (w - 80) / 6
            for j in range(5): taper(ctx, wiggle(cx + R(-18, 18), y + 80, math.pi / 2, R(160, 460), 8, 0.12), 12, 2, FG['a'] if j % 2 else FG['b'])
    if v == 1:   # lianas con hojas
        for k in range(5): vine(ctx, x + 40 + k * (w - 80) / 4, y, R(380, h - 40), FG['a'], FG['b'], 7)
    if v == 2:   # follaje que cuelga
        for k in range(7): blob(ctx, x + R(20, w - 20), y + R(0, 120), R(80, 130), R(60, 100), 10, 0.3, FG['a'])
        for k in range(6): vine(ctx, x + R(40, w - 40), y + 100, R(150, 420), FG['a'], FG['b'], 5)

# ======================= HOJA 3 · PRIMER PLANO SOBRE EL TERRENO =======================
def I(ctx, b, v):
    x, y, w, h, wk = b['x'], b['y'], b['w'], b['h'], b['walk']; t = y + wk
    # borde delantero: pasto y piedras que tapan las patas (máx. ~120 px sobre la línea)
    # labio delgado bajo la línea (tapa la punta de las patas) y pasto alto encima
    poly(ctx, [(x - 5, t + 4)] + wavy(x, x + w, t + 8, 4, 9, True) + [(x + w + 5, t + 4)] + [(x + w + 5 - i * (w + 10) / 12, t + 26 + R(-6, 14)) for i in range(13)], FG['a'], sm=False)
    grass(ctx, x - 20, x + w + 20, t + 14, 30, 105 if v != 2 else 70, 8, [FG['a'], FG['b'], FG['c']], w)
    if v == 1: stones(ctx, x, x + w, t + 10, 3, 20, 30, [FG['b']], w)
    if v == 3:
        for k in range(2): fern(ctx, x + R(60, w - 60), t + 16, 100, -math.pi / 2 + R(-0.8, 0.8), FG['b'])

def J(ctx, b, v):
    x, y, w, h, wk = b['x'], b['y'], b['w'], b['h'], b['walk']; t = y + wk
    if v == 0:
        for k in range(7): fern(ctx, x + w / 2 + R(-60, 60), t + 10, R(240, 320), -math.pi / 2 + (k - 3) * 0.38, FG['a'])
    if v == 1:
        for k in range(6): blob(ctx, x + w / 2 + R(-150, 150), t - R(40, 200), R(80, 120), R(80, 110), 10, 0.25, FG['a'] if k % 2 else FG['b'])
        blob(ctx, x + w / 2, t - 40, 190, 60, 10, 0.15, FG['a'])
    if v == 2:
        grass(ctx, x + 60, x + w - 60, t + 10, 120, 300, 9, [FG['a'], FG['b']])
    blob(ctx, x + w / 2, t + 6, 120, 22, 10, 0.2, FG['a'])   # base de la mata sobre la línea

def K(ctx, b, v):
    x, y, w, h, wk = b['x'], b['y'], b['w'], b['h'], b['walk']; t = y + wk
    # borde delantero de isla: flecos de pasto y musgo que tapan las patas sobre la isla
    poly(ctx, [(x + 40, t + 6)] + wavy(x + 40, x + w - 40, t + 12, 5, 7) + [(x + w - 30, t + 10), (x + w - 50, t + 60), (x + w * 0.5, t + 80), (x + 60, t + 60)], FG['a'])
    grass(ctx, x + 30, x + w - 30, t + 14, 25, 90, 9, [FG['a'], FG['b'], FG['c']])
    for k in range(4 + v): vine(ctx, x + R(80, w - 80), t + 50, R(30, 60), FG['a'], FG['b'], 4, False)

def L(ctx, b, v):
    x, y, w, h = b['x'], b['y'], b['w'], b['h']; base = y + BASE['L']
    cx = x + w * (0.48 if v == 0 else 0.55)
    tw = 300 if v == 0 else 240
    poly(ctx, [(cx - tw / 2 - 20, y - 10), (cx + tw / 2 + 10, y - 10), (cx + tw / 2 + 30, base - 200), (cx + tw / 2 + 140, base + 10), (cx - tw / 2 - 160, base + 10), (cx - tw / 2 - 10, base - 220)], FG['a'], sm=False)
    for k in range(6): taper(ctx, wiggle(cx + R(-tw / 2 + 20, tw / 2 - 20), y + R(0, 200), math.pi / 2, R(500, 1100), 8, 0.03), 9, 3, FG['b'], 0.9)
    taper(ctx, [(cx + tw / 2 - 30, base - 200), (cx + tw / 2 + 40, base - 110), (cx + tw / 2 + 130, base)], 40, 10, FG['b'])
    if v == 1:
        taper(ctx, [(cx - tw / 2 + 10, y + 380), (cx - tw / 2 - 120, y + 300), (x + 10, y + 260)], 60, 20, FG['a'])
        for k in range(4): vine(ctx, x + R(20, w * 0.3), y + 300, R(200, 380), FG['a'], FG['b'], 5)
    rgb(ctx, FG['rim'], 0.55); ctx.rectangle(cx + tw / 2 - 6, y, 6, base - 260 - y); ctx.fill()   # luz de borde sutil
    grass(ctx, x, x + w, base + 40, 40, 120, 14, [FG['a'], FG['b']])

def M(ctx, b, v):
    x, y, w, h, wk = b['x'], b['y'], b['w'], b['h'], b['walk']; t = y + wk
    # cortina de precipicio: musgo y lianas que caen por delante de la pared de B1/B2
    poly(ctx, [(x + 30, t - 4)] + wavy(x + 30, x + w - 30, t - 6, 4, 6) + [(x + w - 30, t + 24), (x + w * 0.5, t + 44), (x + 30, t + 24)], FG['a'])
    for k in range(6 if v == 0 else 8):
        xx = x + 30 + k * (w - 60) / (5 if v == 0 else 7)
        if v == 0: vine(ctx, xx, t + 20, R(300, h - wk - 40), FG['a'], FG['b'], 6)
        else: taper(ctx, wiggle(xx, t + 20, math.pi / 2, R(200, 560), 8, 0.08), 22, 4, FG['a'] if k % 2 else FG['b'])
    grass(ctx, x + 10, x + w - 10, t, 10, 30, 12, [FG['a']])

# ======================= ESCENA "ASÍ SE VE EN EL JUEGO" =======================
def scene(ctx, X, Y, SW, SH, focus, font=34):
    """Escena chica (mitad del tamaño del lienzo) con todas las capas en su orden; resalta las de la hoja actual."""
    ctx.save(); ctx.rectangle(X, Y, SW, SH); ctx.clip()
    g = cairo.LinearGradient(0, Y, 0, Y + SH); g.add_color_stop_rgb(0, 0.12, 0.22, 0.24); g.add_color_stop_rgb(1, 0.20, 0.32, 0.32)
    ctx.rectangle(X, Y, SW, SH); ctx.set_source(g); ctx.fill()
    gy = Y + SH - 190; tags = []
    def tag(id_, px, py): tags.append((id_, px, py))
    def sub(fn, bx, by, bw, bh, v, k=0.5, **kw):
        ctx.save(); ctx.translate(bx, by); ctx.scale(k, k); fn(ctx, dict(x=0, y=0, w=bw, h=bh, **kw), v); ctx.restore()
    A_ = dict(walk=64, col=[0, 64, 512, 224])
    # 1 fondo y neblina
    for i in range(4): blob(ctx, X + SW * (0.1 + i * 0.27), Y + 140, 280, 70, 10, 0.2, (44, 76, 80), 0.7)
    # 2 capa media F (más chica: está lejos)
    for fx, v in [(X - 40, 0), (X + 560, 1), (X + 1120, 2)]:
        sub(F, fx, gy - 30 - 1180 * 0.36, 1024, 1280, v, k=0.36)
    tag('F', X + 250, Y + 130)
    # 3 terreno: suelo, precipicio, isla con colgante, pinchos y tocón
    ctx.rectangle(X, gy + 40, 790 - 0, SH); rgb(ctx, TER['earth']); ctx.fill()
    ctx.rectangle(X + 1064, gy + 40, SW, SH); rgb(ctx, TER['earth']); ctx.fill()
    for tx in (X - 60, X + 196, X + 452): sub(A, tx, gy - 32, 512, 224, (tx // 7) % 4, **A_)
    sub(B, X + 620, gy - 32, 384, 960, False, walk=64, col=[0, 64, 336, 960])
    sub(B, X + 1040, gy - 32, 384, 960, True, walk=64, col=[48, 64, 384, 960])
    for tx in (X + 1232, X + 1488, X + 1744): sub(A, tx, gy - 32, 512, 224, (tx // 5) % 4, **A_)
    tag('A', X + 600, gy + 110); tag('B2', X + 740, gy + 160); tag('B1', X + 1110, gy + 160)
    dy = gy - 290
    sub(C, X + 800, dy + 34, 512, 320, 0); tag('C', X + 860, dy + 150)
    sub(D, X + 766, dy - 20, 640, 400, 0, walk=40, col=[40, 40, 600, 160]); tag('D', X + 1000, dy + 60)
    sub(P, X + 400, gy - 64, 256, 128, 1, walk=128, col=[16, 40, 240, 128]); tag('P', X + 465, gy - 100)
    sub(DRAW['E'], X + 1320, gy + 30 - 300, 400, 600, 3, walk=60, col=[40, 60, 360, 600]); tag('E', X + 1420, gy - 150)
    # 4 pudú y maquis
    pu = pudu_img(0.9); ps = cairo.ImageSurface.create_for_data(bytearray(pu.tobytes('raw', 'BGRa')), cairo.FORMAT_ARGB32, pu.width, pu.height)
    ctx.set_source_surface(ps, X + 150, gy - pu.height + 4); ctx.paint()
    for mx, my in [(X + 430, gy - 190), (X + 480, gy - 215), (X + 530, gy - 190), (X + 900, dy - 70), (X + 960, dy - 70)]:
        blob(ctx, mx, my, 11, 11, 8, 0.1, (88, 50, 112)); blob(ctx, mx + 6, my - 12, 6, 3, 6, 0.1, TER['moss2'])
    # 5 delante del pudú: I, K, J, M
    for tx in (X - 60, X + 196, X + 452): sub(I, tx, gy - 60, 512, 192, (tx // 3) % 4, walk=120)
    for tx in (X + 1232, X + 1488): sub(I, tx, gy - 60, 512, 192, 1, walk=120)
    tag('I', X + 90, gy + 40)
    sub(K, X + 766, dy - 40, 640, 200, 0, walk=80); tag('K', X + 1110, dy - 10)
    sub(J, X + 1140, gy - 190, 512, 448, 0, walk=380); tag('J', X + 1250, gy - 230)
    sub(M, X + 1000, gy - 32, 384, 800, 0, walk=64); tag('M', X + 1040, gy + 90)
    # 6 primer plano grande: G, H, L
    sub(G, X - 60, Y + SH - 200, 1024, 400, 0); tag('G', X + 300, Y + SH - 40)
    sub(H, X + 540, Y - 30, 512, 800, 0); tag('H', X + 690, Y + 60)
    sub(L, X + SW - 240, gy + 80 - 770, 640, 1600, 0); tag('L', X + SW - 80, Y + 260)
    ctx.restore()
    ctx.select_font_face('DejaVu Sans', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD); ctx.set_font_size(font)
    for id_, px, py in tags:
        on = any(id_.startswith(f) for f in focus)
        ctx.arc(px, py, 30, 0, math.tau); rgb(ctx, (214, 60, 60) if on else (250, 249, 245), 0.95 if on else 0.75); ctx.fill()
        xb, yb, tw, th = ctx.text_extents(id_)[:4]; ctx.move_to(px - tw / 2 - xb, py + th / 2)
        rgb(ctx, (255, 255, 255) if on else (40, 52, 58)); ctx.show_text(id_)
    ctx.rectangle(X, Y, SW, SH); rgb(ctx, (120, 150, 160)); ctx.set_line_width(4); ctx.stroke()

def text(ctx, x, y, s, size=30, bold=False, c=(40, 52, 58)):
    ctx.select_font_face('DejaVu Sans', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL)
    ctx.set_font_size(size); rgb(ctx, c); ctx.move_to(x, y); ctx.show_text(s)

def depth_legend(ctx, x, y):
    text(ctx, x, y, 'PROFUNDIDAD: cuánto se ve cada capa', 38, True)
    rows = [((MID['a'], MID['b'], MID['c']), 'F · capa media (detrás)', 'clara, teal, plana; casi sin detalle ni contraste: se lee como lejana'),
            ((TER['moss'], TER['earth'], TER['rock']), 'A-E, P · terreno', 'la capa con más color, detalle y contraste: es donde se juega'),
            ((FG['a'], FG['b'], FG['c']), 'G-M · primer plano (delante)', 'casi negra, formas grandes y simples, sin detalle fino')]
    for i, (cols, t1, t2) in enumerate(rows):
        yy = y + 50 + i * 90
        for j, c in enumerate(cols): ctx.rectangle(x + j * 64, yy, 60, 60); rgb(ctx, c); ctx.fill()
        text(ctx, x + 220, yy + 26, t1, 30, True); text(ctx, x + 220, yy + 60, t2, 26, False, (90, 100, 105))

NOTES = {
 'plantilla_1_terreno': [
  'A1-A4  suelo que se repite: pasto/musgo sobre la línea roja, tierra abajo. Los bordes izq. y der. deben calzar entre sí.',
  'B1 / B2  bordes de precipicio: el labio con pasto arriba, la pared cae por el lado de afuera con raíces y musgo.',
  'D1-D3  islas: pasto arriba de la línea, la tierra se adelgaza hacia abajo como una punta con raíces.',
  'C1-C3  cuelga bajo plataformas e islas: raíces, lianas o musgo goteando. Sin colisión.',
  'P1-P3  matorral de ramas secas con espinas claras: tiene que leerse como peligro a primera vista.',
  'E1-E4  obstáculos grandes que se pisan: tronco, roca, hongo (solo el sombrero es sólido) y tocón.'],
 'plantilla_2_siluetas': [
  'F1-F3  van DETRÁS del terreno: árboles altos, cerros o helechos gigantes en teal claro, planos y con poco contraste.',
  'G1-G3  van DELANTE de todo, abajo: helechos y matas casi negras; la masa solo en la mitad inferior.',
  'H1-H3  cuelgan desde arriba DELANTE: ramas con líquen, lianas o follaje casi negro.'],
 'plantilla_3_primer_plano': [
  'I1-I4  franja de pasto que tapa las patas del pudú sobre el suelo; máx. ~120 px sobre la línea roja; empalma entre sí.',
  'J1-J3  mata delantera que nace en la línea roja; puede ser más alta y tapar parte del pudú.',
  'K1-K3  flecos de pasto delante de las islas D: tapan las patas cuando el pudú está sobre una isla.',
  'M1-M2  cortina de musgo/lianas que cae por delante de la pared de B1/B2.',
  'L1-L2  tronco enorme en primer plano que cruza la pantalla; casi negro, solo la silueta y una luz de borde.'],
}
FOCUS = {'plantilla_1_terreno': ['A', 'B', 'C', 'D', 'E', 'P'], 'plantilla_2_siluetas': ['F', 'G', 'H'], 'plantilla_3_primer_plano': ['I', 'J', 'K', 'L', 'M']}
DRAW = {'A': lambda c, b, v: A(c, b, v), 'B': lambda c, b, v: B(c, b, v == 0), 'D': D, 'C': C, 'P': P, 'E': lambda c, b, v: E(c, b, v + 1),
        'F': F, 'G': G, 'H': H, 'I': I, 'J': J, 'K': K, 'L': L, 'M': M}

def build(name, scene_box, legend_xy, notes_xy):
    tpl = Image.open(f'{ROOT}/kit/{name}.png').convert('RGBA')
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, S, S); ctx = cairo.Context(surf)
    for b in LAY[name]:
        letter, v = b['id'][0], int(b['id'][1:]) - 1
        ctx.save(); ctx.rectangle(b['x'] + 2, b['y'] + 2, b['w'] - 4, b['h'] - 4); ctx.clip()
        rnd.seed(hash(b['id']) % 1000 + 3)
        DRAW[letter](ctx, b, v); ctx.restore()
    rnd.seed(11); scene(ctx, *scene_box, FOCUS[name])
    text(ctx, scene_box[0], scene_box[1] - 30, 'ASÍ SE VE EN EL JUEGO  ·  en rojo, lo de esta hoja', 38, True)
    depth_legend(ctx, *legend_xy)
    x, y = notes_xy; text(ctx, x, y, 'QUÉ VA EN CADA CAJA', 38, True)
    for i, n in enumerate(NOTES[name]): text(ctx, x, y + 56 + i * 46, n, 27, False, (60, 70, 76))
    text(ctx, x, y + 56 + len(NOTES[name]) * 46 + 20, 'Bocetos solo de referencia: baja la opacidad de esta capa y dibuja encima. Exporta sin el boceto, con fondo transparente.', 26, False, (214, 60, 60))
    over = Image.frombuffer('RGBA', (S, S), bytes(surf.get_data()), 'raw', 'BGRa', 0, 1)
    out = Image.alpha_composite(tpl, over)
    # vuelve a poner encima las líneas guía de la plantilla (roja, verde y azul) y los textos chicos de las cajas
    import numpy as np
    t = np.asarray(tpl.convert('RGB')).astype(int); r, g, bb = t[..., 0], t[..., 1], t[..., 2]
    red = (r > 180) & (g < 110) & (bb < 110)
    grn = (abs(r - 90) < 30) & (abs(g - 170) < 30) & (abs(bb - 120) < 30)
    blu = (abs(r - 70) < 30) & (abs(g - 120) < 30) & (abs(bb - 190) < 35)
    mask = red | grn | blu
    o = np.asarray(out).copy(); o[mask, :3] = t[mask]; o[mask, 3] = 255
    Image.fromarray(o).convert('RGB').save(f'{ROOT}/kit/ejemplo_{name}.png', optimize=False)
    print('ok', name)

build('plantilla_1_terreno', (80, 2880, 1760, 760), (1960, 2900), (80, 3720))
build('plantilla_2_siluetas', (80, 3280, 1800, 700), (2000, 3260), (2000, 3640))
build('plantilla_3_primer_plano', (80, 2760, 1800, 900), (2000, 2780), (2000, 3180))
