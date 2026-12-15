"""Diseño de los niveles 5 (Ascenso) y 6 (La crecida) + comprobador de saltos con la física del juego.
Genera el código JS de cada nivel en /root/scripts/niveles.js"""
import math, json
GY = 590
PH = dict(g=2300, run=380, jv=1000, av={'normal': 900, 'hard': 800}, maxFall=1300)

def surf(kind, d):
    """superficie pisable: (izq, der, y) con el cuerpo del pudú (62 px) pudiendo sobresalir"""
    if kind == 'g': a, b = d; return (a + 4, b - 4, GY)
    if kind == 'i': x, y, w = d; return (x - (w - 40) / 2, x + (w - 40) / 2, y + 10)
    if kind in ('b', 'c'): x, y = d[-2], d[-1]; return (x - 52, x + 52, y + 8)
    if kind == 'p': x, y = d; return (x - 54, x + 54, y + 12)
    if kind == 'm':  # móvil: devuelve el mejor caso (más cerca) — se valida aparte con el peor
        x, y, ax, ay, ms, w = d; return (x - (w - 40) / 2 - ax, x + (w - 40) / 2 + ax, y + 10 - ay, y + 10 + ay)
    raise ValueError(kind)

def air_time(h, av, double):
    """tiempo máximo en el aire hasta cruzar (bajando) una altura h sobre el despegue (px, + hacia arriba)."""
    best = None; dt = 1 / 240
    tas = [None] if not double else [i * 0.02 for i in range(0, 60)]
    for ta in tas:
        t, y, vy, used = 0, 0.0, -PH['jv'], False
        prev = 0.0
        while t < 3:
            if ta is not None and not used and t >= ta: vy = -av; used = True
            vy = min(vy + PH['g'] * dt, PH['maxFall']); y += vy * dt; t += dt
            if vy > 0 and -prev >= h - 1e-6 and -y < h:   # cruza la altura bajando
                best = t if best is None else max(best, t); break
            prev = y
    return best

def check(a, b, cap=None, mode='normal'):
    """a, b: (izq, der, y). Devuelve 'simple', 'doble' o 'NO' (+ margen en px)."""
    v = PH['run'] if cap is None else cap
    right = (b[0] + b[1]) / 2 >= (a[0] + a[1]) / 2
    if right: d = max(0, (b[0] + 18) - (a[1] + 18))
    else: d = max(0, (a[0] - 18) - (b[1] - 18))
    h = a[2] - b[2]
    res = []
    for dbl in (False, True):
        t = air_time(h, PH['av'][mode], dbl)
        if t is None: res.append(None); continue
        res.append(v * t - d)
    if res[0] is not None and res[0] >= 0: return 'simple', round(res[0]), d, round(h)
    if res[1] is not None and res[1] >= 0: return 'doble', round(res[1]), d, round(h)
    return 'NO', round(res[1] if res[1] is not None else -999), d, round(h)

