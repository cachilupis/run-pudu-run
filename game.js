// Run Pudu Run — prototipo web v3 (Phaser 3)
// Para reemplazar arte: cambia el archivo en assets/ manteniendo el nombre.
{
const FONT = '"Alegreya", Georgia, serif';
const WORLD_H = 720;        // alto del mundo jugable
const ISL_TOP = 20;
const islKey = (x, w) => `isl_${w}_${Math.round(x / 100) % 2}`;   // alto de las briznas de la isla sobre su línea de pisada
const GY = 590;             // superficie del suelo
const DEEP = 1800;          // hasta dónde se dibuja la tierra hacia abajo (pantallas verticales)

// ---------- Tamaño lógico adaptable (horizontal / vertical) ----------
// Tamaño lógico (720 de alto en horizontal / 720 de ancho en vertical) × R, la resolución real de la pantalla.
// Así el lienzo se dibuja con los píxeles reales del dispositivo y textos y arte se ven nítidos.
function computeSize() {
  const w = window.innerWidth || 1280, h = window.innerHeight || 720;
  const L = w >= h ? { W: Math.round(Math.min(1700, Math.max(960, 720 * w / h))), H: 720 }
                   : { W: 720, H: Math.round(Math.min(1560, Math.max(900, 720 * h / w))) };
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const R = Math.max(1, Math.min(window.RPR_RCAP || 2, Math.round(Math.min(w / L.W, h / L.H) * dpr * 4) / 4));
  return { W: Math.round(L.W * R), H: Math.round(L.H * R), R, LW: L.W, LH: L.H };
}
// Algunas texturas de UI vienen al doble de resolución (se dibujan a la mitad de escala)
// Versión de los archivos de assets/ (se guardan 7 días en caché): súbela cada vez que cambies un asset
const ASSET_V = '?v=20261218h';
// Prototipo de profundidad (primer plano desenfocado + neblina entre capas): se activa con ?prof en la URL
const DEPTH_FX = !/[?&]noprof\b/.test(location.search);
const HI = 2;
// La píldora de los botones es 4x: tamaños y cortes del 9-slice × PILL, escala ÷ PILL
const PILL = 4;
const RES = () => (window.RPR_SIZE && window.RPR_SIZE.R) || 1;
// Todas las escenas trabajan en coordenadas lógicas; la cámara amplía × R al dibujar.
function view(scene) { const R = RES(); return { W: scene.scale.width / R, H: scene.scale.height / R }; }
function zoomCam(scene) { scene.cameras.main.setOrigin(0, 0).setZoom(RES()); }
// Los textos se rasterizan a la resolución real (si no, se verían borrosos al ampliar)
(() => {
  const F = Phaser.GameObjects.GameObjectFactory.prototype, base = F.text;
  F.text = function (x, y, t, style) { return base.call(this, x, y, t, { resolution: RES(), ...(style || {}) }); };
})();

// ---------- Física ----------
const PHYS = {
  gravity: 2300, maxRun: 380, accelGround: 2600, accelAir: 1700, decel: 3000,
  jumpVel: 1000, jumpCut: 0.45, coyoteMs: 110, bufferMs: 130, maxFall: 1300,
  airJumps: 1, airJumpVel: 900,
};

// ---------- Animaciones provisorias (frames del sprite de carrera) ----------
const ANIM = { run: [0,1,2,3,4,5,6,7,8,9,10], idle: [6], jump: [7, 8], apex: [9], fall: [10] };

// ---------- Niveles ----------
const LEVELS = [
  {
    name: 'Nivel 1 · Bosque', music: 'm_main', amb: 'birds', mood: 'day', width: 7400, sky: [0x5d93a9, 0x73adc5],
    bg: [['w1_far', 0.02], ['b2_clouds', 0.04, 7], ['w1_mount', 0.12], ['w1_trees', 0.3], ['w1_near', 0.55]],
    rays: { layer: 'w1_mount', peaks: [940, 2900], y: 190, flips: [false, true], boost: 1.7 },
    ground: [[0,1450],[1700,2750],[3020,3560],[4000,5050],[5420,7400]],
    islands: [[1575,450],[2885,440]],
    blocks: [['a',2450,400],['c',6230,330]],
    // plataformas móviles: [x, y, amplitud x, amplitud y, periodo ms] · se desmoronan: [bloque, x, y]
    movers: [[5235,420,95,0,3400]],
    crumbles: [['b',4880,390]],
    pillars: [[3790,470]],
    stumps: [[0.75,980],[0.9,2150],[1.1,4380],[0.9,6050],[0.75,6420]],
    spikes: [['spikes_a',1200],['spike_c',2580],['spikes_b',3300],['spikes_a',4640],['spike_d',5700],['spikes_b',6880]],
    decor: [['bush_s',300],['fern',640],['bush_big',820],['fern',1900],['bush_s',2600],['bush_big',4150],['fern',5550],['bush_s',5900],['fern',6900]],
    front: [[700,'fern'],[2600,'bush_big'],[4600,'fern'],[6400,'bush_big']],
    goal: 7180,
    maquis: (row, arc) => {
      row(420, GY-60, 4); arc(1110, GY-120, 5); arc(1500, 380, 4, 55, 40); row(1900, GY-60, 3);
      arc(2800, 370, 5, 55, 60); row(3560, 330, 3, 50); arc(3730, 380, 3, 50, 30); row(4200, GY-60, 3);
      arc(4560, GY-190, 5, 55, 70); arc(5170, 330, 4, 55, 40); arc(5640, GY-140, 4); row(6600, GY-160, 5, 50);
      arc(2420, 250, 3, 50, 20); arc(4850, 230, 3, 50, 20); row(6180, 170, 3, 50);
    },
  },
  {
    name: 'Nivel 2 · Cordillera', music: 'm_tiempo', amb: 'amb3', mood: 'day', width: 7800, sky: [0x5f9cb6, 0x73adc5], skyFill: true,
    bg: [['b2_clouds', 0.03, 9], ['b2_mount', 0.08], ['b2_cliff', 0.18], ['b2_trunk', 0.3], ['b2_tree', 0.5]],
    rays: { layer: 'b2_mount', peaks: [830, 3010], y: 300, flips: [false, true], boost: 1.25 },
    ground: [[0,1200],[1500,2400],[2800,3300],[3900,4800],[5200,5900],[6400,7800]],
    islands: [],
    blocks: [['c',3720,380]],
    movers: [[1350,440,0,70,3000],[5000,430,120,0,3600]],
    crumbles: [['a',2600,410],['b',6280,380]],
    pillars: [[3480,470],[6080,460]],
    stumps: [[0.8,700],[1.0,2000],[0.9,4300],[1.1,6900]],
    spikes: [['spikes_a',450],['spike_c',1750],['spikes_b',3100],['spikes_a',4550],['spike_d',5500],['spikes_b',7250]],
    decor: [['fern',200],['bush_s',900],['bush_big',1650],['fern',2200],['bush_s',3000],['fern',4100],['bush_big',5400],['fern',6600],['bush_s',7450]],
    front: [[800,'fern'],[2900,'bush_big'],[4900,'fern'],[7000,'bush_big']],
    goal: 7580,
    maquis: (row, arc) => {
      row(160, GY-60, 3); arc(390, GY-180, 3, 55, 60); arc(1290, 370, 4, 55, 40); arc(1690, GY-180, 3, 55, 60);
      arc(2560, 330, 3, 45, 20); arc(3040, GY-180, 3, 55, 60); arc(3440, 400, 2, 50, 10); arc(3680, 300, 3, 45, 20);
      row(4000, GY-60, 3); arc(4490, GY-180, 3, 55, 60); arc(4950, 360, 4, 55, 30); arc(5440, GY-180, 3, 55, 60);
      arc(6040, 390, 2, 50, 10); arc(6240, 300, 3, 45, 20); row(6600, GY-60, 3); arc(7190, GY-180, 3, 55, 60);
      row(3660, 170, 3, 45); row(6220, 180, 3, 45);
    },
  },
  {
    name: 'Nivel 3 · Bosque nocturno', music: 'm_main', amb: 'amb1', mood: 'night', width: 8200, sky: [0x2b2f63, 0x3d4380],
    tint: 0xa3a6e6, playerTint: 0xd6d6ff,
    bg: [['w2_far', 0.03], ['w2_mid', 0.1], ['w2_rays', 0.1], ['w2_near', 0.22], ['w2_front', 0.4]],
    ground: [[0,1300],[1650,2300],[2900,3500],[4300,5000],[5600,6300],[6900,8200]],
    islands: [[5150,450]],
    blocks: [],
    movers: [[1475,430,110,0,3200],[3900,330,0,80,2800],[6720,400,130,0,3000]],
    crumbles: [['a',2480,420],['c',2720,360],['b',5420,380]],
    pillars: [[3700,480],[4100,440],[6480,470]],
    stumps: [[0.8,700],[1.0,2140],[0.85,4700],[1.1,7300]],
    spikes: [['spikes_b',1000],['spikes_a',1840],['spike_c',3200],['spikes_a',4480],['spikes_b',5900],['spikes_a',7600]],
    decor: [['fern',250],['bush_big',480],['bush_s',1150],['fern',1750],['bush_big',3050],['fern',4400],['bush_s',5750],['fern',7050],['bush_big',7450]],
    front: [[900,'bush_big'],[3300,'fern'],[5800,'fern'],[7700,'bush_big']],
    goal: 7980,
    maquis: (row, arc) => {
      row(300, GY-60, 4); arc(1420, 370, 4, 55, 40); arc(1780, GY-180, 3, 55, 60); arc(2440, 340, 3, 45, 20);
      arc(2680, 280, 3, 45, 20); arc(3140, GY-180, 3, 55, 60); arc(3660, 400, 2, 50, 10); arc(3850, 250, 3, 50, 30);
      arc(4060, 360, 2, 50, 10); arc(4600, GY-140, 4); arc(5100, 370, 4, 55, 30); arc(5380, 300, 3, 45, 20);
      arc(5850, GY-180, 3, 55, 60); arc(6440, 390, 2, 50, 10); arc(6680, 320, 4, 55, 30); row(7200, GY-330, 4, 50);
      row(3880, 150, 3, 45); row(5400, 190, 3, 45);
    },
  },
  {
    // Orilla del lago bajo la lluvia, tono frío, neblina densa y música "Orilla"
    name: 'Nivel 4 · Orilla', card: 0, music: 'm_orilla', amb: 'amb_rain', mood: 'rain', width: 7800, sky: [0x5a7180, 0x7d929d], skyFill: true,
    tint: 0xbfcad6, bgTint: 0xaebdca, playerTint: 0xe6edf5,
    bg: [['w1_far', 0.02], ['b2_clouds', 0.05, 14], ['w1_mount', 0.12], ['w1_trees', 0.3], ['w1_near', 0.55]],
    ground: [[0,1300],[1650,2500],[2900,3500],[4100,4900],[5300,6000],[6500,7800]],
    islands: [[2180,440]],
    blocks: [['c',3905,410]],
    movers: [[1475,430,100,0,3200],[5100,420,0,80,3000]],
    crumbles: [['a',2700,410],['b',6360,390]],
    pillars: [[3680,470],[6150,460]],
    stumps: [[0.8,800],[1.0,2330],[0.9,4680],[1.1,7000]],
    spikes: [['spikes_a',480],['spike_c',1980],['spikes_b',3060],['spikes_a',4440],['spike_d',5650],['spikes_b',7300]],
    decor: [['fern',220],['bush_big',1050],['bush_s',1760],['fern',2350],['bush_s',3050],['fern',4250],['bush_big',5450],['fern',6650],['bush_s',7450]],
    front: [[700,'fern'],[2950,'bush_big'],[4700,'fern'],[6900,'bush_big']],
    goal: 7580,
    maquis: (row, arc) => {
      row(150, GY-60, 3); arc(420, GY-180, 3, 55, 60); arc(1400, 370, 4, 55, 40); arc(1925, GY-180, 3, 55, 60);
      row(2110, 380, 3, 50); arc(2640, 330, 3, 45, 20); arc(3005, GY-180, 3, 55, 60); arc(3660, 400, 2, 50, 10);
      arc(3870, 300, 3, 45, 20); row(4150, GY-60, 3); arc(4600, GY-200, 3, 55, 60); arc(5050, 320, 4, 55, 30);
      arc(5590, GY-180, 3, 55, 60); arc(6110, 390, 2, 50, 10); arc(6300, 310, 3, 45, 20); row(6650, GY-60, 3);
      arc(7240, GY-180, 3, 55, 60); row(3860, 170, 3, 45);
    },
  },
  // generado por tools/niveles.py (diseño + comprobador de saltos)
  {"name": "Nivel 5 · Ascenso", "card": 0, "music": "m_main", "amb": "birds", "mood": "day", "width": 11400, "top": -1050, "sky": [6132649, 9224404], "skyFill": true, "bg": [["w1_far", 0.02], ["b2_clouds", 0.04, 7], ["w1_mount", 0.12], ["w1_trees", 0.3], ["w1_near", 0.55]], "rays": {"layer": "w1_mount", "peaks": [940, 2900], "y": 190, "flips": [false, true], "boost": 1.5}, "goal": 11000, "ground": [[0, 1500], [1800, 4350], [7480, 8700], [10300, 11400]], "islands": [[2560, 420, 560], [4250, -190, 620], [5660, -260, 400], [6260, -520, 380], [8400, 70, 300], [8600, -430, 520], [10010, -160, 380]], "blocks": [["a", 3420, 420], ["c", 3750, 270], ["a", 3420, 120], ["c", 3750, -30], ["a", 8020, 330], ["c", 8060, -180]], "movers": [[4960, -170, 130, 0, 3400, 300], [9160, 160, 0, 270, 3600, 280]], "crumbles": [["a", 6680, -380], ["b", 6870, -260], ["c", 7060, -140], ["a", 9070, -310], ["a", 9220, -310], ["a", 9370, -310], ["a", 9520, -310]], "pillars": [[7280, 40]], "stumps": [[0.9, 1100]], "spikes": [["spikes_a", 650], ["spikes_b", 2560], ["spike_c", 3080], ["spike_c", 4330, -180], ["spikes_b", 7720], ["spike_d", 10620]], "decor": [["bush_s", 300], ["fern", 900], ["bush_big", 2050], ["fern", 3250], ["bush_s", 7600], ["fern", 8400], ["bush_s", 10450]], "front": [[700, "fern"], [2900, "bush_big"], [7900, "fern"], [10700, "fern"]], "maquiPts": [[200, 530], [260, 530], [320, 530], [560, 440], [615, 362], [670, 362], [725, 440], [1020, 400], [1070, 348], [1120, 348], [1170, 400], [1440, 430], [1500, 381], [1560, 360], [1620, 381], [1680, 430], [2380, 340], [2440, 340], [2500, 340], [2560, 340], [2620, 340], [2680, 340], [2980, 390], [3030, 390], [3080, 390], [4183, 328], [3857, 298], [3531, 328], [3510, 178], [3585, 148], [3660, 178], [3660, 28], [3585, -2], [3510, 28], [3510, -122], [3585, -152], [3660, -122], [3828, -280], [3881, -310], [3934, -280], [4040, -260], [4100, -260], [4160, -260], [4420, -330], [4475, -330], [4530, -330], [4567, -275], [4620, -300], [4673, -275], [4880, -260], [4940, -260], [5000, -260], [5263, -350], [5350, -380], [5437, -350], [5880, -420], [5935, -505], [5990, -540], [6045, -505], [6100, -420], [6170, -600], [6230, -600], [6290, -600], [6680, -450], [6870, -330], [7060, -210], [7280, -40], [7560, 530], [7620, 530], [7680, 530], [7650, 390], [7710, 350], [7770, 390], [8020, 240], [8400, -20], [8340, -10], [8460, -10], [8060, -270], [8480, -510], [8600, -530], [8720, -510], [9160, 390], [9160, 250], [9160, 110], [9160, -30], [9070, -400], [9220, -400], [9370, -400], [9520, -400], [9580, -360], [9640, -417], [9700, -440], [9760, -417], [9820, -360], [9930, -240], [9990, -240], [10050, -240], [10200, -60], [10260, -95], [10320, -95], [10380, -60], [10400, 530], [10460, 530], [10520, 530], [10560, 380], [10620, 330], [10680, 380]], "wind": []},
  // generado por tools/niveles.py (diseño + comprobador de saltos)
  {"name": "Nivel 6 · La crecida", "card": 0, "music": "m_orilla", "amb": "amb_rain", "mood": "rain", "width": 11200, "top": -1750, "sky": [5597562, 8229533], "skyFill": true, "tint": 12569302, "bgTint": 11451850, "playerTint": 15134197, "bg": [["w1_far", 0.02], ["b2_clouds", 0.05, 14], ["w1_mount", 0.12], ["w1_trees", 0.3], ["w1_near", 0.55]], "goal": 10650, "goalY": -1140, "flood": {"rise": 38, "delay": 2500, "start": 850, "max": -1000}, "ground": [[0, 1600]], "islands": [[1900, 470, 380], [2860, 260, 520], [4050, -40, 380], [5050, -330, 440], [6560, -520, 360], [8250, -850, 600], [8900, -1110, 300], [10450, -1150, 960]], "blocks": [["a", 7050, -720]], "movers": [[4520, -150, 0, 130, 3200, 280], [7600, -760, 140, 0, 3400, 300]], "crumbles": [["a", 3270, 170], ["b", 3420, 120], ["c", 3570, 70], ["b", 9250, -1080], ["a", 9400, -1080], ["b", 9550, -1080], ["a", 9700, -1080]], "pillars": [[2350, 360], [5600, -420], [6010, -480]], "stumps": [[0.9, 1260]], "spikes": [["spikes_a", 820], ["spikes_b", 2860, 270], ["spike_c", 8250, -840]], "decor": [["fern", 250], ["bush_s", 1100]], "front": [[600, "fern"]], "maquiPts": [[200, 530], [260, 530], [320, 530], [750, 380], [800, 328], [850, 328], [900, 380], [1190, 370], [1240, 318], [1290, 318], [1340, 370], [1618, 380], [1663, 350], [1708, 380], [2108, 272], [2183, 242], [2258, 272], [2440, 170], [2512, 140], [2584, 170], [4250, -240], [4310, -270], [4370, -240], [4675, -420], [4745, -450], [4815, -420], [5299, -508], [5398, -538], [5497, -508], [5704, -568], [5805, -598], [5906, -568], [6120, -610], [6232, -640], [6344, -610], [6766, -812], [6859, -842], [6952, -812], [7140, -850], [7216, -880], [7292, -850], [7887, -940], [7920, -970], [7953, -940], [8570, -1200], [8650, -1230], [8730, -1200], [2700, 180], [2770, 180], [2840, 180], [2910, 180], [3270, 90], [3420, 90], [3570, 90], [3950, -110], [4010, -110], [4070, -110], [4520, -330], [4520, -410], [4520, -490], [4950, -400], [5010, -400], [5070, -400], [6500, -590], [6560, -590], [6620, -590], [8100, -920], [8170, -920], [8240, -920], [8310, -920], [9250, -1150], [9400, -1150], [9550, -1150], [9700, -1150], [10100, -1260], [10170, -1302], [10240, -1320], [10310, -1302], [10380, -1260]], "wind": [[5260, 6420, -170, 2000, 1500]]},
];
const PROD = location.hostname === 'run-pudu-run.vercel.app';    // el juego público
// ?nuevos activa los niveles en prueba en este dispositivo (queda guardado); ?nuevos=0 los vuelve a ocultar
const NEW_FLAG = (() => {
  try {
    const q = location.search.match(/[?&]nuevos(=0)?\b/);
    if (q) { if (q[1]) localStorage.removeItem('rpr-nuevos'); else localStorage.setItem('rpr-nuevos', '1'); }
    return localStorage.getItem('rpr-nuevos') === '1';
  } catch (e) { return false; }
})();
const PREVIEW = !PROD || NEW_FLAG || /[?&]lluvia\b/.test(location.search);   // niveles marcados preview: visibles en desarrollo o con ?nuevos
const VEG = true;   // suelo frondoso (antes vista previa ?veg)
const PLAY = LEVELS.filter(l => !l.preview || PREVIEW).length;   // niveles visibles en el menú
const PUB = LEVELS.filter(l => !l.preview).length;               // niveles con ranking/estrellas oficiales

// ---------- Utilidades ----------
function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
function playSfx(scene, key, cfg = {}) { if (scene.registry.get('muted')) return; if (Array.isArray(key)) key = Phaser.Utils.Array.GetRandom(key); try { scene.sound.play(key, cfg); } catch (e) {} }
const SFX = { jump: ['jump1', 'jump2', 'jump3'], step: ['step', 'step2', 'step3'], death: ['death', 'death2'] };
// La música entra de a poco: primero el ambiente (aves / río) y luego la música sube en ~5 s
// Fundidos de volumen con temporizador propio (no dependen de la escena): si la escena cambia a mitad
// del fundido, la música no queda congelada en silencio ni se superponen dos temas.
function fadeVol(snd, to, ms, delay = 0, done) {
  if (!snd) return;
  clearInterval(snd._fade);
  const from = snd.volume, t0 = performance.now() + delay;
  snd._fade = setInterval(() => {
    if (!snd.manager) return clearInterval(snd._fade);
    const k = Math.min(1, Math.max(0, (performance.now() - t0) / Math.max(1, ms)));
    snd.setVolume(from + (to - from) * (0.5 - Math.cos(Math.PI * k) / 2));
    if (k >= 1) { clearInterval(snd._fade); if (done) done(); }
  }, 30);
}
function fadeIn(scene, snd, to, ms, delay = 0) {
  snd.setVolume(0); snd.play(); snd._to = to;
  fadeVol(snd, to, ms, delay);
}
const fadeOutRemove = (scene, key, ms) => { const o = scene.sound.get(key); if (o) fadeVol(o, 0, ms, 0, () => scene.sound.removeByKey(key)); };
// Música de Martín Pizarro. Se carga al necesitarla (no retrasa el inicio) y cada tema tiene su volumen.
const MUSIC_VOL = { m_main: 0.36, m_tiempo: 0.42, m_orilla: 0.46 };
function loadAudio(scene, keys, done) {
  const miss = keys.filter(k => k && !scene.cache.audio.exists(k));
  if (!miss.length) return done();
  miss.forEach(k => scene.load.audio(k, 'assets/' + k + '.mp3' + ASSET_V));
  scene.load.once('complete', () => { if (scene.sys && scene.sys.isActive()) done(); });
  if (!scene.load.isLoading()) scene.load.start();
}
function startMusic(scene, key, amb = 'birds', fade = 5000) {
  if ((key && !scene.cache.audio.exists(key)) || !scene.cache.audio.exists(amb)) {
    scene.registry.set('pendingMusic', key);
    return loadAudio(scene, [key, amb], () => { if (scene.registry.get('pendingMusic') === key) startMusic(scene, key, amb, fade); });
  }
  scene.registry.set('pendingMusic', key);
  const play = () => {
    if (scene.registry.get('muted') || scene.registry.get('pendingMusic') !== key) return;   // solo el último tema pedido
    const curA = scene.registry.get('ambKey');
    if (curA !== amb || !scene.sound.get(amb)) {
      if (curA) fadeOutRemove(scene, curA, 600);
      fadeIn(scene, scene.sound.add(amb, { loop: true }), ({ birds: 0.3, amb3: 0.28, amb1: 0.35, river: 0.16, amb_rain: 0.42 })[amb] || 0.25, 1500);
      scene.registry.set('ambKey', amb);
    }
    const cur = scene.registry.get('musicKey');
    if (!key) {   // sin música (menú): solo ambiente
      if (cur) { fadeOutRemove(scene, cur, 800); scene.registry.set('musicKey', null); }
      return;
    }
    const same = cur === key && scene.sound.get(key);
    if (!same) {
      if (cur) fadeOutRemove(scene, cur, 600);
      fadeIn(scene, scene.sound.add(key, { loop: true }), MUSIC_VOL[key] || 0.4, fade, fade > 1000 ? 1200 : 0);
      scene.registry.set('musicKey', key);
    } else {
      // mismo tema ya creado: si quedó detenido o en silencio (p. ej. desbloqueo del audio a mitad de un cambio de escena), se recupera
      const m = scene.sound.get(key), to = MUSIC_VOL[key] || 0.4;
      if (!m.isPlaying) { m.setVolume(0); m.play(); }
      if (m.volume < to * 0.9) fadeVol(m, to, 1500);
    }
  };
  if (scene.sound.locked) scene.sound.once('unlocked', play); else play();
}
function toggleMute(scene) {
  const m = !scene.registry.get('muted');
  scene.registry.set('muted', m); store('rpr-muted', m ? '1' : '0');
  if (m) { scene.sound.stopAll(); scene.sound.removeAll(); scene.registry.set('musicKey', null); scene.registry.set('ambKey', null); }
  else startMusic(scene, scene.registry.has('wantMusic') ? scene.registry.get('wantMusic') : 'm_main', scene.registry.get('wantAmb') || 'birds');
  return m;
}
// Escala de UI: 1 unidad ≈ 1 px CSS real. En celular vertical el lienzo lógico (720 px de ancho)
// se muestra a ~390 px, así que sin esto los textos se verían a la mitad de tamaño.
// Escala de la UI. Las escenas de menú dibujan en píxeles reales (× R); el juego usa una cámara con zoom R
// y coordenadas lógicas, por eso su HUD no lleva el factor R.
function uiK(scene) {
  const d = scene.scale.displaySize.width || window.innerWidth;
  return Phaser.Math.Clamp(scene.scale.gameSize.width / RES() / d, 0.8, 2.2);
}
// Tokens de UI (en px CSS): tamaños consistentes en todas las pantallas
const UIT = { btn: 18, btnGap: 46, small: 13, hud: 16, title: 0.62, touch: 34, touchJump: 40 };
const GOLD = '#c9a46c', CREAM = '#e6d3b1';
const IS_TOUCH = () => ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || (window.matchMedia && matchMedia('(pointer: coarse)').matches);
const STANDALONE = () => window.RPR_FS.standalone();
const FS_ON = () => window.RPR_FS.isOn();
const FS_OK = () => window.RPR_FS.available();
// En celular, al empezar a jugar se pide pantalla completa (si el navegador lo permite y no es la app instalada)
function autoFullscreen(scene) {
  if (!IS_TOUCH() || STANDALONE() || FS_ON() || !FS_OK()) return;
  if (store('rpr-fs') === '0') return;
  // una sola vez por visita: si el jugador sale de pantalla completa no se la volvemos a imponer
  // (cada entrada muestra el aviso del sistema "desliza para salir", que no se puede ocultar)
  if (window._rprFsAsked) return;
  window._rprFsAsked = true;
  window.RPR_FS.ask('on');
}
const IOS_TIP = 'En iPhone: toca Compartir  →  "Agregar a inicio" y abre el juego desde ese ícono para verlo en pantalla completa.';
function showToast(scene, msg) {
  const { width: W, height: H } = scene.scale, U = uiK(scene);
  if (scene._toast) scene._toast.destroy();
  const t = scene.add.text(W / 2, H - 70 * U, msg, { fontFamily: FONT, fontSize: Math.round(14 * U), color: CREAM, align: 'center',
    wordWrap: { width: Math.min(W * 0.86, 420 * U) }, backgroundColor: 'rgba(8,22,26,0.92)', padding: { x: 16 * U, y: 12 * U } })
    .setOrigin(0.5, 1).setDepth(100).setScrollFactor(0).setAlpha(0);
  scene._toast = t;
  scene.tweens.add({ targets: t, alpha: 1, duration: 200, hold: 4500, yoyo: true, onComplete: () => t.destroy() });
}
// Botón de pantalla completa con el estilo de la UI (disco oscuro + aro dorado)
function makeFsButton(scene, U) {
  const c = scene.add.container(0, 0).setScrollFactor(0).setDepth(50);
  const fb = scene.add.circle(0, 0, 19, 0x0b1d1f, 0.7).setStrokeStyle(1.5, 0xc9a46c, 0.85);
  const fi = scene.add.graphics(); fi.lineStyle(2.2, 0xe6d3b1, 1);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => { fi.beginPath(); fi.moveTo(sx * 7, sy * 2); fi.lineTo(sx * 7, sy * 7); fi.lineTo(sx * 2, sy * 7); fi.strokePath(); });
  c.add([fb, fi]).setScale(U).setSize(48, 48).setInteractive();
  c.on('pointerdown', () => {
    if (!FS_OK()) { showToast(scene, IOS_TIP); return; }
    store('rpr-fs', FS_ON() ? '0' : '1'); window.RPR_FS.ask('toggle');
  });
  return c;
}
// Botón "girar a horizontal" (solo pantallas táctiles en vertical), al lado del de pantalla completa.
// Android: entra a pantalla completa y bloquea la orientación horizontal. iPhone (sin esa función):
// muestra un aviso animado para girar el teléfono, que se cierra solo al girarlo.
const PORTRAIT = () => window.innerHeight > window.innerWidth * 1.05;
function makeRotateButton(scene, U) {
  const c = scene.add.container(0, 0).setScrollFactor(0).setDepth(50);
  const fb = scene.add.circle(0, 0, 19, 0x0b1d1f, 0.7).setStrokeStyle(1.5, 0xc9a46c, 0.85);
  const g = scene.add.graphics(); g.lineStyle(2, 0xe6d3b1, 1);
  g.strokeRoundedRect(-10, -8, 9, 16, 2);                           // teléfono vertical
  g.beginPath(); g.arc(-1, 1, 10, Phaser.Math.DegToRad(-80), Phaser.Math.DegToRad(10)); g.strokePath();   // flecha que gira hacia horizontal
  const ax = -1 + Math.cos(0.17) * 10, ay = 1 + Math.sin(0.17) * 10;
  g.fillStyle(0xe6d3b1, 1).fillTriangle(ax - 4.5, ay - 1.5, ax + 4.5, ay - 1.5, ax - 0.5, ay + 4.5);
  c.add([fb, g]).setScale(U).setSize(48, 48).setInteractive();
  c.on('pointerdown', () => {
    track('rotate');
    if (PORTRAIT()) window.RPR_FS.ask('land'); else window.RPR_FS.ask('port');
  });
  c.refresh = () => c.setVisible(PORTRAIT() || !!window.RPR_FS.locked);
  c.refresh();
  return c;
}
function rotateHint() {
  if (document.querySelector('.rpr-rot')) return;
  const d = document.createElement('div'); d.className = 'rpr-rot';
  d.innerHTML = '<svg viewBox="0 0 64 64" fill="none" stroke="#e6d3b1" stroke-width="3"><rect x="20" y="8" width="24" height="48" rx="5"/><circle cx="32" cy="49" r="2" fill="#e6d3b1"/></svg>'
    + '<div>Gira tu teléfono</div><small>En horizontal ves más del bosque y los saltos se ven venir antes. Toca para cerrar.</small>';
  const close = () => { d.remove(); window.removeEventListener('resize', chk); };
  const chk = () => { if (!PORTRAIT()) close(); };
  d.addEventListener('click', close); window.addEventListener('resize', chk);
  document.body.appendChild(d); setTimeout(close, 6000);
}
window.addEventListener('rpr-rotate-fail', () => { if (PORTRAIT()) rotateHint(); });
// ---------- Puntaje ----------
// Terminar el nivel: 1000 · cada maqui: 50 · tiempo: 20 puntos por cada segundo bajo el "tiempo par" del nivel.
// La misma fórmula se recalcula en el servidor (api/scores.js), así el ranking no depende del número que envía el navegador.
const PAR = [90, 95, 100, 100, 150, 130];   // por nivel (índice de LEVELS)
function calcScore(level, maquis, seconds) { return 1000 + maquis * 50 + Math.max(0, Math.round((PAR[level] - seconds) * 20)); }
function fmtTime(sec) { const m = Math.floor(sec / 60), s = sec - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); }
// Id anónimo por navegador: sirve para el ranking (una marca por jugador) y para métricas agregadas
const UID = (() => { let u = store('rpr-uid'); if (!u || !/^[a-z0-9]{8,24}$/.test(u)) { u = (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)).slice(0, 18); store('rpr-uid', u); } return u; })();
// Métricas anónimas (sin datos personales): inicio de nivel, muertes, victorias, abandonos, compartidos, descargas
function track(e, data = {}) {
  if (!PROD) return;                                                  // la versión de prueba no ensucia las métricas
  if (data.level !== undefined && data.level >= PUB * 2) return;   // niveles en vista previa: sin métricas
  try {
    const payload = JSON.stringify({ uid: UID, e, ...data });
    if (navigator.sendBeacon && navigator.sendBeacon('/api/event', payload)) return;
    fetch('/api/event', { method: 'POST', body: payload, keepalive: true }).catch(() => {});
  } catch (err) {}
}
const Ranking = {
  async top(level) {
    const r = await fetch('/api/scores?level=' + level + '&uid=' + UID, { cache: 'no-store' });
    if (!r.ok) throw new Error('ranking ' + r.status);
    const j = await r.json();
    return { scores: j.scores || [], players: j.players || (j.scores || []).length, me: j.me || null };
  },
  // vale de partida: se pide al empezar cada nivel con ranking (sin él, el servidor no acepta la marca)
  async start(level) {
    const r = await fetch('/api/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'start', level, uid: UID }) });
    if (!r.ok) throw new Error('vale ' + r.status);
    return (await r.json()).token;
  },
  async submit(entry) {
    const r = await fetch('/api/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...entry, uid: UID }) });
    if (!r.ok) throw new Error('ranking ' + r.status);
    return r.json();
  },
  name() { return store('rpr-name') || ''; },
  bestLocal(level) { try { return JSON.parse(store('rpr-best-' + level) || 'null'); } catch (e) { return null; } },
  saveLocal(level, e) { const b = this.bestLocal(level); if (!b || e.score > b.score) { store('rpr-best-' + level, JSON.stringify({ ...e, run: undefined })); return true; } return false; },
};
// Coordenadas del juego → pantalla (para ubicar campos HTML sobre el lienzo)
function toScreen(scene, x, y) {
  const r = scene.game.canvas.getBoundingClientRect();
  const v = view(scene);
  return [r.left + x * r.width / v.W, r.top + y * r.height / v.H, r.width / v.W];
}
// Campo de nombre (HTML para que funcione el teclado del celular), ubicado sobre el panel
function nameForm(scene, x, y, { label = 'Tu nombre para el ranking', onSave, onCancel } = {}) {
  const kb = scene.input.keyboard;
  const form = document.createElement('form');
  form.className = 'rpr-rank';
  form.innerHTML = (label ? `<label for="rpr-name">${label}</label>` : '') + `<div><input id="rpr-name" maxlength="14" autocomplete="nickname" enterkeyhint="send" placeholder="Tu nombre para el ranking" aria-label="Tu nombre para el ranking"><button type="submit">Guardar</button></div><p></p>`;
  document.body.appendChild(form);
  const vv = window.visualViewport;
  const place = () => {
    const [sx, sy] = toScreen(scene, x, y); form.style.left = sx + 'px';
    // con el teclado abierto, el formulario se apoya justo sobre él (área visible real de la pantalla)
    if (document.activeElement === input && vv && vv.height < window.innerHeight * 0.85) {
      form.classList.add('kb'); form.style.left = '50%'; form.style.top = Math.max(8, vv.offsetTop + vv.height - form.offsetHeight - 12) + 'px';
    } else { form.classList.remove('kb'); form.style.top = sy + 'px'; }
  };
  window.addEventListener('resize', place); if (vv) { vv.addEventListener('resize', place); vv.addEventListener('scroll', place); }
  const input = form.querySelector('input'), msg = form.querySelector('p'), btn = form.querySelector('button');
  place();
  input.value = Ranking.name();
  const release = () => { kb.enabled = true; try { kb.enableGlobalCapture(); } catch (e) {} };
  input.addEventListener('focus', () => { kb.enabled = false; try { kb.disableGlobalCapture(); } catch (e) {} });
  input.addEventListener('blur', () => { release(); setTimeout(place, 300); });
  input.addEventListener('focus', () => setTimeout(place, 350));
  input.addEventListener('keydown', ev => { if (ev.key === 'Escape' && onCancel) { ev.preventDefault(); onCancel(); } });
  const api = {
    el: form, msg: t => { msg.textContent = t; }, busy: b => { btn.disabled = b; input.disabled = b; },
    remove: () => { window.removeEventListener('resize', place); if (vv) { vv.removeEventListener('resize', place); vv.removeEventListener('scroll', place); } release(); form.remove(); },
  };
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    const name = input.value.trim();
    if (!/^[\p{L}\p{N} _.-]{1,14}$/u.test(name)) { api.msg('Usa entre 1 y 14 letras o números.'); return; }
    input.blur(); onSave(name, api);
  });
  scene.events.once('shutdown', api.remove);
  return api;
}
// ---------- Modo difícil ----------
// Cada nivel tiene dos "pistas" de ranking y estrellas: normal (0-2) y difícil (3-5).
// Difícil: sin doble salto, plataformas más rápidas y bloques que caen antes.
const HARD = () => store('rpr-hard') === '1';
// Ranuras: niveles 1-3 → 0-2 normal y 3-5 difícil (como siempre); del nivel 4 en adelante → 6+2·(n-3) (+1 difícil)
const slotOf = (level, hard) => level < 3 ? level + (hard ? 3 : 0) : 6 + (level - 3) * 2 + (hard ? 1 : 0);
const slotLevel = slot => slot < 6 ? [slot % 3, slot >= 3] : [3 + ((slot - 6) >> 1), (slot - 6) % 2 === 1];
const slotName = slot => { const [l, h] = slotLevel(slot); return LEVELS[l].name + (h ? ' · Difícil' : ''); };
const MAX_STARS = () => PUB * 3 * 2;
// ---------- Estrellas (maquis dorados) por nivel ----------
// ★ terminar · ★ al menos 85% de los maquis · ★ bajo el tiempo objetivo
const STAR_T = [33, 36, 39, 38, 80, 62];
const STAR_PCT = 0.85;
function starsFor(r) { return 1 + (r.maquis >= Math.ceil(r.total * STAR_PCT) ? 1 : 0) + (r.time <= STAR_T[r.level] + (r.hard ? 4 : 0) ? 1 : 0); }
const Stars = {
  all() { try { return JSON.parse(store('rpr-stars') || '{}') || {}; } catch (e) { return {}; } },
  get(level) { return this.all()[level] || 0; },
  total() { const a = this.all(); return Object.values(a).reduce((s, v) => s + (+v || 0), 0); },
  save(level, n) { const a = this.all(); if (n > (a[level] || 0)) { a[level] = n; store('rpr-stars', JSON.stringify(a)); return true; } return false; },
};
// ---------- Galería: contenido descargable que se desbloquea con estrellas ----------
const GALLERY = [
  { id: 'fondo_bosque', name: 'Fondo · Bosque', need: 1 },
  { id: 'personaje', name: 'Diseño de personaje', need: 2 },
  { id: 'fondo_cordillera', name: 'Fondo · Cordillera', need: 3 },
  { id: 'conceptual', name: 'Arte conceptual', need: 5 },
  { id: 'fondo_nocturno', name: 'Fondo · Bosque nocturno', need: 7 },
  { id: 'splash', name: 'Splash art del pudú', need: 9 },
];
// fmt: 'movil' (1080×1920, vertical) o 'escritorio' (1920×1080, horizontal)
function downloadArt(item, fmt) {
  const file = `assets/descargas/${item.id}_${fmt === 'movil' ? '1080x1920' : '1920x1080'}.jpg${ASSET_V}`;
  const a = document.createElement('a');
  a.href = file; a.download = `run-pudu-run_${item.id}_${fmt === 'movil' ? 'celular' : 'escritorio'}.jpg`;
  document.body.appendChild(a); a.click(); a.remove();
}
// ---------- Tarjeta para compartir (1080×1350, vertical tipo Instagram) ----------
const SITE = 'run-pudu-run.vercel.app';
function makeCard(scene, r) {
  const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350;
  const c = cv.getContext('2d'), img = k => scene.textures.get(k).getSourceImage();
  c.drawImage(img('card_L' + (LEVELS[r.level].card ?? r.level)), 0, 0);
  const x = 72, sh = (b = 10) => { c.shadowColor = 'rgba(0,0,0,0.75)'; c.shadowBlur = b; c.shadowOffsetY = 3; };
  c.textBaseline = 'alphabetic'; sh();
  c.fillStyle = CREAM; c.font = `700 46px ${FONT}`; c.fillText(slotName(r.slot ?? r.level), x, 520);
  const gold = img('maqui_gold'), st = r.stars || 1;
  for (let i = 0; i < 3; i++) {
    c.save(); if (i >= st) { c.globalAlpha = 0.28; c.filter = 'grayscale(1) brightness(0.7)'; }
    c.drawImage(gold, x - 14 + i * 112, 548, 120, 120); c.restore();
  }
  sh(14); c.fillStyle = GOLD; c.font = `800 150px ${FONT}`;
  c.fillText(r.score.toLocaleString('es-CL'), x, 830);
  c.font = `700 44px ${FONT}`; c.fillText('puntos', x + 6, 886);
  c.fillStyle = CREAM; c.font = `700 40px ${FONT}`;
  c.fillText(`Tiempo  ${fmtTime(r.time)}`, x, 976);
  c.drawImage(img('maqui'), x - 4, 1004, 52, 52); c.fillText(`${r.maquis} / ${r.total} maquis`, x + 58, 1044);
  c.fillStyle = '#ffffff'; c.font = `700 44px ${FONT}`; c.fillText('¿Me superas?', x, 1196);
  c.fillStyle = '#9fc7b8'; c.font = `500 32px ${FONT}`; c.fillText(SITE, x, 1246);
  return cv;
}
window.RPR_CARD = r => Promise.resolve(makeCard(game.scene.getScene('Overlay'), r));
function cardFile(scene, r) {
  return new Promise(res => {
    try { makeCard(scene, r).toBlob(b => res(b ? new File([b], `run-pudu-run_${r.score}.jpg`, { type: 'image/jpeg' }) : null), 'image/jpeg', 0.9); }
    catch (e) { res(null); }
  });
}
// Se llama dentro del gesto del usuario: compartir nativo (celular) o descarga de la imagen
function shareCard(file, r) {
  if (!file) return false;
  const text = `Hice ${r.score.toLocaleString('es-CL')} pts en Run Pudu Run · ${slotName(r.slot ?? r.level)}. ¿Me superas? https://${SITE}`;
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: 'Run Pudu Run', text }).catch(() => {});
    return true;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return true;
}
function onResize(scene, fn0) {
  // solo cuando el tamaño del juego cambió de verdad (abrir/cerrar el teclado no debe rearmar la pantalla)
  let gw = scene.scale.gameSize.width, gh = scene.scale.gameSize.height;
  const fn = (...a) => {
    const el = document.activeElement; if (el && el.tagName === 'INPUT') return;
    const w = scene.scale.gameSize.width, h = scene.scale.gameSize.height;
    if (w === gw && h === gh) return;
    gw = w; gh = h; fn0(...a);
  };
  scene.scale.on('resize', fn, scene);
  scene.events.once('shutdown', () => scene.scale.off('resize', fn, scene));
}

