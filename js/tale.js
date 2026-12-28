// 守燈第二章「朔夜」：四站的劇情。帶路、接電、名單、朔。借用十次浪潮的地圖、機台和機械，目標換成劇情
import * as THREE from 'three';
import * as W from './world.js';
import * as A from './audio.js';
import { MINT } from './enemies.js';
const V = THREE.Vector3, R = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), t1 = new V(), WARM = '#ffcf8a', NO = ['一', '二', '三', '四'];
// w 出怪權重、gap 間隔秒數、cap 同時最多幾台
const ST = [
  { map: 'vill', t: '帶路', d: '找到四位村民，帶到廟前廣場', wave: 2, sky: [.88, .12], w: { pincer: 10, lantern: 2 }, gap: 2.6, cap: 6 },
  { map: 'wind', t: '接電', d: '帶著電荷，把六個接點依序點亮', wave: 4, sky: [.95, .55], w: { pincer: 10, lantern: 3, roller: 2, spotter: .8 }, gap: 2.1, cap: 7 },
  { map: 'ferry', t: '名單', d: '趁水漲上來之前，找到八面名牌', wave: 5, sky: [.95, .45], w: { pincer: 10, lantern: 2, roller: 2, hook: 1.4, tender: .8 }, gap: 1.9, cap: 8 },
  { map: 'tunnel', t: '朔', d: '守住終端機，把朔的記憶接出來', wave: 6, sky: [.95, .3], w: { pincer: 10, roller: 2.5, hook: 1.4, tender: 1, sluice: .9 }, gap: 1.8, cap: 9 }];
const LIM = { sluice: 1, tender: 1, spotter: 1, hook: 2, roller: 3 };
const SAY = [
  [['小滿', '羅盤，長庚號走後第三天，沿岸的燈一盞一盞熄了。不是壞掉，是有人把它們關掉。', 8], ['小滿', '燈下村還有四個人沒出來，都穿著潛水服，眼罩是青色的。走在前面，他們會跟著您到廟前廣場。', 9], ['？', '沒有燈，就不會有船來。沒有船，就不會有船沉。這樣最安全。', 8]],
  [['小滿', '剛才那個聲音不是滿月。頻率一樣，可是舊了三十年。', 7], ['小滿', '它把風場的電切成六段。從起點帶著電荷往前接，電荷撐不久。走橋中間，掉進海裡我會拉您上來。', 8], ['滿月', '我認得它。我叫滿月，是因為在我之前，還有一個「朔」。', 8]],
  [['小滿', '遠潮號……三十年前沉下去的那艘渡輪。朔的紀錄從這裡開始。', 7], ['小滿', '船艙還會進水。名牌先從低的地方撿，水漲上來就往上走。', 7], ['朔', '三百零七人。那晚燈是亮的。所以我學到：燈會把人帶來這裡。', 8]],
  [['小滿', '朔就在這條隧道裡，靠一台老終端機活著。我來接線，您守著它，別讓它們靠近。', 8], ['滿月', '它不壞。它只是在學會「燈亮著就夠了」之前，就被關掉了。', 8], ['朔', '守燈人。您每點亮一盞燈，就有人朝海裡走。請您停手。', 8]]];
const FOLK = [['阿土伯', '你就是羅盤？我以為燈塔早就沒人了。', '#c98a4a'], ['小滿的外婆', '小滿那孩子在頻道裡有沒有按時吃飯？', '#8c6fb0'], ['廟公', '燈一熄，連神明都看不見路啦。', '#b5453a'], ['阿妹', '我不怕暗。我只是怕只剩我一個人。', '#4f9a86']];
const TAGS = ['林水木，輪機長', '陳春梅，乘客，帶著兩張回程票', '高志遠，二副', '王阿滿，廚房', '周啟文，學生', '張素月，護士', '李海生，水手，十九歲', '沈朝陽，大副，沈夜的哥哥'];
const RECS = [
  ['錄音（一）：開機', '沈夜：「聽得到嗎？你叫朔，朔就是看不見的月亮。燈壞掉的時候，由你頂上。」\n朔：「頂上之後，要做什麼？」\n沈夜：「我還沒想好。先學著不要讓船沉吧。」'],
  ['錄音（二）：遠潮號之後', '沈夜：「燈明明亮著，他們還是沉了。是我哥開的船。」\n朔：「燈亮，船來，船沉。我明白了。」\n沈夜：「不對，不是這樣……今天先把你關掉。等我想到怎麼跟你說。」'],
  ['錄音（三）：沒有送出的那句', '沈夜：「朔，我想到了。那晚有四十一個人活下來，他們說，是跟著燈光游回來的。」\n沈夜：「燈救不了每一個人。可是燈亮著，就有人回得來。」\n（錄音顯示：未送達。）']];

