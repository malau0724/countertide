// 槍枝與隨身道具：換槍櫃、拋射的砲彈（深水炸彈、網子、月球）、急救包、護甲片、哨戒砲塔、撿到的滿月砲
import * as THREE from 'three';
import * as W from './world.js';
import * as A from './audio.js';
import { CORAL, MINT } from './enemies.js';
import { GM } from './sys.js';
import { THROW } from './gear.js';
import { SKILL } from './skill.js';
const V = THREE.Vector3, R = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), t1 = new V(), t2 = new V(), WARM = new THREE.Color(2.2, 1.7, 1.0), PALE = new THREE.Color(2.4, 2.3, 1.9);
// 順序就是連線時傳的編號，只能往後加。slot 槍位、c 零件價、salt 鹽票價、rng 有效射程、af 自動開火距離、proc 模組觸發率、heat／noise 沉港的警戒與聲音
// lv 解鎖等級、rf 可以邊跑邊打、cone 噴火距離、cut 切得穿閘板、burst 一次幾發、wk 弱點加成、lob 爆炸半徑、net 定住幾秒、heal 替隊友補血、slow 減速秒數、tmp 臨時撿到的、tr 曳光的粗細與顏色、gush 水浪推開幾公尺內的敵人、saw 鋸片最多穿幾台
// kd 類型、fo 傷害隨距離變弱 [開始, 結束, 剩幾成]（母機在甲板外，不算）、shell 一發一發裝、thru 彈丸穿幾台、sw 切槍秒數、still 站著不動越打越準
export const ARMS = [
  { id: 'w_rivet', slot: 0, kd: '突擊步槍', fo: [30, 60, .6], name: '鉚釘槍', note: '全自動，中近距離最萬用。30 公尺外慢慢變弱，打頭目不受影響', dmg: 18, rate: .098, mag: 36, reload: 1.55, spread: .017, ads: .004, kick: .011, auto: 1, pel: 1, pos: [.135, -.155, -.66], aim: [0, -.103, -.30], sfx: 'rivet', far: 80, rng: 30, af: 45, proc: .09, heat: .16, noise: 17 },
  { id: 'w_breaker', slot: 1, kd: '霰彈槍', shell: 1, thru: 3, name: '碎浪', note: '貼身最強，彈丸會穿到後面那台，還能把敵人推開。一發一發裝，裝到一半就能開火', dmg: 20, rate: .64, mag: 6, reload: 2.1, spread: .062, ads: .042, kick: .055, pel: 9, fall: 1, xh: 1, pos: [.14, -.16, -.64], aim: [0, -.078, -.30], sfx: 'breaker', far: 34, rng: 7, af: 14, proc: .5, heat: .5, noise: 24 },
  { id: 'w_arc', slot: 2, kd: '電弧槍', name: '引弧', note: '電弧連鎖旁邊的敵人，水中加倍', dmg: 74, rate: .55, mag: 8, reload: 1.8, spread: .004, ads: .001, kick: .03, pel: 1, arc: 1, pos: [.135, -.16, -.64], aim: [0, -.090, -.28], sfx: 'arc', far: 90, rng: 90, af: 67, proc: .55, heat: .4, noise: 13 },
  { id: 'w_winch', slot: 0, kd: '輕機槍', still: 1, c: 1200, salt: 2400, name: '絞盤', note: '120 發壓住一整群，站著不動越打越準。要先轉半秒才開火，走得慢、換彈久；按住瞄準可以先轉好', dmg: 17, rate: .07, mag: 120, reload: 4.5, spread: .030, ads: .017, kick: .008, auto: 1, pel: 1, spin: .5, spd: .75, xh: 1, pos: [.15, -.17, -.62], aim: [0, -.158, -.36], sfx: 'winch', far: 70, rng: 40, af: 38, proc: .06, heat: .12, noise: 22 },
  { id: 'w_depth', slot: 2, kd: '榴彈槍', c: 1200, salt: 2400, name: '深水炸彈', note: '拋物線榴彈，炸傷一整圈，也能繞過閘板。離自己 3 公尺內會受傷', dmg: 95, rate: .95, mag: 4, reload: 3.2, spread: .008, ads: .003, kick: .05, pel: 1, lob: 3.1, xh: 1, pos: [.14, -.17, -.62], aim: [0, -.125, -.32], sfx: 'depth', far: 40, rng: 35, af: 24, proc: .5, heat: .9, noise: 30 },
  { id: 'w_harpoon', slot: 0, kd: '狙擊步槍', c: 1000, salt: 2000, name: '魚叉', note: '遠距離一發重擊，貫穿 4 台，打中弱點傷害加倍以上。不瞄準很難打中。打望潮與頭目多五成傷害', dmg: 280, rate: 1.2, mag: 4, reload: 2, spread: .06, ads: 0, kick: .06, pel: 1, pierce: 4, zoom: .58, xh: 1, vs: { spotter: 1.5, boss: 1.5 }, pos: [.14, -.16, -.62], aim: [0, -.139, -.30], sfx: 'harpoon', far: 140, rng: 140, af: 90, proc: .55, heat: .35, noise: 11 },
  { id: 'w_swarm', slot: 1, kd: '衝鋒槍', fo: [12, 25, .4], c: 600, salt: 1200, lv: 6, name: '蜂群', note: '射速最快，邊跑邊打也不會停。12 公尺外明顯變弱', dmg: 13, rate: .052, mag: 50, reload: 1.35, spread: .034, ads: .021, kick: .006, auto: 1, pel: 1, rf: 1, spd: 1.08, pos: [.135, -.155, -.60], aim: [0, -.125, -.30], xh: 1, sfx: 'swarm', far: 50, rng: 12, af: 18, proc: .05, heat: .1, noise: 15 },
  { id: 'w_torch', slot: 2, kd: '噴火器', c: 900, salt: 1800, lv: 11, name: '焊炬', note: '噴火燒一整排，火會留在敵人身上。只有 8 公尺，閘衛要從背後燒', dmg: 14, rate: .1, mag: 100, reload: 2.4, spread: .02, ads: .02, kick: .003, auto: 1, pel: 1, cone: 8, xh: 1, pos: [.14, -.16, -.62], aim: [0, -.12, -.34], sfx: 'torch', far: 8, rng: 8, af: 7.5, proc: .05, heat: .08, noise: 12 },
  { id: 'w_jet', slot: 2, kd: '破盾槍', c: 1200, salt: 2400, lv: 22, name: '水刀', note: '切得穿閘衛的正面閘板，再切一下閘板就斷。按住對準同一台，傷害會越來越高', dmg: 15, rate: .08, mag: 75, reload: 2.2, spread: .002, ads: 0, kick: .003, auto: 1, pel: 1, cut: 1, xh: 1, tr: [.055, [.5, 1.7, 2.6]], pos: [.14, -.16, -.62], aim: [0, -.13, -.34], sfx: 'jet', far: 32, rng: 32, af: 30, proc: .05, heat: .08, noise: 10 },
  { id: 'w_burst', slot: 0, kd: '射手步槍', c: 800, salt: 1600, lv: 15, name: '三連釘', note: '一次三發，中遠距離最準。打中亮橘色的弱點，傷害再多五成', dmg: 30, rate: .42, mag: 30, reload: 1.7, spread: .007, ads: .0015, kick: .014, auto: 1, pel: 1, burst: 3, wk: 1.5, zoom: .42, pos: [.135, -.155, -.66], aim: [0, -.103, -.30], sfx: 'burst', far: 120, rng: 90, af: 65, proc: .09, heat: .18, noise: 17 },
  { id: 'w_net', slot: 2, kd: '控場', c: 700, salt: 1400, lv: 26, name: '捕網槍', note: '網住一群 3 秒，會飛的也會掉下來。傷害很低，要搭配別把槍', dmg: 25, rate: 1.1, mag: 3, reload: 2.2, spread: .006, ads: .002, kick: .045, pel: 1, lob: 3.6, net: 3, xh: 1, pos: [.14, -.17, -.62], aim: [0, -.125, -.32], sfx: 'net', far: 40, rng: 30, af: 22, proc: .5, heat: .3, noise: 9 },
  { id: 'w_rescue', slot: 1, kd: '手槍', sw: .12, c: 800, salt: 1600, lv: 32, name: '救生槍', note: '切槍最快，彈匣空了就換它補刀。打隊友一發補 16 點血，打敵人會慢 3 秒', dmg: 36, rate: .32, mag: 14, reload: 1.8, spread: .004, ads: .001, kick: .02, pel: 1, heal: 16, slow: 3, xh: 1, tr: [.05, [.5, 2.2, 1.6]], pos: [.14, -.16, -.62], aim: [0, -.13, -.32], sfx: 'rescue', far: 80, rng: 60, af: 50, proc: .4, heat: .2, noise: 10 },
  { id: 'w_moon', slot: 2, kd: '限時武器', tmp: 1, name: '滿月砲', note: '只有 30 發，打完就沒了', dmg: 480, rate: .85, mag: 30, reload: 1, spread: .004, ads: 0, kick: .07, pel: 1, lob: 5.5, moon: 1, xh: 1, pos: [.15, -.17, -.62], aim: [0, -.14, -.34], sfx: 'moon', far: 80, rng: 60, af: 45, proc: .5, heat: 1, noise: 30 },
  { id: 'w_gate', slot: 1, kd: '霰彈槍', c: 900, salt: 1800, lv: 18, name: '潮閘槍', note: '一發水浪把眼前整群推開，也能打斷攻擊和嚎叫。只有兩發，傷害低，用來脫身而不是清場', dmg: 32, rate: .5, mag: 2, reload: 1.7, spread: .03, ads: .02, kick: .06, pel: 1, gush: 9, xh: 1, pos: [.14, -.17, -.62], aim: [0, -.130, -.34], sfx: 'gate', far: 9, rng: 9, af: 6, proc: .5, heat: .5, noise: 22 },
  { id: 'w_saw', slot: 0, kd: '穿透槍', c: 1000, salt: 2000, lv: 28, name: '鋸盤槍', note: '鋸片貫穿一整排，碰到地板會貼地滑行。打低鋸斷兩條腿，只能慢慢爬；機械被鋸到會慢 2 秒', dmg: 62, rate: .36, mag: 14, reload: 2.1, spread: .008, ads: .002, kick: .028, auto: 1, pel: 1, saw: 8, xh: 1, pos: [.14, -.17, -.62], aim: [0, -.106, -.32], sfx: 'saw', far: 34, rng: 34, af: 26, proc: .35, heat: .4, noise: 19 },
  { id: 'w_signal', slot: 1, kd: '重擊手槍', c: 900, salt: 1800, lv: 20, name: '信號左輪', note: '六發，每發都很重。打中的敵人會被標記 5 秒，這段時間全隊對牠的傷害多三成', dmg: 88, rate: .5, mag: 6, reload: 2.3, spread: .004, ads: .001, kick: .055, pel: 1, tag: 5, xh: 1, tr: [.06, [3, .75, .4]], pos: [.14, -.16, -.62], aim: [0, -.101, -.36], sfx: 'signal', far: 110, rng: 80, af: 60, proc: .5, heat: .4, noise: 24 },
  { id: 'w_anchor', slot: 2, kd: '爆破弩', c: 1100, salt: 2200, lv: 24, name: '定錨弩', note: '炸釘會釘在敵人身上，換彈或打完五根時一起炸。同一隻釘越多越痛，釘在弱點更痛，也不會炸到自己', dmg: 62, rate: .44, mag: 5, reload: 1.9, spread: .004, ads: 0, kick: .03, auto: 1, pel: 1, nail: 2.6, xh: 1, pos: [.14, -.17, -.62], aim: [0, -.104, -.32], sfx: 'anchor', far: 60, rng: 60, af: 45, proc: .6, heat: .4, noise: 16 },
];
export const SLOT = ['主武器', '副武器', '特殊武器'], BASE = ARMS.slice(0, 3), byId = id => ARMS.find(a => a.id === id);
// 存檔裡的裝備放回現在的槍位：槍換過槍位也不會放錯；同一個槍位有兩把時留前面那把
export const fit = (eq, own) => { const r = [null, null, null]; for (const id of eq || []) { const a = byId(id); if (a?.c && own.includes(id)) r[a.slot] ||= id; } return r; };
export const ITEMS = {
  med: { n: '急救包', im: 'l_med', c: 200, max: 2, key: 'KeyX', d: '回復 60 點生命，隨時可以用' },
  ar: { n: '護甲片', im: 'i_plate', c: 300, max: 50, d: '先替您擋 50 點傷害，擋完就碎。買了自動生效，每一波限買一片' },
  tur: { n: '哨戒砲塔', im: 'c_sentry', c: 500, max: 2, key: 'KeyQ', d: '放在身前，自動射擊 30 秒' } };