// ---------- Botón de texto con píldora (estilo de tu UI) ----------
class TextButton {
  constructor(scene, label, onPick, size = 21) {
    this.scene = scene; this.onPick = onPick;
    this.k = 0.82 * size / 21;                       // la píldora crece con la tipografía
    this.pill = scene.add.nineslice(0, 0, 'pill', null, 200 * PILL, 63 * PILL, 48 * PILL, 48 * PILL, 0, 0).setAlpha(0).setScale(this.k / PILL);
    this.txt = scene.add.text(0, 0, label, { fontFamily: FONT, fontSize: Math.round(size), fontStyle: '700', color: CREAM })
      .setOrigin(0.5).setShadow(0, 2, '#000', 4);
    this.zone = scene.add.zone(0, 0, 10, 10).setInteractive({ useHandCursor: true });
    this.minH = 44 * uiK(scene);                     // área táctil mínima de 44 px reales
    this.setLabel(label);
    this.parts = [this.pill, this.txt];
  }
  setLabel(l) {
    this.txt.setText(l);
    this.pill.setSize(Math.max(170, this.txt.width / this.k + 84) * PILL, 63 * PILL);
    this.zone.setSize(this.pill.width / PILL * this.k, Math.max(this.minH, 63 * this.k));
  }
  setPos(x, y) { this.x = x; this.y = y; [this.pill, this.txt, this.zone].forEach(o => o.setPosition(x, y)); return this; }
  setDepth(d) { [this.pill, this.txt].forEach(o => o.setDepth(d)); this.zone.setDepth(d + 1); return this; }
  hover(on, instant) {
    const s = this.scene;
    s.tweens.killTweensOf(this.pill);
    this.txt.setColor(on ? '#ffffff' : CREAM);
    if (instant) this.pill.setAlpha(on ? 1 : 0);
    else s.tweens.add({ targets: this.pill, alpha: on ? 1 : 0, duration: 180, ease: 'Sine.out' });
  }
  destroy() { [this.pill, this.txt, this.zone].forEach(o => o.destroy()); }
}

class ButtonGroup {
  constructor(scene, defs, onPick, opts = {}) {
    this.scene = scene; this.onPick = onPick; this.sel = -1; this.done = false; this.opts = opts;
    this.items = defs.map((d, i) => {
      const b = new TextButton(scene, d.label, null, opts.size || 21);
      b.id = d.id;
      b.zone.on('pointerover', () => this.select(i));
      b.zone.on('pointerdown', () => this.pick(i));
      if (opts.depth) b.setDepth(opts.depth);
      return b;
    });
    const k = scene.input.keyboard, n = this.items.length;
    this.handlers = {
      up: () => this.select((this.sel + n - 1) % n), down: () => this.select((this.sel + 1) % n),
      go: () => this.sel >= 0 && this.pick(this.sel),
    };
    ['UP', 'W'].forEach(c => k.on('keydown-' + c, this.handlers.up));
    ['DOWN', 'S'].forEach(c => k.on('keydown-' + c, this.handlers.down));
    ['ENTER', 'SPACE'].forEach(c => k.on('keydown-' + c, this.handlers.go));
    this.select(0, true);
  }
  layout(x, y, gap) { this.items.forEach((b, i) => b.setPos(x, y + i * gap)); }
  intro(delay = 0) {
    this.items.forEach((b, i) => {
      const parts = b.parts, a = parts.map(p => p.alpha);
      parts.forEach(p => { p.setAlpha(0); p.y = b.y + 12; });
      this.scene.tweens.add({ targets: parts, y: b.y, duration: 380, delay: delay + i * 70, ease: 'Cubic.out' });
      parts.forEach((p, j) => this.scene.tweens.add({ targets: p, alpha: a[j], duration: 380, delay: delay + i * 70 }));
    });
  }
  outro() { this.items.forEach(b => this.scene.tweens.add({ targets: b.parts, alpha: 0, duration: 150 })); }
  select(i, silent) {
    if (i === this.sel || this.done) return;
    if (!silent) playSfx(this.scene, 'click', { volume: 0.22 });
    this.sel = i; this.items.forEach((b, j) => b.hover(j === i, silent));
  }
  pick(i) {
    if (this.done) return;
    const b = this.items[i];
    if (this.opts.immediate) this.opts.immediate(b.id);   // dentro del gesto del usuario (p. ej. pantalla completa)
    playSfx(this.scene, 'click', { volume: 0.5 });
    if (b.id === 'toggle' || b.keepOpen) { this.onPick(b.id, b); return; }
    this.done = true;
    this.scene.tweens.add({ targets: b.pill, scaleX: b.k / PILL * 0.93, scaleY: b.k / PILL * 0.93, duration: 70, yoyo: true, onComplete: () => this.onPick(b.id, b) });
  }
  destroy() {
    const k = this.scene.input.keyboard;
    ['UP', 'W'].forEach(c => k.off('keydown-' + c, this.handlers.up));
    ['DOWN', 'S'].forEach(c => k.off('keydown-' + c, this.handlers.down));
    ['ENTER', 'SPACE'].forEach(c => k.off('keydown-' + c, this.handlers.go));
    this.items.forEach(b => b.destroy());
  }
}

// ---------- Texturas generadas (brillo, aves, partículas) ----------
// Panel de la interfaz: verde muy oscuro, borde dorado irregular y una línea interior tenue
function drawOrganicPanel(g, x0, y0, x1, y1, U, fillA = 0.9) {
  const rough = (inset, seed) => {
    const pts = [], steps = 64, rr = 22 * U;
    const jitter = i => Math.sin(i * 12.9898 + seed) * 43758.5453 % 1 * 2.4 * U;
    const path = [[x0 + inset + rr, y0 + inset], [x1 - inset - rr, y0 + inset], [x1 - inset, y0 + inset + rr], [x1 - inset, y1 - inset - rr],
      [x1 - inset - rr, y1 - inset], [x0 + inset + rr, y1 - inset], [x0 + inset, y1 - inset - rr], [x0 + inset, y0 + inset + rr]];
    path.forEach(([ax, ay], k) => {
      const [bx, by] = path[(k + 1) % path.length];
      for (let i = 0; i < steps / 8; i++) { const t = i / (steps / 8); const j = jitter(k * 10 + i); pts.push(new Phaser.Math.Vector2(ax + (bx - ax) * t + j, ay + (by - ay) * t - j)); }
    });
    return pts;
  };
  const outer = rough(0, 1.7); g.outerPts = outer;
  g.fillStyle(0x041012, fillA).fillPoints(outer, true);
  g.lineStyle(2.2 * U, 0xc9a46c, 0.95).strokePoints(outer, true, true);
  g.lineStyle(1 * U, 0xc9a46c, 0.28).strokePoints(rough(7 * U, 4.2), true, true);
  return g;
}

// Textura orgánica sutil para el relleno de los paneles: fibras cortas y curvas y grano, como papel hecho a mano
function makePanelGrain(scene) {
  if (scene.textures.exists('panel_grain')) return;
  const S = 256, ct = scene.textures.createCanvas('panel_grain', S, S), c = ct.getContext();
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // grano fino
  const img = c.createImageData(S, S);
  for (let i = 0; i < S * S; i++) { const v = rnd() < 0.5 ? 255 : 0, a = rnd() * 26; img.data.set([v, v, v, a], i * 4); }
  c.putImageData(img, 0, 0);
  // fibras: trazos curvos cortos claros y oscuros (se repiten sin costuras al dibujar también desplazadas)
  c.lineCap = 'round';
  for (let i = 0; i < 170; i++) {
    const x = rnd() * S, y = rnd() * S, a = rnd() * Math.PI * 2, L = 8 + rnd() * 26, bend = (rnd() - 0.5) * 14;
    const light = rnd() < 0.55;
    c.strokeStyle = light ? `rgba(230,211,177,${0.05 + rnd() * 0.08})` : `rgba(0,0,0,${0.08 + rnd() * 0.1})`;
    c.lineWidth = 0.6 + rnd() * 1.1;
    for (const [ox, oy] of [[0, 0], [-S, 0], [S, 0], [0, -S], [0, S]]) {
      const ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
      c.beginPath(); c.moveTo(x + ox, y + oy);
      c.quadraticCurveTo((x + ex) / 2 - Math.sin(a) * bend + ox, (y + ey) / 2 + Math.cos(a) * bend + oy, ex + ox, ey + oy); c.stroke();
    }
  }
  ct.refresh();
}
// Panel orgánico "esmerilado": lo que queda detrás se ve desenfocado a través de un relleno semitransparente con textura.
// Desenfoque y textura van debajo de todo lo que se cree después (botones y textos quedan nítidos).
function frostedPanel(scene, x0, y0, x1, y1, U) {
  const behind = scene.children.list.filter(o => o.visible && o.alpha > 0 && o.scrollFactorX !== 0);   // lo que ya está en pantalla (sin los botones fijos de las esquinas)
  const webgl = scene.renderer.type === Phaser.WEBGL, objs = [];
  const g = drawOrganicPanel(scene.add.graphics(), x0, y0, x1, y1, U, webgl ? 0.58 : 0.9), pts = g.outerPts;
  const w = Math.ceil(x1 - x0), h = Math.ceil(y1 - y0);
  if (webgl) {
    // copia del fondo a baja resolución bajo el panel, redibujada ~20 veces por segundo y desenfocada.
    // Las esquinas fuera del borde irregular se borran en la propia copia (sin máscaras, que cuestan en celulares).
    const q = 0.35;
    const rt = scene.add.renderTexture(x0, y0, Math.max(2, Math.ceil(w * q)), Math.max(2, Math.ceil(h * q))).setOrigin(0).setScale(1 / q);
    rt.camera.setZoom(q).setOrigin(0).setScroll(x0, y0);
    rt.preFX.addBlur(0, 2, 2, 1, 0xffffff, 3);
    const outside = scene.make.graphics({}, false), m = 8 * U;
    let k0 = 0; pts.forEach((p, i) => { if (p.x + p.y < pts[k0].x + pts[k0].y) k0 = i; });
    const hole = []; for (let i = 0; i <= pts.length; i++) hole.push(pts[(k0 - i + pts.length * 2) % pts.length]);
    outside.fillStyle(0xffffff).fillPoints([{ x: x0 - m, y: y0 - m }, { x: x1 + m, y: y0 - m }, { x: x1 + m, y: y1 + m }, { x: x0 - m, y: y1 + m }, { x: x0 - m, y: y0 - m }, ...hole], true);
    let last = 0;
    const redraw = () => {
      const t = performance.now(); if (!rt.active || t - last < 48) return; last = t;
      rt.clear(); rt.draw(behind.filter(o => o.active && o.visible)); rt.erase(outside);
    };
    redraw(); scene.events.on('postupdate', redraw);
    rt.once('destroy', () => { scene.events.off('postupdate', redraw); outside.destroy(); });
    scene.children.moveBelow(rt, g); objs.push(rt);
  }
  objs.push(g);
  // textura orgánica recortada a la forma del panel (una imagen fija, sin máscara)
  makePanelGrain(scene);
  const key = `pgrain_${w}x${h}_${Math.round(U * 100)}`;
  if (!scene.textures.exists(key)) {
    const ct = scene.textures.createCanvas(key, w, h), c = ct.getContext();
    c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p.x - x0, p.y - y0)); c.closePath(); c.clip();
    c.fillStyle = c.createPattern(scene.textures.get('panel_grain').getSourceImage(), 'repeat'); c.fillRect(0, 0, w, h);
    ct.refresh();
  }
  objs.push(scene.add.image(x0, y0, key).setOrigin(0).setAlpha(0.9));
  return { g, objs };
}

// Pantalla de carga: consejos de juego y datos del pudú (se alternan)
const LOAD_TIPS = [
  'En el aire puedes saltar otra vez: el doble salto te lleva a las islas altas.',
  'Las ramas secas tienen espinas: sáltalas, no las toques.',
  'Los bloques agrietados se desmoronan al pisarlos: no te detengas sobre ellos.',
  'Las islas que se mueven te llevan con ellas: espera el momento justo para subir.',
  'Con viento en contra avanzas menos en el aire: salta en la calma entre ráfagas.',
  'En La crecida el agua no deja de subir: busca siempre terreno alto.',
  'El reloj parte cuando te mueves por primera vez: mira el camino antes de correr.',
  'Junta casi todos los maquis y termina rápido para ganar las 3 estrellas.',
  'En Difícil hay más espinas, el doble salto es más débil y las plataformas van más rápido.',
];
const LOAD_TIPS_TOUCH = ['Pon el teléfono en horizontal para ver más del bosque.'];
const LOAD_FACTS = [   // cortos y ligados al juego: que se entiendan sin conocer el pudú ni el sur de Chile
  'El pudú es uno de los ciervos más pequeños del mundo: por eso salta tan ágil.',
  'El pudú vive escondido en los bosques lluviosos del sur de Chile, como los de este juego.',
  'El maqui es un fruto morado del sur de Chile, y al pudú le encantan los frutos del bosque.',
]

