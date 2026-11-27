(() => {
  const s = __rpr.scene.getScene('Game'); s.cameras.main.setVisible(false);
  const log = window.__qa = { deaths: [], stuck: [], done: false, maxX: 0 };
  const isOW = new Set(s.oneway.getChildren().map(r => r.body));
  const tops = [...s.solids.getChildren(), ...s.oneway.getChildren()].map(r => r.body).map(b => ({ l: b.left, r: b.right, t: b.top, b: b.bottom, ow: isOW.has(b) }));
  const hz = s.hazards.getChildren().map(r => r.body);
  let holdUntil = 0, lastSafe = { x: 120, y: 400 }, lastProg = { x: 0, t: 0 }, releaseFrame = false, nudge = 0;
  s.die = function () {
    log.deaths.push(Math.round(this.player.x));
    const p = this.player; p.setPosition(lastSafe.x, lastSafe.y - 60); p.setVelocity(0, 0); holdUntil = 0;
  };
  s.win = function () { log.done = true; this.state = 'won'; };
  s.events.on('preupdate', (time) => {
    if (s.state !== 'play') return;
    const p = s.player.body, px = p.center.x, pb = p.bottom, g = p.blocked.down;
    log.maxX = Math.max(log.maxX, px);
    const support = (x, lo = -30, hi = 60) => tops.some(t => x >= t.l && x <= t.r && t.t >= pb + lo && t.t <= pb + hi);
    if (g) { lastSafe = { x: px, y: pb }; }
    const hazardAhead = hz.some(h => h.left - p.right < 120 && h.right > p.left - 10 && h.top < pb + 5);
    const wallAhead = tops.some(t => !t.ow && t.l - p.right < 45 && t.l - p.right > -8 && t.t < pb - 8 && t.b > pb - 150);
    const gapAhead = !support(px + 80);
    let jump = false;
    if (g && time > holdUntil + 80 && (hazardAhead || wallAhead || gapAhead || nudge > 0)) { holdUntil = time + 420; nudge = 0; }
    if (time < holdUntil) jump = true;
    if (!g && p.velocity.y > 60 && s.airJumpsLeft > 0) {
      const landing = tops.some(t => px + 60 >= t.l && px - 20 <= t.r && t.t >= pb - 5 && t.t <= pb + 260);
      const danger = hz.some(h => Math.abs(h.center.x - (px + 50)) < 70);
      if (!landing || danger) { if (!releaseFrame) { releaseFrame = true; jump = false; } else { releaseFrame = false; holdUntil = time + 380; jump = true; } }
    }
    s.touch.right = true; s.touch.left = false; s.touch.jump = jump;
    if (px > lastProg.x + 25) lastProg = { x: px, t: time };
    else if (time - lastProg.t > 2500) { log.stuck.push(Math.round(px)); lastProg = { x: px, t: time }; nudge = 1; }
  });
})();
