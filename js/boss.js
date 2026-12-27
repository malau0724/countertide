// 每張地圖的頭目：沉港的跨櫃蟹、燈下村的走棚、遠潮號的錨鏈蛇、風場的葉鰩、海底隧道的盾構蟲（甲板是疏浚母機，寫在 enemies.js）
// 每隻三種招式輪流出（e.act 0～2），血量剩一半時變快。動作只看位置、面向、招式和時間，隊友那邊算的頭目畫起來才會一樣
import * as THREE from 'three';
import { ground, ceil, canSee, HALF } from './world.js';
import * as A from './audio.js';
import { Enemies, TYPE, CORAL, MINT } from './enemies.js';
const V = THREE.Vector3, R = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), t1 = new V(), t2 = new V(), t3 = new V(), HPI = Math.PI / 2;
// boss 頭目：推不動、電不倒；R 算爆炸距離時的半徑；call 出場字幕；segs 身體分幾節
Object.assign(TYPE.dredger, { boss: 1, R: 5, call: ['疏浚母機', '打亮著的駕駛窗與腹部泵心'] });
Object.assign(TYPE, {
  b_strad: { name: '跨櫃蟹', model: 'e_b_strad', hp: 2900, spd: 3.4, r: 3, R: 3, pts: 4000, s: 1, boss: 1, call: ['跨櫃蟹', '打貨櫃前面的眼睛，或鑽到底下打腹部'], c: .9,
    hit: [[-1.7, 1.75, 0, 1.45, .45], [1.7, 1.75, 0, 1.45, .45], [0, 1.75, 0, 1.45, .45], [-.66, 1.12, 1.86, .48, 1.8, 1], [.66, 1.12, 1.86, .48, 1.8, 1], [0, -.72, -.15, .85, 2.3, 1], [0, .15, -1.42, .6, 2.1, 1], [2.62, -1.4, 1.75, .6, .3, 0, 1], [-2.62, -1.4, 1.75, .6, .3, 0, 1], [2.62, -1.4, -1.75, .6, .3, 0, 1], [-2.62, -1.4, -1.75, .6, .3, 0, 1], [2.62, -3.6, 1.75, .5, .3, 0, 1], [-2.62, -3.6, 1.75, .5, .3, 0, 1], [2.62, -3.6, -1.75, .5, .3, 0, 1], [-2.62, -3.6, -1.75, .5, .3, 0, 1]] },
  b_stilt: { name: '走棚', model: 'e_b_stilt', hp: 2000, spd: 3.6, r: 3, R: 3, pts: 4000, s: 1, boss: 1, call: ['走棚', '打亮著的窗戶，或地板下的爐心'], c: 1,
    hit: [[-1, 1.3, 0, 1.6, .45], [1, 1.3, 0, 1.6, .45], [0, 2.4, 0, 1.4, .45], [-1.07, 1.5, 1.5, .58, 1.8, 1], [1.07, 1.5, 1.5, .58, 1.8, 1], [-1.07, 1.5, -1.5, .58, 1.8, 1], [1.07, 1.5, -1.5, .58, 1.8, 1], [0, -.72, 0, .9, 2.3, 1]] },
  b_serp: { name: '錨鏈蛇', model: 'e_b_serp', hp: 2300, spd: 4, r: 3, R: 2.5, pts: 4000, s: 1.7, boss: 1, segs: 11, call: ['錨鏈蛇', '打頭上的眼睛與嘴裡的亮光'], c: .3,
    hit: [[0, .35, .2, .85, .45], [0, .3, 1.35, .62, .5], [0, .2, 2.0, .42, .6], [.6, .46, .95, .36, 1.9, 1], [-.6, .46, .95, .36, 1.9, 1], [0, -.35, .7, .52, 2.3, 1]] },
  b_ray: { name: '葉鰩', model: 'e_b_ray', hp: 2000, spd: 11, r: 3, R: 2.5, pts: 4000, s: 1.15, boss: 1, call: ['葉鰩', '打翅膀上的轉子與腹部；開強風可以把牠拉下來'], c: 0,
    hit: [[0, 0, 0, 1.15, .5], [0, 0, 1.0, .9, .5], [0, 0, -1.0, .85, .5], [0, -.55, -.1, .68, 2.3, 1], [2.45, 0, -.22, .85, 1.6, 1], [-2.45, 0, -.22, .85, 1.6, 1], [4.4, 0, -.4, .6, .5, 0, 1], [-4.4, 0, -.4, .6, .5, 0, 1]] },
  b_bore: { name: '盾構蟲', model: 'e_b_bore', hp: 2200, spd: 9, r: 2, R: 2, pts: 4000, s: 1.25, boss: 1, segs: 5, call: ['盾構蟲', '牠掛在車道天花板上：打側燈、肚子的燈和尾巴'], c: 0,
    hit: [[0, 0, -.1, 1.2, .45], [0, 0, 1.45, 1.1, .25], [0, -1.24, -.3, .55, 2.1, 1], [1.25, -.34, -.32, .42, 1.8, 1], [-1.25, -.34, -.32, .42, 1.8, 1]] },
});
// 腳下最高的東西；屋頂也算，牆只當成 6 公尺高
const top = (x, z) => { const c = ceil(x, z); if (c < 90) return c + 1; const g = ground(x, z, 0); return g > 8 ? 6 : g; };
// 繞圈的路線：錨鏈蛇繞船一圈（橢圓），盾構蟲沿著兩條車道繞一圈（長方形，以公尺計）
const RX = 35, RZ = 21, EX = 37, EZ = 10, LOOP = EX * 4 + EZ * 4;
const sea = (a, o) => o.set(Math.cos(a) * RX, 0, Math.sin(a) * RZ);
const lane = (s, o) => { s = ((s % LOOP) + LOOP) % LOOP; const L = EX * 2, W = EZ * 2; if (s < L) return o.set(-EX + s, 0, EZ); s -= L; if (s < W) return o.set(EX, 0, EZ - s); s -= W; if (s < L) return o.set(EX - s, 0, -EZ); return o.set(-EX, 0, -EZ + s - L); };
const laneOf = p => { const L = EX * 2, W = EZ * 2, x = clamp(p.x, -EX, EX), z = clamp(p.z, -EZ, EZ), C = [[Math.abs(p.z - EZ), x + EX], [Math.abs(p.x - EX), L + EZ - z], [Math.abs(p.z + EZ), L + W + EX - x], [Math.abs(p.x + EX), L * 2 + W + z + EZ]]; return C.sort((a, b) => a[0] - b[0])[0][1]; };
const put = (m, e, p, yaw, pitch, k = 1) => { t3.copy(p).sub(e.pos); const c = Math.cos(-e.yaw), s = Math.sin(-e.yaw); m.position.set((t3.x * c + t3.z * s) / e.s, t3.y / e.s, (-t3.x * s + t3.z * c) / e.s); m.rotation.set(pitch, yaw - e.yaw, 0, 'YXZ'); m.scale.setScalar(k); };