// Distorsión bajo el agua (WebGL): ondula lo que queda bajo la línea del agua; los botones táctiles quedan fuera
const WATER_FRAG = `
precision mediump float;
uniform sampler2D uMainSampler;
uniform vec2 uRes;
uniform float uTime;
uniform float uWater;      // línea del agua, fracción desde arriba (>1: no hay agua en pantalla)
uniform float uAmp;        // amplitud en píxeles del lienzo
uniform vec3 uEx0; uniform vec3 uEx1; uniform vec3 uEx2;   // círculos excluidos (x, y desde arriba, r) en píxeles
varying vec2 outTexCoord;
float inC(vec2 q, vec3 c) { return step(length(q - c.xy), c.z); }
void main() {
  vec2 uv = outTexCoord;
  float top = 1.0 - uv.y;
  float d = top - uWater;
  vec2 q = vec2(uv.x * uRes.x, top * uRes.y);
  float ex = max(inC(q, uEx0), max(inC(q, uEx1), inC(q, uEx2)));
  if (d <= 0.0 || ex > 0.5) { gl_FragColor = texture2D(uMainSampler, uv); return; }
  float k = smoothstep(0.0, 0.035, d) * (0.65 + 0.35 * smoothstep(0.0, 0.4, d));
  float py = top * uRes.y, px = uv.x * uRes.x;
  float ox = sin(py * 0.045 + uTime * 2.1) * 1.0 + sin(py * 0.13 - uTime * 3.3) * 0.45 + sin(px * 0.012 + uTime * 0.9) * 0.3;
  float oy = sin(px * 0.028 + uTime * 1.6) * 0.5;
  vec2 off = vec2(ox, oy) * uAmp * k / uRes;
  vec2 suv = uv + off;
  if (1.0 - suv.y < uWater) suv.y = uv.y;   // no traer al agua lo que está sobre la superficie
  gl_FragColor = texture2D(uMainSampler, suv);
}`;
const WaterFX = typeof Phaser !== 'undefined' && Phaser.Renderer && Phaser.Renderer.WebGL ? class extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  constructor(game) { super({ game, name: 'WaterFX', fragShader: WATER_FRAG }); this.water = 2; this.t = 0; this.ex = [[-99, -99, 0], [-99, -99, 0], [-99, -99, 0]]; }
  onDraw(target) {
    // los uniformes se cargan aquí: en las instancias de post-FX de cámara no llega onPreRender
    this.set2f('uRes', this.renderer.width, this.renderer.height); this.set1f('uTime', this.t); this.set1f('uWater', this.water);
    this.set1f('uAmp', (this.amp || 3) * RES()); this.ex.forEach((e, i) => this.set3f('uEx' + i, e[0], e[1], e[2]));
    this.bindAndDraw(target);
  }
} : null;

function makeWaterTextures(scene) {
  const T = scene.textures; if (T.exists('waterBody')) return;
  const rnd = new Phaser.Math.RandomDataGenerator(['agua']);
  const wrap = (w, fn) => { fn(0); fn(-w); fn(w); };
  // cuerpo: verde turbio de río crecido, más oscuro hacia abajo, con pinceladas horizontales suaves
  { const t = T.createCanvas('waterBody', 512, 512), c = t.getContext(), g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, 'rgba(66,96,92,0.7)'); g.addColorStop(0.22, 'rgba(40,66,68,0.84)'); g.addColorStop(0.6, 'rgba(24,44,48,0.94)'); g.addColorStop(1, 'rgba(14,28,32,0.98)');
    c.fillStyle = g; c.fillRect(0, 0, 512, 512);
    try { c.filter = 'blur(2px)'; } catch (e) {}
    for (let i = 0; i < 170; i++) {
      const y = Math.pow(rnd.frac(), 1.8) * 512, x = rnd.frac() * 512, w = 30 + rnd.frac() * 170, h = 2 + rnd.frac() * 4;
      const light = rnd.frac() < 0.7;
      c.fillStyle = light ? `rgba(150,182,172,${(0.05 + rnd.frac() * 0.12) * (1 - y / 560)})` : `rgba(8,20,22,${0.1 + rnd.frac() * 0.12})`;
      wrap(512, o => { c.beginPath(); c.ellipse(x + o, y, w / 2, h / 2, 0, 0, Math.PI * 2); c.fill(); });
    }
    c.filter = 'none'; t.refresh(); }
  // borde: línea de agua ondulada (períodos que calzan en 512) con brillos cortos y espuma suave, nada de líneas duras
  { const t = T.createCanvas('waterTop', 512, 48), c = t.getContext();
    const yAt = x => 18 + Math.sin(x / 512 * Math.PI * 2 * 3) * 3.5 + Math.sin(x / 512 * Math.PI * 2 * 7 + 1.3) * 1.8;
    c.beginPath(); c.moveTo(0, 48); for (let x = 0; x <= 512; x += 4) c.lineTo(x, yAt(x)); c.lineTo(512, 48); c.closePath();
    const g = c.createLinearGradient(0, 12, 0, 48); g.addColorStop(0, 'rgba(96,126,118,0.88)'); g.addColorStop(1, 'rgba(66,96,92,0.7)');
    c.fillStyle = g; c.fill();
    try { c.filter = 'blur(1.5px)'; } catch (e) {}
    for (let i = 0; i < 46; i++) {
      const x = rnd.frac() * 512, w = 10 + rnd.frac() * 46, y = yAt(x) + 1 + rnd.frac() * 6;
      c.fillStyle = `rgba(200,220,210,${0.14 + rnd.frac() * 0.26})`;
      wrap(512, o => { c.beginPath(); c.ellipse(x + o, y, w / 2, 1.4 + rnd.frac() * 1.2, 0, 0, Math.PI * 2); c.fill(); });
    }
    c.filter = 'none'; t.refresh(); }
  { const t = T.createCanvas('ripple', 40, 12), c = t.getContext();
    c.strokeStyle = 'rgba(220,235,228,0.9)'; c.lineWidth = 1.6; c.beginPath(); c.ellipse(20, 6, 17, 4, 0, 0, Math.PI * 2); c.stroke(); t.refresh(); }
  { const t = T.createCanvas('floodEdgeV', 8, 128), c = t.getContext(), g = c.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(60,96,92,0)'); g.addColorStop(0.6, 'rgba(60,96,92,0.45)'); g.addColorStop(1, 'rgba(40,70,70,0.85)');
    c.fillStyle = g; c.fillRect(0, 0, 8, 128); t.refresh(); }
}

function makeTextures(scene) {
  const tx = scene.textures;
  const glow = tx.createCanvas('glow', 256, 256), c = glow.getContext();
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,244,214,1)'); g.addColorStop(0.25, 'rgba(255,228,170,0.55)');
  g.addColorStop(0.6, 'rgba(255,210,150,0.15)'); g.addColorStop(1, 'rgba(255,200,140,0)');
  c.fillStyle = g; c.fillRect(0, 0, 256, 256); glow.refresh();
  const gr = scene.make.graphics({ add: false });
  gr.fillStyle(0xffffff, 1).fillCircle(4, 4, 4); gr.generateTexture('dot', 8, 8); gr.clear();
  // aves: alas arriba / abajo
  gr.lineStyle(3, 0x1d2a33, 1);
  gr.beginPath(); gr.moveTo(2, 12); gr.lineTo(10, 3); gr.lineTo(16, 10); gr.lineTo(22, 3); gr.lineTo(30, 12); gr.strokePath();
  gr.generateTexture('bird0', 32, 16); gr.clear(); gr.lineStyle(3, 0x1d2a33, 1);
  gr.beginPath(); gr.moveTo(2, 4); gr.lineTo(10, 11); gr.lineTo(16, 7); gr.lineTo(22, 11); gr.lineTo(30, 4); gr.strokePath();
  gr.generateTexture('bird1', 32, 16); gr.clear();
  gr.fillStyle(0x7fae6a, 1).fillEllipse(6, 3, 12, 5); gr.generateTexture('leaf', 12, 6);
  // gota de lluvia: trazo vertical que se desvanece hacia arriba
  const dr = tx.createCanvas('drop', 4, 56), dc = dr.getContext(), dg = dc.createLinearGradient(0, 0, 0, 56);
  dg.addColorStop(0, 'rgba(220,234,242,0)'); dg.addColorStop(0.7, 'rgba(220,234,242,0.55)'); dg.addColorStop(1, 'rgba(236,244,248,0.9)');
  dc.fillStyle = dg; dc.fillRect(1, 0, 2, 56); dr.refresh();
  gr.destroy();
}

// =====================================================
class Boot extends Phaser.Scene {
  constructor() { super('Boot'); }
  preload() {
    const A = 'assets/load/', V = ASSET_V;
    this.load.image('ld_bg', A + 'bg.webp' + V); this.load.image('ld_logo', A + 'logo_s.webp' + V);
    this.load.image('ld_maqui', 'assets/maqui.png' + V);
    this.load.image('ld_ground', A + 'ground.webp' + V);
    this.load.spritesheet('pudu', 'assets/pudu_run.png' + V, { frameWidth: 177, frameHeight: 208 });   // la misma del juego: nítida y queda en caché
  }
  create() {
    const t = this.textures.createCanvas('ld_glow', 64, 64), c = t.getContext(), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); t.refresh();
    this.anims.create({ key: 'ld_run', frames: this.anims.generateFrameNumbers('pudu', { frames: ANIM.run }), frameRate: 15, repeat: -1 });   // trote tranquilo (4 refrescos por dibujo a 60 Hz)
    this.anims.create({ key: 'ld_hop', frames: this.anims.generateFrameNumbers('pudu', { frames: [7, 8, 9, 9, 10] }), frameRate: 12, repeat: 0 });
    // la letra de la interfaz antes de escribir (máximo 1,5 s de espera)
    const go = () => { if (!this.started) { this.started = true; this.scene.start('Preload'); } };
    if (document.fonts && document.fonts.load) Promise.race([Promise.all([document.fonts.load('700 20px Alegreya'), document.fonts.load('500 16px Alegreya')]), new Promise(r => setTimeout(r, 1500))]).then(go, go);
    else go();
  }
}

// Pantalla de carga: el pudú cruza una isla comiéndose los maquis a medida que carga el juego.
// Si la carga se demora, el pudú se detiene a esperar (y las cartas siguen rotando); al terminar corre hasta el maqui dorado.
class Preload extends Phaser.Scene {
  constructor() { super('Preload'); }
  preload() {
    zoomCam(this);
    this.buildLoader();
    this.load.on('progress', p => { this.target = Math.max(this.target, p * 0.97); });
    const A = 'assets/', V = ASSET_V;
    ['w1_far','w1_mount','w1_trees','w1_near','b2_clouds','b2_mount','b2_cliff','b2_trunk','b2_tree','w2_far','w2_mid','w2_rays','w2_near','w2_front','cover_art','victory_frame','victoria_titulo','logo','board','pausa_title','defeat_title']
      .forEach(k => this.load.image(k, A + k + '.webp' + V));
    ['g_mid','g_edgeL','g_edgeR','g_mid_ext','g_edgeL_ext','g_edgeR_ext','pillar','pillar_ext','island','block_a','block_b','block_c',
     'stump','fern','bush_big','bush_s','tuft_a','tuft_b','tuft_c','spikes_a','spikes_b','spike_c','spike_d',
     'pill','maqui','defeat_frame','rays_a','rays_b',
     'cover_shadow','maqui_gold','soft_bush','soft_fern','thorn_a','thorn_b','thorn_c',
     'fgx_vine','fgx_vine2','fgx_trees','fgx_trees_p','fol_0396','fol_0397','fol_0398','fol_0399','fol_0400','fol_0401']
      .forEach(k => this.load.image(k, A + k + '.png' + V));
    ['card_L0', 'card_L1', 'card_L2'].forEach(k => this.load.image(k, A + k + '.jpg' + V));
    GALLERY.forEach(g => this.load.image('thumb_' + g.id, A + 'descargas/thumb_' + g.id + '.webp' + V));
    if (!this.textures.exists('pudu')) this.load.spritesheet('pudu', A + 'pudu_run.png' + V, { frameWidth: 177, frameHeight: 208 });
    const wide = new Set();
    LEVELS.forEach(L => { (L.islands || []).forEach(([x, , w]) => w > 260 && wide.add(islKey(x, w))); (L.movers || []).forEach(m => m[5] > 260 && wide.add(islKey(m[0], m[5]))); });
    wide.forEach(k => this.load.image(k, A + 'isl/' + k + '.webp' + V));
    ['m_win','jump3','step2','step3','death2','river','birds','amb1','amb3','jump1','jump2','death','step','click','bell'].forEach(k => this.load.audio(k, A + k + '.mp3' + V));
  }
  create() {
    const mk = (key, frames, rate, repeat) => this.anims.create({ key, frames: this.anims.generateFrameNumbers('pudu', { frames }), frameRate: rate, repeat });
    // 20 fps a velocidad máxima: así el pie que toca el suelo retrocede lo mismo que avanza el pudú (medido en los dibujos:
    // ~18 px por cuadro a la escala del juego → 380 px/s ≈ 21 fps). 20, 15 y 12 fps caen parejos en pantallas de 60 y 120 Hz.
    mk('run', ANIM.run, 20, -1); mk('idle', ANIM.idle, 1, -1); mk('jump', ANIM.jump, 12, 0); mk('apex', ANIM.apex, 1, 0); mk('fall', ANIM.fall, 1, 0);
    makeTextures(this);
    this.registry.set('muted', store('rpr-muted') === '1');
    let ref = ''; try { const h = document.referrer && new URL(document.referrer).hostname; if (h && h !== location.hostname) ref = h.replace(/^www\./, ''); } catch (e) {}
    track('session', { dev: (IS_TOUCH() ? 'movil' : 'escritorio') + ':' + (innerHeight > innerWidth ? 'vertical' : 'horizontal') + (STANDALONE() ? ':app' : ''), ref });
    const q = location.search.match(/[?&]nivel=(\d+)/), li = q ? +q[1] - 1 : -1;
    this.go = () => LEVELS[li] ? this.scene.start('Game', { level: li, hard: /[?&]dificil\b/.test(location.search) }) : this.scene.start('Menu');
    this.target = 1; this.done = true;    // el pudú termina su carrera y entonces se pasa al juego
  }

  buildLoader() {
    const { W, H } = view(this), U = uiK(this), port = H > W;
    this.target = 0; this.shown = 0; this.done = false; this.leaving = false; this.t0 = performance.now();
    // fondo oscuro (el bosque en penumbra): se entiende que es una carga, no una partida
    const bg = this.add.image(W / 2, H / 2, 'ld_bg'); bg.setScale(Math.max(W / bg.width, H / bg.height));
    const lg = this.add.image(W / 2, 0, 'ld_logo').setOrigin(0.5, 0);
    lg.setScale(Math.min((port ? W * 0.78 : W * 0.3) / lg.width, (port ? H * 0.26 : H * 0.34) / lg.height)).setY(port ? H * 0.1 : H * 0.03);
    // el pudú corre en el centro y el suelo pasa bajo sus patas (a la velocidad de su paso, para que no patine)
    const k = port ? Math.min(W / 300, 1.35) : Math.min(H / 640, 1.2);      // escala del conjunto
    const gy = port ? H * 0.5 : Math.max(lg.y + lg.displayHeight + 150 * k, H * 0.58);
    const GW = port ? W : Math.min(W * 0.7, 980 * k), gx0 = W / 2 - GW / 2;
    const ts = k * 0.62, gh = 150 * ts;                             // alto exacto de la imagen: no se repite hacia abajo
    this.ldGround = this.add.tileSprite(gx0, gy - 22 * k, GW, gh, 'ld_ground').setOrigin(0, 0);
    this.ldGround.tileScaleX = this.ldGround.tileScaleY = ts;
    // los extremos del suelo se desvanecen (máscara con degradado; sin cortes rectos)
    if (this.renderer.type === Phaser.WEBGL) {
      const t = this.textures.createCanvas('ld_gmask', 256, 4), c = t.getContext(), g = c.createLinearGradient(0, 0, 256, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.22, 'rgba(0,0,0,1)'); g.addColorStop(0.78, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, 256, 4); t.refresh();
      const mk = this.make.image({ x: gx0, y: gy - 22 * k, key: 'ld_gmask', add: false }).setOrigin(0, 0).setDisplaySize(GW, gh);
      this.ldGround.setMask(mk.createBitmapMask());
    }
    const ps = 0.62 * k;                                         // escala del pudú
    this.ld = { gy, k, ps, cx: W / 2, speed: PHYS.maxRun * 0.75 * ps / 0.9, x0: gx0, x1: gx0 + GW };   // 15/20 de la velocidad del juego: el suelo sigue al paso
    this.ldShadow = this.add.ellipse(W / 2, gy + 6 * k, 90 * k, 14 * k, 0x000000, 0.35);
    // los dibujos se eligen con el reloj real (no con el del juego, que se frena mientras el navegador está ocupado cargando)
    this.ldPudu = this.add.sprite(W / 2, gy + 4 * k, 'pudu', 0).setOrigin(0.5, 200 / 208).setScale(ps);
    this.hopAt = -1e9;
    this.ldDust = this.add.particles(0, 0, 'ld_glow', { speedX: { min: -140, max: -60 }, speedY: { min: -30, max: -5 }, lifespan: 380,
      scale: { start: 0.3 * k, end: 0 }, alpha: { start: 0.45, end: 0 }, tint: 0xcdb98e, frequency: 90 });
    this.ldMaquis = []; this.nextMaqui = performance.now() + 700; this.maquiN = 0;
    // avance real: una línea dorada delgada y el porcentaje
    const by = gy + 74 * k, bw = Math.min(GW * 0.5, 320 * k);
    this.add.rectangle(W / 2, by, bw, 3 * k, 0x1c3236).setOrigin(0.5);
    this.ldBar = this.add.rectangle(W / 2 - bw / 2, by, 1, 3 * k, 0xc9a46c).setOrigin(0, 0.5); this.ldBarW = bw;
    this.ldPct = this.add.text(W / 2, by + 16 * k, '0 %', { fontFamily: FONT, fontSize: Math.round(15 * U) + 'px', fontStyle: '700', color: GOLD }).setOrigin(0.5, 0);
    // carta de consejo / dato, con el panel de la interfaz
    const CW = port ? W * 0.9 : Math.min(W * 0.62, 640 * U), CH = (port ? 136 : 104) * U;
    const cy0 = this.ldPct.y + 30 * U, cx0 = W / 2 - CW / 2;
    frostedPanel(this, cx0, cy0, cx0 + CW, cy0 + CH, U);
    const iconX = cx0 + 44 * U;
    this.ldIconHalo = this.add.image(iconX, cy0 + CH / 2, 'ld_glow').setTint(0xa86bff).setAlpha(0.35).setScale(1.2 * U).setBlendMode('ADD');
    this.ldIcon = this.add.image(iconX, cy0 + CH / 2, 'ld_maqui').setScale(0.75 * U);
    const tx = (iconX + 30 * U + cx0 + CW - 18 * U) / 2, tw = cx0 + CW - 22 * U - (iconX + 34 * U);
    this.ldLabel = this.add.text(tx, cy0 + 20 * U, '', { fontFamily: FONT, fontSize: Math.round(15 * U) + 'px', fontStyle: '700', color: GOLD }).setOrigin(0.5, 0);
    this.ldBody = this.add.text(tx, cy0 + 20 * U + 24 * U, '', { fontFamily: FONT, fontSize: Math.round((port ? 17 : 19) * U) + 'px', color: CREAM, align: 'center',
      wordWrap: { width: tw, useAdvancedWrap: true }, lineSpacing: 2 * U }).setOrigin(0.5, 0);
    const tips = LOAD_TIPS.concat(IS_TOUCH() ? LOAD_TIPS_TOUCH : []);
    this.ldCards = []; let ti = Math.floor(Math.random() * tips.length), fi = Math.floor(Math.random() * LOAD_FACTS.length);
    // sobre todo consejos: dos consejos y luego un dato
    for (let i = 0; i < 6; i++) { this.ldCards.push(['Consejo', tips[(ti + 2 * i) % tips.length]], ['Consejo', tips[(ti + 2 * i + 1) % tips.length]], ['¿Sabías que…?', LOAD_FACTS[(fi + i) % LOAD_FACTS.length]]); }
    this.ldCard = -1; this.nextCard(true);
    this.cardAt = performance.now(); this.cardDelay = 4500;   // tiempo para leer con calma; reloj real: el del juego se frena si el navegador va lento cargando
    this.events.on('update', this.tickLoader, this);
    this.events.once('shutdown', () => this.events.off('update', this.tickLoader, this));
  }
  nextCard(first) {
    this.ldCard = (this.ldCard + 1) % this.ldCards.length;
    const [label, body] = this.ldCards[this.ldCard], set = () => { this.ldLabel.setText(label); this.ldBody.setText(body); };
    if (first) { set(); return; }
    this.tweens.add({ targets: [this.ldLabel, this.ldBody], alpha: 0, duration: 220, onComplete: () => { set(); this.tweens.add({ targets: [this.ldLabel, this.ldBody], alpha: 1, duration: 260 }); } });
  }
  tickLoader(time, dt) {
    if (!this.ldPudu) return;
    const now = performance.now(), rdt = Math.min(120, now - (this.lastT || now)) / 1000; this.lastT = now;   // reloj real
    if (now - this.cardAt > this.cardDelay) { this.cardAt = now; this.cardDelay = 5000; this.nextCard(); }
    const { gy, k, cx, speed } = this.ld, p = this.ldPudu;
    // el suelo y los maquis pasan a la velocidad del paso del pudú
    this.ldGround.tilePositionX += speed * rdt / this.ldGround.tileScaleX;
    // carrera a 15 dibujos por segundo de tiempo real; el saltito dura 520 ms con los dibujos de salto
    const ht = (now - this.hopAt) / 520, hop = ht >= 0 && ht < 1;
    if (hop) { p.setFrame([7, 8, 9, 9, 10, 10][Math.min(5, Math.floor(ht * 6))]); p.y = gy + 4 * k - Math.sin(ht * Math.PI) * 70 * k; }
    else { p.setFrame(ANIM.run[Math.floor((now - this.t0) * 15 / 1000) % ANIM.run.length]); p.y = gy + 4 * k; }
    if (this.leaving) return;                                      // al salir solo sigue la carrera
    this.ldShadow.setScale(hop ? 0.7 : 1, 1).setAlpha(hop ? 0.2 : 0.35);
    this.ldDust.setPosition(cx - 34 * k, gy - 4 * k); this.ldDust.emitting = !hop;
    // de vez en cuando aparece un maqui; uno de cada tres va alto y el pudú da un saltito para atraparlo
    if (now > this.nextMaqui && !this.done) {
      const high = this.maquiN++ % 3 === 2, y = gy - (high ? 135 : 70) * k, x = this.ld.x1 + 20 * k;
      const halo = this.add.image(x, y, 'ld_glow').setTint(0xa86bff).setAlpha(0.22).setScale(0.9 * k).setBlendMode('ADD');
      const m = this.add.image(x, y, 'ld_maqui').setScale(0.55 * k);
      this.ldMaquis.push({ m, halo, high, hopped: false });
      this.nextMaqui = now + 1100 + Math.random() * 900;
    }
    for (const q of this.ldMaquis) {
      if (q.dead) continue;
      q.m.x -= speed * rdt; q.halo.x = q.m.x;
      const fa = Phaser.Math.Clamp(Math.min(this.ld.x1 - q.m.x, q.m.x - this.ld.x0) / (90 * k), 0, 1); q.m.alpha = fa; q.halo.alpha = 0.22 * fa;
      if (q.high && !q.hopped && q.m.x - cx < speed * 0.32) {
        q.hopped = true; this.hopAt = now;
      }
      if (q.m.x < cx + 24 * k) {
        q.dead = true;
        this.tweens.add({ targets: [q.m, q.halo], scale: '*=1.6', alpha: 0, y: '-=16', duration: 240, ease: 'Quad.out', onComplete: () => { q.m.destroy(); q.halo.destroy(); } });
      }
    }
    this.ldMaquis = this.ldMaquis.filter(q => !q.dead || q.m.active);
    // avance real (con un mínimo en pantalla para alcanzar a leer la primera carta)
    const minT = 2600, tReady = Math.min(1, (now - this.t0) / minT);
    const goal = this.done ? Math.min(1, tReady) : Math.min(this.target, 0.97);
    this.shown += (goal - this.shown) * Math.min(1, rdt * 4);
    if (this.done && tReady >= 1 && this.shown > 0.995) this.shown = 1;
    this.ldBar.width = Math.max(1, this.ldBarW * this.shown);
    this.ldPct.setText(Math.round(this.shown * 100) + ' %');
    if (this.done && this.shown >= 1) {
      // listo: el pudú acelera y sale corriendo por la derecha; la pantalla se funde hacia el menú
      this.leaving = true;
      this.tweens.add({ targets: [p, this.ldShadow], x: '+=' + (this.ld.x1 - cx + 120 * k), duration: 700, ease: 'Quad.in' });
      this.time.delayedCall(380, () => { this.cameras.main.fadeOut(360, 2, 6, 8); this.cameras.main.once('camerafadeoutcomplete', () => this.go()); });
    }
  }
}

