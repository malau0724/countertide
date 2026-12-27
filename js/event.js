// 每張地圖一個專屬事件：走到黃色配電箱拉下紅色拉桿。用過要等一段時間，連線時全隊共用
// 傷害、癱瘓由拉的人算（隊友那邊的怪會自動送過去）；畫面、水位、鐘聲、防火門每台電腦各自做
import * as THREE from 'three';
import * as W from './world.js';
import * as A from './audio.js';
import { CORAL, MINT } from './enemies.js';
const V = THREE.Vector3, R = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), t1 = new V(), t2 = new V(), WAIT = 80;
// n 名稱、d 機台前的說明、tip 第一次的無線電、go 拉下去的字幕
export const EV = {
  deck: { n: '渦輪放電', d: '電擊渦輪周圍 15 公尺與水裡的敵人', tip: '渦輪旁邊有個黃色配電箱。被圍住時拉下去，周圍的機械會被電麻。', go: ['渦輪放電', '周圍的敵人麻痺 3 秒'] },
  port: { n: '吊車砸貨櫃', d: '把貨櫃砸在敵人最密集的地方', tip: '岸邊的配電箱接著吊車。敵人擠成一團時拉下去，記得離紅圈遠一點。', go: ['吊車放貨', '離紅圈遠一點'] },
  vill: { n: '敲廟鐘', d: '把敵人引到廟前，持續 10 秒', tip: '主屋裡的配電箱連著廟鐘。鐘一響，牠們會往廟口跑。', go: ['廟鐘響了', '敵人往廟前廣場跑'] },
  ferry: { n: '抽水機', d: '把船裡的水抽掉，持續 25 秒', tip: '餐廳的配電箱可以開抽水機，水會退 25 秒，趁機下去撿東西。', go: ['抽水機啟動', '水會退 25 秒'] },
  wind: { n: '強風', d: '把會飛的敵人捲下來，地上的變慢 5 秒', tip: '變電平台的配電箱可以讓風機全速轉，天上的東西會被捲下來。', go: ['風機全速', '飛的會掉下來，地上的變慢'] },
  tunnel: { n: '防火門', d: '關上敵人比較多的那一側，持續 20 秒', tip: '廊道裡的配電箱可以放下防火門，先擋住一邊再打另一邊。', go: ['防火門放下', '擋住 20 秒'] },
};
const BELL = new V(-24.7, 0, 6.5);
export function makeEvent(G, api) {
  const { P, big, scene, cam } = api, E = { cd: 0, bell: 0, pump: 0, gust: 0, shut: 0, side: 0, bellAt: BELL }; let told = 0, box = null, doors = null, dk = 0, wait = 0;
  const scale = () => (1 + (G.wave - 1) * .14), id = () => G.mp.id, me = () => EV[id()];
  E.reset = () => { E.cd = 0; told = 0; stop(); };
  const stop = () => { E.bell = E.pump = E.gust = 0; if (E.shut > 0) lift(); E.shut = 0; if (box) box.visible = false; if (doors) doors.forEach(d => { d.visible = false; }); dk = 0; }; E.stop = stop;
  E.info = () => { const m = me(); return { t: m.n, d: E.cd > 0 ? `充電中，再 ${Math.ceil(E.cd)} 秒` : m.d, c: E.cd > 0 ? undefined : 0 }; };
  // 拉下去：回傳 false 代表現在不能用
  E.use = () => {
    if (E.cd > 0) return false; let a = 0, b = 0;
    if (id() === 'port') { const t = aim(); if (!t) { big('沒有目標', '附近的空地上沒有敵人'); return false; } [a, b] = t; }
    if (id() === 'tunnel') { let n = 0; for (const e of G.en.list) n += Math.sign(e.pos.x) * (Math.abs(e.pos.x) > 20 ? 2 : 1); a = n > 0 ? 1 : n < 0 ? -1 : R() < .5 ? 1 : -1; }
    G.co?.ev('n', a, b); run(a, b, false); return true;
  };
  E.remote = (a, b) => { if (me() && E.cd <= 0) run(a, b, true); };
  const aim = () => { let best = null, bn = 0; for (const e of G.en.list) { if (e.asleep || W.ceil(e.pos.x, e.pos.z) < 90 || Math.abs(e.pos.x) > W.HALF - 2 || Math.abs(e.pos.z) > W.HALF - 2 || (e.T.boss && e.rise < 1)) continue; let n = e.T.boss ? 6 : e.T.hp > 200 ? 2 : 1; for (const x of G.en.list) if (x !== e && x.pos.distanceTo(e.pos) < 6) n++; if (e.pos.distanceTo(P.pos) < 6) n *= .4; if (n > bn) { bn = n; best = e; } } return best && [Math.round(best.pos.x * 10) / 10, Math.round(best.pos.z * 10) / 10]; };
  const each = f => { for (const e of [...G.en.list]) if (!e.asleep && !(e.T.boss && e.rise < 1)) f(e, G.en.center(e, new V())); };
  const zap = (e, s, dm, slow) => { if (!e.T.boss) { if (s) { e.stun = Math.max(e.stun || 0, e.type === 'giant' ? s * .4 : s); e.wind = 0; e.grab = 0; } if (slow) e.slow = Math.max(e.slow || 0, slow); } if (dm) G.en.damage(e, dm, e.pos.clone()); };
  function run(a, b, far) {
    const m = me(), k = id(); E.cd = WAIT; big(...m.go); A.play('door', .8, .7); const mine = !far;
    if (k === 'deck') { A.play('zap', .9, .5); G.later(.7, () => { const c = new V(0, 8, 0); A.play('bigboom', .8, 1.5); G.shake(.5); G.fx.boom(c, 4, MINT); let n = 0; each((e, q) => { const wet = G.water > e.pos.y + .3; if (!wet && Math.hypot(e.pos.x, e.pos.z) > 15) return; if (n++ < 14) G.fx.arc(c, q, .3); if (mine) zap(e, 3, 90 * scale()); }); }); }
    if (k === 'port') { const x = a, z = b, y = W.ground(x, z, 0), T = 1.5; G.fx.ring(x, z, 5.5, T); A.play('door', .8, .7); const o = box ||= make('s_cbox'); o.visible = true; o.rotation.y = R() * 3; o.position.set(x, y + 30, z); wait = 3.6; E.box = { y, v: 0, t: T };
      G.later(T, () => { const c = new V(x, y + .8, z); G.fx.boom(c, 5, CORAL); G.fx.puff(c, 2, 5, 1.3, '#b9b3a4', .6, 0, .8, 3); A.play('bigboom', 1, .8); G.shake(1); const d = Math.hypot(P.pos.x - x, P.pos.z - z); if (d < 5 && Math.abs(P.pos.y - y) < 2.5) G.hurt(40 * (1 - d / 5 * .6), c, '吊車的貨櫃'); if (mine) each(e => { const d = Math.max(0, Math.hypot(e.pos.x - x, e.pos.z - z) - (e.T.boss ? 3 : 0)); if (d < 5.5 && e.pos.y < y + 9) zap(e, .8, Math.min(e.T.boss ? e.max * .14 : 1e9, 620 * scale() * (1 - d / 5.5 * .6))); }); }); }
    if (k === 'vill') { E.bell = 10; for (let i = 0; i < 5; i++) G.later(i * 1.9, () => { if (E.bell > 0) { A.bell(1); G.fx.ring(BELL.x, BELL.z, 6, 1.6); } }); }
    if (k === 'ferry') { E.pump = 25; A.play('tide', .9, 1.4); }
    if (k === 'wind') { E.gust = 7; A.play('tide', .8, 1.8); G.shake(.4); each(e => { if (e.type === 'b_ray' && !e.net) e.down = 5; if (mine) { const fly = e.type === 'lantern' || e.type === 'spotter'; zap(e, fly ? 4 : 0, fly || e.type === 'b_ray' ? 70 * scale() : 0, fly ? 0 : 5); } }); }
    if (k === 'tunnel') { E.side = a > 0 ? 1 : -1; E.shut = 20; dk = 0; A.play('door', .8, .8); hang(); big(m.go[0], `${E.side > 0 ? '東' : '西'}口擋住 20 秒`); G.later(.75, () => { if (!(E.shut > 0)) return; W.setFire(rects(), true); refresh(); A.play('bigboom', .7, 1.2); G.shake(.5); for (const r of rects()) { const x = (r[0] + r[2]) / 2; if (Math.abs(P.pos.x - x) < .75 && P.pos.z > r[1] && P.pos.z < r[3]) P.pos.x = x - E.side * .9; if (mine) each(e => { if (!e.T.boss && Math.abs(e.pos.x - x) < .9 && e.pos.z > r[1] && e.pos.z < r[3]) { e.pos.x = x + E.side * 1.1; zap(e, 1.5, 260 * scale()); } }); } }); }
  }
  const rects = () => G.mp.L.fire.filter(r => Math.sign(r[0]) === E.side), refresh = () => { G.flowC.update(P.pos.x, P.pos.z); G.flowG.update(P.pos.x, P.pos.z); };
  const lift = () => { W.setFire(rects(), false); refresh(); A.play('door', .6, 1); };
  const make = n => { const o = G.models[n].clone(true); o.traverse(x => { if (x.isMesh) { x.material = G.MW?.[G.MAPS.indexOf(G.mp)]?.kit || G.kit; x.castShadow = x.receiveShadow = true; } }); o.visible = false; scene.add(o); return o; };
  const hang = () => { doors ||= [make('s_fdoor'), make('s_fdoor')]; rects().forEach((r, i) => { const d = doors[i]; d.position.set((r[0] + r[2]) / 2, r[4] + 6, (r[1] + r[3]) / 2); d.rotation.y = Math.PI / 2; d.visible = true; }); };
  E.warm = () => ['s_cbox', 's_fdoor'].filter(n => G.models[n]).map(n => { const o = make(n); scene.remove(o); o.visible = true; return o; });
  // 要去的地方：廟鐘響的時候，被騙得到的敵人都往廟前跑
  E.lure = () => E.bell > 0 ? BELL : null;
  E.level = w => E.pump > 0 ? Math.min(w, G.mp.low0 ?? -.7) : w;
  E.update = dt => {
    if (!me()) return; E.cd = Math.max(0, E.cd - dt); if (E.bell > 0) E.bell -= dt; if (E.pump > 0) { E.pump -= dt; if (R() < dt * 6) G.fx.puff(t1.set(P.pos.x + (R() - .5) * 14, G.water + .1, P.pos.z + (R() - .5) * 14), .3, 1, .6, '#d9fff0', .25); }
    if (E.gust > 0) { E.gust -= dt; for (let i = 0; i < 2; i++) { t1.set(P.pos.x + (R() - .5) * 26, P.pos.y + R() * 7, P.pos.z + (R() - .5) * 26); G.fx.part(t1, t2.set(16, (R() - .5) * 2, 5), .6, .035, '#e9f3f0', 0); } }
    if (E.box) { E.box.t -= dt; const q = clamp(1 - E.box.t / 1.5, 0, 1); box.position.y = E.box.y + 30 * (1 - q * q * q); if (E.box.t <= -3) { box.position.y = E.box.y + (-E.box.t - 3) * 14; if (E.box.t < -5) { box.visible = false; E.box = null; } } }
    if (E.shut > 0) { dk = Math.min(1, dk + dt / .75); if ((E.shut -= dt) <= 0) lift(); } else if (dk > 0) { dk = Math.max(0, dk - dt / 1.2); if (!dk) doors.forEach(d => { d.visible = false; }); } if (dk > 0) doors.forEach(d => { d.position.y = 6 * (1 - dk); });
    if (!told && G.wave >= 1 && G.state === 'play' && (G.mode === 'wave' || G.mode === 'horde') && G.en.list.length > 2) { told = 1; G.later(9, () => { if (G.state === 'play' && E.cd <= 0) G.say('小滿', me().tip, 7); }); }
  };
  return E;
}