// 一塊地方的重擊：先畫紅圈，時間到才打；每位玩家的電腦各自算自己有沒有站在裡面
export const slams = G => { const P = G.p; G.slam = (x, z, y, r, t, dmg, by, far) => { if (!far) G.co?.slam(x, z, y, r, t, dmg, by); G.fx.ring(x, z, r, t); G.later(t, () => { const c = new V(x, y + .4, z); G.fx.boom(c, r * .8, CORAL); G.fx.puff(c, 1.4, 4, .9, '#b9b3a4', .5, 0, .8, r * .7); A.play('bigboom', .75 * G.vol(c), 1.2, G.pan(c)); G.shake(.8 * G.vol(c)); if (!far && G.place) G.board.blast(c, r, 2); const d = Math.hypot(P.pos.x - x, P.pos.z - z); if (d < r && Math.abs(P.pos.y - y) < 2.2) G.hurt(dmg * (1 - d / r * .45), c, by); }); }; };

const F = Enemies.prototype;
// 出場與接手：招式歸零；有身體的頭目第一次出場時把每一節複製出來
F.bossInit = function (e, from) {
  const T = e.T, m = e.m; e.cd = 4; e.rise = from ? 1 : 0; e.n = 0; e.act = 0; e.gy = null; e.hold = null; e.down = 0; if (e.type === 'dredger') { e.s = 1.75; e.ang = -HPI; }
  if (T.segs && !m.userData.segs) { const s0 = m.getObjectByName('seg'), tl = m.getObjectByName('tail'), L = []; const src = s0.clone(true); s0.visible = false; for (let i = 0; i < T.segs; i++) { const last = tl && i === T.segs - 1, o = last ? tl : src.clone(true); if (!last) o.name = 'segc'; o.visible = true; m.add(o); L.push(o); } m.userData.segs = L; }
  if (T.segs) { e.segp = m.userData.segs.map(() => new V()); e.hit = [...T.hit, ...m.userData.segs.map(() => [0, -50, 0, .8, .35, 0, 1])]; if (e.type === 'b_bore') e.hit.push([0, -50, 0, .75, 2.2, 1]); }
};
F.bossWake = function (e) { e.rise = e.type === 'dredger' && e.pos.y <= -4 ? .5 : 1; if (e.type === 'dredger') e.ang = Math.atan2(e.pos.z, e.pos.x); e.a = Math.atan2(e.pos.z, e.pos.x); e.act = 0; e.hold = null; e.cd = Math.max(e.cd, 1.6); };
// 出場位置
export const bossAt = (G, t) => {
  if (t === 'dredger') return [0, -HALF - 9, -13]; if (t === 'b_serp') { sea(-HPI, t1); return [t1.x, t1.z, -9]; } if (t === 'b_ray') return [HALF + 24, -HALF, 26]; if (t === 'b_bore') { const s = laneOf(G.p.pos) + LOOP / 2; lane(s, t1); return [t1.x, t1.z, 10]; }
  let b = null, bd = 0; for (let i = 0; i < 60; i++) { const a = R() * 6.28, r = 20 + R() * 12, x = clamp(G.p.pos.x + Math.cos(a) * r, -HALF + 4, HALF - 4), z = clamp(G.p.pos.z + Math.sin(a) * r, -HALF + 4, HALF - 4); if (top(x, z) > 1 || ceil(x, z) < 90) continue; const d = Math.hypot(x - G.p.pos.x, z - G.p.pos.z); if (d > bd) { bd = d; b = [x, z]; } if (d > 19) break; } b ||= [HALF - 5, HALF - 5]; return [b[0], b[1], ground(b[0], b[1], 0) - 9];
};
const half = e => e.hp < e.max * .5 ? 1 : 0;
// 拋物線砲彈：跟疏浚母機的泥彈同一套，落點先有紅圈
F.lob = function (e, o, sp = 9, dmg = 20) { const G = this.G, P = G.p, T = 1.55, lm = HALF - 1, x = clamp(P.pos.x + P.vel.x * .7 + (R() - .5) * sp, -lm, lm), z = clamp(P.pos.z + P.vel.z * .7 + (R() - .5) * sp, -lm, lm), gr = 16; this.shoot(o, new V((x - o.x) / T, (ground(x, z, 0) - o.y) / T + gr * T / 2, (z - o.z) / T), { boom: 3, dmg, g: gr, r: .42, by: e.T.name }); G.fx.ring(x, z, 3, T); A.play('thrust', .45 * G.vol(o), 1.6, G.pan(o), .15); };
F.bolt = function (e, o, eye, v = 17, w = 1.6, dmg = 9) { const G = this.G, d = eye.clone().addScaledVector(G.p.vel, eye.distanceTo(o) / v * .4).sub(o).normalize().multiplyScalar(v); d.x += (R() - .5) * w; d.y += (R() - .5) * w * .5; d.z += (R() - .5) * w; this.shoot(o, d, { dmg, r: .2, by: e.T.name }); G.fx.spray(o, 3, 3, CORAL, .06); A.play('eshot', .5 * G.vol(o), .7, G.pan(o)); };
F.throwIn = function (e, L, line) { const G = this.G; if (G.en.list.length > 15) return; for (const t of L) G.edgeSpawn(t); if (line) G.say('小滿', line, 3); };
// 用身體撞人：算的人和隊友的電腦都各自檢查自己
F.bump = function (e, p, r, h, dmg) { const G = this.G, P = G.p; e.bumpT = Math.max(0, (e.bumpT || 0) - (G.dt || .016)); if (e.bumpT > 0 || G.state !== 'play') return; const dx = P.pos.x - p.x, dz = P.pos.z - p.z, d = Math.hypot(dx, dz) || .1; if (d > r || P.pos.y + 1.5 < p.y - h || P.pos.y > p.y + h) return; e.bumpT = 1.2; G.hurt(dmg, p, e.T.name); P.vel.x += dx / d * 11; P.vel.z += dz / d * 11; P.vel.y = 5; P.ground = false; G.shake(.7); };

