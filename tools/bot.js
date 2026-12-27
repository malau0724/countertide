window.weak = b => { const L = b.T.hit.map((h, i) => h[5] ? i : -1).filter(i => i >= 0), P = G.p.pos; let k = L[0], d = 1e9; for (const i of L) { const q = G.en.world(b, b.T.hit[i], P.clone()).distanceTo(G.cam.position); if (q < d) { d = q; k = i; } } return k; };
// 自動試玩：在瀏覽器主控台貼上使用。god=true 時不會死亡，用來驗證流程
window.bot = (secs, o = {}) => {
  const P = G.p, dt = 1 / 30, log = []; let stuck = 0, nan = 0, t = 0;
  for (; t < secs; t += dt) {
    if (G.state === 'pick') { const c = document.querySelectorAll('.card'); c[Math.random() * c.length | 0].click(); log.push('w' + G.wave + ' hp' + Math.round(P.hp)); if (o.until === G.wave) break; }
    if (G.state === 'end') { log.push('END w' + G.info().wave); break; }
    const L = G.en.list; let b = null, bd = 1e9; for (const e of L) { const d = e.pos.distanceTo(P.pos) + (e.T.boss ? 15 : 0); if (d < bd) { bd = d; b = e; } if (!isFinite(e.pos.x + e.pos.y + e.pos.z)) nan++; }
    if (b) { const c = G.en.world(b, b.T.hit[b.type === 'dredger' ? 5 : b.T.boss ? weak(b) : b.T.boss ? weak(b) : b.type === 'sluice' ? 1 : 0], P.pos.clone()), dx = c.x - P.pos.x, dy = c.y - P.pos.y - P.eye, dz = c.z - P.pos.z; P.yaw = Math.atan2(-dx, -dz) + (Math.random() - .5) * (o.err ?? .05); P.pitch = Math.atan2(dy, Math.hypot(dx, dz)) + (Math.random() - .5) * (o.err ?? .05); G.equip(b.type !== 'dredger' && G.water > 0 && bd < 40 ? 2 : bd < 8 ? 1 : 0); }
    G.inp.fire = !!b; if (o.move !== false) { G.K.KeyA = Math.sin(t * .7) > .3; G.K.KeyD = Math.sin(t * .7) < -.3; G.K.KeyS = b && bd < 5; if (Math.random() < .02) G.jump(); if (Math.random() < .01) G.throwMine(); }
    if (o.god) P.hp = P.max; G.inp.held = false; G.sim(dt); G.view(dt); G.cam.updateMatrixWorld();
  }
  G.inp.fire = false; for (const k in G.K) G.K[k] = false;
  return JSON.stringify({ t: Math.round(t), log, nan, ...G.info(), types: G.en.list.map(e => e.type[0] + ':' + e.pos.toArray().map(v => v.toFixed(1))) });
};