class Level:
    def __init__(s, **kw):
        s.kw = kw; s.ground = []; s.islands = []; s.blocks = []; s.crumbles = []; s.pillars = []; s.movers = []
        s.spikes = []; s.stumps = []; s.decor = []; s.front = []; s.maq = []; s.path = []; s.wind = []
    def G(s, a, b): s.ground.append([a, b]); return ('g', [a, b])
    def I(s, x, y, w=256): s.islands.append([x, y, w]); return ('i', [x, y, w])
    def B(s, k, x, y): s.blocks.append([k, x, y]); return ('b', [k, x, y])
    def C(s, k, x, y): s.crumbles.append([k, x, y]); return ('c', [k, x, y])
    def P(s, x, y): s.pillars.append([x, y]); return ('p', [x, y])
    def M(s, x, y, ax, ay, ms, w=256): s.movers.append([x, y, ax, ay, ms, w]); return ('m', [x, y, ax, ay, ms, w])
    def spike(s, k, x, y=None): s.spikes.append([k, x] + ([y] if y is not None else []))
    def row(s, x, y, n, dx=60): s.maq += [[x + i * dx, y] for i in range(n)]
    def arc(s, x, y, n, dx=55, h=90): s.maq += [[round(x + i * dx), round(y - math.sin((i / (n - 1) if n > 1 else 0.5) * math.pi) * h)] for i in range(n)]
    def hop(s, a, b, n=4, lift=120):
        """maquis en arco sobre el salto de a a b"""
        sa, sb = surf(*a), surf(*b)
        if a[0] == 'm': sa = (sa[0], sa[1], (sa[2] + sa[3]) / 2)
        if b[0] == 'm': sb = (sb[0], sb[1], (sb[2] + sb[3]) / 2)
        right = (sb[0] + sb[1]) / 2 >= (sa[0] + sa[1]) / 2
        x0 = sa[1] if right else sa[0]; x1 = sb[0] if right else sb[1]
        y0 = min(sa[2], sb[2]) - 70
        for i in range(n):
            t = (i + 0.5) / n
            s.maq.append([round(x0 + (x1 - x0) * t), round(y0 - math.sin(t * math.pi) * lift + (sb[2] - sa[2]) * 0.0)])
    def validate(s, name):
        print('==', name)
        bad = 0
        for i, (a, b, opt) in enumerate(s.path):
            cap = opt.get('cap')
            for mode in ('normal', 'hard'):
                A, B = a, b
                sa, sb = surf(*A), surf(*B)
                # móviles: peor caso razonable = posición media (se puede esperar el mejor momento)
                if A[0] == 'm': x, y, ax, ay, ms, w = A[1]; sa = (x - (w - 40) / 2, x + (w - 40) / 2, y + 10 - ay)
                if B[0] == 'm': x, y, ax, ay, ms, w = B[1]; sb = (x - (w - 40) / 2 - ax, x + (w - 40) / 2 + ax, y + 10 + ay) if opt.get('mover_low') else (x - (w - 40) / 2 - ax, x + (w - 40) / 2 + ax, y + 10 - ay)
                r = check(sa, sb, cap, mode)
                if mode == 'normal': rn = r
            want = opt.get('want')
            flag = ''
            if rn[0] == 'NO' or r[0] == 'NO': flag = '  <-- IMPOSIBLE'; bad += 1
            elif want and rn[0] != want: flag = f'  <-- se quería {want}'
            X = lambda q: q[1][1] if q[0] in 'bc' else q[1][0]
            print(f"{i:2d} {a[0]}{X(a):>6} -> {b[0]}{X(b):>6}  dist {round(rn[2]):4d} alto {rn[3]:5d}  normal {rn[0]:6s}({rn[1]:+4d})  difícil {r[0]:6s}({r[1]:+4d}){' viento' if cap else ''}{flag}")
        return bad
    def go(s, a, b, **opt): s.path.append((a, b, opt))
    def js(s):
        k = s.kw
        o = dict(k)
        o.update(ground=s.ground, islands=s.islands, blocks=s.blocks, movers=s.movers, crumbles=s.crumbles, pillars=s.pillars,
                 stumps=s.stumps, spikes=s.spikes, decor=s.decor, front=s.front, maquiPts=s.maq, wind=s.wind)
        return json.dumps(o, ensure_ascii=False)

# =====================================================================
# Nivel 5 · Ascenso (bosque, alto)
A = Level(name='Nivel 5 · Ascenso', preview=True, card=0, music='m_main', amb='birds', mood='day', width=11400, top=-1050,
          sky=[0x5d93a9, 0x8cc0d4], skyFill=True,
          bg=[['w1_far', 0.02], ['b2_clouds', 0.04, 7], ['w1_mount', 0.12], ['w1_trees', 0.3], ['w1_near', 0.55]],
          rays={'layer': 'w1_mount', 'peaks': [940, 2900], 'y': 190, 'flips': [False, True], 'boost': 1.5}, goal=11000)