// ── 走在地上的兩隻：跟人保持距離，貨櫃和屋頂都跨得過去 ──
F.strut = function (e, dt, dx, dz, d, eye, lift, up) {
  const G = this.G, rage = half(e); if (e.rise < 1) { e.rise = Math.min(1, e.rise + dt * .4); if (R() < dt * 24) G.fx.spray(t1.set(e.pos.x + (R() - .5) * 6, Math.max(G.water, ground(e.pos.x, e.pos.z, 0)) + .2, e.pos.z + (R() - .5) * 6), 5, 6, '#c9b79a', .14); }
  if ((e.see = (e.see || 0) - dt) <= 0) { e.see = .35; e.los = canSee(t1.set(e.pos.x, e.pos.y + 1, e.pos.z), eye); }
  const w = e.wind > 0 || e.rise < 1 ? 0 : d > 14 || !e.los ? 1 : d < 8 ? -.8 : 0, sp = e.T.spd * (1 + rage * .35) * G.spdMul; let ux = dx / d * w - dz / d * e.side * .4 * (e.wind > 0 ? 0 : 1), uz = dz / d * w + dx / d * e.side * .4 * (e.wind > 0 ? 0 : 1); const l = Math.hypot(ux, uz);
  if (l > .05 && e.rise >= 1) { ux /= l; uz /= l; const lm = HALF - 3.5, here = top(e.pos.x, e.pos.z), ok = a => { const c = Math.cos(a), s = Math.sin(a), x = ux * c - uz * s, z = ux * s + uz * c, X = e.pos.x + x * 2.2, Z = e.pos.z + z * 2.2; return Math.abs(X) < lm && Math.abs(Z) < lm && (top(X, Z) < up || top(X, Z) <= here) ? [x, z] : null; }; let q = null; for (const a of [0, .6, -.6, 1.2, -1.2, 1.9, -1.9]) if (q = ok(a * e.side)) break; if (q) { const k = Math.min(1, dt * 2.5); e.v.x += (q[0] * sp * Math.min(1, l) - e.v.x) * k; e.v.z += (q[1] * sp * Math.min(1, l) - e.v.z) * k; } else e.side *= -1; if (R() < dt * .12) e.side *= -1; } else e.v.multiplyScalar(Math.exp(-dt * 5));
  e.pos.x = clamp(e.pos.x + e.v.x * dt, -HALF + 3, HALF - 3); e.pos.z = clamp(e.pos.z + e.v.z * dt, -HALF + 3, HALF - 3);
  let hi = -9; for (const [a, b] of [[0, 0], [2.2, 1.5], [-2.2, 1.5], [2.2, -1.5], [-2.2, -1.5]]) { const c = Math.cos(e.yaw), s = Math.sin(e.yaw); hi = Math.max(hi, top(e.pos.x + a * c + b * s, e.pos.z - a * s + b * c)); } const lo = ground(e.pos.x, e.pos.z, 0), y = Math.max(Math.min(lo, 6) + lift, hi + 2.2); e.gy ??= y; e.gy += clamp(y - e.gy, -dt * 3.5, dt * 5); e.pos.y = e.gy - 9 * (1 - e.rise) ** 2;
  this.turn(e, Math.atan2(dx, dz), dt * 1.5); e.sp = Math.hypot(e.v.x, e.v.z);
};
// 腳掌貼著地面：小腿往上縮或往下伸
F.plant = function (e, L, foot, dt) { const p = e.parts, mv = Math.min(1, (e.sp || 0) / 2), c = Math.cos(e.yaw), s = Math.sin(e.yaw); e.w = (e.w || 0) + dt * (1.2 + (e.sp || 0) * .9) * mv; L.forEach(([x, z], i) => { const f = e.w * 2 + (i % 2 ? Math.PI : 0) + (i > 1 ? .6 : 0), g = top(e.pos.x + x * c + z * s, e.pos.z - x * s + z * c), up = Math.max(0, Math.sin(f)) * .55 * mv, k = clamp(g + up - (e.pos.y - foot), -2.2, 4.4); e.fk_ ||= []; e.fk_[i] = (e.fk_[i] ?? k) + (k - (e.fk_[i] ?? k)) * Math.min(1, dt * 9); p['shin' + i].position.y = e.fk_[i]; p['leg' + i].rotation.x = Math.cos(f) * .13 * mv; if (up < .02 && e.stp !== i && mv > .5) { e.stp = i; A.play('hit2', .5 * this.G.vol(e.pos), .5, this.G.pan(e.pos)); } }); };

