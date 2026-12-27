// 強化循環：零件、汽水機、鍛壓台、彈藥模組、限時補給、打撈箱、潮閘、撤離艇、等級與巔峰
import * as THREE from 'three';
import * as W from './world.js';
import * as A from './audio.js';
import { CORAL, MINT } from './enemies.js';
const V = THREE.Vector3, R = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), t1 = new V(), t2 = new V();
export const PERK = {
  salt: { n: '鹽汽水', d: '生命上限 +50', c: 500 }, rush: { n: '急流可樂', d: '換彈與換槍快 40%', c: 500 },
  float: { n: '浮力沙士', d: '滑鏟撞傷敵人，可多蹬一次牆', c: 600 }, ginger: { n: '重生薑汁', d: '倒下時原地復活一次', c: 1000 } };
export const MOD = { frost: { n: '霜鹽', d: '機率凍慢一整群敵人' }, fuel: { n: '燃油', d: '機率點燃目標並蔓延' }, volt: { n: '電湧', d: '機率放出連鎖電弧' } };
const POW = { full: { n: '滿載', d: '補滿生命與浮標，10 秒不耗彈', t: 10 }, one: { n: '一擊', d: '12 秒內傷害 ×4', t: 12 }, twice: { n: '雙倍零件', d: '20 秒內零件加倍', t: 20 }, bolt: { n: '雷擊', d: '全場的溺屍一次倒下', t: .8 } };
export const GM = [1, 1.35, 1.8, 2.4];
export const FORGE = [600, 1600, 3200], MODC = 400, PREP = 20, GATE = 40;
export const CLASS = [
  { id: 'guard', n: '守站員', d: '標準裝備', lv: 1 }, { id: 'diver', n: '潛水員', d: '開場帶絕緣靴與急流可樂', lv: 5 },
  { id: 'smith', n: '鍋爐工', d: '2 號槍開場就是 1 級，多 200 零件', lv: 12 }, { id: 'spark', n: '電工', d: '3 號槍開場裝好電湧模組', lv: 20 }];
export const SKIN = [{ n: '原廠', lv: 1, c: '#ffffff' }, { n: '夜航', lv: 8, c: '#7f93b8' }, { n: '珊瑚', lv: 16, c: '#ff9a7c' }, { n: '海藻', lv: 28, c: '#8fd39a' }, { n: '鍍金', lv: 40, c: '#ffc95c' }, { n: '巔峰', lv: 99, c: '#c7a2ff' }];
export const need = l => 300 + 70 * l;

