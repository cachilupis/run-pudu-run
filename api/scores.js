// Ranking en línea de Run Pudu Run.
// GET  /api/scores?level=0&uid=xxx  → { scores: top 100, players: total de jugadores, me: tu puesto }
// POST /api/scores  { level, name, maquis, time, uid }  → guarda tu mejor marca (el puntaje se recalcula aquí)
// Cada jugador (uid anónimo guardado en su navegador) aparece una vez por nivel, con su mejor puntaje.
import { put } from '@vercel/blob';
import { TOTAL, MIN_TIME, NAME_RE, UID_RE, score, rankValue, hasRedis, hasBlob, redis, body, limited, blobScores, checkRun } from './_db.js';
import { randomBytes } from 'node:crypto';

const TOP = 100;
const zkey = l => `rpr:lb:L${l}`, hkey = l => `rpr:lbd:L${l}`;

// Copia una sola vez los puntajes que se guardaron en Blob antes de usar Redis
async function migrate(level) {
  const [done] = await redis([['SET', `rpr:mig:L${level}`, '1', 'NX']]);
  if (done !== 'OK' || !hasBlob) return;
  const rows = await blobScores(level);
  if (!rows.length) return;
  const cmds = [];
  rows.forEach((r, i) => {
    const uid = 'old' + i;
    cmds.push(['ZADD', zkey(level), rankValue(r.score, r.time), uid]);
    cmds.push(['HSET', hkey(level), uid, JSON.stringify({ name: r.name, score: r.score, time: r.time, maquis: r.maquis, ts: r.ts })]);
  });
  await redis(cmds);
}

async function topRedis(level, uid) {
  await migrate(level);
  const [ids, players, myRank] = await redis([
    ['ZRANGE', zkey(level), 0, TOP - 1, 'REV'], ['ZCARD', zkey(level)], ['ZREVRANK', zkey(level), uid || '-'],
  ]);
  const want = [...ids]; if (myRank !== null && myRank >= TOP) want.push(uid);
  const data = want.length ? (await redis([['HMGET', hkey(level), ...want]]))[0] : [];
  const rows = want.map((id, i) => { try { return { id, ...JSON.parse(data[i]) }; } catch (e) { return null; } });
  const scores = rows.slice(0, ids.length).map((r, i) => r && { rank: i + 1, name: r.name, score: r.score, time: r.time, maquis: r.maquis, me: r.id === uid }).filter(Boolean);
  let me = null;
  if (myRank !== null) { const r = rows[myRank < TOP ? myRank : rows.length - 1]; if (r) me = { rank: myRank + 1, name: r.name, score: r.score, time: r.time }; }
  return { scores, players, me };
}

async function topBlob(level) {
  const rows = await blobScores(level);
  rows.sort((a, b) => b.score - a.score || a.time - b.time);
  return { scores: rows.slice(0, TOP).map((r, i) => ({ rank: i + 1, name: r.name, score: r.score, time: r.time, maquis: r.maquis })), players: rows.length, me: null };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!hasRedis && !hasBlob) return res.status(503).json({ error: 'ranking no configurado' });
  try {
    if (req.method === 'GET') {
      const level = Number(req.query.level), uid = String(req.query.uid || '');
      if (!(level in TOTAL)) return res.status(400).json({ error: 'nivel inválido' });
      if (!hasRedis) { res.setHeader('Cache-Control', 'public, s-maxage=30'); return res.status(200).json(await topBlob(level)); }
      return res.status(200).json(await topRedis(level, UID_RE.test(uid) ? uid : null));
    }
    if (req.method === 'POST') {
      const b = body(req);
      // inicio de partida: entrega un vale de un solo uso (vence en 3 horas)
      if (b.action === 'start') {
        const level = Number(b.level), uid = String(b.uid || '');
        if (!hasRedis || !(level in TOTAL) || !UID_RE.test(uid)) return res.status(400).json({ error: 'datos inválidos' });
        if (await limited(req, 'run', 40)) return res.status(429).json({ error: 'demasiados intentos' });
        const token = randomBytes(16).toString('hex');
        await redis([['SET', `rpr:run:${token}`, JSON.stringify({ level, uid, t0: Date.now() }), 'EX', 10800]]);
        return res.status(200).json({ token });
      }
      const level = Number(b.level), maquis = Number(b.maquis), time = Math.round(Number(b.time) * 10) / 10;
      const name = String(b.name || '').trim(), uid = String(b.uid || '');
      if (!(level in TOTAL) || !Number.isInteger(maquis) || maquis < 0 || maquis > TOTAL[level]
          || !Number.isFinite(time) || time < MIN_TIME[level] || time > 3600 || !NAME_RE.test(name)) {
        return res.status(400).json({ error: 'datos inválidos' });
      }
      const sc = score(level, maquis, time);
      if (!hasRedis) {
        const inv = String(9999999 - sc).padStart(7, '0');
        await put(`scores/L${level}/${inv}_${Math.round(time * 10)}_${maquis}_${Buffer.from(name, 'utf8').toString('base64url')}_${Date.now()}.txt`, '1',
          { access: 'public', addRandomSuffix: true, contentType: 'text/plain' });
        const t = await topBlob(level);
        const idx = t.scores.findIndex(r => r.name === name && r.score === sc);
        return res.status(200).json({ ok: true, score: sc, improved: true, rank: idx >= 0 ? idx + 1 : null, players: t.players });
      }
      if (!UID_RE.test(uid)) return res.status(400).json({ error: 'jugador inválido' });
      if (await limited(req, 'score', 20)) return res.status(429).json({ error: 'demasiados intentos' });
      // la marca debe venir de una partida real (ver checkRun en _db.js)
      const token = /^[a-f0-9]{32}$/.test(String(b.token || '')) ? b.token : null;
      const [runRaw] = token ? await redis([['GETDEL', `rpr:run:${token}`]]) : [null];
      let run = null; try { run = JSON.parse(runRaw); } catch (e) {}
      if (!run || run.level !== level || run.uid !== uid) return res.status(400).json({ error: 'partida no válida' });
      if ((Date.now() - run.t0) / 1000 < time - 1) return res.status(400).json({ error: 'partida no válida' });
      const bad = checkRun(level, time, maquis, b.trace, b.picks, Date.now() - run.t0);
      if (bad) { console.warn('ranking rechazado', level, uid, bad); return res.status(400).json({ error: 'partida no válida' }); }
      await migrate(level);
      const val = rankValue(sc, time);
      const [prev] = await redis([['ZSCORE', zkey(level), uid]]);
      const improved = prev === null || val > Number(prev);
      const cmds = [];
      if (improved) {
        cmds.push(['ZADD', zkey(level), val, uid]);
        cmds.push(['HSET', hkey(level), uid, JSON.stringify({ name, score: sc, time, maquis, ts: Date.now() })]);
      } else {
        // conserva la mejor marca, pero actualiza el nombre si lo cambió
        const [old] = await redis([['HGET', hkey(level), uid]]);
        try { const o = JSON.parse(old); if (o.name !== name) cmds.push(['HSET', hkey(level), uid, JSON.stringify({ ...o, name })]); } catch (e) {}
      }
      cmds.push(['SET', `rpr:name:${uid}`, name]);
      await redis(cmds);
      const [rank, players] = await redis([['ZREVRANK', zkey(level), uid], ['ZCARD', zkey(level)]]);
      return res.status(200).json({ ok: true, score: sc, improved, rank: rank === null ? null : rank + 1, players });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).end();
  } catch (e) {
    console.error('scores', e);
    return res.status(500).json({ error: 'error del ranking' });
  }
}