F.b_strad = function (e, dt, dx, dz, d, dy, eye) {
  const G = this.G, P = G.p, rage = half(e); this.strut(e, dt, dx, dz, d, eye, 5.4, 7);
  if (e.wind > 0) { e.wind -= dt; if (e.act === 0 && (e.sh -= dt) <= 0 && e.wind > .3) { e.sh = rage ? .24 : .34; this.lob(e, this.world(e, [(R() - .5) * 3, 3.2, .4], new V())); } }
  else if (e.cd <= 0 && e.rise >= 1) { e.act = e.n++ % 3; e.cd = rage ? 4.2 : 5.8; if (e.act === 1 && d > 19) e.act = 0;
    if (e.act === 0) { e.wind = 2.4; e.sh = .5; } else if (e.act === 1) { e.wind = 1.25; const f = rage ? 3 : 2; for (let i = 0; i < f; i++) G.later(i * .3, () => { if (e.alive && !e.net) G.slam(P.pos.x + P.vel.x * .4, P.pos.z + P.vel.z * .4, Math.max(0, P.ground ? P.pos.y : ground(P.pos.x, P.pos.z, 0)), 3.4, 1.05, 24, e.T.name); }); A.play('tide', .5 * G.vol(e.pos), 1.8, G.pan(e.pos)); } else { e.wind = .9; this.throwIn(e, Array(2 + rage).fill('pincer'), '櫃門打開了，螯工跳出來了！'); } }
  this.b_strad_(e, dt);
};
F.b_strad_ = function (e, dt) { const p = e.parts, k = Math.min(1, dt * 9), up = e.wind > 0 && e.act === 1 ? (e.wind > .35 ? -1.3 : .6) : Math.sin(e.t * 1.3) * .08 - .1; p.clawL.rotation.x += (up - p.clawL.rotation.x) * k; p.clawR.rotation.x += (up + Math.sin(e.t * 1.7) * .06 - p.clawR.rotation.x) * k; p.body.rotation.z = Math.sin(e.t * .9) * .015; p.body.position.y = e.wind > 0 && e.act === 0 ? Math.sin(e.t * 30) * .03 : 0; this.plant(e, [[-2.62, -1.75], [-2.62, 1.75], [2.62, -1.75], [2.62, 1.75]].map(([x, y]) => [x, -y]), 5.58, dt); };

