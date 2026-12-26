// 沉港：搜刮撤離。大退潮只有十來分鐘，下去撿東西，在海水回來之前帶出來
import * as THREE from 'three';
import * as W from './world.js';
import * as A from './audio.js';
import L from './layout_port.js';
import { CORAL, MINT } from './enemies.js';
import { ARMS, BASE, SLOT, byId, fit } from './arms.js';
const V = THREE.Vector3, R = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), t1 = new V(), t2 = new V(), pick = a => a[R() * a.length | 0];
// 戰利品：名稱、格數、鹽票、稀有度
export const ITEM = {
  wire: ['銅線捆', 1, 60, 1], can: ['罐頭', 1, 45, 1], rope: ['纜繩', 2, 110, 1], filt: ['濾水芯', 1, 90, 1],
  valve: ['黃銅閥', 1, 160, 2], chart: ['海圖筒', 1, 180, 2], radio: ['無線電機', 2, 330, 2], meds: ['藥品箱', 2, 300, 2], batt: ['電池組', 2, 280, 2],
  motor: ['伺服馬達', 3, 620, 3], sext: ['六分儀', 1, 460, 3], chron: ['航海鐘', 1, 520, 3], core: ['滿月核心', 1, 800, 4], cash: ['金庫匣', 2, 1400, 4], bell: ['啟明號船鐘', 4, 1500, 4], fuse: ['保險絲', 1, 120, 2] };
const TIER = [0, ['wire', 'can', 'rope', 'filt'], ['valve', 'chart', 'radio', 'meds', 'batt'], ['motor', 'sext', 'chron'], ['core', 'cash']], ODDS = [0, [75, 23, 2, 0], [44, 43, 12, 1], [16, 42, 35, 7], [0, 15, 47, 38]];
const BOX = { crate: ['木箱', 1.1, 1, 2], locker: ['鐵櫃', 1.0, 1, 2], chest: ['工具箱', 1.5, 2, 3], safe: ['保險箱', 4.5, 2, 2] };
const EXIT = { tunnel: '涵洞', pad: '撤離艇', tower: '舊燈塔' };
// 潮位：[秒, 高度]；人站的地面低於水面 0.35 公尺就會觸電
const TIDE = [[0, -.8], [200, -.3], [300, .9], [420, 1.9], [540, 3.0], [660, 4.4], [760, 6]], SKY = [[0, .10, .04], [240, .34, .12], [420, .72, .45], [540, .95, .8], [660, 1, 1]];
const curve = (T, t, k = 1) => { for (let i = 1; i < T.length; i++) if (t < T[i][0]) { const a = T[i - 1], b = T[i]; return a[k] + (b[k] - a[k]) * (t - a[0]) / (b[0] - a[0]); } return T[T.length - 1][k]; };
const FLOOD = [['海床', .35], ['製冰廠', 1.85], ['碼頭', 3.35], ['燈塔', 4.85]].map(([n, h]) => { let t = 0; while (curve(TIDE, t) < h) t++; return [n, t]; });
// 升級：名稱、每級說明、價格、圖示
const UP = {
  bag: ['背包', l => `${CAP[l]} 格`, [600, 1500, 3200], 'l_pack'], arm: ['護甲', l => `生命 ${100 + 25 * l}`, [500, 1200, 2600], 'u_hull'], box: ['保險盒', l => `倒下保住 ${l + 1} 件`, [900, 2600], 'l_safe'], tool: ['撬棒', l => ['一般速度', '搜索快 30%', '快 50%，雷達標出好貨'][l], [500, 1600], 'l_tool'],
  g0: ['鉚釘槍', l => l ? `強化 ${l} 級` : '原廠', [700, 1700, 3500], 'w_rivet'], g1: ['碎浪', l => l ? `強化 ${l} 級` : '原廠', [700, 1700, 3500], 'w_breaker'], g2: ['引弧', l => l ? `強化 ${l} 級` : '原廠', [700, 1700, 3500], 'w_arc'],
  kn: ['割纜刀', l => ['原廠', '加長', '加長、帶電'][l], [800, 2000], 'u_shock'] };
const CAP = [8, 11, 14, 18], KIT = { med: ['急救包', '回復 60 生命', 120, 3, 'l_med'], key: ['鑰匙', '開一扇上鎖的門', 250, 2, 'l_key'], plate: ['護甲片', '下一趟先擋 50 點傷害', 200, 1, 'i_plate'] };
// 委託：標題、目標、報酬、發話人與說明、完成後的話；key 代表附一把鑰匙
const JOB = [
  { t: '試水溫', d: '帶回總值 600 鹽票的東西', g: { val: 600 }, r: 300, i: ['小滿', '退潮了。淹了三十年的舊港露出來，十分鐘後又會回到水裡。先下去走一趟，看看什麼還值錢。'], s: ['小滿', '鹽票可以換裝備。對了，您撿回來的東西上都刻著同一個船名：啟明號。'] },
  { t: '轉開的閥門', d: '帶回 2 個黃銅閥', g: { item: 'valve', n: 2 }, r: 400, i: ['小滿', '舊港的抽水機在三十年前動過一次，沒人知道是誰開的。帶兩個黃銅閥回來，讓我看看磨損。'], s: ['小滿', '閥門是有人用手轉開的，而且很急，螺紋都花了。檢修牌上的日期是十一月三日。'] },
  { t: '那天的電', d: '接通製冰廠的配電機，再活著離開', g: { act: 'power' }, r: 600, i: ['小滿', '製冰廠裡有舊港的配電機。把它接上，我就讀得到那天晚上的用電記錄。聲音會很大，小心。'], s: ['小滿', '讀到了。十一月三日晚上，舊港把所有電力灌進抽水機，整整十一分鐘。燈塔的保險絲，就是那時候燒斷的。'] },
  { t: '船長的日誌', d: '到啟明號船長室找航海日誌', g: { act: 'log' }, r: 800, key: 1, i: ['滿月', '守燈人，我是滿月。我不會攔您。請到啟明號的船長室，我想知道他們最後寫了什麼。鑰匙放在您的背包裡。'], s: ['滿月', '船擱在港池裡，不是沉在外海。三十年來，我的記錄一直是錯的。'] },
  { t: '登岸名冊', d: '到海關保管室找登記簿', g: { act: 'names' }, r: 900, key: 1, i: ['小滿', '如果有人上岸，海關一定登記過。名冊鎖在東南邊海關的保管室，鑰匙給您了。'], s: ['小滿', '林秀滿……那是我外婆的名字。她從來沒說過，她坐過那艘船。'] },
  { t: '舊規則', d: '帶回 1 顆滿月核心', g: { item: 'core', n: 1 }, r: 1200, i: ['滿月', '我的舊核心還留在港裡，保險箱裡可能有，沉睡的大傢伙身上一定有。帶一顆回來，我才能改寫那條規則。'], s: ['滿月', '那條規則是「不要讓任何東西再沉在這裡」。可是那天晚上，沒有人沉下去。'] },
  { t: '點亮舊燈塔', d: '到製冰廠找保險絲，從舊燈塔撤離', g: { exit: 'tower' }, r: 1200, i: ['滿月', '東北角礁石上，是沈夜先生守的第一座燈塔。西邊的製冰廠一定還有保險絲，請帶一根過去把它點亮，從那裡離開。'], s: ['小滿', '燈亮起來的時候，港裡的機械全都停下來，看了好一會兒。'] },
  { t: '四十七下', d: '從二號貨艙帶回啟明號的船鐘', g: { item: 'bell', n: 1 }, r: 2500, i: ['小滿', '最後一件事。啟明號的船鐘還在二號貨艙，很重，要空出 4 格。四十七個人，該有一口鐘替他們響。'], s: ['滿月', '我數過了，四十七下，一個都沒有少。沈夜先生，您的燈只熄了十一分鐘，而那十一分鐘救了一船的人。'] }];
