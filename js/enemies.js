// 失控的港務機械：螯工、浮燈、閘衛、滾雷、修工、望潮、拖纜、蟄伏、疏浚母機
import * as THREE from 'three';
import { ground, groundAt, roofHit, ceil, canSee, HALF, shut, reach, BOARDS } from './world.js';
import * as A from './audio.js';
const V = THREE.Vector3, t1 = new V(), t2 = new V(), R = Math.random;
export const CORAL = new THREE.Color(2.6, .62, .22), MINT = new THREE.Color(.5, 2.4, 1.7), ICE = new THREE.Color(.10, .42, 1.25), AIM = new THREE.Color(.95, .05, .015), LOCK = new THREE.Color(2.4, .16, .03), STEEL = new THREE.Color(.13, .15, .17);
const BRK = { pincer: .5, tender: .4, hook: .6, sluice: 1.6, brute: 5 }; // 每一下拆掉幾片木板
const Z = new V(0, 0, 1), qt = new THREE.Quaternion(), sv = new V(), FREE = { lantern: 1, spotter: 1 };
// 命中球：[x, y, z, 半徑, 傷害倍率, 弱點, 外殼]；外殼＝手腳等外露部分，只有沒打中本體時才算
// s＝體型，keep＝離玩家最近幾公尺（不讓牠們貼到臉上）
export const TYPE = {
  pincer: { name: '螯工', model: 'e_pincer', hp: 58, spd: 5.2, r: .7, pts: 60, s: 1, keep: 3.3, hit: [[0, 1.17, 0, .33, 1], [0, 1.49, .12, .20, 1.8, 1], [0, .80, 0, .27, 1], [0, .32, 0, .36, .75, 0, 1], [.27, 1.05, .30, .28, .75, 0, 1], [-.27, 1.05, .30, .28, .75, 0, 1]], c: 1.12 },
  lantern: { name: '浮燈', model: 'e_lantern', hp: 44, spd: 6, r: .7, pts: 90, s: 1.12, keep: 2.6, hit: [[0, .11, 0, .37, 1], [0, -.13, .07, .25, 1.8, 1], [0, -.42, 0, .36, .75, 0, 1]], c: 0 },
  sluice: { name: '閘衛', model: 'e_sluice', hp: 330, spd: 2.1, r: .9, pts: 260, s: .97, keep: 3.2, hit: [[0, 1.42, -.03, .34, 1], [0, 1.98, 0, .25, 1], [0, 1.99, .18, .17, 2, 1], [0, 1.48, -.38, .26, 2.6, 1], [-.05, .74, .46, .32, .12], [-.05, 1.16, .48, .32, .12], [-.05, 1.54, .46, .29, .12], [0, .72, 0, .34, .75, 0, 1], [0, .26, 0, .34, .75, 0, 1], [.39, 1.6, .3, .24, .75, 0, 1]], c: 1.4 },
  roller: { name: '滾雷', model: 'e_roller', hp: 46, spd: 7.4, r: .65, pts: 80, s: 1, keep: 1.9, hit: [[0, .44, 0, .40, 1], [0, .54, -.62, .18, 1.8, 1], [0, .46, 0, .54, .75, 0, 1]], c: .46 },
  tender: { name: '修工', model: 'e_tender', hp: 150, spd: 3.8, r: .8, pts: 200, s: 1.02, keep: 3, hit: [[0, .95, -.05, .32, 1], [0, 1.71, -.03, .26, 2.2, 1], [0, 1.40, .06, .24, 1], [0, .45, -.1, .42, .75, 0, 1]], c: 1.05 },
  spotter: { name: '望潮', model: 'e_spotter', hp: 95, spd: 9, r: 1, pts: 180, s: 1.8, hit: [[0, .30, .42, .42, 1], [0, .30, -.15, .47, 1], [0, .30, -.72, .40, 1], [0, .02, .62, .20, 2.6, 1]], c: .3 },
  hook: { name: '拖纜', model: 'e_hook', hp: 135, spd: 4.6, r: .8, pts: 160, s: .97, keep: 3, hit: [[0, 1.15, -.06, .43, 1], [0, 1.60, .46, .19, 2, 1], [0, .58, 0, .34, .75, 0, 1], [0, .22, 0, .34, .75, 0, 1], [0, 1.0, .5, .25, .75, 0, 1]], c: 1.1 },
  brute: { name: '蟄伏', model: 'e_brute', hp: 900, spd: 6.6, r: 1.5, pts: 600, s: 1.8, keep: 4.2, hit: [[0, .5, 0, .58, 1], [0, .55, .42, .24, 1.8, 1], [.55, .55, .80, .36, .75, 0, 1], [-.55, .55, .80, .36, .75, 0, 1], [.74, .45, .05, .42, .75, 0, 1], [-.74, .45, .05, .42, .75, 0, 1]], c: .5 },
  dredger: { name: '疏浚母機', model: 'e_dredger', hp: 1700, spd: 0, r: 4, pts: 4000, hit: [[0, 3.1, -.35, 1.85, .45], [0, 3.1, 1.1, 1.4, .45], [0, 3.1, -1.8, 1.4, .45], [0, 4.6, -.95, .8, .8], [0, 4.66, -.2, .5, 1.8, 1], [0, 2.3, -.35, .85, 2.4, 1]], c: 3 },
};
const G_ev = (G, e, sec) => { if (G.co?.on && e.id !== undefined) G.co.ev('t', e.id, sec); };
export class Enemies {
  constructor(G) { this.G = G; this.list = []; this.shots = []; this.flashMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 1.5) });
    const im = this.im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: CORAL }), 60); im.frustumCulled = false; im.count = 0; G.scene.add(im); this.pool = {};
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(3,6,7,.95)'); q.addColorStop(.5, 'rgba(3,6,7,.55)'); q.addColorStop(1, 'rgba(4,8,9,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
    const bl = this.bl = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 64); bl.frustumCulled = false; bl.count = 0; G.scene.add(bl);
    // 光束（護盾連線、瞄準線）與護盾泡
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, lk = this.lk = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1).rotateX(Math.PI / 2).translate(0, 0, .5), new THREE.MeshBasicMaterial({ transparent: true, opacity: .85, depthWrite: false, fog: false }), 24); lk.setColorAt(0, CORAL);
    const sh = this.sh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), new THREE.ShaderMaterial({ ...add, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 n,v,p;void main(){vec4 q=modelViewMatrix*instanceMatrix*vec4(position,1.);p=position;n=normalize(normalMatrix*mat3(instanceMatrix)*normal);v=normalize(-q.xyz);gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform float t;varying vec3 n,v,p;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.2);float l=smoothstep(.9,1.,sin(p.y*16.-t*5.));gl_FragColor=vec4(vec3(.30,.70,1.5)*(f*1.1+l*.16+.05),1.);}' }), 24);
    // 信號左輪的標記：隔著牆也看得到的紅色準框
    { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.translate(64, 64); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(52, 26); g.lineTo(52, 46); g.quadraticCurveTo(52, 52, 46, 52); g.lineTo(26, 52); g.stroke(); g.beginPath(); g.moveTo(0, -46); g.lineTo(7, -58); g.lineTo(-7, -58); g.fill(); } this.tm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: new THREE.Color(1.9, .2, .1), transparent: true, depthWrite: false, depthTest: false, fog: false }), 24); this.tm.renderOrder = 7; }
    for (const m of [lk, sh, this.tm]) { m.frustumCulled = false; m.count = 0; G.scene.add(m); } this.nl = 0; }
  beam(a, b, w, c) { if (this.nl >= 24) return; t1.copy(b).sub(a); const l = t1.length(); qt.setFromUnitVectors(Z, t1.divideScalar(l || 1)); this.lk.setMatrixAt(this.nl, new THREE.Matrix4().compose(a, qt, sv.set(w, w, l))); this.lk.setColorAt(this.nl++, c); }
  spawn(type, x, z, y) {
    const T = TYPE[type], G = this.G, m = (this.pool[type] ||= []).pop() || (T.inst ? new THREE.Group() : G.models[T.model].clone(true)); G.scene.add(m); m.visible = true;
    const e = { type, T, m, pos: new V(x, y ?? -3, z), v: new V(), yaw: Math.atan2(-x, -z), hp: 0, t: R() * 2, cd: 1.5 + R() * 2, ph: R() * 9, s: T.s || 1, flash: 0, alive: true, calm: false, parts: {}, side: R() < .5 ? -1 : 1, wind: 0 };
    e.hp = e.max = T.hp * G.hpMul(type);
    if (T.boss) this.bossInit(e);
    if (G.co?.on && !G.warming) { /* 換站時的暖機樣本不編號，不會送給隊友 */ e.id = G.co.nid(); e.ep = 0; e.net = null; e.seen = 0; }
    m.scale.setScalar(e.s); m.rotation.set(0, 0, 0); for (const g of m.userData.gh || []) g.visible = false; m.traverse(o => { if (o.userData.gh) return; if (o.isMesh) { o.userData.mat ||= o.material; o.material = o.userData.mat; o.castShadow = true; } if (o.name) e.parts[o.name] = o; });
    if (e.parts.shield) e.parts.shield.visible = true; if (T.inst) G.horde.init(e); this.list.push(e); return e;
  }
  // 聲納：被地形擋住的部分改用穿透色畫出來
  xray(on) { this.G.horde?.xray(on); const M = this.xm ||= new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, .34, .12), transparent: true, opacity: .34, depthWrite: false, depthFunc: THREE.GreaterDepth, fog: false });
    for (const e of this.list) { let L = e.m.userData.gh; if (!L) { if (!on) continue; const Q = []; e.m.traverse(o => { if (o.isMesh) Q.push(o); }); L = e.m.userData.gh = Q.map(o => { const g = new THREE.Mesh(o.geometry, M); g.userData.gh = 1; g.renderOrder = 6; o.add(g); return g; }); } for (const g of L) g.visible = on; } }
  // 閘板被砍破：正面不再擋子彈
  breakShield(e, far) { if (e.noSh) return; e.noSh = true; if (!far) this.G.co?.ev('b', e.id); const p = e.parts.shield, c = this.world(e, [-.05, 1.2, .5], new V()); if (p) p.visible = false; this.G.fx.spray(c, 26, 7, '#d8442a', .16, null, 15, 1.1); this.G.fx.spray(c, 14, 8, '#ffd9a0', .05); this.G.shake(.35); e.wind = 0; e.cd = Math.max(e.cd, 1.4); }
  shoot(p, v, o, far) { if (!far) this.G.co?.shot(p, v, o); if (this.shots.length < 60) this.shots.push({ p: p.clone(), v: v.clone(), life: 6, r: .16, dmg: 8, g: 0, by: '疏浚母機', ...o }); }
  world(e, h, out) { const c = Math.cos(e.yaw), s = Math.sin(e.yaw), k = e.s; return out.set(e.pos.x + (h[0] * c + h[2] * s) * k, e.pos.y + h[1] * k, e.pos.z + (-h[0] * s + h[2] * c) * k); }
  // 最近命中的部位
  ray(o, d, max, pad = 0, skip) {
    let best = null, bt = max;
    for (const e of this.list) { if (skip?.has(e)) continue; let got = null, gt = 1e9; for (const h of e.hit || e.T.hit) { if (h[6] && got) break; if (e.noSh && h[4] === .12) continue; this.world(e, h, t1).sub(o); const b = t1.dot(d), l2 = t1.lengthSq(), r = h[3] * e.s + pad + (h[5] ? 0 : .16 * Math.max(0, 1 - l2 / 25)); if (l2 < r * r) { if (gt > 0) { gt = 0; got = h; } continue; } /* 鏡頭已經在牠裡面：一定命中 */ if (b < 0) continue; const q = l2 - b * b; if (q > r * r) continue; const t = b - Math.sqrt(r * r - q); if (t < gt) { gt = Math.max(0, t); got = h; } } if (got && gt < bt) { bt = gt; best = { e, h: got, t: gt }; } }
    return best;
  }
  damage(e, dmg, at, crit) {
    if (!e.alive) return; const G = this.G; if (e.T.boss && e.rise < 1) return;
    if (e.calm) { dmg *= 2.5; crit = true; if (!G.quiet) G.alert?.(e); } if (e.asleep) { e.asleep = false; G.woke?.(e); } const lm = G.litMul ? G.litMul(e) : 1; dmg *= lm; if (e.mark > 0 && !G.sup) dmg *= 1.2; if (e.tg > 0) dmg *= 1.3; if (lm < .9 && R() < .4) G.fx.spray(at || e.pos, 2, 5, '#aebfca', .03, null, 14, .3);
    dmg *= crit ? G.wk.weak : G.wk.body;
    if (e.ward > 0) { dmg *= .3; if (R() < .5) G.fx.spray(at || e.pos, 3, 4, '#9fd0ff', .05); }
    e.hp -= dmg; if (e.net) G.co.claim(e, dmg); this.flash_(e); if (e.T.inst) G.horde.hit(e, dmg, at, crit);
    G.onHit(e, dmg, crit, lm < .9, at); if (e.hp <= 0) this.kill(e, crit);
  }
  // 標記：全隊都看得到，也都吃得到加成
  tag(e, sec, far) { if (!e.alive) return; if (!far) { G_ev(this.G, e, sec); A.play('ok', .3 * this.G.vol(e.pos), 1.9, this.G.pan(e.pos)); } if (!(e.tg > 0)) e.tg0 = this.G.time; e.tg = Math.max(e.tg || 0, sec); }
  flash_(e) { if (!(e.flash > 0)) e.m.traverse(o => { if (o.isMesh && !o.userData.gh) o.material = this.flashMat; }); e.flash = .06; }
  kill(e, crit) { e.alive = false; this.G.co?.killed(e, crit); this.die(e); this.remove(e); this.G.onKill(e, crit); }
  gone(e) { e.alive = false; this.die(e, true); this.remove(e); } // 隊友打掉的：只放效果，不算自己的擊殺
  die(e, far) {
    const G = this.G; if (e.T.inst) return G.horde.die(e, far); const c = this.center(e, new V()), pan = G.pan(c), vol = G.vol(c);
    if (e.T.boss) { for (let i = 0; i < 7; i++) G.later(i * .22, () => { t2.set(c.x + (R() - .5) * 8, c.y + (R() - .3) * 5, c.z + (R() - .5) * 8); G.fx.boom(t2, 5, CORAL); A.play('boom', .9, .8); }); A.play('bigboom', 1); G.shake(1.2); }
    else if (e.type === 'roller' && !e.cut) this.blast(c, far); // 用刀拆掉引信就不會爆
    else { G.fx.boom(c, e.type === 'sluice' ? 3.4 : 1.9, CORAL); G.fx.spray(c, 10, 7, e.type === 'lantern' ? '#e9dcc0' : '#d8442a', .16, null, 15, 1.1); A.play(R() < .5 ? 'boom' : 'boom2', .6 * vol * (G.quiet ? .3 : 1), e.type === 'sluice' ? .75 : 1.15, pan); }
  }
  // 滾雷爆炸：不分敵我，會引爆旁邊的滾雷
  blast(c, far) {
    const G = this.G, P = G.p; c = c.clone(); G.fx.boom(c, 4.2, CORAL); A.play('boom', .9 * G.vol(c), .9, G.pan(c)); G.shake(.6 * G.vol(c)); const d = Math.hypot(P.pos.x - c.x, P.pos.y + .8 - c.y, P.pos.z - c.z); if (d < 4) G.hurt(27 * (1 - d / 4 * .55), c, '滾雷爆炸');
    if (!far && G.place) G.board.blast(c, 4, 3); if (!far) G.later(.1, () => { for (const x of [...this.list]) { const q = Math.max(0, this.center(x, t2).distanceTo(c) - (x.T.boss ? x.T.R : 0)); if (q < 4.8) this.damage(x, 150 * (1 + (G.wave - 1) * .12) * (1 - q / 4.8 * .5), x.pos); } });
  }
  remove(e) { const i = this.list.indexOf(e); e.alive = false; if (i < 0) return; /* 只回收一次，否則兩隻會共用一個身體 */ this.list.splice(i, 1); this.G.scene.remove(e.m); this.pool[e.type].push(e.m); }
  clear() { while (this.list.length) this.remove(this.list[0]); this.shots.length = 0; this.im.count = this.bl.count = this.lk.count = this.sh.count = this.tm.count = 0; }
  center(e, out) { return out.set(e.pos.x, e.pos.y + (e.cy ?? e.T.c) * e.s, e.pos.z); }
  turn(e, yaw, k) { let d = yaw - e.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); e.yaw += d * Math.min(1, k); return Math.abs(d); }

  update(dt) {
    const G = this.G, P = G.p, eye = t2.set(P.pos.x, P.pos.y + 1.2, P.pos.z).clone(), L = this.list; this.nl = 0; this.busy = true; const GE = G.gear, eye0 = eye, lp = new V(); if (this.ext) { this.beam(...this.ext); this.ext = null; }
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.T.boss || b.T.boss) continue; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, dy = Math.abs(b.pos.y - a.pos.y), r = a.T.r + b.T.r, d2 = dx * dx + dz * dz; if (d2 < r * r && dy < 1.5 && d2 > 1e-4) { const d = Math.sqrt(d2), k = (r - d) / d * dt * 4; this.nudge(a, -dx * k, -dz * k); this.nudge(b, dx * k, dz * k); } }
    for (const e of [...L]) {
      if (!e.alive) continue; e.t += dt; e.cd -= dt; if (e.ward > 0) e.ward -= dt; if (e.tg > 0) e.tg -= dt; if (e.st && R() < dt * 3 * Math.min(6, e.st)) G.fx.spray(this.center(e, t1), 1, 2, MINT, .05, null, 0, .3);
      if (e.flash > 0 && (e.flash -= dt) <= 0) e.m.traverse(o => { if (o.isMesh && !o.userData.gh) o.material = o.userData.mat; });
      if (e.net) { if (e.mark > 0) e.mark -= dt; this.puppet(e, dt); e.m.position.copy(e.pos); e.m.rotation.y = e.yaw; continue; }
      const lu = GE?.lure(e), at = lu || P.pos, eye = lu ? lp.set(lu.x, lu.y + 1, lu.z) : eye0, dx = at.x - e.pos.x, dz = at.z - e.pos.z, d = Math.hypot(dx, dz) || 1, dy = at.y - e.pos.y; let q = e.lit && !e.T.boss && e.type !== 'brute' ? dt * .74 : dt; if (e.slow > 0) { e.slow -= dt; q = dt * .35; if (R() < dt * 8) G.fx.spray(this.center(e, t1), 1, 1.2, '#bfeaff', .06, null, 2); }
      if (e.burn > 0) { e.burn -= dt; e.hp -= e.bd * dt; if (R() < dt * 12) G.fx.puff(this.center(e, t1), .35, .9, .35, '#ff7a30', .5, 1, 1.4, e.T.r); if (e.hp <= 0) { this.kill(e); continue; } }
      if (e.mark > 0) e.mark -= dt; if (e.blind > 0) { e.blind -= dt; if (R() < dt * 9) G.fx.spray(this.center(e, t1), 1, 1.6, '#fff6df', .07, null, 0, .4); }
      if (e.push) { const u = e.push, n = 3; u.t -= dt; for (let i = 0; i < n; i++) { const x = e.pos.x + u.x * dt / n, z = e.pos.z + u.z * dt / n; if (Math.max(Math.abs(x), Math.abs(z)) < HALF - .5 && (FREE[e.type] ? groundAt(x, z, e.pos.y, 60) < e.pos.y - .3 : ground(x, z) - e.pos.y < .6)) { e.pos.x = x; e.pos.z = z; } } const f = Math.exp(-dt * 4); u.x *= f; u.z *= f; if (u.t <= 0) e.push = null; }
      if (e.stun > 0 && !e.T.boss) { e.stun -= dt; if (e.ice > 0) e.ice -= dt; e.wind = 0; if (e.T.inst) { e.act = ''; e.leap = 0; } e.cd = Math.max(e.cd, .5); if (FREE[e.type]) { e.v.multiplyScalar(Math.exp(-dt * 4)); const g = groundAt(e.pos.x, e.pos.z, e.pos.y, 0); if (e.pos.y > g + 1.1) e.pos.y -= dt * 1.3; } else this.settle(e, dt, 0); if (R() < dt * 14) G.fx.spray(this.center(e, t1), 1, e.ice > 0 ? 1 : 2.5, e.ice > 0 ? '#cdeef8' : MINT, .05, null, 4, .3); e.m.position.copy(e.pos); e.m.rotation.y = e.yaw; e.m.rotation.z = e.stun > 0 && !(e.ice > 0) ? Math.sin(e.t * 34) * .05 : 0; continue; }
      if (e.calm) { if (!(e.m.visible = d < 46)) continue; this.calm(e, q); } else { G.mute = this.lu = !!lu; const x0 = e.pos.x, z0 = e.pos.z; this[e.type](e, q, dx, dz, d, dy, eye); G.mute = this.lu = false; if (BOARDS.length && e.alive && !e.T.inst && !e.T.boss) { const b = shut(e.pos.x, e.pos.z); if (b && !shut(x0, z0) && e.pos.y < b.top + .3) { e.pos.x = x0; e.pos.z = z0; } } if (e.alive) GE?.block(e, q); }
      if (e.alive && e.T.keep && !e.asleep && Math.abs(dy) < 1.7) { const ex = e.pos.x - P.pos.x, ez = e.pos.z - P.pos.z, l = Math.hypot(ex, ez) || .01; if (l < e.T.keep) { const k = (e.T.keep - l) / l * Math.min(1, dt * 14); this.nudge(e, ex * k, ez * k); } }
      e.m.position.copy(e.pos); e.m.rotation.y = e.yaw;
    }
    this.busy = false; let n = 0; const m = new THREE.Matrix4();
    for (let i = this.shots.length - 1; i >= 0; i--) { const s = this.shots[i]; s.life -= dt; s.v.y -= s.g * dt; t1.copy(s.p); s.p.addScaledVector(s.v, dt); let dead = s.life <= 0; if (GE?.stop(t1, s.p)) { this.shots.splice(i, 1); G.fx.spray(s.p, 8, 5, MINT, .06); A.play('hit1', .35 * G.vol(s.p), .8, G.pan(s.p)); continue; } const g = ground(s.p.x, s.p.z, -9);
      if (s.boom) { if (s.v.y < 0 && s.p.y <= g + .1) { dead = true; if (s.by === '嘔屍') { G.horde.puddle(s.p); G.fx.spray(s.p, 22, 5, '#a8e03c', .09); A.splat(.8 * G.vol(s.p), G.pan(s.p)); } else { G.fx.boom(s.p, s.boom, CORAL); A.play('boom', .5 * G.vol(s.p), 1, G.pan(s.p)); } const q = Math.hypot(P.pos.x - s.p.x, (P.pos.y + .6 - s.p.y), P.pos.z - s.p.z); if (q < s.boom) G.hurt(s.dmg * (1 - q / s.boom * .5), s.p, s.by); } }
      else { if (s.p.y < g || roofHit(s.p)) { dead = true; G.fx.spray(s.p, 5, 4, CORAL, .04); } const hx = s.p.x - P.pos.x, hz = s.p.z - P.pos.z, hy = s.p.y - P.pos.y; if (hx * hx + hz * hz < .24 && hy > 0 && hy < P.h + .25) { dead = true; G.hurt(s.dmg, s.p, s.by); } }
      if (dead) { this.shots.splice(i, 1); continue; } m.makeScale(s.r, s.r, s.r).setPosition(s.p); this.im.setMatrixAt(n++, m); }
    this.im.count = n; this.im.instanceMatrix.needsUpdate = true;
    n = 0; for (const e of L) if (e.ward > 0 && n < 24) { const r = (e.type === 'sluice' ? 1.2 : e.type === 'hook' ? .95 : e.type === 'brute' ? .95 : e.type === 'pincer' ? .82 : .62) * e.s; this.sh.setMatrixAt(n++, m.makeScale(r, r, r).setPosition(this.center(e, t1))); } this.sh.count = n; this.sh.instanceMatrix.needsUpdate = true; this.sh.material.uniforms.t.value = G.time % 100;
    n = 0; for (const e of L) if (e.tg > 0 && e.alive && n < 24) { this.center(e, t1); const d = t1.distanceTo(G.fx.cam.position), a = Math.max(0, 1 - (G.time - e.tg0) * 5), s = Math.max(d * .07, Math.min(3.4, (e.T.boss ? e.T.R * .8 : e.T.r * 1.7) * (e.T.boss ? 1 : e.s))) * (1 + a * 1.4) * (e.tg < .5 ? e.tg * 2 : 1); this.tm.setMatrixAt(n++, m.compose(t1, G.fx.cam.quaternion, sv.set(s, s, s))); } this.tm.count = n; this.tm.instanceMatrix.needsUpdate = true;
    this.lk.count = this.nl; this.lk.instanceMatrix.needsUpdate = true; if (this.lk.instanceColor) this.lk.instanceColor.needsUpdate = true;
    n = 0; for (const e of L) { if (e.T.boss || n >= 64) continue; const g = ground(e.pos.x, e.pos.z, -9), h = e.pos.y - g; if (h > 7 || g < G.water) continue; const w = (e.type === 'sluice' ? 1.9 : e.type === 'brute' ? 4.3 : e.type === 'lantern' ? 1.2 : e.type === 'giant' ? 2.3 : e.T.inst ? 1.05 : 1.5) * (1 - h * .09); this.bl.setMatrixAt(n++, m.makeScale(w, 1, w).setPosition(e.pos.x, g + .015, e.pos.z)); } this.bl.count = n; this.bl.instanceMatrix.needsUpdate = true;
  }
  nudge(e, x, z) { if (e.T.boss || e.asleep) return; if (e.net) { if (!this.busy) { e.nx = (e.nx || 0) + x; e.nz = (e.nz || 0) + z; } return; } if (e.type === 'brute' || e.type === 'giant') { x *= .2; z *= .2; } if (FREE[e.type] || Math.abs(ground(e.pos.x + x, e.pos.z + z) - e.pos.y) < .6) { e.pos.x += x; e.pos.z += z; } }

  // 隊友那邊在算的怪：位置由連線補間，這裡只做動作
  puppet(e, dt) {
    const G = this.G; G.co.pose(e, dt); if (e.wind > 0) e.wind -= dt; const p = e.parts, sp = e.sp || 0, mv = Math.min(1, sp / 2.5), k = Math.min(1, dt * 16), fired = e.pw > 0 && !(e.wind > 0), tg = G.co.body(e.net, new V()); e.pw = Math.max(0, e.wind); if (fired) e.lunge = .22; e.lunge = Math.max(0, (e.lunge || 0) - dt); if (e.vs > 0) e.vs -= dt; e.m.rotation.z = e.vs > 0 ? Math.sin(e.t * 34) * .05 : 0; if (e.vs > 0 && R() < dt * 12) G.fx.spray(this.center(e, t1), 1, 2.5, MINT, .05, null, 4, .3); if (e.vf & 16 && R() < dt * 10) G.fx.puff(this.center(e, t1), .35, .9, .35, '#ff7a30', .5, 1, 1.4, e.T.r);
    if (e.T.inst) G.horde.puppet(e, dt, fired);
    else if (e.type === 'pincer') { const w = e.t * 13, ln = Math.min(1, e.lunge / .1); p.body.rotation.x += ((e.wind > 0 ? -.16 : ln * .16 + mv * .10) - p.body.rotation.x) * k; p.body.position.z = ln * .45; p.body.position.y = .035 * Math.abs(Math.sin(w * .5)) * mv; this.gait(p, w * .72, mv, .62); const c = e.wind > 0 ? -1.75 : e.lunge > 0 ? .45 : Math.sin(e.t * 3) * .08; for (const [q, s] of [[p.clawL, 1], [p.clawR, -1]]) q.rotation.x += (c + s * Math.sin(w * .72) * .22 * mv - q.rotation.x) * k; }
    else if (e.type === 'roller') { p.ball.rotation.x += sp / .44 * dt; p.body.scale.setScalar(e.wind > 0 ? 1 + (.62 - e.wind) * .22 : 1); if (e.wind > 0 && (e.bp = (e.bp || 0) - dt) <= 0) { e.bp = .12; A.play('click', .6 * G.vol(e.pos), 2.2, G.pan(e.pos)); G.fx.spray(this.center(e, t1), 4, 3, CORAL, .06); } }
    else if (e.type === 'tender') this.link(e, dt, mv);
    else if (e.type === 'lantern') { p.rotor0.rotation.y += dt * 22; for (let i = 0; i < 6; i++) { p['tent' + i].rotation.x = Math.sin(e.t * 2.1 + i * 1.3) * .16 - Math.min(.5, sp * .05); p['tent' + i].rotation.z = Math.cos(e.t * 1.7 + i * 2.1) * .14; } p.body.rotation.x = Math.min(.4, sp * .045); if (e.wind > 0 && R() < dt * 30) G.fx.spray(this.world(e, [0, .03, .36], t1), 1, .8, CORAL, .05, null, 0, .2); }
    else if (e.type === 'sluice') { const w = e.t * 4.4; p.body.position.y = Math.abs(Math.sin(w)) * .06 * mv; p.shield.rotation.y = e.wind > 0 ? -.55 : 0; this.gait(p, w, mv, .34); }
    else if (e.type === 'hook') { const w = e.t * 10; p.body.position.y = Math.abs(Math.sin(w * .8)) * .04 * mv; this.gait(p, w * .8, mv, .5); if (e.pg && tg) this.beam(this.world(e, [0, .985, .74], new V()), tg, .035, STEEL); }
    else if (e.type === 'spotter') { for (const n of ['rotorL', 'rotorR']) p[n].rotation.y += dt * 40; if (tg) { const o = this.world(e, [0, -.12, .15], new V()), d = tg.clone().sub(o); p.gun.rotation.x = Math.atan2(-d.y, Math.hypot(d.x, d.z)); const mz = o.clone().addScaledVector(d.normalize(), 1.5 * e.s); if (e.wind > 0) this.beam(mz, tg.clone().addScaledVector(d, -2.2), e.wind < .42 ? .045 : .016, e.wind < .42 ? LOCK : AIM); if (fired) { A.play('arc', .5 * G.vol(e.pos), .55, G.pan(e.pos)); for (let i = 0; i < 3; i++) G.fx.tracer(mz, tg.clone().addScaledVector(d, 3), .09, CORAL); } } }
    else if (e.T.boss && e.type !== 'dredger') this[e.type + '_'](e, dt);
    else if (e.type === 'dredger') { p.wheel.rotation.x += dt * (e.wind > 0 ? 7 : 1.6); p.arm.rotation.x = Math.sin(e.t * .7) * .09; for (let i = 0; i < 4; i++) p['leg' + i].rotation.x = Math.sin(e.t * 1.5 + i * 1.7) * .08; p.core.position.y = (p.core.userData.y ??= p.core.position.y) - (e.wind > 0 ? .35 : 0); }
  }
  // 還沒發現人：在原地附近巡邏
  calm(e, dt) {
    e.home ||= e.pos.clone(); e.rest = (e.rest ?? R() * 3) - dt; e.wind = 0; e.cd = Math.max(e.cd, 1); e.see = 1; let k = .02, gx = Math.sin(e.yaw), gz = Math.cos(e.yaw);
    if (!e.goal && e.rest <= 0) { e.rest = .5; const h = ground(e.pos.x, e.pos.z); for (let i = 0; i < 5 && !e.goal; i++) { const a = R() * 6.28, l = 2 + R() * 5, x = e.home.x + Math.cos(a) * l, z = e.home.z + Math.sin(a) * l; let ok = Math.max(Math.abs(x), Math.abs(z)) < HALF - 1; for (let j = 1; j <= 6 && ok; j++) if (Math.abs(ground(e.pos.x + (x - e.pos.x) * j / 6, e.pos.z + (z - e.pos.z) * j / 6) - h) > .5) ok = false; if (ok) { e.goal = [x, z]; e.gt = 0; } } }
    if (e.goal) { const x = e.goal[0] - e.pos.x, z = e.goal[1] - e.pos.z, l = Math.hypot(x, z); if (l < .5 || (e.gt += dt) > 8) { e.goal = null; e.rest = 1.5 + R() * 4; } else { gx = x / l; gz = z / l; k = .42; } } else e.yaw += Math.sin(e.t * .7 + e.ph) * .5 * dt;
    if (e.al > .3) { k = .02; e.yaw += Math.max(-dt * 2, Math.min(dt * 2, Math.atan2(Math.sin(Math.atan2(this.G.p.pos.x - e.pos.x, this.G.p.pos.z - e.pos.z) - e.yaw), Math.cos(Math.atan2(this.G.p.pos.x - e.pos.x, this.G.p.pos.z - e.pos.z) - e.yaw)))); gx = Math.sin(e.yaw); gz = Math.cos(e.yaw); }
    this[e.type](e, dt * k, gx * 20, gz * 20, 20, 0, e.pos);
  }
  pincer(e, dt, dx, dz, d, dy) {
    const G = this.G, near = d < 3.7 && Math.abs(dy) < 1.7; let spd = e.T.spd * G.spdMul, climb = 0;
    if (e.wind > 0) { e.wind -= dt; spd = 0; this.turn(e, Math.atan2(dx, dz), dt * 9); if (e.wind <= 0) { if (d < 4.15 && Math.abs(dy) < 1.9) G.hurt(11, e.pos, e.T.name); e.lunge = .22; e.cd = .75; } }
    else if (near && e.cd <= 0) { e.wind = .34; A.play('hit3', .5 * G.vol(e.pos), 1.5, G.pan(e.pos)); }
    else if (!near) climb = this.walk(e, dt, dx, dz, d, dy, spd);
    this.settle(e, dt, climb);
    e.lunge = Math.max(0, (e.lunge || 0) - dt); const p = e.parts, mv = spd > 0 && !near ? 1 : .15, w = e.t * 13;
    const ln = Math.min(1, e.lunge / .1), tl = climb ? -.45 : e.wind > 0 ? -.16 : ln * .16 + mv * .10; p.body.rotation.x += (tl - p.body.rotation.x) * Math.min(1, dt * 16); p.body.position.z = ln * .45; p.body.position.y = .035 * Math.abs(Math.sin(w * .5)) * mv; this.gait(p, w * .72, mv, .62);
    const c = e.wind > 0 ? -1.75 : e.lunge > 0 ? .45 : Math.sin(e.t * 3) * .08; for (const [q, s] of [[p.clawL, 1], [p.clawR, -1]]) { q.rotation.x += (c + s * Math.sin(w * .72) * .22 * mv - q.rotation.x) * Math.min(1, dt * (e.lunge > 0 ? 40 : 18)); }
  }
  // 雙足走路：兩條腿前後交替
  gait(p, w, mv, a) { p.leg0.rotation.x = Math.sin(w) * a * mv; p.leg1.rotation.x = -Math.sin(w) * a * mv; }
  // 沿流場走路，遇牆就爬
  walk(e, dt, dx, dz, d, dy, spd) {
    const G = this.G;
      if (e.calm || this.lu || (e.over && ground(e.pos.x + dx / d * .55, e.pos.z + dz / d * .55) < 50)) t1.set(dx / d, 0, dz / d); else if (d < 3 && Math.abs(dy) < .8 && reach(e.pos, G.p.pos)) t1.set(dx / d, 0, dz / d); else if (!G.flowC.dir(e.pos.x, e.pos.z, t1)) t1.set(dx / d, 0, dz / d);
      if (d > 5) { const w = Math.sin(e.t * 1.7 + e.ph) * .45, c = Math.cos(w), s = Math.sin(w), x = t1.x * c - t1.z * s, z = t1.x * s + t1.z * c; if (Math.abs(ground(e.pos.x + x, e.pos.z + z) - e.pos.y) < .5) t1.set(x, 0, z); }
      if (e.T.inst) { const b = shut(e.pos.x + t1.x * .6, e.pos.z + t1.z * .6) || shut(e.pos.x + t1.x * .95, e.pos.z + t1.z * .95); if (b) { G.horde.atBoard(this, e, b, dt); return 0; } }
      else if (BOARDS.length) { const b = shut(e.pos.x + t1.x * .6, e.pos.z + t1.z * .6) || shut(e.pos.x + t1.x * 1.1, e.pos.z + t1.z * 1.1); if (b) { // 機械拆門：滾雷直接引爆，其他的一下一下砸
        this.turn(e, Math.atan2(b.x - e.pos.x, b.z - e.pos.z), dt * 7); if (e.type === 'roller') { if (!(e.wind > 0)) { e.wind = .62; e.bp = 0; G.fx.ring(e.pos.x, e.pos.z, 4, .62); } } else if ((e.brk = (e.brk ?? .5) - dt) <= 0) { e.brk = .95; e.lunge = .22; G.board.hit(b, BRK[e.type] || .5); } return 0; } }
      this.turn(e, Math.atan2(t1.x, t1.z), dt * 7); const here = ground(e.pos.x, e.pos.z), tall = (x, z) => ground(e.pos.x + x, e.pos.z + z) > here + 6 && here > -1; if (tall(t1.x * .55, t1.z * .55)) { if (!tall(0, Math.sign(t1.z || 1) * .55)) t1.set(0, 0, Math.sign(t1.z || 1)); else t1.set(Math.sign(t1.x || 1), 0, 0); if (tall(t1.x * .55, t1.z * .55)) t1.multiplyScalar(-1); }
      const nx = e.pos.x + t1.x * .55, nz = e.pos.z + t1.z * .55, g = Math.max(ground(nx, nz), here); if (e.calm && Math.abs(ground(nx, nz) - here) > .5) { e.goal = null; return 0; }
      if (g < 50 && g > e.pos.y + .5) { e.pos.y += dt * (e.T.climb || 4.6); e.vy = 0; return 1; } e.pos.x += t1.x * spd * dt; e.pos.z += t1.z * spd * dt; return 0;
  }
  settle(e, dt, climb) {
    const G = this.G;
    const lim = HALF - .4; e.pos.x = Math.max(-lim, Math.min(lim, e.pos.x)); e.pos.z = Math.max(-lim, Math.min(lim, e.pos.z));
    if (!climb) { const g = ground(e.pos.x, e.pos.z, 0); if (e.pos.y < g) e.pos.y = Math.min(g, e.pos.y + dt * 5); else if (e.pos.y > g) { e.vy = (e.vy || 0) - 20 * dt; e.pos.y = Math.max(g, e.pos.y + e.vy * dt); if (e.pos.y === g) e.vy = 0; } }
    if (e.pos.y < G.water - .2 && R() < dt * 9) G.fx.spray(t1.set(e.pos.x, G.water, e.pos.z), 3, 2.2, '#d9fff0', .06);
  }
  // 滾雷：衝過來，靠近後短暫預警再自爆
  roller(e, dt, dx, dz, d, dy) {
    const G = this.G; let climb = 0, spd = e.T.spd * G.spdMul * Math.min(1, .55 + e.t * .12);
    if (e.wind > 0) { e.wind -= dt; spd *= .45; if ((e.bp = (e.bp || 0) - dt) <= 0) { e.bp = .12; A.play('click', .6 * G.vol(e.pos), 2.2, G.pan(e.pos)); G.fx.spray(this.center(e, t1), 4, 3, CORAL, .06); } if (e.wind <= 0) { const c = this.center(e, new V()); G.co?.killed(e, 0, 1); this.remove(e); this.blast(c); return; } }
    else if (d < 3 && Math.abs(dy) < 3.3) { e.wind = .62; e.bp = 0; G.fx.ring(e.pos.x, e.pos.z, 4, .62); }
    if (d > .9) climb = this.walk(e, dt, dx, dz, d, dy, spd); this.settle(e, dt, climb); e.parts.ball.rotation.x += (climb ? 4 : spd) / .44 * dt; e.parts.body.position.y = e.wind > 0 ? (R() - .5) * .08 : 0; e.parts.body.scale.setScalar(e.wind > 0 ? 1 + (.62 - e.wind) * .22 : 1);
  }
  // 修工：躲在後面，替最近三台機械上護盾
  tender(e, dt, dx, dz, d, dy) {
    const G = this.G, spd = e.T.spd * G.spdMul; let climb = 0, mv = 0;
    if (d > 19) { climb = this.walk(e, dt, dx, dz, d, dy, spd); mv = 1; }
    else if (d < 12) { const a = Math.sin(e.t * .5 + e.ph) * .8, x = -(dx * Math.cos(a) - dz * Math.sin(a)) / d, z = -(dx * Math.sin(a) + dz * Math.cos(a)) / d, nx = e.pos.x + x * spd * 1.15 * dt, nz = e.pos.z + z * spd * 1.15 * dt; this.turn(e, Math.atan2(dx, dz), dt * 4); if (Math.abs(ground(e.pos.x + x * .6, e.pos.z + z * .6) - e.pos.y) < 1.3) { e.pos.x = nx; e.pos.z = nz; mv = 1; } }
    else this.turn(e, Math.atan2(dx, dz), dt * 4);
    this.settle(e, dt, climb); this.link(e, dt, mv);
  }
  link(e, dt, mv) {
    const G = this.G; if ((e.see = (e.see || 0) - dt) <= 0) { e.see = .35; e.lnk = this.list.filter(x => x !== e && x.type !== 'tender' && !x.T.boss && x.type !== 'spotter' && x.pos.distanceTo(e.pos) < 11).sort((a, b) => a.pos.distanceTo(e.pos) - b.pos.distanceTo(e.pos)).slice(0, 3); if (e.lnk.length && !e.told) { e.told = 1; A.play('zap', .5 * G.vol(e.pos), .7, G.pan(e.pos)); } }
    const o = this.world(e, [0, 1.72, 0], new V()); for (const x of e.lnk || []) { if (!x.alive) continue; x.ward = .45; this.beam(o, this.center(x, new V()), .022 + Math.sin(e.t * 20) * .006, ICE); }
    e.parts.dish.rotation.y += dt * (e.lnk?.length ? 7 : 1.5); const w = e.t * 11; e.parts.body.position.y = Math.sin(w) * .02 * mv; for (let i = 0; i < 4; i++) { const l = e.parts['leg' + i], f = w + (i % 2) * Math.PI; l.rotation.y = Math.sin(f) * .26 * mv; l.rotation.x = Math.max(0, Math.cos(f)) * .14 * mv; }
  }
  // 望潮：停在甲板外，瞄準線先跟人、再鎖定，鎖定後離開線上就打不中
  spotter(e, dt, dx, dz, d, dy, eye) {
    const G = this.G; e.a ??= Math.atan2(e.pos.z, e.pos.x); const nr = G.mp.near, rr = nr ? 32 : HALF + 4; t1.set((nr ? G.p.pos.x : 0) + Math.cos(e.a) * rr, (G.mp.fly || 8.5) + Math.sin(e.t * .8 + e.ph) * .8, (nr ? G.p.pos.z : 0) + Math.sin(e.a) * rr).sub(e.pos); const far = t1.length(), sp = Math.min(e.T.spd * G.spdMul, far * 1.2); e.v.lerp(t1.multiplyScalar(sp / (far || 1)), Math.min(1, dt * 2)); if (!(e.wind > 0)) e.pos.addScaledVector(e.v, dt);
    const tg = e.aim ||= eye.clone(), lock = e.wind > 0 && e.wind < .42; if (!lock) tg.lerp(e.blind > 0 ? t2.set(eye.x + Math.sin(e.t * 1.9) * 5, eye.y + 1.5, eye.z + Math.cos(e.t * 2.3) * 5) : eye, Math.min(1, dt * 5)); const ax = tg.x - e.pos.x, az = tg.z - e.pos.z; this.turn(e, Math.atan2(ax, az), dt * 5); const o = this.world(e, [0, -.12, .15], new V()); e.parts.gun.rotation.x = Math.atan2(o.y - tg.y, Math.hypot(ax, az)); e.m.rotation.z = -e.v.x * .01;
    for (const n of ['rotorL', 'rotorR']) e.parts[n].rotation.y += dt * 40;
    if (e.wind > 0) {
      const w0 = e.wind; e.wind -= dt; const dir = tg.clone().sub(o).normalize(), mz = o.clone().addScaledVector(dir, 1.5 * e.s), L = Math.max(1, tg.distanceTo(mz)), end = mz.clone().addScaledVector(dir, L + 3), near = mz.clone().addScaledVector(dir, Math.max(1, L - 2.2)); if (w0 >= .42 && e.wind < .42) A.play('hit1', .8, .7, G.pan(e.pos)); const gl = lock ? .34 + Math.sin(e.t * 60) * .08 : .10 + (1.7 - e.wind) * .06; this.beam(mz, near, lock ? .045 : .016, lock ? LOCK : AIM); this.beam(mz, t2.copy(mz).addScaledVector(dir, .06).clone(), gl, lock ? LOCK : AIM); if (lock) G.fx.spray(mz, 1, 1, CORAL, .08, null, 0, .15);
      if (e.wind <= 0) { A.play('arc', .7, .55, G.pan(e.pos)); for (let i = 0; i < 3; i++) G.fx.tracer(mz, end, .09, CORAL); G.fx.spray(tg, 14, 6, CORAL, .06); t2.set(G.p.pos.x, G.p.pos.y + G.p.h * .55, G.p.pos.z).sub(mz); const b = t2.dot(dir), q = Math.sqrt(Math.max(0, t2.lengthSq() - b * b)); if (q < .8 && canSee(mz, eye) && !G.gear?.stop(mz, eye.clone())) G.hurt(26, e.pos, e.T.name); e.cd = 3.4 + R() * 1.6; e.a += e.side * (.5 + R() * .7); if (R() < .3) e.side *= -1; }
    } else if (e.cd <= 0 && far < 5) { if (canSee(e.pos, eye)) { e.wind = 1.7; A.play('sw', .7, .6, G.pan(e.pos)); } else { e.cd = .8; e.a += e.side * .5; } }
  }
  lantern(e, dt, dx, dz, d, dy, eye) {
    const G = this.G, want = 11, r = (d - want) / 6, tx = dx / d * Math.max(-1, Math.min(1, r)) + dz / d * e.side * .7, tz = dz / d * Math.max(-1, Math.min(1, r)) - dx / d * e.side * .7;
    const g = Math.max(groundAt(e.pos.x, e.pos.z, e.pos.y, 0), groundAt(e.pos.x + e.v.x * .4, e.pos.z + e.v.z * .4, e.pos.y, 0)), cl = ceil(e.pos.x, e.pos.z), ty = Math.min(cl > e.pos.y ? cl - .7 : 99, e.calm ? g + 2.4 : Math.max(g + 1.6, G.p.pos.y + 3 + Math.sin(e.t * 1.3 + e.ph) * 1.1));
    const k = Math.min(1, dt * 2.2); e.v.x += (tx * e.T.spd * G.spdMul - e.v.x) * k; e.v.z += (tz * e.T.spd * G.spdMul - e.v.z) * k; e.v.y += ((ty - e.pos.y) * 2.2 - e.v.y) * Math.min(1, dt * 4); e.pos.addScaledVector(e.v, dt); if (e.pos.y < g + .8) e.pos.y = g + .8;
    if (R() < dt * .15) e.side *= -1; this.turn(e, Math.atan2(dx, dz), dt * 6);
    if (e.wind > 0) { e.wind -= dt; if (R() < dt * 30) G.fx.spray(this.world(e, [0, .03, .36], t1), 1, .8, CORAL, .05, null, 0, .2); if (e.wind <= 0) { this.world(e, [0, .03, .36], t1); const o = t1.clone(), v = eye.clone().addScaledVector(G.p.vel, d / 21 * .45).sub(o).normalize().multiplyScalar(17); const w = e.blind > 0 ? 17 : 1.3; v.x += (R() - .5) * w; v.z += (R() - .5) * w; if (w > 2) v.y += R() * 5; this.shoot(o, v, { dmg: 8, by: e.T.name }); A.play('eshot', .4 * G.vol(e.pos), 1, G.pan(e.pos)); } }
    else if (e.cd <= 0 && d < 34) { e.cd = 1.9 + R() * 1.5; if (canSee(e.pos, eye)) e.wind = .45; }
    e.m.rotation.z = -e.v.x * .02; e.parts.rotor0.rotation.y += dt * 22; for (let i = 0; i < 6; i++) { const q = e.parts['tent' + i]; q.rotation.x = Math.sin(e.t * 2.1 + i * 1.3) * .16 - Math.min(.5, Math.hypot(e.v.x, e.v.z) * .05) * (r > 0 ? -1 : 1); q.rotation.z = Math.cos(e.t * 1.7 + i * 2.1) * .14; } e.parts.body.rotation.x = Math.min(.4, Math.hypot(e.v.x, e.v.z) * .045) * (r > 0 ? 1 : -.6);
  }
  sluice(e, dt, dx, dz, d, dy, eye) {
    const G = this.G, g = ground(e.pos.x, e.pos.z, 0);
    if (e.pos.y > g + .05) { e.vy = (e.vy || 0) - 24 * dt; e.pos.y = Math.max(g, e.pos.y + e.vy * dt); if (e.pos.y <= g + .05) { if (e.vy < -12) { G.shake(.5); A.play('bigboom', .8 * G.vol(e.pos), 1.2); G.fx.spray(e.pos, 22, 7, '#c9b79a', .12); if (d < 4) G.hurt(15, e.pos, e.T.name); } e.vy = 0; } } else e.pos.y = g;
    if ((e.see = (e.see || 0) - dt) <= 0) { e.see = .3; e.los = canSee(t1.set(e.pos.x, e.pos.y + 1.9, e.pos.z), eye); }
    this.turn(e, Math.atan2(dx, dz), dt * 1.25); let mv = 0; const wade = G.water > e.pos.y + .4 ? .7 : 1;
    if (e.wind <= 0 && (!e.los || d > (this.lu ? 4 : 13)) && (e.calm || this.lu ? t1.set(dx / d, 0, dz / d) : G.flowG.dir(e.pos.x, e.pos.z, t1) || G.flowC.dir(e.pos.x, e.pos.z, t1))) { mv = 1; const s = e.T.spd * wade * G.spdMul, nx = e.pos.x + t1.x * s * dt, nz = e.pos.z + t1.z * s * dt, h = ground(nx, nz); if (h - e.pos.y < .7) { e.pos.x = nx; e.pos.z = nz; } }
    if (e.wind > 0) { e.wind -= dt; e.sh -= dt; if (e.wind < 1 && e.sh <= 0) { e.sh = .17; const o = this.world(e, [.385, 1.6, .85], new V()), v = eye.clone().sub(o).normalize().multiplyScalar(23); v.x += (R() - .5) * 2.2; v.y += (R() - .5) * 1.4; v.z += (R() - .5) * 2.2; this.shoot(o, v, { dmg: 7, r: .19, by: e.T.name }); G.fx.spray(o, 3, 3, CORAL, .06); A.play('eshot', .5 * G.vol(e.pos), .62, G.pan(e.pos)); } }
    else if (e.cd <= 0 && e.los && d < 38) { e.wind = 1.7; e.sh = 0; e.cd = 4.2; A.play('door', .7 * G.vol(e.pos), .8, G.pan(e.pos)); }
    const p = e.parts, w = e.t * 4.4; p.body.position.y = Math.abs(Math.sin(w)) * .06 * mv; p.gun.position.z = p.gun.userData.z ??= p.gun.position.z; if (e.wind > 0 && e.wind < 1) p.gun.position.z -= R() * .07; p.shield.rotation.y = e.wind > 0 ? -.55 : 0;
    this.gait(p, w, mv, .34);
  }
  // 拖纜：站定後瞄準，射出鋼纜把人拖過去；打牠、躲到掩體後就會鬆開
  hook(e, dt, dx, dz, d, dy, eye) {
    const G = this.G, P = G.p, p = e.parts, spd = e.T.spd * G.spdMul; let climb = 0, mv = 0; if ((e.see = (e.see || 0) - dt) <= 0) { e.see = .2; e.los = canSee(t1.set(e.pos.x, e.pos.y + 1.2, e.pos.z), eye); }
    const o = this.world(e, [0, .985, .74], new V());
    if (e.grab > 0) { e.grab -= dt; this.turn(e, Math.atan2(dx, dz), dt * 8); const hand = t2.set(P.pos.x, P.pos.y + 1.0, P.pos.z).clone(); this.beam(o, hand, .035, STEEL); p.drum.rotation.x -= dt * 14;
      if (d > 3) { const v = 5.2, k = Math.min(1, dt * 14); P.vel.x += (-dx / d * v - P.vel.x) * k; P.vel.z += (-dz / d * v - P.vel.z) * k; } P.grabbed = .12; if ((e.bite = (e.bite || 0) - dt) <= 0) { e.bite = .5; G.hurt(3.2, e.pos, e.T.name); A.play('hit3', .35, .7); }
      if (e.grab <= 0 || !e.los || e.hp < e.ghp || G.state !== 'play') { e.grab = 0; e.cd = 7 + R() * 3; A.play('hit1', .6, .6, G.pan(e.pos)); G.fx.spray(hand, 10, 5, '#ffd9a0', .04); } }
    else if (e.wind > 0) { const w0 = e.wind; e.wind -= dt; const tg = e.aim; if (e.wind > .28) tg.lerp(eye, Math.min(1, dt * 7)); this.turn(e, Math.atan2(tg.x - e.pos.x, tg.z - e.pos.z), dt * 9); this.beam(o, tg.clone().addScaledVector(t1.copy(tg).sub(o).normalize(), 3), e.wind > .28 ? .012 : .03, e.wind > .28 ? AIM : LOCK); if (w0 >= .28 && e.wind < .28) A.play('click', .8, .7, G.pan(e.pos));
      if (e.wind <= 0) { A.play('thrust', .7, 1.8, G.pan(e.pos), .15); const dir = tg.clone().sub(o).normalize(), q = t1.set(P.pos.x, P.pos.y + P.h * .55, P.pos.z).sub(o), b = q.dot(dir), m = Math.sqrt(Math.max(0, q.lengthSq() - b * b)); for (let i = 0; i < 2; i++) G.fx.tracer(o, tg, .06, STEEL); if (b > 0 && b < 24 && m < .95 && e.los && G.state === 'play' && !this.lu && !G.gear?.stop(o, tg.clone())) { e.grab = 4.5; e.ghp = e.hp - e.max * .22; e.bite = .3; P.slide = 0; G.grabbed?.(e); } else e.cd = 3.5 + R() * 2; } }
    else if (d < 19 && d > 4 && e.los && e.cd <= 0) { e.wind = 1.05; e.aim = eye.clone(); A.play('sw', .8, .5, G.pan(e.pos)); }
    else if (d > 13 || !e.los) { climb = this.walk(e, dt, dx, dz, d, dy, spd); mv = 1; }
    else { this.turn(e, Math.atan2(dx, dz), dt * 5); if (d < 7) { const nx = e.pos.x - dx / d * spd * .8 * dt, nz = e.pos.z - dz / d * spd * .8 * dt; if (Math.abs(ground(nx, nz) - e.pos.y) < .6) { e.pos.x = nx; e.pos.z = nz; mv = 1; } } }
    this.settle(e, dt, climb); const w = e.t * 10; p.body.position.y = Math.abs(Math.sin(w * .8)) * .04 * mv; this.gait(p, w * .8, mv, .5);
  }
  // 蟄伏：大型螯工，睡著時不動；被燈照久、被打或靠太近才會醒
  brute(e, dt, dx, dz, d, dy) {
    const G = this.G, p = e.parts;
    if (e.asleep) { this.settle(e, dt, 0); const b = Math.sin(e.t * 1.1); p.body.position.y = -.20 + b * .02; p.body.rotation.x = .12; for (let i = 0; i < 6; i++) p['leg' + i].rotation.z = (i % 2 ? -1 : 1) * .18; p.clawL.rotation.x = p.clawR.rotation.x = .5;
      const run = Math.hypot(G.p.vel.x, G.p.vel.z) > 7; e.warn = Math.max(0, (e.warn || 0) + (e.lit ? dt / 1.4 : d < (run ? 7.5 : 5) && Math.abs(dy) < 3 ? dt / 1.1 : -dt * .5)); if (e.warn > .15 && R() < dt * 12) G.fx.spray(this.center(e, t1), 1, 2, CORAL, .07); if (e.warn >= 1) { e.asleep = false; G.woke?.(e); } return; }
    if (e.roar > 0) { e.roar -= dt; this.turn(e, Math.atan2(dx, dz), dt * 6); this.settle(e, dt, 0); p.body.rotation.x = -.5; p.clawL.rotation.x = p.clawR.rotation.x = -1.1 + Math.sin(e.t * 40) * .12; return; }
    const near = d < 4.6 && Math.abs(dy) < 2.6; let spd = e.T.spd * G.spdMul, climb = 0;
    if (e.wind > 0) { e.wind -= dt; spd = 0; this.turn(e, Math.atan2(dx, dz), dt * 7); if (e.wind <= 0) { if (d < 5.3 && Math.abs(dy) < 3) { G.hurt(27, e.pos, e.T.name); if (!this.lu) { G.p.vel.x += dx / d * 13; G.p.vel.z += dz / d * 13; G.p.vel.y = 6; G.p.ground = false; } } G.shake(.7); G.fx.ring(e.pos.x + dx / d * 2.4, e.pos.z + dz / d * 2.4, 2.4, .25); A.play('bigboom', .7 * G.vol(e.pos), 1.3, G.pan(e.pos)); e.lunge = .25; e.cd = 1.1; } }
    else if (near && e.cd <= 0) { e.wind = .55; A.play('tide', .5 * G.vol(e.pos), 2, G.pan(e.pos)); } else if (!near) climb = this.walk(e, dt, dx, dz, d, dy, spd);
    this.settle(e, dt, climb); e.lunge = Math.max(0, (e.lunge || 0) - dt); const mv = spd > 0 && !near ? 1 : .15, w = e.t * 9; p.body.rotation.x = climb ? -1.1 : e.wind > 0 ? -.5 : 0; p.body.position.z = e.lunge > 0 ? .4 : 0; p.body.position.y = .04 * Math.sin(w * 2) * mv; if (mv === 1 && !climb && Math.floor(w / Math.PI) !== e.stp) { e.stp = Math.floor(w / Math.PI); A.play('hit2', .5 * G.vol(e.pos), .5, G.pan(e.pos)); if (d < 14) G.shake(.12); }
    for (let i = 0; i < 6; i++) { const f = w + (i % 2 ^ (i >> 1 & 1) ? Math.PI : 0), l = p['leg' + i]; l.rotation.y = Math.sin(f) * .36 * mv; l.rotation.z = (i % 2 ? 1 : -1) * Math.max(0, Math.cos(f)) * .3 * mv; } const c = e.wind > 0 ? -1.2 : e.lunge > 0 ? .5 : Math.sin(e.t * 3) * .1; p.clawL.rotation.x = c; p.clawR.rotation.x = c;
  }
  // 頭目繞著平台在海裡走：吐泥彈、掀起潮浪、放出螯工
  dredger(e, dt, dx, dz, d, dy, eye) {
    const G = this.G, rage = e.hp < e.max * .5 ? 1 : 0; e.rise = Math.min(1, e.rise + dt * .3); let go = 1;
    if (G.mp.id !== 'deck' && e.rise >= 1) { // 有房子的地圖：被擋住就繞到最近的、看得到人的方位，看得到時走慢一點
      if ((e.see = (e.see || 0) - dt) <= 0) { e.see = .7; const E = G.co?.on ? G.co.mates().filter(p => p.s !== 1 && p.pos).map(p => new V(p.pos.x, p.pos.y + 1.6, p.pos.z)) : [], at = a => { const c = Math.cos(a), s = Math.sin(a), k = (HALF + 7) / Math.max(.8, Math.max(Math.abs(c), Math.abs(s))); t2.set(c * k, 3.4, s * k); return canSee(eye, t2) || E.some(p => canSee(p, t2)); }; e.go = 1; if (at(e.ang)) e.go = .3; else for (let i = 1; i < 24; i++) { const q = i * .13, l = at(e.ang + q * e.side), r = !l && at(e.ang - q * e.side); if (l || r) { if (r) e.side = -e.side; e.go = 5; break; } } } go = e.go; }
    if (go === 1 && HALF > 36) { const u = Math.atan2(G.p.pos.z, G.p.pos.x) - e.ang, v = Math.atan2(Math.sin(u), Math.cos(u)); if (Math.abs(v) > .7) e.side = Math.sign(v); } /* 大地圖：繞到人比較近的那一側 */ e.ang += dt * .055 * go * (1 + rage * .6) * e.side * (e.wind > 0 ? .2 : 1);
    const c = Math.cos(e.ang), s = Math.sin(e.ang), k = (HALF + 9) / Math.max(.8, Math.max(Math.abs(c), Math.abs(s))); e.pos.set(c * k, -13 + 10.6 * (1 - (1 - e.rise) ** 2) + Math.sin(e.t * .9) * .2, s * k);
    this.turn(e, Math.atan2(dx, dz), dt * .9); const p = e.parts; p.wheel.rotation.x += dt * (e.wind > 0 ? 7 : 1.6); p.arm.rotation.x = Math.sin(e.t * .7) * .09; for (let i = 0; i < 4; i++) p['leg' + i].rotation.x = Math.sin(e.t * 1.5 + i * 1.7) * .08;
    p.core.position.y = (p.core.userData.y ??= p.core.position.y) - (e.wind > 0 ? .35 : 0);
    if (e.rise < 1) { if (R() < dt * 20) G.fx.spray(t1.set(e.pos.x + (R() - .5) * 10, G.water, e.pos.z + (R() - .5) * 10), 4, 7, '#ffe6d0', .14); return; }
    if (e.wind > 0) { e.wind -= dt; e.sh -= dt; if (e.act === 0 && e.sh <= 0 && e.wind > .3) { e.sh = rage ? .26 : .34; const o = this.world(e, [0, 4.2, 3.4], new V()), T = 1.55, lm = HALF - 1, tx = Math.max(-lm, Math.min(lm, G.p.pos.x + G.p.vel.x * .7 + (R() - .5) * 9)), tz = Math.max(-lm, Math.min(lm, G.p.pos.z + G.p.vel.z * .7 + (R() - .5) * 9)), ty = ground(tx, tz, 0), gr = 16; this.shoot(o, new V((tx - o.x) / T, (ty - o.y) / T + gr * T / 2, (tz - o.z) / T), { boom: 3, dmg: 17, g: gr, r: .42 }); G.fx.ring(tx, tz, 3, T); A.play('thrust', .45, 1.6, G.pan(e.pos), .15); } return; }
    if (e.cd <= 0) { e.act = e.n++ % 3; e.cd = rage ? 4.4 : 6;
      if (e.act === 0) { e.wind = 2.6; e.sh = .5; } else if (e.act === 1) { e.wind = 1.2; G.surge(e.pos); } else { e.wind = .8; for (let i = 0; i < 2 + rage; i++) G.edgeSpawn('pincer'); G.say('小滿', `牠把螯工往${G.mp.at}丟，注意腳邊！`, 3); } }
  }
}