F.b_stilt = function (e, dt, dx, dz, d, dy, eye) {
  const G = this.G, P = G.p, rage = half(e); this.strut(e, dt, dx, dz, d, eye, 5.6, 8);
  if (e.wind > 0) { e.wind -= dt; if (e.act === 1 && (e.sh -= dt) <= 0 && e.wind > .2) { e.sh = rage ? .17 : .24; e.sd = -(e.sd || 1); if (e.los) this.bolt(e, this.world(e, [e.sd * 1.07, 1.5, 1.9], new V()), eye); } }
  else if (e.cd <= 0 && e.rise >= 1) { e.act = e.n++ % 3; e.cd = rage ? 4 : 5.6;
    if (e.act === 0) { e.wind = 1.3; for (let i = 0; i < 2 + rage; i++) G.later(i * .35, () => { if (e.alive && !e.net) G.slam(P.pos.x + P.vel.x * .45, P.pos.z + P.vel.z * .45, Math.max(0, P.ground ? P.pos.y : ground(P.pos.x, P.pos.z, 0)), 3, 1.05, 20, e.T.name); }); A.play('sw', .7 * G.vol(e.pos), .5, G.pan(e.pos)); } else if (e.act === 1) { e.wind = 2.3; e.sh = .7; A.play('sw', .8, .7, G.pan(e.pos)); } else { e.wind = 1.1; this.throwIn(e, Array(2 + rage).fill('roller'), '門開了，滾雷掉下來了！'); } }
  this.b_stilt_(e, dt);
};
F.b_stilt_ = function (e, dt) { const p = e.parts, k = Math.min(1, dt * 9), up = e.wind > 0 && e.act === 0 ? (e.wind > .4 ? -.8 : .7) : Math.sin(e.t * 1.1) * .06; p.armL.rotation.x += (up - p.armL.rotation.x) * k; p.armR.rotation.x += (up - p.armR.rotation.x) * k; p.door.rotation.y += ((e.wind > 0 && e.act === 2 ? 1.9 : 0) - p.door.rotation.y) * k; p.body.rotation.z = Math.sin(e.t * 1.2) * .03; p.body.rotation.x = Math.sin(e.t * .9) * .02; if (e.wind > 0 && e.act === 1 && R() < dt * 20) this.G.fx.spray(this.world(e, [R() < .5 ? 1.07 : -1.07, 1.5, 1.7], t1), 1, 1, CORAL, .07, null, 0, .2); this.plant(e, [[-2.35, 1.75], [-2.35, 0], [-2.35, -1.75], [2.35, 1.75], [2.35, 0], [2.35, -1.75]], 6.85, dt); };

