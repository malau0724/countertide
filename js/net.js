// 連線合作：十次浪潮、屍潮、朔夜，2～4 人
// 每台機械由「牠正在追的那位玩家」的電腦計算，所以打您的怪永遠沒有延遲；別人的怪只收位置來畫，打中就送傷害過去。
// 房主只管波次、出怪與結算；房主離開時由下一位接手。全部狀態都放在 presence（整包覆蓋），事件用序號＋確認，漏掉的包不影響結果。
import * as THREE from 'three';
import * as W from './world.js';
import { MAPS, mapId } from './maps.js';
import * as A from './audio.js';
import { CORAL, MINT, TYPE } from './enemies.js';
import './boss.js';
import { ruleNo, rule } from './weekly.js';
import { enc, dec } from './codec.js';
export { enc, dec };
const MODE = { wave: '十次浪潮', horde: '屍潮', tale: '朔夜' }, mdOf = m => MODE[m] ? m : 'wave', BACK = 15; // BACK：朔夜沒有下一波，倒下太久的人幾秒後回到起點
const V = THREE.Vector3, R = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), t1 = new V(), t2 = new V();
const TN = Object.keys(TYPE), HUES = ['#7dffd6', '#ffc95c', '#c7a2ff', '#ff9ad5'], MAXP = 4, GLIDE = 380, SEND = .08, KEEP = 6, BLEED = 35, LIFT = 3, REACH = 2.5;
export const COUNT = [1, 1.8, 2.5, 3.1], HPX = [1, 1.15, 1.3, 1.45], BOSS = [1, 1.9, 2.7, 3.5], BOSST = [1, 1.45, 1.9, 2.3], CAPX = [1, 1.65, 2.2, 2.6], ZHP = [1, 1.2, 1.4, 1.55], ASSIST = .15;

const TAU = Math.PI * 2, ang = a => ((a % TAU) + TAU) % TAU, EL = 22, ACT = ['', 'dash', 'scream', 'roar', 'crouch', 'swell', 'leap', 'spit'], num = (v, d = 0) => Number.isFinite(v) && Math.abs(v) < 1e13 ? v : d, int = (v, d, a, b) => clamp(Math.round(num(v, d)), a, b), r1 = v => Math.round(v * 10) / 10;
const packE = e => enc(e.id, 3) + enc(TN.indexOf(e.type), 1) + enc((e.pos.x + 70) * 50, 2) + enc((e.pos.y + 20) * 60, 2) + enc((e.pos.z + 70) * 50, 2) + enc(ang(e.yaw) / TAU * 89, 1) + enc(Math.max(1, e.hp), 3) + enc(e.max, 3) + enc(Math.max(0, e.wind) * 30, 1) + enc((e.grab > 0 ? 1 : 0) | (e.noSh ? 2 : 0) | (e.stun > 0 ? 4 : 0) | (e.slow > 0 ? 8 : 0) | (e.burn > 0 ? 16 : 0) | (e.ice > 0 ? 32 : 0), 1) + enc(e.ep, 1) + enc(e.T.inst ? Math.max(0, ACT.indexOf(e.leap > 0 ? 'leap' : e.act)) + (e.crawl ? 8 : 0) + (e.stag > 0 ? 16 : 0) : e.T.boss ? e.act || 0 : 0, 1) + enc((e.v0 || 0) * 10, 1);
const openE = (s, i) => ({ id: dec(s, i, 3), type: TN[dec(s, i + 3, 1)], x: dec(s, i + 4, 2) / 50 - 70, y: dec(s, i + 6, 2) / 60 - 20, z: dec(s, i + 8, 2) / 50 - 70, yaw: dec(s, i + 10, 1) / 89 * TAU, hp: dec(s, i + 11, 3), max: Math.max(1, dec(s, i + 14, 3)), wind: dec(s, i + 17, 1) / 30, f: dec(s, i + 18, 1), ep: dec(s, i + 19, 1), a: dec(s, i + 20, 1), v0: dec(s, i + 21, 1) / 10 });

// ── 連線：claude.use('room')，拿不到就回 null ──
const wrap = r => ({ set: p => { try { r.presence(p)?.catch?.(() => { }); } catch { } }, peers: () => { try { return r.peers().map(p => ({ me: p.sameTab, d: p.presence || {} })); } catch { return []; } }, ok: () => { try { return r.connected(); } catch { return false; } }, leave: () => { try { r.leave?.()?.catch?.(() => { }); } catch { } } });
async function openRoom() { const c = window.claude; if (!c?.use) return null; const room = await Promise.race([c.use('room').catch(() => null), new Promise(r => setTimeout(r, 70000, null))]); return room ? { lobby: wrap(room), join: async code => wrap(await room.join('cu-' + code)) } : null; }

