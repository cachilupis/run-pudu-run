// Acceso a datos compartido por las funciones /api (los archivos que empiezan con "_" no son rutas).
// Base principal: Upstash Redis (Vercel → Storage → Upstash for Redis). Plan gratis: 500 mil comandos al mes.
// Respaldo: Vercel Blob (solo ranking, sin métricas). Blob en el plan Hobby trae 2.000 operaciones
// avanzadas al mes, por eso no sirve para registrar eventos de juego.
import { list } from '@vercel/blob';

// ranuras: 0-2 niveles 1-3 normal · 3-5 niveles 1-3 difícil · 6-7 nivel 4 · 8-9 nivel 5 · 10-11 nivel 6 (normal, difícil)
export const TOTAL = [57, 54, 57, 57, 54, 57, 54, 54, 107, 107, 79, 79];        // maquis por nivel
export const PAR = [90, 95, 100, 90, 95, 100, 100, 100, 150, 150, 130, 130];         // tiempo par por nivel (s)
export const MIN_TIME = [14, 14, 15, 14, 14, 15, 15, 15, 24, 24, 22, 22];     // nadie termina más rápido que esto (el bot de QA tarda ~19 s)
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