// ── 錨鏈蛇：繞著船游，看得到人就停下來；人在露天的地方會咬下去，躲在艙裡就吐水柱 ──
F.b_serp = function (e, dt, dx, dz, d, dy, eye) {
  const G = this.G, P = G.p, rage = half(e); e.rise = Math.min(1, e.rise + dt * .4); e.a ??= Math.atan2(e.pos.z / RZ, e.pos.x / RX);
  if ((e.see = (e.see || 0) - dt) <= 0) { e.see = .6; const E = G.co?.on ? G.co.mates().filter(p => p.s !== 1 && p.pos).map(p => new V(p.pos.x, p.pos.y + 1.6, p.pos.z)) : [], at = a => { sea(a, t2).setY(3.6); return canSee(eye, t2) || E.some(p => canSee(p, t2)); }; e.go = 1; e.los = at(e.a); if (e.los) e.go = .22; else for (let i = 1; i < 24; i++) { const q = i * .13, l = at(e.a + q * e.side), r = !l && at(e.a - q * e.side); if (l || r) { if (r) e.side = -e.side; e.go = 3.2; break; } } }
  const bite = e.act === 0 && e.wind > 0; if (!bite && !(e.back > 0)) e.a += dt * .13 * (e.go || 1) * (1 + rage * .5) * e.side; const base = sea(e.a, new V()).setY(3.1 + Math.sin(e.t * 1.1) * .7 - 12 * (1 - e.rise) ** 2);
  if (bite) { e.wind -= dt; const q = e.wind > .32 ? 0 : 1 - e.wind / .32; if (q === 0) t1.copy(base).setY(base.y + Math.min(4, (1.7 - e.wind) * 5)).add(t2.set(-base.x, 0, -base.z).multiplyScalar(-.06)); else t1.copy(e.p0).lerp(e.aim, q * q); if (q === 0) { e.pos.lerp(t1, Math.min(1, dt * 5)); (e.p0 ||= new V()).copy(e.pos); } else e.pos.copy(t1); if (e.wind <= 0) { e.back = 1.1; } }
  else if (e.back > 0) { e.back -= dt; e.pos.lerp(base, Math.min(1, dt * 3)); } else e.pos.lerp(base, Math.min(1, dt * 6));
  const h = e.act === 0 && e.wind > 0 && e.wind < .32; this.turn(e, Math.atan2(dx, dz), dt * (h ? 0 : 3)); if (e.rise < 1) { if (R() < dt * 20) G.fx.spray(t1.set(e.pos.x + (R() - .5) * 5, G.water, e.pos.z + (R() - .5) * 5), 5, 7, '#ffe6d0', .14); this.b_serp_(e, dt); return; }
  if (e.wind > 0 && !bite) { e.wind -= dt; if (e.act === 1 && (e.sh -= dt) <= 0 && e.wind > .2) { e.sh = rage ? .15 : .2; if (e.los) this.bolt(e, this.world(e, [0, .1, 2.6], new V()), eye, 20, 1.9, 8); } }
  else if (e.cd <= 0 && !bite) { const open = ceil(P.pos.x, P.pos.z) > 90; e.act = e.n++ % 3; e.cd = rage ? 4 : 5.6; if (e.act === 0 && !open) e.act = 1; if (e.act === 1 && !e.los) e.act = 2;
    if (e.act === 0) { const y = ground(P.pos.x, P.pos.z, 0); e.wind = 1.7; e.aim = new V(P.pos.x, y + 1, P.pos.z); G.slam(P.pos.x, P.pos.z, y, 3.3, 1.7, 28, e.T.name); A.play('tide', .8, .6, G.pan(e.pos)); } else if (e.act === 1) { e.wind = 2.4; e.sh = .8; A.play('sw', .8, .6, G.pan(e.pos)); } else { e.wind = 1; if (e.n % 2) G.surge(e.pos); else this.throwIn(e, Array(2 + rage).fill('pincer'), '牠把螯工甩上船了！'); } }
  this.b_serp_(e, dt);
};
F.b_serp_ = function (e, dt) {
  const G = this.G, p = e.parts, L = e.m.userData.segs, a0 = e.net ? Math.atan2(e.pos.z / RZ, e.pos.x / RX) : e.a; if (e.net) { e.a ??= a0; const far = Math.hypot(e.pos.x / RX, e.pos.z / RZ); if (far > .9) e.a = a0; } const sd = e.net ? (e.sd2 = Math.sign(Math.sin(e.a - (e.la ?? e.a))) || e.sd2 || 1) : e.side; e.la = e.a; e.sm = (e.sm ?? sd) + clamp(sd - (e.sm ?? sd), -dt * 1.2, dt * 1.2); const dir = e.sm;
  p.jaw.rotation.x += ((e.wind > 0 ? e.act === 0 && e.wind < .25 ? 0 : .55 : .12 + Math.sin(e.t * 2) * .05) - p.jaw.rotation.x) * Math.min(1, dt * 10); p.head.rotation.x = e.wind > 0 && e.act === 0 ? (e.wind > .32 ? -.35 : .5) : Math.sin(e.t * .8) * .06;
  const N = 5, A0 = sea(e.a - dir * .30, new V()).setY(-.6), neck = this.world(e, [0, .25, -1.1], new V()), C = sea(e.a - dir * .02, new V()).setY(Math.max(neck.y, 2) + 1.2); let prev = e.pos;
  L.forEach((m, i) => { const q = e.segp[i]; if (i < N) { const u = (i + .5) / N, v = 1 - u; q.set(v * v * neck.x + 2 * u * v * C.x + u * u * A0.x, v * v * neck.y + 2 * u * v * C.y + u * u * A0.y, v * v * neck.z + 2 * u * v * C.z + u * u * A0.z); } else { sea(e.a - dir * (.30 + (i - N + 1) * .062), q); q.y = -1.1 + Math.sin((i - N) * 1.1 - e.t * 1.6) * 1.9; } if (e.rise < 1 && !e.net) q.y -= 8 * (1 - e.rise);
    t1.copy(prev).sub(q); put(m, e, q, Math.atan2(t1.x, t1.z), -Math.atan2(t1.y, Math.hypot(t1.x, t1.z)), 1 - i * .035); prev = q; const h = e.hit[e.T.hit.length + i]; h[0] = m.position.x; h[1] = m.position.y; h[2] = m.position.z; h[3] = .75 * m.scale.x; });
};

