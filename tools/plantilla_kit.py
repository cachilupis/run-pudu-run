# Genera las plantillas de Procreate (4096x4096, escala 2x: 1 unidad del juego = 2 px)
# y kit/kit_layout.json con la posición exacta de cada caja para recortar los PNG que entregue Mike.
from PIL import Image, ImageDraw, ImageFont
import json
S = 4096
F = '/usr/share/fonts/truetype/dejavu/'
f_t = ImageFont.truetype(F + 'DejaVuSans-Bold.ttf', 64)
f_l = ImageFont.truetype(F + 'DejaVuSans-Bold.ttf', 34)
f_s = ImageFont.truetype(F + 'DejaVuSans.ttf', 26)
BG, BOX, EDGE, TXT, WALK, COL, HINT = (233, 230, 222), (250, 249, 245), (120, 150, 160), (40, 52, 58), (214, 60, 60), (90, 170, 120), (150, 150, 150)
pudu = Image.open('/home/claude/run-pudu-run/assets/pudu_run.png').convert('RGBA').crop((6 * 177, 0, 7 * 177, 208))
pudu = pudu.resize((round(177 * 1.8), round(208 * 1.8)))
sil = Image.new('RGBA', pudu.size, (60, 70, 76, 0)); sil.putalpha(pudu.getchannel('A').point(lambda a: 150 if a > 40 else 0))

def dashed(d, p0, p1, color, w=4, dash=22):
    (x0, y0), (x1, y1) = p0, p1
    n = int(max(abs(x1 - x0), abs(y1 - y0)) / dash)
    for i in range(0, n, 2):
        a, b = i / n, min(1, (i + 1) / n)
        d.line([(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a), (x0 + (x1 - x0) * b, y0 + (y1 - y0) * b)], fill=color, width=w)

def sheet(title, sub, boxes, name, extra=None):
    im = Image.new('RGB', (S, S), BG); d = ImageDraw.Draw(im)
    d.text((80, 40), title, font=f_t, fill=TXT)
    d.text((80, 118), sub, font=f_s, fill=(90, 100, 105))
    layout = []
    for b in boxes:
        x, y, w, h = b['x'], b['y'], b['w'], b['h']
        d.rectangle([x, y, x + w, y + h], fill=BOX, outline=EDGE, width=4)
        d.text((x, y - 50), b['id'] + '  ' + b['label'], font=f_l, fill=TXT)
        d.text((x + w - 4, y + h + 10), f"{w}×{h} px", font=f_s, fill=HINT, anchor='ra')
        if 'walk' in b:      # línea donde pisa el pudú
            yy = y + b['walk']; dashed(d, (x, yy), (x + w, yy), WALK, 5)
            if h > 160: d.text((x + 10, yy + 6), 'línea de pisada', font=f_s, fill=WALK)
        if 'col' in b:       # zona sólida (colisión): el arte puede salirse de ella como adorno
            cx0, cy0, cx1, cy1 = b['col']
            for k in range(0, int(cx1 - cx0) + int(cy1 - cy0), 40):   # rayado suave
                p0 = (x + cx0 + max(0, k - (cy1 - cy0)), y + cy0 + min(k, cy1 - cy0)); p1 = (x + cx0 + min(k, cx1 - cx0), y + cy0 + max(0, k - (cx1 - cx0)))
                d.line([p0, p1], fill=(205, 232, 214), width=2)
            dashed(d, (x + cx0, y + cy0), (x + cx1, y + cy0), COL, 3); dashed(d, (x + cx0, y + cy1), (x + cx1, y + cy1), COL, 3)
            dashed(d, (x + cx0, y + cy0), (x + cx0, y + cy1), COL, 3); dashed(d, (x + cx1, y + cy0), (x + cx1, y + cy1), COL, 3)
        if 'base' in b:      # línea de suelo para siluetas
            yy = y + b['base']; dashed(d, (x, yy), (x + w, yy), (70, 120, 190), 4)
            d.text((x + 10, yy - 34), 'suelo', font=f_s, fill=(70, 120, 190))
        if 'note' in b:
            d.text((x + 14, y + h - 40 if 'note_top' not in b else y + 12), b['note'], font=f_s, fill=HINT)
        layout.append({k: b[k] for k in ('id', 'label', 'x', 'y', 'w', 'h') } | ({'walk': b['walk']} if 'walk' in b else {}) | ({'col': b['col']} if 'col' in b else {}))
    if extra: extra(im, d)
    im.save(f'/home/claude/run-pudu-run/kit/{name}.png')
    return layout

