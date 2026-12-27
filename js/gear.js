// 投擲物（霜瓶、油桶彈、閃光彈）與放在場上的東西（修復站、誘餌浮標、防波牆、冰圈、火圈、網子）
// 連線：放下的人送一個事件，每台電腦各放一份同樣的；補血、引怪、擋砲彈由各自的電腦算，傷害與冰凍只由放的人算
import * as THREE from 'three';
import * as W from './world.js';
import * as A from './audio.js';
import { CORAL, MINT } from './enemies.js';
const V = THREE.Vector3, R = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), t1 = new V(), t2 = new V(), ICE = new THREE.Color(.75, 1.5, 1.9), HOT = new THREE.Color(4.2, 1.5, .35), WHITE = new THREE.Color(3, 2.9, 2.6);
export const THROW = {
  buoy: { n: '浮標雷', im: 'u_buoy', lv: 1, d: '把附近的敵人吸過來，再一起炸開' },
  frost: { n: '霜瓶', im: 'i_frost', lv: 3, d: '凍住 4.5 公尺內的敵人 3 秒' },
  oil: { n: '油桶彈', im: 'i_oil', lv: 7, d: '讓一塊地面燃燒 6 秒，適合堵坡道' },
  flash: { n: '閃光彈', im: 'i_flash', lv: 14, d: '望潮和浮燈 6 秒內瞄不準，守燈時能照亮 12 秒' } };
// 連線時傳的編號，只能往後加
const KIND = ['heal', 'decoy', 'wall', 'frost', 'oil', 'flash', 'net'];
const LIFE = { heal: 8, decoy: 6, wall: 8, frost: 3, oil: 6, net: 3 }, HEAL = 4, LURE = 15, WALL = 1.8, TOP = 2.4, FROST = 4.5, FIRE = 3.6;
const FOOL = { pincer: 1, lantern: 1, sluice: 1, roller: 1, hook: 1, brute: 1 };