export function makeNet(G, api) {
  const { P, $, store, big, scene, cam, TOUCH, show, lock, unlock } = api, el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const N = { on: false, host: false, open: openRoom, now: () => performance.now(), uid: Math.random().toString(36).slice(2, 6).padEnd(4, 'x'), peers: new Map(), near: null, ovl: false, gp: { n: 0, t: 0, max: 0 }, st: { tx: 0, max: 0, n: 0, late: 0 } };
  let link = null, room = null, code = '', opening = null, j = 0, h = 0, base = 0, nid = 0, match = 0, q = [], qs = 1, sendT = 0, dead = new Map(), g = null, pk = 0, keep = null, bleed = 0, lift = 0, liftAt = null, lifted = 0, giveT = 0, pickAt = 0, hostGone = 0, fireN = 0, stat = [0, 0], myDiff = null, spec = 0, healT = 0, seen3 = false, lastG = null, mode = mdOf(store.get('comode', 'wave')), gmode = 'wave', gmap = 'deck', bossT = 0, win = 0, offT = 0, vis = [], backT = 0;
  // 進行中每兩秒記一次進度；頁面關掉、當掉或斷線後，十分鐘內可以從選單回到同一場
  let back_ = null, old = '', bkT = 0, offAt = 0, tryAt = 0, lastTk = 0; const goneU = new Set(), OLD = 600000;
  N.last = () => { const r = store.get('corun', null); return r && Date.now() - r.at < OLD && /^[A-Z0-9]{4}$/.test(r.c || '') ? r : null; }; const forget = () => store.set('corun', null);
  const note = now => { if (now - bkT < 2000 || !['play', 'clear', 'pick'].includes(G.state)) return; bkT = now; store.set('corun', { c: code, m: match, u: me, at: Date.now(), stat: [...stat], md: gmode, run: { ...api.snap(), ...(gmode === 'tale' ? { w: api.tale().w } : {}) } }); }; const mapNow = () => mode === 'tale' ? 'vill' : api.map(), wkNow = () => mode !== 'tale' && api.cfg.wk ? ruleNo() : 0;
  const me = N.uid; N.name = () => (store.get('name', '') || '守站員').slice(0, 8);
  const live = p => p.fresh && p.m === match && match > 0, mates = () => [...N.peers.values()].filter(live), up_ = p => live(p) && p.s === 0, isUp = () => !P.down;
  N.count = () => 1 + mates().length; N.code = () => code; N.mates = mates; N.g = () => g;
  const ev = (...a) => { if (N.on) { q.push([N.now(), a]); if (q.length > 60) { q.shift(); qs++; } } }; N.ev = ev;

  // ── 傳送 ──
  function send() {
    const now = N.now(); while (q.length) { const s = qs; if (now - q[0][0] > KEEP * 1000 || (now - q[0][0] > 60 && [...N.peers.values()].every(p => !p.fresh || (p.ack || 0) >= s))) { q.shift(); qs++; } else break; }
    const d = { u: me, ou: old || null, nm: N.name(), j, h, m: match, t: Math.round(now), a: Object.fromEntries([...N.peers.values()].map(p => [p.u, p.got])), qs, q: q.map(x => x[1]) };
    if (N.on) {
      flush(); d.qs = qs; d.q = q.map(x => x[1]); const st = P.down ? (P.dead ? 2 : 1) : 0;
      d.p = enc((P.pos.x + 70) * 50, 2) + enc((P.pos.y + 20) * 60, 2) + enc((P.pos.z + 70) * 50, 2) + enc(ang(P.yaw) / TAU * 8000, 2) + enc((P.pitch + 2) * 1000, 2) + enc(api.gun(), 1) + enc(fireN % 8100, 2) + enc(st, 1) + enc(P.hp, 2) + enc(P.max, 2) + enc(bleed, 1) + enc((P.slide > 0 ? 1 : 0) | (api.ads() > .5 ? 2 : 0), 1);
      d.e = G.en.list.filter(e => !e.net && e.alive && Number.isInteger(e.id)).map(packE).join(''); d.v = liftAt || null; d.pk = pk; d.sc = [G.score, ...stat]; d.g = N.host ? hostState() : null;
    } else d.g = N.host ? { s: 0, wk: wkNow(), df: api.cfg.diff, md: mode, mp: ix(mapNow()) } : null;
    // 上限 4 KiB：太大就先不送最舊的特效事件
    let s = JSON.stringify(d); if (s.length > 3900) { d.q = d.q.slice(0, 40).map(x => 'of'.includes(x[0]) ? 0 : x); /* 留空位，序號才不會錯開 */ s = JSON.stringify(d); } N.st.tx += s.length; N.st.n++; N.st.max = Math.max(N.st.max, s.length); room.set(d);
  }
  const SC = { play: 1, clear: 2, pick: 2, end: 3 };
  const hostState = () => ({ wk: N.wk || 0, mp: ix(gmap), bd: G.place ? G.board.str() : 0, s: SC[G.state] || 1, md: gmode, w: G.wave, df: api.cfg.diff, pr: r1(G.sys.prep), wt: r1(api.waveT()), q: api.queue(), to: gmode === 'horde' ? G.horde.total : G.total, ev: G.sys.evac ? [r1(G.sys.evac.t), r1(G.sys.evac.hold)] : 0, xv: N.evw ? 1 : 0, rt: N.retry ? 1 : 0, wn: win, ...(gmode === 'tale' ? { tl: api.tale().pack() } : {}) });

  // ── 接收 ──
  function recv() {
    const now = N.now(), seen = new Set();
    for (const { me: self, d } of room.peers()) { if (self || typeof d.u !== 'string' || d.u.length !== 4 || d.u === me || d.u === old || goneU.has(d.u) || !(d.j > 0)) continue; if (typeof d.ou === 'string' && d.ou.length === 4 && !goneU.has(d.ou) && d.ou !== me) { const o = N.peers.get(d.ou); if (!o || now - o.at > 800) { goneU.add(d.ou); if (o) { drop(o); N.peers.delete(d.ou); } if (N.on && num(d.m) !== match) big(`${String(d.nm || '隊友').slice(0, 8)}回來了`, '正在接回這一場'); } } seen.add(d.u); let p = N.peers.get(d.u); if (!p) { if (N.peers.size > 7) continue; p = { u: d.u, at: now, t: -1, got: -1, off: 1e12, late: [], buf: [], s: 0, pos: new V(0, -50, 0), yaw: 0, pitch: 0, gun: 0, fn: -1, hp: 100, max: 100, bleed: 0, sc: [0, 0, 0], vel: new V(), claims: 0 }; N.peers.set(d.u, p); } if (d.t !== p.t) try { take(p, d, now); } catch (e) { N.err = e; } }
    for (const p of N.peers.values()) { p.fresh = seen.has(p.u) && now - p.at < 3000; if (!seen.has(p.u) && now - p.at > 1500) { drop(p); N.peers.delete(p.u); if (p.m === match && match) { big(`${p.nm}離開了`, ''); A.play('err', .3); } } }
  }
  function take(p, d, now) {
    if (d.t < p.t && p.t - d.t < 5000) return; const pt = p.t, gap = pt < 0 ? 0 : Math.min(3000, now - p.at); p.t = num(d.t); p.at = now; p.nm = String(d.nm || '').replace(/\s+/g, ' ').slice(0, 8) || '隊友'; p.j = int(d.j, 99, 1, 999); p.h = int(d.h, 0, 0, 9999); p.ack = num(d.a?.[me], 0); p.pk = int(d.pk, 0, 0, 9999); p.v = typeof d.v === 'string' ? d.v : null; p.g = d.g && typeof d.g === 'object' && !Array.isArray(d.g) ? { ...d.g, s: int(d.g.s, 0, 0, 3), wk: int(d.g.wk, 0, 0, 5), w: int(d.g.w, 1, 1, 999), df: int(d.g.df, 1, 0, 2), md: mdOf(d.g.md), tl: d.g.tl && typeof d.g.tl === 'object' ? { ...d.g.tl, w: int(d.g.tl.w, 1, 1, 4) } : null, mp: int(d.g.mp, 0, 0, MAPS.length - 1), bd: typeof d.g.bd === 'string' ? d.g.bd.slice(0, 40) : '', q: Array.isArray(d.g.q) ? d.g.q.slice(0, 12).map(v => int(v, 0, 0, 900)) : [] } : null; const om = p.m; p.m = int(d.m, 0, 0, 1e9);
    // 時間對齊：最快到的包當基準，其餘算晚到多少，用來決定畫面延遲
    const o = now - p.t; p.off = Math.min(p.off + .4, o); if (pt >= 0) p.late.push(Math.min(2000, now - p.off - pt)); if (p.late.length > 60) p.late.shift(); if (N.on && p.m === match && !document.hidden) { N.gp.n++; N.gp.t += gap; N.gp.max = Math.max(N.gp.max, gap); }
    // 新包到的那一刻，手上最新的位置已經多舊；延後這麼久，畫面才不會走完了還沒收到下一個位置
    const L = [...p.late].sort((a, b) => a - b), want = clamp((L[L.length * .93 | 0] || 180) + 20, 110, 550); p.lag = p.lag ? p.lag + clamp(want - p.lag, -8, 30) : want;
    if (Array.isArray(d.sc)) p.sc = d.sc.slice(0, 3).map(x => int(x, 0, 0, 1e9));
    if (typeof d.p === 'string' && d.p.length >= 20) { const s = d.p, i = { t: p.t, x: dec(s, 0, 2) / 50 - 70, y: dec(s, 2, 2) / 60 - 20, z: dec(s, 4, 2) / 50 - 70, yaw: dec(s, 6, 2) / 8000 * TAU }; if (p.m !== om) p.buf = []; p.buf.push(i); if (p.buf.length > 18) p.buf.shift(); p.raw = i; p.pitch = dec(s, 8, 2) / 1000 - 2; p.gun = Math.min(api.guns.length - 1, dec(s, 10, 1)); const f = dec(s, 11, 2); p.shots = p.fn < 0 ? 0 : Math.min(8, (p.shots || 0) + Math.min(6, (f - p.fn + 8100) % 8100)); p.fn = f; const ps = p.s; p.s = Math.min(2, dec(s, 13, 1)); if (p.s === 1 && ps === 0 && p.m === match) { big(`${p.nm}倒下了`, '靠近後按住使用鍵把人扶起來'); A.play('err', .6); } p.hp = dec(s, 14, 2); p.max = Math.max(1, dec(s, 16, 2)); p.bleed = dec(s, 18, 1); p.f = dec(s, 19, 1); }
    // 事件：依序號補做，做過的不重複
    const first = int(d.qs, 1, 1, 1e9), Q = Array.isArray(d.q) ? d.q.slice(0, 80) : [], last = first + Q.length - 1; if (p.got < 0) p.got = last; else for (let s = Math.max(first, p.got + 1); s <= last; s++) { p.got = s; const x = Q[s - first]; if (N.on && p.m === match && Array.isArray(x)) event(p, x); }
    if (N.on && p.m === match && typeof d.e === 'string') snap(p, d.e, now);
  }
  const byId = id => G.en.list.find(e => e.id === id);
  // 斷線時兩邊都接管過同一隻，版本又一樣：房主優先，都不是房主就看代號，每台電腦算出來都相同
  const first = (a, b) => { const h = N.host ? me : N.hostP?.u; return a === h || (b !== h && a < b); };
  function spawn(o, own) { if (!TYPE[o.type] || !Number.isInteger(o.id) || G.en.list.length > 80 || (!!TYPE[o.type].inst) !== (gmode === 'horde')) return null; o.x = clamp(num(o.x), -70, 70); o.z = clamp(num(o.z), -70, 70); o.y = clamp(num(o.y), -20, 60); o.max = clamp(num(o.max, 50), 1, 5e5); o.hp = clamp(num(o.hp, 50), 1, o.max); const e = G.en.spawn(o.type, o.x, o.z, o.y); e.id = o.id; e.hp = o.hp; e.max = o.max; e.ep = o.ep || 0; e.yaw = o.yaw || 0; e.net = own === me ? null : own; e.buf = []; e.seen = N.now(); if (e.T.inst) { G.horde.skin(e); if (o.v0 > 0) e.v0 = o.v0; if (o.a) G.horde.net(e, o.a, ACT); G.horde.arrive(e.type); } return e; }
  function snap(p, s, now) {
    const here = new Set(); for (let i = 0; i + EL <= s.length; i += EL) {
      const o = openE(s, i); here.add(o.id); const dt = dead.get(o.id); if (dt) { if (now - dt > 1500) { dead.set(o.id, now); ev('k', o.id, 0); } continue; }
      let e = byId(o.id); if (!e) e = spawn(o, p.u); if (!e) continue; if (e.net !== p.u) { if (o.ep > e.ep || (o.ep === e.ep && first(p.u, e.net ?? me))) { e.net = p.u; e.buf = []; } else continue; }
      e.ep = o.ep; e.seen = now; e.max = o.max; e.buf.push({ t: p.t, x: o.x, y: o.y, z: o.z, yaw: o.yaw }); if (e.buf.length > 18) e.buf.shift(); e.claims = (e.claims || []).filter(c => c[0] > p.ack); e.hp = Math.max(1, o.hp - (e.owe || 0) - e.claims.reduce((a, c) => a + c[1], 0)); e.wind = o.wind; e.pg = o.f & 1; if (o.f & 2 && !e.noSh) { e.noSh = true; if (e.parts.shield) e.parts.shield.visible = false; } e.vs = o.f & 4 ? .2 : 0; e.vf = o.f; if (e.T.inst) { e.ice = o.f & 32 ? .3 : 0; if (o.v0 > 0) e.v0 = o.v0; G.horde.net(e, o.a, ACT); } else if (e.T.boss) e.act = o.a;
    }
    for (const e of [...G.en.list]) if (e.net === p.u && !here.has(e.id) && now - e.seen > 2500) { if (N.host) claimE(e); else G.en.remove(e); }
  }
  const claimE = e => { e.ep = Math.min(89, e.ep + 1); wake(e); ev('g', e.id, me, packE(e)); };
  const wake = e => { e.net = null; e.fk = null; e.gt = N.now(); e.v.set(0, 0, 0); e.wind = 0; e.grab = 0; e.pg = 0; e.cd = Math.max(.5, R() * 1.2); e.vy = 0; e.owe = 0; e.claims = []; e.buf = []; e.stun = e.slow = 0; e.push = null; if (e.T.inst) { e.act = ''; e.leap = e.stag = e.ice = e.vs = e.vf = 0; } if (e.T.boss) G.en.bossWake(e); if (e.type === 'spotter') { e.a = Math.atan2(e.pos.z, e.pos.x); e.aim = null; } };
  const drop = p => { if (N.host || !mates().length) for (const e of G.en.list) if (e.net === p.u) claimE(e); if (p.av) { scene.remove(p.av.o); p.av = null; } p.tag?.remove(); };

  function event(p, x) {
    const [k, a, b, c] = x, V3 = i => new V(clamp(num(x[i]), -90, 90), clamp(num(x[i + 1]), -90, 90), clamp(num(x[i + 2]), -90, 90));
    if (k === 's') { const e = byId(a) || (dead.has(a) ? null : spawn({ id: a, type: TN[b], x: num(c), y: num(x[4]), z: num(x[5]), hp: num(x[7], 50), max: num(x[7], 50), v0: num(x[8]) / 10 }, x[6])); if (e && e.type === 'sluice') G.fx.ring(e.pos.x, e.pos.z, 2.2, 1.5); if (e?.T.boss) { big(...e.T.call); A.play('tide', .8, .7); } }
    else if (k === 'g') { if (typeof c !== 'string' || dead.has(a)) return; const o = openE(c, 0); let e = byId(a) || spawn(o, b); if (!e || o.ep < e.ep || (o.ep === e.ep && !e.net)) return; const had = e.net === null; e.ep = o.ep; e.seen = N.now(); if (b === me) { if (!had) { const f = o.f; e.pos.set(o.x, o.y, o.z); wake(e); e.hp = o.hp; if (f & 2) e.noSh = true; } } else { e.net = b; e.buf = [{ t: 0, x: o.x, y: o.y, z: o.z, yaw: o.yaw, h: 1 }]; } }
    else if (k === 'k') { const e = byId(a); if (!dead.has(a)) dead.set(a, N.now()); if (!e) return; if (x[3] === me) { e.alive = false; G.en.gone(e); G.onKill(e, false); return; } if (b === 3) e.cut = true; e.kc = b === 1; G.en.gone(e); e.cut = false; if (b !== 2) assist(e, p); }
    else if (k === 'd') { const e = byId(a); if (!e || e.net || !e.alive) return; e.hp -= Math.max(0, num(b)); G.en.flash_(e); if (e.T.inst) G.horde.hitNet(e, Math.max(0, num(b)), Math.max(0, num(c))); if (e.hp <= 0) { e.bz = 1; dead.set(e.id, N.now()); ev('k', e.id, 0, p.u); G.en.gone(e); assist(e, p); } }
    else if (k === 'x') { const e = byId(a); if (!e || e.net) return; const [, , st, sl, bu, bd, px, pz, nx, nz, bl, ic] = x.map(v => num(v)); if (ic > 0) e.ice = Math.min(5, ic); if (bl > 0) { e.blind = Math.min(6, bl); e.wind = 0; } if (st) { e.stun = Math.max(e.stun || 0, Math.min(5, st)); e.wind = 0; e.grab = 0; } if (sl) e.slow = Math.min(5, sl); if (bu) { e.burn = Math.min(6, bu); e.bd = clamp(bd, 0, 500); } if (px || pz) e.push = { x: clamp(px, -25, 25), z: clamp(pz, -25, 25), t: .42 }; if (nx || nz) G.en.nudge(e, clamp(nx, -2, 2), clamp(nz, -2, 2)); }
    else if (k === 'b') { const e = byId(a); if (e) G.en.breakShield(e, 1); }
    else if (k === 't') { const e = byId(a); if (e) G.en.tag(e, clamp(num(b), 0, 12), true); }
    else if (k === 'q') G.arms.nails.gone(p.u);
    else if (k === 'a') { const n = int(a, 1, 0, 40), l = pin(p.u, p.nm, HUES[(p.j - 1) % 4], n, n ? V3(2) : b); if (l) { A.play('ok', .4, 1.9); feed(`${p.nm}標了${l}`); } }
    else if (k === 'o') { const o = { r: clamp(num(x[7], .16), .05, 1), dmg: clamp(num(x[8], 8), 0, 40), g: clamp(num(x[9]), 0, 30), by: TYPE[TN[x[11]]]?.name || '敵人' }; if (x[10]) o.boom = clamp(num(x[10]), 0, 6); const p0 = V3(1), v = V3(4); G.en.shoot(p0, v, o, 1); if (o.by === '嘔屍') A.splat(.6 * G.vol(p0), G.pan(p0)); else if (o.boom) G.fx.ring(p0.x + v.x * 1.55, p0.z + v.z * 1.55, 3, 1.4); else A.play('eshot', .35 * G.vol(p0), 1, G.pan(p0)); }
    else if (k === 'w') { const ax = a === 'x' ? 'x' : 'z', s = b < 0 ? -1 : 1; if (c) { big('潮閘開啟', '離開下層'); api.addWave(ax, s, true, true); } else { A.play('tide', .9, 1.3); G.say('小滿', '潮浪來了，跳起來或站上高處！', 2.6); G.later(.95, () => api.addWave(ax, s)); } }
    else if (k === 'r') { if (a === me && P.down && !P.dead) rise(.5, p); else if (a !== me) { const q = N.peers.get(a); if (q) feed(`${p.nm}扶起${q.nm}`); } }
    else if (k === 'f') { const c0 = V3(1); if (a === undefined) return; G.fx.boom(c0, clamp(num(x[4], 4), 1, 6), MINT); A.play('boom', .7 * G.vol(c0), 1, G.pan(c0)); }
    else if (k === 'u') { if (G.arms.list.length < 12) G.arms.turret(V3(1), 1, true); }
    else if (k === 'h') { if (a !== me || P.down || G.state !== 'play') return; if (P.hp < P.max) { P.hp = Math.min(P.max, P.hp + clamp(num(b), 0, 40)); G.fx.spray(t1.copy(P.pos).setY(P.pos.y + 1.1), 8, 3, MINT, .05); A.play('pick', .35, 1.5); } if (N.now() - healT > 6000) { healT = N.now(); feed(`${p.nm}替您補血`); } }
    else if (k === 'y') { if (G.gear.list.length < 24) G.gear.remote(int(a, 99, 0, 99), V3(2), num(x[5])); }
    else if (k === 'p') { if (N.host) api.skip(); }
    else if (k === 'T') { if (gmode === 'tale' && p.h > 0) api.tale().event(...x.slice(1, 5)); }
    else if (k === 'c') G.slam(clamp(num(a), -70, 70), clamp(num(b), -70, 70), clamp(num(c), -5, 20), clamp(num(x[4], 3), .5, 6), clamp(num(x[5], 1), .3, 4), clamp(num(x[6], 20), 0, 40), TYPE[TN[x[7]]]?.name || '頭目', true);
    else if (k === 'n') { G.ev.remote(clamp(num(a), -70, 70), clamp(num(b), -70, 70)); feed(`${p.nm}啟動了機關`); }
    else if (gmode === 'horde' && 'zlmi'.includes(k)) G.horde.event(k, a, b, c); else if (k === 'j' && G.place) G.board.event(int(a, 99, 0, 99), num(b));
  }
  // 標點：對著敵人、補給、機台或地面按一下，全隊都看得到。代號 0 敵人、1 集合、2 補給站、3 以上是第幾台機台
  const pins = new Map(); let pingT = 0; const place = n => n === 2 ? '補給站' : n > 2 && G.stations[n - 3] ? G.sys.nm(G.stations[n - 3]) : '集合';
  const pin = (u, nm, c, n, a) => { const e = n === 0 ? byId(a) : null; if (n === 0 && !e) return; const l = e ? e.T.name : place(n); pins.set(u + (e ? 'e' : ''), { e, p: e ? new V() : a, l: nm ? `${nm}：${l}` : l, k: c, t: N.now() + (e ? 8000 : 15000) }); return l; };
  N.ping = () => {
    if (!N.on || P.dead || !['play', 'clear'].includes(G.state) || N.now() < pingT) return false; pingT = N.now() + 350; const d = cam.getWorldDirection(new V()), o = cam.position, L = W.rayWorld(o, d, 90), hit = G.en.ray(o, d, L + .4, .35), c = HUES[(j - 1) % 4]; A.play('ok', .4, 1.6);
    if (hit && Number.isInteger(hit.e.id)) { pin(me, '', c, 0, hit.e.id); ev('a', 0, hit.e.id); return true; }
    const p = o.clone().addScaledVector(d, Math.max(0, L - .2)); p.y = Math.max(p.y, W.ground(p.x, p.z, -3)); if (p.y > 12) p.y = 0; let n = 1, b = 2.8; const near = (q, i) => { const r = Math.hypot(q.x - p.x, q.z - p.z); if (r < b && Math.abs(q.y - p.y) < 3) { b = r; n = i; p.copy(q); } };
    G.pumps.forEach(q => { if (!q.used) near(q.position, 2); }); G.stations.forEach((s, i) => near(s.pos, 3 + i)); pin(me, '', c, n, p); ev('a', n, r1(p.x), r1(p.y), r1(p.z)); return true; };
  N.pins = () => { const L = []; for (const [u, q] of pins) { if (N.now() > q.t || !N.on || (q.e && !q.e.alive)) { pins.delete(u); continue; } if (q.e) G.en.center(q.e, q.p).y += q.e.T.boss ? q.e.T.R || 3 : q.e.s * .9; L.push({ p: q.e ? q.p : t1.copy(q.p).setY(q.p.y + 1.3).clone(), l: q.l, k: q.k }); } return L; };
  const feed = t => { const li = el('li', '', t); $('feed').prepend(li); setTimeout(() => li.remove(), 2600); while ($('feed').children.length > 4) $('feed').lastChild.remove(); };
  const assist = (e, p) => { const n = G.sys.gain((G.sys.PTS[e.type] || e.T.sc || 30) * ASSIST); if (G.sys.boss(e)) G.sys.dropMoon(e.pos); G.score += Math.round(e.T.pts * ASSIST); G.sys.addXp?.(0); if (!e.T.inst || e.type === 'giant' || e.type === 'howler') feed(`${p.nm} ${e.T.inst ? '擊倒' : '擊毀'} ${e.T.name} 零件 +${n}`); };

  // ── 本機的怪與傷害 ──
  N.shotN = () => { fireN++; };
  N.nid = () => { nid = (nid + 1) % 1900; return base * 2000 + nid; };
  N.claim = (e, dm) => { e.owe = (e.owe || 0) + dm; };
  N.killed = (e, crit, self) => { if (!N.on || e.id === undefined || dead.has(e.id)) return; dead.set(e.id, N.now()); ev('k', e.id, self ? 2 : e.cut ? 3 : crit ? 1 : 0); if (!self) stat[0]++; };
  N.shot = (p, v, o) => ev('o', r1(p.x), r1(p.y), r1(p.z), r1(v.x), r1(v.y), r1(v.z), o.r || .16, o.dmg || 8, o.g || 0, o.boom || 0, Math.max(0, TN.findIndex(k => TYPE[k].name === (o.by || '疏浚母機'))));
  N.slam = (x, z, y, r, t, dmg, by) => ev('c', r1(x), r1(z), r1(y), r, Math.round(t * 100) / 100, dmg, Math.max(0, TN.findIndex(k => TYPE[k].name === by)));
  function flush() { // 打在別人那邊的怪：傷害與狀態合併成一包送出
    for (const e of G.en.list) { if (!e.net) continue; if (e.owe > 0) { ev('d', e.id, Math.ceil(e.owe), ...(e.owl > 0 ? [Math.ceil(e.owl)] : [])); e.owl = 0; (e.claims ||= []).push([qs + q.length - 1, Math.ceil(e.owe)]); e.owe = 0; }
      if (e.stun > 0 || e.slow > 0 || e.burn > 0 || e.blind > 0 || e.push || e.nx || e.nz) { ev('x', e.id, r1(e.stun || 0), r1(e.slow || 0), r1(e.burn || 0), Math.round(e.bd || 0), r1(e.push?.x || 0), r1(e.push?.z || 0), r1((e.nx || 0)), r1((e.nz || 0)), r1(e.blind || 0), ...(e.ice > 0 && e.stun > 0 ? [r1(e.ice)] : [])); e.stun = e.slow = e.burn = e.blind = 0; e.push = null; e.nx = e.nz = 0; } }
  }
  const owned = u => G.en.list.reduce((a, e) => a + ((e.net || me) === u ? 1 : 0), 0);
  N.assign = e => { // 房主出怪：分給附近、手上怪比較少的人
    let b = me, bs = P.down ? 1e9 : Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z) * .06 + owned(me) - 1; for (const p of mates()) if (up_(p) && p.raw) { const s = Math.hypot(p.raw.x - e.pos.x, p.raw.z - e.pos.z) * .06 + owned(p.u); if (s < bs) { bs = s; b = p.u; } }
    if (b === me) return; e.net = b; e.buf = []; e.seen = N.now(); ev('s', e.id, TN.indexOf(e.type), r1(e.pos.x), r1(e.pos.y), r1(e.pos.z), b, Math.round(e.max), ...(e.v0 ? [Math.round(e.v0 * 10)] : []));
  };
  const give = (e, u) => { e.gt = N.now(); e.ep = Math.min(89, e.ep + 1); ev('g', e.id, u, packE(e)); e.net = u; e.seen = N.now(); e.buf = [{ t: 0, x: e.pos.x, y: e.pos.y, z: e.pos.z, yaw: e.yaw, h: 1 }]; e.grab = 0; e.claims = []; };
  function retarget() {
    const L = mates().filter(p => up_(p) && p.raw); if (!L.length) return; const zed = gmode === 'horde', cnt = new Map(); if (zed) for (const e of G.en.list) cnt.set(e.net || me, (cnt.get(e.net || me) || 0) + 1); const load = u => zed ? (cnt.get(u) || 0) * .35 : 0, pass = (e, u) => { cnt.set(me, (cnt.get(me) || 1) - 1); cnt.set(u, (cnt.get(u) || 0) + 1); give(e, u); }; // 屍潮：手上已經很多的人不再多分
    for (const e of [...G.en.list]) { if (e.net || !e.alive || !Number.isInteger(e.id) || e.ep > 85 || (!P.down && N.now() - (e.gt || 0) < (e.T.inst ? 2000 : 4000))) continue; let b = null, bd = 1e9; for (const p of L) { const d = Math.hypot(p.raw.x - e.pos.x, p.raw.z - e.pos.z) + load(p.u); if (d < bd) { bd = d; b = p; } }
      if (P.down) { pass(e, b.u); continue; } if (e.T.boss) { if ((bossT += .8) > 18 && !(e.wind > 0)) { bossT = 0; give(e, L[R() * L.length | 0].u); } continue; } if (e.wind > 0 || e.grab > 0 || e.stun > 0 || e.act || e.leap > 0) continue; const d = Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z); if (zed ? d > 3.4 && bd < (d + load(me)) * .72 - 1 : d > 6 && bd < d * .55) pass(e, b.u); }
  }
  // 推開別人那邊的怪：自己畫面先動，等對方送回的位置追上就接回去，不會等半秒才有反應
  N.shove = (e, x, z) => { const v = Math.hypot(x, z) || 1, ux = x / v, uz = z / v; let L = 0; for (const M = v * .2; L < M; L += .25) { const X = e.pos.x + ux * (L + .25), Z = e.pos.z + uz * (L + .25); if (Math.max(Math.abs(X), Math.abs(Z)) > W.HALF - .5 || W.ground(X, Z) - e.pos.y > .6) break; } if (L > .3) e.fk = { ux, uz, L, t: 0 }; };
  const ahead = (e, f, dt) => { const u = e.fk; u.x0 ??= f.x; u.z0 ??= f.z; if ((u.t += dt) > 1.8) { e.fk = null; return; } const D = u.L * (1 - Math.exp(-4 * Math.min(u.t, .42))) / .814, r = (f.x - u.x0) * u.ux + (f.z - u.z0) * u.uz, o = Math.max(0, D - r) * clamp((1.8 - u.t) / .4, 0, 1); f.x += u.ux * o; f.z += u.uz * o; };
  // 別人那邊的怪：照收到的位置補間
  N.pose = (e, dt) => {
    const B = e.buf, p = N.peers.get(e.net), x0 = e.pos.x, z0 = e.pos.z; if (!B?.length) return; if (B.length === 1 && B[0].h && p && !e.T.boss && !['spotter', 'sluice'].includes(e.type)) { const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, l = Math.hypot(dx, dz) || 1, v = (e.v0 || e.T.spd) * G.spdMul * .85 * dt, nx = e.pos.x + dx / l * v, nz = e.pos.z + dz / l * v; let d = Math.atan2(dx, dz) - e.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); e.yaw += d * Math.min(1, dt * 7); if (l > (e.type === 'lantern' ? 11 : e.T.keep || 3) && (e.type === 'lantern' || Math.abs(W.ground(nx, nz) - e.pos.y) < .6)) { e.pos.x = nx; e.pos.z = nz; e.sp = e.v0 || e.T.spd; if (e.type !== 'lantern') e.pos.y = Math.max(e.pos.y, W.ground(nx, nz)); } return; } const f = lerpB(B, p ? N.now() - p.off - p.lag : 0); if (!f) return; if (e.fk) ahead(e, f, dt); const k = Math.min(1, dt * 14); if (Math.hypot(f.x - e.pos.x, f.z - e.pos.z) > 6) e.pos.set(f.x, f.y, f.z); else chase(dt, f, e.pos, k); let d = f.yaw - e.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); e.yaw += d * k; const s = Math.hypot(e.pos.x - x0, e.pos.z - z0) / Math.max(.001, dt); e.sp = (e.sp || 0) + (s - (e.sp || 0)) * Math.min(1, dt * 8); if (e.type === 'dredger') e.rise = e.pos.y > -4 ? 1 : .5; else if (e.T.boss) e.rise = Math.min(1, (e.rise || 0) + dt * .4);
  };
  // 沒收到新位置時照原方向滑行、逐漸減速（GLIDE 毫秒）；收到後限速追上，不會瞬間跳過去
  const chase = (dt, f, o, k) => { const dx = f.x - o.x, dz = f.z - o.z, l = Math.hypot(dx, dz), m = dt * (12.5 + l * 1.5), q = l * k > m ? m / l : k; o.x += dx * q; o.z += dz * q; o.y += (f.y - o.y) * k; };
  const out = { x: 0, y: 0, z: 0, yaw: 0 };
  function lerpB(B, t) { if (!B.length) return null; let i = B.length - 1; while (i > 0 && B[i].t > t) i--; const a = B[i], b = B[i + 1]; if (!b || a.t >= t) { const c = B[i - 1]; const q = !b && c && !c.h && t > a.t ? GLIDE * (1 - Math.exp((a.t - t) / GLIDE)) / Math.max(30, a.t - c.t) : 0; out.x = a.x + (q ? (a.x - c.x) * q : 0); out.y = a.y; out.z = a.z + (q ? (a.z - c.z) * q : 0); out.yaw = a.yaw; return out; } const k = clamp((t - a.t) / Math.max(1, b.t - a.t), 0, 1); let d = b.yaw - a.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); out.x = a.x + (b.x - a.x) * k; out.y = a.y + (b.y - a.y) * k; out.z = a.z + (b.z - a.z) * k; out.yaw = a.yaw + d * k; return out; }
  N.body = (u, o) => { const p = N.peers.get(u); return p ? o.set(p.pos.x, p.pos.y + 1.2, p.pos.z) : null; };
  // 救生槍：準星對到的隊友（滿血或倒地的不擋子彈）
  N.aimed = (o, d, max) => { let b = null; for (const p of mates()) { if (!up_(p) || p.hp >= p.max) continue; t1.set(p.pos.x, clamp(o.y + d.y * Math.hypot(p.pos.x - o.x, p.pos.z - o.z), p.pos.y + .3, p.pos.y + 1.8), p.pos.z).sub(o); const t = t1.dot(d); if (t < .5 || t > max || t1.lengthSq() - t * t > .42) continue; max = t; b = { p, t }; } return b; };
  N.mend = (p, n) => { ev('h', p.u, Math.round(n)); p.hp = Math.min(p.max, p.hp + n); };
  N.nearAny = (x, z, r) => N.on && mates().some(p => p.raw && Math.hypot(p.raw.x - x, p.raw.z - z) < r);

  // ── 倒地與救援 ──
  N.down = why => { if (P.down) return; P.down = true; P.dead = false; P.hp = 0; bleed = BLEED; stat[1]++; G.skill.off(); P.slide = 0; big('倒下了', mates().some(up_) ? `${why}　等隊友扶您起來` : why); A.play('bigboom', .7, .7); retarget(); };
  const rise = (k, p) => { P.down = P.dead = false; P.hp = Math.round(P.max * k); P.inv = 2.5; P.hurtT = 0; bleed = 0; if (p) big('站起來了', `${p.nm}扶起您`); A.play('ok', .7, 1.3); G.fx.spray(t1.copy(P.pos).setY(P.pos.y + .8), 18, 4, MINT, .06); };
  function rescue(dt) {
    N.near = null; lifted = Math.max(0, lifted - dt); for (const p of mates()) if (p.v === me) { lifted = .4; N.by = p.nm; }
    if (P.down) { liftAt = null; lift = 0; if (!P.dead && !lifted && G.state === 'play' && (bleed -= dt) <= 0) { P.dead = true; bleed = 0; backT = BACK; big('撐不住了', gmode === 'tale' ? `${BACK} 秒後回到起點` : `下一波開始時會回到${mapId(gmap).at}`); } else if (P.dead && gmode === 'tale' && G.state === 'play' && mates().some(up_) && (backT -= dt) <= 0) { rise(.7); home(); big('回到起點', '去找隊友會合'); } return; }
    let bd = REACH; for (const p of mates()) { if (p.s !== 1) continue; const d = Math.hypot(p.pos.x - P.pos.x, p.pos.z - P.pos.z); if (d < bd && Math.abs(p.pos.y - P.pos.y) < 1.6) { bd = d; N.near = p; } }
    if (N.near && api.useHeld() && G.state === 'play') { liftAt = N.near.u; lift += dt; if (R() < dt * 14) G.fx.spray(t1.copy(N.near.pos).setY(N.near.pos.y + .5), 1, 2, MINT, .05, null, -2, .5); if (lift >= LIFT) { ev('r', N.near.u); N.near.s = 0; lift = 0; liftAt = null; G.score += 150; stat[2] = (stat[2] || 0) + 1; A.play('ok', .6, 1.2); big('扶起隊友', '+150'); } } else { lift = Math.max(0, lift - dt * 3); if (!lift) liftAt = null; }
  }
  N.prompt = () => N.near ? { t: `扶起${N.near.nm}`, d: lift > 0 ? '不要離開' : TOUCH ? '按住「使用」3 秒' : '按住 3 秒' } : null; N.lift = () => lift / LIFT; N.bleed = () => Math.ceil(bleed);
  N.wipe = () => P.down && !mates().some(up_);

  // ── 波次 ──
  N.scale = w => w.map((c, i) => i === 3 || i === 4 || !c ? c : Math.round(c * COUNT[N.count() - 1])); N.hp = t => !N.on ? 1 : (TYPE[t]?.boss || t === 'giant' ? gmode === 'tale' ? BOSST : BOSS : gmode === 'horde' ? ZHP : HPX)[Math.min(3, N.count() - 1)];
  const home = () => { const s = api.start(); P.pos.set(s[0] + (R() - .5) * 3, s[1], s[2] + R() * (gmap === 'deck' ? 2 : 1)); P.vel.set(0, 0, 0); }; N.mul = () => COUNT[Math.min(3, N.count() - 1)]; N.mark = o => { if (keep) keep = { ...keep, ...o }; };
  N.keep = o => { keep = o; if (P.down) { rise(.7); home(); } dead.forEach((t, id) => { if (N.now() - t > 60000) dead.delete(id); }); pickAt = 0; win = 0; };
  N.clear = () => { if (P.down) rise(.5); }; N.picked = () => { pk = G.wave; G.state = 'clear'; show(null); $('hud').hidden = false; $('touch').hidden = !TOUCH; };
  N.ended = w => { seen3 = false; forget(); win = w === 'evac' ? 2 : w ? 1 : -1; };
  function hostTick() {
    if (G.state === 'play' && N.wipe()) { api.end(false); return; }
    if (G.state === 'pick' || (G.state === 'clear' && pk === G.wave)) { pickAt ||= N.now(); const all = pk === G.wave && mates().every(p => p.pk >= G.wave), slow = N.now() - pickAt > (gmode === 'tale' && api.tale().w === 4 ? 120000 : 40000); if (all || (slow && pk === G.wave)) { if (N.wait_) return; pickAt = 0; api.next(); } else if (slow) auto(); }
  }
  const auto = () => { if (G.state === 'pick') $('cards').children[0]?.click(); };
  function follow() { // 跟著房主的波次走
    if (!g || !g.s) { if (N.on && g && g.s === 0) back(); return; }
    if (gmode === 'tale') { if (N.hostP.m !== match) return; api.tale().follow(g, g.s); if (G.state === 'play' && g.s === 1) api.sync(num(g.pr), num(g.wt)); return; }
    if (G.state === 'end') { if (g.s === 3) seen3 = true; else if (g.s === 2 && win === 1 && seen3) { seen3 = false; api.offer(); return; } }
    if (g.w > G.wave + 1) { api.jump(g.w - 1); }
    if (g.w > G.wave) { auto(); if (G.state !== 'end' || win === 1) { api.next(!!g.xv); } } else if (g.w < G.wave - 0) return;
    if (g.s === 2 && G.state === 'play') api.done(); if (g.s === 3 && G.state !== 'end') api.end(g.wn === 2 ? 'evac' : g.wn === 1);
    if (G.state === 'play' && g.s === 1) { api.sync(num(g.pr), num(g.wt)); G.total = num(g.to, 1); if (gmode === 'horde') G.horde.total = G.total; if (G.place) G.board.sync(g.bd); if (G.sys.evac && Array.isArray(g.ev)) { if (Math.abs(G.sys.evac.t - num(g.ev[0])) > .6) G.sys.evac.t = num(g.ev[0]); G.sys.evac.hold = num(g.ev[1]); } }
  }
  N.cap = c => Math.min(TOUCH ? 18 : 26, Math.round(c * CAPX[N.count() - 1]));
  N.crowd = c => Math.min(TOUCH ? 24 : 63, Math.round(c * [1, 1.4, 1.75, 2.1][Math.min(3, N.count() - 1)]));
  N.left = () => (N.host || !g ? api.queue() : g.q || []).reduce((a, b) => a + num(b), 0) + G.en.list.length;
  N.allIn = pad => { const L = [...(P.down ? [] : [P.pos]), ...mates().filter(up_).map(p => p.pos)]; return L.length > 0 && L.every(q => Math.hypot(q.x - pad.x, q.z - pad.z) < 4.2 && Math.abs(q.y - pad.y) < 2); };
  N.waiting = () => { if (G.state !== 'clear' || pk !== G.wave) return ''; const L = mates(), n = L.filter(p => p.pk >= G.wave).length + 1; return `等隊友選改裝 ${n}／${L.length + 1}`; };

  // ── 開始、接手、離開 ──
  N.lagText = () => N.gp.n < 10 ? '' : `。隊友資料平均每 ${Math.round(N.gp.t / N.gp.n)} 毫秒一次，最長空了 ${Math.round(N.gp.max)} 毫秒，畫面延後 ${Math.round(Math.max(0, ...mates().map(p => p.lag || 0)))} 毫秒`;
  function begin(id, run, retry, md, mp) { const on_ = N.on && md === 'tale' && gmode === 'tale' && !retry && run?.w > 1; if (!N.host) N.wk = g?.wk || 0; else if (!retry) N.wk = md === 'tale' ? 0 : api.cfg.wk ? ruleNo() : 0; gmode = md; gmap = mp; N.gp = { n: 0, t: 0, max: 0 }; match = id; N.on = true; N.retry = retry; dead.clear(); q = []; qs += 1; pk = 0; if (!on_) stat = [0, 0, 0]; bossT = 0; P.down = P.dead = false; bleed = 0; win = 0; N.evw = false; vis = []; N.tries = md === 'tale' && retry ? Math.min(4, (N.tries || 0) + 1) : 0; if (!base) { const u = new Set([...N.peers.values()].map(p => p.b)); do base = 1 + (R() * 350 | 0); while (u.has(base)); } for (const p of N.peers.values()) { p.buf = []; p.s = 0; p.fn = -1; } api.begin(run, gmode, gmap); board(); }
  N.start = (run, retry, md = retry ? gmode : mode, mp = retry ? gmap : mode === 'tale' ? run?.map || 'vill' : api.map()) => { if (!N.host || N.wait_) return; const go = () => { N.wait_ = false; if (room && N.host) begin(1 + (R() * 1e6 | 0), run, retry, md, mp); }; if (api.ready(md, mp)) return go(); N.wait_ = true; api.prep(md, false, mp).then(ok => { N.wait_ = false; if (ok) go(); }); };
  N.go = r => N.start(r, false, 'tale', r.map); N.ready_ = md => api.prep(md, true); const ix = id => MAPS.findIndex(m => m.id === id);
  N.someone = () => { const L = [...(P.down ? [] : [P.pos]), ...mates().filter(up_).map(p => p.pos)]; return L[R() * L.length | 0] || P.pos; }; // 隨機一位還站著的人：大地圖的怪出現在他附近
  N.again = () => { const w = win; if (!N.host) return; if (gmode === 'tale') { w > 0 ? N.start(null, false, 'tale', 'vill') : N.start(keep, true); return; } if (w === 2) N.start(null); else if (w === 1) { lock(); G.state = 'end'; api.offer(); } else N.start(keep, true); };
  function back() { N.on = false; match = 0; clean(); G.en.clear(); api.toMenu(); N.panel(); }
  const clean = () => { P.down = P.dead = false; N.near = null; N.ovl = false; for (const p of N.peers.values()) { if (p.av) scene.remove(p.av.o); p.av = null; p.tag?.remove(); p.tag = null; } $('crew').replaceChildren(); $('crew').hidden = true; if (myDiff !== null) { api.cfg.diff = myDiff; myDiff = null; } };
  N.leave = () => { old = ''; back_ = null; offAt = 0; pins.clear(); if (room) { room.set({ u: null, j: 0, p: null, e: null, q: null, g: null, m: 0, h: 0 }); room.leave(); } room = null; N.on = N.host = false; code = ''; match = 0; h = 0; j = 0; g = null; clean(); N.peers.clear(); advert(); };
  function elect(now) {
    if (!room.ok()) { hostGone = 0; return; } const L = [...N.peers.values()].filter(p => p.fresh), top = L.filter(p => p.h > 0).sort((a, b) => b.h - a.h || a.j - b.j)[0];
    const dup = L.find(p => p.j === j && p.u < me); if (dup) j = Math.max(...L.map(p => p.j)) + 1;
    if (L.filter(p => p.j < j || (p.j === j && p.u < me)).length >= MAXP) { N.leave(); if (N.on) return; pkey = ''; panel(); status('房間已經滿了，最多四個人。'); return; }
    if (h && top && (top.h > h || (top.h === h && top.j < j))) { h = 0; N.host = false; }
    if (!h && !top) { hostGone ||= now; if (now - hostGone > 2500 && room.ok() && L.every(p => p.j > j || (p.j === j && p.u > me))) { h = (lastG?.h || 0) + 1; N.host = true; if (N.on) { api.setQueue(lastG?.q || []); if (lastG?.xv) N.evw = true; big('您接手當房主', gmode === 'tale' ? '從這裡繼續' : '波次繼續'); if (G.state === 'end') { $('again').disabled = false; $('again').textContent = win > 0 ? '再玩下去' : '重來'; } for (const e of G.en.list) if (e.net && !N.peers.get(e.net)?.fresh) claimE(e); if (gmode === 'tale') api.tale().adopt(); } N.panel_?.(); } } else hostGone = 0;
    if (top && !h) { g = top.g; if (g) lastG = { h: top.h, q: g.q, xv: g.xv }; N.hostP = top; } else g = null;
  }

  // 朔夜換站：帶著自己的裝備走；重試用這一站開頭的裝備；半路加入的人先用自己存的進度，沒有就給一筆零件
  const taleRun = (g, bk) => { const w = g.tl?.w || 1, t = api.tale(), at = r => ({ ...r, w, wave: num(g.w, 2) }); if (g.rt && keep?.w === w) return at(keep); if (bk) return at({ ...bk.run, sys: { ...bk.run.sys, scrap: num(bk.run.sys?.scrap) + 400 * Math.max(0, w - (bk.run.w || 1)) } }); if (N.on && gmode === 'tale' && w > 1 && t.w === w - 1) return at(t.carry(w)); const s = store.get('ctrun', null); return s?.w === w && w > 1 ? at(s) : at({ ups: {}, sys: { scrap: 500 * (w - 1) }, recs: [] }); };
  async function again_() { const r0 = room, c = code; try { const r = await link.join(c.toLowerCase()); if (room !== r0 || r0.ok()) { r.leave(); return; } room = r; r0.leave(); offAt = 0; } catch { } }
  // ── 每格 ──
  N.tick = dt => {
    if (!room) return; const now = N.now(); if (N.on && now - lastTk > 3000) { P.inv = Math.max(P.inv, 3); if (!room.ok()) offAt = now - 6500; } lastTk = now; /* 手機切走再回來：先給三秒保護，沒連上就快點重連 */ recv(); elect(now); if (!room) return;
    if (!N.host && g && g.s > 0 && N.hostP.m && N.hostP.m !== match && j) { if (myDiff === null) myDiff = api.cfg.diff; api.cfg.diff = clamp(num(g.df, 1), 0, 2); const w = Math.max(1, num(g.w, 1)), bk_ = back_ && (back_.m === N.hostP.m || (g.md === 'tale' && back_.md === 'tale')) ? back_ : null, k = g.md === 'tale' ? taleRun(g, bk_) : bk_ ? { ...bk_.run, wave: w, sys: { ...bk_.run.sys, scrap: num(bk_.run.sys?.scrap) + 250 * Math.max(0, w - bk_.run.wave) } } : g.rt && keep && keep.wave === w ? keep : w > 1 ? { wave: w, ups: {}, sys: { scrap: 250 * (w - 1) } } : null; if ((g.s === 1 || g.s === 2) && api.ready(g.md, MAPS[g.mp].id)) { begin(N.hostP.m, k, !!g.rt, g.md, MAPS[g.mp].id); if (bk_) { stat = [0, 1, 2].map(i => num(bk_.stat?.[i])); P.inv = 4; big('接回來了', g.md === 'tale' ? '裝備和分數都還在' : `第 ${w} 波，裝備和分數都還在`); } back_ = null; } }
    if (N.on && !N.host && g?.md === 'tale' && g.s > 0 && N.hostP.m && N.hostP.m !== match && !api.ready('tale', MAPS[g.mp].id) && now - (N.preT ?? -1e9) > 6000) { N.preT = now; api.prep('tale', false, MAPS[g.mp].id); } // 房主已經到下一站：趕快載入那張地圖
    if (!N.on && !document.hidden) { const md = N.host ? mode : g?.md, mp = N.host ? mapNow() : MAPS[g?.mp || 0].id; if (md && !api.ready(md, mp) && now - (N.preT ?? -1e9) > 6000) { N.preT = now; api.prep(md, true, mp); } } // 還在房間裡就先載好模型
    if (N.on) { if (!room.ok()) { offAt ||= now; if (now - offAt > 2500) P.inv = Math.max(P.inv, .6); if (now - offAt > 9000 && now > tryAt) { tryAt = now + 9000; again_(); } } else offAt = 0; note(now); } // 斷線時不會受傷；平台沒有自己連回來就重新加入
    if (N.on) { if (N.host) hostTick(); else follow(); if (!N.on) return; rescue(dt); if ((giveT -= dt) <= 0) { giveT = .8; retarget(); if (!N.host) for (const e of [...G.en.list]) if (e.net && now - e.seen > 6000) { const p = N.peers.get(e.net); if (!p || p.m !== match) G.en.remove(e); } if (N.host) for (const e of G.en.list) if (e.net) { const p = N.peers.get(e.net); if (!p?.fresh || (p.m !== match)) { if (now - e.seen > 3000) claimE(e); } } } if (now - offT > 1000) { offT = now; N.offline = !room.ok(); } }
    if ((sendT -= dt) <= 0) { sendT = Math.max(0, sendT + SEND); send(); }
  };

  // ── 隊友的樣子 ──
  function avatar(p) {
    const c = HUES[(p.j - 1) % 4], m = G.models.e_crew.clone(true), o = new THREE.Group(), parts = {}; m.traverse(x => { if (x.name) parts[x.name] = x; }); parts.tint?.traverse(x => { if (x.isMesh) { x.material = api.tint(c); } }); o.add(m); const guns = api.guns.map((g0, i) => { const k = G.models[g0.id].clone(true); k.rotation.set(0, 0, 0); k.traverse(x => { if (/^hand/.test(x.name)) x.visible = false; if (x.isMesh && !x.userData.keep) { x.material = api.kit(); x.castShadow = true; } }); k.position.set(.03, -.10, .30); k.visible = false; parts.arms.add(k); return k; });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(.5, .5), api.flash()); fl.visible = false; parts.arms.add(fl); fl.position.set(.03, -.06, .95); const bm = G.sys.beam(0, 0, 0, c, .8); bm.visible = false; scene.add(o); return { o, m, parts, guns, fl, bm, w: 0, c, ft: 0 };
  }
  N.warm = () => HUES.map((_, i) => { const a = avatar({ j: i + 1 }), g = new THREE.Group(); g.add(a.o, a.bm); return g; });
  function drawMates(dt) {
    for (const p of N.peers.values()) {
      if (!live(p) || !p.buf.length || !N.on) { if (p.av) { p.av.o.visible = p.av.bm.visible = false; } if (p.tag) p.tag.hidden = true; continue; }
      const a = p.av ||= avatar(p), f = lerpB(p.buf, N.now() - p.off - p.lag); const x0 = p.pos.x, z0 = p.pos.z; if (Math.hypot(f.x - x0, f.z - z0) > 8) p.pos.set(f.x, f.y, f.z); else chase(dt, f, p.pos, Math.min(1, dt * 16)); p.yaw = f.yaw;
      const vx = (p.pos.x - x0) / Math.max(.001, dt), vz = (p.pos.z - z0) / Math.max(.001, dt), k = Math.min(1, dt * 8); p.vel.x += (vx - p.vel.x) * k; p.vel.z += (vz - p.vel.z) * k; const sp = Math.min(12, Math.hypot(p.vel.x, p.vel.z)), dn = p.s === 1, q = a.parts; a.o.visible = p.s < 2; a.o.position.copy(p.pos); a.o.rotation.y = p.yaw + Math.PI; a.w += dt * sp * 1.55;
      a.lie = (a.lie || 0) + ((dn ? 1 : 0) - (a.lie || 0)) * Math.min(1, dt * 7); const sl = p.f & 1 ? 1 : 0; a.sl = (a.sl || 0) + (sl - (a.sl || 0)) * Math.min(1, dt * 12); a.m.rotation.x = -1.42 * a.lie - .55 * a.sl; a.m.position.y = .22 * a.lie - .12 * a.sl; a.m.position.z = .8 * a.lie; const mv = Math.min(1, sp / 4) * (1 - a.lie) * (1 - a.sl); q.leg0.rotation.x = Math.sin(a.w) * .72 * mv - .5 * a.sl; q.leg1.rotation.x = -Math.sin(a.w) * .72 * mv - .9 * a.sl; q.body.position.y = Math.abs(Math.sin(a.w)) * .035 * mv; q.arms.rotation.x = -p.pitch * .85 * (1 - a.lie) + .5 * a.lie; if (q.head) q.head.rotation.x = -p.pitch * .6 * (1 - a.lie); a.guns.forEach((g0, i) => { g0.visible = i === p.gun && !dn; });
      // 開火：照隊友的視線畫曳光
      a.ft -= dt; a.fl.visible = a.ft > 0; if (p.shots > 0 && !dn && (a.gap = (a.gap || 0) - dt) <= 0) { p.shots--; a.gap = .045; a.ft = .05; a.fl.rotation.z = R() * 6; const cp = Math.cos(p.pitch), d = t1.set(-Math.sin(p.yaw) * cp, Math.sin(p.pitch), -Math.cos(p.yaw) * cp).clone(), o = new V(p.pos.x, p.pos.y + 1.55, p.pos.z), L = Math.min(80, W.rayWorld(o, d, 80)), hit = G.en.ray(o, d, L, .3), end = o.clone().addScaledVector(d, hit ? hit.t : L), mz = o.clone().addScaledVector(d, .9).setY(o.y - .22 + d.y * .9); const g1 = api.guns[p.gun], tc = g1.tr ? (g1.trc ||= new THREE.Color(...g1.tr[1])) : api.CB; if (g1.cone) { for (let i = 0; i < 2; i++) G.fx.flame(mz, d, 17, .36); A.burst(1300, .5, .16, .12 * G.vol(o), 'lowpass', G.pan(o)); } else if (g1.gush) { G.fx.gush(mz, d, g1.gush); A.burst(800, .7, .3, .4 * G.vol(o), 'lowpass', G.pan(o)); } else if (g1.saw) { G.arms.saw(mz, mz, d, { ghost: 1, far: g1.far }); A.burst(2600, 1.2, .12, .2 * G.vol(o), 'bandpass', G.pan(o)); } else if (g1.nail) { G.arms.nails.shoot(mz, mz, d, { ghost: 1, u: p.u }); A.burst(2200, 1.4, .1, .25 * G.vol(o), 'bandpass', G.pan(o)); } else if (g1.lob) { G.arms.lob(mz, mz, d, { ghost: 1, k: g1.net ? 'net' : g1.moon ? 'moon' : 'shell' }); A.burst(500, .9, .14, .3 * G.vol(o), 'lowpass', G.pan(o)); } else if (p.gun === 2) { G.fx.arc(mz, end, .14); A.play('arc', .35 * G.vol(o), 1, G.pan(o)); } else { for (let i = 0; i < (p.gun === 1 ? 4 : 1); i++) G.fx.tracer(mz, p.gun === 1 ? t2.copy(end).add(new V(R() - .5, R() - .5, R() - .5).multiplyScalar(L * .06)).clone() : end, p.gun === 5 ? .07 : g1.tr?.[0] || .028, tc); A.burst(p.gun === 1 ? 900 : 3600, .8, .09, .16 * G.vol(o), 'lowpass', G.pan(o)); } if (hit && !g1.lob && !g1.cone && !g1.gush && !g1.saw) G.fx.spray(end, 2, 4, CORAL, .04); }
      a.bm.visible = dn; a.bm.position.set(p.pos.x, p.pos.y, p.pos.z);
      tag(p, a.c, dn);
    }
  }
  const tag = (p, c, dn) => {
    const e = p.tag ||= (() => { const d = el('div', 'ctag'); d.style.setProperty('--k', c); d.append(el('b'), el('i')); $('ctags').append(d); return d; })(); t1.set(p.pos.x, p.pos.y + (dn ? .9 : 2.12), p.pos.z); const dist = t1.distanceTo(cam.position); t2.copy(t1).project(cam); const bk = t2.z > 1; let x = t2.x, y = t2.y, off = bk || Math.abs(x) > .96 || Math.abs(y) > .92; if (off) { if (bk) { x = -x; y = -y; } const m = Math.max(Math.abs(x) / .92, Math.abs(y) / .84, .001); x /= m; y = Math.max(-.46, y / m); } e.hidden = p.s === 2 || (off && !dn && dist > 60); e.className = 'ctag' + (dn ? ' dn' : '') + (off ? ' off' : ''); e.style.transform = `translate(${(x * .5 + .5) * innerWidth}px,${(-y * .5 + .5) * innerHeight}px)`; const s = dn ? `${p.nm} ${p.bleed} 秒` : p.nm; if (e.firstChild.textContent !== s) e.firstChild.textContent = s; e.lastChild.style.setProperty('--h', clamp(p.hp / p.max, 0, 1) * 100 + '%');
  };
  N.view = dt => { if (!N.on) return; drawMates(dt); if (P.dead) { const L = mates().filter(up_); const p = L[spec % Math.max(1, L.length)]; if (p) { const d = t1.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)); cam.position.set(p.pos.x - d.x * 3.4, p.pos.y + 2.5, p.pos.z - d.z * 3.4); cam.rotation.set(-.16, p.yaw, 0); } } };
  N.radar = (rc, k) => { if (!N.on) return; for (const q of pins.values()) { let x = (q.p.x - P.pos.x) * k, z = (q.p.z - P.pos.z) * k; const d = Math.hypot(x, z), m = 128; if (d > m) { x *= m / d; z *= m / d; } rc.save(); rc.translate(x, z); rc.rotate(Math.PI / 4); rc.strokeStyle = q.k; rc.lineWidth = 5; rc.strokeRect(-8, -8, 16, 16); rc.restore(); } for (const p of mates()) { if (p.s === 2 || !p.av) continue; let x = (p.pos.x - P.pos.x) * k, z = (p.pos.z - P.pos.z) * k; const d = Math.hypot(x, z), m = 128; if (d > m) { x *= m / d; z *= m / d; } rc.fillStyle = p.av.c; rc.beginPath(); rc.arc(x, z, p.s === 1 ? 9 + Math.sin(G.time * 8) * 3 : 9, 0, 7); rc.fill(); rc.strokeStyle = '#051e21'; rc.lineWidth = 3; rc.stroke(); } };

  // ── 介面 ──
  let bk = ''; function board() { const L = mates().sort((a, b) => a.j - b.j), k = L.map(p => [p.u, p.nm, p.s, Math.round(p.hp / p.max * 20), p.s === 1 ? p.bleed : 0].join()).join('|'); if (k === bk && $('crew').children.length === L.length) return; bk = k; $('crew').hidden = !L.length; $('crew').replaceChildren(...L.map(p => { const d = el('div', p.s ? 'dn' : ''), i = el('i'); d.style.setProperty('--k', HUES[(p.j - 1) % 4]); i.style.setProperty('--h', p.hp / p.max * 100 + '%'); d.append(el('span', '', p.nm), el('em', '', p.s === 1 ? `倒地 ${p.bleed}` : p.s === 2 ? gmode === 'tale' ? '快回來了' : '下波回來' : ''), i); return d; })); }
  N.hud = set => { board(); const b = $('dwn'); b.hidden = !P.down; if (P.down) { const t = P.dead ? gmode === 'tale' ? `${Math.max(1, Math.ceil(backT))} 秒後回到起點` : `下一波回到${mapId(gmap).at}` : lifted ? `${N.by}正在扶您` : `撐住 ${Math.ceil(bleed)} 秒`; if (b.textContent !== t) b.textContent = t; } set('ob', N.offline ? '連線中斷，正在重新連線' : N.waiting() || (G.state === 'play' && N.near ? '' : '')); };
  N.table = () => [{ nm: N.name() + '（您）', sc: [G.score, ...stat], c: HUES[(j - 1) % 4] }, ...mates().map(p => ({ nm: p.nm, sc: p.sc, c: HUES[(p.j - 1) % 4] }))].sort((a, b) => b.sc[0] - a.sc[0]).map(r => { const d = el('div'); d.style.setProperty('--k', r.c); d.append(el('b', '', r.nm), el('span', '', `分數 ${num(r.sc[0]).toLocaleString()}`), el('span', '', `擊毀 ${num(r.sc[1])}`), el('span', '', `倒地 ${num(r.sc[2])}`)); return d; });
  const status = t => { $('rms').textContent = t; };
  const AB = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', gen = () => Array.from({ length: 4 }, () => AB[R() * AB.length | 0]).join('');
  const advert = () => { link?.lobby.set(room && N.host ? { rc: code, rn: N.name(), rp: N.peers.size + 1, rs: N.on ? 1 : 0, rv: 7, rm: N.on ? gmode : mode } : { rc: null, rn: null, rp: 0, rs: 0, rv: 0, rm: null }); };
  async function connect() { if (link) return true; status('正在連線'); opening ||= N.open(); try { link = await opening; } catch { link = null; } opening = null; if (!link) { status(window.claude?.use ? '這裡連不上連線服務。請先登入 Claude，再從受邀的連結打開遊戲。' : '這個版本不能連線。連線合作要在 Claude 的遊戲頁面玩。'); return false; } status(''); return true; }
  N.rejoin = async () => { const r = N.last(); if (!r) return; N.panel(); await enter(r.c, false, r); if (!room) { forget(); status('那一場已經結束，或房間裡沒有人了。'); } }; N.forget = forget;
  async function enter(c, make, back) {
    if (N.busy) return; N.busy = true; try { if (!await connect()) return; old = back && back.u !== me ? back.u : ''; status(make ? '正在開房間' : back ? '正在回到剛才那一場' : '正在加入'); let r; try { r = await link.join(c.toLowerCase()); } catch (e) { status(e?.code === 'not_permitted' ? '這個帳號不能連線。請房主把遊戲分享給您。' : '連不上房間，請再試一次。'); return; }
      let L = []; const T = N.now(), look = () => r.peers().filter(p => !p.me && p.d.j > 0 && typeof p.d.u === 'string' && p.d.u !== me && p.d.u !== old); while (!make && N.now() - T < 5000) { L = look(); if (L.length) break; await N.wait(120); } if (!make && !L.length) { r.leave(); status(`找不到房間 ${c}，請確認代碼。`); return; } if (!make) { await N.wait(500); L = look(); } if (L.length >= MAXP) { r.leave(); status('房間已經滿了，最多四個人。'); return; }
      room = r; code = c; N.peers.clear(); g = lastG = null; hostGone = 0; j = Math.max(0, ...L.map(p => num(p.d.j))) + 1; h = make ? 1 : 0; N.host = make; match = 0; qs++; q = []; base = 0; lastTk = N.now(); back_ = back || null; goneU.clear(); offAt = 0; status(back ? '正在接回剛才那一場' : ''); A.play('ok', .5); advert(); N.panel(); } finally { N.busy = false; }
  }
  N.wait = t => new Promise(r => setTimeout(r, t)); N.enter = enter; N.make = () => enter(gen(), true);
  let pt = 0, pkey = ''; N.panel = () => { G.state = 'menu'; pkey = ''; show('room'); $('rnm').value = N.name(); panel(); connect(); clearInterval(pt); pt = setInterval(() => { if ($('room').hidden) { clearInterval(pt); return; } panel(); advert(); }, 500); };
  const swatch = c => { const i = el('i'); i.style.background = c; return i; };
  function panel() {
    const inn = !!room; $('rm1').hidden = inn; $('rm2').hidden = !inn; if (!inn) { const L = (link?.lobby.peers() || []).filter(p => !p.me && p.d.rv === 7 && typeof p.d.rc === 'string' && /^[A-Z0-9]{4}$/.test(p.d.rc)), k = 'o' + L.map(p => p.d.rc + p.d.rp + p.d.rs + p.d.rm).join(); if (k !== pkey) { pkey = k; $('rol').replaceChildren(...L.map(p => { const b = el('button', 'btn'); b.append(el('b', '', p.d.rc), el('span', '', `${String(p.d.rn || '').slice(0, 8)}的房間`), el('em', '', `${MODE[mdOf(p.d.rm)]}　${num(p.d.rp, 1)}／4${p.d.rs ? '　進行中' : ''}`)); b.onclick = () => { A.play('click', .5); enter(p.d.rc); }; return b; })); $('roh').textContent = L.length ? '可以加入的房間' : '目前沒有等人的房間'; } return; }
    const L = [{ nm: N.name(), j, h, me: 1 }, ...[...N.peers.values()].filter(p => p.fresh)].sort((a, b) => a.j - b.j), k = 'r' + code + N.host + api.cfg.diff + mode + api.map() + (g?.md ?? '') + (g?.mp ?? '') + (g?.df ?? '') + (g?.wk ?? '') + api.cfg.wk + L.map(p => p.nm + p.j + (p.h > 0)).join(); if (k === pkey) return; pkey = k; $('rcd').textContent = code; $('rpl').replaceChildren(...Array.from({ length: MAXP }, (_, i) => { const p = L[i], d = el('div', p ? '' : 'emp'); if (p) d.append(swatch(HUES[(p.j - 1) % 4]), el('b', '', p.nm + (p.me ? '（您）' : '')), el('span', '', (p.me ? N.host : p.h > 0) ? '房主' : '')); else d.append(swatch('transparent'), el('b', '', '空位')); return d; })); $('rgo').hidden = !N.host; $('rgo').textContent = L.length > 1 ? `${L.length} 人出發` : '先一個人出發'; $('rdf').hidden = $('rmd').hidden = !N.host; document.querySelectorAll('[data-cm]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cm === mode)); $('rmp').hidden = $('rwk').hidden = !N.host || mode === 'tale'; { const s = mode === 'tale' && N.host ? store.get('ctrun', null) : null; $('rct').hidden = !(s?.w > 1); if (s?.w > 1) $('rct').textContent = `接續第 ${s.w} 站`; } api.mapUI(); $('rwt').hidden = N.host; $('rwt').textContent = `等房主開始，玩「${g?.md === 'tale' ? '朔夜' : `${MODE[mdOf(g?.md)]}，${MAPS[g?.mp || 0].n}`}」，難度「${['平潮', '漲潮', '瘋狗浪'][num(g?.df, 1)] || '漲潮'}」${g?.wk ? `，本週規則「${rule(g.wk).n}」：${rule(g.wk).d}` : ''}`;
  }
  N.panel_ = () => { pkey = ''; };
  const on = (id, f) => $(id).addEventListener('click', () => { A.play('click', .5); f(); }); document.querySelectorAll('[data-rj]').forEach(b => b.addEventListener('click', () => { A.play('click', .5); N.rejoin(); })); const saveName = () => store.set('name', $('rnm').value.trim().slice(0, 8));
  $('rnm').addEventListener('change', saveName); on('rmk', () => { saveName(); N.make(); }); on('rjn', () => { saveName(); const c = $('rcode').value.trim().toUpperCase(); if (/^[A-Z0-9]{4}$/.test(c)) enter(c); else status('房間代碼是 4 個英文或數字。'); }); $('rcode').addEventListener('keydown', e => { if (e.key === 'Enter') $('rjn').click(); }); on('rgo', () => N.start(null)); on('rct', () => { const s = store.get('ctrun', null); if (s) N.start(s); }); on('rlv', () => { forget(); N.leave(); pkey = ''; panel(); }); on('rbk', () => { N.leave(); api.toMenu(); });
  document.querySelectorAll('[data-cm]').forEach(b => b.addEventListener('click', () => { A.play('click', .5); mode = b.dataset.cm; store.set('comode', mode); pkey = ''; panel(); }));
  let hid = false; addEventListener('pagehide', () => { if (room) { hid = N.on; N.leave(); } }); addEventListener('pageshow', e => { if (e.persisted && hid) { hid = false; api.toMenu(); } });
  return N;
}