def ref_pudu(im, d, x, y):
    d.text((x, y - 110), 'ESCALA  pudú real', font=f_l, fill=TXT)
    gy = y + 780
    d.line([(x - 20, gy), (x + 560, gy)], fill=WALK, width=5)
    im.paste(sil, (x, gy - sil.height), sil)
    for hh, lab in [(434, 'salto  217 u'), (786, 'doble salto  ~390 u')]:
        dashed(d, (x + 360, gy - hh), (x + 560, gy - hh), (70, 120, 190), 3)
        d.text((x + 372, gy - hh - 34), lab, font=f_s, fill=(70, 120, 190))
    d.text((x, gy + 14), 'pudú ≈ 320×374 px (160×187 u)', font=f_s, fill=HINT)

T1 = []
# A · crestas superiores del suelo (se repiten en fila: los extremos izquierdo/derecho deben empalmar)
for i in range(4): T1.append(dict(id=f'A{i+1}', label='cresta de suelo', x=80 + i * 632, y=260, w=512, h=224, walk=64, col=(0, 64, 512, 224), note='empalma con A1-A4'))
# B · inicios y finales del suelo (bordes de precipicio)
T1.append(dict(id='B1', label='borde izq.', x=80, y=640, w=384, h=960, walk=64, col=(48, 64, 384, 960), note='abajo: color relleno'))
T1.append(dict(id='B2', label='borde der.', x=584, y=640, w=384, h=960, walk=64, col=(0, 64, 336, 960), note='abajo: color relleno'))
# D · islas flotantes completas
for i in range(3): T1.append(dict(id=f'D{i+1}', label='isla flotante', x=1088 + i * 760, y=640, w=640, h=400, walk=40, col=(40, 40, 600, 160)))
# C · partes inferiores colgantes (raíces / roca) para plataformas
for i in range(3): T1.append(dict(id=f'C{i+1}', label='colgante inferior', x=1088 + i * 760, y=1160, w=512, h=320, note='cuelga bajo una plataforma', note_top=1))
# H · pinchos orgánicos
for i in range(3): T1.append(dict(id=f'P{i+1}', label='pinchos', x=80 + i * 376, y=1760, w=256, h=128, walk=128, col=(16, 40, 240, 128)))
# E · piezas grandes que son plataformas
T1.append(dict(id='E1', label='tronco caído', x=80, y=2080, w=1280, h=400, walk=80, col=(40, 80, 1240, 220)))
T1.append(dict(id='E2', label='roca grande', x=1480, y=2080, w=640, h=520, walk=60, col=(40, 60, 600, 520)))
T1.append(dict(id='E3', label='hongo gigante', x=2240, y=2080, w=512, h=640, walk=80, col=(30, 80, 482, 150), note='solo el sombrero es sólido'))
T1.append(dict(id='E4', label='tocón', x=2872, y=2080, w=400, h=600, walk=60, col=(40, 60, 360, 600)))
lay1 = sheet('Run Pudu Run · Kit orgánico 1 · TERRENO',
             'Lienzo 4096×4096 px · 1 unidad del juego = 2 px · dibuja solo DENTRO de cada caja · fondo transparente al exportar · rojo = donde pisa · verde = zona sólida',
             T1, 'plantilla_1_terreno', lambda im, d: ref_pudu(im, d, 3460, 2900))