export function makeGear(G, api) {
  const { P, scene, cam, $, big } = api, X = { list: [] }, L = X.list, pool = {}, fly = [], el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const scale = () => 1 + (G.wave - 1) * .14;
  X.kind = () => { const k = api.prog().th; return THROW[k] && api.open(THROW[k].lv) ? k : 'buoy'; };

  // ── 模型：每種先做好一個放在場景裡，載入時一起預熱 ──
  const flat = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }, gD = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), gR = new THREE.RingGeometry(.965, 1, 64).rotateX(-Math.PI / 2);
  const mat = (c, o, x) => new THREE.MeshBasicMaterial({ color: c, opacity: o, ...flat, ...x }), M = { hd: mat('#7dffd6', .16), hr: mat(new THREE.Color(.6, 2.1, 1.6), .8), dr: mat(new THREE.Color(2.2, .7, .4), .7), fd: mat('#bfe9f5', .42), od: mat('#0d0a08', .62), orr: mat(new THREE.Color(2.6, .9, .2), .5) };
  const mI = new THREE.MeshStandardMaterial({ color: '#cdeef8', roughness: .12, metalness: 0, transparent: true, opacity: .8, emissive: '#3d8ba3', emissiveIntensity: .35, flatShading: true }), gI = new THREE.ConeGeometry(.17, 1, 5).translate(0, .5, 0);
  const mF = new THREE.MeshBasicMaterial({ color: new THREE.Color(.35, 1.1, .9), transparent: true, opacity: .13, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), mT = new THREE.MeshBasicMaterial({ color: new THREE.Color(.6, 2.2, 1.7), transparent: true, opacity: .75 }), gF = new THREE.PlaneGeometry(3.5, 1.15).translate(0, 1.82, 0), gT = new THREE.BoxGeometry(3.5, .025, .025).translate(0, TOP, 0);
  const net = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 9; g.strokeRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 9); return t; })();
  const mN = X.mNet = new THREE.MeshBasicMaterial({ color: '#e9dcc0', map: net, alphaMap: net, alphaTest: .4, side: THREE.DoubleSide }), gN = new THREE.SphereGeometry(1, 40, 12, 0, 6.2832, 0, 1.5708);
  const mesh = (g, m, r) => { const o = new THREE.Mesh(g, m); if (r) { o.scale.set(r, 1, r); o.position.y = .05; } return o; };
  const BUILD = {
    heal: g => g.add(G.models.e_k_heal.clone(true), mesh(gD, M.hd, HEAL), mesh(gR, M.hr, HEAL)),
    decoy: g => { g.add(G.models.e_k_decoy.clone(true)); g.userData.r = [0, 1].map(() => { const r = mesh(gR, M.dr, 1); g.add(r); return r; }); },
    wall: g => { const m = G.models.e_k_wall.clone(true); m.scale.y = .72; g.add(m, new THREE.Mesh(gF, mF), new THREE.Mesh(gT, mT)); }, // 矮一點，上半截是看得穿的光幕，不擋視線
    frost: g => { g.add(mesh(gD, M.fd, FROST)); const c = g.userData.c = new THREE.Group(); for (let i = 0; i < 15; i++) { const o = new THREE.Mesh(gI, mI), a = i * 2.4, r = .7 + (i / 15) ** .6 * 3.3; o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); o.rotation.set(Math.sin(a) * .35, a, -Math.cos(a) * .35); o.scale.set(1 + R() * .7, .55 + R() * .8, 1 + R() * .7); c.add(o); } g.add(c); },
    oil: g => g.add(mesh(gD, M.od, FIRE), mesh(gR, M.orr, FIRE)),
    net: g => { const o = new THREE.Mesh(gN, mN); g.userData.n = o; g.add(o); } };
  const make = k => { const g = new THREE.Group(); BUILD[k](g); g.visible = false; scene.add(g); return g; };
  for (const k in BUILD) pool[k] = [make(k)];
  for (const k of ['frost', 'oil', 'flash']) { const mk = pool['t_' + k] = []; mk.make = () => { const o = G.models['e_i_' + k].clone(true); o.scale.setScalar(1.35); o.visible = false; scene.add(o); return o; }; mk.push(mk.make()); }
  const get = (k, p) => { const o = pool[k].pop() || (pool[k].make ? pool[k].make() : make(k)); o.visible = true; o.position.copy(p); o.rotation.set(0, 0, 0); return o; }, back = s => { s.o.visible = false; pool[s.pk || s.k].push(s.o); };
  X.off = () => { L.forEach(back); fly.forEach(back); L.length = fly.length = 0; P.over = P.hot = 0; };

  // ── 放到場上：ghost＝隊友放的 ──
  const put = (k, p, yaw = 0, ghost, r) => { if (k === 'flash') return burst(p, ghost); if (L.length > 24) back(L.shift()); const s = { k, o: get(k, p), p: p.clone(), yaw, ghost, t: LIFE[k], r, z: 0, w: Math.max(0, p.y - W.groundAt(p.x, p.z, p.y, p.y)) }; s.o.rotation.y = yaw + Math.PI; if (k === 'net') s.o.userData.n.scale.setScalar(.1); L.push(s); return s; };
  const tell = (k, p, yaw = 0) => G.co?.ev('y', KIND.indexOf(k), +p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1), +yaw.toFixed(2));
  X.remote = (i, p, yaw) => { const k = KIND[i]; if (!k) return; put(k, p, clamp(yaw, -100, 100), true, 3.6); sound(k, p); };
  const sound = (k, p) => { const v = G.vol(p), q = G.pan(p); if (k === 'heal') { A.play('ok', .6 * v, 1.3, q); A.play('door', .4 * v, 1.6, q); } else if (k === 'decoy') { A.play('door', .5 * v, 1.5, q); } else if (k === 'wall') { A.play('hit1', .7 * v, .5, q); A.play('door', .8 * v, .8, q); } else if (k === 'frost') { A.play('zap', .5 * v, 2, q); A.burst(6500, 2, .35, .3 * v, 'bandpass', q); } else if (k === 'oil') { A.play('boom2', .6 * v, .9, q); A.burst(700, .7, .8, .4 * v, 'lowpass', q); } else if (k === 'net') { A.play('sw', .6 * v, .8, q); A.burst(2600, 1.5, .18, .3 * v, 'bandpass', q); } };
  // 技能：找一塊放得下的平地
  X.place = k => {
    let q = null; for (const d of k === 'heal' ? [0] : k === 'wall' ? [2.2, 1.8, 1.4, 1, .7, 0] : [4.5, 3.5, 2.5, 1.5, .8, 0]) { const x = P.pos.x - Math.sin(P.yaw) * d, z = P.pos.z - Math.cos(P.yaw) * d, y = api.footH(x, z); if (Math.max(Math.abs(x), Math.abs(z)) > W.HALF - .6 || y < -5 || (d && (y - P.pos.y > 1.3 || P.pos.y - y > (k === 'decoy' ? 6 : 1.3) || !W.canSee(t1.set(P.pos.x, P.pos.y + 1.2, P.pos.z), t2.set(x, y + 1.2, z))))) continue; q = new V(x, y, z); break; }
    if (!q) { A.play('err', .5); big('這裡放不下', '換一塊平的地面'); return false; } put(k, q, P.yaw); tell(k, q, P.yaw); sound(k, q); if (G.mode === 'raid') G.raid.noise(q, k === 'decoy' ? 16 : 6); return true;
  };

  // ── 投擲 ──
  X.toss = (k, dir) => fly.push({ k, pk: 't_' + k, o: get('t_' + k, cam.position), p: cam.position.clone().addScaledVector(dir, .6), v: dir.clone().multiplyScalar(17).add(t1.set(0, 3.5, 0)).addScaledVector(P.vel, .5), t: 0 });
  const land = (k, p) => { put(k, p); tell(k, p); if (k === 'frost') hold(p, FROST, 3, 1); if (k !== 'flash') sound(k, p); if (k === 'oil') G.fx.boom(t1.copy(p).setY(p.y + .4), 2.4, HOT); if (G.mode === 'raid') G.raid.noise(p, k === 'flash' ? 18 : 10); };
  // 定住一圈：同一台放開後 2 秒內不會再被定住
  const hold = X.hold = (c, r, T, ice, dm = 0) => {
    let n = 0; for (const e of [...G.en.list]) { if (e.T.boss) { if (dm && G.en.center(e, t2).distanceTo(c) < r + 5) G.en.damage(e, dm, c); continue; } if (e.asleep) continue; const q = G.en.center(e, t2), d = Math.hypot(q.x - c.x, q.z - c.z); if (d > r + e.T.r * .5 || Math.abs(q.y - c.y) > r || !W.canSee(t1.copy(c).setY(c.y + .8), q)) continue; if (e.calm) G.alert?.(e); n++;
      if (!(G.time < e.nk)) { const k = e.type === 'brute' ? T * .4 : T; e.nk = G.time + k + 2; e.stun = Math.max(e.stun || 0, k); if (ice) e.ice = k; e.wind = 0; e.grab = 0; } if (dm) G.en.damage(e, dm, q.clone()); } return n; };
  X.net = (c, r, dm, T) => { const g = W.ground(c.x, c.z, -9), p = c.clone().setY(Math.max(c.y - 1.2 < g ? g : c.y - 1, G.water)), n = hold(c, r, T, 0, dm); put('net', p, 0, false, r); tell('net', p); sound('net', p); return n; };
  const burst = (p, ghost) => {
    const c = p.clone().setY(p.y + 1.2); G.fx.flash(c, 900, .55, WHITE); G.fx.puff(c, 3, 4, .3, WHITE, .95, 1, 0); G.fx.puff(c, 1.6, 2, .7, WHITE, .8, 1, 0); for (let i = 0; i < 14; i++) { const a = R() * 6.28, y = R() * 1.6 - .5; G.fx.tracer(c, t1.set(c.x + Math.cos(a) * 7, c.y + y * 5, c.z + Math.sin(a) * 7), .06, WHITE); } A.play('boom2', .7 * G.vol(c), 1.8, G.pan(c)); A.tone(3200, 2900, .6, .05 * G.vol(c));
    if (G.mode === 'night') G.night.glare(c, 12); if (ghost) return;
    for (const e of G.en.list) { if (e.T.boss || e.asleep) continue; const q = G.en.center(e, t2), d = q.distanceTo(c); if (d > 48 || !W.canSee(c, q)) continue; if (e.type === 'lantern' || e.type === 'spotter') { e.blind = 6; e.wind = 0; e.cd = Math.max(e.cd, .8); G.fx.spray(q, 6, 3, WHITE, .06, null, 0, .5); } else if (d < 7 && !e.calm) { e.stun = Math.max(e.stun || 0, 1); e.wind = 0; e.grab = 0; } }
  };

  // ── 給敵人程式問的 ──
  // 被誘餌吸引：回傳誘餌位置
  X.lure = e => { if (!(FOOL[e.type] || (e.T.inst && e.type !== 'giant')) || e.calm || e.asleep || e.grab > 0) return null; const bell = G.ev?.lure(); if (bell) { e.lu = true; return bell; } let b = null, bd = e.lu ? LURE + 5 : LURE; for (const s of L) if (s.k === 'decoy') { const d = s.p.distanceTo(e.pos); if (d < bd) { bd = d; b = s; } } e.lu = !!b; return b && b.p; };
  // 這一段路有沒有被防波牆擋住；擋住時把 b 改成撞到的點
  X.stop = (a, b) => { for (const s of L) { if (s.k !== 'wall') continue; const nx = -Math.sin(s.yaw), nz = -Math.cos(s.yaw), wa = (a.x - s.p.x) * nx + (a.z - s.p.z) * nz, wb = (b.x - s.p.x) * nx + (b.z - s.p.z) * nz; if (wa * wb > 0 || wa === wb) continue; const k = wa / (wa - wb), x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k, z = a.z + (b.z - a.z) * k; if (Math.abs((x - s.p.x) * nz - (z - s.p.z) * nx) > WALL || y < s.p.y - .3 || y > s.p.y + TOP) continue; b.set(x, y, z); s.hit = .15; return true; } return false; };
  // 走路的機械要繞過牆；蟄伏直接撞碎
  X.block = (e, dt) => { if (e.type === 'lantern' || e.type === 'spotter' || e.T.boss) return; for (const s of L) { if (s.k !== 'wall' || Math.abs(e.pos.y - s.p.y) > 1.6) continue; const nx = -Math.sin(s.yaw), nz = -Math.cos(s.yaw), dx = e.pos.x - s.p.x, dz = e.pos.z - s.p.z, w = dx * nx + dz * nz, u = dx * nz - dz * nx; if (Math.abs(w) > .65 || Math.abs(u) > WALL + .2) continue; if (e.type === 'brute') { s.t = Math.min(s.t, .01); G.shake(.4); continue; } const a = (w < 0 ? -.65 : .65) - w, b = (u < 0 ? -1 : 1) * dt * 2.6; e.pos.x += nx * a + nz * b; e.pos.z += nz * a - nx * b; } };

  // ── 每格 ──
  X.update = dt => {
    if (P.over > 0 && (P.over -= dt) <= 0) { P.over = 0; P.hot = 2; A.play('err', .5, .7); A.burst(5200, .8, 1.4, .3, 'highpass'); big('槍過熱', '2 秒後才能射擊，刀還能用'); } else if (P.hot > 0) P.hot = Math.max(0, P.hot - dt);
    if ((P.over > 0 || P.hot > 0) && G.state === 'play' && R() < dt * (P.hot > 0 ? 26 : 7)) G.fx.puff(t1.set(.16, -.16, -1.15).applyQuaternion(cam.quaternion).add(cam.position), .10, .5, .5, P.hot > 0 ? '#c9cfcc' : '#ff8a4a', P.hot > 0 ? .5 : .25, P.hot > 0 ? 0 : 1, .9);
    for (let i = fly.length - 1; i >= 0; i--) { const m = fly[i], o = t2.copy(m.p); m.t += dt; m.v.y -= 20 * dt; const s = m.v.length() * dt; t1.copy(m.v).normalize(); const h = G.en.ray(m.p, t1, s + .15), w = W.rayWorld(m.p, t1, s + .1); let hit = h || w < s + .08 || m.t > 3; m.p.addScaledVector(t1, Math.min(s, Math.max(0, w - .08))); const g = Math.max(W.ground(m.p.x, m.p.z, -9), G.water > 0 ? G.water : -9); if (m.p.y < g + .1) { hit = true; if (g > o.y + .3) m.p.set(o.x, o.y, o.z); }
      if (hit) { back(m); fly.splice(i, 1); const y = Math.max(W.groundAt(m.p.x, m.p.z, m.p.y, 0), G.water); land(m.k, m.k === 'flash' ? m.p.clone() : new V(m.p.x, y, m.p.z)); continue; } m.o.position.copy(m.p); m.o.rotation.x += dt * 9; m.o.rotation.z += dt * 4; }
    let healed = false;
    for (let i = L.length - 1; i >= 0; i--) {
      const s = L[i], u = s.o.userData, T = LIFE[s.k], age = T - s.t; s.t -= dt; const pop = Math.min(1, age / .25), end = Math.min(1, Math.max(0, s.t) / .35), k = 1 - (1 - pop) ** 3;
      if (s.k === 'heal') { s.o.scale.setScalar(Math.max(.01, k * end)); if (R() < dt * 16) { const a = R() * 6.28, r = Math.sqrt(R()) * HEAL; G.fx.part(t1.set(s.p.x + Math.cos(a) * r, s.p.y + .1, s.p.z + Math.sin(a) * r), t2.set(0, 1.3, 0), 1, .07, MINT, 0); } if (!healed && G.state === 'play' && !P.down && Math.hypot(P.pos.x - s.p.x, P.pos.z - s.p.z) < HEAL && Math.abs(P.pos.y - s.p.y) < 2.2) { healed = true; if (P.hp < P.max) { P.hp = Math.min(P.max, P.hp + 7 * (G.DIFF[G.cfg.diff].p || 1) * dt); if ((s.z -= dt) <= 0) { s.z = 1; A.tone(880, 1320, .16, .06); } } } }
      else if (s.k === 'decoy') { s.o.scale.setScalar(Math.max(.01, k)); u.r.forEach((r, j) => { const q = (age * .7 + j * .5) % 1; r.scale.set(q * 5 + .1, 1, q * 5 + .1); }); if ((s.z -= dt) <= 0) { s.z = s.t < 1.5 ? .15 : .5; A.tone(s.t < 1.5 ? 1500 : 760, 700, .1, .16 * G.vol(s.p), 'square'); }
        if (s.t <= 0) { const c = s.p.clone().setY(s.p.y + .8); G.fx.boom(c, 5.5, CORAL); A.play('boom', .9 * G.vol(c), .9, G.pan(c)); G.shake(.45 * G.vol(c)); if (!s.ghost) for (const e of [...G.en.list]) { const d = Math.max(0, G.en.center(e, t1).distanceTo(c) - (e.T.boss ? e.T.R : 0)); if (d < 6) G.en.damage(e, 200 * scale() * (1 - d / 6 * .5), e.pos.clone()); } } }
      else if (s.k === 'wall') { s.o.scale.set(1, Math.max(.01, k * end), 1); if (s.hit > 0) { s.hit -= dt; if (R() < .5) G.fx.spray(t1.set(s.p.x, s.p.y + 1.6, s.p.z), 2, 4, MINT, .05); } }
      else if (s.k === 'frost') { s.o.scale.setScalar(Math.max(.01, k)); u.c.scale.y = Math.max(.01, k * Math.min(1, s.t / .4)); if (R() < dt * 14) G.fx.spray(t1.set(s.p.x + (R() - .5) * 7, s.p.y + .4, s.p.z + (R() - .5) * 7), 1, 1.2, ICE, .06, null, 2); if (s.t <= 0) G.fx.spray(t1.copy(s.p).setY(s.p.y + .5), 22, 5, ICE, .09); }
      else if (s.k === 'oil') { s.o.scale.setScalar(Math.max(.01, k)); for (let n = dt * 34 * end + R(); n > 1; n--) { const a = R() * 6.28, r = Math.sqrt(R()) * FIRE * .92; G.fx.puff(t1.set(s.p.x + Math.cos(a) * r, s.p.y + .25, s.p.z + Math.sin(a) * r), .55 + R() * .5, 1, .42 + R() * .25, R() < .35 ? '#ffb347' : '#ff6a22', .5, 1, 2.6); } if (R() < dt * 5) G.fx.puff(t1.set(s.p.x, s.p.y + 1.5, s.p.z), .8, 2.2, 1.3, '#2b2826', .35, 0, 1.8, 2); if ((s.z -= dt) <= 0) { s.z = .5; A.burst(900, .6, .5, .10 * G.vol(s.p), 'lowpass', G.pan(s.p)); if (!s.ghost) for (const e of [...G.en.list]) { if (e.T.boss || Math.hypot(e.pos.x - s.p.x, e.pos.z - s.p.z) > FIRE + .3 || e.pos.y - s.p.y > 1.8 || e.pos.y - s.p.y < -1.2 - s.w) continue; /* 浮在水面燒的時候，也燒得到水裡的 */ e.burn = Math.max(e.burn || 0, 1.5); e.bd = Math.max(e.bd || 0, 8 * scale()); G.en.damage(e, 15 * scale(), G.en.center(e, new V())); } } }
      else if (s.k === 'net') { const r = s.r || 3.6; u.n.scale.set(r * k, Math.max(.05, 1.75 * k * end), r * k); }
      if (s.t <= 0) { back(s); L.splice(i, 1); }
    }
  };
  X.has = k => L.some(s => s.k === k);
  // 選單：選要帶哪一種投擲物
  X.pick = box => box.replaceChildren(...Object.entries(THROW).map(([k, c]) => { const ok = api.open(c.lv), b = el('button', 'cls sk'), im = new Image(), t = el('span'); im.src = `ui/${c.im}.webp`; im.alt = ''; t.append(el('strong', '', c.n), el('span', '', ok ? c.d : `等級 ${c.lv} 解鎖`)); b.append(im, t); b.disabled = !ok; b.setAttribute('aria-pressed', X.kind() === k); b.onclick = () => { X.choose(k); A.play('click', .5); for (const i of ['th1', 'th2']) X.pick($(i)); }; return b; }));
  X.choose = k => api.set('th', k);
  return X;
}