const FREE = { t: '自由打撈', d: '帶回總值 3,000 鹽票的東西', g: { val: 3000 }, r: 600, i: ['小滿', '委託都做完了。潮水還是每天退一次，想下去的話，我隨時幫您看著時間。'], s: ['小滿', '滿載而歸！'] };
const PAGE = { log: ['啟明號航海日誌', '十一月三日，二十三點十七分。燈塔熄了。\n我們看不見礁石，風把船推進了港口，船底破了，擱在港池裡。\n海水一直灌進來。然後，不知道是誰，替我們打開了整座港的抽水機。'], names: ['舊港海關登記簿', '啟明號，十一月四日，零點零二分登岸。\n周阿土、林秀滿、陳水生、何桂枝……\n簽名一共四十七個。最後一行寫著：「船上已經沒有人了，抽水機可以關了。」'] };

export function makeRaid(G, api) {
  const { P, store, big, $, scene, cam, TOUCH } = api, SY = () => api.sys(), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, img = n => { const m = new Image(); m.alt = ''; m.src = `ui/${n}.webp`; return m; }, ico = k => 'l_' + k;
  const s0 = store.get('port', {}), sv = { cash: 0, med: 0, key: 0, q: 0, lost: null, runs: 0, out: 0, best: 0, msg: null, own: [], eq: [], plate: 0, ...s0, up: { bag: 0, arm: 0, box: 0, tool: 0, g0: 0, g1: 0, g2: 0, kn: 0, ...s0.up } }, save = () => store.set('port', sv); sv.eq = fit(sv.eq, sv.own);
  const X = G.raid = { on: false, marks: [], bag: [], torch: 0, slow: 1, t: 0, heat: 0, sv, acts: [], near: null }; let PW, open = false, holdP = 0, seeT = 0, noiseT = 0, warned = 0, stage = 0, did, kills, pile = [], exitT = 0, evacAt = 0, evCall = null, tip = {}, lostO, quiet = 0;
  const job = () => JOB[sv.q] || FREE, used = () => X.bag.reduce((a, k) => a + ITEM[k][1], 0), val = (B = X.bag) => B.reduce((a, k) => a + ITEM[k][2], 0), cap = () => CAP[sv.up.bag], fmt = n => Math.round(n).toLocaleString();
  const roll = t => { let r = R() * 100, i = 0; for (; i < 3; i++) if ((r -= ODDS[t][i]) < 0) break; return pick(TIER[i + 1]); };

  // ── 開始與結束 ──
  X.setup = w => { PW = w; };
  const model = (n, x, y, z, ry = 0, s = 1) => { const o = G.models[n].clone(true); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); o.traverse(m => { if (m.isMesh) { m.material = PW.kitI; m.castShadow = m.receiveShadow = true; } }); scene.add(o); return o; };
  const drop = (p, items, name = '零件堆', m = 'p_old_military_crate', s = .8) => { const o = m === 's_pack' ? model(m, p.x, p.y, p.z, R() * 6, 1) : G.models[m].clone(true); if (m !== 's_pack') { o.position.copy(p); o.scale.setScalar(s); o.rotation.y = R() * 6; scene.add(o); } const b = SY().beam(p.x, p.y, p.z, '#ffcf8a', .5); b.scale.y = .16; const a = { kind: 'pile', pos: p.clone(), r: 1.9, items, name, open: true, o, b }; X.acts.push(a); pile.push(a); return a; };
  const unpile = a => { scene.remove(a.o, a.b); X.acts.splice(X.acts.indexOf(a), 1); pile.splice(pile.indexOf(a), 1); };
  const leave = items => { sv.lost = items.length ? { x: P.pos.x, y: Math.max(0, Math.min(5, W.ground(P.pos.x, P.pos.z, 0))), z: P.pos.z, items } : null; };
  X.quit = () => { if (X.on) { leave([...X.bag]); save(); } X.off(); }; // 中途離開等於把背包留在港裡
  X.off = () => { X.on = false; open = false; X.marks = []; while (pile.length) unpile(pile[0]); X.acts.forEach(a => { if (a.o) scene.remove(a.o); if (a.b) scene.remove(a.b); }); X.acts = []; $('bag').hidden = true; X.torch = 0; SY().PAD.set(22, 0, 26); };
  X.begin = () => {
    X.off(); X.on = true; const J = job(); X.t = 0; X.heat = 0; X.bag = []; X.med = 1 + sv.med; X.key = sv.key + (J.key ? 1 : 0); P.ar = sv.plate ? 50 : 0; sv.med = sv.key = sv.plate = 0; sv.runs++; sv.msg = null; save(); stage = 0; warned = 0; kills = 0; did = new Set(); exitT = 0; evacAt = 0; evCall = null; holdP = 0; tip = {}; quiet = 0; SY().fresh = -1e9;
    // 容器內容：固定藏兩根保險絲，委託要的東西一定找得到
    const B = PW.boxes; for (const b of B) { PW.swing(b, 0); b.open = false; b.sw = 0; b.items = []; const q = BOX[b.k], n = q[2] + (R() * (q[3] - q[2] + 1) | 0); for (let i = 0; i < n; i++) b.items.push(roll(b.t)); b.ex = R() < .10 ? 'med' : R() < .07 ? 'key' : R() < [0, 0, .02, .07, .20][b.t] ? 'mod' : null; X.acts.push({ kind: 'box', pos: b.pos, r: 2.0, b, items: b.items }); }
    const hide = (k, n, f) => { const c = B.filter(f); while (n-- > 0 && c.length) c.splice(R() * c.length | 0, 1)[0].items.unshift(k); }; hide('fuse', 1, b => b.pos.x < -25 && b.pos.y > 1 && b.pos.y < 2); hide('fuse', 1, b => b.t === 2 && b.pos.x > -10); if (J.g.item === 'valve') hide('valve', 4, b => b.t === 2); if (J.g.item === 'core') hide('core', 1, b => b.k === 'safe');
    L.door.forEach((d, i) => { W.setDoor(i, true); PW.doors[i].visible = true; PW.doors[i].position.y = d[4]; X.acts.push({ kind: 'door', i, r: 2.3, pos: new V((d[0] + d[2]) / 2, d[4], (d[1] + d[3]) / 2) }); });
    for (const k in L.beacon) { const [x, z, y] = L.beacon[k]; X.acts.push({ kind: 'call', k, r: 2.4, pos: new V(x, y, z) }); }
    const st = (k, m, s = 1.4) => { const [x, z, y, r] = L.story[k], o = model(m, x, y + (k === 'names' ? 1 : 0), z, r, s), b = SY().beam(x, y, z, '#8fe9ff', .5); b.scale.y = .2; X.acts.push({ kind: 'story', k, r: 2.2, pos: new V(x, y, z), o, b, items: k === 'bell' ? ['bell'] : null }); };
    if (J.g.act === 'power') st('power', 's_dyn', 1); if (J.g.act === 'log') st('log', 's_paper'); if (J.g.act === 'names') st('names', 's_paper'); if (J.g.item === 'bell') st('bell', 's_bell', 1);
    if (sv.lost) { const l = sv.lost; X.lost = drop(new V(l.x, l.y, l.z), [...l.items], '您遺失的背包', 's_pack'); sv.lost = null; save(); } else X.lost = null;
    const s = pick(L.start); for (const [t, x, z] of L.guard) { if (t !== 'brute' && (R() < .16 || Math.hypot(x - s[0], z - s[1]) < 15)) continue; G.wave = 2; const e = G.en.spawn(t, x, z, W.ground(x, z) + (t === 'lantern' ? 2.6 : 0)); e.yaw = R() * 6.28; if (t === 'brute') e.asleep = true; else e.calm = true; }
    G.wave = 1; P.pos.set(s[0], W.ground(s[0], s[1]), s[1]); P.yaw = s[2]; P.max = 100 + 25 * sv.up.arm; P.hp = P.max; G.water = -.8; api.night().sky(SKY[0][1], SKY[0][2], .1, true); G.state = 'play'; api.show(null); draw(true);
    big('沉港', J.d); A.play('tide', .5, .8); G.later(2.5, () => G.say(...J.i, 9)); G.later(13, () => X.on && !tip.a && G.say('小滿', `按住 ${TOUCH ? '「使用」' : 'E'} 搜箱子。機械還沒發現您，別急著開槍，槍聲會把牠們全引來。`, 7));
  };
  X.end = k => {
    const win = k !== 'dead'; if (win) G.goal.on('evac'); const J = job(), tower = k === 'tower', got = [...X.bag].sort((a, b) => ITEM[b][2] - ITEM[a][2]); G.state = 'end'; api.unlock(); open = false; $('bag').hidden = true; SY().prep = 0; A.music.level = 0; let gain = 0, keep = got, done = false;
    if (win) { gain = val(got) * (tower ? 1.25 : 1); const g = J.g; done = g.val ? val(got) >= g.val : g.item ? got.filter(x => x === g.item).length >= g.n : g.act ? did.has(g.act) : g.exit === k; if (done) { gain += J.r; sv.msg = J.s; if (sv.q < JOB.length) sv.q++; } sv.out++; sv.med = Math.min(3, X.med - 1 > 0 ? X.med - 1 : 0); sv.key = Math.min(2, X.key); }
    else { keep = got.slice(0, sv.up.box + 1); const lost = got.slice(keep.length); gain = val(keep); leave(lost); }
    gain = Math.round(gain); sv.cash += gain; sv.best = Math.max(sv.best, win ? gain : 0); save(); G.score = Math.round(gain * 1.5) + kills * 40; SY().pay(G.score, win);
    $('e1').textContent = win ? { tunnel: '從涵洞離開', evac: '搭上撤離艇', tower: '舊燈塔亮了' }[k] : '被潮水留下'; $('e2').textContent = win ? done ? `委託「${J.t}」完成，另得 ${fmt(J.r)} 鹽票。` : `委託「${J.t}」還沒完成：${J.d}。` : sv.lost ? `保險盒保住 ${keep.length} 件。其餘的留在原地，下一趟還撿得回來，再倒下就沒了。` : keep.length ? `保險盒保住了 ${keep.length} 件。` : '這一趟什麼也沒帶回來。';
    api.stats([['鹽票', '+' + fmt(gain)], ['擊毀', kills], ['時間', `${X.t / 60 | 0}:${String(Math.floor(X.t % 60)).padStart(2, '0')}`]]); $('loot').hidden = !keep.length; $('loot').replaceChildren(...keep.map(k => { const s = el('span'); s.append(img(ico(k)), el('b', '', fmt(ITEM[k][2]))); s.title = ITEM[k][0]; return s; }));
    $('again').textContent = '回倉庫'; $('again').onclick = () => api.base(); api.show('end'); X.off(); X.done = done;
  };

  // ── 倉庫 ──
  const held = i => sv.own.includes(sv.eq[i]) && byId(sv.eq[i]) || BASE[i]; // 這個槍位現在帶哪一把
  X.base = () => {
    const J = job(), M = sv.msg, lvl = (n, m) => { const s = el('i', 'pip'); for (let i = 0; i < m; i++) s.append(el('u', i < n ? 'on' : '')); return s; }; $('bcash').textContent = fmt(sv.cash); $('bmsg').hidden = !M; if (M) $('bmsg').replaceChildren(el('b', '', M[0]), document.createTextNode(M[1])); $('bjn').textContent = sv.q < JOB.length ? `委託 ${sv.q + 1}/${JOB.length}` : '委託全部完成'; $('bjt').textContent = J.t; $('bjd').textContent = J.d; $('bjr').textContent = `報酬 ${fmt(J.r)}`; $('bji').replaceChildren(el('b', '', J.i[0]), document.createTextNode(J.i[1])); $('blost').hidden = !sv.lost; if (sv.lost) $('blost').textContent = `港裡還有您遺失的背包，裡面有 ${sv.lost.items.length} 件，值 ${fmt(val(sv.lost.items))}。`;
    const buy = (c, f) => { if (sv.cash < c) { A.play('err', .5); return; } sv.cash -= c; f(); save(); A.play('ok', .6, 1.2); X.base(); };
    $('bup').replaceChildren(...Object.entries(UP).map(([k, [n, d, c, im]]) => { if (/^g\d$/.test(k)) { const a = held(+k[1]); n = `${+k[1] + 1} 號槍：${a.name}`; im = a.id; } const l = sv.up[k], mx = l >= c.length, b = el('button', 'upg'), t = el('span'); t.append(el('strong', '', n), el('small', '', mx ? d(l) : `${d(l)} → ${d(l + 1)}`), lvl(l, c.length)); b.append(img(im), t, el('em', '', mx ? '滿級' : fmt(c[l]))); b.disabled = mx; b.classList.toggle('no', !mx && sv.cash < c[l]); b.onclick = () => buy(c[l], () => sv.up[k]++); return b; }),
      ...Object.entries(KIT).map(([k, [n, d, c, m, im]]) => { const l = sv[k], mx = l >= m, b = el('button', 'upg kit'), t = el('span'); t.append(el('strong', '', n), el('small', '', k === 'med' ? `${d}，每趟免費帶 1 個` : d), lvl(l, m)); b.append(img(im), t, el('em', '', mx ? '帶滿' : fmt(c))); b.disabled = mx; b.classList.toggle('no', !mx && sv.cash < c); b.onclick = () => buy(c, () => sv[k]++); return b; }),
      ...ARMS.filter(a => a.salt).map(a => { const has = sv.own.includes(a.id), shut = !has && a.lv && !SY().open(a.lv), on = held(a.slot) === a, b = el('button', 'upg'), t = el('span'); t.append(el('strong', '', `${a.name}・${a.kd}`), el('small', '', on ? `裝備中，點一下換回${BASE[a.slot].name}` : has ? `換上，取代${BASE[a.slot].name}` : `${a.slot + 1} 號槍，${SLOT[a.slot]}。${shut ? `等級 ${a.lv} 解鎖` : '買了就一直是您的'}`)); b.append(img(a.id), t, el('em', '', has ? on ? '裝備中' : '換上' : shut ? `${a.lv} 級` : fmt(a.salt))); b.disabled = !!shut; b.title = a.note; b.classList.toggle('no', !has && sv.cash < a.salt); b.classList.toggle('on', on); b.onclick = () => has ? (sv.eq[a.slot] = on ? null : a.id, save(), A.play('sw', .5), X.base()) : buy(a.salt, () => { sv.own = [...sv.own, a.id]; sv.eq[a.slot] = a.id; }); return b; }));
  };
  X.level = () => curve(TIDE, X.t);
  X.ups = () => ({ ...(sv.up.kn > 0 && { edge: 1 }), ...(sv.up.kn > 1 && { shock: 1 }) });
  X.sys = () => ({ scrap: 0, gl: [sv.up.g0, sv.up.g1, sv.up.g2], gm: [null, null, null], perks: {}, arms: { own: sv.own, eq: [0, 1, 2].map(i => held(i).id) } });

  // ── 守衛：看見、聽見才會追 ──
  X.alert = (e, chain = 1) => { if (!e.alive || !e.calm) return; e.calm = false; e.al = 0; e.goal = null; e.cd = .5 + R() * .8; e.m.visible = true; e.lost = 0; X.heat += 4; A.play('hit3', .5 * G.vol(e.pos), .6, G.pan(e.pos)); if (chain) for (const o of G.en.list) if (o.calm && o.pos.distanceTo(e.pos) < 8 && W.canSee(t1.copy(o.pos).setY(o.pos.y + 1.2), t2.copy(e.pos).setY(e.pos.y + 1.2))) G.later(.4 + R() * .6, () => X.on && X.alert(o, 0)); if (!tip.see) { tip.see = 1; G.later(.6, () => G.say('小滿', '被發現了！撐過去，或是跑遠一點，牠們會跟丟。', 4)); } };
  G.alert = e => X.alert(e);
  X.noise = (p, r) => { const inn = W.ceil(p.x, p.z) < 90; for (const e of G.en.list) { if (!e.calm && !e.asleep) continue; const q = (W.ceil(e.pos.x, e.pos.z) < 90) === inn ? r : r * .6, d = Math.hypot(e.pos.x - p.x, (e.pos.y - p.y) * 1.5, e.pos.z - p.z); if (d > q) continue; if (e.asleep) { if (d < q * .45) e.warn = (e.warn || 0) + .4; } else G.later(.1 + R() * .7, () => X.on && X.alert(e, 0)); } };
  X.shot = g => { X.heat += g.heat; if (G.time - quiet > .4) { quiet = G.time; X.noise(P.pos, g.noise); } };
  X.killed = e => { kills++; if (!G.quiet) X.heat += 3; const c = G.en.center(e, new V()), y = W.ground(e.pos.x, e.pos.z, 0); if (y > 6) return; c.y = y; if (e.type === 'brute') { X.key++; drop(c, ['core', 'motor'], '蟄伏的核心艙'); big('拿到鑰匙', '殘骸裡還有好東西'); } else if (R() < .13) drop(c, [roll(2)], '機械殘骸', undefined, .7); };
  const sight = dt => {
    if ((seeT -= dt) > 0) return; seeT = .2; const eye = t2.set(P.pos.x, P.pos.y + P.eye * .85, P.pos.z).clone(), dark = 1 - W.ENV.nite.value * .3; X.watch = [];
    for (const e of G.en.list) {
      if (e.calm) { const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, d = Math.hypot(dx, dz), dy = Math.abs(P.pos.y - e.pos.y); let up = 0; if (d < 18 * dark && dy < 6) { const f = (Math.sin(e.yaw) * dx + Math.cos(e.yaw) * dz) / (d || 1); if ((f > .35 || d < 3.2) && W.canSee(t1.set(e.pos.x, e.pos.y + (e.type === 'lantern' ? 0 : 1.1), e.pos.z), eye)) up = (d < 5 ? 3.4 : d < 10 ? 1.5 : .8) * (P.run ? 1.4 : 1) * (P.slide > 0 ? .6 : 1); } e.al = clamp((e.al || 0) + (up ? up * .2 : -.09), 0, 1); if (e.al >= 1) X.alert(e); else if (e.al > .12) X.watch.push(e); }
      else if (!e.asleep && !e.hunt) { const d = e.pos.distanceTo(P.pos); e.lost = d > 24 && !W.canSee(t1.set(e.pos.x, e.pos.y + 1.1, e.pos.z), eye) ? (e.lost || 0) + .2 : 0; if (e.lost > 9) { e.calm = true; e.home = null; e.al = 0; e.wind = 0; } } }
  };
  // 獵隊：從看不見的地方冒出來
  const place = () => { for (let n = 0; n < 90; n++) { const a = R() * 6.28, r = 19 + R() * 14, x = P.pos.x + Math.cos(a) * r, z = P.pos.z + Math.sin(a) * r; if (Math.max(Math.abs(x), Math.abs(z)) > L.half - 2) continue; const y = W.ground(x, z); if (y > 5 || W.ceil(x, z) < 90 || !G.flowC.dir(x, z, t1) || (n < 60 && W.canSee(t1.set(x, y + 1.2, z), cam.position))) continue; return [x, y, z]; } return null; };
  const hunt = (n, why) => { const T = ['pincer', 'pincer', 'pincer', 'roller', 'lantern', ...(stage > 0 ? ['hook', 'pincer', 'roller'] : []), ...(stage > 1 ? ['tender', 'sluice', 'lantern'] : [])]; if (why) { big('獵隊出動', why); A.play('tide', .7, 1.6); } for (let i = 0; i < n; i++) G.later(.4 + i * .35, () => { if (!X.on || G.state !== 'play' || G.en.list.filter(e => !e.calm && !e.asleep).length >= (TOUCH ? 9 : 13)) return; const q = place(); if (!q) return; let t = pick(T); if (G.en.list.filter(e => e.type === t && !e.calm).length >= ({ sluice: 1, tender: 1, hook: 2 }[t] || 9)) t = 'pincer'; const e = G.en.spawn(t, q[0], q[2], q[1] + (t === 'lantern' ? 5 : -.6)); e.hunt = 1; G.fx.spray(t1.set(q[0], Math.max(q[1], G.water) + .2, q[2]), 8, 5, '#c9b79a', .1); }); };

  // ── 互動 ──
  const cheapest = need => { const B = X.bag.map((k, i) => [i, ITEM[k][2] / ITEM[k][1]]).filter(([i]) => !(job().g.item === X.bag[i] || X.bag[i] === 'fuse')).sort((a, b) => a[1] - b[1]), out = []; let f = cap() - used(); for (const [i] of B) { if (f >= need) break; out.push(i); f += ITEM[X.bag[i]][1]; } return f >= need ? out : null; };
  const plan = k => { const n = ITEM[k][1]; if (used() + n <= cap()) return { ok: 1 }; const c = cheapest(n); if (c && (val(c.map(i => X.bag[i])) < ITEM[k][2] || k === job().g.item)) return { ok: 1, out: c }; return { ok: 0 }; };
  const best = a => { let b = 0, bv = -1; a.items.forEach((k, i) => { const v = (plan(k).ok ? 1e6 : 0) + (k === job().g.item ? 1e5 : 0) + ITEM[k][2]; if (v > bv) { bv = v; b = i; } }); return b; };
  const holdT = a => a.kind === 'box' ? BOX[a.b.k][1] * [1, .7, .5][sv.up.tool] : a.k === 'power' ? 5 : 0;
  const live = a => a.kind === 'box' ? !a.b.open || a.items.length : a.kind === 'door' ? !a.open : a.kind === 'call' ? !SY().evac : a.kind === 'story' ? !a.done : a.items.length;
  X.prompt = () => {
    const a = X.near; if (!a || G.state !== 'play') return null; const E = { c: 0, p: 0 };
    if (a.kind === 'box' && !a.b.open) return { ...E, t: `搜索${BOX[a.b.k][0]}`, d: `按住${a.b.k === 'safe' ? '，開鎖會有聲音' : ''}`, p: holdP };
    if (a.kind === 'door') return X.key > 0 ? { ...E, t: '用鑰匙開門', d: `身上有 ${X.key} 把` } : { t: '門鎖住了', d: '需要鑰匙：倉庫有賣，櫃子裡也找得到' };
    if (a.kind === 'call') { if (a.k === 'pad') return evacAt > X.t ? { t: '撤離艇還在回程', d: `${Math.ceil(evacAt - X.t)} 秒後可以再叫` } : { ...E, t: '呼叫撤離艇', d: '35 秒後到，會驚動整座港' }; return X.bag.includes('fuse') ? { ...E, t: '裝上保險絲', d: '點亮燈塔，20 秒後來接，價值多 25%' } : { t: '舊燈塔沒有電', d: '找一根保險絲：製冰廠一定有' }; }
    if (a.kind === 'story' && !a.items) return { ...E, t: a.k === 'power' ? '接通配電機' : a.k === 'log' ? '讀航海日誌' : '讀登記簿', d: a.k === 'power' ? '按住 5 秒，聲音很大' : '委託目標', p: holdP };
    const k = a.items[best(a)], q = plan(k), I = ITEM[k], d = `${I[1]} 格・${fmt(I[2])} 鹽票`; return q.ok ? q.out ? { ...E, t: `換成${I[0]}`, d: `${d}，丟下${q.out.map(i => ITEM[X.bag[i]][0]).join('、')}`, im: ico(k) } : { ...E, t: `拿取${I[0]}`, d: d + (a.items.length > 1 ? `　還有 ${a.items.length - 1} 件` : ''), im: ico(k) } : { t: `${I[0]}放不下`, d: `${d}，${TOUCH ? '點背包' : `按 ${G.kt("Tab")}`} 丟東西`, im: ico(k) };
  };
  const opened = a => { const b = a.b; b.open = true; b.sw = .001; tip.a = 1; A.play('door', .5, b.k === 'safe' ? .8 : 1.5); if (b.k === 'safe') { X.heat += 8; X.noise(b.pos, 12); } if (b.ex) { const x = b.ex; b.ex = null; if (x === 'mod') { const u = api.mod(); if (u) { G.later(.5, () => { big(`改裝：${u[1]}`, u[2]); A.play('ok', .7, 1.3); }); return; } } G.later(.4, () => { if (x === 'key') X.key++; else X.med++; big(x === 'key' ? '找到鑰匙' : '找到急救包', x === 'key' ? '可以開一扇上鎖的門' : TOUCH ? '點「急救」使用' : `按 ${G.kt("KeyX")} 使用`); A.play('pick', .6, 1.2); }); } };
  const act = a => { // 按住完成，或單按
    if (a.kind === 'box' && !a.b.open) return opened(a);
    if (a.k === 'power') { did.add('power'); a.done = 1; a.o.getObjectByName('on') && (a.o.getObjectByName('on').visible = true); scene.remove(a.b); X.heat += 45; X.noise(a.pos, 26); A.play('thrust', .8, .6); big('配電機接通了', '活著離開，委託就完成'); hunt(3); G.later(2, () => G.say('小滿', '收到記錄了，正在解讀。快離開那裡，牠們都聽到了！', 5)); return; }
    if (a.kind === 'story' && !a.items) { did.add(a.k); a.done = 1; scene.remove(a.o, a.b); A.play('pick', .8, .7); G.state = 'note'; api.unlock(); const [h, t] = PAGE[a.k]; $('nt1').textContent = h; $('nt2').textContent = t; $('nt3').textContent = '帶著它活著離開，委託就完成'; api.show('note'); return; }
    if (a.kind === 'door') { if (X.key < 1) { A.play('err', .5); return; } X.key--; a.open = 1; A.play('door', .9, .7); X.noise(a.pos, 8); W.setDoor(a.i, false); return; }
    if (a.kind === 'call') { if (a.k === 'pad') { if (evacAt > X.t) { A.play('err', .5); return; } evCall = 'evac'; SY().PAD.set(...[L.exit.pad[0], L.exit.pad[2], L.exit.pad[1]]); SY().startEvac(); G.say('小滿', '撤離艇出發了，三十五秒！牠們也聽到了，守住停機坪！', 5); } else { const i = X.bag.indexOf('fuse'); if (i < 0) { A.play('err', .5); return; } X.bag.splice(i, 1); evCall = 'tower'; SY().PAD.set(L.exit.tower[0], L.exit.tower[2], L.exit.tower[1]); SY().startEvac(); SY().evac.t = 15; A.bell(3); A.play('bigboom', .5, 1.6); big('舊燈塔亮了', '守住礁石，撤離艇馬上到'); } a.b2 = 1; X.heat += 30; hunt(4 + stage); G.later(13, () => X.on && SY().evac && hunt(3 + stage)); draw(true); return; }
    const i = best(a), k = a.items[i], q = plan(k); if (!q.ok) { A.play('err', .5); return; } a.items.splice(i, 1); if (q.out) { for (const j of [...q.out].sort((x, y) => y - x)) a.items.push(...X.bag.splice(j, 1)); } X.bag.push(k); A.play('pick', .55, ITEM[k][3] > 2 ? 1.3 : 1); if (ITEM[k][3] > 3) A.play('ok', .5, 1.4); if (a.kind === 'story') { a.done = 1; scene.remove(a.o, a.b); A.bell(1); if (q.out) drop(a.pos, a.items); } if (a.kind === 'pile' && !a.items.length) unpile(a); draw(true);
    if (k === 'fuse' && !tip.f) { tip.f = 1; G.say('小滿', '這根保險絲能點亮東北角的舊燈塔。從那裡走，東西能多賣兩成五。', 6); }
  };
  // 隔著牆或鎖住的門不能拿（櫃子、箱子本身不算牆）
  const wall = (a, x, z, y) => { if (a.kind === 'door') return false; const h = Math.max(y, a.pos.y) + 2.3, dx = a.pos.x - x, dz = a.pos.z - z, l = Math.hypot(dx, dz), n = Math.ceil(l / .12); for (let i = 1; i < n; i++) if (W.ground(x + dx * i / n, z + dz * i / n) > h) return true; return false; }; X.wall = wall;
  X.use = () => { const a = X.near; if (a && live(a) && !holdT0(a)) act(a); }; const holdT0 = a => (a.kind === 'box' && !a.b.open) || (a.k === 'power' && !a.done);
  X.heal = () => { if (X.med < 1 || P.hp >= P.max || G.state !== 'play') { A.play('err', .4); return; } X.med--; P.hp = Math.min(P.max, P.hp + 60); P.hurtT = 9; A.play('pick', .7, .9); G.fx.spray(t1.copy(P.pos).setY(P.pos.y + 1), 12, 3, MINT, .05); big('急救包', `生命 +60，還有 ${X.med} 個`); };
  X.toss = i => { const k = X.bag[i]; if (!k) return; X.bag.splice(i, 1); A.play('sw', .4, .8); const n = pile.find(a => a.pos.distanceTo(P.pos) < 2); if (n) n.items.push(k); else drop(t1.copy(P.pos).setY(W.ground(P.pos.x, P.pos.z, 0)), [k], '丟下的東西', undefined, .7); draw(true); };
  X.goods = far => PW.boxes.filter(b => !b.open && b.t > 2 && b.pos.distanceTo(P.pos) < far).sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos)).slice(0, 6).map(b => ({ p: new V(b.pos.x, b.pos.y + 1.2, b.pos.z), l: BOX[b.k][0], in: 1 }));
  X.panel = () => { open = !open; A.play('click', .4, open ? 1.2 : .9); draw(true); };
  X.key_ = c => { if (c === 'Tab') { X.panel(); return true; } if (c === 'KeyX') { X.heal(); return true; } if (open && /^Digit\d$/.test(c)) { X.toss((+c[5] || 10) - 1); return true; } return false; };
  X.close = () => { if (G.state !== 'note') return; G.state = 'play'; api.show(null); api.lock(); };
  X.missed = () => { evacAt = X.t + 45; evCall = null; big('撤離艇走了', '45 秒後可以再叫一次'); };
  X.arrive = () => X.end(evCall || 'evac');

  // ── 每格 ──
  X.update = dt => {
    X.t += dt; const t = X.t, u = used() / cap(); X.slow = 1 - .22 * u * Math.sqrt(u); G.wave = 1 + Math.min(7, t / 95 | 0);
    if (P.grabbed > 0) P.grabbed -= dt; if ((noiseT -= dt) <= 0) { noiseT = .45; if (P.run && P.ground) X.noise(P.pos, 6.5); }
    sight(dt); X.heat += dt * (t > 540 ? 2 : .14); if (X.heat >= 100) { X.heat = 25; hunt(3 + stage + (G.cfg.diff > 1 ? 1 : 0), '滿月的舊命令：清空港區'); }
    const fl = FLOOD.findIndex(f => t < f[1]); if (fl !== stage && fl > 0) { stage = fl; X.heat += 30; big(`${FLOOD[fl - 1][0]}淹沒了`, FLOOD[fl] ? `接下來是${FLOOD[fl][0]}` : ''); A.play('tide', .8); }
    const nx = FLOOD[stage]; if (nx && t > nx[1] - (stage === 1 ? 110 : 40) && warned <= stage) { warned = stage + 1; G.say('小滿', ['海床再四十秒就會淹沒，水會帶電！要從涵洞走就趁現在，人在製冰廠的話，先往東邊走。', '水還淺，現在涉水去碼頭還來得及！再晚製冰廠就出不來了！', '碼頭也要淹了！現在就叫撤離艇，不然只剩舊燈塔！', '最後一點時間了，快走！'][stage], 6); A.play('err', .5, .7); }
    if (G.water > P.pos.y + 1.5) { P.hp -= 11 * dt; P.hurtT = 0; G.soak(11 * dt); if (P.hp <= 0) { P.hp = .1; G.hurt(1, null, '帶電的海水', 1); if (G.state !== 'play') return; } }
    // 最近的互動點：看著的優先
    let nb = null, bs = 9; const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw); for (const a of X.acts) { if (!live(a)) continue; const dx = a.pos.x - P.pos.x, dz = a.pos.z - P.pos.z, d = Math.hypot(dx, dz); if (d > a.r + (a === X.near ? .2 : 0) || Math.abs(a.pos.y - P.pos.y) > 1.6 || wall(a, P.pos.x, P.pos.z, P.pos.y)) continue; const s = d - (dx * fx + dz * fz) / (d || 1) * 1.4 - (a.kind === 'story' ? 1.5 : 0); if (s < bs) { bs = s; nb = a; } } if (nb !== X.near) { X.near = nb; holdP = 0; }
    if (nb && holdT0(nb) && (G.K.KeyE || G.inp.use)) { const h = holdP; holdP += dt / holdT(nb); if (Math.floor(h * 5) !== Math.floor(holdP * 5)) A.play('click', .35, .8 + holdP * .5); if (holdP >= 1) { holdP = 0; act(nb); if (G.state !== 'play') return; } } else holdP = Math.max(0, holdP - dt * 2);
    for (const b of PW.boxes) if (b.sw > 0 && b.sw < 1) { b.sw = Math.min(1, b.sw + dt * 2.6); PW.swing(b, 1 - (1 - b.sw) ** 3); }
    for (const a of X.acts) if (a.kind === 'door' && a.open && a.open < 2) { a.open += dt * .8; PW.doors[a.i].position.y = a.pos.y - (a.open - 1) * 2.8; if (a.open >= 2) PW.doors[a.i].visible = false; }
    // 涵洞
    const T = L.exit.tunnel, inn = G.water < .5 && Math.hypot(P.pos.x - T[0], P.pos.z - T[1]) < 2.4 && P.pos.y < 1; exitT = inn ? exitT + dt : Math.max(0, exitT - dt * 2); if (exitT >= 3) { X.end('tunnel'); return; }
    if (R() < dt * 6) G.fx.spray(t1.set(-43, .4 + R() * 2, T[1] + (R() - .5) * 2), 1, .6, MINT, .05, null, 0, 1.2);
  };
  X.fx = dt => { if (!X.on && G.mode !== 'raid') return; const inn = W.ceil(cam.position.x, cam.position.z) > cam.position.y && W.ceil(cam.position.x, cam.position.z) < 90, n = W.ENV.nite.value; X.inn = (X.inn || 0) + ((inn ? 1 : 0) - (X.inn || 0)) * Math.min(1, dt * 4); if (X.on && G.state !== 'pause') api.night().sky(curve(SKY, X.t, 1), curve(SKY, X.t, 2), .05); X.torch = X.on ? Math.max(n, X.inn * .55) : 0; W.BAKE.value.set(5.5 + n * 1.5, 5.5 * (1 - n * .86)); const r = api.night().rain; r.visible = W.ENV.storm.value > .02 && !inn; X.mark(); };
  X.mark = () => { const M = X.marks = []; if (!X.on) return; const p = (x, y, z, l, c) => M.push({ p: new V(x, y, z), l, c }), e = L.exit; if (G.water < .3) p(e.tunnel[0], 1.6, e.tunnel[1], EXIT.tunnel, 'ship'); if (evCall !== 'tower') p(SY().evac ? e.pad[0] : L.beacon.pad[0], 5, SY().evac ? e.pad[1] : L.beacon.pad[1], SY().evac ? '登艇點' : EXIT.pad, 'ship'); if (X.bag.includes('fuse') || evCall === 'tower' || job().g.exit) p(evCall ? e.tower[0] : L.beacon.tower[0], 6.4, evCall ? e.tower[1] : L.beacon.tower[1], evCall === 'tower' ? '登艇點' : EXIT.tower, 'ship'); for (const a of X.acts) if (a.kind === 'story' && !a.done) p(a.pos.x, a.pos.y + 1.7, a.pos.z, '委託'); if (X.lost && X.acts.includes(X.lost)) p(X.lost.pos.x, X.lost.pos.y + 1.4, X.lost.pos.z, '遺失的背包'); for (const e of X.watch || []) if (e.alive && e.calm) p(e.pos.x, e.pos.y + (e.type === 'lantern' ? 1 : 1.9), e.pos.z, '', e.al > .55 ? 'bad eye' : 'eye'); };

  // ── 介面 ──
  const draw = f => { $('bag').hidden = !X.on; $('bag').classList.toggle('open', open); $('hud').classList.toggle('pack', open && X.on); $('bgl').classList.toggle('two', X.bag.length > 5); $('bgl').replaceChildren(...X.bag.map((k, i) => { const b = el('button', 'it t' + ITEM[k][3]), s = el('span'); s.append(el('strong', '', ITEM[k][0]), el('small', '', `${ITEM[k][1]} 格・${fmt(ITEM[k][2])}`)); if (!TOUCH) b.append(el('u', '', i < 10 ? '' + (i + 1) % 10 : '')); b.append(img(ico(k)), s); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); X.toss(i); }); return b; })); $('bgh').textContent = X.bag.length ? TOUCH ? '點一下丟掉' : '按數字鍵丟掉' : '背包是空的'; };
  X.hud = set => {
    const f = FLOOD[stage], s = f ? Math.max(0, f[1] - X.t) : 0; set('wv', f ? `${f[0]} ${s / 60 | 0}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '全港淹沒'); set('lf', f ? '後淹沒' : ''); $('prb').style.width = f ? clamp(s / (f[1] - (FLOOD[stage - 1]?.[1] || 0)), 0, 1) * 100 + '%' : 0; $('top').classList.toggle('hot', s < 40);
    const u = used(), c = cap(), J = job(), g = J.g; set('ob', `${J.t}：${g.val ? `${fmt(val())}/${fmt(g.val)}` : g.item ? `${ITEM[g.item][0]} ${X.bag.filter(k => k === g.item).length}/${g.n}` : did.has(g.act) ? '完成了，活著離開' : J.d}`); set('rbn', `${u}/${c}`); const bb = $('rbb'); bb.style.width = u / c * 100 + '%'; set('rbv', fmt(val())); set('rhn', X.heat > 75 ? '獵隊將至' : X.heat > 40 ? '升高' : '低'); $('rhb').style.width = Math.min(100, X.heat) + '%'; $('rhr').classList.toggle('bad', X.heat > 70); set('rmn', '' + X.med); set('rkn', '' + X.key);
    const e = SY().evac; if (!e && exitT > 0) { $('evb').hidden = false; set('evt', '進入涵洞'); $('evh').style.width = exitT / 3 * 100 + '%'; } const q = X.near && G.state === 'play' ? holdP : 0; $('pkb').style.width = q * 100 + '%';
  };
  X.radar = (rc, k) => {
    const q = (x, z, c, r, edge) => { x = (x - P.pos.x) * k; z = (z - P.pos.z) * k; const d = Math.hypot(x, z), h = 128; if (d > h) { if (!edge) return; x *= h / d; z *= h / d; } rc.fillStyle = c; rc.beginPath(); rc.arc(x, z, r, 0, 7); rc.fill(); };
    for (const b of PW.boxes) if (!b.open) { const good = sv.up.tool > 1 && b.t > 2; if (good || b.pos.distanceTo(P.pos) < 13) q(b.pos.x, b.pos.z, good ? '#ffc46a' : 'rgba(255,217,138,.75)', good ? 8 : 6); } for (const a of X.acts) if (a.kind === 'door' && !a.open) q(a.pos.x, a.pos.z, '#8cc4ff', 8); for (const m of X.marks) if (m.l) { q(m.p.x, m.p.z, m.c === 'ship' ? '#7dffd6' : '#ffd98a', 12, 1); q(m.p.x, m.p.z, '#07282b', 5, 1); } };
  return X;
}