// ── 葉鰩：在上空盤旋；俯衝、投彈、放浮燈。被強風捲到時會摔到低處，動不了幾秒 ──
F.b_ray = function (e, dt, dx, dz, d, dy, eye) {
  const G = this.G, P = G.p, rage = half(e); e.rise = Math.min(1, e.rise + dt * .3); e.a ??= Math.atan2(e.pos.z, e.pos.x);
  if (e.down > 0) { e.down -= dt; e.wind = 0; e.cd = Math.max(e.cd, 1); const g = Math.max(ground(e.pos.x, e.pos.z, 0), G.water, 0) + 2; e.v.multiplyScalar(Math.exp(-dt * 3)); e.pos.x += (clamp(e.pos.x, -HALF + 5, HALF - 5) - e.pos.x) * Math.min(1, dt * 2); e.pos.z += (clamp(e.pos.z, -HALF + 5, HALF - 5) - e.pos.z) * Math.min(1, dt * 2); e.pos.y += (Math.max(g, top(e.pos.x, e.pos.z) + 1.4) - e.pos.y) * Math.min(1, dt * 2.6); this.b_ray_(e, dt); return; }
  const dive = e.act === 0 && e.wind > 0, sp = e.T.spd * (1 + rage * .25) * G.spdMul;
  if (dive) { e.wind -= dt; const u = clamp((1.7 - e.wind) / 1.7, 0, 1), v = 1 - u; if (e.wind > 1.7) { e.v.multiplyScalar(Math.exp(-dt * 2)); e.pos.addScaledVector(e.v, dt); e.p0.copy(e.pos); this.turn(e, Math.atan2(e.aim.x - e.pos.x, e.aim.z - e.pos.z), dt * 5); } else { t1.copy(e.pos); e.pos.set(v * v * e.p0.x + 2 * u * v * e.mid.x + u * u * e.p1.x, v * v * e.p0.y + 2 * u * v * e.mid.y + u * u * e.p1.y, v * v * e.p0.z + 2 * u * v * e.mid.z + u * u * e.p1.z); t2.copy(e.pos).sub(t1); this.turn(e, Math.atan2(t2.x, t2.z), dt * 8); } if (e.wind <= 0) e.v.set(Math.sin(e.yaw) * sp, 0, Math.cos(e.yaw) * sp); }
  else {
    if (e.wind > 0) e.wind -= dt; const see = canSee(e.pos, eye); e.a += dt * (see ? .32 : .5) * e.side; const rr = e.act === 1 && e.wind > 0 ? 9 : 21; t1.set(P.pos.x * .5 + Math.cos(e.a) * rr, (G.mp.fly || 9) + 3.5 + Math.sin(e.t * .7) * 1.4, P.pos.z * .5 + Math.sin(e.a) * rr); const tp = top(e.pos.x, e.pos.z) + 3; if (t1.y < tp) t1.y = tp; t1.sub(e.pos); const L = t1.length() || 1; e.v.lerp(t1.multiplyScalar(Math.min(sp, L * 1.3) / L), Math.min(1, dt * 1.6)); e.pos.addScaledVector(e.v, dt); if (Math.hypot(e.v.x, e.v.z) > 1) this.turn(e, Math.atan2(e.v.x, e.v.z), dt * 2.4);
    if (e.wind > 0) { if (e.act === 1 && (e.sh -= dt) <= 0 && e.wind > .2) { e.sh = rage ? .24 : .34; this.lob(e, this.world(e, [0, -.9, 0], new V()), 8, 18); } }
    else if (e.cd <= 0 && e.rise >= 1) { e.act = e.n++ % 3; e.cd = rage ? 4.4 : 6; if (e.act === 0 && (ceil(P.pos.x, P.pos.z) < 90 || !see)) e.act = 1;
      if (e.act === 0) { e.wind = 2.8; const g = ground(P.pos.x, P.pos.z, 0); e.p0 = e.pos.clone(); e.aim = new V(P.pos.x + P.vel.x * .3, g + 1.3, P.pos.z + P.vel.z * .3); t1.set(e.aim.x - e.p0.x, 0, e.aim.z - e.p0.z).normalize(); e.p1 = e.aim.clone().addScaledVector(t1, 20).setY(e.p0.y); e.mid = e.aim.clone().multiplyScalar(2).addScaledVector(e.p0, -.5).addScaledVector(e.p1, -.5); for (let i = -1; i < 2; i++) { const x = e.aim.x + t1.x * i * 3.6, z = e.aim.z + t1.z * i * 3.6; G.slam(x, z, Math.min(8, ground(x, z, 0)), 2.5, 1.95 + i * .13, 24, e.T.name); } A.play('sw', .9, .5, G.pan(e.pos)); }
      else if (e.act === 1) { e.wind = 2.5; e.sh = .5; } else { e.wind = .8; for (let i = 0; i < 2 + rage; i++) { const q = this.spawn('lantern', e.pos.x + (R() - .5) * 4, e.pos.z + (R() - .5) * 4, e.pos.y - 1); q.cd = 2; } G.say('小滿', '牠放出浮燈了！', 3); } } }
  this.b_ray_(e, dt);
};
F.b_ray_ = function (e, dt) { const p = e.parts, dv = e.act === 0 && e.wind > 0, dn = e.down > 0, w = dn ? .5 : dv ? (e.wind > 1.7 ? .35 : -.25) : Math.sin(e.t * 2.2) * .16, k = Math.min(1, dt * 7), r = dt * (dn ? 4 : dv ? 30 : 17); for (const [q, s] of [['L', 1], ['R', -1]]) { const a = p['wing' + q], b = p['tip' + q]; a.rotation.z += (w * s - a.rotation.z) * k; b.rotation.z += (w * 1.3 * s - b.rotation.z) * k; p['rotor' + q].rotation.y += r * s; } p.body.rotation.x += ((dv && e.wind < 1.7 ? .25 : dn ? .3 : 0) - p.body.rotation.x) * k; for (let i = 0; i < 3; i++) { p['tail' + i].rotation.y = Math.sin(e.t * 1.9 - i * .8) * .22; p['tail' + i].rotation.x = Math.sin(e.t * 1.3 - i * .6) * .1; } if (dn && R() < dt * 14) this.G.fx.spray(e.pos, 1, 3, MINT, .06, null, 4, .3); };