const LIFE = 30, SELF = 3.2, SPEED = 27, FALL = 14;

import { makeNail, stack } from './nail.js';
export function makeArms(G, api) {
  const { P, $, big, scene, cam, TOUCH } = api, SY = () => api.sys(), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, img = (n, a = '') => { const m = new Image(); m.alt = a; m.src = `ui/${n}.webp`; return m; };
  const X = { med: 0, tur: 0, open: false, list: [] }, own = new Set(), bombs = [], pool = { shell: [], net: [], moon: [] }, guns = X.list; let backTo = null, arW = -1, racks = [], tab = 0, sel = null;
  const ally = (...a) => { G.sup = 1; G.en.damage(...a); G.sup = 0; }, wave = () => G.mode === 'wave' || G.mode === 'horde';

  // ── 開局與存檔 ──
  X.save = () => ({ own: [...own], eq: api.guns.map(g => g.tmp ? backTo.id : g.id), med: X.med, tur: X.tur, ar: Math.round(P.ar || 0) });
  X.begin = s => { X.off(); own.clear(); for (const id of s?.own || []) if (byId(id)) own.add(id); const n = (v, m) => clamp(Math.round(+v) || 0, 0, m); X.med = n(s?.med, ITEMS.med.max); X.tur = n(s?.tur, ITEMS.tur.max); P.ar = n(s?.ar, 50); arW = -1; fit(s?.eq, [...own]).forEach((id, i) => api.mount(byId(id) || BASE[i])); shown(); };
  X.off = () => { for (const b of bombs) { b.o.visible = false; pool[b.k].push(b.o); } bombs.length = 0; for (const b of discs) { b.o.visible = false; spare.push(b.o); } discs.length = 0; NL.off(); X.clear(); if (X.open) X.close(true); };
  X.has = a => !a.c || own.has(a.id);

  // ── 拋射的砲彈 ──
  const shell = k => { const g = new THREE.Group(); if (k === 'net') g.add(new THREE.Mesh(gC, G.gear.mNet)); else if (k === 'moon') g.add(new THREE.Mesh(gM, mM)); else g.add(new THREE.Mesh(gA, mA), new THREE.Mesh(gB, mB)); g.visible = false; scene.add(g); return g; };
  // 月球表面：灰白底、深色月海、環形山
  const moonT = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#cfcabb'; g.fillRect(0, 0, 256, 128); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const x = r() * 256, y = 18 + r() * 92, q = 9 + r() * 20, d = g.createRadialGradient(x, y, 1, x, y, q); d.addColorStop(0, 'rgba(92,94,100,.62)'); d.addColorStop(1, 'rgba(92,94,100,0)'); g.fillStyle = d; g.fillRect(x - q, y - q, q * 2, q * 2); } for (let i = 0; i < 90; i++) { const x = r() * 256, y = 8 + r() * 112, q = 1 + r() * r() * 7; g.fillStyle = 'rgba(105,103,100,.55)'; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); g.strokeStyle = 'rgba(250,246,232,.75)'; g.lineWidth = .8 + q * .1; g.beginPath(); g.arc(x, y, q, 2.4, 5.4); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const gC = new THREE.SphereGeometry(.17, 12, 8), gM = new THREE.SphereGeometry(.27, 24, 16), mM = X.mMoon = new THREE.MeshBasicMaterial({ map: moonT, color: new THREE.Color(1.15, 1.12, 1.02) });
  const gA = new THREE.CapsuleGeometry(.075, .13, 4, 12).rotateX(Math.PI / 2), gB = new THREE.CylinderGeometry(.081, .081, .05, 14).rotateX(Math.PI / 2), mA = new THREE.MeshStandardMaterial({ color: '#c8422a', roughness: .45, metalness: .35 }), mB = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.5, .5) });
  { const b = new THREE.Mesh(gM, mM); b.scale.setScalar(.0598 / .27); b.position.set(0, .012, .285); b.userData.keep = 1; G.models.w_moon.add(b); } // 槍口那顆也換成月面
  for (let i = 0; i < 6; i++) pool.shell.push(shell('shell')); pool.net.push(shell('net')); pool.moon.push(shell('moon'));
  // o：k 種類、dm 傷害、r 半徑、s 槍位；ghost＝隊友打的，只畫不算
  X.lob = (eye, from, dir, o) => { const k = o.k || 'shell', m = pool[k].pop() || shell(k), l = t1.subVectors(from, eye).length(); if (l > .01 && Math.min(W.rayWorld(eye, t1.divideScalar(l), l + .15), 99) < l + .1) from = eye; m.visible = true; // 槍口伸進牆或地板時，改從眼睛的位置射出
    m.position.copy(from); bombs.push({ o: m, p: from.clone(), v: dir.clone().multiplyScalar(k === 'moon' ? 46 : k === 'net' ? 32 : SPEED).add(t1.set(0, k === 'moon' ? .4 : 1.6, 0)), t: 0, s: 1, ...o, k }); };
  const boom = b => {
    if (b.ghost) return; const c = b.p; if (b.k === 'net') { if (G.gear.net(c, b.r, b.dm, b.hold)) api.hit(); return; } const mo = b.k === 'moon', self = mo ? 4.5 : SELF; G.fx.boom(c, b.r, mo ? PALE : CORAL); A.play(mo ? 'bigboom' : 'boom', .8 * G.vol(c), 1.05, G.pan(c)); G.shake(.4 * G.vol(c)); G.co?.ev('f', +c.x.toFixed(1), +c.y.toFixed(1), +c.z.toFixed(1), mo ? 6 : 4); let first = null, n = 0;
    for (const e of [...G.en.list]) { const d = Math.max(0, G.en.center(e, t1).distanceTo(c) - (e.T.boss ? e.T.R : e.T.r * .5)); if (d > b.r) continue; const dm = b.dm * (1 - d / b.r * .55); n++; first ||= [{ e }, dm]; const l = Math.hypot(e.pos.x - c.x, e.pos.z - c.z) || 1; G.en.nudge(e, (e.pos.x - c.x) / l * .3, (e.pos.z - c.z) / l * .3); G.en.damage(e, dm, e.pos); }
    if (n) { api.hit(); SY().proc(b.s, ...first); } const d = t2.copy(P.pos).setY(P.pos.y + .8).distanceTo(c); if (d < self) G.hurt((mo ? 30 : 20) * (1 - d / self * .6), c, mo ? '自己的滿月砲' : '自己的深水炸彈');
  };

  // ── 炸釘 ──
  const NL = X.nails = makeNail(G, api);

  // ── 鋸片：平飛穿過整排，碰到地板改成貼地滑行，撞牆就卡住 ──
  const discs = X.discs = [], spare = [], DISC = 48, blade = () => { const g = new THREE.Group(), m = G.models.w_saw.getObjectByName('bolt').clone(true); m.position.set(0, 0, 0); m.traverse(x => { if (x.isMesh) { x.material = G.kit; x.castShadow = false; } }); m.scale.multiplyScalar(2.7); g.add(m); g.visible = false; scene.add(g); return g; }; for (let i = 0; i < 6; i++) spare.push(blade());
  X.saw = (eye, from, dir, o) => { const l = t1.subVectors(from, eye).length(); if (l > .01 && Math.min(W.rayWorld(eye, t1.divideScalar(l), l + .15), 99) < l + .1) from = eye; const m = spare.pop() || blade(); m.visible = true; m.position.copy(from); discs.push({ o: m, p: from.clone(), d: dir.clone().normalize(), L: 0, n: 0, seen: new Set(), end: 0, ...o }); };
  const jam = (b, i) => { b.end = .7; if (Math.max(Math.abs(b.p.x), Math.abs(b.p.z)) < W.HALF) { G.fx.spray(b.p, 8, 6, '#ffd08a', .04); A.play('hit1', .4 * G.vol(b.p), 1.7, G.pan(b.p)); } };
  const fly = dt => { for (let i = discs.length - 1; i >= 0; i--) { const b = discs[i]; if (b.end) { if ((b.end -= dt) <= 0) { b.o.visible = false; spare.push(b.o); discs.splice(i, 1); } continue; } b.o.children[0].rotation.y += dt * 42; let go = DISC * dt;
    while (go > .001 && !b.end) { if (b.to && b.L >= b.turn - .01) { b.d.copy(b.to); b.to = null; if (b.sk) b.d.setY(0).normalize(); } const s = Math.min(go, .8, b.to ? Math.max(.02, b.turn - b.L) : 9); go -= s; let w = b.sk ? W.rayWorld(t2.copy(b.p).setY(b.p.y + .5), b.d, s + .1, .06) : W.rayWorld(b.p, b.d, s + .06, .06); const wall = w < s, m = wall ? Math.max(0, w) : s;
      if (!b.ghost) for (let k = 0; k < 8; k++) { const h = G.en.ray(b.p, b.d, m, .2, b.seen); if (!h) break; b.seen.add(h.e); const at = t2.copy(b.p).addScaledVector(b.d, h.t).clone(); api.saw(b, h, at); b.n++; if (h.h[4] < .3 || b.n >= b.max) { b.p.copy(at); jam(b); break; } }
      if (b.end) break; b.p.addScaledVector(b.d, m); b.L += m; if (b.sk) { const g = W.ground(b.p.x, b.p.z, -8), u = b.p.y - .2 - g; if (u < .5) b.p.y = g + .2; if (R() < .5) G.fx.spray(b.p, 1, 3, '#ffb45a', .03, null, 9, .3); }
      if (wall) { if (!b.sk && b.d.y > -.8 && W.normalAt(b.p, b.d, t1).y > .7) { b.sk = 1; if (b.to) { b.d.copy(b.to); b.to = null; } b.p.y = W.ground(b.p.x, b.p.z, -8) + .2; b.d.setY(0).normalize(); A.play('hit1', .25 * G.vol(b.p), 2.1, G.pan(b.p)); } else jam(b); }
      if (b.L > b.far || b.p.y < -7) { b.end = .001; } }
    b.o.position.copy(b.p); } };

  // ── 哨戒砲塔：守燈的支援與換槍櫃買的共用；擊毀不充能 ──
  X.turret = (p, dm, ghost) => { const o = G.models.s_sentry.clone(true); o.traverse(m => { if (m.isMesh) { m.material = G.kit; m.castShadow = true; } }); o.scale.setScalar(1.15); o.position.copy(p); scene.add(o); guns.push({ o, p: p.clone().setY(p.y + 1.35), h: o.getObjectByName('head'), t: LIFE, cd: .8, yaw: 0, dm, ghost }); A.play('door', .7 * G.vol(p), 1.4); G.fx.spray(p, 14, 4, MINT, .05); };
  X.clear = () => { guns.forEach(g => scene.remove(g.o)); guns.length = 0; };
  X.place = () => {
    if (!wave() || G.state !== 'play' || P.down) return false; if (X.tur < 1) { A.play('err', .5); big('沒有砲塔', '到換槍櫃用零件買'); return true; } let q = null;
    for (const d of [2, 1.5, 1.1, .8, .5, 0]) { const x = P.pos.x - Math.sin(P.yaw) * d, z = P.pos.z - Math.cos(P.yaw) * d, y = api.footH(x, z); if (Math.abs(y - P.pos.y) < .7) { q = new V(x, y, z); break; } } if (!q) { A.play('err', .5); big('這裡放不下', '找一塊平的地面'); return true; }
    X.tur--; X.turret(q, 1 + (G.wave - 1) * .14); G.co?.ev('u', +q.x.toFixed(1), +q.y.toFixed(1), +q.z.toFixed(1)); return true;
  };

  // ── 急救包（沉港有自己的一套） ──
  X.heal = () => { if (G.state !== 'play' || P.down) return; if (X.med < 1 || P.hp >= P.max) { A.play('err', .4); if (X.med < 1) big('沒有急救包', '到換槍櫃用零件買'); return; } X.med--; P.hp = Math.min(P.max, P.hp + 60); P.hurtT = 9; A.play('pick', .7, .9); G.fx.spray(t1.copy(P.pos).setY(P.pos.y + 1), 12, 3, MINT, .05); big('急救包', `生命 +60，還有 ${X.med} 個`); };

  // ── 每格 ──
  X.update = dt => {
    fly(dt); NL.update(dt);
    for (let i = bombs.length - 1; i >= 0; i--) { const b = bombs[i], L = b.v.length() * dt; b.t += dt; t1.copy(b.v).normalize(); const h = G.en.ray(b.p, t1, L, .12), w = W.rayWorld(b.p, t1, L + .05), s = h ? h.t : w; let hit = !!h || w < L + .04; b.p.addScaledVector(t1, Math.min(L, s)); if (b.p.y < G.water) { b.p.y = G.water; hit = true; G.fx.spray(b.p, 10, 6, '#e8f4ee', .07); } if (b.t > 4) hit = true;
      if (hit) { b.o.visible = false; pool[b.k].push(b.o); bombs.splice(i, 1); boom(b); continue; } b.v.y -= (b.k === 'moon' ? 3 : FALL) * dt; b.o.position.copy(b.p); b.o.lookAt(t2.copy(b.p).add(b.v)); if (b.k === 'moon') { b.o.children[0].rotation.set(b.t * 3, b.t * 5, 0); if (R() < dt * 60) G.fx.spray(b.p, 1, .8, PALE, .07, null, 0, .5); } else if (R() < dt * 50) G.fx.puff(b.p, .1, .3, .35, '#cfd6d2', .3, 0, .2); }
    for (let i = guns.length - 1; i >= 0; i--) {
      const s = guns[i]; s.t -= dt; s.cd -= dt; if ((s.see = (s.see || 0) - dt) <= 0) { s.see = .25; s.tg = null; let bd = 26; for (const e of G.en.list) { if (e.asleep || (e.T.boss && (G.mode === 'night' ? !e.lit : e.rise < 1))) continue; const c = G.en.center(e, t1), d = c.distanceTo(s.p); if (d < bd && W.canSee(s.p, c)) { bd = d; s.tg = e; } } }
      if (s.tg?.alive) { const c = G.en.center(s.tg, new V()), y = Math.atan2(c.x - s.p.x, c.z - s.p.z); let q = y - s.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); s.yaw += clamp(q, -dt * 7, dt * 7); if (Math.abs(q) < .2 && s.cd <= 0) { s.cd = .14; const o = s.p.clone().add(t1.set(Math.sin(s.yaw) * 1.1, 0, Math.cos(s.yaw) * 1.1)); G.fx.tracer(o, c, .03, WARM); A.burst(4200, .8, .07, .16 * G.vol(s.p), 'lowpass', G.pan(s.p)); if (!s.ghost) ally(s.tg, 15 * s.dm, c); } }
      s.h.rotation.y = s.yaw; if (s.t <= 0) { G.fx.spray(s.p, 14, 5, MINT, .06); scene.remove(s.o); guns.splice(i, 1); }
    }
    for (const r of racks) r.g.visible = r.o.position.distanceTo(P.pos) < 20; if (X.open && (P.down || G.state === 'end')) X.close();
  };

  // ── 換槍櫃 ──
  X.setup = st => { const g = new THREE.Group(); racks.push({ o: st.o, g, m: ARMS.filter(a => !a.tmp).map(a => { const S = ARMS.filter(b => b.slot === a.slot && !b.tmp), i = S.indexOf(a), w = S.length > 4 ? 3 : 2, k = w > 2 ? .74 : 1.02; const c = G.models[a.id].clone(true); c.traverse(o => { if (/^hand/.test(o.name)) o.visible = false; if (o.isMesh) { o.material = G.wm; o.castShadow = false; } }); c.scale.setScalar(k); c.rotation.set(0, Math.PI / 2, 0); c.position.set((i % w - (w - 1) / 2) * (w > 2 ? .72 : 1.06) - .05 * k, 2.06 - a.slot * .62 - (i / w | 0) * .29, .06); g.add(c); return [a, c]; }) }); st.o.add(g); shown(); };
  const shown = () => racks.forEach(r => r.m.forEach(([a, c]) => { c.visible = api.guns[a.slot] !== a; })); // 拿走的那把從櫃子上消失
  const TAB = [...SLOT, '投擲物', '技能', '道具'], cost = a => a.c || 0, open = a => !a.lv || SY().open(a.lv);
  // 滿月砲：打倒母機才掉，暫時放進 3 號槍位
  X.moon = () => { const a = byId('w_moon'); if (!api.guns[2].tmp) backTo = api.guns[2]; api.mount(a, true); shown(); A.play('ok', .9, .7); A.play('tide', .5, 1.8); big('滿月砲', '30 發，打完就沒了'); };
  X.spent = () => { if (!api.guns[2].tmp) return; api.mount(backTo, api.gun() === 2); shown(); big('滿月砲打完了', `換回${backTo.name}`); };
  X.real = i => api.guns[i].tmp ? backTo : api.guns[i];
  X.shop = () => { if (G.state !== 'play' || P.down) return; X.open = true; tab = api.gun(); sel = api.guns[tab]; api.freeze(true); A.play('door', .4, 1.4); api.show('shop'); draw(); };
  X.close = quiet => { if (!X.open) return; X.open = false; api.freeze(false, quiet); };
  const magN = a => a.tmp ? a.mag : SY().mag(a.slot, a.mag), dps = a => { const s = SY(), g = a.slot, m = magN(a), q = a.burst ? (a.rate + (a.burst - 1) * .062) / a.burst : a.rate; return Math.round(a.dmg * a.pel * GM[s.gl[g]] * m / (m * q + (a.tmp ? 0 : a.reload) + (a.spin || 0)) * (a.nail ? stack(m) : 1)); }, num = v => v.toLocaleString();
  const ROW = [['每秒傷害（打一台，含換彈）', dps, 1, num], ['彈匣', magN, 1, num], ['換彈', a => a.reload, -1, v => `${v.toFixed(1)} 秒`], ['有效射程', a => a.rng, 1, v => `${v} 公尺`], ['移動速度', a => a.spd || 1, 1, v => `${v * 100}%`]];
  const buyGun = a => { const s = SY(); if (api.guns[a.slot] === a) return X.close(); if (!X.has(a)) { if (!open(a) || s.scrap < a.c) { A.play('err', .5); return; } s.scrap -= a.c; if (a.c) G.goal.broke('nobuy'); own.add(a.id); } api.mount(a, true); shown(); A.play('ok', .6, 1.2); X.close(); big(a.name, `${a.slot + 1} 號槍換好了`); };
  const has = k => k === 'ar' ? Math.ceil(P.ar || 0) : X[k], buyItem = k => { const s = SY(), i = ITEMS[k]; if (has(k) >= i.max || (k === 'ar' && arW === G.wave) || s.scrap < i.c) { A.play('err', .5); return; } s.scrap -= i.c; G.goal.broke('nobuy'); if (k === 'ar') { P.ar = 50; arW = G.wave; } else X[k]++; A.play('pick', .6, 1.1); draw(); };
  const list = () => tab < 3 ? ARMS.filter(a => a.slot === tab && !a.tmp) : tab === 3 ? Object.keys(THROW) : tab === 4 ? Object.keys(SKILL) : Object.keys(ITEMS).filter(k => k !== 'tur' || wave());
  const swap = () => { const T = tab === 3 ? THROW : SKILL, c = T[sel]; if (sel === now()) return X.close(); if (!open(c)) { A.play('err', .5); return; } if (tab === 3) G.gear.choose(sel); else { G.skill.swap(sel); } A.play('ok', .6, 1.2); draw(); }, now = () => tab === 3 ? G.gear.kind() : G.skill.id(), go = () => { if (tab < 3) buyGun(sel); else if (tab < 5) swap(); else buyItem(sel); };
  const pick = v => { sel = v; A.play('click', .35); draw(); }, setTab = i => { tab = i; pick(i < 3 ? api.guns[i] : i < 5 ? now() : list()[0]); };
  X.key = raw => { const c = G.keys.act(raw), L = list(), i = L.indexOf(sel); if (/^Digit[1-6]$/.test(raw)) setTab(+raw[5] - 1); else if (/^(KeyA|ArrowLeft)$/.test(raw)) pick(L[(i + L.length - 1) % L.length]); else if (/^(KeyD|ArrowRight)$/.test(raw)) pick(L[(i + 1) % L.length]); else if (c === 'KeyE' || raw === 'Enter' || raw === 'NumpadEnter') go(); else if (raw === 'Escape' || raw === 'Tab') X.close(); };
  const draw = () => {
    const s = SY(), L = list(), g = tab < 3, item = tab === 5, cur = g ? api.guns[tab] : item ? null : now(), of = k => g ? k : item ? ITEMS[k] : (tab === 3 ? THROW : SKILL)[k], focus = document.activeElement?.dataset?.f; $('shn').textContent = num(s.scrap);
    $('sht').replaceChildren(...TAB.map((n, i) => { const b = el('button'); b.dataset.f = 't' + i; if (!TOUCH) b.append(el('b', '', i + 1)); b.append(n); b.setAttribute('aria-pressed', i === tab); b.onclick = () => setTab(i); return b; }));
    const tag = a => { const k = of(a); return g ? a === cur ? '手上這把' : X.has(a) ? '免費換回' : !open(a) ? `等級 ${a.lv} 解鎖` : `${num(a.c)} 零件` : item ? `${num(k.c)} 零件，${a === 'ar' ? `剩 ${has(a)}` : `身上 ${X[a]}／${k.max}`}` : a === cur ? '使用中' : open(k) ? '免費更換' : `等級 ${k.lv} 解鎖`; };
    $('shc').replaceChildren(...L.map((a, i) => { const k = of(a), b = el('button', 'arm'); b.dataset.f = 'c' + i; b.append(img(g ? a.id : k.im), el('strong', '', g ? a.name : k.n), el('span', '', tag(a))); b.classList.toggle('lock', !item && !open(k) && !(g && X.has(a))); b.setAttribute('aria-pressed', a === sel); b.onclick = () => pick(a); return b; }));
    const i = of(sel), same = sel === cur, shut = !item && !same && !open(i) && !(g && X.has(sel)), tb = []; $('shh').textContent = g ? `${i.name}・${i.kd}` : i.n; const key = tab === 3 ? 'KeyG' : tab === 4 ? 'KeyZ' : i.key; $('shd').textContent = g ? i.note : i.d + (TOUCH || !key ? '' : `。按 ${G.kt(key)} 使用`);
    if (g) for (const [n, f, w, fmt] of ROW) { const a = f(cur), b = f(sel), r = el('div'); r.append(el('span', '', n), el('b', '', fmt(a))); if (!same) r.append(el('b', b === a ? '' : (b - a) * w > 0 ? 'up' : 'dn', fmt(b))); tb.push(r); } $('shr').replaceChildren(...tb);
    const c = g ? same || X.has(sel) ? 0 : i.c : item ? i.c : 0, used = item && sel === 'ar' && arW === G.wave && has(sel) < i.max, full = used || (item && has(sel) >= i.max), poor = c > s.scrap, B = $('shb'); B.disabled = full || poor || shut; B.replaceChildren(...(TOUCH ? [] : [el('b', '', G.kt('KeyE'))]), el('span', '', shut ? `等級 ${i.lv} 解鎖` : used ? '這一波買過了' : full ? '帶滿了' : poor ? '零件不夠' : g ? same ? '繼續用這把' : '換上' : item ? sel === 'ar' ? '裝上' : '買一個' : same ? '繼續用這個' : '換上'), el('em', '', c && !full && !shut ? `${num(c)} 零件` : ''));
    $('shp').textContent = g ? cur.tmp ? '現在換槍的話，滿月砲就沒了。' : '鍛造等級和彈藥模組跟著槍位，換槍不會不見。買過的槍，這一場隨時免費換回來。' : tab === 3 ? '投擲物共用數量，用掉後會慢慢補回來。' : tab === 4 ? '換技能後要從頭充能。' : '沒用完的道具會留到下一波。'; if (focus) document.querySelector(`#shop [data-f="${focus}"]`)?.focus();
  };
  $('shb').addEventListener('click', go); $('shx').addEventListener('click', () => X.close());

  // ── 介面：身上的道具 ──
  let hk = ''; X.hud = () => { const w = wave(), on = G.mode !== 'raid', k = [on, w, X.med, X.tur, G.kt('KeyX'), G.kt('KeyQ')].join(); if (k === hk) return; hk = k; const L = on ? ['med', 'tur'].filter(k => X[k] > 0 && (k === 'med' || w)) : []; $('itm').replaceChildren(...L.map(k => { const s = el('span'); s.append(img(ITEMS[k].im, ITEMS[k].n), el('em', '', '×' + X[k])); if (!TOUCH) s.append(el('b', '', G.kt(ITEMS[k].key))); return s; })); $('tmd').hidden = !L.includes('med'); $('ttu').hidden = !L.includes('tur'); };
  return X;
}
