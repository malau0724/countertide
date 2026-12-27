// 每日挑戰與成就：每天三項（簡單、普通、困難各一），由日期決定，每個人同一天看到的都一樣
// 計數分兩種：day 當天累計；run 同一輪裡連續達成，中途破戒就歸零
import * as A from './audio.js';
const XP = [300, 600, 1000], BONUS = 1000;
export const DAILY = [
  [['head', '打弱點擊倒 30 隻', 30], ['nail', '釘 25 片木板', 25], ['wave', '撐過 4 波，十次浪潮或屍潮都算', 4], ['horde', '擊倒 150 隻殭屍', 150], ['knife', '用刀擊倒 8 隻', 8], ['mach', '擊毀 60 台機械', 60]],
  [['clean', '一整波沒有受傷', 1], ['nobuy', '不花零件，連續撐過 4 波', 4], ['combo', '連擊疊到 15', 15], ['boss', '打倒 1 隻頭目', 1], ['evac', '從沉港成功撤離 1 次', 1], ['noskill', '不用主動技能，連續撐過 4 波', 4]],
  [['side', '只用副武器，連續撐過 5 波', 5], ['hard', '瘋狗浪難度，連續撐過 4 波', 4], ['clean', '三波沒有受傷', 3], ['knife', '用刀擊倒 25 隻', 25], ['nobuy', '不花零件，連續撐過 6 波', 6], ['win', '打完一輪：十次浪潮、屍潮或守燈', 1]],
];
// 成就：[代號, 名稱, 說明, 目標, 經驗, 計數來源]；max 取單次最高，其他累計
export const ACH = [
  ['k1', '清淤工', '總共擊倒 1,000 隻', 1000, 500, 'kill'], ['k2', '海面淨空', '總共擊倒 10,000 隻', 10000, 2000, 'kill'], ['hd', '看準再打', '打弱點擊倒 500 隻', 500, 800, 'head'], ['kn', '割纜老手', '用刀擊倒 100 隻', 100, 800, 'knife'],
  ['cb', '停不下來', '連擊疊到 20', 20, 400, 'combo', 1], ['cl', '滴水不沾', '一整波沒有受傷', 1, 400, 'clean'], ['c10', '海上的影子', '累計 10 波沒有受傷', 10, 1500, 'clean'], ['nl', '木工', '總共釘 200 片木板', 200, 600, 'nail'],
  ['sd', '副手也夠用', '只用副武器，連續撐過 5 波', 5, 1000, 'side', 1], ['nb', '一毛不拔', '不花零件，連續撐過 5 波', 5, 1000, 'nobuy', 1], ['bs', '敲鐘人', '打倒 10 隻頭目，沉鐘也算', 10, 800, 'boss'], ['wd', '潮水退了', '撐完十次浪潮', 1, 800, 'win_wave'],
  ['hv', '村子的早晨', '在燈下村撐到天亮', 1, 1000, 'win_vill'], ['hh', '甲板的早晨', '在甲板的屍潮撐到天亮', 1, 1000, 'win_deck'], ['hp', '碼頭的早晨', '在沉港的屍潮撐到天亮', 1, 1000, 'win_port'], ['hf', '船首的早晨', '在遠潮號的屍潮撐到天亮', 1, 1200, 'win_ferry'], ['hg', '風機還在轉', '在海上風場的屍潮撐到天亮', 1, 1200, 'win_wind'], ['ht', '隧道盡頭的光', '在海底隧道的屍潮撐到天亮', 1, 1200, 'win_tunnel'], ['nd', '守燈人', '看到守燈的任何一個結局', 1, 1000, 'win_night'], ['ev', '滿載而歸', '從沉港撤離 5 次', 5, 800, 'evac'],
  ['hw', '瘋狗浪裡的人', '用瘋狗浪難度打完一輪', 1, 2000, 'win_hard'], ['en', '天還沒亮', '屍潮撐過第 12 波', 12, 1500, 'zwave', 1], ['co', '一起回家', '連線打完一輪', 1, 1000, 'win_co'], ['d7', '每天來一趟', '完成 7 天的全部挑戰', 7, 2000, 'days'],
];
export function makeGoals(G, api) {
  const { P, $, store, big } = api, el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const X = {}, sv = { day: '', p: {}, done: [], streak: 0, last: '', a: {}, got: [], ...store.get('goals', {}) }; let run = {}, broke = {}, hurt = false, live = false, fresh = [], saveT = 0, toastT = 0, wait = [];
  const key = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, today = () => X.fake || key(new Date()), yest = () => { const d = new Date(); d.setDate(d.getDate() - 1); return key(d); };
  const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return (h ^ h >>> 16) >>> 0; }; // 後兩步把相鄰日期徹底打散
  const list = () => { const t = today(), L = []; DAILY.forEach((pool, i) => { let k = hash(t + i) % pool.length; while (L.some(q => q[0] === pool[k][0])) k = (k + 1) % pool.length; L.push(pool[k]); }); return L; };
  let day = null, L = []; const save = () => { saveT = 0; store.set('goals', sv); };
  const roll = () => { const t = today(); if (t === day) return; day = t; L = list(); if (sv.day !== t) { sv.day = t; sv.p = {}; sv.done = []; save(); } };
  const RUN = { side: 1, nobuy: 1, noskill: 1, hard: 1 };
  const toast = (t, d) => { wait.push([t, d]); fresh.push(t); };
  const check = () => {
    L.forEach((q, i) => { if (sv.done.includes(i) || (sv.p[i] || 0) < q[2]) return; sv.done.push(i); api.xp(XP[i]); toast('挑戰完成', `${q[1]}，經驗 +${XP[i]}`); if (sv.done.length === 3) { sv.streak = sv.last === yest() ? sv.streak + 1 : 1; sv.last = day; api.xp(BONUS); toast('今天的挑戰全部完成', `連續 ${sv.streak} 天，經驗 +${BONUS.toLocaleString()}`); X.on('days'); } save(); });
    for (const a of ACH) if (!sv.got.includes(a[0]) && (sv.a[a[5]] || 0) >= a[3]) { sv.got.push(a[0]); api.xp(a[4]); toast(`成就：${a[1]}`, `${a[2]}，經驗 +${a[4].toLocaleString()}`); save(); }
  };
  // 發生一件事：n 累加；set 為真時改取最高值
  X.on = (k, n = 1, set) => { roll(); L.forEach((q, i) => { if (q[0] === k && !sv.done.includes(i)) sv.p[i] = Math.min(q[2], set ? Math.max(sv.p[i] || 0, n) : (sv.p[i] || 0) + n); }); sv.a[k] = set ? Math.max(sv.a[k] || 0, n) : (sv.a[k] || 0) + n; saveT ||= 2; check(); };
  X.begin = () => { run = {}; broke = {}; hurt = true; live = true; fresh = []; wait = []; roll(); };
  // 一波開始時重新計算；中途讀檔接著玩也從那一波算起
  X.wave = () => { hurt = false; broke = {}; };
  X.hurt = () => { hurt = true; }; X.broke = k => { broke[k] = 1; run[k] = 0; };
  X.shot = slot => { if (slot !== 1 && !broke.side) X.broke('side'); };
  X.kill = (e, crit) => { const z = !!e.T.inst; X.on('kill'); X.on(z ? 'horde' : 'mach'); if (crit) X.on('head'); if (e.cut) X.on('knife'); if (e.type === 'giant' || e.T.boss) X.on('boss'); };
  X.combo = n => { if (n > (sv.a.combo || 0) || (L.some((q, i) => q[0] === 'combo' && !sv.done.includes(i) && n > (sv.p[i] || 0)))) X.on('combo', n, 1); };
  X.cleared = () => { if (!live) return; X.on('wave'); if (!hurt) X.on('clean'); if (G.cfg.diff < 2) broke.hard = 1; for (const k in RUN) { if (broke[k]) run[k] = 0; else { run[k] = (run[k] || 0) + 1; X.on(k, run[k], 1); } } if (G.mode === 'horde') X.on('zwave', G.wave, 1); };
  X.win = k => { X.on('win'); X.on('win_' + k); if (G.cfg.diff === 2) X.on('win_hard'); if (G.co?.on) X.on('win_co'); };
  X.update = dt => { if (saveT > 0 && (saveT -= dt) <= 0) save(); if ((toastT -= dt) <= 0 && wait.length) { toastT = 2.6; const [t, d] = wait.shift(); $('gt1').textContent = t; $('gt2').textContent = d; const e = $('gtoast'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); A.play('ok', .6, 1.4); } };
  X.flush = save; X.count = () => { roll(); return sv.done.length; }; X.got = () => sv.got.length; X.sv = sv; X.list = () => { roll(); return L; };
  const row = (t, n, max, ok, xp) => { const d = el('div', 'gl' + (ok ? ' ok' : '')), i = el('i'), b = el('b'); b.style.width = Math.min(1, n / max) * 100 + '%'; i.append(b); d.append(el('strong', '', t), el('em', '', ok ? '完成' : max > 1 ? `${n.toLocaleString()}／${max.toLocaleString()}` : ''), i, el('small', '', `經驗 +${xp.toLocaleString()}`)); return d; };
  X.draw = () => {
    roll(); const alive = sv.last === day || sv.last === yest() ? sv.streak : 0; $('gdl').replaceChildren(...L.map((q, i) => row(q[1], sv.p[i] || 0, q[2], sv.done.includes(i), XP[i]))); $('gs').textContent = sv.done.length === 3 ? `今天全部完成，已經連續 ${alive} 天。明天換新的三項。` : `三項都完成再加 ${BONUS.toLocaleString()} 經驗。${alive ? `目前連續 ${alive} 天。` : ''}`;
    $('gan').textContent = `成就 ${sv.got.length}／${ACH.length}`; $('ga').replaceChildren(...[...ACH].sort((a, b) => sv.got.includes(a[0]) - sv.got.includes(b[0])).map(a => { const d = row(a[1], Math.min(a[3], sv.a[a[5]] || 0), a[3], sv.got.includes(a[0]), a[4]); d.children[1].after(el('span', '', a[2])); return d; }));
  };
  X.menu = () => { $('gln').textContent = `${X.count()}／3`; };
  // 暫停時顯示今天的進度
  X.pause = () => { roll(); $('pgl').replaceChildren(...L.map((q, i) => el('li', sv.done.includes(i) ? 'ok' : '', `${q[1]}${sv.done.includes(i) ? '：完成' : q[2] > 1 ? `：${sv.p[i] || 0}／${q[2]}` : ''}`))); };
  X.note = s => fresh.push(s);
  X.ended = () => { save(); live = false; const s = [...new Set(fresh)]; return s.length ? s.join('、') : ''; };
  roll(); X.menu(); return X;
}