// ── 盾構蟲：掛在天花板上沿車道繞圈，離人近時放慢；撒石頭、放螯工，或降下來沿著車道衝 ──
F.b_bore = function (e, dt, dx, dz, d, dy, eye) {
  const G = this.G, P = G.p, rage = half(e); e.rise = Math.min(1, e.rise + dt * .4); e.u ??= laneOf(e.pos); const run = e.act === 1 && e.wind > 0, rush = run && e.wind < 1.6;
  let v = e.T.spd * (1 + rage * .3) * G.spdMul * (d > 17 ? 1 : d > 9 ? .38 : .12); if (run) v = rush ? 21 : .4; e.vv = (e.vv || 0) + (v - (e.vv || 0)) * Math.min(1, dt * (rush ? 6 : 2.5)); e.u += e.vv * dt; lane(e.u, t1); const y = 6 - 2.02 - (rush ? 2.0 * Math.min(1, (1.6 - e.wind) * 4, e.wind * 4) : 0) + 6 * (1 - e.rise); e.pos.set(t1.x, y, t1.z); lane(e.u + 1.6, t2); this.turn(e, Math.atan2(t2.x - e.pos.x, t2.z - e.pos.z), dt * 7);
  if (e.wind > 0) { e.wind -= dt; if (e.act === 0 && (e.sh -= dt) <= 0 && e.wind > .2) { e.sh = rage ? .26 : .36; const x = clamp(P.pos.x + P.vel.x * .6 + (R() - .5) * 6, -HALF + 2, HALF - 2), z = clamp(P.pos.z + P.vel.z * .6 + (R() - .5) * 6, -15, 30), c = ceil(x, z); if (c < 90) { const g = ground(x, z, 0); if (g < 5) { G.fx.ring(x, z, 2.6, 1.05); this.shoot(new V(x, c - .3, z), new V(0, 0, 0), { boom: 2.6, dmg: 18, g: 2 * (c - g) / 1.05 ** 2, r: .5, by: e.T.name }); G.fx.puff(t1.set(x, c - .2, z), .4, 1.4, .8, '#8d867a', .5, 0, -.5); A.play('hit2', .5 * G.vol(t1), .6, G.pan(t1)); } } } }
  else if (e.cd <= 0 && e.rise >= 1) { e.act = e.n++ % 3; e.cd = rage ? 4.2 : 5.8; if (e.act === 1 && Math.abs(P.pos.y) > .8) e.act = 0;
    if (e.act === 0) { e.wind = 2.3; e.sh = .4; A.play('tide', .6 * G.vol(e.pos), 1.6, G.pan(e.pos)); } else if (e.act === 1) { e.wind = 2.7; A.play('sw', .9, .5, G.pan(e.pos)); G.say('小滿', '牠要沿著車道衝了，離開車道！', 2.6); for (let i = 1; i < 6; i++) { lane(e.u + i * 5, t1); G.fx.ring(t1.x, t1.z, 2.4, 1.1 + i * .22); } } else { e.wind = .9; this.throwIn(e, rage ? ['hook', 'pincer', 'pincer'] : ['pincer', 'pincer'], '牠把螯工挖出來了！'); } }
  this.b_bore_(e, dt);
};
F.b_bore_ = function (e, dt) {
  const G = this.G, p = e.parts, L = e.m.userData.segs, run = e.act === 1 && e.wind > 0, rush = run && e.wind < 1.6; if (e.net) { e.u = laneOf(e.pos); } p.cut.rotation.z += dt * (rush ? 26 : run ? 16 : e.wind > 0 ? 8 : 2.5); const dl = e.wind > 0 && e.act === 0 ? 1 : .35; p.drill.scale.y += (dl - p.drill.scale.y) * Math.min(1, dt * 5); p.drill.rotation.y += dt * (e.wind > 0 ? 18 : 3); if (rush) { this.bump(e, e.pos, 2.6, 2.2, 30); if (R() < dt * 30) G.fx.spray(this.world(e, [(R() - .5) * 2, -1, 1.8], t1), 4, 6, '#ffb46a', .05); }
  p.head.rotation.x = Math.sin(e.t * 1.4) * .03; const n = e.T.hit.length; L.forEach((m, i) => { const q = e.segp[i], s = e.u - 2.6 - i * 2.45; lane(s, q); q.y = 6 - 2.02 + Math.sin(e.t * 3 - i) * .06 + 6 * (1 - (e.rise ?? 1)); if (rush) q.y -= 1.2 * Math.max(0, 1 - i * .4); lane(s + 1.4, t1); lane(s - 1.0, t2); t1.sub(t2); put(m, e, q, Math.atan2(t1.x, t1.z), 0, 1); const h = e.hit[n + i]; h[0] = m.position.x; h[1] = m.position.y; h[2] = m.position.z; h[3] = 1.1; if (i === L.length - 1) { const w = e.hit[n + L.length], a = m.rotation.y; w[0] = h[0] - Math.sin(a) * 1.0; w[1] = h[1]; w[2] = h[2] - Math.cos(a) * 1.0; } });
};
