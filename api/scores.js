// Ranking en línea de Run Pudu Run (Vercel Function + Vercel Blob).
// GET  /api/scores?level=0  → top 10 del nivel
// POST /api/scores          → { level, name, maquis, time }  (el puntaje se recalcula aquí)
//
// Cada puntaje es un archivo vacío en Blob cuyo nombre guarda los datos y empieza con el puntaje invertido,
// así la lista ordenada alfabéticamente ya viene del mejor al peor. Requiere BLOB_READ_WRITE_TOKEN
// (se crea solo al conectar un Blob store al proyecto en Vercel → Storage).
import { put, list } from '@vercel/blob';

const TOTAL = [57, 54, 57];        // maquis por nivel
const PAR = [90, 95, 100];         // tiempo par por nivel (s)
const MIN_TIME = [14, 14, 15];     // nadie termina más rápido que esto (el QA automático tarda ~19 s)
const NAME_RE = /^[\p{L}\p{N} _.-]{1,14}$/u;
const score = (l, m, t) => 1000 + m * 50 + Math.max(0, Math.round((PAR[l] - t) * 20));
const b64 = s => Buffer.from(s, 'utf8').toString('base64url');
const unb64 = s => Buffer.from(s, 'base64url').toString('utf8');

async function top(level, limit = 10) {
  const { blobs } = await list({ prefix: `scores/L${level}/`, limit: 200 });
  const rows = blobs.map(b => {
    const [inv, t, m, n] = b.pathname.split('/').pop().split('_');
    return { score: 9999999 - Number(inv), time: Number(t) / 10, maquis: Number(m), name: unb64(n || '') };
  }).filter(r => r.name && Number.isFinite(r.score));
  rows.sort((a, b) => b.score - a.score || a.time - b.time);
  return rows.slice(0, limit);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!process.env.BLOB_READ_WRITE_TOKEN) return res.status(503).json({ error: 'ranking no configurado' });
  try {
    if (req.method === 'GET') {
      const level = Number(req.query.level);
      if (!(level in TOTAL)) return res.status(400).json({ error: 'nivel inválido' });
      return res.status(200).json({ scores: await top(level) });
    }
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const level = Number(body.level), maquis = Number(body.maquis), time = Math.round(Number(body.time) * 10) / 10;
      const name = String(body.name || '').trim();
      if (!(level in TOTAL) || !Number.isInteger(maquis) || maquis < 0 || maquis > TOTAL[level]
          || !Number.isFinite(time) || time < MIN_TIME[level] || time > 3600 || !NAME_RE.test(name)) {
        return res.status(400).json({ error: 'datos inválidos' });
      }
      const sc = score(level, maquis, time);
      const inv = String(9999999 - sc).padStart(7, '0');
      await put(`scores/L${level}/${inv}_${Math.round(time * 10)}_${maquis}_${b64(name)}_${Date.now()}.txt`, '1', {
        access: 'public', addRandomSuffix: true, contentType: 'text/plain',
      });
      const list10 = await top(level);
      const idx = list10.findIndex(r => r.name === name && r.score === sc);
      return res.status(200).json({ ok: true, score: sc, rank: idx >= 0 ? idx + 1 : null });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).end();
  } catch (e) {
    return res.status(500).json({ error: 'error del ranking' });
  }
}