export function makeSys(G, api) {
  const { P, store, big, $, scene } = api, icon = {}; const S = { scrap: 0, perks: {}, gl: [0, 0, 0], gm: [null, null, null], pow: {}, near: null, gate: 0, prep: 0, evac: null, items: [] };
  // ── 等級 ──
  const pr = S.prog = { lv: 1, xp: 0, pr: 0, cls: 'guard', skin: 0, ...store.get('prog', {}) }; let runXp = 0, gotLv = 0;
  S.open = l => !!G.cfg.free || pr.pr > 0 || pr.lv >= l; S.skinOpen = i => SKIN[i].lv === 99 ? pr.pr > 0 : S.open(SKIN[i].lv);
  S.addXp = n => { n = Math.round(n * (G.wk?.i ? 1.25 : 1)); runXp += n; pr.xp += n; while (pr.lv < 55 && pr.xp >= need(pr.lv)) { pr.xp -= need(pr.lv); pr.lv++; gotLv++; const u = !G.cfg.free && [...CLASS, ...SKIN, ...api.unlocks()].find(x => x.lv === pr.lv); if (G.state !== 'end') G.later(1.6, () => big(`等級 ${pr.lv}`, u ? `解鎖「${u.n}」` : '')); } if (pr.lv >= 55) pr.xp = Math.min(pr.xp, need(55)); store.set('prog', pr); };
  S.prestige = () => { if (pr.lv < 55) return; pr.pr++; pr.lv = 1; pr.xp = 0; store.set('prog', pr); };
  // 同一段分數只換一次經驗，重試不會重複領
  S.pay = (sc, win) => { S.addXp(Math.max(0, sc - S.paid) / 6 * (win ? 1.5 : 1)); S.paid = sc; const k = api.key(), r = store.get(k, null); if (r?.sys) { r.sys.paid = sc; store.set(k, r); } };
  S.runXp = () => ({ xp: runXp, lv: gotLv }); S.skin = () => { api.gunMat().color.set(SKIN[S.skinOpen(pr.skin) ? pr.skin : 0].c); };
  // ── 開局與存檔 ──
  S.save = () => ({ scrap: S.scrap, perks: S.perks, gl: S.gl, gm: S.gm, paid: S.paid, arms: api.arms() });
  S.begin = s => {
    S.scrap = s?.scrap ?? 0; S.paid = s?.paid ?? 0; S.perks = { ...s?.perks }; S.gl = [...(s?.gl || [0, 0, 0])]; S.gm = [...(s?.gm || [null, null, null])]; S.pow = {}; S.gate = 0; S.prep = 0; runXp = gotLv = 0; S.fresh = 0; S.mw = 0; evacOff(); while (S.items.length) drop(0);
    if (!s) { const c = CLASS.find(c => c.id === pr.cls && S.open(c.lv)); if (c?.id === 'diver') { api.ups().boots = 1; S.perks.rush = 1; } if (c?.id === 'smith') { S.gl[1] = 1; S.scrap = 200; } if (c?.id === 'spark') S.gm[2] = 'volt'; }
    S.skin();
  };
  S.maxHp = () => S.perks.salt ? 50 : 0; S.dmg = i => GM[S.gl[i]] * (S.pow.one > 0 ? 4 : 1); S.mag = (i, m) => Math.round(m * (1 + .25 * S.gl[i])); S.rel = () => S.perks.rush ? .6 : 1; S.free = () => S.pow.full > 0;
  S.gain = (n, at) => { n = Math.round(n * (S.pow.twice > 0 ? 2 : 1) * G.wk.part); S.scrap += n; S.gainT = .5; return n; };
  // ── 掉落物 ──
  const spr = n => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: icon[n] ||= Object.assign(new THREE.TextureLoader().load(`ui/${n}.webp`), { colorSpace: THREE.SRGBColorSpace }), transparent: true, depthWrite: false, color: '#ffffff' })); m.scale.setScalar(.95); return m; };
  const put = (k, p, life, o, extra) => { o.position.copy(p); scene.add(o); S.items.push({ k, o, p: p.clone(), life, t: R() * 6, ...extra }); };
  const drop = i => { const it = S.items[i]; scene.remove(it.o); if (it.k === 'pow') it.o.material.dispose(); if (it.glow) { scene.remove(it.glow); } S.items.splice(i, 1); };
  S.dropPow = p => { const k = ['full', 'one', 'twice', 'bolt'][R() * (G.mode === 'horde' ? 4 : 3) | 0]; put('pow', p, 20, spr('d_' + k), { pow: k }); };
  // 滿月砲：打倒母機才掉，每位隊友各拿各的
  S.boss = e => { if (e.T.boss) S.bn = e.T.name; return !!e.T.boss; };
  S.dropMoon = c => { const [x, z] = G.land(c.x, c.z), o = G.models.w_moon.clone(true); o.traverse(m => { if (/^hand/.test(m.name)) m.visible = false; if (m.isMesh && !m.userData.keep) m.material = api.gunMat(); }); o.scale.setScalar(1.5); put('moon', t1.set(x, W.ground(x, z, 0) + 1, z), 75, o, { glow: beam(x, W.ground(x, z, 0), z, '#fff0cf', 1.6) }); G.later(1.6, () => { big(`${S.bn}掉了滿月砲`, '白色光柱的位置'); }); };
  S.PTS = { pincer: 30, lantern: 40, sluice: 120, roller: 35, tender: 90, spotter: 80, hook: 70, brute: 260, dredger: 800 };
  S.kill = (e, crit) => {
    const c = G.en.center(e, new V()), d = c.distanceTo(P.pos), Z = e.T.inst, pts = e.T.boss ? 800 : S.PTS[e.type] ?? e.T.sc; const got = S.gain(pts + (crit ? 10 : 0));
    if (e.cut || (d < 8 && P.hp < P.max && R() < (Z ? e.type === 'giant' ? 1 : .15 : .75))) put('hp', c, 12, G.models.s_cell.clone(true)); if (crit && R() < (Z ? .05 : .28)) { const o = G.models.buoy.clone(true); put('mine', c, 14, o); }
    if (S.boss(e)) S.dropMoon(c); S.fresh++; const every = Z ? 60 : 16, wait = Z ? 16 : 6; if (e.T.boss || (S.fresh > wait && R() < (S.fresh - wait) / every * .35)) { S.fresh = 0; if (e.T.boss) { const [x, z] = G.land(c.x, c.z); c.set(x, W.ground(x, z) + 1.5, z); } S.dropPow(c); } return got;
  };
  const beamG = new THREE.CylinderGeometry(.16, .5, 9, 14, 1, true).translate(0, 4.5, 0), beamT = (() => { const c = document.createElement('canvas'); c.width = 1; c.height = 64; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, '#000'); q.addColorStop(1, '#fff'); g.fillStyle = q; g.fillRect(0, 0, 1, 64); return new THREE.CanvasTexture(c); })();
  const beam = (x, y, z, c, s = 1) => { const m = new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({ color: c, map: beamT, transparent: true, opacity: (G.cfg.gfx ? .5 : .26) * (G.mode === 'night' || G.mode === 'horde' ? .34 : G.mode === 'raid' ? .6 : 1), blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.position.set(x, y, z); m.scale.set(s, 1, s); scene.add(m); return m; };
  S.salvage = () => { for (let i = 0; i < 3; i++) { const s = G.spot(9); if (!s) return; const [x, y, z] = s, o = G.models.p_old_military_crate.clone(true); o.scale.setScalar(1.25); o.rotation.y = R() * 6; put('box', t1.set(x, y, z), 45, o, { glow: beam(x, y, z, '#ffc46a') }); } };
  // ── 機台 ──
  const label = (s, extra = '') => ({ s, extra }), full = [null, null, null];
  S.nm = st => PERK[st.id]?.n || { rack: '換槍櫃', forge: '鍛造台', mod: '彈藥模組機', ev: '機關' }[st.id] || '潮閘';
  S.info = st => {
    const g = api.gun(), k = st.id; if (k === 'ev') return G.ev.info();
    if (PERK[k]) { const p = PERK[k]; return S.perks[k] ? { t: p.n, d: '已經喝過了' } : { t: p.n, d: p.d, c: p.c }; }
    if (k === 'rack') return { t: '換槍櫃', d: G.mode === 'wave' || G.mode === 'horde' ? '換槍、換技能，買道具與砲塔' : '換槍、換技能，買道具', c: 0 };
    if (k === 'forge') { const l = S.gl[g]; return l > 2 ? { t: `${api.guns[g].name} 3 級`, d: '已經是最高級' } : { t: `鍛造「${api.guns[g].name}」到 ${l + 1} 級`, d: `傷害 ×${GM[l + 1]}，彈匣加大`, c: FORGE[l] }; }
    if (k === 'mod') return { t: `${api.guns[g].name}：${S.gm[g] ? '更換' : '安裝'}彈藥模組`, d: S.gm[g] ? `目前是「${MOD[S.gm[g]].n}」` : '隨機抽一種：霜鹽、燃油、電湧', c: MODC };
    return S.gate > 0 ? { t: '潮閘', d: `蓄水中，${Math.ceil(S.gate)} 秒` } : { t: '潮閘', d: '放水沖走下層的敵人，自己要站高', c: 0 };
  };
  S.use = st => {
    st ||= S.near; if (!st) return false; if (st.id === 'rack') { api.shop(); return true; } if (st.id === 'ev') { if (G.ev.use()) st.act = 1; else A.play('err', .5); return true; } const i = S.info(st), g = api.gun(); if (i.c === undefined || i.c > S.scrap) { A.play('err', .5); return false; } S.scrap -= i.c; G.goal.broke('nobuy'); const k = st.id;
    if (PERK[k]) { S.perks[k] = 1; if (k === 'salt') { P.max += 50; P.hp = P.max; } A.play('pick', .7, .9); A.play('door', .4, 1.5); big(PERK[k].n, PERK[k].d); }
    else if (k === 'forge') { S.gl[g]++; st.act = 1; A.play('bigboom', .35, 1.6); G.later(.35, () => { A.play('hit2', .8, .6); G.fx.spray(t1.copy(st.pos).setY(st.pos.y + 1.2), 18, 5, CORAL, .05); }); api.refill(g); big(`${api.guns[g].name} ${S.gl[g]} 級`, `傷害 ×${GM[S.gl[g]]}`); }
    else if (k === 'mod') { const o = Object.keys(MOD).filter(m => m !== S.gm[g]); S.gm[g] = o[R() * o.length | 0]; A.play('zap', .6, 1.3); big(MOD[S.gm[g]].n, MOD[S.gm[g]].d); }
    else { S.gate = GATE; st.act = 1; flood(st.pos); }
    return true;
  };
  const flood = pos => { const ax = Math.abs(pos.x) > Math.abs(pos.z) ? 'x' : 'z', s = Math.sign(pos[ax]); A.play('door', .8, .6); A.play('tide', .9, 1.2); big('潮閘開啟', '離開下層'); G.later(.9, () => G.wave_(ax, s, true)); };
  // ── 彈藥模組 ──
  S.proc = (g, h, dm, end) => {
    const m = S.gm[g]; if (!m || R() > api.guns[g].proc) return; const c = G.en.center(h.e, new V());
    if (m === 'volt') { api.chain(h.e, dm * clamp(54 / api.guns[g].dmg, .25, 3), 3); return; }
    for (const e of G.en.list) { if (e.T.boss ? e !== h.e : G.en.center(e, t1).distanceTo(c) > 4) continue; if (m === 'frost') { if (!e.T.boss) e.slow = 3; } else { e.burn = 4; e.bd = 16 * GM[S.gl[g]] * (1 + G.wave * .08); } }
    if (m === 'frost') { G.fx.spray(c, 14, 4, '#bfeaff', .07); A.play('zap', .35, 2); } else { G.fx.puff(c, .8, 1.4, .4, '#ff7a30', .5, 1); A.play('thrust', .3, 1.4, 0, .25); }
  };
  // ── 倒下時復活 ──
  S.revive = () => { if (!S.perks.ginger) return false; delete S.perks.ginger; P.hp = P.max * .6; P.inv = 2.5; G.fx.boom(t1.copy(P.pos).setY(P.pos.y + .5), 6, MINT); A.play('bigboom', .8, 1.3); G.shake(.8); big('重生薑汁', '又站起來了'); for (const e of [...G.en.list]) if (!e.T.boss && e.pos.distanceTo(P.pos) < 7) G.en.damage(e, 260, e.pos); return true; };
  // ── 撤離 ──
  const PAD = new V(22, 0, 26); let craft, ringM;
  const evacOff = () => { S.evac = null; if (craft) craft.visible = false; if (ringM) ringM.visible = false; };
  S.startEvac = () => { S.evac = { t: 0, hold: 0 }; if (!craft) { craft = G.models.s_evac.clone(true); craft.traverse(o => { if (o.isMesh) { o.material = api.kit(); o.castShadow = true; } }); scene.add(craft); ringM = beam(PAD.x, .05, PAD.z, '#7dffd6', 8.4); ringM.scale.set(8.4, .35, 8.4); ringM.material.opacity = .13; } craft.visible = ringM.visible = true; ringM.position.set(PAD.x, PAD.y + .05, PAD.z); S.rot = [craft.getObjectByName('rotorL'), craft.getObjectByName('rotorR')]; };
  const evac = dt => {
    const e = S.evac; e.t += dt; const k = clamp((e.t - 15) / 20, 0, 1), q = 1 - (1 - k) ** 2, out = clamp((e.t - 65) / 5, 0, 1); if (!G.raid?.on && G.mp.id !== 'deck') { /* 周圍有房子的地圖：先飛到正上方再垂直降落 */ const a = 1 - (1 - Math.min(1, k / .6)) ** 2, s = clamp((k - .5) / .5, 0, 1), d = s * s * (3 - 2 * s); craft.position.set(PAD.x + (1 - a) * 80 + out ** 3 * 50, PAD.y + .02 + (1 - d) * 24 + (1 - a) * 8 + out * 26, PAD.z + (1 - a) * 60 + out ** 3 * 50); } else craft.position.set(PAD.x + (1 - q) * 70 + out * out * 60, PAD.y + .02 + (1 - q) * 26 + out * 18 + (k >= 1 && !out ? Math.sin(G.time * 2) * .03 : 0), PAD.z + (1 - q) * 60 + out * out * 60); craft.rotation.set(-(1 - q) * .15 + out * .25, Math.PI * .25, 0);
    S.rot[0].rotation.y += dt * 40; S.rot[1].rotation.y -= dt * 40; if (k > .5 && R() < dt * 25) G.fx.puff(t1.set(PAD.x + (R() - .5) * 8, PAD.y + .3, PAD.z + (R() - .5) * 8), .4, 1.6, .7, '#b9b3a4', .25);
    if (k >= 1 && !e.land) { e.land = 1; A.play('door', .8, .8); big('撤離艇到了', '進入光圈登艇，30 秒後離開'); G.say('小滿', '艇門開了！快上來！', 4); }
    if (e.land && !out) { const co = G.co?.on, inn = co ? G.co.allIn(PAD) : Math.hypot(P.pos.x - PAD.x, P.pos.z - PAD.z) < 4.2 && Math.abs(P.pos.y - PAD.y) < 2; if (co && !G.co.host) return; e.hold = inn ? e.hold + dt : Math.max(0, e.hold - dt * 2); if (e.hold >= 2.5) { evacOff(); if (G.raid?.on) G.raid.arrive(); else api.end('evac'); return; } }
    if (e.t > 70) { evacOff(); if (G.raid?.on) G.raid.missed(); else if (G.mode === 'night') api.missed(); else big('撤離艇走了', '清完這一波，還有機會再叫'); }
  };
  // 載入時先畫過一次：道具、光柱、撤離艇；這些物件一直留著，材質才不會被回收再重編
  S.warm = async () => { await Promise.all(['full', 'one', 'twice', 'bolt'].map(async k => { const t = await new THREE.TextureLoader().loadAsync(`ui/d_${k}.webp`); t.colorSpace = THREE.SRGBColorSpace; icon['d_' + k] = t; }).map(p => p.catch(() => { }))); S.startEvac(); evacOff(); return [...['full', 'one', 'twice'].map(k => spr('d_' + k)), beam(0, 0, 0, '#ffc46a'), G.models.p_old_military_crate.clone(true), G.models.s_cell.clone(true), G.models.buoy.clone(true)]; };
  S.wipe = () => { evacOff(); while (S.items.length) drop(0); }; S.PAD = PAD; S.evacOff = evacOff; S.beam = beam;
  // ── 每格更新 ──
  S.update = dt => {
    for (const k in S.pow) if ((S.pow[k] -= dt) <= 0) delete S.pow[k]; S.gate = Math.max(0, S.gate - dt); S.gainT = Math.max(0, (S.gainT || 0) - dt); P.inv = Math.max(0, (P.inv || 0) - dt);
    S.near = null; let nd = 2.3; for (const s of G.stations) { const d = Math.hypot(s.pos.x + s.fx * .6 - P.pos.x, s.pos.z + s.fz * .6 - P.pos.z); if (d < nd && Math.abs(P.pos.y - s.pos.y) < 1.2) { nd = d; S.near = s; }
      if (s.act > 0) { s.act = Math.max(0, s.act - dt * 1.3); const q = Math.sin(s.act * Math.PI); if (s.press) s.press.position.y = s.py - q * .38; if (s.lever) s.lever.rotation.x = q * .9; } if (s.wheel && S.gate > GATE - 4) s.wheel.rotation.z += dt * 5; }
    for (let i = S.items.length - 1; i >= 0; i--) {
      const it = S.items[i]; if (P.down) continue; it.life -= dt; it.t += dt; const px = P.pos.x - it.p.x, pz = P.pos.z - it.p.z, d = Math.hypot(px, pz), dy = P.pos.y - it.p.y;
      if (it.k === 'box') { it.o.position.y = it.p.y + Math.abs(Math.sin(it.t * 2)) * .05; if (d < 1.7 && Math.abs(dy) < 1.6) { const n = S.gain(80 + G.wave * 10); if (G.mode === 'night') G.night.power(5); big(`打撈到零件 +${n}`, ''); A.play('pick', .6); G.fx.spray(it.p.clone().setY(it.p.y + .6), 16, 5, '#ffc46a', .05); if (R() < .25) S.dropPow(it.p.clone().setY(it.p.y + 1)); drop(i); continue; } if (it.life <= 0 || G.water > it.p.y + .15) { G.fx.spray(it.p.clone().setY(it.p.y + .5), 6, 3, '#d9fff0', .06); drop(i); continue; } if (it.life < 8) it.glow.visible = Math.sin(it.t * 9) > -.3; continue; }
      if (it.k === 'moon') { it.o.position.set(it.p.x, Math.max(W.ground(it.p.x, it.p.z, 0), G.water) + .95 + Math.sin(it.t * 2) * .08, it.p.z); it.o.rotation.y += dt * 1.4; if (d < 1.9 && Math.abs(P.pos.y + 1 - it.o.position.y) < 2) { api.moon(); drop(i); } else if (it.life <= 0) drop(i); else if (it.life < 8) it.glow.visible = Math.sin(it.t * 9) > -.3; continue; }
      if (it.k === 'hp' && P.hp >= P.max && it.life > 0) { it.o.position.set(it.p.x, it.p.y + Math.sin(it.t * 3) * .07, it.p.z); it.p.y += (Math.max(W.ground(it.p.x, it.p.z, 0), G.water) + .7 - it.p.y) * Math.min(1, dt * 5); it.o.rotation.y += dt * 2.5; it.o.visible = it.life > 4 || Math.sin(it.life * 18) > -.2; continue; } // 滿血時先留在地上
      const mag = it.k === 'pow' ? 2.6 : 5.5; if (d < mag && Math.abs(dy) < 4 && it.t > 0) { const v = dt * (6 + (mag - d) * 3) / Math.max(.3, d); it.p.x += px * Math.min(1, v); it.p.z += pz * Math.min(1, v); it.p.y += (P.pos.y + .9 - it.p.y) * Math.min(1, dt * 8); } else { const g = Math.max(W.ground(it.p.x, it.p.z, 0), G.water) + .7; it.p.y += (g - it.p.y) * Math.min(1, dt * 5); }
      it.o.position.set(it.p.x, it.p.y + Math.sin(it.t * 3) * .07, it.p.z); if (it.k !== 'pow') it.o.rotation.y += dt * 2.5; it.o.visible = it.life > 4 || Math.sin(it.life * 18) > -.2;
      if (d < 1.1 && Math.abs(P.pos.y + .8 - it.p.y) < 1.8) { if (it.k === 'hp') { P.hp = Math.min(P.max, P.hp + 12 * (G.DIFF[G.cfg.diff].p || 1)); A.play('pick', .3, 1.6); } else if (it.k === 'mine') { api.mine(); A.play('pick', .35, 1.2); } else { const w = POW[it.pow]; S.pow[it.pow] = w.t; if (it.pow === 'bolt') G.horde.strike(); if (it.pow === 'full') { P.hp = P.max; api.refill(); } big(w.n, w.d); A.play('ok', .7, 1.2); } drop(i); continue; }
      if (it.life <= 0) drop(i);
    }
    if (P.slide > 0 && S.perks.float) for (const e of [...G.en.list]) if (!e.T.boss && e.type !== 'lantern' && e.sl !== P.slN && Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) < 1.7 && Math.abs(e.pos.y - P.pos.y) < 1.2) { e.sl = P.slN; G.en.nudge(e, P.vel.x * .09, P.vel.z * .09); G.en.damage(e, 80 * (1 + G.wave * .09), e.pos); A.play('hit2', .5, 1.1); }
    if (S.evac) evac(dt);
  };
  // ── 介面 ──
  let key = ''; const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, img = n => { const m = new Image(); m.alt = ''; m.src = `ui/${n}.webp`; return m; };
  S.hud = touch => {
    const a = $('scn'); if (a.textContent !== '' + S.scrap) a.textContent = S.scrap; $('scr').classList.toggle('up', S.gainT > 0); const co = api.cores(), pk = Object.keys(S.perks).join() + '|' + S.gm[api.gun()] + '|' + co.join(); if (pk !== key) { key = pk; $('pks').replaceChildren(...Object.keys(S.perks).map(k => img('p_' + k)), ...co.map(k => img('u_' + k))); const m = S.gm[api.gun()]; $('gmi').hidden = !m; if (m) $('gmi').src = `ui/m_${m}.webp`; }
    const pw = Object.keys(S.pow); if (S.pwk !== pw.join()) { S.pwk = pw.join(); $('pow').replaceChildren(...pw.map(k => { const d = el('span'); d.append(img('d_' + k), el('b')); return d; })); } pw.forEach((k, i) => { const b = $('pow').children[i]?.lastChild, s = '' + Math.ceil(S.pow[k]); if (b && b.textContent !== s) b.textContent = s; });
    const s = G.raid?.on ? G.raid.prompt() : G.co?.on && (G.co.near || P.down) ? G.co.prompt() : G.board?.near && G.state === 'play' ? G.board.prompt() : S.near && G.state === 'play' ? S.info(S.near) : null, t = s ? `${s.im}|${s.t}|${s.d}|${s.c}|${s.c > S.scrap}` : ''; if (S.pt !== t) { S.pt = t; $('prm').hidden = !s; $('tu').hidden = !(s && (s.c !== undefined || s.hold || (G.co?.on && G.co.near))); if (s) { $('pk1').textContent = s.t; $('pk2').textContent = s.d; $('pkk').hidden = (s.c === undefined && !s.hold && !(G.co?.on && G.co.near)) || touch; $('pkc').hidden = !s.c; $('pkc').textContent = s.c || ''; $('pkm').hidden = !s.im; if (s.im) $('pkm').src = `ui/${s.im}.webp`; $('prm').classList.toggle('no', s.c > S.scrap); } }
    { const cn = !!(G.co?.on && G.co.near), bn = !cn && !!G.board?.near; $('pkb').style.width = (cn ? G.co.lift() : bn ? G.board.k() : 0) * 100 + '%'; $('prm').classList.toggle('lift', cn || bn); }
    const e = S.evac, ev = $('evb'); ev.hidden = !e; if (e) { $('evt').textContent = e.land ? (e.hold > 0 ? '登艇中' : `撤離艇 ${Math.max(0, Math.ceil(65 - e.t))} 秒後離開`) : `撤離艇 ${Math.ceil(35 - e.t)} 秒後抵達`; $('evh').style.width = (e.land ? e.hold / 2.5 : e.t / 35) * 100 + '%'; }
  };
  S.radar = (rc, k) => { const q = (x, z, c, r) => { x = (x - P.pos.x) * k; z = (z - P.pos.z) * k; const d = Math.hypot(x, z), h = 130; if (d > h) { x *= h / d; z *= h / d; } rc.fillStyle = c; rc.beginPath(); rc.moveTo(x, z - r); rc.lineTo(x + r, z); rc.lineTo(x, z + r); rc.lineTo(x - r, z); rc.fill(); }; for (const s of G.stations) q(s.pos.x, s.pos.z, s.id === 'gate' ? '#7dffd6' : s.id === 'ev' ? (G.ev.cd > 0 ? 'rgba(255,210,74,.35)' : '#ffd24a') : S.perks[s.id] ? 'rgba(244,239,227,.3)' : '#f4efe3', 9); for (const i of S.items) if (i.k === 'moon') q(i.p.x, i.p.z, '#ffffff', 15); else if (i.k === 'box' || i.k === 'pow') q(i.p.x, i.p.z, '#ffc46a', 11); if (S.evac) q(PAD.x, PAD.z, '#7dffd6', 17); };
  S.arm = () => {
    $('arl').textContent = pr.lv; $('arp').textContent = pr.pr ? `巔峰 ${pr.pr}` : '等級'; $('arx').style.width = pr.xp / need(pr.lv) * 100 + '%'; const nx = pr.pr || G.cfg.free ? null : [...CLASS, ...SKIN, ...api.unlocks()].filter(x => x.lv > pr.lv && x.lv < 99).sort((a, b) => a.lv - b.lv)[0]; $('arn').textContent = pr.lv >= 55 ? '已滿級' : `再 ${(need(pr.lv) - pr.xp).toLocaleString()} 經驗升級${nx ? `，${nx.lv} 級解鎖「${nx.n}」` : G.cfg.free ? '，目前全部開放試玩' : ''}`; $('arg').hidden = pr.lv < 55;
    $('arc').replaceChildren(...CLASS.map(c => { const b = el('button', 'cls'), ok = S.open(c.lv); b.append(el('strong', '', c.n), el('span', '', ok ? c.d : `等級 ${c.lv} 解鎖`)); b.disabled = !ok; b.setAttribute('aria-pressed', pr.cls === c.id); b.onclick = () => { pr.cls = c.id; store.set('prog', pr); A.play('click', .5); S.arm(); }; return b; }));
    $('ars').replaceChildren(...SKIN.map((c, i) => { const b = el('button', 'skn'), ok = S.skinOpen(i), s = el('i'); s.style.background = c.c; b.append(s, el('span', '', ok ? c.n : c.lv === 99 ? '巔峰解鎖' : `等級 ${c.lv}`)); b.disabled = !ok; b.setAttribute('aria-pressed', pr.skin === i); b.onclick = () => { pr.skin = i; store.set('prog', pr); A.play('click', .5); S.skin(); S.arm(); }; return b; }));
    $('rank').textContent = pr.pr ? `巔峰 ${pr.pr}・${pr.lv} 級` : `${pr.lv} 級`;
  };
  return S;
}
