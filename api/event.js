// Métricas anónimas de juego: POST /api/event  { uid, e, level, x, t, m, stars, dev, ref, id }
// No guarda datos personales: solo un id aleatorio por navegador y conteos agregados.
import { hasRedis, redis, body, limited, day, UID_RE } from './_db.js';

const EVENTS = new Set(['session', 'start', 'death', 'win', 'quit', 'share', 'download', 'rank', 'gallery', 'ranking_view', 'install', 'rotate']);
const clean = (s, n = 40) => String(s || '').toLowerCase().replace(/[^a-z0-9._:-]/g, '').slice(0, n);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).end(); }
  if (!hasRedis) return res.status(204).end();          // sin base de datos: se ignora en silencio
  try {
    const b = body(req), e = clean(b.e, 20), uid = String(b.uid || '');
    if (!EVENTS.has(e) || !UID_RE.test(uid)) return res.status(400).json({ error: 'evento inválido' });
    if (await limited(req, 'ev', 120)) return res.status(429).end();
    const d = day(), lv = Number.isInteger(b.level) && b.level >= 0 && b.level < 12 ? b.level : null;
    const k = e + (lv !== null ? ':L' + lv : '');
    const cmds = [
      ['PFADD', 'rpr:u', uid], ['PFADD', `rpr:u:${d}`, uid], ['SADD', 'rpr:days', d],
      ['HINCRBY', `rpr:ev:${d}`, k, 1], ['HINCRBY', 'rpr:ev', k, 1],
    ];
    if (e === 'start' && lv !== null) cmds.push(['PFADD', `rpr:pl:L${lv}`, uid]);
    if (e === 'win' && lv !== null) {
      cmds.push(['PFADD', `rpr:cl:L${lv}`, uid]);
      const t = Number(b.t); if (t > 0 && t < 3600) cmds.push(['HINCRBYFLOAT', `rpr:wt`, 'L' + lv, t], ['HINCRBY', 'rpr:wn', 'L' + lv, 1]);
      const s = Number(b.stars); if (s >= 1 && s <= 3) cmds.push(['HINCRBY', `rpr:stars:L${lv}`, String(s), 1]);
    }
    if ((e === 'death' || e === 'quit') && lv !== null) {
      const x = Math.max(0, Math.min(20000, Number(b.x) || 0));
      cmds.push(['HINCRBY', `rpr:${e}x:L${lv}`, String(Math.floor(x / 250) * 250), 1]);
    }
    if (e === 'session') {
      cmds.push(['HINCRBY', 'rpr:dev', clean(b.dev, 30) || 'otro', 1]);
      const c = clean(req.headers['x-vercel-ip-country'], 2); if (c) cmds.push(['HINCRBY', 'rpr:country', c, 1]);
      const ref = clean(b.ref, 60); cmds.push(['HINCRBY', 'rpr:ref', ref || 'directo', 1]);
    }
    if (e === 'download') cmds.push(['HINCRBY', 'rpr:dl', clean(b.id, 30) || 'x', 1]);
    await redis(cmds);
    return res.status(204).end();
  } catch (err) {
    console.error('event', err);
    return res.status(500).end();
  }
}