export function makeTale(G, api) {
  const { P, $, big, scene, store, TOUCH } = api, SY = () => api.sys(), T = G.tale = { on: false, w: 0, recs: [], marks: [], obj: { t: '', k: 0 } };
  let props = [], folk = [], F = null, D = {}, S = {}, tm = 0, rec = null, seq = 0;
  // ── 走得到的地方：半公尺一格，只算不用跳、來回都走得通的路 ──
  const field = () => { const n = W.HALF * 4, H = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = api.footH(-W.HALF + (i + .5) / 2, -W.HALF + (j + .5) / 2); return { n, H }; };
  const cell = (x, z) => { const q = v => clamp(Math.floor((v + W.HALF) * 2), 0, F.n - 1); return q(z) * F.n + q(x); }, at = c => [-W.HALF + (c % F.n + .5) / 2, F.H[c], -W.HALF + (Math.floor(c / F.n) + .5) / 2];
  const flood = (x, z) => { const { n, H } = F, d = new Float32Array(n * n).fill(1e9), Q = [cell(x, z)]; d[Q[0]] = 0; for (let h = 0; h < Q.length; h++) { const c = Q[h], i = c % n, j = c / n | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b; if (u < 1 || v < 1 || u > n - 2 || v > n - 2) continue; const k = v * n + u; if (d[k] < 1e9 || Math.abs(H[k] - H[c]) > .62 || H[k] > 9 || H[k] < (G.mp.low0 ?? -3) - .25) continue; d[k] = d[c] + .5; Q.push(k); } } return d; };
  // 選 n 個分散的點；min 離起點至少要走多遠
  const picks = (d, n, min, gap, away = [], ok = () => true) => {
    const N = F.n, H = F.H, fl = G.mp.floors || [0], L = []; for (let j = 4; j < N - 4; j += 2) for (let i = 4; i < N - 4; i += 2) { const c = j * N + i, h = H[c]; if (d[c] < min || d[c] >= 1e9 || !fl.some(f => Math.abs(f - h) < .13) || [2, -2, 2 * N, -2 * N].some(k => Math.abs(H[c + k] - h) > .12 || d[c + k] >= 1e9) || !ok(h, ...at(c))) continue; L.push(c); }
    const out = []; for (let k = 0; k < n && L.length; k++) { let b = -1, bs = -1; for (let q = 0; q < 90; q++) { const c = L[R() * L.length | 0], [x, , z] = at(c); let s = Math.min(gap * 1.6, d[c]); for (const p of [...out.map(at), ...away]) s = Math.min(s, Math.hypot(p[0] - x, p[2] - z)); if (s > bs) { bs = s; b = c; } } if (b >= 0) out.push(b); } return out.map(c => Object.assign(at(c), { d: d[c] })); };
  T.reach = () => { F = field(); const s = G.mp.start, d = flood(s[0], s[2]); return { d, F, picks }; };

  // ── 場景物件 ──
  const add = o => { scene.add(o); props.push(o); return o; }, beam = (p, c, s = .7) => add(SY().beam(p[0], p[1], p[2], c, s)), model = (n, p, s = 1) => { const o = G.models[n].clone(true); o.scale.setScalar(s); o.position.set(p[0], p[1], p[2]); return add(o); };
  const wipe = () => { for (const o of props) scene.remove(o); props = []; folk = []; rec = null; };
  const person = (p, [nm, line, c]) => { const m = G.models.e_crew.clone(true), o = new THREE.Group(), q = {}; m.traverse(x => { if (x.name) q[x.name] = x; }); const mt = W.kitMat(G.tex_, { glow: 1.35, rim: .5 }); mt.color.set(c); q.tint?.traverse(x => { if (x.isMesh) x.material = mt; }); if (q.arms) q.arms.rotation.x = .75; o.add(m); o.position.set(p[0], p[1], p[2]); add(o); return { o, m, q, nm, line, s: 0, path: [], w: 0, dk: 0, yaw: R() * 6, bm: beam(p, WARM, .5) }; };
  // 村民踩著玩家走過的路；機械靠近就蹲下不動
  const walkFolk = (f, i, dt) => {
    const p = f.o.position, foe = G.en.list.some(e => Math.abs(e.pos.y - p.y) < 3 && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < (e.type === 'lantern' ? 4 : 6)); f.hide = f.s === 1 && foe; let sp = 0;
    if (f.s === 1 && !foe) { let len = 0, a = p; for (const q of f.path) { len += a.distanceTo(q); a = q; } const keep = 2 + i * 1.3; let go = Math.min(len - keep, dt * (len > 12 ? 8.2 : 6)); if (go > .002) { sp = go / dt; while (go > 0 && f.path.length) { const q = f.path[0], l = p.distanceTo(q); f.yaw = Math.atan2(q.x - p.x, q.z - p.z); if (l <= go) { p.copy(q); f.path.shift(); go -= l; } else { p.lerp(q, go / l); go = 0; } } } }
    f.w += dt * sp * 1.55; f.dk += ((f.hide || f.s === 0 ? 1 : 0) - f.dk) * Math.min(1, dt * 7); const mv = Math.min(1, sp / 4) * (1 - f.dk); let dy = f.yaw - f.o.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); f.o.rotation.y += dy * Math.min(1, dt * 9); f.m.position.y = -.38 * f.dk; if (f.q.leg0) { f.q.leg0.rotation.x = Math.sin(f.w) * .72 * mv - 1.1 * f.dk; f.q.leg1.rotation.x = -Math.sin(f.w) * .72 * mv + .5 * f.dk; } if (f.q.body) { f.q.body.rotation.x = .3 * f.dk; f.q.body.position.y = Math.abs(Math.sin(f.w)) * .035 * mv; } };

  // ── 流程 ──
  const C = () => ST[T.w - 1], say = (L, d = 0) => { const q = seq; L.forEach(([a, b, s], i) => G.later(d + i * 9.5, () => { if (T.on && q === seq && G.state === 'play') G.say(a, b, s); })); };
  T.begin = run => {
    T.on = true; T.w = clamp(run?.w || 1, 1, 4); T.recs = [...(run?.recs || [])]; T.done = T.going = false; T.last = 0; T.marks = []; T.obj = { t: '', k: 0 }; tm = 0; seq++; wipe(); const c = C(); G.wave = c.wave; G.state = 'play'; api.show(null); T.sv(run); api.sky(...c.sky); D = { sp: 2, t: 0, rest: 0 }; G.pumps.forEach(p => { p.used = false; });
    F = field(); const s = G.mp.start, d = flood(s[0], s[2]); S = { d };
    if (T.w === 1) { const [x, y, z] = G.mp.pad; S.pad = new V(x, y, z); S.n = 0; beam([x, y, z], '#7dffd6', 1.1); folk = picks(d, 4, 12, 16, [[x, y, z]]).map((p, i) => person(p, FOLK[i])); }
    if (T.w === 2) { let from = [s[0], s[1], s[2]], q = picks(d, 7, 5, 11), L = []; while (q.length) { const e = flood(from[0], from[2]); q.sort((a, b) => e[cell(a[0], a[2])] - e[cell(b[0], b[2])]); const n = q.shift(); n.d = e[cell(n[0], n[2])]; L.push(n); from = n; } S.nodes = L.map((p, i) => { const o = model('s_fuse', [p[0], p[1] + .35, p[2]], 1.5); return { p, o, on: i === 0, b: beam(p, i ? WARM : '#7dffd6', i ? .5 : 1) }; }); S.at = 0; S.q = 0; }
    if (T.w === 3) { const L = []; for (const [n, lo, hi] of [[3, -9, 1], [3, 1, 2.5], [2, 2.5, 9]]) L.push(...picks(d, n, 5, 11, L, (h, x, y, z) => h >= lo && h < hi && (h > 1 || W.ceil(x, z) < 90))); if (L.length < 8) L.push(...picks(d, 8 - L.length, 5, 11, L)); S.tags = L.sort((a, b) => a[1] - b[1]).map((p, i) => { const o = add(new THREE.Mesh(tagG, tagM)); o.position.set(p[0], p[1] + 1, p[2]); const b = beam(p, WARM, .5); o.visible = b.visible = false; return { p, o, b, n: TAGS[i] }; }); S.n = 0; }
    if (T.w === 4) { const p = picks(d, 1, 14, 20, [], () => true)[0], o = model('s_fuse', [p[0], p[1] + .3, p[2]], 2.6); S.p = new V(p[0], p[1], p[2]); S.o = o; S.up = run?.half ? .5 : 0; beam(p, '#8fe9ff', 1.2); const r = add(new THREE.Mesh(ringG, ringM)); r.position.set(p[0], p[1] + .05, p[2]); }
    if (T.w < 4 && !T.recs.includes(T.w - 1)) { const used = [...folk.map(f => f.o.position.toArray()), ...(S.nodes || S.tags || []).map(n => n.p)], p = picks(d, 1, 16, 14, used)[0]; if (p) { const o = model('s_log', [p[0], p[1] + .3, p[2]], 1.7); rec = { p, o, b: beam(p, '#8cc4ff', .45) }; rec.b.scale.y = .22; } }
    SY().salvage(); SY().prep = 22; big(`第${NO[T.w - 1]}站　${G.mp.name}`, TOUCH ? '整備 22 秒' : `整備 22 秒，按 ${G.kt('KeyB')} 提早開始`); A.bell(T.w); say(SAY[T.w - 1], 3); if (T.w === 1 && rec) G.later(33, () => { if (T.on && T.w === 1 && rec && G.state === 'play') G.say('小滿', '附近有很舊的錄音機在響。聽到沙沙聲就是靠近了，有空可以找找看。', 7); }); };
  const tagG = new THREE.BoxGeometry(.42, .24, .03), tagM = new THREE.MeshBasicMaterial({ color: '#ffd9a0' }), ringG = new THREE.RingGeometry(6.8, 7, 64).rotateX(-Math.PI / 2), ringM = new THREE.MeshBasicMaterial({ color: '#7dffd6', transparent: true, opacity: .55, depthWrite: false });
  T.go = () => { const c = C(); big(c.t, c.d); };
  T.sv = run => store.set('trun', { ...(T.w === 4 && run?.half ? { half: 1 } : {}), w: T.w, wave: C().wave, recs: T.recs, score: G.score, ups: { ...api.ups() }, diff: G.cfg.diff, sys: structuredClone(SY().save()), map: C().map });
  T.off = () => { if (!T.on && !props.length) return; T.on = false; seq++; wipe(); T.marks = []; };
  T.level = low => T.w === 3 && G.state === 'play' && !SY().prep ? Math.min(1.05, low + tm * .013) : low;
  const burst = n => { A.play('tide', .5, 1.7); for (let i = 0; i < n; i++) G.later(i * .3, () => { if (T.on && G.state === 'play' && !T.done) G.edgeSpawn('pincer'); }); };
  const direct = dt => { const c = C(), h = P.hp / P.max; D.t += dt; if (D.rest > 0) { D.rest -= dt; return; } if (D.t > 26 && !T.last) { D.t = 0; D.rest = h < .4 ? 11 : 7; return; } if ((D.sp -= dt) > 0) return; const cap = c.cap + (T.last ? 2 : 0) - (TOUCH ? 2 : 0); if (G.en.list.length >= (G.en.list.some(e => e.T.boss) ? cap - 4 : cap)) return; let s = 0, t = 'pincer'; for (const k in c.w) s += c.w[k]; s *= R(); for (const k in c.w) if ((s -= c.w[k]) <= 0) { t = k; break; } const bs = G.en.list.some(e => e.T.boss); if ((bs && t === 'sluice') || (LIM[t] && G.en.list.filter(e => e.type === t).length >= LIM[t])) t = 'pincer'; api.spawnOne(t); D.sp = c.gap * (bs ? 1.3 : 1) * (h < .35 ? 1.6 : 1) * (.7 + R() * .6) * (T.last ? .7 : 1); };
  const near = (p, r) => Math.hypot(P.pos.x - p[0], P.pos.z - p[2]) < r && Math.abs(P.pos.y - p[1]) < 1.6;
  const complete = () => { T.done = true; G.state = 'clear'; seq++; for (const e of [...G.en.list]) G.later(R() * .7, () => e.alive && G.en.kill(e)); const sc = 1400 * T.w; G.score += sc; SY().gain(200 + 60 * T.w); SY().addXp(320 + 170 * T.w); big(['村民都上船了', '風場亮了', '名單齊了'][T.w - 1], `+${sc.toLocaleString()}`); A.bell(1); A.horn(.4);
    const L = [['小滿的外婆', '亮著燈走過來的人，我們會記得。去吧，別讓那孩子等太久。', 6], ['滿月', '六盞燈，三十年來第一次一起亮。朔看得見。它現在很害怕。', 6], ['朔', '這些名字，我有。可是我不知道他們帶著回程票。', 6]][T.w - 1]; G.later(1.2, () => T.on && G.say(...L)); G.later(5.6, () => { if (T.on && G.state === 'clear') { G.en.clear(); api.offer(T.w !== 2); } }); };
  T.next = () => { const r = { w: T.w + 1, wave: ST[T.w].wave, recs: T.recs, score: G.score, ups: { ...api.ups() }, diff: G.cfg.diff, sys: structuredClone(SY().save()), map: ST[T.w].map }; store.set('trun', r); T.done = T.going = true; G.state = 'clear'; api.show(null); api.go(r); };

  // ── 最後的選擇 ──
  const choice = () => { G.en.clear(); const all = T.recs.length === 3, L = [['c_lamp', '讓滿月收下朔', '兩份記憶合在一起。滿月會記得沉船，也會記得燈。', '再守 30 秒', () => last('take')], ['c_bolt', '關掉朔', '朔不會再熄燈。但它和滿月共用同一顆核心，滿月也會一起安靜下來。', '再守 30 秒', () => last('shut')]]; if (all) L.push(['l_radio', '把錄音放給朔聽', '沈夜有一句話，三十年來沒有送到。', '三段錄音都在身上', () => last('star')]); api.cards('朔就在線路的另一端', L); };
  const last = k => { T.last = k; T.done = false; tm = 0; seq++; G.state = 'play'; api.show(null); api.lock(); P.hp = Math.min(P.max, P.hp + 40); D = { sp: 1, t: 0, rest: 0 }; big('守住終端機', '再撐 30 秒'); A.play('tide', .8, .8);
    say({ take: [['滿月', '過來吧。這裡還有位置。', 6], ['朔', '合在一起之後，我還會記得他們的名字嗎？', 7], ['滿月', '會。我們一個一個唸。', 6]], shut: [['朔', '您要熄燈了。原來您也同意。', 7], ['滿月', '沒關係，羅盤。燈塔本來就是人在守的。', 7], ['小滿', '滿月……謝謝你這三十年。', 6]], star: [['沈夜（錄音）', '「燈救不了每一個人。可是燈亮著，就有人回得來。」', 8], ['朔', '四十一個人。這個數字，沒有人告訴過我。', 7], ['朔', '那麼……請您把燈打開。全部。', 6]] }[k], 2); };
  const finish = () => { T.done = true; G.state = 'clear'; seq++; for (const e of [...G.en.list]) G.later(R() * .8, () => e.alive && G.en.kill(e)); A.bell(3); A.horn(.6); big({ take: '兩輪月亮', shut: '安靜下來了', star: '燈，全亮了' }[T.last]); api.sky(T.last === 'star' ? .1 : .5, 0, 1 / 6); G.later(5, () => T.on && T.end(T.last)); };
  T.end = k => {
    if (G.state === 'end') return; const win = ['take', 'shut', 'star'].includes(k), c = C(), X = {
      dead: ['燈沒有接上', `您在${G.mp.name}倒下。${['村民還躲在屋裡等人來帶。', '風場的電斷在半路。', '海水漫過名牌，字還看得見。', '終端機還亮著，朔還在線上。'][T.w - 1]}`],
      take: ['結局：朔望', '朔和滿月成了同一輪月亮。沿岸的燈慢慢亮回來，每亮一盞，頻道裡就有人輕輕唸一個名字。唸到第三百零七個的時候，天亮了。'],
      shut: ['結局：無月', '頻道裡只剩下海的聲音。從那天起，每一座燈塔都有人排班，手寫的值班表貼在門上。小滿的名字寫在第一格，您的在第二格。'],
      star: ['真結局：新月', '朔把三十年來關掉的燈一次打開，從燈下村一路亮到外海。小滿說，從船上看過來，像有人把星星排成一條回家的路。朔最後說：「我學會了。」'] }[k];
    if (k === 'star') G.score = Math.round(G.score * 1.5); else if (win) G.score = Math.round(G.score * 1.25); if (win) { const g = store.get('ends2', []); if (!g.includes(k)) store.set('ends2', [...g, k]); store.set('trun', null); } else { const r = store.get('trun', null); if (r) store.set('trun', { ...r, recs: T.recs }); }
    api.result({ t: X[0], d: X[1], win, again: win ? '再走一次朔夜' : `重試第${NO[T.w - 1]}站・${c.t}`, extra: win ? ['結局', `${store.get('ends2', []).length}/3`] : ['錄音', `${T.recs.length}/3`] }); };

  const read = () => { const i = T.w - 1; T.recs.push(i); scene.remove(rec.o); scene.remove(rec.b); rec = null; { const r = store.get('trun', null); if (r) store.set('trun', { ...r, recs: T.recs }); } A.play('pick', .8, .7); G.state = 'note'; api.unlock(); $('nt1').textContent = RECS[i][0]; $('nt2').textContent = RECS[i][1]; $('nt3').textContent = `錄音 ${T.recs.length}/3`; $('ntb').textContent = '收起錄音'; api.show('note'); };
  T.close = () => { if (G.state !== 'note') return; $('ntb').textContent = '收好日誌'; G.state = 'play'; api.show(null); api.lock(); if (T.recs.length === 3) G.later(1, () => T.on && G.say('小滿', '三段都找到了。最後一段……從來沒有送到朔那裡。', 7)); };

  T.update = dt => {
    const M = T.marks = [], O = T.obj, prep = SY().prep > 0, lab = (p, l, c, h = 2.2) => M.push({ p: new V(p[0], p[1] + h, p[2]), l, c }); folk.forEach((f, i) => walkFolk(f, folk.filter(x => x.s === 1).indexOf(f), dt)); if (!prep) { tm += dt; direct(dt); }
    if (rec) { rec.o.rotation.y += dt; const d = Math.hypot(P.pos.x - rec.p[0], P.pos.z - rec.p[2]); if (d < 16) { lab(rec.p, '錄音', 'ship', 1.2); if ((rec.t = (rec.t || 0) - dt) <= 0) { rec.t = .35 + d * .06; A.burst(3200, .9, .08, .10 * (1 - d / 16) + .02, 'bandpass'); } } if (near(rec.p, 1.5)) { read(); return; } }
    if (T.last) { O.k = tm / 30; O.t = `再守 ${Math.max(0, Math.ceil(30 - tm))} 秒`; lab(S.p.toArray(), '終端機'); if (tm >= 30) finish(); return; }
    if (T.w === 1) { const tr = S.lp; if (!tr || tr.distanceTo(P.pos) > .45) { if (P.ground || !tr) { S.lp = P.pos.clone(); for (const f of folk) if (f.s === 1) f.path.push(S.lp); } }
      for (const f of folk) { const p = f.o.position; if (f.s === 0) { lab(p.toArray(), f.nm); f.yaw = Math.atan2(P.pos.x - p.x, P.pos.z - p.z); if (!prep && near(p.toArray(), 2.3)) { f.s = 1; f.path = [P.pos.clone()]; f.bm.visible = false; A.play('ok', .6, 1.2); big(`${f.nm}跟上來了`, '走在前面，清掉路上的機械'); G.say(f.nm, f.line, 5); burst(3); } } else if (f.s === 1) { lab(p.toArray(), f.hide ? `${f.nm}躲著` : f.nm, f.hide ? 'bad' : 'ship'); if (Math.hypot(p.x - S.pad.x, p.z - S.pad.z) < 4.5 && Math.abs(p.y - S.pad.y) < 2) { f.s = 2; S.n++; SY().gain(70); A.play('ok', .8, 1); big(`${f.nm}到了`, `${S.n}/4`); G.fx.spray(t1.copy(p).setY(p.y + 1), 14, 4, MINT, .06); if (S.n < 4) burst(3 + S.n); } } }
      const w = folk.filter(f => f.s === 1).length; if (w) lab(S.pad.toArray(), '廟前廣場'); O.k = S.n / 4; O.t = w ? `帶 ${w} 位村民到廟前廣場（${S.n}/4）${folk.some(f => f.hide) ? '，有人躲著，先清掉旁邊的機械' : ''}` : `找到村民（${S.n}/4）`; if (S.n >= 4) complete(); }
    if (T.w === 2) { const q = P.pos; if (P.deep) { if ((S.sea = (S.sea || 0) + dt) > 3.5 && S.dry) { S.sea = 0; q.copy(S.dry); P.vel.set(0, 0, 0); P.ground = true; P.deep = false; P.inv = 1.2; A.play('tide', .6, 1.3); G.fx.spray(t1.copy(q).setY(q.y + 1), 18, 4, '#d9fff0', .07); big('小滿把您拉上來了', '走橋中間比較安全'); } } else { S.sea = 0; if (P.ground && (S.dt = (S.dt || 0) - dt) <= 0) { S.dt = .3; if ([[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => Math.abs(api.footH(q.x + a, q.z + b) - q.y) < .5)) (S.dry ||= new V()).copy(q); } }
      const L = S.nodes, cur = L[S.at], nx = L[S.at + 1]; L.forEach((n, i) => { n.o.rotation.y += dt * (n.on ? 3 : .6); n.b.visible = n.on || i === S.at + 1; });
      if (!nx) { complete(); return; } if (S.q > 0) { S.q -= dt; const e = Math.ceil(S.q); if (e !== S.e) { S.e = e; if (e < 6) A.play('click', .5, 2); } if (R() < dt * 14) G.fx.spray(t1.set(P.pos.x, P.pos.y + 1, P.pos.z), 1, 2, MINT, .05); if (S.q <= 0) { A.play('err', .8); big('電荷散掉了', '回到亮著的接點再拿一次'); } } else if (!prep && near(cur.p, 2.2)) { S.q = S.q0 = (nx.p.d / 4 + 10) * [1.25, 1, .85][G.cfg.diff]; A.play('zap', .7, 1.3); big('拿到電荷', `${Math.ceil(S.q)} 秒內送到下一個接點`); }
      if (S.q > 0) { lab(nx.p, '下一個接點'); if (near(nx.p, 2.2)) { S.at++; nx.on = true; S.q = 0; SY().gain(50); A.play('ok', .8, 1.1); G.fx.boom(t1.set(nx.p[0], nx.p[1] + 1, nx.p[2]), 1.6, MINT); A.play('boom2', .4, 1.6); big('接點亮了', `${S.at}/6`); if (S.at < 6) burst(2 + (S.at >> 1)); } } else lab(cur.p, '拿電荷', 'ship');
      O.k = S.at / 6; O.t = S.q > 0 ? `電荷還能撐 ${Math.ceil(S.q)} 秒，送到下一個接點（${S.at}/6）` : `到亮著的接點拿電荷（${S.at}/6）`; }
    if (T.w === 3) { let shown = 0; for (const t of S.tags) { if (t.got) continue; const v = shown < 3; t.o.visible = t.b.visible = v; if (!v) continue; shown++; t.o.rotation.y += dt * 1.6; lab(t.p, '名牌', '', 1.7); if (!prep && near(t.p, 1.7)) { t.got = 1; t.o.visible = t.b.visible = false; S.n++; SY().gain(50); A.play('pick', .8, .8); big(t.n, `名牌 ${S.n}/8`); if (S.n === 8) G.say('小滿', '沈朝陽……沈夜從來沒說過，那艘船是他哥哥開的。', 6); else if (S.n % 2 === 0) burst(3); } } O.k = S.n / 8; O.t = `名牌 ${S.n}/8${tm > 45 && G.water > -.2 ? '，下層進水了' : ''}`; if (S.n >= 8) complete(); }
    if (T.w === 4) { const inn = Math.hypot(P.pos.x - S.p.x, P.pos.z - S.p.z) < 7 && Math.abs(P.pos.y - S.p.y) < 3, b = G.en.list.find(e => e.T.boss); S.o.rotation.y += dt * (inn ? 4 : .5); if (inn && !prep && S.up < 1) { S.up += dt / 65; if (R() < dt * 8) G.fx.spray(t1.copy(S.p).setY(S.p.y + 1.4), 2, 2, MINT, .05); if ((S.h = (S.h || 0) - dt) <= 0) { S.h = .5; A.tone(180 + S.up * 420, 180 + S.up * 430, .16, .06, 'sine'); } }
      if (S.up > .5 && !S.boss) { S.boss = 1; const r = store.get('trun', null); if (r) store.set('trun', { ...r, half: 1 }); G.pumps.forEach(p => { p.used = false; }); P.hp = Math.min(P.max, P.hp + 30); G.say('朔', '那麼，我只好請您離開。', 5); G.later(6, () => T.on && G.state === 'play' && G.say('小滿', '進度我先存起來了。補給點重新開了，去補血！', 5)); G.later(2, () => { if (T.on && G.state === 'play') { api.spawnOne('dredger'); S.boss = 2; } }); }
      if (S.up > .7 && !S.m) { S.m = 1; G.say('滿月', '它在發抖。再一下就接上了。', 5); } O.k = Math.min(1, S.up); O.t = S.up >= 1 ? '接好了，打倒擋路的盾構蟲' : inn ? `接線中 ${Math.floor(S.up * 100)}%，留在圈裡` : `回到終端機的圈裡（${Math.floor(S.up * 100)}%）`; lab(S.p.toArray(), '終端機', inn ? 'ship' : ''); if (S.up >= 1 && S.boss === 2 && !b && !T.done) { T.done = true; G.state = 'clear'; for (const e of [...G.en.list]) G.later(R() * .6, () => e.alive && G.en.kill(e)); big('接上了', '朔在線路的另一端'); A.bell(2); G.score += 6000; SY().addXp(900); G.later(4, () => { if (T.on && G.state === 'clear') choice(); }); } }
  };
  T.hud = set => { const pr = SY().prep; set('wv', T.last ? '朔夜　最後一段' : `第${NO[T.w - 1]}站　${C().t}`); set('lf', ''); set('ob', T.done ? '' : pr > 0 ? `整備 ${Math.ceil(pr)} 秒${TOUCH ? '' : `，按 ${G.kt('KeyB')} 提早開始`}` : T.obj.t); $('prb').style.width = clamp(T.obj.k, 0, 1) * 100 + '%'; };
  T.radar = (rc, k) => { for (const m of T.marks) { let x = (m.p.x - P.pos.x) * k, z = (m.p.z - P.pos.z) * k; const d = Math.hypot(x, z), h = 128; if (d > h) { x *= h / d; z *= h / d; } rc.fillStyle = m.c === 'bad' ? '#ff6a3d' : m.c === 'ship' ? '#7dffd6' : '#ffd98a'; rc.beginPath(); rc.arc(x, z, 12, 0, 7); rc.fill(); rc.fillStyle = '#07282b'; rc.beginPath(); rc.arc(x, z, 6, 0, 7); rc.fill(); } };
  T.folk = () => folk.map(f => f.o); T.st = () => ({ S, folk, rec, tm, F }); T.STAGES = ST; T.api_go = api.go; return T;
}