g1 = A.G(0, 1500); g2 = A.G(1800, 4350)
A.spike('spikes_a', 650); A.stumps.append([0.9, 1100])
i1 = A.I(2560, 420, 560); A.spike('spikes_b', 2560); A.spike('spike_c', 3080)
# escalera 1 (saltos simples, en zigzag)
k1 = A.B('a', 3420, 420); k2 = A.B('c', 3750, 270); k3 = A.B('a', 3420, 120); k4 = A.B('c', 3750, -30)
i2 = A.I(4250, -190, 620); A.spike('spike_c', 4330, -180)
# meseta alta sobre el gran precipicio (caer = perder)
m1 = A.M(4960, -170, 130, 0, 3400, 300)
i3 = A.I(5660, -260, 400)
i4 = A.I(6260, -520, 380)        # doble salto obligatorio
c1 = A.C('a', 6680, -380); c2 = A.C('b', 6870, -260); c3 = A.C('c', 7060, -140)
p1 = A.P(7280, 40)
g3 = A.G(7480, 8700)
A.spike('spikes_b', 7720)
# escalera 2: cada escalón exige doble salto
k5 = A.B('a', 8020, 330); i5a = A.I(8400, 70, 300); k7 = A.B('c', 8060, -180); i5 = A.I(8600, -430, 520)
m2 = A.M(9160, 160, 0, 270, 3600, 280)   # atajo: isla que sube desde el suelo
# puente que se cae y bajada
cs = [A.C('a', 9070 + i * 150, -310) for i in range(4)]
i6 = A.I(10010, -160, 380)
g4 = A.G(10300, 11400)
A.spike('spike_d', 10620)
A.decor += [['bush_s', 300], ['fern', 900], ['bush_big', 2050], ['fern', 3250], ['bush_s', 7600], ['fern', 8400], ['bush_s', 10450]]
A.front += [[700, 'fern'], [2900, 'bush_big'], [7900, 'fern'], [10700, 'fern']]
# recorrido y maquis
A.row(200, GY - 60, 3); A.arc(560, GY - 150, 4); A.arc(1020, GY - 190, 4, 50, 60)
A.go(g1, g2); A.arc(1440, GY - 160, 5, 60, 70)
A.go(g2, i1); A.row(2380, 340, 6); A.row(2980, GY - 200, 3, 50)
A.go(g2, k1, want='simple'); A.go(k1, k2); A.go(k2, k3); A.go(k3, k4); A.go(k4, i2)
for a, b in [(g2, k1), (k1, k2), (k2, k3), (k3, k4), (k4, i2)]: A.hop(a, b, 3, 60)
A.row(4040, -260, 3); A.row(4420, -330, 3, 55)
A.go(i2, m1); A.go(m1, i3); A.hop(i2, m1, 3, 50); A.row(4880, -260, 3); A.hop(m1, i3, 3, 60)
A.go(i3, i4, want='doble'); A.arc(5880, -420, 5, 55, 120); A.row(6170, -600, 3, 60)
A.go(i4, c1); A.go(c1, c2); A.go(c2, c3); A.go(c3, p1); A.go(p1, g3)
A.maq += [[6680, -450], [6870, -330], [7060, -210], [7280, -40]]
A.row(7560, GY - 60, 3); A.arc(7650, GY - 200, 3, 60, 40)
A.go(g3, k5, want='doble'); A.go(k5, i5a, want='doble'); A.go(i5a, k7, want='doble'); A.go(k7, i5, want='doble')
A.maq += [[8020, 240], [8400, -20], [8340, -10], [8460, -10], [8060, -270], [8480, -510], [8600, -530], [8720, -510]]
A.go(g3, m2, mover_low=True); A.go(m2, i5)
A.maq += [[9160, 390], [9160, 250], [9160, 110], [9160, -30]]
A.go(i5, cs[0]);
for a, b in zip(cs, cs[1:]): A.go(a, b)
A.go(cs[-1], i6); A.go(i6, g4)
A.row(9070, -400, 4, 150); A.arc(9580, -360, 5, 60, 80); A.row(9930, -240, 3, 60); A.arc(10200, -60, 4, 60, 40)
A.row(10400, GY - 60, 3); A.arc(10560, GY - 210, 3, 60, 50)