// =====================================================
class Menu extends Phaser.Scene {
  constructor() { super('Menu'); }
  create(data = {}) {
    zoomCam(this);
    const { W, H } = view(this);
    const portrait = H > W;
    const U = this.U = uiK(this);
    this.registry.set('wantMusic', 'm_main'); this.registry.set('wantAmb', 'birds');
    if (!data.instant) this.cameras.main.fadeIn(450, 0, 0, 0);
    // Fondo oscuro con degradado y halo detrás de la ilustración
    const artX = portrait ? W / 2 : W * 0.68;
    // Vertical: ilustración + logo + botones deben caber sin superponerse con la ayuda inferior
    const pLogoS = Math.min(0.75, W * 0.62 / 560, H * 0.22 / 501);
    const pLogoH = 501 * pLogoS, avail = H - (5 * UIT.btnGap * U + 20 * U) - 40 * U - 16;
    const artScale = portrait ? Math.min(W * 0.9 / 620, (avail - pLogoH * 0.55) / 900) : Math.min(H * 0.94 / 900, W * 0.5 / 620);
    const artTop = portrait ? 16 + Math.max(0, (avail - (900 * artScale + pLogoH * 0.55)) / 2) : H - 900 * artScale;
    // Fondo: el mismo bosque del juego en parallax lento, oscurecido para que la ilustración y el logo destaquen
    const lh = Math.max(H, 720);
    this.menuLayers = [['w1_far', 2], ['b2_clouds', 5], ['w1_mount', 8], ['w1_trees', 18], ['w1_near', 34]].map(([k, sp], i) => {
      const ts = this.add.tileSprite(0, H, W, lh, k).setOrigin(0, 1);
      ts.tileScaleX = ts.tileScaleY = lh / 540; ts.sp = sp; return ts;
    });
    const key = 'menuveil_' + W + 'x' + H;
    if (!this.textures.exists(key)) {
      const ct = this.textures.createCanvas(key, W, H), c = ct.getContext();
      c.fillStyle = 'rgba(6,16,22,0.62)'; c.fillRect(0, 0, W, H);
      const cx = artX, cy = artTop + 900 * artScale * 0.45;
      const rg = c.createRadialGradient(cx, cy, Math.min(W, H) * 0.15, cx, cy, Math.max(W, H) * 0.9);
      rg.addColorStop(0, 'rgba(6,16,22,0)'); rg.addColorStop(1, 'rgba(3,8,11,0.85)');
      c.fillStyle = rg; c.fillRect(0, 0, W, H);
      if (!portrait) { const lg = c.createLinearGradient(0, 0, W * 0.55, 0); lg.addColorStop(0, 'rgba(4,10,14,0.7)'); lg.addColorStop(1, 'rgba(4,10,14,0)'); c.fillStyle = lg; c.fillRect(0, 0, W, H); }
      else { const lg = c.createLinearGradient(0, H * 0.5, 0, H); lg.addColorStop(0, 'rgba(4,10,14,0)'); lg.addColorStop(1, 'rgba(4,10,14,0.8)'); c.fillStyle = lg; c.fillRect(0, 0, W, H); }
      ct.refresh();
    }
    this.add.image(0, 0, key).setOrigin(0);
    // luz que entra entre las copas y neblina baja, en los tonos de la ilustración
    const r1 = this.add.image(W * (portrait ? 0.1 : 0.2), -40, 'rays_a').setOrigin(0.109, 1).setAngle(150).setFlipX(true)
      .setBlendMode('ADD').setTint(0xa9e6f5).setAlpha(0.16).setScale(Math.max(W, H) / 900);
    this.tweens.add({ targets: r1, alpha: 0.26, angle: 146, duration: 6000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    for (let i = 0; i < 3; i++) {
      const m = this.add.image(W * (0.2 + i * 0.35), H - 30, 'glow').setTint(0x5d9aa8).setAlpha(0.16).setBlendMode('ADD').setScale(W / 140, 0.9);
      this.tweens.add({ targets: m, x: m.x + 80, alpha: 0.24, duration: 7000 + i * 1500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    const halo = this.add.image(artX, artTop + 900 * artScale * 0.42, 'glow').setTint(0x7fc4d4).setAlpha(0.14)
      .setScale(artScale * 4.2).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: halo, alpha: 0.22, duration: 3200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.add.particles(0, 0, 'leaf', {
      x: { min: 0, max: W }, y: -20, lifespan: 12000, speedY: { min: 25, max: 50 }, speedX: { min: -40, max: -10 },
      rotate: { start: 0, end: 540 }, alpha: { start: 0.7, end: 0.1 }, scale: { min: 0.7, max: 1.2 }, frequency: 1400,
    });
    this.add.particles(0, 0, 'dot', {
      x: { min: 0, max: W }, y: { min: 0, max: H }, lifespan: 5000, speedY: { min: -14, max: -4 }, speedX: { min: -8, max: 8 },
      scale: { start: 0.5, end: 0 }, alpha: { start: 0.0, end: 0.9, ease: 'Sine.inOut' }, tint: [0xd7f59a, 0xffe7a3], frequency: 260,
      blendMode: 'ADD',
    });
    // sombra para separar la ilustración del fondo
    this.add.image(artX + 8 * artScale, artTop + 18 * artScale - 80 * artScale, 'cover_shadow').setOrigin(0.5, 0).setScale(artScale * 2).setAlpha(0.2);
    // La ilustración se disuelve con un borde pintado (máscara en el propio archivo), sin piezas añadidas
    const aw = 620 * artScale, ah = 900 * artScale, aL = artX - aw / 2, aR = artX + aw / 2, aB = artTop + ah;
    const art = this.add.image(artX, artTop, 'cover_art').setOrigin(0.5, 0).setScale(artScale);
    // sombra suave en la base para fundir arbustos e ilustración con el suelo
    this.add.image(artX, aB + 10 * artScale, 'glow').setTint(0x000000).setAlpha(0.3).setScale(aw / 150, 0.5 * artScale).setBlendMode(Phaser.BlendModes.MULTIPLY);
    // (contraste y saturación ya vienen en la imagen: sin efectos WebGL que en algunos navegadores integrados la dejaban desvaída)
    // neblina baja que pasa por delante de la base: integra la ilustración con el paisaje
    for (let i = 0; i < 2; i++) {
      const f = this.add.image(artX - aw * 0.3 + i * aw * 0.6, aB - ah * 0.04, 'glow').setTint(0x2c5560).setAlpha(0.35)
        .setScale(aw / 180, ah / 1400);
      this.tweens.add({ targets: f, x: f.x + aw * 0.12 * (i ? -1 : 1), alpha: 0.5, duration: 6000 + i * 1800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    this.add.particles(0, 0, 'dot', {
      x: { min: aL, max: aR }, y: { min: artTop + ah * 0.4, max: aB }, lifespan: 4200, speedY: { min: -18, max: -6 }, speedX: { min: -10, max: 10 },
      scale: { start: 0.45, end: 0 }, alpha: { start: 0, end: 1, ease: 'Sine.inOut' }, tint: [0xd7f59a, 0xfff2a8], frequency: 420, blendMode: 'ADD',
    });
    art.setAlpha(0); art.y += 20;
    this.tweens.add({ targets: art, alpha: 1, y: artTop, duration: 900, ease: 'Cubic.out' });
    this.tweens.add({ targets: art, y: artTop - 6, duration: 4200, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: 900 });

    // Columna izquierda: logo + botones
    const colX = portrait ? W / 2 : W * 0.29;
    // Horizontal: logo + 5 botones + ayuda deben caber en el alto (celulares acostados incluidos)
    const nMain = 5;
    this.gap = UIT.btnGap * U;
    let logoS, logoY;
    if (portrait) { logoS = pLogoS; logoY = artTop + 900 * artScale + pLogoH * 0.05; }
    else {
      const fixed = () => 110 * U + (nMain - 1) * this.gap + 18;
      let lh = Math.min(400, H * 0.5, W * 0.34 / 560 * 501, H - fixed());
      if (lh < 140) { this.gap = 38 * U; lh = Math.max(96, Math.min(400, H - fixed())); }
      logoS = lh / 501;
      const total = lh + 34 * U + (nMain - 1) * this.gap + 22 * U;
      logoY = Math.max(10, (H - 40 * U - total) / 2) + lh / 2;
    }
    const logo = this.logo = this.add.image(colX, logoY, 'logo').setScale(logoS * 0.85 / HI).setAlpha(0);
    this.logoBottom = logoY + 501 * logoS * 0.5;
    this.tweens.add({ targets: logo, alpha: 1, scale: logoS / HI, duration: 700, delay: 250, ease: 'Back.out' });
    this.btnY = portrait ? logoY + pLogoH * 0.5 + 28 * U : logoY + 501 * logoS * 0.5 + 34 * U;
    this.portrait = portrait;
    this.colX = colX;

    const hint = this.add.text(colX, H - 22 * U,
      this.sys.game.device.input.touch ? 'Toca dos veces ▲ para el doble salto' : '← →  correr    espacio  saltar (x2 en el aire)    esc  pausa',
      { fontFamily: FONT, fontSize: Math.round(UIT.small * U), color: '#9fbdb2' }).setOrigin(0.5).setAlpha(0);
    this.hint = hint;
    this.tweens.add({ targets: hint, alpha: 0.8, duration: 600, delay: 900 });
    this.input.keyboard.on('keydown-M', () => this.refreshMain());
    this.panel = [];
    if (IS_TOUCH() && !STANDALONE()) makeFsButton(this, U).setPosition(W - 18 * U - 18 * U, 18 * U + 18 * U);
    if (IS_TOUCH()) makeRotateButton(this, U).setPosition(W - 36 * U - (STANDALONE() ? 0 : 50 * U), 36 * U);   // girar a horizontal, junto a pantalla completa
    if (data.view === 'ranking') this.showRanking(data.level || 0); else this.showMain(data.instant ? 0 : 450);
    // Menú: tema principal de Martín (entra suave sobre las aves)
    startMusic(this, 'm_main', 'birds', 3500);
    onResize(this, () => this.scene.restart({ instant: true, view: this.view === 'ranking' ? 'ranking' : null, level: this.rankLevel }));
  }
  // ---- Navegación del menú: principal / niveles / opciones / créditos ----
  clearPanel() {
    if (this.group) { this.group.destroy(); this.group = null; }
    (this.panel || []).forEach(o => o.destroy()); this.panel = [];
    if (this.rankForm) { this.rankForm.remove(); this.rankForm = null; }
    if (this.scrollOff) { this.scrollOff(); this.scrollOff = null; }
  }
  btnOpts() { return { size: UIT.btn * this.U }; }
  place(group, delay = 0) { this.showLogo(true); group.layout(this.colX, this.btnY, this.gap); group.intro(delay); }
  // en pantallas bajas el ranking y la galería ocupan el espacio del logo: se desvanece mientras tanto
  showLogo(on) { if (!this.logo) return; this.tweens.killTweensOf(this.logo); this.tweens.add({ targets: this.logo, alpha: on ? 1 : 0, duration: 260 }); }
  showMain(delay = 0) {
    if (this.hint) this.hint.setVisible(true);
    this.clearPanel();
    this.group = new ButtonGroup(this, [
      { id: 'play', label: 'Nueva partida' },
      { id: 'levels', label: 'Elegir nivel' },
      { id: 'ranking', label: 'Ranking' },
      { id: 'gallery', label: 'Galería' },
      { id: 'options', label: 'Opciones' },
    ], id => { if (id === 'play') this.startLevel(0); else if (id === 'levels') this.showLevels(); else if (id === 'ranking') this.showRanking(0); else if (id === 'gallery') this.showGallery(); else this.showOptions(); },
      { ...this.btnOpts(), immediate: id => { if (id === 'play') autoFullscreen(this); } });
    this.place(this.group, delay);
  }
  refreshMain() { toggleMute(this); if (this.view === 'options') this.showOptions(); }
  update(t, dt) { (this.menuLayers || []).forEach(l => { l.tilePositionX += l.sp * dt / 1000 / l.tileScaleX; }); }
  showLevels() {
    this.clearPanel(); this.view = 'levels';
    if (this.hint) this.hint.setVisible(false);
    const hard = HARD(), n = PLAY, U = this.U, { W, H } = view(this);
    // con más niveles la lista se aprieta para caber bajo el logo; si ni así cabe, la lista va en un panel propio
    // centrado en la pantalla (bajo los botones de las esquinas), que tapa la ilustración en vez de quedar encima de ella
    const items = PLAY + 2;
    let y0 = this.btnY, gap = Math.min(this.gap, (H - 28 * U - y0) / (items - 1)), boxed = false, infoY = this.btnY + (n + 2) * this.gap - 6 * U;
    if (gap < 36 * U) {
      boxed = true;
      const top = this.portrait ? 64 * U : 10 * U, avail = H - 12 * U - top;
      gap = Math.min(this.gap, avail / (items + 1));
      const bh = gap * (items + 1);
      const py0 = top + Math.max(0, (avail - bh) / 2), py1 = py0 + bh;
      y0 = py0 + gap * 0.7; infoY = y0 + (items - 1) * gap + gap * 0.72;
      const pw = this.portrait ? Math.min(W * 0.94, 460 * U) : Math.min(W * 0.52, 560 * U);
      this.organicPanel(this.colX - pw / 2, py0, this.colX + pw / 2, py1);
    }
    this.showLogo(!boxed);
    // Arriba, un selector de dos opciones siempre visible: Normal | Difícil (la activa va rellena)
    this.group = new ButtonGroup(this, [
      { id: 'mode', label: 'Normal         Difícil' },
      ...LEVELS.slice(0, PLAY).map((l, i) => ({ id: 'L' + i, label: l.name })),
      { id: 'back', label: 'Volver' },
    ], id => {
      if (id === 'back') this.showMain();
      else if (id === 'mode') { store('rpr-hard', hard ? '0' : '1'); this.showLevels(); this.group.select(0, true); }
      else this.startLevel(+id.slice(1));
    }, { ...this.btnOpts(), immediate: id => { if (id.startsWith('L')) autoFullscreen(this); } });
    const mb = this.group.items[0]; mb.keepOpen = true;
    {
      const w = Math.max(250 * U, mb.pill.width / PILL * mb.k * 0.92), h = 40 * U, r = h / 2, fs = Math.round(UIT.btn * U * 0.9);
      const g = this.add.graphics();
      g.fillStyle(0x041012, 0.72).fillRoundedRect(-w / 2, -h / 2, w, h, r);
      g.fillStyle(hard ? 0xa8442a : 0x2f7a62, 0.95).fillRoundedRect(hard ? 3 * U : -w / 2 + 3 * U, -h / 2 + 3 * U, w / 2 - 6 * U, h - 6 * U, r - 3 * U);
      g.lineStyle(1.6 * U, 0xc9a46c, 0.9).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
      const lab = (t, on, dx) => this.add.text(0, 0, t, { fontFamily: FONT, fontSize: fs, fontStyle: '700', color: on ? '#ffffff' : '#8fa79f' })
        .setOrigin(0.5).setShadow(0, 2, '#000', on ? 4 : 0);
      const tN = lab('Normal', !hard), tD = lab('Difícil', hard);
      const extra = [[g, 0, 0], [tN, -w / 4, 0], [tD, w / 4, 0]];
      mb.txt.setVisible(false); mb.pill.setVisible(false);
      mb.zone.setSize(w, Math.max(mb.minH, h));
      mb.parts.push(...extra.map(e => e[0]));
      const sp = mb.setPos.bind(mb);
      mb.setPos = (x, y) => { sp(x, y); extra.forEach(([o, dx, dy]) => o.setPosition(x + dx, y + dy)); return mb; };
      const od = mb.destroy.bind(mb); mb.destroy = () => { od(); extra.forEach(e => e[0].destroy()); };
      mb.hover = on => g.setAlpha(on ? 1 : 0.9);
    }
    this.group.layout(this.colX, y0, gap);
    // los niveles van como una tabla: nombres alineados a la izquierda y los 3 maquis en una misma columna,
    // y el bloque completo (nombres + maquis) centrado en la columna del menú
    const lv = this.group.items.filter(b => b.id.startsWith('L'));
    const nameW = Math.max(...lv.map(b => b.txt.displayWidth)), starGap = 19 * U, starsX = nameW + 16 * U;
    const tableL = this.colX - (starsX + 2 * starGap + 9 * U) / 2;
    lv.forEach(b => b.setPos(tableL + b.txt.displayWidth / 2, b.y));
    this.group.intro(0);
    // estrellas ganadas por nivel (maquis dorados) a la derecha de cada nivel, en el modo elegido
    const st = Stars.all();
    this.group.items.forEach((b, i) => {
      if (!b.id.startsWith('L')) return;
      const li = +b.id.slice(1);
      const x0 = tableL + starsX, got = st[slotOf(li, hard)] || 0;
      for (let j = 0; j < 3; j++) {
        const on = j < got;
        const m = this.add.image(x0 + j * starGap, b.y, 'maqui_gold').setScale(0.085 * U).setAlpha(0);
        if (!on) m.setTint(0x33424a); else if (hard) m.setTint(0xffb08f);
        this.tweens.add({ targets: m, alpha: on ? 1 : 0.55, duration: 300, delay: 150 + i * 70 + j * 40 });
        this.panel.push(m);
      }
    });
    const info = hard ? 'Más espinas · doble salto débil · plataformas rápidas' : `Estrellas: ${Stars.total()} / ${MAX_STARS()}`;
    const ty = infoY;
    if (ty > H - 16 * U) return;   // sin espacio (pantallas bajas): no se muestra cortado
    const tot = this.add.text(this.colX, ty, info,
      { fontFamily: FONT, fontSize: Math.round(14 * U), fontStyle: '700', color: hard ? '#ffb08f' : '#9fc7b8' }).setOrigin(0.5).setAlpha(0);
    this.tweens.add({ targets: tot, alpha: 0.95, duration: 400, delay: 350 }); this.panel.push(tot);
  }
  showOptions() {
    this.clearPanel(); this.view = 'options';
    const fsOn = () => FS_ON();
    const label = { sound: () => this.registry.get('muted') ? 'Sonido: no' : 'Sonido: sí', fs: () => fsOn() ? 'Pantalla completa: sí' : 'Pantalla completa: no' };
    const defs = [{ id: 'sound', label: label.sound() }];
    if (FS_OK() || IS_TOUCH()) defs.push({ id: 'fs', label: STANDALONE() ? 'Pantalla completa: sí' : label.fs() });
    defs.push({ id: 'credits', label: 'Créditos' }, { id: 'back', label: 'Volver' });
    this.group = new ButtonGroup(this, defs, (id, b) => {
      if (id === 'sound') { toggleMute(this); b.setLabel(label.sound()); }
      else if (id === 'fs') { this.time.delayedCall(250, () => b.setLabel(label.fs())); }
      else if (id === 'credits') this.showCredits();
      else this.showMain();
    }, this.btnOpts());
    this.group.opts.immediate = id => {
      if (id !== 'fs') return;
      if (!FS_OK()) { if (!STANDALONE()) showToast(this, IOS_TIP); return; }
      store('rpr-fs', fsOn() ? '0' : '1'); window.RPR_FS.ask('toggle');
    };
    this.group.items.forEach(b => { if (b.id === 'sound' || b.id === 'fs') b.keepOpen = true; });
    this.place(this.group);
  }
  // Panel oscuro con borde orgánico dibujado en vector (se adapta a cualquier tamaño sin pixelarse)
  organicPanel(x0, y0, x1, y1) {
    const U = this.U, cx = (x0 + x1) / 2, PW = x1 - x0;
    const { g, objs } = frostedPanel(this, x0, y0, x1, y1, U);
    // brillo suave arriba
    const shine = this.add.image(cx, y0 + 40 * U, 'glow').setTint(0x6fb3a8).setAlpha(0.12).setScale(PW / 160, 0.5 * U).setBlendMode('ADD');
    this.panel.push(...objs, shine);
    objs.forEach(o => { const a = o.alpha; o.setAlpha(0); this.tweens.add({ targets: o, alpha: a, duration: 280 }); }); shine.setAlpha(0); this.tweens.add({ targets: shine, alpha: 0.12, duration: 280 });
    return g;
  }
  // Ranking en línea: panel con podio (top 3), top 10 destacado y lista desplazable hasta el top 100
  showRanking(level) {
    this.clearPanel(); this.view = 'ranking'; this.rankLevel = level; this.showLogo(false);
    if (this.hint) this.hint.setVisible(false);
    track('ranking_view', { level });
    const U = this.U, { W, H } = view(this), n = PUB * 2;
    const cx = this.portrait ? W / 2 : this.colX;
    const PW = this.portrait ? W * 0.92 : Math.min(W * 0.5, 640 * U);
    const top0 = this.portrait ? Math.max(H * 0.2, H - Math.min(H * 0.74, 1000 * U) - 16 * U) : H * 0.04;
    const PH = (this.portrait ? H - 16 * U : H * 0.96) - top0;
    const x0 = cx - PW / 2, x1 = cx + PW / 2, y0 = top0, y1 = top0 + PH;
    const g = this.organicPanel(x0, y0, x1, y1);
    // Cabecera ‹ nivel ›
    this.group = new ButtonGroup(this, [
      { id: 'prev', label: '‹' }, { id: 'title', label: slotName(level) }, { id: 'next', label: '›' }, { id: 'back', label: 'Volver' },
    ], id => {
      if (id === 'prev') this.showRanking((level + n - 1) % n);
      else if (id === 'next' || id === 'title') this.showRanking((level + 1) % n);
      else { if (this.hint) this.hint.setVisible(true); this.showMain(); }
    }, this.btnOpts());
    const [bp, bt, bn, bb] = this.group.items;
    const hy = y0 + 34 * U;
    const hw = bt.pill.width / PILL * bt.k / 2;
    bt.setPos(cx, hy); bp.setPos(cx - hw - 24 * U, hy); bn.setPos(cx + hw + 24 * U, hy);
    bb.setPos(cx, y1 - 30 * U);
    this.group.items.forEach(b => b.keepOpen = b.id !== 'back');
    this.group.select(3, true);
    const txt = (t, x, y, size, color, o = {}) => this.add.text(x, y, t, { fontFamily: FONT, fontSize: Math.round(size * U), fontStyle: o.w || '700', color }).setOrigin(o.ox ?? 0.5, 0.5).setShadow(0, 2, '#000', 4);
    const sub = txt('Cargando…', cx, y0 + 66 * U, 13, '#9fc7b8'); this.panel.push(sub);
    // Zona de la lista (con máscara para desplazar)
    const lt = y0 + 84 * U, lb = y1 - 98 * U, lh = lb - lt;
    const list = this.add.container(0, lt); this.panel.push(list);
    const mshape = this.make.graphics({ add: false }).fillRect(x0 + 6 * U, lt, PW - 12 * U, lh);
    list.setMask(mshape.createGeometryMask());
    this.panel.push({ destroy: () => mshape.destroy() });
    const meBar = txt('', cx, y1 - 70 * U, 14, CREAM); this.panel.push(meBar);
    const token = this.rankToken = {};
    const best = Ranking.bestLocal(level);
    Ranking.top(level).then(({ scores, players, me }) => {
      if (this.rankToken !== token || this.view !== 'ranking') return;
      sub.setText(players ? `${players.toLocaleString('es-CL')} jugador${players === 1 ? '' : 'es'} en este nivel${players > 100 ? ' · top 100' : ''}` : 'Aún no hay puntajes. ¡Sé el primero!');
      const pad = 18 * U, rx0 = x0 + pad, rx1 = x1 - pad;
      let y = 0;
      const medal = [0xffd27a, 0xdfe6ea, 0xd9965f];
      scores.forEach((r, i) => {
        const tier = i < 3 ? 0 : i < 10 ? 1 : 2;
        const rh = [48, 36, 31][tier] * U, fs = [19, 16, 14][tier], col = tier === 0 ? ['#ffd27a', '#eef3f5', '#e3a774'][i] : tier === 1 ? GOLD : CREAM;
        if ((i === 3 || i === 10) && y > 0) {   // separadores entre tramos
          const sep = this.add.rectangle(cx, y + 6 * U, PW - 2 * pad, 1 * U, 0xc9a46c, 0.3);
          const lab = txt(i === 3 ? 'TOP 10' : 'TOP 100', cx, y + 6 * U, 10, '#8fb0a6', { w: '800' }).setBackgroundColor('#041012').setPadding(6 * U, 0);
          list.add([sep, lab]); y += 14 * U;
        }
        const yc = y + rh / 2, objs = [];
        if (r.me) objs.push(this.add.rectangle(cx, yc, PW - 2 * pad + 8 * U, rh - 4 * U, 0xc9a46c, 0.16).setStrokeStyle(1 * U, 0xc9a46c, 0.6));
        if (tier === 0) {
          const gl = this.add.image(rx0 + 16 * U, yc, 'glow').setTint(medal[i]).setBlendMode('ADD').setScale(0.2 * U).setAlpha(i === 0 ? 0.7 : 0.45);
          objs.push(gl);
          if (i === 0) this.tweens.add({ targets: gl, scale: 0.26 * U, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
          objs.push(this.add.image(rx0 + 16 * U, yc, 'maqui_gold').setScale(0.13 * U).setTint(medal[i]));
        } else objs.push(txt(String(i + 1), rx0 + 26 * U, yc, fs - 1, '#8fb0a6', { ox: 1 }));
        const nameX = rx0 + 40 * U;
        objs.push(txt(r.name + (r.me ? '  (tú)' : ''), nameX, yc, fs, col, { ox: 0, w: tier === 0 ? '800' : '700' }));
        objs.push(txt(fmtTime(r.time), rx1, yc, fs - 2, '#9fc7b8', { ox: 1 }));
        objs.push(txt(r.score.toLocaleString('es-CL'), rx1 - 62 * U - (fs - 13) * 2 * U, yc, fs, col, { ox: 1, w: '800' }));
        objs.forEach(o => { o.setAlpha(0); this.tweens.add({ targets: o, alpha: o.type === 'Rectangle' ? 1 : (o.blendMode === 1 ? (i === 0 ? 0.7 : 0.45) : 1), duration: 260, delay: Math.min(i, 12) * 45 }); });
        list.add(objs); y += rh;
      });
      // Tu puesto (aunque estés fuera del top 100) o tu marca local
      if (me) meBar.setText(`Tú: puesto ${me.rank} de ${players} · ${me.score.toLocaleString('es-CL')} pts · ${fmtTime(me.time)}`).setColor('#ffd27a');
      else if (best) meBar.setText(`Tu mejor marca: ${best.score.toLocaleString('es-CL')} pts · ${fmtTime(best.time)} (aún sin publicar)`);
      else meBar.setText('Termina el nivel para entrar al ranking');
      // Desplazamiento: arrastre (táctil/ratón) y rueda
      const maxS = Math.max(0, y - lh);
      if (maxS > 0) {
        const more = txt('Desliza para ver más  ⌄', cx, lb - 8 * U, 12, '#8fb0a6'); this.panel.push(more);
        const setS = v => { list.y = lt - Phaser.Math.Clamp(v, 0, maxS); more.setAlpha(list.y <= lt - maxS + 2 ? 0 : 0.9); };
        let drag = null;
        const R = RES(), inside = p => p.x / R > x0 && p.x / R < x1 && p.y / R > lt && p.y / R < lb;
        const down = p => { if (inside(p)) drag = { y: p.y / R, s: lt - list.y }; };
        const move = p => { if (drag && p.isDown) setS(drag.s - (p.y / R - drag.y)); };
        const up = () => { drag = null; };
        const wheel = (p, o, dx, dy) => { if (inside(p)) setS(lt - list.y + dy * 0.6); };
        this.input.on('pointerdown', down); this.input.on('pointermove', move); this.input.on('pointerup', up); this.input.on('wheel', wheel);
        this.scrollOff = () => { this.input.off('pointerdown', down); this.input.off('pointermove', move); this.input.off('pointerup', up); this.input.off('wheel', wheel); };
      }
    }).catch(() => {
      if (this.rankToken !== token || this.view !== 'ranking') return;
      sub.setText('Ranking en línea no disponible por ahora');
      if (best) meBar.setText(`Tu mejor marca: ${best.score.toLocaleString('es-CL')} pts · ${fmtTime(best.time)}`);
    });
  }
  // Galería: fondos e ilustraciones descargables en vertical (celular) y horizontal (escritorio);
  // se desbloquean juntando estrellas (maquis dorados)
  showGallery() {
    this.clearPanel(); this.view = 'gallery'; track('gallery');
    this.showLogo(false); if (this.hint) this.hint.setVisible(false);
    const U = this.U, { W, H } = view(this), have = Stars.total();
    const x = this.portrait ? W / 2 : this.colX, cols = this.portrait ? 2 : 3, rows = Math.ceil(GALLERY.length / cols);
    const avail = this.portrait ? W * 0.9 : Math.min(W * 0.52, 640 * U), gap = 16 * U;
    let tw = Math.min(150 * U, (avail - (cols - 1) * gap) / cols);
    const fixedH = 40 * U + 84 * U, cellExtra = 56 * U;
    tw = Math.min(tw, ((H * 0.94 - fixedH) / rows - cellExtra - 6 * U) * 16 / 9);
    const th = tw * 9 / 16, cellH = th + cellExtra, gx = tw + gap;
    const blockH = 40 * U + rows * cellH + 84 * U;
    const y0 = (H - blockH) / 2;
    this.organicPanel(x - avail / 2 - 12 * U, y0 - 10 * U, x + avail / 2 + 12 * U, y0 + blockH + 4 * U);
    const head = this.add.text(x, y0 + 12 * U, `Galería · ${have} / ${MAX_STARS()} estrellas`, { fontFamily: FONT, fontSize: Math.round(15 * U), fontStyle: '700', color: GOLD }).setOrigin(0.5).setShadow(0, 2, '#000', 4);
    this.panel.push(head);
    const link = (lx, ly, label, cb) => {
      const t = this.add.text(lx, ly, label, { fontFamily: FONT, fontSize: Math.round(13 * U), fontStyle: '800', color: '#9fe3c4' }).setOrigin(0.5).setInteractive({ useHandCursor: true });
      t.on('pointerover', () => t.setColor('#ffffff')).on('pointerout', () => t.setColor('#9fe3c4')).on('pointerup', cb);
      return t;
    };
    GALLERY.forEach((g, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      const cx = x + (c - (cols - 1) / 2) * gx, cy = y0 + 40 * U + r * cellH + th / 2;
      const open = have >= g.need;
      const frame = this.add.rectangle(cx, cy, tw + 6 * U, th + 6 * U, 0x081a1a).setStrokeStyle(2 * U, open ? 0xc9a46c : 0x3a4c4c);
      const im = this.add.image(cx, cy, 'thumb_' + g.id).setDisplaySize(tw, th);
      if (!open) im.setTint(0x2a3436);
      const lab = this.add.text(cx, cy + th / 2 + 14 * U, g.name, { fontFamily: FONT, fontSize: Math.round(13 * U), fontStyle: '700', color: open ? CREAM : '#8aa39a' }).setOrigin(0.5);
      if (lab.width > tw + gap * 0.6) lab.setScale((tw + gap * 0.6) / lab.width);
      const parts = [frame, im, lab];
      if (!open) parts.push(this.add.image(cx, cy, 'maqui_gold').setScale(0.16 * U).setTint(0x7d8c86).setAlpha(0.85),
        this.add.text(cx, cy + th / 2 + 32 * U, `Necesitas ${g.need} estrellas`, { fontFamily: FONT, fontSize: Math.round(12 * U), fontStyle: '700', color: '#6f8a82' }).setOrigin(0.5));
      else {
        const dl = (fmt) => { playSfx(this, 'click', { volume: 0.5 }); downloadArt(g, fmt); track('download', { id: g.id + '_' + fmt }); showToast(this, `Descargando ${g.name} (${fmt === 'movil' ? 'celular' : 'escritorio'})…`); };
        const ly = cy + th / 2 + 34 * U;
        const l1 = link(cx - tw * 0.24, ly, 'Celular', () => dl('movil'));
        const l2 = link(cx + tw * 0.24, ly, 'Escritorio', () => dl('escritorio'));
        const sep = this.add.text(cx, ly, '·', { fontFamily: FONT, fontSize: Math.round(13 * U), color: '#5f7f77' }).setOrigin(0.5);
        parts.push(l1, sep, l2);
        // tocar la miniatura descarga el formato de este dispositivo
        const mine = IS_TOUCH() && Math.min(screen.width, screen.height) < 900 ? 'movil' : 'escritorio';
        im.setInteractive({ useHandCursor: true });
        im.on('pointerover', () => { frame.setStrokeStyle(3 * U, 0xffd27a); this.tweens.add({ targets: im, displayWidth: tw * 1.04, displayHeight: th * 1.04, duration: 140 }); });
        im.on('pointerout', () => { frame.setStrokeStyle(2 * U, 0xc9a46c); this.tweens.add({ targets: im, displayWidth: tw, displayHeight: th, duration: 140 }); });
        im.on('pointerup', () => dl(mine));
      }
      parts.forEach(o => { const a = o.alpha; o.setAlpha(0); this.tweens.add({ targets: o, alpha: a, duration: 320, delay: 80 + i * 60 }); });
      this.panel.push(...parts);
    });
    const by = y0 + 40 * U + rows * cellH;
    const hint = this.add.text(x, by + 8 * U, have < 9 ? 'Gana estrellas en cada nivel para desbloquear más arte' : '¡Desbloqueaste todo el arte!', { fontFamily: FONT, fontSize: Math.round(13 * U), color: '#9fbdb2' }).setOrigin(0.5);
    this.panel.push(hint);
    this.group = new ButtonGroup(this, [{ id: 'back', label: 'Volver' }], () => { if (this.hint) this.hint.setVisible(true); this.showMain(); }, this.btnOpts());
    this.group.layout(x, by + 46 * U, 0); this.group.intro(0);
    this.input.keyboard.once('keydown-ESC', () => { if (this.view === 'gallery') { if (this.hint) this.hint.setVisible(true); this.showMain(); } });
  }
  // Créditos según el diseño de la carpeta UI: "‹ Créditos" y la lista en dorado
  showCredits() {
    this.clearPanel(); this.view = 'credits';
    const U = this.U, x = this.colX, y0 = this.btnY - 6 * U;
    const people = [['Michael Orellana', 'Arte, ilustración y dirección'], ['Martín Pizarro', 'Arte y música'], ['Felipe Alvarado', 'Efectos de sonido']];
    this.group = new ButtonGroup(this, [{ id: 'back', label: '‹  Créditos' }], () => this.showOptions(), this.btnOpts());
    this.group.layout(x, y0, 0); this.group.intro(0);
    const gap = 30 * U;
    people.forEach(([n, r], i) => {
      const t = this.add.text(x, y0 + 46 * U + i * gap, `${n} · ${r}`, { fontFamily: FONT, fontSize: Math.round(16 * U), fontStyle: '700', color: GOLD })
        .setOrigin(0.5).setShadow(0, 2, '#000', 4).setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, duration: 380, delay: 80 + i * 70 });
      this.panel.push(t);
    });
    const esc = () => { if (this.view === 'credits') this.showOptions(); };
    this.input.keyboard.once('keydown-ESC', esc);
  }
  startLevel(i) {
    this.cameras.main.fadeOut(350, 0, 0, 0, (c, p) => { if (p === 1) this.scene.start('Game', { level: i, hard: HARD() }); });
  }
}

// =====================================================
class Game extends Phaser.Scene {
  constructor() { super('Game'); }
  create(data = {}) {
    this.zoomR = true;
    const L = this.L = LEVELS[this.levelIndex = data.level || 0];
    this.hard = !!data.hard; this.slot = slotOf(this.levelIndex, this.hard); this.maxAir = PHYS.airJumps;
    // Difícil: doble salto más débil y menos margen para saltar al borde (coyote)
    this.airVel = this.hard ? 800 : PHYS.airJumpVel; this.coyote = this.hard ? 50 : PHYS.coyoteMs;
    // la escena se reutiliza entre niveles: limpiar referencias del nivel anterior
    this.front = []; this.rayGroups = this.clouds = this.leaves = this.fireflies = this.sun = this.touchUI = null; this.rootDefs = [];
    this.state = 'play'; this.maquis = 0;
    track('start', { level: this.slot });
    // recorrido para el ranking: posición cada 1/4 s y dónde se tomó cada maqui (el servidor lo revisa)
    this.run = { token: null, trace: [], picks: [], next: 0, clock: 0 };
    if (PROD && this.slot < PUB * 2) { const run = this.run; Ranking.start(this.slot).then(t => { run.token = t; }).catch(() => {}); }
    this.registry.set('wantMusic', L.music); this.registry.set('wantAmb', L.amb);
    this.top = L.top === undefined ? null : L.top;   // niveles altos: la cámara sube con el pudú hasta aquí
    this.physics.world.setBounds(0, (this.top ?? 0) - 600, L.width, DEEP + 600 - (this.top ?? 0));
    this.physics.world.gravity.y = PHYS.gravity;

    // ---- Fondo: cielo + capas de parallax ----
    this.skyFill = this.add.graphics().setScrollFactor(0).setDepth(0);
    this.layers = L.bg.map(([k, f, drift], i) => {
      const ts = this.add.tileSprite(0, 0, 10, 10, k).setOrigin(0, 1).setScrollFactor(0).setDepth(1 + i);
      ts.tileScaleX = ts.tileScaleY = WORLD_H / 540;
      if (k === 'b2_clouds' && L.bg[0][0] !== 'b2_clouds') ts.setAlpha(0.8);
      return { ts, f, k, drift: drift || 0, off: 0 };
    });
    this.raysDepth = this.layers.findIndex(l => L.rays && l.k === L.rays.layer) + 0.6;
    if (L.bgTint) this.layers.forEach(l => l.ts.setTint(L.bgTint));
    this.veil = this.add.rectangle(0, 0, 10, 10, ({ night: 0x0a0c24, rain: 0x0c1c29 })[L.mood] || 0x06171a, ({ night: 0.18, rain: 0.3 })[L.mood] || 0.24)
      .setOrigin(0).setScrollFactor(0).setDepth(9);
    this.makeAmbient();
    this.fogs = []; this.fgDeep = [];
    if (L.top !== undefined) {
      // niveles altos en pantalla vertical: neblina que tapa el borde inferior del fondo al subir
      if (!this.textures.exists('lowMist')) {
        const t = this.textures.createCanvas('lowMist', 4, 256), c = t.getContext(), gr = c.createLinearGradient(0, 0, 0, 256);
        gr.addColorStop(0, 'rgba(150,182,190,0)'); gr.addColorStop(0.35, 'rgba(150,182,190,0.85)'); gr.addColorStop(1, 'rgba(120,152,160,1)');
        c.fillStyle = gr; c.fillRect(0, 0, 4, 256); t.refresh();
      }
      this.lowMist = this.add.image(0, 0, 'lowMist').setOrigin(0, 0).setScrollFactor(0).setDepth(8.5).setAlpha(0);
    }

    // ---- Mundo ----
    this.solids = this.physics.add.staticGroup();
    this.oneway = this.physics.add.staticGroup();
    this.hazards = this.physics.add.staticGroup();
    const body = (group, x, y, w, h) => { const r = this.add.rectangle(x, y, w, h).setOrigin(0).setVisible(false); group.add(r); r.body.updateFromGameObject(); return r; };
    const tint = o => { if (L.tint) o.setTint(L.tint); return o; };

    // Precipicios: el hueco se oscurece hacia abajo
    // (sombra con bordes difuminados en todas direcciones: sin el rectángulo visible entre bordes irregulares)
    if (!this.textures.exists('pitShade')) {
      // tamaños que no son potencia de 2: WebGL no repite la textura y no aparece una línea en el borde superior
      const mk = (key, TW, TH, alphaAt) => {
        const t = this.textures.createCanvas(key, TW, TH), c = t.getContext(), id = c.createImageData(TW, TH);
        for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
          const h = Math.min(1, Math.min(x, TW - 1 - x) / 40), i = (y * TW + x) * 4;
          id.data[i] = 1; id.data[i + 1] = 6; id.data[i + 2] = 8; id.data[i + 3] = Math.round(alphaAt(y) * h * h * (3 - 2 * h) * 255);
        }
        c.putImageData(id, 0, 0); t.refresh();
      };
      mk('pitShade', 126, 250, y => Math.pow(Math.min(1, Math.max(0, (y - 10) / 196)), 1.4));
      mk('pitDeep', 126, 6, () => 1);
    }
    L.ground.forEach(([, b], i) => {
      const nx = L.ground[i + 1]; if (!nx) return;
      const w = nx[0] - b + 160;
      this.add.image(b - 80, GY - 10, 'pitShade').setOrigin(0).setDisplaySize(w, 520).setDepth(10);
      this.add.image(b - 80, GY + 506, 'pitDeep').setOrigin(0).setDisplaySize(w, DEEP).setDepth(10);
    });

    // Suelo: tramo central repetible + bordes con su forma natural
    const EL = 129, ER = 125, TOP = 6, GRASS = 20, GH = 404;   // GRASS: briznas dibujadas sobre la superficie
    L.ground.forEach(([a, b]) => {
      const hasL = a > 0, hasR = b < L.width;
      const x0 = a + (hasL ? EL : 0), x1 = b - (hasR ? ER : 0);
      const y0 = GY - TOP - GRASS;
      tint(this.add.tileSprite(x0, y0, x1 - x0, GH, 'g_mid').setOrigin(0).setDepth(12));
      tint(this.add.tileSprite(x0, y0 + GH - 1, x1 - x0, DEEP - y0, 'g_mid_ext').setOrigin(0).setDepth(12));
      if (hasL) { tint(this.add.image(a, y0, 'g_edgeL').setOrigin(0).setDepth(12)); tint(this.add.tileSprite(a, y0 + GH - 1, EL, DEEP - y0, 'g_edgeL_ext').setOrigin(0).setDepth(12)); }
      if (hasR) { tint(this.add.image(x1, y0, 'g_edgeR').setOrigin(0).setDepth(12)); tint(this.add.tileSprite(x1, y0 + GH - 1, ER, DEEP - y0, 'g_edgeR_ext').setOrigin(0).setDepth(12)); }
      body(this.solids, a + 4, GY, b - a - 8, 260);
    });

    // Decoración detrás del pudú
    L.decor.forEach(([k, x]) => tint(this.add.image(x, GY + 10, k).setOrigin(0.5, 1).setScale(k === 'bush_s' ? 1.1 : 1.25).setDepth(11)));

    // Tocones (sólidos)
    L.stumps.forEach(([s, x]) => {
      const img = tint(this.add.image(x, GY + 8, 'stump').setOrigin(0.5, 1).setScale(s).setDepth(13));
      // el cuerpo cubre todo el ancho visible del tronco: el pudú choca justo con el borde dibujado
      const dw = img.displayWidth, top = img.y - img.displayHeight * 0.88;
      body(this.solids, x - dw * 0.43, top, dw * 0.84, GY - top + 10);
    });

    // Islas flotantes (se atraviesan desde abajo) con raíces colgantes
    this.roots = this.add.graphics().setDepth(13);
    this.rootDefs = [];
    L.islands.forEach(([x, y, w = 256]) => {
      this.islandArt(x, y, w).forEach(o => tint(o));
      this.platPlants(x, y, w - 26);
      body(this.oneway, x - (w - 40) / 2, y + 10, w - 40, 18);
      const nr = Math.round(6 * w / 256);
      for (let i = 0; i < nr; i++) this.rootDefs.push({ x: x - (w / 2 - 68) + i * ((w - 136) / Math.max(1, nr - 1)) + ((i * 13) % 9), y: y + 108 - Math.abs(i - (nr - 1) / 2) * 60 / nr, len: 30 + ((i * 37) % 45), ph: i * 1.3 });
    });
    // Columnas que salen del precipicio
    L.pillars.forEach(([x, y]) => {
      tint(this.add.image(x, y - 3, 'pillar').setOrigin(0.5, 0).setDepth(14));
      this.platPlants(x, y, 118);
      tint(this.add.tileSprite(x, y + 376, 133, DEEP - y, 'pillar_ext').setOrigin(0.5, 0).setDepth(14));
      body(this.oneway, x - 54, y + 12, 108, 18);
    });
    // Bloques flotantes pequeños (sólidos)
    L.blocks.forEach(([k, x, y]) => {
      tint(this.add.image(x, y, 'block_' + k).setOrigin(0.5, 0).setDepth(14));
      this.platPlants(x, y, 110);
      body(this.oneway, x - 52, y + 8, 104, 18);   // se atraviesan desde abajo: sin golpes de cabeza
    });
    this.oneway.getChildren().forEach(r => { const c = r.body.checkCollision; c.down = c.left = c.right = false; });

    // Plataformas móviles (isla): cuerpo inamovible que se desplaza; el pudú se mueve con ella al estar encima
    this.movers = this.physics.add.group({ allowGravity: false, immovable: true });
    this.moverList = (L.movers || []).map(([x, y, ax, ay, ms, w = 256], i) => {
      const parts = this.islandArt(x, y, w).map(o => tint(o)), img = parts[0];
      parts.forEach(o => { o.dx0 = o.x - x; });
      const r = this.add.rectangle(x, y + 19, w - 40, 18).setVisible(false);
      this.movers.add(r);
      r.body.setAllowGravity(false).setImmovable(true);
      const c = r.body.checkCollision; c.down = c.left = c.right = false;
      return { r, img, parts, x, y, ax, ay, ms: this.hard ? ms * 0.7 : ms, ph: i * 1.7, plants: this.platPlants(x, y, w - 26) };
    });
    // Bloques que se desmoronan: tiemblan al pisarlos, caen y reaparecen
    this.crumbles = this.physics.add.staticGroup();
    (L.crumbles || []).forEach(([k, x, y]) => {
      const img = tint(this.add.image(x, y, 'block_' + k).setOrigin(0.5, 0).setDepth(14)).setTint(L.tint ? (L.mood === 'rain' ? 0xbcc6ce : 0xb9a7c9) : 0xe0c9a6);
      const r = body(this.crumbles, x - 52, y + 8, 104, 18);
      const c = r.body.checkCollision; c.down = c.left = c.right = false;
      r.crumb = { img, x, y, state: 'idle' };
    });

    // Espinas
    const spikes = L.spikes.slice();
    if (this.hard) {
      // maquis cerca del suelo: nunca poner una espina debajo
      const low = []; if (L.maquis) L.maquis((x, y, n, dx = 60) => { for (let i = 0; i < n; i++) if (y > GY - 120) low.push(x + i * dx); },
        (x, y, n, dx = 55, h = 90) => { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5; if (y - Math.sin(t * Math.PI) * h > GY - 120) low.push(x + i * dx); } });
      (L.maquiPts || []).forEach(([x, y]) => { if (y > GY - 120) low.push(x); });
      const busy = [...L.spikes.map(s => s[1]), ...L.stumps.map(s => s[1]), ...(L.decor || []).filter(d => d[0] === 'bush_big').map(d => d[1]), ...low];
      let last = -9999;
      for (const [a, b] of L.ground) for (let x = a + 260; x < b - 260; x += 60) {
        if (x < 700 || Math.abs(x - L.goal) < 500 || x - last < 900) continue;
        if (busy.every(bx => Math.abs(bx - x) > 320)) { spikes.push([['spikes_a', 'spikes_b', 'spike_c'][spikes.length % 3], x]); last = x; }
      }
    }
    this.spikesAll = spikes;
    L.ground.forEach(([a, b]) => this.scatterPlants(a, b));   // después de las espinas: la vegetación las respeta
    this.frontPlants();
    // Espinas: arbustos de ramas secas. Un halo cálido que respira y un leve temblor avisan que pinchan
    const THORN = { spikes_a: 'thorn_b', spikes_b: 'thorn_a', spike_c: 'thorn_c', spike_d: 'thorn_c' };
    spikes.forEach(([k, x, sy = GY], i) => {
      const halo = this.add.image(x, sy - 14, 'glow').setScale(0.62, 0.34).setDepth(12.9).setTint(0xff6a3d).setAlpha(0.13);
      this.tweens.add({ targets: halo, alpha: 0.26, duration: 1100 + (i % 3) * 170, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: (i * 380) % 1000 });
      const img = this.add.image(x, sy + 8, THORN[k] || 'thorn_a').setOrigin(0.5, 1).setDepth(sy === GY ? 13 : 14.6).setFlipX(k === 'spike_d');
      if (L.tint) img.setTint(L.mood === 'rain' ? 0xd2d8dc : 0xd6b9e0);
      const shiver = () => this.tweens.add({ targets: img, angle: { from: -1.3, to: 1.3 }, duration: 80, yoyo: true, repeat: 2, ease: 'Sine.inOut', onComplete: () => img.setAngle(0) });
      this.time.addEvent({ delay: 2800 + (i * 733) % 1800, startAt: (i * 977) % 2400, loop: true, callback: shiver });
      const w = img.displayWidth * 0.62, top = img.y - img.displayHeight * 0.6;
      body(this.hazards, x - w / 2, top, w, img.displayHeight * 0.5);
    });

    // Maquis
    this.maquiGroup = this.physics.add.staticGroup(); this.maquiTotal = 0;
    const pts = [];
    const row = (x, y, n, dx = 60) => { for (let i = 0; i < n; i++) pts.push([x + i * dx, y]); };
    const arc = (x, y, n, dx = 55, h = 90) => { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5; pts.push([x + i * dx, y - Math.sin(t * Math.PI) * h]); } };
    if (L.maquis) L.maquis(row, arc);
    if (L.maquiPts) pts.push(...L.maquiPts);
    pts.forEach(([x, y]) => {
      const halo = this.add.image(x, y, 'glow').setScale(0.3).setDepth(14.5).setBlendMode('ADD').setTint(0xa86bff).setAlpha(0.42);
      this.tweens.add({ targets: halo, alpha: 0.7, scale: 0.36, duration: 1300 + (x % 500), yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      const m = this.add.image(x, y, 'maqui').setScale(0.5).setDepth(15);
      m.halo = halo;
      this.maquiGroup.add(m); m.body.setSize(32, 32);
      this.tweens.add({ targets: [m, halo], y: y - 6, duration: 900 + (x % 300), yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      this.maquiTotal++;
    });

    // Río en el fondo de los precipicios
    if (L.river) {
      const g = this.add.graphics().setDepth(10.5);
      L.ground.forEach(([, b], i) => {
        const nx = L.ground[i + 1]; if (!nx) return;
        const a = b - 40, w = nx[0] - b + 80, wy = GY + 175;
        g.fillStyle(0x24485a, 0.92).fillRect(a, wy, w, DEEP - wy);
        g.fillStyle(0x6f9fb6, 0.5).fillRect(a, wy, w, 5);
        g.fillStyle(0x9cc3d4, 0.25).fillRect(a, wy + 12, w, 3);
      });
    }
    // Crecida: el agua sube de a poco desde el fondo (después del primer movimiento) hasta un máximo bajo la meseta final
    this.flood = null;
    if (L.flood) {
      const fl = L.flood;
      makeWaterTextures(this);
      this.flood = { y: fl.start, rise: fl.rise * (this.hard ? 1.15 : 1), wait: fl.delay ?? 2500, max: fl.max ?? -Infinity };
      this.waterBody = this.add.tileSprite(0, 0, 8, 8, 'waterBody').setOrigin(0, 0).setScrollFactor(0).setDepth(22);
      this.waterTop = this.add.tileSprite(0, 0, 8, 48, 'waterTop').setOrigin(0, 0).setScrollFactor(0).setDepth(22.1);
      this.waterTop2 = this.add.tileSprite(0, 0, 8, 48, 'waterTop').setOrigin(0, 0).setScrollFactor(0).setDepth(22.05).setAlpha(0.55).setFlipX(true);
      this.floodEdge = this.add.image(0, 0, 'floodEdgeV').setOrigin(0, 1).setScrollFactor(0).setDepth(48).setAlpha(0);
      // ondas de lluvia y hojas flotando en la superficie
      this.ripples = this.add.particles(0, 0, 'ripple', { x: { onEmit: () => this.cameras.main.scrollX + Math.random() * this.vw }, y: { onEmit: () => this.flood.y + 6 + Math.random() * 16 },
        scaleX: { start: 0.3, end: 1.5 }, scaleY: { start: 0.3, end: 1.2 }, alpha: { start: 0.45, end: 0 }, lifespan: 750, frequency: 55, quantity: 1 }).setDepth(22.2);
      this.debris = this.add.particles(0, 0, 'leaf', { x: { onEmit: () => this.cameras.main.scrollX + Math.random() * this.vw }, y: { onEmit: () => this.flood.y + 10 },
        speedX: { min: -40, max: -12 }, speedY: { min: -4, max: 4 }, rotate: { min: 0, max: 360 }, lifespan: 3200, scale: { min: 0.7, max: 1.1 },
        alpha: { start: 0.85, end: 0 }, tint: 0x6f7f5c, frequency: 420 }).setDepth(22.15);
      this.events.once('shutdown', () => this.sound.removeByKey('river'));
      if (WaterFX && this.renderer.type === Phaser.WEBGL) {
        if (!this.renderer.pipelines.postPipelineClasses.has('WaterFX')) this.renderer.pipelines.addPostPipeline('WaterFX', WaterFX);
        this.cameras.main.setPostPipeline('WaterFX');
        this.waterFX = this.cameras.main.getPostPipeline('WaterFX');
      }
    }
    // Viento en contra: [desde, hasta, cuánto frena en el aire (px/s), ms con ráfaga, ms en calma]
    this.winds = (L.wind || []).map(([a, b, push, on = 2000, off = 1500], i) => {
      const y0 = (this.top ?? 0) + 40, streaks = this.add.particles(0, 0, 'drop', {
        x: { min: a, max: b + 400 }, y: { min: y0, max: GY - 10 }, rotate: 96, speedX: { min: -1250, max: -850 }, speedY: { min: 30, max: 90 },
        lifespan: 800, scaleX: 1.3, scaleY: { min: 1.8, max: 3 }, alpha: { start: 0.7, end: 0 }, tint: 0xf2f7fa, frequency: 14, quantity: 3, emitting: false,
      }).setDepth(16.5);
      const leaves = this.add.particles(0, 0, 'leaf', {
        x: { min: a + 100, max: b + 400 }, y: { min: y0 + 100, max: GY - 30 }, speedX: { min: -760, max: -480 }, speedY: { min: -60, max: 80 },
        rotate: { start: 0, end: 720 }, lifespan: 1400, scale: { min: 0.8, max: 1.3 }, alpha: { start: 0.9, end: 0.2 }, frequency: 120, emitting: false,
        tint: L.mood === 'rain' ? 0x9fb0a0 : 0xffffff,
      }).setDepth(16.6);
      return { a, b, push, on, off, ph: i * 700, streaks, leaves, active: false };
    });

    // Meta
    const gx = L.goal, gy = L.goalY ?? GY;
    tint(this.add.image(gx, gy + 10, 'bush_big').setOrigin(0.5, 1).setScale(1.9).setDepth(13));
    // Maqui dorado: la meta / checkpoint final, con luz cálida que late
    const glow = this.add.image(gx, gy - 170, 'glow').setScale(1.1).setAlpha(0.55).setBlendMode('ADD').setTint(0xffd27a).setDepth(14);
    this.tweens.add({ targets: glow, scale: 1.35, alpha: 0.3, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.add.particles(gx, gy - 170, 'dot', { speed: { min: 10, max: 40 }, lifespan: 1600, scale: { start: 0.6, end: 0 }, alpha: { start: 0.9, end: 0 },
      tint: [0xffe7a3, 0xffd27a], frequency: 160, blendMode: 'ADD' }).setDepth(15);
    const gm = this.add.image(gx, gy - 170, 'maqui_gold').setScale(0.62).setDepth(15);
    this.tweens.add({ targets: gm, y: gm.y - 12, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.goal = this.add.zone(gx, gy - 150, 120, 320); this.physics.add.existing(this.goal, true);

    // Pudú
    const p = this.player = this.physics.add.sprite(120, GY - 120, 'pudu', 6).setScale(0.9).setDepth(20);
    p.setVisible(false);
    // el dibujo del pudú va aparte: puede estirarse, aplastarse, inclinarse y girar sin cambiar la caja de colisión
    const pv = this.pv = this.add.sprite(p.x, p.y, 'pudu', 6).setOrigin(0.5, 200 / 208).setScale(0.9).setDepth(20);
    if (L.playerTint) pv.setTint(L.playerTint);
    this.sq = { x: 1, y: 1 }; this.tilt = 0; this.airVy = 0;
    this.events.on('postupdate', this.syncPudu, this);
    this.events.once('shutdown', () => this.events.off('postupdate', this.syncPudu, this));
    p.body.setSize(62, 138).setOffset((177 - 62) / 2, 200 - 138);
    p.body.setMaxVelocity(PHYS.maxRun, PHYS.maxFall);
    p.setCollideWorldBounds(true); pv.play('idle');
    this.physics.add.collider(p, this.solids);
    this.physics.add.collider(p, this.oneway);
    // las plataformas móviles no usan el colisionador de Arcade: rideMover posa y arrastra al pudú cada cuadro
    this.physics.add.collider(p, this.crumbles, (pl, r) => { if (pl.body.blocked.down || pl.body.touching.down) this.crumble(r); });
    this.physics.add.overlap(p, this.hazards, () => this.die());
    this.physics.add.overlap(p, this.maquiGroup, (pl, m) => this.collect(m));
    this.physics.add.overlap(p, this.goal, () => this.win());

    if (DEPTH_FX) this.makeDepth();
    // Primer plano: plantas oscuras que pasan delante (profundidad)
    // Primer plano: helechos y arbustos desenfocados (sin bordes rectos). Se evita que tapen espinas:
    // un objeto con scrollFactor 1.3 se ve sobre la espina cuando x ≈ hx + 0.3·(hx − 640).
    const fgTint = L.mood === 'day' ? 0xffffff : L.mood === 'rain' ? 0xaebccb : 0x9a90d8;
    const covers = x => (this.spikesAll || L.spikes).some(([, hx]) => Math.abs(x - hx - 0.3 * (hx - 640)) < 360);
    this.front = [];

    // Partículas
    this.dust = this.add.particles(0, 0, 'dot', { speed: { min: 30, max: 120 }, angle: { min: 200, max: 340 }, lifespan: 380, scale: { start: 0.9, end: 0 }, alpha: { start: 0.6, end: 0 }, tint: 0xcfe6da, gravityY: 300, emitting: false }).setDepth(19);
    this.sparkle = this.add.particles(0, 0, 'dot', { speed: { min: 60, max: 180 }, lifespan: 450, scale: { start: 1, end: 0 }, tint: [0x9fd0ff, 0xffffff, 0x5a6fd6], emitting: false }).setDepth(21);
    this.ring = this.add.ellipse(0, 0, 90, 26).setStrokeStyle(3, 0xcfe6da, 1).setAlpha(0).setDepth(19);

    // HUD (a escala de UI: mismo tamaño real en escritorio y celular)
    const U = this.U = uiK(this);
    this.hudPlate = this.add.nineslice(0, 0, 'pill', null, 150 * PILL, 63 * PILL, 48 * PILL, 48 * PILL, 0, 0).setOrigin(0, 0.5).setScale(0.62 * U / PILL).setScrollFactor(0).setDepth(49).setAlpha(0.85);
    this.hudIcon = this.add.image(0, 0, 'maqui').setScrollFactor(0).setScale(0.34 * U).setDepth(50);
    this.hud = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: Math.round(UIT.hud * U), fontStyle: '700', color: CREAM })
      .setOrigin(0, 0.5).setScrollFactor(0).setDepth(50).setShadow(0, 2, '#000', 5);
    this.pauseBtn = this.add.container(0, 0).setScrollFactor(0).setDepth(50);
    const pb = this.add.circle(0, 0, 19, 0x0b1d1f, 0.7).setStrokeStyle(1.5, 0xc9a46c, 0.85);
    const bars = this.add.graphics(); bars.fillStyle(0xe6d3b1, 1).fillRoundedRect(-6, -7, 4, 14, 1.5).fillRoundedRect(2, -7, 4, 14, 1.5);
    this.pauseBtn.add([pb, bars]).setScale(U).setSize(48, 48).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.openOverlay('pause'));
    if (IS_TOUCH() && !STANDALONE()) this.fsBtn = makeFsButton(this, U);
    if (IS_TOUCH()) {
      this.rotBtn = makeRotateButton(this, U);
      // primeras veces en vertical: el botón late y explica para qué sirve
      const n = +(store('rpr-rot-hint') || 0);
      if (PORTRAIT() && n < 3) {
        store('rpr-rot-hint', String(n + 1));
        this.rotTip = this.add.text(0, 0, 'Juega en horizontal', { fontFamily: FONT, fontSize: Math.round(13 * U), fontStyle: '700', color: '#0b1d1f', backgroundColor: '#e6d3b1', padding: { x: 8 * U, y: 4 * U } })
          .setOrigin(1, 0).setScrollFactor(0).setDepth(51).setAlpha(0);   // a la izquierda del botón
        this.tweens.add({ targets: this.rotTip, alpha: 1, duration: 250, delay: 900, hold: 3600, yoyo: true, onComplete: () => { this.rotTip.destroy(); this.rotTip = null; } });
        this.tweens.add({ targets: this.rotBtn, scale: U * 1.18, duration: 380, delay: 900, yoyo: true, repeat: 3, ease: 'Sine.inOut' });
      }
      // en vertical la barra superior es angosta: el botón va en una segunda fila, bajo el de pantalla completa
      this.placeRot = () => {
        const { W } = view(this), m = 18 * U, cy = m + 18 * U, b = this.rotBtn;
        b.refresh();
        if (PORTRAIT()) b.setPosition(W - m - 18 * U - (this.fsBtn ? 50 : 0) * U, cy + 48 * U);
        else b.setPosition(W - m - 18 * U - (this.fsBtn ? 100 : 50) * U, cy);
        if (this.rotTip) this.rotTip.setPosition(b.x - 26 * U, b.y - 12 * U);
      };
      this.placeRot();
    }
    this.elapsed = 0; this.started = false;   // el cronómetro parte con el primer movimiento del jugador
    this.startHint = this.add.text(0, 0, 'Muévete para empezar', { fontFamily: FONT, fontSize: Math.round(13 * U), fontStyle: '700', color: '#cfe0d6' })
      .setOrigin(0.5, 0).setScrollFactor(0).setDepth(50).setShadow(0, 2, '#000', 4);
    this.tweens.add({ targets: this.startHint, alpha: 0.45, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.timerTxt = this.add.text(0, 0, '0:00.0', { fontFamily: FONT, fontSize: Math.round(UIT.hud * U), fontStyle: '700', color: CREAM })
      .setOrigin(0.5).setScrollFactor(0).setDepth(50).setShadow(0, 2, '#000', 5);
    this.modeTxt = this.hard ? this.add.text(0, 0, 'Modo difícil', { fontFamily: FONT, fontSize: Math.round(12 * U), fontStyle: '800', color: '#ffb08f' })
      .setOrigin(0.5, 0).setScrollFactor(0).setDepth(50).setShadow(0, 2, '#000', 4) : null;
    this.timerPlate = this.add.nineslice(0, 0, 'pill', null, 170 * PILL, 63 * PILL, 48 * PILL, 48 * PILL, 0, 0).setScale(0.62 * U / PILL).setScrollFactor(0).setDepth(49).setAlpha(0.85);
    this.levelCard = this.add.text(0, 0, L.name, { fontFamily: FONT, fontSize: Math.round(18 * U), fontStyle: '700', color: '#f3ead8' })
      .setOrigin(0.5).setScrollFactor(0).setDepth(50).setShadow(0, 2, '#000', 8).setAlpha(0);
    this.tweens.add({ targets: this.levelCard, alpha: 1, duration: 500, delay: 300, hold: 1800, yoyo: true });
    this.updateHud();

    // Entrada
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = this.input.keyboard.addKeys({ left: K.LEFT, right: K.RIGHT, a: K.A, d: K.D, up: K.UP, w: K.W, space: K.SPACE, z: K.Z });
    ['ESC', 'P'].forEach(c => this.input.keyboard.on('keydown-' + c, () => this.openOverlay('pause')));
    this.input.keyboard.on('keydown-M', () => toggleMute(this));
    this.touch = { left: false, right: false, jump: false };
    if (this.sys.game.device.input.touch) this.makeTouchControls();

    this.lastGrounded = -1000; this.lastJumpPress = -1000; this.jumpHeld = false; this.wasGrounded = true; this.stepT = 0;
    this.airJumpsLeft = this.maxAir;
    const onResume = () => this.input.keyboard.resetKeys();
    this.events.on('resume', onResume); this.events.once('shutdown', () => this.events.off('resume', onResume));

    const cam = this.cameras.main;
    cam.fadeIn(350, 0, 0, 0);
    this.layout();
    this.followCam(true);
    onResize(this, () => this.layout());
    startMusic(this, L.music, L.amb);
  }

  // ---- Vegetación orgánica sobre el suelo: grupos irregulares de pastos, helechos y arbustos del tileset,
  // con escala, giro y tono variados. Algunos quedan delante del pudú para dar profundidad. Se evitan espinas y meta.
  // Vegetación del suelo, en dos pasadas con semilla propia por tramo (cada tramo es distinto):
  // 1) un borde de pasto irregular que rompe la línea recta del terreno;
  // 2) racimos variados (matas, helechos, arbustos) con tamaño, giro, espejo y tono al azar.
  // Delante del pudú solo matas bajas, y nunca sobre espinas ni la meta.
  scatterPlants(a, b) {
    const L = this.L, rnd = new Phaser.Math.RandomDataGenerator([L.name + a]);
    const near = (x, d) => (this.spikesAll || L.spikes).some(([, hx, hy = GY]) => hy === GY && Math.abs(x - hx) < d) || Math.abs(x - L.goal) < d + 30;
    const avoid = x => near(x, 110) || L.stumps.some(([, sx]) => Math.abs(x - sx) < 70);
    const frontTint = L.tint ? (L.mood === 'rain' ? 0x7f8f9e : 0x7d78b8) : 0xb9cbc4;
    const mul = (c1, c2) => ((((c1 >> 16) & 255) * ((c2 >> 16) & 255) / 255) << 16) | ((((c1 >> 8) & 255) * ((c2 >> 8) & 255) / 255) << 8) | ((c1 & 255) * (c2 & 255) / 255);
    const shades = [0xffffff, 0xe8f1de, 0xd6e6d6, 0xc6d8cc, 0xf0f2d6, 0xdfe9dc];
    const put = (k, x, sc, front, sway) => {
      const img = this.add.image(x, GY + rnd.between(7, 16), k).setOrigin(0.5, 1).setScale(sc).setFlipX(rnd.frac() < 0.5)
        .setAngle(rnd.realInRange(-5, 5)).setDepth(front ? 22 : rnd.frac() < 0.5 ? 12.5 : 12.4);
      if (front) img.setTint(frontTint);
      else { const sh = rnd.pick(shades); img.setTint(L.tint ? mul(L.tint, sh) : sh); }
      if (sway) this.tweens.add({ targets: img, angle: img.angle + rnd.realInRange(1.5, 3), duration: rnd.between(1800, 3400), yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: rnd.between(0, 1500) });
      return img;
    };
    const tuft = () => rnd.pick(['tuft_a', 'tuft_b', 'tuft_c']);
    // 1) borde de pasto: matas pequeñas a intervalos irregulares, con algunos claros
    for (let x = a + rnd.between(10, 40); x < b - 14; x += VEG ? rnd.between(10, 28) : rnd.between(16, 46)) {
      if (rnd.frac() < (VEG ? 0.06 : 0.12)) { x += rnd.between(40, 110); continue; }   // claros naturales
      if (near(x, 60)) continue;
      const front = rnd.frac() < 0.18 && !near(x, 110);
      put(tuft(), x, rnd.realInRange(0.8, front ? 1.3 : 1.75), front, rnd.frac() < 0.3);
    }
    // 2) racimos
    const pick = () => { const r = rnd.frac(); return r < 0.34 ? tuft() : r < 0.56 ? 'fern' : r < 0.72 ? 'bush_s' : r < 0.86 ? 'soft_bush' : 'bush_big'; };
    let x = a + rnd.between(30, 120);
    while (x < b - 50) {
      const n = VEG ? rnd.between(3, 8) : rnd.between(2, 6);
      for (let i = 0; i < n && x < b - 50; i++) {
        if (!avoid(x)) {
          const k = pick(), big = k === 'bush_big' || k === 'fern' || k === 'soft_bush';
          const sc = k.startsWith('tuft') ? rnd.realInRange(1.3, 2.2) : big ? rnd.realInRange(0.6, 1.1) : rnd.realInRange(0.8, 1.3);
          const front = k.startsWith('tuft') ? rnd.frac() < 0.3 : rnd.frac() < 0.08;
          put(k, x, sc, front, k.startsWith('tuft') || k === 'fern');
        }
        x += VEG ? rnd.between(14, 40) : rnd.between(18, 58);
      }
      x += VEG ? rnd.between(20, 80) : rnd.between(40, 150);
    }
    // vista previa ?veg: una capa de follaje alto detrás, para dar volumen al borde del terreno
    if (VEG) for (let x = a + rnd.between(40, 140); x < b - 60; x += rnd.between(90, 220)) {
      if (avoid(x)) continue;
      const k = rnd.pick(['fern', 'bush_big', 'soft_bush', 'fern', 'bush_s']);
      put(k, x, k === 'bush_s' ? rnd.realInRange(1.1, 1.5) : rnd.realInRange(0.85, 1.3), false, k === 'fern').setDepth(12.2).setY(GY + rnd.between(14, 26));
    }
  }

  // Primer plano sobre el pudú: helechos y arbustos oscuros algo desenfocados que nacen delante del borde del terreno
  // y lo tapan en parte al pasar. Espaciados de forma irregular; nunca delante de espinas, tocones ni la meta.
  frontPlants() {
    // Nacen en la línea del suelo (no sobre la cara de tierra) y todo su ancho queda sobre terreno firme:
    // nunca asoman flotando sobre un precipicio. Tono oscuro del bosque, sin manchas negras desenfocadas.
    const L = this.L, rnd = new Phaser.Math.RandomDataGenerator([L.name + 'front']);
    const dark = L.mood === 'night' ? 0x4a4a7e : L.mood === 'rain' ? 0x4a5e6a : 0x3f5f56;
    const bad = x => (this.spikesAll || L.spikes).some(([, hx]) => Math.abs(x - hx) < 170) || L.stumps.some(([, sx]) => Math.abs(x - sx) < 130)
      || Math.abs(x - L.goal) < 260 || x < 380;
    const firm = (x, half) => L.ground.some(([a, b]) => x - half > a + 70 && x + half < b - 70);
    for (let x = rnd.between(500, 900); x < L.width - 200; x += rnd.between(420, 980)) {
      const n = rnd.frac() < 0.45 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const k = rnd.pick(['fern', 'soft_fern', 'fern']);
        const sc = rnd.realInRange(1.35, 1.8), px = x + i * rnd.between(60, 110), half = 69 * sc;
        if (bad(px) || !firm(px, half)) continue;
        const img = this.add.image(px, GY + rnd.between(10, 16), k).setOrigin(0.5, 1).setScale(sc)
          .setFlipX(rnd.frac() < 0.5).setDepth(23).setTint(dark);
        this.tweens.add({ targets: img, angle: rnd.realInRange(-2.5, 2.5), duration: rnd.between(2200, 3600), yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      }
    }
  }

  // Vegetación sobre plataformas flotantes: rompe el borde recto y asienta al pudú.
  // Detrás: helecho y matas; delante: matas bajas solo en los bordes (nunca tapan donde se pisa).
  platPlants(x, y, w) {
    const L = this.L, rnd = new Phaser.Math.RandomDataGenerator([L.name + 'pp' + x + '_' + y]), out = [], half = w / 2;
    const frontTint = L.tint ? (L.mood === 'rain' ? 0x7f8f9e : 0x7d78b8) : 0xb9cbc4;
    const tuft = () => rnd.pick(['tuft_a', 'tuft_b', 'tuft_c']);
    const add = (k, dx, sc, front) => {
      const dy = rnd.between(7, 12);
      const img = this.add.image(x + dx, y + dy, k).setOrigin(0.5, 1).setScale(sc).setFlipX(rnd.frac() < 0.5)
        .setAngle(rnd.realInRange(-5, 5)).setDepth(front ? 21 : 14.5);
      if (front) img.setTint(frontTint); else if (L.tint) img.setTint(L.tint); else if (rnd.frac() < 0.5) img.setTint(rnd.pick([0xdfe9dc, 0xc6d8cf]));
      this.tweens.add({ targets: img, angle: img.angle + rnd.realInRange(1.5, 3), duration: rnd.between(1800, 3200), yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      out.push({ img, dx, dy });
    };
    const side = rnd.frac() < 0.5 ? -1 : 1;
    if (w > 180) { add('fern', side * half * rnd.realInRange(0.5, 0.7), rnd.realInRange(0.5, 0.62), false); add('bush_s', -side * half * rnd.realInRange(0.55, 0.75), rnd.realInRange(0.6, 0.75), false); }
    else add(rnd.frac() < 0.5 ? 'fern' : 'bush_s', side * half * 0.5, w > 115 ? 0.42 : 0.38, false);
    for (let i = 0, n = w > 180 ? 4 : 2; i < n; i++) add(tuft(), rnd.realInRange(-half * 0.85, half * 0.85), rnd.realInRange(1.1, 1.6), false);
    add(tuft(), -half * rnd.realInRange(0.72, 0.92), rnd.realInRange(1.1, 1.45), true);
    add(tuft(), half * rnd.realInRange(0.72, 0.92), rnd.realInRange(1.1, 1.45), true);
    return out;
  }

  // Isla ancha: imagen pre-armada con tramos del centro de la isla (tools/islas_anchas.py), dos variantes por ancho
  islandArt(x, y, w, depth = 14) {
    const key = w > 260 ? islKey(x, w) : 'island';
    return [this.add.image(x, y - ISL_TOP, this.textures.exists(key) ? key : 'island').setOrigin(0.5, 0).setDepth(depth)];
  }

  // Textura de neblina: manchas suaves repetibles en horizontal (se genera una vez)
  fogTexture() {
    if (this.textures.exists('fog')) return;
    const W = 1024, H = 256, c = this.textures.createCanvas('fog', W, H), g = c.getContext();
    const rnd = new Phaser.Math.RandomDataGenerator(['niebla']);
    for (let i = 0; i < 70; i++) {
      const x = rnd.between(0, W), y = rnd.realInRange(H * 0.35, H * 0.8), r = rnd.realInRange(60, 170), a = rnd.realInRange(0.05, 0.14);
      for (const dx of [-W, 0, W]) {
        const gr = g.createRadialGradient(x + dx, y, 0, x + dx, y, r);
        gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.ellipse(x + dx, y, r * 1.8, r * 0.55, 0, 0, Math.PI * 2); g.fill();
      }
    }
    // se desvanece arriba y abajo para no dejar bordes rectos
    const fade = g.createLinearGradient(0, 0, 0, H);
    fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(0.06, 'rgba(0,0,0,1)'); fade.addColorStop(0.32, 'rgba(0,0,0,0)'); fade.addColorStop(0.72, 'rgba(0,0,0,0)'); fade.addColorStop(0.94, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = fade; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
    c.refresh();
  }
  // Profundidad: neblina entre capas del fondo + vegetación oscura y desenfocada en primer plano
  makeDepth() {
    const L = this.L, night = L.mood === 'night';
    this.fogTexture();
    const rain = L.mood === 'rain', col = night ? 0x8d93d6 : rain ? 0xc9d5de : L.tint ? 0xb6b9e0 : 0xcfe4df;
    // [profundidad, factor de parallax, deriva, alto relativo, posición vertical (0 arriba – 1 abajo), alfa]
    [[2.5, 0.06, 4, 0.5, 0.52, 0.75], [3.5, 0.14, 7, 0.45, 0.64, 0.65], [4.5, 0.24, 10, 0.42, 0.74, 0.55]]
      .forEach(([d, f, drift, h, y, a]) => {
        const ts = this.add.tileSprite(0, 0, 10, 10, 'fog').setOrigin(0, 0.5).setScrollFactor(0).setDepth(d).setTint(col).setAlpha(night ? a * 0.8 : rain ? Math.min(0.95, a * 1.25) : a);
        this.fogs.push({ ts, f, drift, h, y, off: Math.random() * 1000 });
      });
    // Primer plano: siluetas desenfocadas (ya vienen difuminadas) que pasan más rápido que el juego.
    // Nunca sobre las espinas: se calcula dónde se verá cada pieza cuando la espina esté en pantalla.
    const s = 1.35, rnd = new Phaser.Math.RandomDataGenerator([L.name + 'fg']);
    // posición en pantalla equivalente: un objeto con parallax s está sobre hx cuando x ≈ hx + (s−1)(hx − 640)
    const at = hx => hx + (s - 1) * (hx - 640);
    const maquiX = (this.maquiGroup ? this.maquiGroup.getChildren() : []).map(m => m.x);
    const covers = (x, half, tall) => L.spikes.some(([, hx]) => Math.abs(x - at(hx)) < half + 160) || Math.abs(x - at(L.goal)) < half + 260
      || (tall && maquiX.some(mx => Math.abs(x - at(mx)) < half + 40));
    const dark = night ? 0x141634 : rain ? 0x101b23 : 0x0c1a1b;
    const add = (k, x, sc, yo, flip, a) => {
      const img = this.add.image(x, 0, k).setOrigin(0.5, 1).setScale(sc).setFlipX(flip).setScrollFactor(s, 1).setDepth(30).setTint(dark).setAlpha(a);
      img.yo = yo; img.sc0 = sc; this.fgDeep.push(img); return img;
    };
    // Siluetas del bosque nocturno (recortadas y desenfocadas): enredaderas que cuelgan arriba,
    // tocón y matorral abajo, y troncos delgados (solo en pantalla horizontal). Se alternan y nunca se repiten seguidas.
    // Siluetas del bosque nocturno (recortadas y desenfocadas): troncos que salen de la neblina (solo en horizontal)
    // y enredaderas que cuelgan arriba, en dos variantes. Huecos largos e irregulares para que no se note la repetición;
    // si en un hueco no caben los troncos (espinas, maquis o meta cerca) se deja vacío en vez de repetir la enredadera.
    const seq = ['fgx_trees', 'fgx_vine', 'fgx_trees', 'fgx_vine2'];
    let slot = rnd.between(0, 3), x = rnd.between(2100, 2700);   // nunca encima de la salida
    while (x < L.width + 400) {
      const k = seq[slot++ % seq.length];
      let px = null;
      if (k === 'fgx_trees') { for (const dx of [0, 200, -200, 400, -400, 600]) if (!covers(x + dx, 120, false)) { px = x + dx; break; } }
      else if (Math.abs(x - at(L.goal)) > 500) px = x;
      if (px !== null) {
        const vine = k !== 'fgx_trees';
        const img = add(k, px, 1, 0, rnd.frac() < 0.5, vine ? 0.95 : 0.96);
        img.kind = k; img.sc0 = vine ? rnd.realInRange(1.15, 1.7) : rnd.realInRange(0.85, 1.1);
        img.drop = vine ? rnd.between(-40, 6) : 0;
        if (vine) img.setOrigin(0.5, 0);
      }
      x += rnd.between(1700, 2900);
    }
    // sombra suave en el borde inferior que une todo
    if (!this.textures.exists('ovl_bottom')) {
      const t = this.textures.createCanvas('ovl_bottom', 4, 256), g = t.getContext(), gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, 'rgba(2,8,9,0)'); gr.addColorStop(0.25, 'rgba(2,8,9,0)'); gr.addColorStop(1, 'rgba(2,8,9,0.6)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256); t.refresh();
    }
    this.fgShade = this.add.image(0, 0, 'ovl_bottom').setOrigin(0, 1).setScrollFactor(0).setDepth(29);
  }

  // ---- Ambiente: luz entre montañas, aves, hojas / luciérnagas, rayos ----
  makeAmbient() {
    const L = this.L;
    this.ambient = [];
    if (L.mood === 'day') {
      // Haces de luz que salen por detrás de la montaña (luz direccional, no radial)
      this.peaks = L.rays.peaks; const rd = this.raysDepth;
      this.rayGroups = this.peaks.map((pk, pi) => {
        const flip = !!(L.rays.flips || [])[pi], bo = L.rays.boost || 1, ox = flip ? 1 - 0.109 : 0.109;
        const a = this.add.image(0, 0, 'rays_a').setOrigin(ox, 1).setFlipX(flip).setScrollFactor(0).setDepth(rd).setBlendMode('ADD').setAlpha(0.4 * bo);
        const b = this.add.image(0, 0, 'rays_b').setOrigin(ox, 1).setFlipX(flip).setScrollFactor(0).setDepth(rd).setBlendMode('ADD').setAlpha(0.25 * bo);
        const core = this.add.image(0, 0, 'glow').setScrollFactor(0).setDepth(rd - 0.05).setBlendMode('ADD').setAlpha(0.22).setScale(1.4, 0.8);
        const sw = flip ? -1 : 1;
        this.tweens.add({ targets: a, angle: { from: -2 * sw, to: 2 * sw }, duration: 9000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        this.tweens.add({ targets: b, angle: { from: 3 * sw, to: -2 * sw }, duration: 12000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        this.tweens.add({ targets: a, alpha: Math.min(1, 0.6 * bo), duration: 3400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        return [a, b, core];
      });
      const flare = () => {
        if (!this.rayGroups) return;
        this.rayGroups.forEach(g => this.tweens.add({ targets: g[1], alpha: 0.6, duration: 1400, yoyo: true, ease: 'Sine.inOut' }));
        this.time.delayedCall(Phaser.Math.Between(6500, 10000), flare);
      };
      this.time.delayedCall(2500, flare);
      this.time.addEvent({ delay: 400, callback: () => this.spawnFlock(), callbackScope: this });
      this.time.addEvent({ delay: 9000, loop: true, callback: () => this.spawnFlock() });
      this.leaves = this.add.particles(0, 0, 'leaf', {
        x: { min: 0, max: 1700 }, y: -20, lifespan: 9000, speedY: { min: 30, max: 60 }, speedX: { min: -50, max: -15 },
        rotate: { start: 0, end: 540 }, alpha: { start: 0.85, end: 0.2 }, scale: { min: 0.7, max: 1.2 }, frequency: 900,
      }).setScrollFactor(0).setDepth(16);
    } else if (L.mood === 'rain') {
      this.makeRain();
    } else {
      const rays = this.layers.find(l => l.k === 'w2_rays');
      if (rays) { rays.ts.setBlendMode('ADD'); this.tweens.add({ targets: rays.ts, alpha: 0.45, duration: 4000, yoyo: true, repeat: -1, ease: 'Sine.inOut' }); }
      this.fireflies = this.add.particles(0, 0, 'dot', {
        x: { min: 0, max: 1700 }, y: { min: 0, max: 1500 }, lifespan: 4500, speedX: { min: -12, max: 12 }, speedY: { min: -12, max: 8 },
        scale: { start: 0.25, end: 0.6 }, alpha: { start: 0, end: 1, ease: 'Sine.inOut' }, tint: [0xd7f59a, 0xfff2a8, 0x9fe8ff], frequency: 140, blendMode: 'ADD',
      }).setScrollFactor(0).setDepth(16);
    }
  }
  // Lluvia: dos capas de gotas (detrás del terreno y delante del pudú), salpicaduras en el suelo y relámpagos lejanos
  makeRain() {
    const vw = () => this.vw || 1280, vh = () => this.vh || 720, rot = 9, vx = -230;
    const layer = (depth, sc, alpha, freq, speed) => this.add.particles(0, 0, 'drop', {
      x: { onEmit: () => Phaser.Math.Between(-120, vw() + 260) }, y: -60,
      lifespan: { onEmit: () => (vh() + 160) / speed * 1000 }, speedY: { min: speed * 0.92, max: speed * 1.08 }, speedX: vx * speed / 1400,
      rotate: rot, scaleX: sc, scaleY: { min: sc * 0.7, max: sc * 1.2 }, alpha, frequency: freq, quantity: 2,
    }).setScrollFactor(0).setDepth(depth);
    this.rainBack = layer(9.4, 0.8, { min: 0.22, max: 0.38 }, 12, 1200);
    this.rainFront = layer(31, 1.35, { min: 0.3, max: 0.5 }, 30, 1650);
    // salpicaduras: solo sobre suelo visible
    const onGround = () => {
      const cam = this.cameras.main, z = cam.zoom || 1, x0 = cam.scrollX, x1 = x0 + vw();
      for (let i = 0; i < 6; i++) { const x = Phaser.Math.Between(x0, x1); if (this.L.ground.some(([a, b]) => x > a + 20 && x < b - 20)) return x; }
      return -999;
    };
    this.splash = this.add.particles(0, 0, 'dot', {
      x: { onEmit: onGround }, y: GY - 4, lifespan: 320, speedY: { min: -170, max: -70 }, speedX: { min: -70, max: 50 }, gravityY: 900,
      scale: { start: 0.38, end: 0.12 }, alpha: { start: 0.55, end: 0 }, tint: 0xdbe7ee, frequency: 22, quantity: 2,
    }).setDepth(16);
    // relámpago lejano: el cielo se aclara un instante (sin tapar el juego)
    this.flash = this.add.rectangle(0, 0, 4000, 4000, 0xdfeaf2, 0).setOrigin(0).setScrollFactor(0).setDepth(9.3).setBlendMode('ADD');
    const bolt = () => {
      if (!this.scene.isActive() || this.state === 'won') return;
      this.tweens.chain({ targets: this.flash, tweens: [
        { alpha: 0.28, duration: 70 }, { alpha: 0.06, duration: 110 }, { alpha: 0.22, duration: 60 }, { alpha: 0, duration: 700, ease: 'Sine.out' }] });
      this.time.delayedCall(Phaser.Math.Between(13000, 26000), bolt);
    };
    this.time.delayedCall(Phaser.Math.Between(6000, 10000), bolt);
  }
  spawnFlock() {
    if (!this.scene.isActive() || this.state === 'won') return;
    const W = this.vw; const top = this.layerTop || 0;
    const dir = Math.random() < 0.5 ? 1 : -1, n = Phaser.Math.Between(3, 6);
    const y0 = top + Phaser.Math.Between(70, 220) * (this.layerScale || 1), speed = Phaser.Math.Between(55, 95), sc = Phaser.Math.FloatBetween(0.6, 1);
    for (let i = 0; i < n; i++) {
      const b = this.add.image(dir > 0 ? -40 - i * 34 : W + 40 + i * 34, y0 + ((i * 17) % 40) - 20, 'bird0')
        .setScrollFactor(0).setDepth(2.5).setScale(sc * (0.8 + (i % 3) * 0.12)).setAlpha(0.75).setFlipX(dir < 0);
      const flap = this.time.addEvent({ delay: 140 + i * 9, loop: true, callback: () => b.setTexture(b.texture.key === 'bird0' ? 'bird1' : 'bird0') });
      this.tweens.add({ targets: b, x: dir > 0 ? W + 80 : -80, y: b.y - Phaser.Math.Between(10, 40), duration: (W + 200 + i * 34) / speed * 1000,
        onComplete: () => { flap.remove(); b.destroy(); } });
    }
  }

  // Si el equipo no alcanza ~40 fps a alta resolución, se baja la resolución de a poco (nunca bajo 1×)
  watchFps(dt) {
    if (this.state !== 'play' || RES() <= 1) return;
    this.fpsT = (this.fpsT || 0) + dt; this.fpsN = (this.fpsN || 0) + 1;
    if (this.fpsT < 3000) return;
    const fps = this.fpsN / (this.fpsT / 1000); this.fpsT = this.fpsN = 0;
    if (fps < 40) {
      window.RPR_RCAP = Math.max(1, RES() - 0.25);
      const sz = computeSize(); window.RPR_SIZE = sz; this.scale.setGameSize(sz.W, sz.H);
    }
  }
  crumble(r) {
    const c = r.crumb; if (c.state !== 'idle') return;
    c.state = 'shake';
    playSfx(this, SFX.step, { volume: 0.5, rate: 0.7 });
    this.tweens.add({ targets: c.img, x: c.x + 3, duration: 45, yoyo: true, repeat: this.hard ? 3 : 6, ease: 'Sine.inOut', onComplete: () => {
      c.state = 'gone'; r.body.enable = false;
      this.tweens.add({ targets: c.img, y: c.y + 70, alpha: 0, angle: Phaser.Math.Between(-12, 12), duration: 420, ease: 'Quad.in' });
      this.time.delayedCall(this.hard ? 3600 : 2600, () => {
        c.img.setPosition(c.x, c.y - 10).setAngle(0);
        this.tweens.add({ targets: c.img, y: c.y, alpha: 1, duration: 350, ease: 'Back.out', onComplete: () => { r.body.enable = true; c.state = 'idle'; } });
      });
    } });
  }
  rideMover() {
    const p = this.player, b = p.body, prevB = this.prevBottom === undefined ? b.bottom : this.prevBottom;
    if (!this.moverList || this.state !== 'play' || b.velocity.y < -60) return false;
    for (const m of this.moverList) {
      const r = m.r.body;
      if (b.right <= r.left + 6 || b.left >= r.right - 6) continue;
      const standing = b.bottom > r.top - 12 && b.bottom < r.top + 16;
      // cayendo rápido puede cruzar la superficie entre un cuadro y otro: se detecta por dónde estaban sus patas antes
      const crossing = b.velocity.y >= 0 && prevB <= r.top - (m.dy || 0) + 6 && b.bottom >= r.top - 12;
      if (standing || crossing) {
        // la plataforma lleva al pudú: lo posa en su superficie y le suma el desplazamiento de la isla en este cuadro
        const d = r.top - b.bottom, dx = m.dx || 0;
        // se mueve el sprite y el cuerpo, y también sus posiciones previas: si no, Arcade vuelve a sumar el salto al sprite (iba al doble de rápido)
        p.y += d; b.y += d; b.prev.y += d; b.prevFrame.y += d;
        p.x += dx; b.x += dx; b.prev.x += dx; b.prevFrame.x += dx;
        b.velocity.y = r.velocity.y;
        return true;
      }
    }
    return false;
  }
  moveMovers(time, dt) {
    if (!this.moverList || !this.moverList.length) return;
    const s = Math.max(dt, 1) / 1000;
    for (const m of this.moverList) {
      // la imagen se dibuja donde quedó el cuerpo tras la física (igual que el pudú): sin desfase ni temblor
      const bx = m.r.body.center.x, by = m.r.body.center.y - 19;
      m.parts.forEach(o => o.setPosition(bx + o.dx0, by - ISL_TOP)); m.plants.forEach(q => q.img.setPosition(bx + q.dx, by + q.dy));
      const a = (time / m.ms) * Math.PI * 2 + m.ph;
      const tx = m.x + m.ax * Math.sin(a), ty = m.y + m.ay * Math.sin(a);
      const b = m.r.body;
      m.dx = m.px === undefined ? 0 : b.x - m.px; m.dy = m.py === undefined ? 0 : b.y - m.py; m.px = b.x; m.py = b.y;
      b.setVelocity((tx - b.center.x) / s, (ty + 19 - b.center.y) / s);
    }
  }
  // Dibujo del pudú: sigue al cuerpo físico ya actualizado (postupdate) y suma la animación procedural
  syncPudu(time, dt) {
    const p = this.player, pv = this.pv, b = p.body; if (!pv || !pv.active) return;
    const k = 1 - Math.pow(0.82, (dt || 16.7) / 16.7);          // vuelta suave a la forma normal
    this.sq.x += (1 - this.sq.x) * k; this.sq.y += (1 - this.sq.y) * k;
    const idle = this.state === 'play' && pv.anims.currentAnim && pv.anims.currentAnim.key === 'idle';
    const breath = idle ? 1 + Math.sin(time / 1000 * 2.6) * 0.014 : 1;
    pv.setScale(0.9 * this.sq.x * (2 - breath), 0.9 * this.sq.y * breath);
    if (this.state === 'dead') { pv.setPosition(p.x, b.bottom); return; }
    pv.setPosition(p.x, b.bottom).setFlipX(p.flipX);
    pv.setAngle(this.tilt);
  }

  // Ráfagas: se avisan medio segundo antes con líneas tenues; durante la ráfaga, líneas densas y hojas
  updateWind(time) {
    for (const z of this.winds || []) {
      const T = z.on + z.off, t = (time + z.ph) % T;
      z.active = t < z.on;
      const warn = t > T - 550;
      z.streaks.emitting = z.active || warn; z.streaks.frequency = z.active ? 16 : 70;
      z.leaves.emitting = z.active;
    }
  }
  updateFlood(time, dt) {
    const f = this.flood, p = this.player, cam = this.cameras.main, W = this.vw, H = this.vh;
    if (this.state === 'play' && this.started) {
      if (f.wait > 0) f.wait -= dt; else f.y = Math.max(f.max, f.y - f.rise * Math.min(dt, 100) / 1000);
      if (p.body.bottom > f.y + 26) this.die();
    }
    // agua: cuerpo pintado + borde con oleaje que se desplaza (dos capas en sentidos opuestos)
    const t = time / 1000, sy = f.y - this.camY;
    const vis = sy < H + 40;
    [this.waterBody, this.waterTop, this.waterTop2].forEach(o => o.setVisible(vis));
    this.ripples.emitting = vis; this.debris.emitting = vis;
    if (vis) {
      const bh = Math.max(8, H - sy); this.waterBody.setPosition(0, sy + 22).setSize(W, bh); this.waterBody.tileScaleY = Math.max(1, bh / 512);
      this.waterBody.tilePositionX = cam.scrollX * 0.9 + t * 14; this.waterBody.tilePositionY = Math.sin(t * 0.6) * 6;
      this.waterTop.setPosition(0, sy - 14 + Math.sin(t * 1.4) * 2).setSize(W, 48); this.waterTop.tilePositionX = cam.scrollX + t * 26;
      this.waterTop2.setPosition(0, sy - 8 + Math.sin(t * 1.1 + 1) * 2).setSize(W, 48); this.waterTop2.tilePositionX = cam.scrollX * 1.02 - t * 18;
    }
    if (this.waterFX) {
      const fx = Array.isArray(this.waterFX) ? this.waterFX[0] : this.waterFX;
      fx.t = t; fx.water = vis ? (sy + 16) / H : 2;
      if (this.touchUI) fx.ex = Object.values(this.touchUI).map(c => [c.x * RES(), c.y * RES(), c.r * 1.5 * RES()]);
    }
    // aviso: el borde de abajo se tiñe cuando el agua está cerca o fuera de la vista, y el río suena más
    const dist = f.y - p.body.bottom;
    const danger = this.state === 'play' ? Phaser.Math.Clamp(1 - (dist - 60) / 380, 0, 1) : 0;
    this.floodEdge.setPosition(0, H).setDisplaySize(W, H * 0.22).setAlpha((vis ? 0.45 : 0.9) * danger);
    if (!this.registry.get('muted') && this.started) {
      let snd = this.sound.get('river');
      if (!snd) { snd = this.sound.add('river', { loop: true, volume: 0 }); snd.play(); }
      snd.setVolume(this.state === 'play' ? 0.1 + danger * 0.5 : 0);
    }
  }
  // Cámara: zoom R con origen arriba-izquierda; todo se trabaja en coordenadas lógicas (vw × vh).
  get vw() { return view(this).W; }
  get vh() { return view(this).H; }
  // Seguimiento manual (equivale al follow anterior: pudú algo a la izquierda, zona muerta de 80 px, suavizado 0.12)
  followCam(snap, dt = 16.7) {
    const cam = this.cameras.main, R = RES(), vw = this.vw, p = this.player;
    if (!p) return;
    const fx = p.x + 140, mid = cam.scrollX + vw / 2;
    let target = cam.scrollX;
    if (snap) target = fx - vw / 2;
    else if (fx < mid - 40) target = fx + 40 - vw / 2;
    else if (fx > mid + 40) target = fx - 40 - vw / 2;
    const k = snap ? 1 : 1 - Math.pow(1 - 0.12, dt / 16.7);
    let sx = cam.scrollX + (target - cam.scrollX) * k;
    sx = Phaser.Math.Clamp(sx, 0, Math.max(0, this.L.width - vw));
    cam.scrollX = Math.round(sx * R) / R;
    if (this.top !== null) {
      // niveles altos: zona muerta vertical (el pudú entre el 36 % y el 60 % del alto); nunca baja del encuadre normal
      const H = this.vh, sy = p.y - this.camY;
      let ty = this.camY;
      if (snap) ty = p.y - H * 0.58; else if (sy < H * 0.36) ty = p.y - H * 0.36; else if (sy > H * 0.6) ty = p.y - H * 0.6;
      // con agua subiendo: bajar la cámara lo justo para que se vea la superficie (sin dejar al pudú sobre el 30 % superior)
      if (this.flood) ty = Math.max(ty, Math.min(this.flood.y - H * 0.86, p.y - H * 0.3));
      const kk = snap ? 1 : 1 - Math.pow(1 - 0.1, dt / 16.7);
      this.camY = Phaser.Math.Clamp(this.camY + (ty - this.camY) * kk, this.top, this.baseCamY);
    }
    cam.scrollY = Math.round(this.camY * R) / R;
  }
  // cuánto subió la cámara respecto del encuadre normal (0 en niveles planos)
  get lift() { return this.top === null ? 0 : Math.max(0, this.baseCamY - this.camY); }
  layout() {
    const W = this.vw, H = this.vh;
    zoomCam(this);
    this.below = H > WORLD_H ? Math.min(300, (H - WORLD_H) * 0.45) : 0;
    const camY = this.baseCamY = WORLD_H + this.below - H;
    if (this.top === null || this.camY === undefined) this.camY = camY; else this.camY = Phaser.Math.Clamp(this.camY, this.top, camY);
    this.cameras.main.removeBounds();
    const baseY = this.baseY = H - this.below;  // borde inferior de las capas de fondo (en pantalla)
    // en pantallas verticales las capas crecen para cubrir todo el alto (sin franja vacía de cielo)
    const layerH = Math.max(WORLD_H, baseY);
    this.layerTop = baseY - layerH; this.layerScale = layerH / WORLD_H;
    this.layers.forEach(l => { l.ts.setPosition(0, baseY).setSize(W, layerH); l.ts.tileScaleX = l.ts.tileScaleY = layerH / 540; });
    (this.fogs || []).forEach(f => { const h = layerH * f.h; f.y0 = this.layerTop + layerH * f.y; f.ts.setPosition(0, f.y0).setSize(W, h); f.ts.tileScaleX = f.ts.tileScaleY = h / 256; });
    // los matorrales bajos nunca suben más allá de la línea del suelo (no tapan por dónde se corre)
    // el follaje bajo asoma solo hasta poco más abajo de la línea del suelo (no tapa por dónde se corre)
    (this.fgDeep || []).forEach(o => {
      if (!o.kind) return o.setY(camY + H + o.yo);
      if (o.kind !== 'fgx_trees') return o.setScale(o.sc0).setY(camY - 14 + o.drop);
      if (o.kind === 'fgx_trees') {
        if (W > H * 1.2) {   // horizontal: troncos de arriba abajo
          if (o.texture.key !== 'fgx_trees') o.setTexture('fgx_trees');
          o.setScale(Math.max(o.sc0, (H + 70) / 564)); return o.setY(camY + H + 24);
        }
        // vertical: troncos que nacen abajo y se pierden en la neblina hacia arriba (sin corte visible),
        // a la altura de la acción, no pegados al borde superior de la pantalla
        if (o.texture.key !== 'fgx_trees_p') o.setTexture('fgx_trees_p');
        const bottom = camY + H + 24;
        o.setScale(Phaser.Math.Clamp((bottom - (GY - 520)) / 584, 1, 1.8)); return o.setY(bottom);
      }
      // tocón y matorral: asoman como máximo ~150 px sobre el suelo y su base queda bajo el borde de la pantalla
      o.setScale(o.sc0);
      o.setY(Math.max(camY + H + 12, GY - 200 + o.displayHeight));
    });
    if (this.fgShade) {
      this.fgShade.setPosition(0, H + 2).setDisplaySize(W, Math.max(80, H - (GY - camY) + 60));
    }
    this.skyFill.clear();
    if (this.top !== null) this.skyFill.fillGradientStyle(this.L.sky[0], this.L.sky[0], this.L.sky[1], this.L.sky[1], 1).fillRect(0, 0, W, H);   // al subir, las capas bajan y se ve cielo
    else {
      if (this.L.skyFill) this.skyFill.fillGradientStyle(this.L.sky[0], this.L.sky[0], this.L.sky[1], this.L.sky[1], 1).fillRect(0, 0, W, baseY);
      this.skyFill.fillStyle(0x020606, 1).fillRect(0, baseY - 2, W, H);
    }
    this.veil.setSize(W, H);
    if (this.lowMist) this.lowMist.setPosition(0, baseY - 330).setDisplaySize(W, Math.max(0, H - baseY) + 340).setVisible(this.below > 0);
    this.raysScale = this.layerScale;
    if (this.leaves) this.leaves.setPosition(0, Math.max(0, this.layerTop - 40));
    const U = this.U, m = 18 * U, cy = m + 18 * U;
    this.hudPlate.setPosition(m - 6 * U, cy); this.hudPlate.setSize((this.hud.width + 52 * U) / (0.62 * U) * PILL, 63 * PILL);
    this.hudIcon.setPosition(m + 14 * U, cy); this.hud.setPosition(m + 30 * U, cy + 1);
    this.pauseBtn.setPosition(W - m - 18 * U, cy);
    if (this.fsBtn) this.fsBtn.setPosition(W - m - 18 * U - 50 * U, cy);
    if (this.rotBtn) this.placeRot();
    (this.front || []).forEach(o => o.setVisible(this.below === 0));
    this.levelCard.setPosition(W / 2, cy + 44 * U);
    this.timerTxt.setPosition(W / 2, cy + 1); this.timerPlate.setPosition(W / 2, cy);
    if (this.modeTxt) this.modeTxt.setPosition(W / 2, cy + 22 * this.U);
    if (this.startHint) this.startHint.setPosition(W / 2, cy + (this.modeTxt ? 40 : 24) * this.U);
    if (this.touchUI) {
      // zona de pulgares: izquierda = mover, derecha = saltar. En vertical van en la franja de tierra bajo el suelo
      const r = UIT.touch * U, rj = UIT.touchJump * U, mx = 22 * U + r;
      const y = this.below > r * 2.4 ? H - this.below * 0.5 : H - 22 * U - rj;
      this.touchUI.left.setPosition(mx, y); this.touchUI.right.setPosition(mx + r * 2 + 16 * U, y); this.touchUI.jump.setPosition(W - 22 * U - rj, y - (rj - r) * 0.5);
    }
  }

  // Controles táctiles con el lenguaje visual de la UI (disco oscuro + aro dorado + íconos crema).
  // Se leen por posición de cada dedo en cada frame: puedes deslizar de ◀ a ▶ sin levantar el pulgar.
  makeTouchControls() {
    this.input.addPointer(3);
    const U = this.U;
    const mk = (key, r, draw) => {
      const c = this.add.container(0, 0).setScrollFactor(0).setDepth(60);
      const disc = this.add.circle(0, 0, r, 0x0b1d1f, 0.55).setStrokeStyle(2 * U, 0xc9a46c, 0.75);
      const ic = this.add.graphics(); draw(ic, r);
      c.add([disc, ic]); c.r = r; c.key = key; c.disc = disc;
      return c;
    };
    const chevron = dir => (g, r) => {
      const a = r * 0.32; g.lineStyle(4 * U, 0xe6d3b1, 1);
      g.beginPath(); g.moveTo(-a * 0.5 * dir, -a); g.lineTo(a * 0.6 * dir, 0); g.lineTo(-a * 0.5 * dir, a); g.strokePath();
    };
    const up = (g, r) => {
      const a = r * 0.3; g.lineStyle(4 * U, 0xe6d3b1, 1);
      g.beginPath(); g.moveTo(-a, a * 0.35); g.lineTo(0, -a * 0.55); g.lineTo(a, a * 0.35); g.strokePath();
      g.beginPath(); g.moveTo(-a * 0.7, a * 0.95); g.lineTo(0, a * 0.2); g.lineTo(a * 0.7, a * 0.95); g.strokePath();
    };
    this.touchUI = { left: mk('left', UIT.touch * U, chevron(-1)), right: mk('right', UIT.touch * U, chevron(1)), jump: mk('jump', UIT.touchJump * U, up) };
  }
  pollTouch() {
    if (!this.touchUI) return;
    const ptrs = this.input.manager.pointers.filter(p => p.isDown);
    Object.values(this.touchUI).forEach(c => {
      const R = RES(), hit = ptrs.some(p => Phaser.Math.Distance.Between(p.x / R, p.y / R, c.x, c.y) < c.r * 1.35);
      if (hit !== this.touch[c.key]) {
        this.touch[c.key] = hit;
        c.disc.setFillStyle(hit ? 0x2a4f4a : 0x0b1d1f, hit ? 0.75 : 0.55);
        c.setScale(hit ? 0.94 : 1);
      }
    });
  }

  updateHud() { this.hud.setText(`${this.maquis} / ${this.maquiTotal}`); if (this.hudPlate) this.hudPlate.setSize((this.hud.width + 52 * this.U) / (0.62 * this.U) * PILL, 63 * PILL); }
  sampleRun(force) {
    const r = this.run, ms = r ? Math.round(r.clock) : 0;
    if (!r || (!force && ms < r.next) || r.trace.length >= 3990) return;
    r.trace.push([ms, Math.round(this.player.x), Math.round(this.player.y)]);
    r.next = ms + (ms < 240000 ? 250 : 1000);
  }
  collect(m) {
    if (!m.active) return;
    if (this.run) this.run.picks.push([Math.round(this.run.clock), Math.round(m.x), Math.round(m.y)]);
    this.sparkle.explode(10, m.x, m.y); if (m.halo) m.halo.destroy(); m.destroy();
    this.maquis++; this.updateHud();
    this.tweens.add({ targets: this.hudIcon, scale: 0.44 * this.U, duration: 90, yoyo: true });
    playSfx(this, 'click', { volume: 0.35, rate: 1.6 + Math.random() * 0.3 });
  }
  die() {
    if (this.state !== 'play') return;
    this.state = 'dead';
    track('death', { level: this.slot, x: Math.round(this.player.x) });
    playSfx(this, SFX.death, { volume: 0.8 });
    const p = this.player;
    p.setVelocity(-120 * (p.flipX ? -1 : 1), -600); p.body.checkCollision.none = true;
    const pv = this.pv;
    pv.setTint(0xff7a7a); pv.anims.stop(); pv.setFrame(ANIM.fall[0]);
    this.tweens.add({ targets: pv, angle: p.flipX ? 90 : -90, duration: 600 });
    this.cameras.main.shake(180, 0.006);
    this.time.delayedCall(900, () => this.openOverlay('dead'));
  }
  win() {
    if (this.state !== 'play') return;
    this.state = 'won';
    this.player.setVelocityX(0); this.pv.play('idle'); this.tilt = 0;
    if (this.registry.get('musicKey')) { this.sound.removeByKey(this.registry.get('musicKey')); this.registry.set('musicKey', null); }
    playSfx(this, 'bell', { volume: 0.7 });
    this.time.delayedCall(700, () => playSfx(this, 'm_win', { volume: 0.4 }));
    this.sparkle.explode(40, this.L.goal, (this.L.goalY ?? GY) - 170);
    let done = []; try { done = JSON.parse(store('rpr-done') || '[]'); } catch (e) {}
    if (!done.includes(this.levelIndex)) { done.push(this.levelIndex); store('rpr-done', JSON.stringify(done)); }
    const secs = Math.round(this.elapsed * 10) / 10;
    this.sampleRun(true);
    this.result = { level: this.levelIndex, slot: this.slot, hard: this.hard, maquis: this.maquis, total: this.maquiTotal, time: secs, score: calcScore(this.levelIndex, this.maquis, secs), run: this.run };
    this.result.record = Ranking.saveLocal(this.slot, this.result);
    const before = Stars.total();
    this.result.stars = starsFor(this.result);
    Stars.save(this.slot, this.result.stars);
    const after = Stars.total();
    track('win', { level: this.slot, t: secs, m: this.maquis, stars: this.result.stars });
    this.result.unlocked = GALLERY.filter(g => g.need > before && g.need <= after).map(g => g.name);
    this.time.delayedCall(900, () => this.openOverlay('win'));
  }
  openOverlay(mode) {
    if (mode === 'pause' && this.state !== 'play') return;
    if (this.scene.isActive('Overlay')) return;
    this.scene.launch('Overlay', { mode, maquis: this.maquis, total: this.maquiTotal, level: this.levelIndex, hard: this.hard, result: this.result });
    this.scene.pause();
  }

  update(time, dt) {
    this.moveMovers(time, dt);
    this.followCam(false, Math.min(dt, 50));
    this.watchFps(dt);
    const cam = this.cameras.main;
    const dts = this.game.loop.delta / 1000;
    for (const l of this.layers) { l.off += l.drift * dts; l.ts.tilePositionX = (cam.scrollX * l.f + l.off) / l.ts.tileScaleX; }
    for (const f of this.fogs || []) { f.off += f.drift * dts; f.ts.tilePositionX = (cam.scrollX * f.f + f.off) / f.ts.tileScaleX; }
    if (this.top !== null) {
      // al subir, el fondo lejano queda fijo y el follaje cercano se desvanece (el pudú queda sobre las copas);
      // mover las capas dejaría a la vista el borde recto de arriba de cada imagen. Lo de primer plano también se va.
      const lift = this.lift, n = this.layers.length;
      this.layers.forEach((l, i) => { if (i === n - 1) l.ts.setAlpha(1 - Phaser.Math.Clamp(lift / 320, 0, 1)); else if (i === n - 2) l.ts.setAlpha(1 - 0.45 * Phaser.Math.Clamp(lift / 600, 0, 1)); });
      const fade = Phaser.Math.Clamp(1 - lift / 260, 0, 1);
      if (this.lowMist) this.lowMist.setAlpha(Phaser.Math.Clamp(lift / 220, 0, 1));
      for (const o of this.fgDeep || []) { if (o.a0 === undefined) o.a0 = o.alpha; o.setAlpha(o.a0 * fade).setVisible(fade > 0.01); }
    }
    if (this.rayGroups) {
      const mount = this.layers.find(l => l.k === this.L.rays.layer).ts, k = mount.tileScaleX, W = this.vw, ry = this.L.rays.y;
      this.rayGroups.forEach((g, i) => {
        let tx = (this.peaks[i] - mount.tilePositionX) % 3840; if (tx < -400) tx += 3840;
        const sx = tx * k, sy = this.layerTop + ry * k;
        const vis = sx > -500 && sx < W + 500;
        g[0].setPosition(sx, sy).setVisible(vis).setScale(k * 0.95);
        if (!g[1].baseSet) { g[1].setScale(k * 0.9); g[1].baseSet = true; }
        g[1].setPosition(sx, sy).setVisible(vis);
        g[2].setPosition(sx, sy + 10).setVisible(vis);
      });
    }
    if (this.rootDefs.length) {
      const g = this.roots; g.clear(); g.lineStyle(3, this.L.tint ? (this.L.mood === 'rain' ? 0x25313a : 0x2a2340) : 0x2c2118, 0.9);
      const t = time / 1000;
      for (const r of this.rootDefs) {
        const sw = Math.sin(t * 1.3 + r.ph) * 5;
        const c = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(r.x, r.y), new Phaser.Math.Vector2(r.x + sw * 0.4, r.y + r.len * 0.5), new Phaser.Math.Vector2(r.x + sw, r.y + r.len));
        c.draw(g, 10);
      }
    }
    this.updateWind(time);
    if (this.flood) this.updateFlood(time, dt);
    if (this.state !== 'play') return;
    this.pollTouch();
    const p = this.player, b = p.body, k = this.keys, s = dt / 1000;
    const left = k.left.isDown || k.a.isDown || this.touch.left;
    const right = k.right.isDown || k.d.isDown || this.touch.right;
    const jumpDown = k.space.isDown || k.up.isDown || k.w.isDown || k.z.isDown || this.touch.jump;
    // el nivel (y el cronómetro) comienza cuando el jugador se mueve o salta por primera vez
    if (!this.started && (left || right || jumpDown)) {
      this.started = true;
      if (this.startHint) this.tweens.add({ targets: this.startHint, alpha: 0, y: this.startHint.y - 6, duration: 300, onComplete: () => { this.startHint.destroy(); this.startHint = null; } });
    }
    if (this.started) {
      this.elapsed += Math.min(dt, 100) / 1000;   // tope por si el navegador se congela un instante
      this.timerTxt.setText(fmtTime(this.elapsed));
      // reloj del recorrido: sigue al motor de física (el cronómetro del jugador ignora los tirones largos, la física no)
      if (this.run) this.run.clock += Math.min(dt, 250);
      this.sampleRun();
    }
    // solo "blocked": los overlaps (maquis, espinas, meta) también marcan "touching" y daban saltos infinitos
    // sobre una plataforma móvil el pudú queda pegado a su superficie (antes perdía el contacto
    // un cuadro sí y otro no al bajar la plataforma, y la animación "saltaba")
    const onMover = this.rideMover(), grounded = b.blocked.down || onMover;
    if (grounded) { this.lastGrounded = time; this.airJumpsLeft = this.maxAir; }
    if (jumpDown && !this.jumpHeld) this.lastJumpPress = time;

    const dir = (right ? 1 : 0) - (left ? 1 : 0);
    let vx = b.velocity.x;
    if (dir !== 0) {
      if (Math.sign(vx) !== dir) vx += dir * PHYS.decel * s;
      vx += dir * (grounded ? PHYS.accelGround : PHYS.accelAir) * s;
      p.setFlipX(dir < 0);
    } else if (grounded) { const d = PHYS.decel * s; vx = Math.abs(vx) <= d ? 0 : vx - Math.sign(vx) * d; }
    else vx *= 0.985;
    // ráfaga en contra: en el aire el pudú avanza más lento (y si no empuja, el viento lo devuelve)
    const w = !grounded && this.winds.find(z => z.active && p.x > z.a && p.x < z.b);
    if (w) {
      const cap = PHYS.maxRun + w.push;
      if (vx > cap) vx = Math.max(cap, vx - 1600 * s);
      if (dir === 0) vx += w.push * 2.2 * s;
    }
    b.setVelocityX(Phaser.Math.Clamp(vx, -PHYS.maxRun, PHYS.maxRun));

    if (time - this.lastJumpPress < PHYS.bufferMs && time - this.lastGrounded < this.coyote) {
      b.setVelocityY(-PHYS.jumpVel); this.lastJumpPress = -1000; this.lastGrounded = -1000;
      playSfx(this, SFX.jump, { volume: 0.55 });
      this.dust.explode(6, p.x, p.y + 88);
      this.sq.x = 0.84; this.sq.y = 1.14; this.pv.play('jump');
    } else if (jumpDown && !this.jumpHeld && !grounded && time - this.lastGrounded >= this.coyote && this.airJumpsLeft > 0) {
      this.airJumpsLeft--; b.setVelocityY(-this.airVel); this.lastJumpPress = -1000;
      playSfx(this, 'jump2', { volume: 0.5, rate: 1.2 });
      this.ring.setPosition(p.x, p.y + 70).setScale(0.3).setAlpha(0.9);
      this.tweens.add({ targets: this.ring, scale: 1.3, alpha: 0, duration: 320, ease: 'Cubic.out' });
      this.sparkle.explode(8, p.x, p.y + 60);
      this.sq.x = 0.86; this.sq.y = 1.1; this.pv.play('jump');
    }
    if (!jumpDown && this.jumpHeld && b.velocity.y < -200) b.setVelocityY(b.velocity.y * PHYS.jumpCut);
    this.jumpHeld = jumpDown;

    // aterrizaje real solo si estuvo en el aire un rato (evita polvo y sonido por micro-separaciones)
    if (grounded && !this.wasGrounded && time - (this.airSince || 0) > 120) {
      this.dust.explode(8, p.x, p.y + 90); playSfx(this, SFX.step, { volume: 0.5 });
      const f = Phaser.Math.Clamp(this.airVy / 1300, 0.25, 1);
      this.sq.x = 1 + 0.16 * f; this.sq.y = 1 - 0.2 * f;
    }
    if (!grounded) this.airVy = b.velocity.y;
    if (!grounded && this.wasGrounded) this.airSince = time;
    this.wasGrounded = grounded;
    // la animación de aire solo entra tras ~90 ms sin suelo o al saltar: correr por bordes y plataformas no parpadea
    const airAnim = !grounded && (b.velocity.y < -150 || time - this.lastGrounded > 90);

    const pv = this.pv, face = p.flipX ? -1 : 1;
    let tiltTo = 0;
    if (airAnim) {
      const vy = b.velocity.y; pv.anims.timeScale = 1;
      if (vy < -320) { if (!pv.anims.currentAnim || pv.anims.currentAnim.key !== 'jump') pv.play('jump'); }
      else pv.play(vy < 220 ? 'apex' : 'fall', true);
      tiltTo = Phaser.Math.Clamp(vy / 1300, -1, 1) * 9 * face;      // sube algo echado atrás, cae inclinado hacia adelante
    } else if (Math.abs(b.velocity.x) > 40) {
      pv.play('run', true);
      const sp = Math.abs(b.velocity.x) / PHYS.maxRun;
      pv.anims.timeScale = sp >= 0.8 ? 1 : sp >= 0.5 ? 0.75 : 0.6;   // 20 / 15 / 12 fps según la velocidad, siempre en pasos parejos
      tiltTo = 2.5 * face * sp;
      this.stepT -= dt;
      if (this.stepT <= 0) { playSfx(this, SFX.step, { volume: 0.22, rate: 0.9 + Math.random() * 0.2 }); this.stepT = 300; }
    } else { pv.anims.timeScale = 1; pv.play('idle', true); }
    this.tilt += (tiltTo - this.tilt) * (1 - Math.pow(0.8, dt / 16.7));

    this.prevBottom = b.bottom;
    if (p.y > WORLD_H + 220) this.die();
  }
}

// =====================================================
// Pausa / Derrota / Victoria: el juego se desenfoca, entra el follaje en parallax y aparece el cuadro de madera.
// Marco de ramas/pasto (1280×720) como nineslice: las esquinas y el grosor del borde se mantienen
// iguales en celular vertical u horizontal; solo se alargan los tramos rectos.
const FRAME_SLICE = { victory_frame: [96, 96, 80, 80], defeat_frame: [90, 90, 70, 70] };
function frameBoard(scene, key, innerH) {
  const { W, H } = view(scene), [l, r, t, b] = FRAME_SLICE[key];
  const k = Math.min(W * 0.96 / 1280, H * 0.94 / 720, 1.1);
  const dw = W * 0.96, dh = Math.min(H * 0.98, Math.max(innerH + (t + b) * k * 0.9, (t + b) * k * 1.6));
  return scene.add.nineslice(W / 2, H / 2, key, null, dw / k, dh / k, l, r, t, b).setScale(k);
}
class Overlay extends Phaser.Scene {
  constructor() { super('Overlay'); }
  create(data) {
    this.data_ = data; this.btnX = null; this.card = null; this.rankUI = []; this.rankForm = null;
    const { mode } = data;
    zoomCam(this);
    const { W, H } = view(this);
    const instant = !!data.instant, D = instant ? 0 : 1;
    const U = uiK(this);
    this.closing = false;
    const gameCam = this.scene.get('Game').cameras.main;
    this.gameCam = gameCam;
    if (gameCam.postFX) {
      this.blur = gameCam.postFX.addBlur(1, 2, 2, instant ? 1.6 : 0);
      if (!instant) this.tweens.add({ targets: this.blur, strength: 1.6, duration: 380, ease: 'Sine.out' });
    }
    this.events.once('shutdown', () => { if (this.blur && gameCam.postFX) gameCam.postFX.remove(this.blur); });
    // Especificación UI: Derrota #080202 80% + blur · Victoria #010813 80% + blur
    const tint = mode === 'dead' ? 0x080202 : mode === 'win' ? 0x010813 : 0x061214;
    const shadeA = mode === 'pause' ? 0.42 : 0.8;
    this.shade = this.add.rectangle(0, 0, W, H, tint, instant ? shadeA : 0).setOrigin(0);
    if (!instant) this.tweens.add({ targets: this.shade, fillAlpha: shadeA, duration: 300 });

    // Viñeta superior/inferior: evita franjas vacías y concentra la mirada en el cuadro
    const vk = 'ovl_vig_' + W + 'x' + H;
    if (!this.textures.exists(vk)) {
      const ct = this.textures.createCanvas(vk, W, H), c = ct.getContext();
      let g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(3,10,12,0.55)'); g.addColorStop(0.22, 'rgba(3,10,12,0)'); g.addColorStop(0.7, 'rgba(3,10,12,0)'); g.addColorStop(1, 'rgba(3,10,12,0.9)');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.45)');
      c.fillStyle = g; c.fillRect(0, 0, W, H); ct.refresh();
    }
    const vig = this.add.image(0, 0, vk).setOrigin(0).setAlpha(instant ? 1 : 0);
    if (!instant) this.tweens.add({ targets: vig, alpha: 1, duration: 300 });
    // Follaje en parallax: cada capa entra desde el costado con distinta distancia
    // Follaje: siempre cubre todo el alto; si es muy ancho para la pantalla se corre hacia afuera (máx. 40% por lado)
    const s = H / 760;
    const portrait = H > W;
    const defs = mode !== 'pause' ? [] : [ // [clave, lado, desplazamiento de entrada]
      ['fol_0398', -1, 90], ['fol_0401', 1, 90],
      ['fol_0397', -1, 170], ['fol_0400', 1, 170],
      ['fol_0396', -1, 280], ['fol_0399', 1, 280],
    ];
    this.foliage = defs.map(([k, side, off], i) => {
      const img = this.add.image(0, 0, k).setScale(s).setOrigin(side < 0 ? 0 : 1, 0);
      const extra = Math.max(0, img.displayWidth - W * (portrait ? 0.34 : 0.4));
      const x = side < 0 ? -extra : W + extra;
      img.setPosition(x + side * off * D * s, 0).setAlpha(instant ? 1 : 0);
      if (!instant) this.tweens.add({ targets: img, x, alpha: 1, duration: 520 + i * 40, delay: 60 * Math.floor(i / 2), ease: 'Cubic.out' });
      this.tweens.add({ targets: img, x: x + side * -6, duration: 2800 + i * 300, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: 700 });
      img.side = side; img.off = off * s;
      return img;
    });

    const cx = W / 2;
    let items = [], buttons;
    if (mode === 'win') {
      // Marco de ramas a pantalla; contenido en una columna, o en dos si la pantalla es baja (celular acostado)
      const next = data.level < PLAY - 1;
      const res = data.result || { level: data.level, maquis: data.maquis, total: data.total, time: 0, score: 0, stars: 1 };
      buttons = [...(next ? [{ id: 'next', label: 'Siguiente nivel' }] : []), { id: 'share', label: 'Compartir puntaje' }, { id: 'restart', label: 'Repetir nivel' }, { id: 'exit', label: 'Menú principal' }];
      const nb = buttons.length, gapB = UIT.btnGap * U;
      const infoH = 318 * U, btnsH = (nb - 1) * gapB + 22 * U;
      const twoCol = !portrait && infoH + 30 * U + btnsH > H * 0.84;
      this.btnGap = gapB;
      let ix, yTop;
      if (twoCol) {
        ix = W / 2 - W * 0.17; yTop = H / 2 - infoH / 2 + 8 * U;
        this.btnX = W / 2 + W * 0.2; this.btnY = H / 2 - (nb - 1) * gapB / 2;
      } else {
        ix = cx; yTop = H / 2 - (infoH + 30 * U + btnsH) / 2;
        this.btnX = cx; this.btnY = yTop + infoH + 30 * U;
      }
      // marco de ramas que envuelve el contenido (bordes con grosor constante, sin estirarse)
      this.board = frameBoard(this, 'victory_frame', twoCol ? H * 0.94 : infoH + 30 * U + btnsH + 10 * U);
      const ts = Math.min(0.55 * U, (twoCol ? W * 0.4 : W * 0.72) / 693) / HI;
      const title = this.add.image(ix, yTop + 40 * U, 'victoria_titulo').setScale(ts);
      // estrellas: tres maquis dorados que aparecen en secuencia
      const stars = [];
      for (let i = 0; i < 3; i++) {
        const on = i < (res.stars || 1), sx = ix + (i - 1) * 46 * U, sy = yTop + 104 * U - (i === 1 ? 6 * U : 0);
        const st = this.add.image(sx, sy, 'maqui_gold').setScale(on ? 0.01 : 0.17 * U);
        if (!on) st.setTint(0x2f3c40).setAlpha(0.7);
        else {
          const gl = this.add.image(sx, sy, 'glow').setTint(0xffd27a).setBlendMode('ADD').setAlpha(0).setScale(0.32 * U);
          this.tweens.add({ targets: gl, alpha: 0.75, duration: 500, delay: (650 + i * 260) * D });
          this.tweens.add({ targets: gl, alpha: 0.45, duration: 1600, yoyo: true, repeat: -1, delay: (1200 + i * 260) * D, ease: 'Sine.inOut' });
          st.setDepth(1);
        }
        if (on) this.tweens.add({ targets: st, scale: 0.19 * U, duration: 420, delay: (650 + i * 260) * D, ease: 'Back.out',
          onStart: () => playSfx(this, 'click', { volume: 0.5, rate: 1.1 + i * 0.15 }) });
        stars.push(st);
      }
      const stat = `${res.maquis} / ${res.total} maquis   ·   ${fmtTime(res.time)}`;
      const icon = this.add.image(0, yTop + 148 * U, 'maqui').setScale(0.3 * U);
      const done = this.add.text(0, yTop + 148 * U, stat, { fontFamily: FONT, fontSize: Math.round(17 * U), fontStyle: '700', color: CREAM }).setOrigin(0, 0.5).setShadow(0, 2, '#000', 6);
      const rowW = icon.displayWidth + 8 * U + done.width; icon.setX(ix - rowW / 2 + icon.displayWidth / 2); done.setX(icon.x + icon.displayWidth / 2 + 8 * U);
      const scoreTxt = this.add.text(ix, yTop + 184 * U, '0', { fontFamily: FONT, fontSize: Math.round(30 * U), fontStyle: '800', color: GOLD }).setOrigin(0.5).setShadow(0, 2, '#000', 6);
      const counter = { v: 0 };
      this.tweens.add({ targets: counter, v: res.score, duration: 1100, delay: 400 * D, ease: 'Cubic.out', onUpdate: () => scoreTxt.setText(Math.round(counter.v).toLocaleString('es-CL') + ' pts') });
      const subMsg = (res.unlocked && res.unlocked.length) ? `Desbloqueaste en Galería: ${res.unlocked.join(', ')}` : res.record ? '¡Nuevo récord personal!' : '';
      const sub = subMsg ? this.add.text(ix, yTop + 204 * U, subMsg, { fontFamily: FONT, fontSize: Math.round(14 * U), fontStyle: '700', color: res.unlocked && res.unlocked.length ? '#ffd27a' : '#cfe0d6', align: 'center', wordWrap: { width: (twoCol ? W * 0.44 : W * 0.8) } }).setOrigin(0.5, 0) : null;
      this.rankSlot = { x: ix, y: yTop + 268 * U, w: twoCol ? W * 0.4 : Math.min(W * 0.86, 520 * U) };
      this.time.delayedCall(1500 * D + 50, () => this.offerRanking(res));
      // la imagen para compartir se prepara antes, así el botón comparte dentro del mismo toque
      cardFile(this, res).then(f => { this.card = f; });
      items = [title, ...stars, icon, done, scoreTxt, sub].filter(Boolean);
      title.setAlpha(0).setScale(ts * 0.85);
      this.tweens.add({ targets: title, alpha: 1, scale: ts, duration: 520, ease: 'Back.out', delay: 200 * D });
      this.winRes = res;
    } else if (mode === 'dead') {
      const ts = Math.min(0.75 * U, W * 0.6 / 417) / HI;
      const title = this.add.image(cx, 0, 'defeat_title').setScale(ts).setDepth(1);
      items = [title];
      buttons = [{ id: 'restart', label: 'Volver a intentar' }, { id: 'exit', label: 'Menú principal' }];
      this.btnGap = UIT.btnGap * U;
      // título + botones centrados dentro del marco
      const th = title.displayHeight, span = th / 2 + 70 * U + this.btnGap + 22 * U;
      title.y = H / 2 - span / 2 + th / 2; this.btnY = title.y + 70 * U;
      this.board = frameBoard(this, 'defeat_frame', portrait ? Math.max(span + 150 * U, W * 0.62) : H * 0.94);
      const sx = title.scaleX; title.setAlpha(0).setScale(sx * 1.12, sx);
      this.tweens.add({ targets: title, alpha: 1, scaleX: sx, duration: 480, ease: 'Cubic.out', delay: 220 * D });
    } else {
      // Cuadro de madera a escala de UI: ~360 px reales de ancho, nunca más del 88% del ancho ni 62% del alto
      const bs = Math.min(430 * U / 606, W * 0.88 / 606, H * 0.66 / 480);
      this.board = this.add.image(cx, H / 2, 'board').setScale(bs / HI);
      const bh = this.board.displayHeight, top = this.board.y - bh / 2;
      let title;
      if (mode === 'pause') title = this.add.image(cx, top + bh * 0.27, 'pausa_title').setScale(bs * 0.82 / HI);
      else title = this.add.image(cx, top + bh * 0.27, 'perdiste_titulo').setScale(bs * 0.45);
      items = [title];
      buttons = mode === 'pause'
        ? [{ id: 'resume', label: 'Reanudar' }, { id: 'restart', label: 'Reiniciar' }, { id: 'sound', label: this.registry.get('muted') ? 'Sonido: no' : 'Sonido: sí' }, { id: 'exit', label: 'Menú principal' }]
        : [{ id: 'restart', label: 'Volver a intentar' }, { id: 'exit', label: 'Menú principal' }];
      // botones repartidos en el espacio bajo el título (sin hueco vacío al fondo del cuadro)
      const n = buttons.length, y0 = top + bh * 0.47, y1 = top + bh * 0.84;
      this.btnY = y0; this.btnGap = Math.min(UIT.btnGap * U, (y1 - y0) / Math.max(1, n - 1));
      // el título se "cierra" desde un espaciado más abierto
      const sx = title.scaleX; title.setAlpha(0).setScale(sx * 1.12, title.scaleY);
      this.tweens.add({ targets: title, alpha: 1, scaleX: sx, duration: 480, ease: 'Cubic.out', delay: 220 * D });
      if (mode === 'pause') {
        const back = () => this.close('resume');
        this.input.keyboard.once('keydown-ESC', back); this.input.keyboard.once('keydown-P', back);
      }
    }
    this.items = items;
    // el cuadro aparece y se asienta
    const bsx = this.board.scaleX, bsy = this.board.scaleY;
    if (!instant) {
      this.board.setAlpha(0).setScale(bsx * 0.94, bsy * 0.94); this.board.y += 18;
      this.tweens.add({ targets: this.board, alpha: 1, scaleX: bsx, scaleY: bsy, y: this.board.y - 18, duration: 460, ease: 'Back.out', delay: 120 });
      items.slice(1).forEach(o => { o.setAlpha(0); this.tweens.add({ targets: o, alpha: 1, duration: 360, delay: 380 }); });
    }
    this.group = new ButtonGroup(this, buttons, (id, b) => {
      if (id === 'sound') { toggleMute(this.scene.get('Game')); b.setLabel(this.registry.get('muted') ? 'Sonido: no' : 'Sonido: sí'); return; }
      if (id === 'share') return;
      this.close(id);
    }, { size: UIT.btn * U * (mode === 'pause' ? Math.min(1, this.board.scale * HI / (430 * U / 606)) : 1) });
    this.group.items.forEach(b => { if (b.id === 'sound' || b.id === 'share') b.keepOpen = true; });
    this.group.opts.immediate = id => {
      if (id !== 'share') return;
      if (shareCard(this.card, this.winRes)) track('share', { level: this.winRes.level }); else showToast(this, 'Preparando la imagen… intenta de nuevo');
    };
    this.group.layout(this.btnX || cx, this.btnY, this.btnGap);
    if (!instant) this.group.intro(300);
    onResize(this, () => { const d = { ...this.data_, instant: true }; this.scene.restart(d); });
  }
  // Ranking en la victoria: todos los jugadores entran. Con nombre guardado se envía solo;
  // si no, aparece el campo dentro del panel. El resultado queda visible con su puesto y un enlace al ranking.
  offerRanking(res) {
    if (!res || !res.score || this.closing) return;
    if (!PROD) return this.rankStatus('Versión de prueba: sin ranking');
    if (LEVELS[res.level].preview) return this.rankStatus('Nivel en vista previa: aún sin ranking');
    const { x, y } = this.rankSlot;
    const send = (name, form) => {
      if (form) { form.busy(true); form.msg('Guardando…'); } else this.rankStatus('Guardando en el ranking…');
      Ranking.submit({ level: res.slot ?? res.level, name, maquis: res.maquis, time: res.time, token: res.run && res.run.token, trace: res.run && res.run.trace, picks: res.run && res.run.picks }).then(r => {
        store('rpr-name', name);
        if (form) form.remove();
        if (this.closing || !this.scene.isActive()) return;
        track('rank', { level: res.slot ?? res.level });
        this.rankResult(r, name);
      }).catch(() => {
        if (form) { form.busy(false); form.msg('No se pudo guardar. Intenta de nuevo.'); return; }
        this.rankStatus('No se pudo guardar · tocar para reintentar', () => send(name));
      });
    };
    const name = Ranking.name();
    if (name) send(name);
    else this.rankForm = nameForm(this, x, y, { label: '', onSave: send });
  }
  clearRankUI() { (this.rankUI || []).forEach(o => o.destroy()); this.rankUI = []; }
  rankStatus(text, onTap) {
    this.clearRankUI();
    const U = uiK(this), { x, y } = this.rankSlot;
    const t = this.add.text(x, y, text, { fontFamily: FONT, fontSize: Math.round(15 * U), fontStyle: '700', color: '#cfe0d6' }).setOrigin(0.5);
    if (onTap) t.setInteractive({ useHandCursor: true }).on('pointerup', onTap);
    this.rankUI = [t];
  }
  // "Puesto 3 de 128" con medalla del color del tramo + enlace "Ver ranking"
  rankResult(r, name) {
    this.clearRankUI();
    const U = uiK(this), { x, y } = this.rankSlot, rank = r.rank, n = r.players || rank;
    const tier = rank === 1 ? 0xffd27a : rank === 2 ? 0xdfe6ea : rank === 3 ? 0xd9965f : null;
    const head = rank <= 3 ? '¡Estás en el podio!' : rank <= 10 ? '¡Entraste al top 10!' : rank <= 100 ? 'Estás en el top 100' : 'Quedaste en el ranking';
    const line = `${name} · puesto ${rank} de ${n} jugador${n === 1 ? '' : 'es'}` + (r.improved === false ? ' (tu mejor marca)' : '');
    const bg = this.add.nineslice(x, y + 2 * U, 'pill', null, 200 * PILL, 63 * PILL, 48 * PILL, 48 * PILL, 0, 0).setTint(0x0d2a2b).setAlpha(0);
    const t1 = this.add.text(x, y - 10 * U, head, { fontFamily: FONT, fontSize: Math.round(16 * U), fontStyle: '800', color: tier ? '#ffd27a' : GOLD }).setOrigin(0.5).setShadow(0, 2, '#000', 4);
    const t2 = this.add.text(x, y + 12 * U, line, { fontFamily: FONT, fontSize: Math.round(14 * U), fontStyle: '700', color: CREAM }).setOrigin(0.5);
    const link = this.add.text(x, y + 35 * U, 'Ver ranking  ›', { fontFamily: FONT, fontSize: Math.round(15 * U), fontStyle: '800', color: '#9fe3c4' }).setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    link.on('pointerover', () => link.setColor('#ffffff')).on('pointerout', () => link.setColor('#9fe3c4'))
      .on('pointerup', () => { playSfx(this, 'click', { volume: 0.5 }); this.close('ranking'); });
    const k = 0.62 * U; bg.setScale(k / PILL); bg.setSize((Math.max(t1.width, t2.width) + 48 * U) / k * PILL, 63 * PILL);
    const parts = [bg, t1, t2, link];
    if (tier) {
      const m = this.add.image(x - Math.max(t1.width, t2.width) / 2 - 22 * U, y, 'maqui_gold').setScale(0.12 * U).setTint(tier);
      const gl = this.add.image(m.x, m.y, 'glow').setTint(tier).setBlendMode('ADD').setScale(0.22 * U).setAlpha(0.6);
      parts.push(gl, m);
    }
    parts.forEach((o, i) => { const a = o === bg ? 0.85 : o.alpha; o.setAlpha(0); this.tweens.add({ targets: o, alpha: a, duration: 320, delay: i * 50 }); });
    this.tweens.add({ targets: t1, scale: { from: 0.8, to: 1 }, duration: 420, ease: 'Back.out' });
    if (rank <= 10) playSfx(this, 'bell', { volume: 0.35, rate: 1.2 });
    this.rankUI = parts;
  }
  close(id) {
    if (this.closing) return; this.closing = true;
    if (this.rankForm) this.rankForm.remove();
    if (id === 'exit' && this.data_.mode === 'pause') { const g = this.scene.get('Game'); track('quit', { level: this.data_.level, x: Math.round(g.player ? g.player.x : 0) }); }
    const lvl = this.data_.level;
    this.clearRankUI && this.clearRankUI();
    const fin = this.sound.get('m_win'); if (fin && id !== 'resume') this.tweens.add({ targets: fin, volume: 0, duration: 400, onComplete: () => this.sound.removeByKey('m_win') });
    const finish = () => {
      if (id === 'resume') { this.scene.resume('Game'); this.scene.stop(); return; }
      this.scene.stop('Game');
      if (id === 'exit') this.scene.start('Menu');
      else if (id === 'ranking') this.scene.start('Menu', { view: 'ranking', level: slotOf(lvl, this.data_.hard) });
      else this.scene.start('Game', { level: id === 'next' ? lvl + 1 : lvl, hard: !!this.data_.hard });
    };
    this.group.done = true; this.group.outro();
    this.tweens.add({ targets: [this.board, ...this.items], alpha: 0, duration: 200 });
    this.tweens.add({ targets: this.board, scaleX: this.board.scaleX * 0.96, scaleY: this.board.scaleY * 0.96, duration: 200 });
    this.foliage.forEach(f => { this.tweens.killTweensOf(f); this.tweens.add({ targets: f, x: f.x + f.side * f.off, alpha: 0, duration: 260, ease: 'Cubic.in' }); });
    if (this.blur) this.tweens.add({ targets: this.blur, strength: 0, duration: 260 });
    this.tweens.add({ targets: this.shade, fillAlpha: id === 'resume' ? 0 : 1, duration: 280, onComplete: finish });
  }
}

// =====================================================
const size = computeSize();
window.RPR_SIZE = size;
const game = window.__rpr = new Phaser.Game({
  type: /[?&]canvas\b/.test(location.search) ? Phaser.CANVAS : Phaser.AUTO, parent: 'game', width: size.W, height: size.H, backgroundColor: '#050d0f',
  physics: { default: 'arcade', arcade: { debug: false, fixedStep: false } },   // un paso por cuadro de pantalla: fluido en 60, 120, 144 o 165 Hz
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 3 }, render: { antialias: true },
  scene: [Boot, Preload, Menu, Game, Overlay],
});
let rt;
// Mientras se escribe el nombre, el teclado del teléfono achica la ventana: si el juego se redimensionara,
// la pantalla se rearmaría y el campo de texto se perdería (el teclado se cerraba solo). Se espera a terminar.
const typing = () => { const a = document.activeElement; return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); };
const applySize = () => { const s = computeSize(); window.RPR_SIZE = s; if (s.W !== game.scale.gameSize.width || s.H !== game.scale.gameSize.height) game.scale.setGameSize(s.W, s.H); };
window.addEventListener('resize', () => {
  clearTimeout(rt);
  rt = setTimeout(() => { if (!typing()) applySize(); }, 150);
});
document.addEventListener('focusout', () => setTimeout(() => { if (!typing()) applySize(); }, 350));
}
