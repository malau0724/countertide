// 燈下村的門窗：按住使用鍵釘木板，點一下拆掉；殭屍會一片一片打爛，子彈照樣穿得過縫隙
import * as THREE from 'three';
import * as W from './world.js';
import * as A from './audio.js';
const NAIL = .55, MAXB = 40, COIN = 5, CAP = 100, ORD = [1, 3, 2, 0, 4], R = Math.random, r2 = v => Math.round(v * 5) / 5, WOOD = '#b08a5c';
export function makeBoards(G, api) {
  const { P, big } = api, X = { near: null, made: 0 }, L = W.BOARDS, D = new THREE.Object3D(), t1 = new THREE.Vector3(); let im = null, acc = {}, sendT = 0, hold = 0, was = false, did = false, coin = 0, dirty = true, warnT = 0;
  X.setup = (root, model, mat) => { model.updateMatrixWorld(true); let g; model.traverse(o => { if (o.isMesh) { g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); } }); im = new THREE.InstancedMesh(g, mat, MAXB * W.PLANKS); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.count = 0; root.add(im); return im; };
  X.use = q => { im = q || null; dirty = true; };
  // 每個開口的木板由下往上平均分布，各歪一點點
  const draw = () => { dirty = false; let n = 0; for (const b of L) { const w = b.b - b.a, h = Math.min(b.top, b.sill + 2.3) - b.sill; for (let i = 0; i < Math.ceil(b.hp - .01); i++) { const s = ORD[i], q = Math.sin((b.i * 5 + s) * 12.9) * .5, o = (s % 2 ? .05 : -.05) + q * .02; D.position.set(b.X ? b.x : b.x + o, b.y + b.sill + (s + .5) * h / 5, b.X ? b.z + o : b.z); D.rotation.set(0, b.X ? 0 : Math.PI / 2, q * .16, 'YXZ'); D.scale.set((w + .16) / 2.4, 1, 1.05); D.updateMatrix(); im.setMatrixAt(n++, D.matrix); } } im.count = n; im.instanceMatrix.needsUpdate = true; };
  const inside = (b, p, m = .4) => (b.X ? p.x > b.a - m && p.x < b.b + m && Math.abs(p.z - b.c) < .25 + m : p.z > b.a - m && p.z < b.b + m && Math.abs(p.x - b.c) < .25 + m) && p.y < b.y + 3.2;
  const eject = (b, p, m = .4) => { if (!inside(b, p, m)) return; const k = b.X ? 'z' : 'x', s = p[k] >= b.c ? 1 : -1; p[k] = b.c + s * (.27 + m); };
  const put = (b, hp) => { const o = b.hp; b.hp = Math.max(0, Math.min(W.PLANKS, r2(hp))); dirty = true; if (!o && b.hp) { eject(b, P.pos); for (const e of G.en.list) if (!e.net && e.T.inst) eject(b, e.pos, .06); } };
  const add = (b, d) => { const o = b.hp; put(b, b.hp + d); b.t = G.time; const q = b.hp - o; if (q && G.co?.on) acc[b.i] = (acc[b.i] || 0) + q; return -q; };
  const chips = (b, n) => G.fx.spray(t1.set(b.x, b.y + (b.sill + Math.min(b.top, 2.2)) / 2, b.z), n, 4, WOOD, .07, null, 13, .7);
  const snap = (b, v) => { chips(b, 14); A.play('hit2', .7 * v, .6, G.pan(t1.set(b.x, 1.2, b.z))); };
  // 殭屍打木板：打掉一整片才噴木屑，全破時提醒
  X.hit = (b, dmg) => { if (!(b.hp > 0)) return; const o = Math.ceil(b.hp), v = G.vol(t1.set(b.x, 1.2, b.z)); add(b, -dmg); if (Math.ceil(b.hp) < o) { snap(b, v); if (!b.hp) { A.play('boom2', .5 * v, 1.5, G.pan(t1)); if (Math.hypot(b.x - P.pos.x, b.z - P.pos.z) < 16) big(b.win ? '窗戶被打破了' : '門被打破了'); } } else { A.play('hit2', .28 * v, .5 + R() * .15, G.pan(t1)); chips(b, 3); } };
  X.blast = (c, r, dmg) => { for (const b of L) if (b.hp > 0 && Math.hypot(b.x - c.x, b.z - c.z) < r) X.hit(b, dmg); };
  X.reset = s => { acc = {}; coin = 0; X.made = 0; hold = 0; X.near = null; for (const b of L) { b.hp = 0; b.t = -9; } if (s) X.sync(s, true); dirty = true; };
  X.wave = () => { coin = 0; };
  X.str = () => L.map(b => Math.round(b.hp * 5).toString(36)).join('');
  // 房主每次都附上完整狀態；剛剛自己動過的先不蓋掉
  X.sync = (s, now) => { if (typeof s !== 'string' || s.length !== L.length) return; L.forEach((b, i) => { const v = parseInt(s[i], 36) / 5; if (v >= 0 && Math.abs(v - b.hp) > .05 && (now || G.time - b.t > 1.5)) put(b, v); }); };
  X.event = (i, d) => { const b = L[i | 0]; d = +d; if (!b || !Number.isFinite(d)) return; const o = Math.ceil(b.hp), v = G.vol(t1.set(b.x, 1.2, b.z)); put(b, b.hp + Math.max(-5, Math.min(5, d))); b.t = G.time; if (Math.ceil(b.hp) < o) snap(b, v); else if (d > 0) A.play('hit1', .5 * v, .7, G.pan(t1)); };
  X.update = dt => {
    if (dirty && im) draw(); if ((sendT -= dt) <= 0) { sendT = .15; for (const i in acc) { const d = r2(acc[i]); if (d) G.co?.ev('j', +i, d); } acc = {}; }
    warnT -= dt; const held = api.held(), ok = G.state === 'play' && !P.down && !G.sys.near && !(G.co?.on && G.co.near), old = X.near; X.near = null;
    if (ok) { let m = 2.4; const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw); for (const b of L) { const dx = b.x - P.pos.x, dz = b.z - P.pos.z, u = Math.max(0, Math.abs(b.X ? dx : dz) - (b.b - b.a) / 2), v = Math.abs(b.X ? dz : dx), d = Math.hypot(u, v); if (d < m && Math.abs(P.pos.y - b.y) < 1.3 && (v < .7 || (fx * dx + fz * dz) / (Math.hypot(dx, dz) || 1) > .35)) { m = d; X.near = b; } } }
    const b = X.near; if (b !== old || !b) { hold = 0; did = b === old ? did : true; if (!held) did = false; was = held; return; }
    if (held && !was) { hold = 0; did = false; }
    if (held) { hold += dt; if (b.hp > W.PLANKS - .01) hold = Math.min(hold, NAIL); else if (hold >= NAIL) { hold = 0; did = true; nail(b); } }
    else { if (was && !did && hold < .28 && b.hp > 0) { add(b, -b.hp); A.play('hit2', .6, 1.3); chips(b, 16); } hold = 0; }
    was = held;
  };
  const nail = b => { if (!b.hp && (G.en.list.some(e => e.T.inst && inside(b, e.pos, .1)) || (G.co?.on && G.co.mates().some(p => p.s < 2 && inside(b, p.pos, .3))))) { if (warnT <= 0) { warnT = 2; big('有東西卡在開口', '清掉才能釘'); A.play('err', .4); } return; } add(b, Math.floor(b.hp + .01) + 1 - b.hp); X.made++; G.goal?.on('nail'); A.play('hit1', .8, .7); G.later(.09, () => A.play('hit1', .6, .9)); chips(b, 5); if (coin < CAP) { coin += COIN; G.sys.gain(COIN); } };
  X.k = () => X.near ? X.near.hp > W.PLANKS - .01 ? 1 : hold / NAIL : 0;
  X.prompt = () => { const b = X.near, n = Math.ceil(b.hp - .01); return { t: `${b.win ? '封窗' : '封門'} ${n}／${W.PLANKS}`, d: b.hp > W.PLANKS - .01 ? '釘滿了，點一下拆掉' : n ? '按住釘木板，點一下拆掉' : '按住釘木板，擋住牠們', hold: 1 }; };
  return X;
}