# =====================================================================
# Nivel 6 · La crecida (orilla con lluvia, crecida + viento)
B = Level(name='Nivel 6 · La crecida', preview=True, card=0, music='m_orilla', amb='amb_rain', mood='rain', width=12100,
          sky=[0x55697a, 0x7d929d], skyFill=True, tint=0xbfcad6, bgTint=0xaebdca, playerTint=0xe6edf5,
          bg=[['w1_far', 0.02], ['b2_clouds', 0.05, 14], ['w1_mount', 0.12], ['w1_trees', 0.3], ['w1_near', 0.55]],
          goal=11850, river=True, flood={'speed': 245, 'delay': 1800, 'start': -700})
h1 = B.G(0, 1700); B.spike('spikes_a', 900); B.stumps.append([0.9, 1350])
bridge = [B.C('a' if i % 2 else 'b', 1830 + i * 150, 470) for i in range(11)]
h2 = B.G(3540, 4600); B.spike('spikes_b', 3820); B.spike('spike_c', 4270)
j1 = B.I(4950, 420, 300)
j2 = B.I(5550, 400, 560); B.spike('spikes_b', 5550, 410)
B.wind.append([5830, 6720, -170, 2000, 1600])
n1 = B.M(6110, 330, 0, 120, 3000, 280)
q1 = B.P(6550, 440)
h3 = B.G(6800, 8200); B.spike('spikes_a', 7150); B.stumps.append([1.0, 7520]); B.spike('spike_d', 7900)
q2 = B.P(8450, 470); q3 = B.P(8950, 400)
j3 = B.I(9500, 330, 360)
h4 = B.G(10000, 11100); B.spike('spikes_a', 10380); B.spike('spike_c', 10720)
B.wind.append([10150, 11000, -150, 1800, 1800])
cz = B.C('c', 11250, 460)
h5 = B.G(11420, 12100)
B.decor += [['fern', 250], ['bush_s', 1150], ['bush_big', 3700], ['fern', 4450], ['bush_s', 6950], ['fern', 7700], ['bush_big', 10150], ['fern', 11600]]
B.front += [[600, 'fern'], [4000, 'bush_big'], [7300, 'fern'], [11650, 'fern']]
B.row(200, GY - 60, 3); B.arc(830, GY - 210, 4, 50, 60); B.arc(1280, GY - 220, 4, 50, 60)
B.go(h1, bridge[0])
for a, b in zip(bridge, bridge[1:]): B.go(a, b)
B.go(bridge[-1], h2)
B.row(1830, 400, 11, 150)
B.arc(3760, GY - 210, 3, 60, 50); B.arc(4210, GY - 210, 3, 60, 50)
B.go(h2, j1); B.hop(h2, j1, 3, 60); B.go(j1, j2); B.hop(j1, j2, 3, 50)
B.arc(5470, 250, 4, 55, 60)
B.go(j2, n1, cap=380 - 170); B.go(j2, n1); B.hop(j2, n1, 3, 50); B.go(n1, q1, cap=380 - 170); B.go(n1, q1); B.hop(n1, q1, 3, 60); B.go(q1, h3)
B.row(6060, 180, 3, 60)
B.arc(7090, GY - 210, 3, 60, 50); B.arc(7470, GY - 300, 3, 60, 50); B.arc(7840, GY - 210, 3, 60, 50)
B.go(h3, q2); B.hop(h3, q2, 3, 40); B.go(q2, q3, want='doble'); B.arc(8560, 250, 5, 70, 110); B.go(q3, j3, want='doble'); B.arc(9060, 200, 5, 70, 100)
B.go(j3, h4); B.hop(j3, h4, 4, 30)
B.arc(10320, GY - 200, 3, 60, 50); B.arc(10660, GY - 200, 3, 60, 50)
B.go(h4, cz); B.go(cz, h5); B.maq += [[11180, 380], [11250, 330], [11320, 380]]; B.row(11500, GY - 60, 3)

if __name__ == '__main__':
    bad = A.validate('Ascenso') + B.validate('La crecida')
    print('maquis', len(A.maq), len(B.maq), 'imposibles', bad)
    open(__import__('os').path.join(__import__('os').path.dirname(__file__) or '.', 'niveles.js'), 'w').write('[' + A.js() + ',\n' + B.js() + ']')
