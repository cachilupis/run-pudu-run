// Resumen de métricas para el panel /stats.html. GET /api/stats?key=...
// Si existe la variable STATS_KEY en Vercel, se exige esa clave.
import { hasRedis, redis, day } from './_db.js';

const LEVELS = 12;   // 0-2 normal, 3-5 difícil, 6-7 nivel 4, 8-9 nivel 5, 10-11 nivel 6 (normal, difícil)
const obj = a => { const o = {}; for (let i = 0; i < (a || []).length; i += 2) o[a[i]] = Number(a[i + 1]); return o; };

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const need = process.env.STATS_KEY;
  if (need && req.query.key !== need) return res.status(401).json({ error: 'clave incorrecta' });
  if (!hasRedis) return res.status(503).json({ error: 'métricas no configuradas (falta Upstash Redis)' });
  try {
    const days = [];
    for (let i = 59; i >= 0; i--) days.push(day(new Date(Date.now() - i * 864e5)));
    const cmds = [['PFCOUNT', 'rpr:u'], ['HGETALL', 'rpr:ev'], ['HGETALL', 'rpr:dev'], ['HGETALL', 'rpr:country'], ['HGETALL', 'rpr:ref'],
      ['HGETALL', 'rpr:wt'], ['HGETALL', 'rpr:wn'], ['HGETALL', 'rpr:dl']];
    days.forEach(d => cmds.push(['PFCOUNT', `rpr:u:${d}`], ['HGETALL', `rpr:ev:${d}`]));
    for (let l = 0; l < LEVELS; l++) cmds.push(['PFCOUNT', `rpr:pl:L${l}`], ['PFCOUNT', `rpr:cl:L${l}`], ['HGETALL', `rpr:deathx:L${l}`],
      ['HGETALL', `rpr:quitx:L${l}`], ['HGETALL', `rpr:stars:L${l}`], ['ZCARD', `rpr:lb:L${l}`]);
    const r = await redis(cmds);
    const [players, ev, dev, country, ref, wt, wn, dl] = r;
    const evo = obj(ev), wto = obj(wt), wno = obj(wn);
    const daily = days.map((d, i) => { const e = obj(r[8 + i * 2 + 1]); return { day: d, players: r[8 + i * 2],
      sessions: e.session || 0, starts: Object.keys(e).filter(k => k.startsWith('start')).reduce((s, k) => s + e[k], 0),
      wins: Object.keys(e).filter(k => k.startsWith('win')).reduce((s, k) => s + e[k], 0), ev: e }; });
    const base = 8 + days.length * 2;
    const levels = [];
    for (let l = 0; l < LEVELS; l++) {
      const o = base + l * 6;
      levels.push({ level: l, players: r[o], finishers: r[o + 1], starts: evo['start:L' + l] || 0, wins: evo['win:L' + l] || 0,
        deaths: evo['death:L' + l] || 0, quits: evo['quit:L' + l] || 0,
        avgWinTime: wno['L' + l] ? Math.round(wto['L' + l] / wno['L' + l] * 10) / 10 : null,
        deathMap: obj(r[o + 2]), quitMap: obj(r[o + 3]), stars: obj(r[o + 4]), ranked: r[o + 5] });
    }
    return res.status(200).json({ players, totals: evo, devices: obj(dev), countries: obj(country), referrers: obj(ref), downloads: obj(dl), daily, levels, protected: !!need });
  } catch (e) {
    console.error('stats', e);
    return res.status(500).json({ error: 'error de métricas' });
  }
}
