// 定錨弩的炸釘：釘在敵人身上（跟著牠動）或牆上，換彈、打空、或最後一根過了 5 秒，全部一起炸
import * as THREE from 'three'; import { CORAL } from './enemies.js'; import * as W from './world.js'; import * as A from './audio.js';
const V = THREE.Vector3, SPEED = 72, FUSE = 5, HOT = '#ff8a4a', t1 = new V(), t2 = new V();
export const stack = n => 1 + .12 * Math.min(5, n - 1); // 同一隻身上越多根，每根越痛

export function makeNail(G, api) {
  const { P, scene } = api, X = { list: [] }, L = X.list, spare = []; let fuse = 0, pop = false;
  const make = () => { const g = new THREE.Group(), m = G.models.w_anchor.getObjectByName('bolt').clone(true); m.position.set(0, 0, -.1); m.traverse(x => { if (x.isMesh) { x.material = G.kit; x.castShadow = false; } }); m.scale.multiplyScalar(2.7); g.add(m); g.visible = false; scene.add(g); return g; };
  for (let i = 0; i < 8; i++) spare.push(make());
  const drop = b => { const i = L.indexOf(b); if (i < 0) return; L.splice(i, 1); b.o.visible = false; spare.push(b.o); };
  X.off = () => { while (L.length) drop(L[0]); fuse = 0; pop = false; };
  X.count = () => L.reduce((a, b) => a + (!b.ghost && b.on ? 1 : 0), 0);
  X.shoot = (eye, from, dir, o) => {
    const l = t1.subVectors(from, eye).length(); if (l > .01 && Math.min(W.rayWorld(eye, t1.divideScalar(l), l + .15), 99) < l + .1) from = eye; // 槍口伸進牆裡時，改從眼睛的位置射出
    if (L.length > 39) drop(L.find(b => b.ghost) || L[0]); const m = spare.pop() || make(); m.visible = true; m.position.copy(from); L.push({ o: m, p: from.clone(), d: dir.clone().normalize(), t: 0, on: false, e: null, ...o });
  };
  // 釘住：記下打中哪個部位，之後照那個部位的位置走，頭目的弱點會動也跟得上
  const box = b => (b.e.hit || b.e.T.hit)[b.i] || [0, b.e.T.c, 0];
  function stick(b, h) {
    b.on = true; b.t = 0; const pan = G.pan(b.p), vol = G.vol(b.p); if (h) { const e = b.e = h.e, c = Math.cos(e.yaw), s = Math.sin(e.yaw); b.i = (e.hit || e.T.hit).indexOf(h.h); b.k = h.h[4]; b.cr = !!h.h[5]; G.en.world(e, h.h, t1); t2.subVectors(b.p, t1).divideScalar(e.s); b.q = [t2.x * c - t2.z * s, t2.y, t2.x * s + t2.z * c]; b.w = [b.d.x * c - b.d.z * s, b.d.y, b.d.x * s + b.d.z * c]; }
    G.fx.spray(b.p, 5, 4, h && b.k < .3 ? '#ffd08a' : HOT, .04); A.play('hit1', .4 * vol, .8, pan); if (b.ghost) return; fuse = pop ? Math.max(fuse, .06) : FUSE; const n = X.count(); A.burst(1400 + n * 320, 3, .07, .2 * vol, 'bandpass', pan); if (h) { api.hit(); G.en.damage(b.e, b.dm * .12 * b.k, b.p.clone(), b.cr); }
  }
  X.pop = () => { if (L.some(b => !b.ghost)) { fuse = Math.min(fuse || FUSE, .1); pop = true; } }; // 留一點時間給還在飛的那根
  // 隊友引爆：他的釘子拿掉，爆炸效果另外傳過來
  X.gone = u => { for (const b of [...L]) if (b.ghost && b.u === u) drop(b); };
  function blow(all) {
    const S = []; for (const b of [...L]) { if (b.ghost || !(b.on ? all || b.now : 0)) continue; let g = S.find(g => b.e ? g.e === b.e : !g.e && g.p.distanceTo(b.p) < 2.2); if (!g) S.push(g = { e: b.e, p: b.p.clone(), L: [] }); g.L.push(b); drop(b); }
    if (!S.length) return; if (all) G.co?.ev('q'); S.forEach((g, i) => i ? G.later(i * .06, () => burst(g)) : burst(g));
  }
  function burst({ e, p, L }) {
    const n = L.length, c = new V(); for (const b of L) c.add(b.p); c.divideScalar(n); if (e && !e.alive) e = null; const r = L[0].r * (1 + .07 * (n - 1)), k = stack(n), dm = L[0].dm;
    G.fx.boom(c, 1.5 + n * .45, CORAL); A.play(n > 3 ? 'bigboom' : 'boom', (.5 + n * .06) * G.vol(c), 1.25 - n * .05, G.pan(c)); G.shake(Math.min(.5, .12 + n * .07) * G.vol(c)); G.co?.ev('f', +c.x.toFixed(1), +c.y.toFixed(1), +c.z.toFixed(1), Math.min(5, 1.5 + n * .45));
    for (const x of [...G.en.list]) { if (x === e || x.asleep) continue; const d = Math.max(0, G.en.center(x, t1).distanceTo(c) - (x.T.boss ? x.T.R : x.T.r * .5)); if (d > r) continue; const l = Math.hypot(x.pos.x - c.x, x.pos.z - c.z) || 1; G.en.nudge(x, (x.pos.x - c.x) / l * .3, (x.pos.z - c.z) / l * .3); G.en.damage(x, dm * .45 * (1 + .3 * (n - 1)) * (1 - d / r * .5), x.pos); }
    if (!e?.alive) return; api.sys().proc(L[0].s, { e }, dm); for (const cr of [false, true]) { const a = L.filter(b => b.cr === cr).reduce((a, b) => a + b.dm * b.k, 0); if (a && e.alive) G.en.damage(e, a * k, c, cr); }
  }
  X.update = dt => {
    if (!L.length) { fuse = 0; pop = false; return; } let dead = false;
    for (const b of [...L]) {
      b.t += dt; if (!b.on) {
        const s = SPEED * dt, h = G.en.ray(b.p, b.d, s, .07), w = W.rayWorld(b.p, b.d, s + .05), l = Math.min(s, h ? h.t : 99, w); b.p.addScaledVector(b.d, l);
        if (h && h.t <= w) stick(b, h); else if (w < s + .04 && Math.max(Math.abs(b.p.x), Math.abs(b.p.z)) < W.HALF) stick(b); else if (b.t > 1.1 || b.p.y < -9) { drop(b); continue; } else if (R() < dt * 60) G.fx.spray(b.p, 1, .6, HOT, .03, null, 0, .22);
      } else if (b.e) { const e = b.e; if (e.alive) { const h = box(b), c = Math.cos(e.yaw), s = Math.sin(e.yaw); G.en.world(e, [h[0] + b.q[0], h[1] + b.q[1], h[2] + b.q[2]], b.p); b.d.set(b.w[0] * c + b.w[2] * s, b.w[1], -b.w[0] * s + b.w[2] * c); } else { b.e = null; if (b.ghost) { drop(b); continue; } b.now = 1; dead = true; } } // 敵人先倒了：就地炸開，不會浪費
      if (b.ghost && b.on && b.t > FUSE + 2) { drop(b); continue; }
      b.o.position.copy(b.p); b.o.lookAt(t1.copy(b.p).add(b.d)); if (b.on && R() < dt * (fuse < 1 ? 22 : 7)) G.fx.spray(b.p, 1, .7, HOT, .035, null, 0, .25);
    }
    if (dead) blow(false); if (fuse > 0 && (fuse -= dt) <= 0) { if (L.some(b => !b.ghost && !b.on)) fuse = .01; else { fuse = 0; pop = false; blow(true); } }
  };
  return X;
}
const R = Math.random;