T2 = []
for i in range(3): T2.append(dict(id=f'F{i+1}', label='silueta capa media (detrás)', x=80 + i * 1144, y=260, w=1024, h=1280, base=1180))
for i in range(3): T2.append(dict(id=f'G{i+1}', label='primer plano inferior', x=80 + i * 1144, y=1700, w=1024, h=400, note='va delante del pudú: masa solo en la mitad inferior', note_top=1))
for i in range(3): T2.append(dict(id=f'H{i+1}', label='colgante superior', x=80 + i * 632, y=2260, w=512, h=800, note='cuelga desde arriba', note_top=1))
lay2 = sheet('Run Pudu Run · Kit orgánico 2 · SILUETAS Y CAPAS',
             'Siluetas oscuras como en tu storyboard · F detrás del pudú · G y H delante (nunca tapan pinchos ni plataformas) · sin colisión',
             T2, 'plantilla_2_siluetas', lambda im, d: ref_pudu(im, d, 2100, 2320))
# Hoja 3 · planos delanteros que se montan sobre el terreno (profundidad tipo Hollow Knight)
T3 = []
for i in range(4): T3.append(dict(id=f'I{i+1}', label='borde delantero', x=80 + i * 632, y=260, w=512, h=192, walk=120,
                                  note='empalma con I1-I4'))
for i in range(3): T3.append(dict(id=f'J{i+1}', label='mata delantera', x=80 + i * 632, y=640, w=512, h=448, walk=380,
                                  note='nace en la línea roja', note_top=1))
for i in range(3): T3.append(dict(id=f'K{i+1}', label='borde delantero de isla', x=80 + i * 760, y=1280, w=640, h=200, walk=80,
                                  note='va sobre las islas D', note_top=1))
for i in range(2): T3.append(dict(id=f'M{i+1}', label='cortina de precipicio', x=80 + i * 600, y=1700, w=384, h=800, walk=64,
                                  note='cae delante de B1/B2', note_top=1))
for i in range(2): T3.append(dict(id=f'L{i+1}', label='tronco de primer plano', x=2600 + i * 760, y=260, w=640, h=1600, base=1540,
                                  note='cruza toda la pantalla', note_top=1))
def capas(im, d):
    ref_pudu(im, d, 1360, 1800)
    x, y = 2600, 2120
    d.text((x, y), 'ORDEN DE CAPAS (de atrás hacia adelante)', font=f_l, fill=TXT)
    rows = ['1  fondo y neblina', '2  F · siluetas de capa media', '3  terreno · A, B, C, D, E, P', '4  pudú y maquis',
            '5  I, J, K, M · esta hoja (tapan las patas)', '6  L, G, H · primer plano grande']
    for i, r in enumerate(rows):
        d.text((x, y + 70 + i * 52), r, font=f_s, fill=TXT if i in (4,) else (90, 100, 105))
    d.text((x, y + 420), 'Todo lo de esta hoja pasa DELANTE del pudú.', font=f_s, fill=WALK)
    d.text((x, y + 462), 'Sobre la línea roja: máx. ~120 px de alto (tapa', font=f_s, fill=HINT)
    d.text((x, y + 500), 'patas, nunca la cabeza). J puede ser más alto.', font=f_s, fill=HINT)
lay3 = sheet('Run Pudu Run · Kit orgánico 3 · PRIMER PLANO SOBRE EL TERRENO',
             'Planos que van DELANTE del pudú y se montan sobre el suelo · rojo = línea de pisada · sin colisión · nunca tapan pinchos ni la meta (yo los esquivo al ubicarlos)',
             T3, 'plantilla_3_primer_plano', capas)
json.dump({'scale': 2, 'sheets': {'plantilla_1_terreno': lay1, 'plantilla_2_siluetas': lay2, 'plantilla_3_primer_plano': lay3}}, open('/home/claude/run-pudu-run/kit/kit_layout.json', 'w'), indent=1, ensure_ascii=False)
print('ok')
