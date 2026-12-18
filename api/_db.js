// Acceso a datos compartido por las funciones /api (los archivos que empiezan con "_" no son rutas).
// Base principal: Upstash Redis (Vercel → Storage → Upstash for Redis). Plan gratis: 500 mil comandos al mes.
// Respaldo: Vercel Blob (solo ranking, sin métricas). Blob en el plan Hobby trae 2.000 operaciones
// avanzadas al mes, por eso no sirve para registrar eventos de juego.
import { list } from '@vercel/blob';

// ranuras: 0-2 niveles 1-3 normal · 3-5 niveles 1-3 difícil · 6-7 nivel 4 · 8-9 nivel 5 · 10-11 nivel 6 (normal, difícil)
export const TOTAL = [57, 54, 57, 57, 54, 57, 54, 54, 107, 107, 79, 79];        // maquis por nivel
export const PAR = [90, 95, 100, 90, 95, 100, 100, 100, 150, 150, 130, 130];         // tiempo par por nivel (s)
export const MIN_TIME = [14, 14, 15, 14, 14, 15, 15, 15, 24, 24, 22, 22];     // nadie termina más rápido que esto (el bot de QA tarda ~19 s)
// geometría por ranura para validar el recorrido: ancho del nivel, meta (x) y altura de la meta (y)
export const WIDTH = [7400, 7800, 8200, 7400, 7800, 8200, 7800, 7800, 11400, 11400, 11200, 11200];
export const GOAL = [7180, 7580, 7980, 7180, 7580, 7980, 7580, 7580, 11000, 11000, 10650, 10650];
export const GOAL_Y = [590, 590, 590, 590, 590, 590, 590, 590, 590, 590, -1140, -1140];
export const NAME_RE = /^[\p{L}\p{N} _.-]{1,14}$/u;
export const UID_RE = /^[a-z0-9]{8,24}$/;
export const score = (l, m, t) => 1000 + m * 50 + Math.max(0, Math.round((PAR[l] - t) * 20));
// orden del ranking: más puntaje primero; a igual puntaje, menos tiempo
export const rankValue = (sc, t) => sc * 100000 + (99999 - Math.round(t * 10));

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
export const hasRedis = !!(URL_ && TOKEN);
export const hasBlob = !!process.env.BLOB_READ_WRITE_TOKEN;

// Varios comandos en una sola llamada HTTP
export async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', {
    method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds),
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  const out = await r.json();
  return out.map(o => { if (o.error) throw new Error(o.error); return o.result; });
}

export const day = (d = new Date()) => new Date(d.getTime() - 3 * 3600e3).toISOString().slice(0, 10);   // día en hora de Chile (aprox.)

export function body(req) {
  try { return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); } catch (e) { return {}; }
}

// límite simple por IP: n solicitudes por minuto
export async function limited(req, key, n) {
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  const k = `rpr:rl:${key}:${ip}:${Math.floor(Date.now() / 60000)}`;
  const [c] = await redis([['INCR', k], ['EXPIRE', k, 90]]);
  return c > n;
}

// Puntajes antiguos guardados en Blob (antes de Redis): se leen una vez y se copian a Redis
export async function blobScores(level) {
  if (!hasBlob) return [];
  const { blobs } = await list({ prefix: `scores/L${level}/`, limit: 1000 });
  return blobs.map(b => {
    const [inv, t, m, n, ts] = b.pathname.split('/').pop().split('_');
    return { score: 9999999 - Number(inv), time: Number(t) / 10, maquis: Number(m), name: Buffer.from(n || '', 'base64url').toString('utf8'), ts: Number(ts) || 0 };
  }).filter(r => r.name && Number.isFinite(r.score));
}

// ---------- Anti-trampas ----------
// Cada partida pide un vale al servidor al empezar el nivel. Al terminar se envía el vale junto con el recorrido
// (posición del pudú cada 1/4 s) y dónde se tomó cada maqui. El servidor rechaza la marca si:
//  · el vale no existe, ya se usó, o es de otro nivel/jugador
//  · el tiempo declarado es menor que el tiempo real transcurrido desde que se pidió el vale
//  · el recorrido tiene saltos imposibles (teletransporte, velocidad mayor a la del pudú), no empieza al inicio o no llega a la meta
//  · los maquis no calzan con el recorrido (no estaba cerca cuando dice haberlos tomado) o se repiten
const SPEED_X = 680, SPEED_Y = 2200;   // px/s con margen (carrera 380 + viento + plataformas)
export function checkRun(level, time, maquis, trace, picks, realMs) {
  const T = time * 1000;
  if (!Array.isArray(trace) || trace.length < 4 || trace.length > 4000) return 'recorrido';
  if (!Array.isArray(picks) || picks.length !== maquis) return 'maquis';
  const ok = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
  if (!trace.every(ok) || !picks.every(ok)) return 'formato';
  if (trace[0][0] > 700 || trace[0][1] > 600) return 'inicio';
  for (let i = 1; i < trace.length; i++) {
    const [t0, x0, y0] = trace[i - 1], [t1, x1, y1] = trace[i], dt = t1 - t0;
    if (dt <= 0 || dt > 1300) return 'tiempo del recorrido';
    if (Math.abs(x1 - x0) > SPEED_X * dt / 1000 + 40 || Math.abs(y1 - y0) > SPEED_Y * dt / 1000 + 60) return 'velocidad';
    if (x1 < -80 || x1 > WIDTH[level] + 80) return 'fuera del nivel';
  }
  const [tl, xl, yl] = trace[trace.length - 1];
  if (tl < T - 900 || tl > realMs + 3000) return 'duración';
  if (xl < GOAL[level] - 260 || Math.abs(yl - GOAL_Y[level]) > 450) return 'meta';
  const at = t => {   // posición interpolada en el instante t
    let i = 1; while (i < trace.length - 1 && trace[i][0] < t) i++;
    const [ta, xa, ya] = trace[i - 1], [tb, xb, yb] = trace[i], k = tb > ta ? Math.max(0, Math.min(1, (t - ta) / (tb - ta))) : 0;
    return [xa + (xb - xa) * k, ya + (yb - ya) * k];
  };
  const seen = new Set();
  for (const [t, x, y] of picks) {
    if (t < 0 || t > tl + 300) return 'maqui fuera de tiempo';
    const key = Math.round(x / 8) + ':' + Math.round(y / 8);
    if (seen.has(key)) return 'maqui repetido'; seen.add(key);
    const [px, py] = at(t);
    if (Math.abs(px - x) > 150 || Math.abs(py - y) > 260) return 'maqui lejos';
  }
  return null;
}
