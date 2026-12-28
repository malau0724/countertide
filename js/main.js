import * as THREE from 'three';
import { loadPack } from './pack.js';
import { makeApp } from './app.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import * as W from './world.js';
import * as A from './audio.js';
import { FX, flashTex } from './fx.js';
import { Enemies, CORAL, MINT, TYPE } from './enemies.js';
import { bossAt, slams } from './boss.js';
import { makeEvent } from './event.js';
import { rule, ruleNo, weekNo, WXP } from './weekly.js';
import { makeSys, MOD, PREP } from './sys.js';
import { makeNight } from './night.js';
import { makeRaid } from './raid.js';
import { makeHorde } from './horde.js';
import { makeSkill, SKILL as SKILLS } from './skill.js';
import { makeGear, THROW } from './gear.js';
import { makeKeys } from './keys.js';
import { makeArms, ARMS, BASE } from './arms.js';
import { makeNet } from './net.js';
import LP from './layout_port.js';
import { MAPS, SIDE } from './maps.js';
import { makeBoards } from './board.js';
import { makeGoals } from './goals.js';
import { makeNums } from './nums.js';
import { makeTale } from './tale.js';
import { makeGuide } from './guide.js';

const $ = id => document.getElementById(id), V = THREE.Vector3, R = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TOUCH = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('countertide.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('countertide.' + k, JSON.stringify(v)); } catch { } } };
const cfg = { sens: 1, vol: .7, mus: 1, sfx: 1, fs: 0, fov: 84, gfx: TOUCH ? 0 : 1, auto: TOUCH ? 1 : 0, diff: 1, free: 1, cap: 1, dn: 1, shk: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 1, ...store.get('cfg', {}) };
if (!cfg.v) { cfg.v = 2; if (cfg.fov === 78) cfg.fov = 84; } // 舊的預設視野太窄，自動換成新預設；自己調過的不動

const GUNS = BASE.slice(); // 三個槍位各裝哪一把；換槍時換掉裡面的項目
const UPS = [
  ['rivet', '高壓鉚釘', '1 號槍傷害提高 25%'], ['bore', '擴口膛', '碎浪每發多 3 顆彈丸；蜂群的有效射程多 8 公尺'], ['coil', '深海線圈', '引弧多連鎖 2 台；水刀多切穿 1 台'], ['hull', '雙層船殼', '生命上限 +25，立刻補滿'],
  ['quick', '快拆彈匣', '換彈時間縮短 25%'], ['jet', '壓載噴口', '空中可再多跳一次'], ['pump', '抽水泵', '每擊毀一台回復 4 點生命'], ['buoy', '備用浮標', '投擲物 +1，補充快 30%'],
  ['boots', '絕緣靴', '帶電海水不再傷害或拖慢您', 1], ['gyro', '穩定環', '後座力與散布減少 30%'], ['fins', '潮汐渦輪', '移動速度提高 10%'], ['last', '末彈過載', '彈匣最後四分之一傷害 ×1.6'],
  ['edge', '加長刀刃', '割纜刀多砍 0.45 公尺，傷害提高 30%', 2], ['shock', '帶電刀刃', '揮刀砍中時，電擊並癱瘓身邊另外 3 台機械', 1],
];
const PART = { bore: [1, { w_breaker: '碎浪每發多 3 顆彈丸', w_swarm: '蜂群的有效射程多 8 公尺', w_rescue: '救生槍多補 25% 血，減速多 1 秒', w_gate: '潮閘槍的水浪遠 1.5 公尺', w_signal: '信號左輪的標記多 2 秒' }], coil: [2, { w_arc: '引弧多連鎖 2 台', w_jet: '水刀多切穿 1 台', w_torch: '焊炬的火焰遠 1 公尺', w_depth: '深水炸彈的範圍加大 15%', w_net: '捕網槍的網子加大 15%', w_anchor: '定錨弩的爆炸範圍加大 20%' }] };
const words = u => PART[u[0]] ? `${PART[u[0]][1][AR.real(PART[u[0]][0]).id]}。換別把槍時，效果會跟著換` : u[2];
const CORE = [ // 每三波選一次，各只能拿一個，會改變打法
  ['stick', '引爆鉚釘', '1 號槍的子彈會黏在敵人身上，換彈時全部引爆'], ['recoil', '後座噴射', '2 號槍會把您往反方向推，朝地面打就能跳高，落地前一發比一發弱；擊毀時退回子彈'], ['tesla', '電網浮標', '浮標雷不爆炸，改成電擊周圍 10 秒的電塔'],
  ['flow', '順流', '跑得越快傷害越高，最多 +70%；站著不動 −20%'], ['anchor', '墜錨', '空中按滑鏟會急速下墜，落地震傷周圍敵人'], ['brink', '背水', '生命低於一半時傷害 ×1.8；不再自動回血，改成擊毀一台回 6 點'],
];
const WAVES = [ // [螯工, 浮燈, 閘衛, 漲潮, 頭目, 滾雷, 修工, 望潮]
  [7, 0, 0, 0], [7, 3, 0, 1], [8, 3, 1, 0, 0, 3], [9, 4, 1, 1, 0, 3, 0, 1], [4, 2, 0, 1, 1, 2], [11, 5, 2, 0, 0, 4, 1], [13, 6, 2, 1, 0, 4, 1, 1], [12, 8, 4, 0, 0, 6, 1, 2], [16, 8, 4, 1, 0, 6, 2, 2], [9, 6, 2, 1, 1, 4, 1, 1]];
const LIM = { sluice: 3, tender: 2, spotter: 2 }, NAMES = ['pincer', 'lantern', 'sluice', 0, 0, 'roller', 'tender', 'spotter'];
const RADIO = [
  ['羅盤，這裡是調度室的小滿。清淤機「螯工」不聽指令了，它們把人當成淤泥。先守住甲板。'],
  ['渦輪在倒轉……潮水要漲了。下層甲板的水帶電，往高處走！', '浮燈也被接管了。它們開火前，燈會先亮。'],
  ['「閘衛」正面的閘板打不穿。繞到背後，打那顆綠色泵心。', '紅色圓球是「滾雷」，靠近就自爆。趁牠在同伴旁邊時打爆牠！'],
  ['又一次漲潮。它們泡在水裡時，用「引弧」打，一發能電倒一片。', '甲板外有狙擊機「望潮」。紅線變粗時，馬上往旁邊閃！'],
  ['海底有東西站起來了……是「疏浚母機」！它掀浪的時候，記得跳起來或站到高處！'],
  ['打得好。但主控程式「滿月」還在線上，它認為海水永遠不該退。', '帶藍光的「修工」會替同伴上護盾，先打牠！'],
  ['滿月把閘門全開了。別被困在下層！'], ['我正在搶回渦輪的控制權，再給我一點時間。'],
  ['控制權搶回八成。這是最後一次大潮，撐過去！'], ['滿月把剩下的一切都灌進第二台母機。擊沉它，潮水就會退。']];

const KY = makeKeys(store);
const G = window.G = { kt: KY.name, keys: KY, state: 'load', models: {}, water: -3, score: 0, wave: 0, time: 0 };
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: !!TOUCH || !cfg.gfx, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .82; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.autoClear = false;
const scene = G.scene = new THREE.Scene(), cam = G.cam = new THREE.PerspectiveCamera(cfg.fov, 1, .08, 1200), vscene = new THREE.Scene(), vcam = new THREE.PerspectiveCamera(68, 1, .01, 10);
cam.rotation.order = 'YXZ'; scene.fog = new THREE.FogExp2(new THREE.Color(.80, .78, .68), .0019);
const sun = new THREE.DirectionalLight('#ffd3a0', 5.2); sun.position.copy(W.SUN).multiplyScalar(90).setY(44); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 40, bottom: -40, near: 10, far: 190 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; scene.add(sun);
const hemi = new THREE.HemisphereLight('#bcd6e2', '#7d7262', 1.0), vhemi = new THREE.HemisphereLight('#cfe2ea', '#6e6355', .6); scene.add(hemi); vscene.add(vhemi); const vs = new THREE.DirectionalLight('#ffdcb0', 3.4); vs.position.set(-1.2, 1.4, .6); vscene.add(vs); const vfl = new THREE.PointLight('#ffa45e', 0, 3); vfl.position.set(0, 0, -1); vscene.add(vfl);
let sky, water;
// 調色：陰影偏青、亮部偏暖、暗角、細顆粒、受傷時降飽和
const GRADE = { uniforms: { tDiffuse: { value: null }, t: { value: 0 }, hurt: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float t,hurt;varying vec2 u;void main(){vec2 d=u-.5;float r=dot(d,d);vec3 c=vec3(texture2D(tDiffuse,u+d*r*.0022).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u-d*r*.0022).b);
  float l=dot(c,vec3(.2126,.7152,.0722));c=mix(c,c*c*(3.-2.*c),.38);c+=mix(vec3(-.012,.006,.016),vec3(.018,.006,-.016),smoothstep(.12,.75,l));c=mix(vec3(l),c,1.07-hurt*.55);c*=1.-r*.62;c+=(fract(sin(dot(u+fract(t),vec2(12.9898,78.233)))*43758.5453)-.5)*.022;gl_FragColor=vec4(c,1.);}` };
let composer, bloom;
function gfx() {
  const hi = cfg.gfx; sun.shadow.mapSize.setScalar(hi ? 2048 : 1024); sun.shadow.map?.dispose(); sun.shadow.map = null;
  if (hi && !composer) { composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, cam)); const v = new RenderPass(vscene, vcam); v.clear = false; v.clearDepth = true; composer.addPass(v); bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .16, .45, 3.2); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(G.grade = new ShaderPass(GRADE)); }
  G.pr = Math.min(devicePixelRatio || 1, hi ? 1.75 : 1.25); size();
}
function size() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(G.pr); renderer.setSize(w, h, false); composer?.setPixelRatio(G.pr); composer?.setSize(w, h); for (const c of [cam, vcam]) { c.aspect = w / h; c.updateProjectionMatrix(); } }
addEventListener('resize', size);
function draw() { if (cfg.gfx && composer) composer.render(); else { renderer.clear(); renderer.render(scene, cam); renderer.clearDepth(); renderer.render(vscene, vcam); } }

// ── 載入 ──
// 分兩段：先載甲板與天空就出選單（models.bin），槍、敵人、音效在選單後面繼續載（more.bin）。按了玩法還沒載完就先等一下
let booted = false, mp_ = 0;
const PACK = 2921122, MORE = 5697223, TEX = ['sky', 'water', 'ao', ...'floor wall plate top corr paint'.split(' ').flatMap(n => [n + '_d', n + '_n', n + '_r'])];
let done = 0, pk = 0; const total = TEX.length, bar = () => { $('bar').style.width = (pk * .72 + done / total * .28) * 100 + '%'; }, tick = () => { done++; bar(); };
const tex = {};
function average(t) { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.drawImage(t.image, 0, 0, 32, 32); const d = g.getImageData(0, 0, 32, 32).data; let a = 0, b = 0; for (let i = 0; i < d.length; i += 4) { a += ((d[i] + d[i + 1] + d[i + 2]) / 765) ** 2.2; b += d[i + 1] / 255; } t.userData.avg = a / 1024; t.userData.avgG = b / 1024; }
async function load() {
  const tl = new THREE.TextureLoader(), snd = Promise.all(A.loadList.map(async ([u, n]) => { try { A.raw[n] = await (await fetch(u)).arrayBuffer(); } catch { } }));
  await Promise.all([
    loadPack('models.bin', PACK, v => { pk = v; bar(); }).then(m => Object.assign(G.models, m)),
    ...TEX.map(async n => { const t = await tl.loadAsync(`tex/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (n.endsWith('_d')) t.colorSpace = THREE.SRGBColorSpace; if (n === 'sky') { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 1; } if (n === 'ao') { t.flipY = false; t.channel = 1; } if (/^(paint|corr)_[dr]/.test(n)) average(t); tex[n] = t; tick(); }),
  ]);
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(); const s2 = W.makeSky(tex, true); s2.scale.setScalar(10); es.add(s2); sky = W.makeSky(tex); water = W.makeWater(tex); scene.add(sky, water);
  G.tex_ = tex; const wm = W.kitMat(tex, { glow: 2.2 }), em = W.kitMat(tex, { glow: 1.35, rim: .5 }); G.wm = wm; G.em = em; const skin = m => { for (const n in m) if (/^[we]_|buoy|s_cell|s_fuse|s_log/.test(n)) m[n].traverse(o => { if (o.isMesh) { o.material = n[0] === 'w' ? wm : em; o.castShadow = o.receiveShadow = n[0] !== 'w'; } }); }; skin(G.models);
  const env = pm.fromScene(es, 0, .1, 100).texture; W.ENV.nite.value = 1; W.ENV.storm.value = .6; const envN = pm.fromScene(es, 0, .1, 100).texture; W.ENV.nite.value = W.ENV.storm.value = 0; scene.environment = vscene.environment = env; scene.environmentIntensity = 1.05; vscene.environmentIntensity = .8; G.map = W.radarMap();
  Object.assign(G, W.buildWorld(scene, tex, G.models)); G.main = { root: G.root, stations: G.stations, pumps: G.pumps, map: G.map }; G.fx = new FX(scene, TOUCH); G.fx.cam = cam; G.flowC = new W.Flow(true); G.flowG = new W.Flow(false); G.en = new Enemies(G);
  gfx();
  G.sys = SY = makeSys(G, { key: () => CO.on ? 'none' : TL?.on ? 'trun' : ({ night: 'nrun', raid: 'none', horde: 'hrun' })[G.mode] || 'run', missed: () => NT.missed(), moon: () => AR.moon(), shop: () => AR.shop(), arms: () => AR.save(), unlocks: () => [...ARMS.filter(a => a.lv).map(a => ({ n: a.name, lv: a.lv })), ...Object.values(SKILLS), ...Object.values(THROW)].filter(x => x.lv > 1), P, store, big, $, scene, guns: GUNS, gun: () => gun, ups: () => ups, chain, end, cores: () => CORE.map(c => c[0]).filter(k => ups[k]), kit: () => G.kit, gunMat: () => G.wm, mine: () => { mines = Math.min(mines + 1, 4 + lv('buoy')); }, refill: i => { if (i === undefined) { ammo = GUNS.map((_, j) => full(j)); mines = Math.max(mines, 2 + lv('buoy')); } else ammo[i] = full(i); rel = 0; GUNS[gun].magO.position.y = GUNS[gun].magY; } });
  NT = makeNight(G, { P, store, big, $, scene, vscene, cam, sun, hemi, vhemi, vs, renderer, TOUCH, tex, envD: env, envN, glow: flashTex(), bloom: () => bloom, sys: () => SY, show, lock, unlock, spawnOne, offer, cards, diff: () => [.8, 1, 1.25][cfg.diff], refill: () => { ammo = GUNS.map((_, j) => full(j)); mines = 2 + lv('buoy'); rel = 0; GUNS[gun].magO.position.y = GUNS[gun].magY; }, save: o => store.set('nrun', { ...o, score: G.score, ups, diff: cfg.diff, sys: SY.save() }),
    result: o => { G.state = 'end'; unlock(); SY.pay(G.score, o.win); SY.prep = 0; A.music.level = 0; const nb = G.score > nbest; if (nb) { nbest = G.score; store.set('nbest', nbest); } if (o.win) store.set('nrun', null); else { const r = store.get('nrun', null); if (r) store.set('nrun', { ...r, ...o.keep, logs: NT.logs }); } $('e1').textContent = o.t; $('e2').textContent = o.d; stats(nb, o.extra); $('again').textContent = o.again; $('again').onclick = () => begin(o.win ? null : store.get('nrun', null), 'night'); show('end'); } });
  G.mp = MAPS[0]; NT.idle(); diffUI(); mapUI(); wkUI(); G.state = 'menu'; wait(0); $('load').hidden = true; show('menu'); $('more').hidden = false; $('hcont').hidden = $('cont').hidden = $('ncont').hidden = true; $('cnts').hidden = true; requestAnimationFrame(frame); await nap();
  // ── 第二段 ──
  const more = await loadPack('more.bin', MORE, wait); skin(more); Object.assign(G.models, more); await snd; await nap();
  ARMS.forEach(g => { const h = new THREE.Group(), m = G.models[g.id]; m.rotation.y = Math.PI; h.add(m); h.visible = false; vscene.add(h); g.obj = h; g.magO = m.getObjectByName('mag'); g.magY = g.magO.position.y; g.spinO = m.getObjectByName('spin'); g.boltO = m.getObjectByName('bolt'); }); G.guns = GUNS.map(g => g.obj);
  const fm = new THREE.MeshBasicMaterial({ map: flashTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); G.muzzle = new THREE.Mesh(new THREE.PlaneGeometry(.30, .30), fm); G.muzzle.visible = false; vscene.add(G.muzzle);
  GE = G.gear = makeGear(G, { P, scene, cam, $, big, footH, prog: () => SY.prog, open: l => SY.open(l), set: (k, v) => { SY.prog[k] = v; store.set('prog', SY.prog); } });
  AR = G.arms = makeArms(G, { P, $, big, scene, cam, TOUCH, show, footH, guns: GUNS, gun: () => gun, sys: () => SY, mount, freeze, saw: sawHit, hit: () => { stat.hits++; } }); AR.setup(G.stations.find(s => s.id === 'rack'));
  G.wave_ = (ax, s, ally) => { CO.ev('w', ax, s, ally ? 1 : 0); addWave(ax, s, ally); }; await nap();
  slams(G); G.ev = makeEvent(G, { P, big, scene, cam }); G.goal = makeGoals(G, { P, $, store, big, xp: n => SY.addXp(n) });
  G.board = makeBoards(G, { P, big, held: () => !!(K.KeyE || inp.use) && !G.ovl });
  HD = makeHorde(G, { P, $, big, scene, cam, TOUCH, tex, pack: HPACK, sys: () => SY, night: () => NT, show, offer, end, save: () => { const sv = { wave: G.wave, score: G.score, ups: { ...ups }, diff: cfg.diff, sys: structuredClone(SY.save()), map: G.mp.id, bd: G.place ? G.board.str() : '', wk: G.wk.i }; if (CO.on) { CO.evw = false; CO.keep(sv); } else store.set('hrun', sv); } });
  RD = makeRaid(G, { P, store, big, $, scene, cam, TOUCH, sys: () => SY, night: () => NT, show, lock, unlock, stats: L => stats(false, null, L), base,
    mod: () => { const c = UPS.filter(u => !(u[3] && lv(u[0]) >= u[3]) && u[0] !== 'hull'), u = c[R() * c.length | 0]; ups[u[0]] = lv(u[0]) + 1; return [u[0], u[1], words(u)]; } });
  SK = G.skill = makeSkill(G, { open: l => SY.open(l), P, scene, vscene, cam, $, big, TOUCH, footH, slow: () => DIFF[cfg.diff].c, power, prog: () => SY.prog, choose: k => { SY.prog.sk = k; store.set('prog', SY.prog); }, carry: () => NT.on && NT.carry, rel: () => rel || !ammo[gun], goods: far => RD.on ? RD.goods(far) : SY.items.filter(i => (i.k === 'box' || i.k === 'pow') && i.p.distanceTo(P.pos) < far).map(i => ({ p: i.p.clone().setY(i.p.y + 1), l: i.k === 'box' ? '打撈箱' : '限時補給', in: 1 })) });
  const tints = {}; CO = G.co = makeNet(G, { P, $, store, big, scene, cam, TOUCH, show, lock, unlock, cfg, guns: ARMS, CB, gun: () => ARMS.indexOf(GUNS[gun]), ads: () => ads, waveT: () => waveT, kit: () => wm, flash: () => fm, tint: c => tints[c] ||= (() => { const m = W.kitMat(tex, { glow: 1.35, rim: .5 }); m.color.set(c); return m; })(), useHeld: () => !!(K.KeyE || inp.use) && !G.ovl,
    queue: () => HD.on ? HD.queue() : NAMES.map(n => n ? queue.filter(q => q === n).length : 0).concat(queue.filter(q => q === 'dredger').length), setQueue: a => { if (HD.on) return HD.restore(a); queue = []; NAMES.forEach((n, i) => { if (n) for (let k = Math.min(60, +a[i] || 0); k > 0; k--) queue.push(n); }); queue.sort(() => R() - .5); if (a[NAMES.length]) queue.unshift('dredger'); spawnT = 1.5; },
    ready: (md, mp) => !busy() && has(md, mp), prep, map: mapOf, mapUI, start: () => G.mp.start, begin: (run, md, mp) => { begin(run, md, mp); P.pos.x += (R() - .5) * (G.mp.id === 'deck' ? 5 : 3); }, tale: () => TL, next: ev => HD.on ? HD.next() : TL.on ? TL.next() : nextWave(ev), jump: w => { G.wave = w; }, done: () => HD.on ? HD.done() : waveDone(), offer, end, skip: () => { if (SY.prep > .1) SY.prep = .05; }, addWave, snap: () => ({ wave: G.wave, score: G.score, ups: { ...ups }, diff: cfg.diff, sys: SY.save(), map: G.mp.id }), toMenu: () => menu(), sync: (pr, wt) => { if (pr <= 0 ? SY.prep > .6 : Math.abs(SY.prep - pr) > .8) SY.prep = Math.max(.01, pr); if (Math.abs(waveT - wt) > .6) waveT = wt; } });
  TL = makeTale(G, { P, $, big, scene, store, TOUCH, footH, sys: () => SY, ups: () => ups, show, lock, unlock, offer, cards, spawnOne, sky: (n, s, r) => NT.sky(n, s, r || .1, !r), go: r => tale(r),
    result: o => { G.state = 'end'; unlock(); SY.pay(G.score, o.win); SY.prep = 0; A.music.level = 0; const cc = CO.on, tb = store.get('tbest', 0), nb = !cc && G.score > tb; if (nb) store.set('tbest', G.score); $('team').hidden = !cc; if (cc) $('team').replaceChildren(...CO.table()); $('again').disabled = cc && !CO.host; $('e1').textContent = o.t; $('e2').textContent = o.d; stats(nb, o.extra); $('again').textContent = cc && !CO.host ? '等房主決定' : o.again; $('again').onclick = () => cc ? CO.again() : tale(o.win ? null : store.get('trun', null)); show('end'); } });
  G.nums = makeNums(G, { cam, $, TOUCH, cfg });
  G.guide = makeGuide(G, { P, $, store, TOUCH, cfg, fresh: () => !best && !hbest && !nbest && !(SY.prog.xp > 0) && SY.prog.lv < 2, hits: () => stat.hits || 0, ammo: () => ammo[gun] / magOf(gun), rel: () => rel }); $('sGd').checked = G.guide.on(); $('sGd').addEventListener('change', () => G.guide.set($('sGd').checked));
  await nap(); await warm([true, false]); await paint(); const set = !$('set').hidden; booted = true; $('more').hidden = true; if (!G.test) makeApp($); menu(); if (set) show('set'); hidden();
}
// 預熱：把每一種東西都先畫一次（含看不到的），材質與模型在載入時就備好，遊戲中第一次出現才不會停頓
// 燈光數不同要用不同的材質版本：選單、守燈、沉港是 true，十次浪潮是 false
// 介面也一樣：命中準心、改裝卡片第一次出現時，瀏覽器要現場準備特效，會停 0.2～0.3 秒
async function paint() {
  const L = [], put = (o, s) => { L.push([o, o.style.cssText, o.className, o.hidden]); o.style.cssText += s; o.hidden = false; }, fr = () => new Promise(r => { const t = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(t); r(); }); }), over = ';z-index:20;pointer-events:none;opacity:.02;';
  try {
    const im = await Promise.all(UPS.concat(CORE).map(u => { const i = new Image(); i.src = `ui/u_${u[0]}.webp`; return i.decode().then(() => i, () => i); })); G.uim = im;
    put($('hud'), over); put($('hm'), ';animation:none;opacity:1;'); put($('big'), ';animation:none;opacity:1;'); $('b1').textContent = '甲板安靜下來了'; $('b2').textContent = '+250'; put($('pick'), over); const c = $('cards'), old = [...c.childNodes];
    c.replaceChildren(...im.slice(-3).map(i => { const b = document.createElement('button'), s = document.createElement('strong'), p = document.createElement('span'), e = document.createElement('em'); b.className = 'card'; s.textContent = '改裝'; p.textContent = '說明'; e.textContent = '按 1 選擇'; b.append(i.cloneNode(), s, p, e); return b; }));
    for (const k of ['core', '', 'core duo']) { $('pick').className = 'scr ' + k; $('hm').className = k ? 'hit kill' : 'hit crit'; await fr(); await fr(); await fr(); }
    c.replaceChildren(...old);
  } catch (e) { console.warn('paint', e); }
  for (const [o, s, c, h] of L.reverse()) { o.style.cssText = s; o.className = c; o.hidden = h; } $('b1').textContent = $('b2').textContent = '';
}
const nap = () => new Promise(r => setTimeout(r, 0));
const wait = p => { mp_ = p; $('more').textContent = `正在載入槍與敵人 ${Math.round(p * 95)}%`; if (!booted && !$('load').hidden && NT) $('bar').style.width = p * 95 + '%'; };
let warmG;
async function warm(modes) {
  if (G.warming) return; const nap = () => new Promise(r => setTimeout(r, 0)), was = NT.lit, mine = []; G.warming = true; await nap();
  try {
    if (!warmG) { warmG = new THREE.Group(); const box = new THREE.PlaneGeometry(1, 1); warmG.add(...await SY.warm(), SK.warm(), ...CO.warm(), new THREE.Mesh(box, waveMat), new THREE.Mesh(box, allyMat), new THREE.Mesh(box, G.en.flashMat)); for (const n in G.models) if (/^s_(pod|sentry|fuse|log)$/.test(n)) { const o = G.models[n].clone(true); o.traverse(m => { if (m.isMesh) { m.material = G.kit; m.castShadow = true; } }); warmG.add(o); } }
    scene.add(warmG); for (const t in TYPE) if (G.models[TYPE[t].model]) mine.push(G.en.spawn(t, 0, 0, 0)); HD.warm(true); G.en.xray(true); const I = [G.en.tm, G.en.im, G.en.bl, G.en.lk, G.en.sh, G.fx.am], ic = I.map(m => m.count); I.forEach(m => { m.count = 1; });
    const keep = []; for (const s of [scene, vscene]) s.traverse(o => { if (o.isLight || o === scene || o === vscene) return; keep.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
    for (const on of modes) { NT.lights(on); renderer.setRenderTarget(cfg.gfx && composer ? composer.renderTarget1 : null); await Promise.race([Promise.all([renderer.compileAsync(scene, cam), renderer.compileAsync(vscene, vcam)]), new Promise(r => setTimeout(r, 15000))]); renderer.setRenderTarget(null); draw(); await nap(); }
    for (const [o, v, f] of keep) { o.visible = v; o.frustumCulled = f; } I.forEach((m, i) => { m.count = ic[i]; });
  } catch (e) { console.warn('warm', e); }
  G.en.xray(false); HD.warm(false); mine.forEach(e => G.en.remove(e)); scene.remove(warmG); NT.lights(was); G.warming = false;
}
// 分頁在背景時瀏覽器會停掉畫面更新；連線中改用背景計時器繼續算，隊友才不會卡住
function hidden() { const f = () => { if (!document.hidden || !CO.on || G.test) return; const n = performance.now(); let k = Math.floor((n - last) / 50); if (k > 0) { last = k > 40 ? n : last + k * 50; k = Math.min(40, k); while (k--) step(.05); } }; try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' }))); w.onmessage = f; w.onerror = () => setInterval(f, 200); } catch { setInterval(f, 200); } }

// ── 沉港：第一次進入才下載，之後切換地圖 ──
const HPACK = 749966, MW = []; // MW：已經蓋好的地圖，順序跟 maps.js 一樣
const idx = id => Math.max(0, MAPS.findIndex(m => m.id === id)), has = (md, id = mapOf()) => (md !== 'horde' || HD.ready) && !!MW[idx(id)];
// 切換地圖；raid 代表搜刮撤離用的沉港：門是鎖的，也沒有機台
function world(m, raid) { MW[0] = G.main; const c = MW[m], mp = G.mp = MAPS[m], big_ = mp.L.half > 36; W.setMap(raid ? LP : mp.L); MW.forEach((w, i) => { if (w) w.root.visible = i === m; }); c.extra?.forEach(o => { o.visible = !raid; }); if (!raid) c.doors?.forEach(o => { o.visible = false; }); G.map = (c.maps ||= [])[raid ? 1 : 0] ||= W.radarMap(); G.place = mp.boards ? mp.name : ''; G.stations = raid ? [] : c.stations; G.pumps = raid ? [] : c.pumps; G.board.near = null; G.board.use(c.bim); G.torch = 0; W.BAKE.value.set(6, 6); if (!raid) SY.PAD.set(mp.pad[0], mp.pad[1], mp.pad[2]); Object.assign(sun.shadow.camera, big_ ? { left: -66, right: 66, top: 60, bottom: -60, far: 220 } : { left: -46, right: 46, top: 40, bottom: -40, far: 190 }); sun.shadow.camera.updateProjectionMatrix(); }
async function port() {
  if (MW[1]) return; const bs = p => { $('bar').style.width = p * 100 + '%'; }; $('lt').textContent = '潮水正在退'; bs(0); $('load').hidden = false;
  try { await loadMap(1, bs); await warm([true]); }
  finally { $('load').hidden = true; }
}
// 選到才下載。只會在選單或房間裡進行，蓋好以後把碰撞格換回原本的地圖
async function loadMap(i, bar) {
  if (MW[i]) return; const mp = MAPS[i], tl = new THREE.TextureLoader(), [m] = await Promise.all([loadPack(mp.file, mp.size, bar), ...mp.tex.filter(n => !tex[n]).map(async n => { const t = await tl.loadAsync(`tex/${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (/_d$/.test(n)) t.colorSpace = THREE.SRGBColorSpace; if (n === mp.id) { t.flipY = false; t.channel = 1; } tex[n] = t; })]);
  for (const n in m) if (/^e_/.test(n)) m[n].traverse(o => { if (o.isMesh) { o.material = G.em; o.castShadow = o.receiveShadow = true; } });
  Object.assign(G.models, m); let w; if (mp.id === 'port') { const was = G.mp.L; W.setMap(LP); w = W.buildPort(scene, tex, G.models, G.kit, mp.L); RD.setup(w); W.setMap(was); } else w = W.buildVillage(scene, tex, G.models, mp.L, mp.id);
  if (mp.boards) w.bim = G.board.setup(w.root, G.models.s_plank, w.kit); AR.setup(w.stations.find(s => s.id === 'rack')); w.root.visible = false; if (w.far) G.far.push(...w.far); MW[i] = w;
}
const mapOf = () => MAPS.some(m => m.id === cfg.map) ? cfg.map : 'vill';
const mapUI = () => document.querySelectorAll('[data-map]').forEach(b => b.setAttribute('aria-pressed', b.dataset.map === mapOf()));
async function base() { if (loading) return; loading = true; try { await port(); } catch (e) { console.error(e); loading = false; big('載入失敗', '請再按一次沉港'); return; } loading = false; NT.off(); RD.off(); GE.off(); G.en.clear(); G.fx.clear(); timers = []; G.mode = 'raid'; G.state = 'menu'; SK.off(); SK.pick($('sk2')); GE.pick($('th2')); world(1, true); G.water = -.8; NT.sky(.22, .06, .1, true); RD.base(); show('base'); }

// ── 狀態 ──
const P = G.p = { pos: new V(0, 4, 5), vel: new V(), yaw: 0, pitch: 0, h: 1.65, eye: 1.6, hp: 100, max: 100, hurtT: 9, jumps: 0, slide: 0, ground: true };
// 載入或預熱中不能開打：預熱用的樣本會跟對局的敵人混在一起
let loadP = null, waitB = null; const busy = () => !!(loadP || G.warming), idle = async () => { while (busy()) await (loadP || new Promise(r => setTimeout(r, 60))); };
async function prep(md, quiet, id = mapOf()) {
  if (busy()) { if (!quiet) { $('lt').textContent = '正在準備'; $('load').hidden = false; } await idle(); if (!quiet) $('load').hidden = true; }
  if (has(md, id)) return true; if (!quiet) $('load').hidden = false; return loadP ||= loadH(md, quiet, id).finally(() => { loadP = null; });
}
async function loadH(md, quiet, id) { loading = true; try { $('lt').textContent = md === 'horde' ? '海面下有動靜' : `正在前往${MAPS[idx(id)].n}`; $('bar').style.width = 0; $('load').hidden = !!quiet; const z = md === 'horde' && !HD.ready, pr = [0, 0], bs = i => p => { pr[i] = p; $('bar').style.width = (z ? pr[0] * .2 + pr[1] * .8 : pr[1]) * 100 + '%'; }; if (MW[idx(id)]) pr[1] = 1; await Promise.all([z && HD.load(bs(0)), loadMap(idx(id), bs(1))]); while (G.warming) await new Promise(r => setTimeout(r, 60)); await warm([true]); return true; } catch (e) { console.error(e); big('載入失敗', '請再試一次'); return false; } finally { loading = false; $('load').hidden = true; } }
async function tale(run) { if (loading) return; const id = run?.map || 'vill'; if (await prep('wave', false, id)) begin(run, 'tale', id); else if (TL.on) menu(); }
async function play(md, run) { const id = run ? run.map || 'deck' : mapOf(); if (loading) return; if (await prep(md, false, id)) begin(run, md, id); }
let hbest = store.get('hbest', 0), HD, TL, SY, NT, RD, SK, CO, AR, GE, loading = false, nbest = store.get('nbest', 0); G.mode = 'wave'; const magOf = i => GUNS[i].tmp ? GUNS[i].mag : SY.mag(i, GUNS[i].mag), full = i => GUNS[i].tmp ? ammo[i] : magOf(i); // 撿來的滿月砲不能補彈
const K = {}, inp = { mx: 0, my: 0, fire: false, aim: false };
let ups = {}, gun = 0, ammo = [], cd = 0, rel = 0, swapT = 0, ads = 0, bloomS = 0, kick = 0, recoil = 0, mines = 2, mineT = 0, minesOut = [], combo = 0, comboT = 0, queue = [], spawnT = 0, waveT = 0, tideHi = false, timers = [], shakeA = 0, flowT = 0, bobT = 0, surges = [], best = store.get('best', 0), stat = {}, sayT = 0, locked = false, noLock = false, dieT = 0;
const lv = k => ups[k] || 0; G.up = lv;
const DIFF = [{ n: '平潮', d: .6, h: .85, s: .9, c: .8 }, { n: '漲潮', d: 1, h: 1, s: 1, c: 1 }, { n: '瘋狗浪', d: 1.5, h: 1.25, s: 1.12, c: 1.5, p: .5 }]; G.DIFF = DIFF; G.wk = rule(0); G.mark = i => { G.wk = rule(i); return i; };
G.hpMul = t => G.wk.hp * DIFF[cfg.diff].h * (G.mode === 'horde' ? 1 + (t === 'giant' ? Math.max(0, G.wave - 5) * .07 : (G.wave - 1) * .15) : TYPE[t]?.boss ? (G.mode === 'night' ? 1.67 : TL?.on ? 1.35 : G.wave > 5 ? 2.2 + Math.max(0, G.wave - 10) * .2 : .85) * (1 - .1 * G.falls()) : 1 + (G.wave - 1) * .10 + Math.max(0, G.wave - 5) * .20) * CO.hp(t);
// 單人的緩衝：浪潮前六波、屍潮前三波受傷較輕；在同一波（或朔夜同一站）倒下重來，每次再少一成，最多少四成。連線不套用
const EASE = { wave: [.55, .6, .65, .7, .75, .87], horde: [.75, .85, .93] }, fallK = () => TL?.on ? 't' + TL.w : G.mode + G.mp.id + G.wave; let falls = { k: '', n: 0 };
G.falls = () => CO.on ? TL?.on ? CO.tries || 0 : 0 : falls.k === fallK() ? Math.min(4, falls.n) : 0;
G.ease = () => CO.on && !TL?.on ? 1 : ((!TL?.on && EASE[G.mode]?.[G.wave - 1]) || 1) * (1 - .1 * G.falls());
const fell = () => { if (CO.on || G.mode === 'raid' || G.mode === 'night') return; const k = fallK(); falls = { k, n: falls.k === k ? falls.n + 1 : 1 }; };
const lend = () => { const n = G.falls(); if (n) G.later(3.4, () => G.state === 'play' && big('小滿分了護盾給您', `這次受到的傷害少${' 一二三四'[n]}成${G.bossW && G.mode === 'wave' && !TL?.on || TL?.on && TL.w === 4 ? '，頭目血量也是' : ''}`)); };
Object.defineProperty(G, 'spdMul', { get: () => G.wk.spd * DIFF[cfg.diff].s * (1 + G.wave * .015) });
G.later = (t, f) => timers.push({ t, f }); G.shake = a => { shakeA = Math.max(shakeA, a); };
const rel2 = new V(); G.pan = p => { rel2.copy(p).sub(cam.position); const d = rel2.length() || 1; return clamp((rel2.x * Math.cos(P.yaw) - rel2.z * Math.sin(P.yaw)) / d, -1, 1) * .8; }; G.vol = p => clamp(1.25 / (1 + p.distanceTo(cam.position) * .07), 0, 1);
G.say = (who, t, d = 6) => { $('who').textContent = who; $('line').textContent = t; $('radio').classList.add('on'); sayT = d; };
const big = (a, b = '') => { $('b1').textContent = a; $('b2').textContent = b; const e = $('big'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); };
const show = id => { KY.wait = null; if (id !== 'shop') AR?.close(true); if (id === 'set') KY.list($('kbs')); for (const s of ['menu', 'pause', 'pick', 'end', 'set', 'arm', 'goals', 'note', 'base', 'room', 'shop']) $(s).hidden = s !== id; $('hud').hidden = !(G.state === 'play' || G.state === 'dying'); $('touch').hidden = !(TOUCH && G.state === 'play'); $('sup').hidden = !(G.mode === 'night' && G.state === 'play'); };

const wkWin = () => { if (G.wk.i !== ruleNo() || store.get('wkd', 0) === weekNo()) return; store.set('wkd', weekNo()); SY.addXp(WXP); G.goal.note(`本週規則「${G.wk.n}」過關，經驗 +${WXP.toLocaleString()}`); };
function wkUI() { const r = rule(ruleNo()), dn = store.get('wkd', 0) === weekNo(); document.querySelectorAll('[data-wk]').forEach(b => { b.setAttribute('aria-pressed', !!cfg.wk); b.replaceChildren(Object.assign(document.createElement('b'), { textContent: `本週規則：${r.n}` }), Object.assign(document.createElement('em'), { textContent: cfg.wk ? '開' : '關' }), Object.assign(document.createElement('small'), { textContent: `${r.d}。經驗多四分之一${dn ? '，本週已過關' : ''}` })); }); }
function menu() { TL?.off(); $('sGd').checked = G.guide.on(); G.ev.stop(); G.mark(0); if (CO.on) CO.leave(); GE.off(); G.ovl = false; if (G.mode === 'raid') { RD.quit(); G.mode = 'wave'; } world(0); HD.off(); SY.wipe(); G.state = 'menu'; A.music.level = 0; NT.idle(); SK.off(); $('hud').classList.remove('night'); G.en.clear(); G.fx.clear(); $('load').hidden = true; const c = store.get('run', null), n = store.get('nrun', null), z = store.get('hrun', null); $('hcont').hidden = !z; if (z) $('hcont').textContent = `續玩屍潮第 ${z.wave} 波`; $('cont').hidden = !c; { const t = store.get('trun', null); $('cnts').hidden = !c && !z && !(n && (n.w || 1) > 1) && !(t && (t.w || 1) > 1); } if (c) $('cont').textContent = `續玩浪潮第 ${c.wave} 波`; $('ncont').hidden = !n || (n.w || 1) < 2; { const t = store.get('trun', null); $('tcont').hidden = !t || (t.w || 1) < 2; if (t) $('tcont').textContent = `續玩朔夜第${'一二三四'[t.w - 1]}站`; } if (n) $('ncont').textContent = `續玩守燈${'初二三四五'[n.w - 1]}更`; $('best').textContent = [nbest ? `守燈最高分 ${nbest.toLocaleString()}` : '', best ? `十次浪潮最高分 ${best.toLocaleString()}` : '', hbest ? `屍潮最高分 ${hbest.toLocaleString()}` : ''].filter(Boolean).join('　'); SY.arm(); diffUI(); mapUI(); wkUI(); G.goal.menu(); { const r = CO.last(); document.querySelectorAll('[data-rj]').forEach(b => { b.hidden = !r; if (r) b.lastChild.textContent = `房間 ${r.c}，第 ${r.run.wave} 波`; }); } show('menu'); }
function diffUI() { document.querySelectorAll('[data-diff]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.diff === cfg.diff)); }
function begin(run, mode = 'wave', map) {
  if (!CO.on && busy()) { waitB ||= idle().then(() => { waitB = null; begin(run, mode, map); }); return; }
  const tl = mode === 'tale'; if (tl) mode = 'wave'; TL?.off(); if (TL) TL.on = tl; Object.assign(pf, { n: 0, t: 0, max: 0, hit: 0, cut: 0 });   G.cause = ''; took = []; wetD = 0; G.ev.reset(); G.mode = mode; G.mark(tl || mode !== 'wave' && mode !== 'horde' ? 0 : CO.on ? CO.wk : run ? run.wk | 0 : cfg.wk ? ruleNo() : 0); if (mode !== 'night') NT.off(); if (mode !== 'raid') { RD.off(); const i = mode === 'night' ? 0 : idx(map || (run ? run.map || 'deck' : mapOf())); world(MW[i] ? i : 0); G.board.reset(mode === 'wave' ? run?.bd : ''); if (mode === 'wave' && G.mp.sky) { NT.sky(...G.mp.sky, .1, true); NT.lights(true); } } if (mode !== 'horde') HD.off(); $('hud').classList.toggle('night', mode === 'night'); $('hud').classList.toggle('raid', mode === 'raid'); $('hud').classList.toggle('horde', mode === 'horde'); document.body.classList.toggle('co', !!CO.on); $('top').classList.remove('hot');
  A.start(cfg.vol); ups = run ? { ...run.ups } : {}; G.score = run?.score || 0; G.wave = (run?.wave || 1) - 1; stat = { kills: 0, shots: 0, hits: 0 }; if (run) cfg.diff = run.diff ?? cfg.diff; SY.begin(run?.sys);
  P.max = 100 + 25 * lv('hull') + SY.maxHp(); P.hp = P.max; P.inv = 0; P.slide = 0; const s0 = mode === 'raid' ? [0, 4, 5, Math.PI] : G.mp.start; P.pos.set(s0[0], s0[1], s0[2]); P.vel.set(0, 0, 0); P.yaw = s0[3]; P.pitch = 0; P.hurtT = 9; G.water = G.mp.low0 ?? -3; G.mk = 0; G.srg = false; G.flowC.update(P.pos.x, P.pos.z); GE.off(); P.bn = 0; AR.begin(run?.sys?.arms); ammo = GUNS.map((_, i) => magOf(i)); equip(0); mines = 2 + lv('buoy'); mineT = 0; combo = 0; timers = []; surges.forEach(s => scene.remove(s.m)); surges = []; minesOut.forEach(m => scene.remove(m.o)); minesOut = [];
  G.en.clear(); G.fx.clear(); SK.begin(); G.goal.begin(); lock(); tideHi = false; P.grabbed = 0; if (mode === 'night') { queue = []; G.pumps.forEach(p => { p.used = false; }); NT.begin(run); } else if (mode === 'raid') { queue = []; waveT = 0; NT.lights(true); RD.begin(); } else if (mode === 'horde') { queue = []; waveT = 0; HD.begin(run?.bd); } else if (tl) { queue = []; waveT = 0; TL.begin(run); } else nextWave(); lend();
}
function nextWave(evac) {
  G.goal.wave(); G.wave++; G.state = 'play'; show(null); const sv = { wave: G.wave, score: G.score, ups: { ...ups }, diff: cfg.diff, sys: structuredClone(SY.save()), map: G.mp.id, bd: G.place ? G.board.str() : '', wk: G.wk.i }; G.board.wave(); if (CO.on) { CO.evw = !!evac; CO.keep(sv); } else store.set('run', sv);
  let w = G.wave <= 10 ? WAVES[G.wave - 1] : [12 + G.wave, 4 + (G.wave >> 1), G.wave >> 2, G.wave % 2, G.wave % 5 === 0 ? 1 : 0, 4 + (G.wave >> 2), 1 + (G.wave >> 3), 1 + (G.wave >> 3)]; tideHi = !!w[3] && !evac; queue = []; if (evac) { w = [16 + G.wave * 2, 5 + (G.wave >> 1), 2 + (G.wave >> 2), 0, 0, 5, 1, 1]; SY.startEvac(); } if (CO.on) w = CO.scale(w); if (G.wk.num > 1) w = w.map((c, i) => i === 3 || i === 4 || !c ? c : Math.round(c * G.wk.num)); if (G.wk.i && !evac) G.later(G.wave === 1 ? 6 : 3, () => G.state === 'play' && G.wk.i && big(`本週規則：${G.wk.n}`, G.wk.d));
  NAMES.forEach((n, k) => { if (n) for (let i = 0; i < (w[k] || 0); i++) queue.push(n); });
  for (let i = queue.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0;[queue[i], queue[j]] = [queue[j], queue[i]]; } G.bossW = !!w[4]; if (w[4]) queue.unshift('dredger'); G.total = queue.length; if (CO.on && !CO.host) queue = [];
  waveT = 0; spawnT = 2.5; G.sirened = false; G.pumps.forEach(p => { p.used = false; }); SY.prep = evac || G.wave === 1 ? 0 : PREP; if (SY.prep) big(`整備 ${PREP} 秒`, tideHi ? `下一波會漲潮，先撿${G.mp.low}的零件` : `去機台強化，或到${G.mp.low}撿零件`); else big(evac ? '呼叫撤離艇' : `第 ${G.wave} 波`, evac ? `撐到它抵達${G.mp.pad[3]}` : `退潮，${G.mp.low}可以通行`); if (!evac) SY.salvage(); A.play('ok', .6);
    if (evac) { G.later(1.5, () => G.say('小滿', '撤離艇出發了，三十五秒後到！它們也聽到了，小心！', 6)); return; }
  (RADIO[G.wave - 1] || ['還有餘波。羅盤，看你能撐多久。']).map(l => { const b = TYPE[G.mp.swap?.dredger]; return !b ? l : l.includes('疏浚母機') ? `有大東西過來了……是「${b.name}」！${b.call[1]}。` : l.replace('第二台母機', `第二隻${b.name}`).replace('擊沉它', '打倒牠'); }).map(l => G.mp.id === 'deck' ? l : l.replace('下層甲板', G.mp.low).replace('甲板', G.mp.at)).forEach((l, i) => { const w = G.wave; G.later(2 + i * 8, () => { if (G.wave === w && G.state === 'play') G.say('小滿', l, 7); }); });
}
// 走得到的地方；出怪點：一般從四邊上來，大地圖從玩家附近的低處鑽出來，有指定出口的地圖從出口進來
const reachAt = (x, z) => { const S = W.HALF * 2, d = G.flowC.d, i = Math.floor(x + W.HALF), j = Math.floor(z + W.HALF); return i >= 0 && j >= 0 && i < S && j < S && d.length === S * S && d[j * S + i] < 1e9 && W.ground(x, z) < 8; };
G.sides = () => G.mp.sides || SIDE; const close_ = (x, z, r) => Math.hypot(x - P.pos.x, z - P.pos.z) < r || CO.nearAny(x, z, r);
G.entry = (side, spread = 58, off = 0, min = 13) => {
  const L = G.sides(), h = W.HALF - .6; let b = null;
  for (let n = 0; n < 90; n++) {
    const s = side || L[R() * L.length | 0], q = s[3]; let x, z, y = -3.2;
    if (q) { x = q[0] + R() * (q[2] - q[0]); z = q[1] + R() * (q[3] - q[1]); y = q[4]; }
    else if (G.mp.near) { const p = G.co?.on ? CO.someone() : P.pos, a = side ? Math.atan2(s[2], s[1]) + (R() - .5) * (1.1 + n * .03) : R() * 6.28, r = 15 + R() * (17 + n * .4); x = clamp(p.x + Math.cos(a) * r, -h, h); z = clamp(p.z + Math.sin(a) * r, -h, h); y = W.ground(x, z) - 1.9; if (y > -1.7 || W.ceil(x, z) < 90) continue; }
    else { const u = clamp((R() - .5) * spread + off, -h, h); x = s[1] ? s[1] * h : u; z = s[2] ? s[2] * h : u; }
    if (!reachAt(x, z)) continue; b = [x, z, y]; if (!close_(x, z, min)) break; }
  return b || [(side || L[0])[1] * h, (side || L[0])[2] * h, -3.2];
};
// 空地：打撈箱、從天上掉下來的閘衛都用這個；大地圖只找玩家附近
G.spot = (min = 9, sky) => { const h = W.HALF - 3.5, F = G.mp.floors || [0], c = G.mp.near || h > 34 ? (G.co?.on ? CO.someone() : P.pos) : null; for (let n = 0; n < 200; n++) { const a = R() * 6.28, r = min + R() * 26, x = c ? clamp(c.x + Math.cos(a) * r, -h, h) : (R() - .5) * 2 * h, z = c ? clamp(c.z + Math.sin(a) * r, -h, h) : (R() - .5) * 2 * h, g = W.ground(x, z); if (!F.some(f => Math.abs(f - g) < .12) || !reachAt(x, z) || (sky && W.ceil(x, z) < 90) || close_(x, z, min) || [[1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]].some(([u, v]) => Math.abs(W.ground(x + u, z + v) - g) > .1)) continue; return [x, g, z]; } return null; };
// 掉在圖外或牆裡的東西，往地圖中間拉到走得到的地方
G.land = (x, z) => { const l = W.HALF - 4; x = clamp(x, -l, l); z = clamp(z, -l, l); for (let k = 1; k > 0; k -= .04) if (reachAt(x * k, z * k) && W.ground(x * k, z * k) < 5) return [x * k, z * k]; return [P.pos.x, P.pos.z]; };
G.edgeSpawn = t => { const [x, z, y] = G.entry(), e = G.en.spawn(t, x, z, y); G.fx.spray(e.pos.clone().setY(Math.max(G.water, y + 1.9)), 8, 5, '#ffe6d0', .1); return e; };
function spawnOne(t) {
  const h = W.HALF, c = G.mp.near ? (CO.on ? CO.someone() : P.pos) : { x: 0, z: 0 }; t = G.mp.swap?.[t] || t;
  if (TYPE[t].boss) { G.en.spawn(t, ...bossAt(G, t)); A.play('tide', .8, .7); G.shake(.6); big(...TYPE[t].call); }
  else if (t === 'spotter') { const a = R() * 6.28; G.en.spawn(t, c.x + Math.cos(a) * (h + 26), c.z + Math.sin(a) * (h + 26), 16); }
  else if (t === 'lantern' && !G.mp.gates) { const a = R() * 6.28, r = G.mp.near ? 40 : h * 1.5; G.en.spawn(t, c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, 12 + R() * 6); }
  else if (t === 'lantern') { const [x, z] = G.entry(); G.en.spawn(t, x, z, W.ground(x, z) + 3); }
  else if (t === 'sluice') { const s = G.spot(12, true); if (!s) { G.edgeSpawn(t); return; } G.fx.ring(s[0], s[2], 2.2, 1.5); G.en.spawn(t, s[0], s[2], 26); }
  else if (t === 'brute') { G.edgeSpawn(t); A.play('tide', .8, .7); G.shake(.5); }
  else G.edgeSpawn(t);
}
function waveDone() {
  G.goal.cleared();
  if (CO.on) CO.clear();
  tideHi = false; G.score += 250 * G.wave; big(G.mp.quiet, `+${250 * G.wave}`); A.play('ok', .8, .8); SY.gain(80 + 20 * G.wave); SY.addXp(120 + 60 * G.wave); G.state = 'clear'; A.music.level = 1;
  const w = G.wave; G.later(2.4, () => { if (G.state !== 'clear' || G.wave !== w) return; /* 連線時可能已經追上下一波 */ if (G.wave === 10) { end(true); return; } offer(); });
}
function cards(title, L) { G.state = 'pick'; unlock(); $('pkh').textContent = title; $('pick').classList.remove('core'); $('pick').classList.add('duo'); $('evac').hidden = true; $('cards').replaceChildren(...L.map(([im, h, p, k, fn]) => { const b = document.createElement('button'), i = new Image(); b.className = 'card'; i.alt = ''; i.src = `ui/${im}.webp`; b.append(i, ...[['strong', h], ['span', p], ['em', k]].map(([t, x]) => { const e = document.createElement(t); e.textContent = x; return e; })); b.onclick = () => { if (G.state === 'pick') { A.play('pick', .5); fn(); } }; return b; })); show('pick'); }
function offer(nc) {
  const night = G.mode === 'night', zed = G.mode === 'horde'; $('pick').classList.remove('duo');
  G.state = 'pick'; unlock(); const pool = UPS.filter(u => !(u[3] && lv(u[0]) >= u[3]) && !(zed && u[0] === 'boots' && !G.mp.boots)), c = [], cp = (night || TL.on ? nc : G.wave % 3 === 2) ? CORE.filter(u => !lv(u[0]) && (u[0] !== 'tesla' || GE.kind() === 'buoy')) : [], core = cp.length > 0; $('pkh').textContent = core ? '挑一項核心改裝' : '挑一項改裝'; $('pick').classList.toggle('core', core); while (c.length < 3 && cp.length) c.push(cp.splice(R() * cp.length | 0, 1)[0]); while (c.length < 3) c.push(pool.splice(R() * pool.length | 0, 1)[0]);
  $('cards').replaceChildren(...c.map((u, i) => { const b = document.createElement('button'); b.className = 'card'; const h = document.createElement('strong'), p = document.createElement('span'), k = document.createElement('em'); h.textContent = u[1]; p.textContent = words(u); k.textContent = lv(u[0]) ? `目前 ${lv(u[0])} 級` : TOUCH ? '新改裝' : `按 ${i + 1} 選擇`; const im = new Image(); im.alt = ''; im.src = `ui/u_${u[0]}.webp`; b.append(im, h, p, k); b.onclick = () => take(u[0]); return b; })); $('evac').hidden = night || zed || TL.on || G.wave < 5 || (CO.on && !CO.host); $('evn').textContent = '分數 ×1.5，保住這一輪'; show('pick');
}
function take(id) { if (G.state !== 'pick') return; ups[id] = lv(id) + 1; A.play('pick', .5); if (id === 'hull') P.max += 25; P.hp = id === 'hull' ? P.max : Math.min(P.max, P.hp + 30); mines = 2 + lv('buoy'); lock(); if (CO.on) CO.picked(); else if (G.mode === 'night') { G.pumps.forEach(p => { p.used = false; }); NT.next(); } else if (HD.on) HD.next(); else if (TL.on) TL.next(); else nextWave(); }
function callEvac() { if (G.state !== 'pick') return; P.hp = Math.min(P.max, P.hp + 30); lock(); nextWave(true); }
const stats = (nb, x, L) => { $('ew').textContent = G.cause; $('ew').hidden = !G.cause; { const s = G.goal.ended(); $('eg').textContent = s; $('eg').hidden = !s; } $('loot').hidden = true; $('es').replaceChildren(...[...(L || [['分數', G.score.toLocaleString() + (nb ? '（新紀錄）' : '')], [G.mode === 'horde' ? '擊倒' : '擊毀', stat.kills], ['命中率', (stat.shots ? Math.round(stat.hits / stat.shots * 100) : 0) + '%'], ...(x ? [x] : [])]), ['經驗', '+' + SY.runXp().xp.toLocaleString()], ['等級', SY.prog.lv + (SY.runXp().lv ? `（+${SY.runXp().lv}）` : '')]].map(([a, b]) => { const d = document.createElement('div'), s = document.createElement('span'), t = document.createElement('b'); s.textContent = a; t.textContent = b; d.append(t, s); return d; })); };
function end(win) {
  if (CO.on && G.state === 'end') return; if (CO.on) CO.ended(win); G.ovl = false;
  if (TL.on) return TL.end('dead');
  if (G.mode === 'raid') return RD.end('dead');
  if (G.mode === 'night') return NT.end(win === 'evac' ? 'board' : 'dead');
  if (G.mode === 'horde') { G.state = 'end'; unlock(); if (win && G.wave === HD.LAST) { G.goal.win(G.mp.id); wkWin(); } SY.pay(G.score, win); SY.prep = 0; A.music.level = 0; const cc = CO.on, nb = !cc && G.score > hbest; if (nb) { hbest = G.score; store.set('hbest', hbest); } if (win && !cc) store.set('hrun', null); $('team').hidden = !cc; if (cc) $('team').replaceChildren(...CO.table()); $('again').disabled = cc && !CO.host; $('e1').textContent = win ? '天亮了' : '被屍潮淹沒'; $('e2').textContent = win ? `第一道光照上${G.mp.dawn}，牠們停下腳步，一個接一個走回海裡。小滿唸完了遠潮號的名單：「三百零七人，都回家了。」` : `${cc ? '全隊' : '您'}在第 ${G.wave} 波倒下。${G.mp.name || G.mp.at}還在，可以從這一波重來。`; stats(nb, ['撐過', `${win ? G.wave : G.wave - 1} 波`]); $('again').textContent = cc && !CO.host ? '等房主決定' : win ? '繼續無盡模式' : `重試第 ${G.wave} 波`; $('again').onclick = () => cc ? CO.again() : win ? (lock(), A.start(cfg.vol), offer()) : play('horde', store.get('hrun', null)); show('end'); return; }
  const ev = win === 'evac'; G.state = 'end'; unlock(); if (ev) G.score = Math.round(G.score * 1.5); SY.pay(G.score, win); SY.prep = 0; A.music.level = 0; if (win === true) { G.endless = true; G.goal.win('wave'); wkWin(); } const nb = !CO.on && G.score > best; if (nb) { best = G.score; store.set('best', best); } if (win && !CO.on) store.set('run', null);
  $('e1').textContent = ev ? '成功撤離' : win ? '潮水退了' : '被潮水帶走'; $('e2').textContent = ev ? `您帶著 ${SY.scrap.toLocaleString()} 個零件登上撤離艇，分數乘以 1.5。` : win ? (G.mp.swap?.dredger ? `${TYPE[G.mp.swap.dredger].name}不動了，渦輪恢復正轉。` : '母機沉入海底，渦輪恢復正轉。') + '小滿在頻道裡笑了：「羅盤，回家吧。」' : `您在第 ${G.wave} 波倒下。${G.mp.name || G.mp.at}還在，可以從這一波重來。`;
  stats(nb); $('team').hidden = !CO.on; $('again').disabled = false; if (CO.on) { if (!win) $('e2').textContent = `全隊在第 ${G.wave} 波倒下。${G.mp.name || G.mp.at}還在，可以從這一波重來。`; $('team').replaceChildren(...CO.table()); const h = CO.host; $('again').disabled = !h; $('again').textContent = h ? ev ? '再守一輪' : win ? '繼續無盡模式' : `重試第 ${G.wave} 波` : '等房主決定'; $('again').onclick = () => CO.again(); show('end'); return; }
  $('again').textContent = ev ? '再守一輪' : win ? '繼續無盡模式' : `重試第 ${G.wave} 波`; $('again').onclick = () => ev ? begin(null, 'wave', G.mp.id) : win ? (lock(), A.start(cfg.vol), offer()) : begin(store.get('run', null)); show('end');
}

// ── 戰鬥 ──
// 受傷：1.2 秒內最多扣上限的三成五，被圍毆也來得及反應；why 記下是誰打的，倒下時寫在結束畫面。raw＝不受上限（溺水）
const BURST = 1.2, CAP = .35; let took = [], wetD = 0;
const cause = () => { const m = new Map(); for (const h of took) if (G.time - h.t < 4 && h.d > .5) { const v = m.get(h.n) || [0, 0]; if (!h.raw) v[0]++; v[1] += h.d; m.set(h.n, v); } return [...m].sort((a, b) => b[1][1] - a[1][1]).slice(0, 3).map(([n, [c, d]]) => `${n}${c > 1 ? ` ${c} 次` : ''}扣 ${Math.round(d)}`).join('、'); };
G.soak = d => { wetD += d; if (wetD > 3) { took.push({ t: G.time, d: wetD, n: '帶電的海水', raw: 1 }); wetD = 0; } };
G.hurt = (d, from, why = '敵人的攻擊', raw) => { if (G.mute || G.state !== 'play' || P.inv > 0 || P.down) return; d *= G.wk.take * DIFF[cfg.diff].d * (1 + (G.wave - 1) * .06) * G.ease(); took = took.filter(h => G.time - h.t < 4); if (!raw) d = Math.min(d, Math.max(0, P.max * CAP - took.reduce((a, h) => a + (!h.raw && G.time - h.t < BURST ? h.d : 0), 0))); let sh = 0; if (P.ar > 0 && !raw) { sh = Math.min(P.ar, d); P.ar -= sh; if (P.ar < .5) { P.ar = 0; big('護甲片碎了'); A.play('hit1', .8, .7); G.fx.spray(tmp.copy(P.pos).setY(P.pos.y + 1.2), 12, 5, '#d9e4df', .06); } } took.push({ t: G.time, d: Math.min(d, P.hp + sh), n: why, raw }); if (d > 0) G.goal.hurt(); d -= sh; P.hp -= d; P.hurtT = 0; if (NT.on) NT.took(d); shakeA = Math.max(shakeA, .25); A.play('hit2', .5, .7); $('dmg').style.opacity = 1; if (from) { const a = Math.atan2(from.x - P.pos.x, from.z - P.pos.z) - P.yaw; $('dir').style.transform = `rotate(${180 - a * 57.3}deg)`; $('dir').style.opacity = 1; } if (P.hp <= 0 && !SY.revive()) { P.hp = 0; const c = cause(); if (CO.on) { G.cause = ''; CO.down(c || why); return; } G.cause = `血量歸零。倒下前 4 秒：${c || why}`; big('倒下了', c || why); fell(); G.state = 'dying'; dieT = 1.8; SK.off(); A.play('bigboom', .7, .7); $('touch').hidden = true; } };
G.onHit = (e, d, crit, hard, at) => { G.nums?.hit(e, d, crit, hard, at); const h = $('hm'); h.className = ''; void h.offsetWidth; h.className = hard ? 'hit hard' : crit ? 'hit crit' : 'hit'; A.play(hard ? 'click' : crit ? 'hit1' : 'hit3', crit ? .5 : .3, crit ? 1.5 : 1.25); };
G.onKill = (e, crit) => { stat.kills++; G.goal.kill(e, crit); if (NT.on) NT.killed(e, e.lit); if (RD.on) RD.killed(e); SK.kill(e); const sg = SY.kill(e, crit); comboT = 4.5; combo = Math.min(combo + 1, 20); if (combo > 9) G.goal.combo(combo); const s = Math.round(e.T.pts * (1 + (combo - 1) * .1)); G.score += s; if (lv('brink')) P.hp = Math.min(P.max, P.hp + 6); if (lv('recoil') && gun === 1) ammo[1] = Math.min(magOf(1), ammo[1] + Math.max(2, Math.round(GUNS[1].mag * .1))); if (lv('pump')) P.hp = Math.min(P.max, P.hp + 4 * lv('pump')); const h = $('hm'); h.className = ''; void h.offsetWidth; h.className = 'hit kill'; const li = document.createElement('li'); li.textContent = `${crit ? '弱點 ' : ''}${e.T.name}${RD.on ? '' : ` 零件 +${sg}`}`; $('feed').prepend(li); setTimeout(() => li.remove(), 2600); while ($('feed').children.length > 4) $('feed').lastChild.remove(); };
function equip(i) { if (i === gun && G.guns[i].visible) return; gun = i; P.spin = 0; P.bn = 0; rel = 0; P.swM = GUNS[i].sw || .32; P.still = 0; swapT = P.swM * SY.rel(); G.guns.forEach((g, j) => { g.visible = j === i; }); GUNS[i].magO.position.y = GUNS[i].magY; A.play('sw', .4); $('gi').src = `ui/${GUNS[i].id}.webp`; }
// 換槍：a 裝進它的槍位；now＝在場上換，直接拿到手上
function mount(a, now) { const s = a.slot; if (GUNS[s] !== a) { GUNS[s].obj.visible = false; GUNS[s] = a; G.guns[s] = a.obj; } ammo[s] = magOf(s); if (gun === s) rel = 0; if (now) { a.obj.visible = false; equip(s); } }
// 打開換槍櫃：單人暫停，連線時照常進行
function freeze(on, quiet) { if (on) { for (const k in K) K[k] = false; inp.mx = inp.my = 0; if (CO.on) G.ovl = true; else G.state = 'pause'; unlock(); return; } if (CO.on) G.ovl = false; else if (G.state === 'pause') G.state = 'play'; if (!quiet) { lock(); show(null); } }
// 引爆鉚釘：每根鉚釘都算傷害，並波及旁邊
const pop = () => { if (!lv('stick')) return; let n = 0; for (const e of [...G.en.list]) if (e.st) { const k = e.st, c = G.en.center(e, new V()); e.st = 0; G.later(.12 + n++ * .06, () => { const dm = 13 * k * SY.dmg(0) * 1.25 ** lv('rivet'); G.fx.boom(c, 1 + k * .14, MINT); A.play('boom2', .6 * G.vol(c), 1.4, G.pan(c)); for (const x of [...G.en.list]) if (x !== e && !x.T.boss && G.en.center(x, tmp).distanceTo(c) < 3.4) G.en.damage(x, dm * .45, x.pos); G.en.damage(e, dm, c); }); } if (n) G.shake(.3); };
const reload = () => { if (GUNS[gun].tmp) return; P.bn = 0; if (GUNS[gun].nail) AR.nails.pop(); if (!rel && ammo[gun] < magOf(gun)) pop(); if (!rel && ammo[gun] < magOf(gun) && G.state !== 'menu') { const g = GUNS[gun], q = .75 ** lv('quick') * SY.rel(); if (g.shell) { P.shl = (g.reload - .35) / magOf(gun) * q; rel = .35 * q + (magOf(gun) - ammo[gun]) * P.shl; } else rel = g.reload * q; G.relT = rel; A.play('mag', .5, .9); } };
const power = () => (lv('flow') ? clamp(.8 + Math.hypot(P.vel.x, P.vel.z) * .072, .8, 1.7) : 1) * (lv('brink') && P.hp < P.max * .5 ? 1.8 : 1);
const dirv = new V(), right = new V(), upv = new V(), mz = new V(), tmp = new V(), CB = new THREE.Color(3, 1.5, .6);
const aimAt = () => { cam.getWorldDirection(dirv); right.set(1, 0, 0).applyQuaternion(cam.quaternion); upv.set(0, 1, 0).applyQuaternion(cam.quaternion); mz.copy(cam.position).addScaledVector(dirv, .8).addScaledVector(right, .15 * (1 - ads)).addScaledVector(upv, -.12); }; // 槍口在場景裡的位置與方向
function fire() {
  const g = GUNS[gun]; if (P.down || cd > 0 || swapT > 0 || SK.kn > .1 || SK.fly || rel) return false; if (P.hot > 0) { if (!inp.held) A.play('err', .3, 1.4); cd = .3; return false; } if (ammo[gun] <= 0) { A.play('click', .5); if (g.tmp) AR.spent(); else reload(); cd = .25; return false; } if (g.spin && P.spin < 1) return false;
  const last = lv('last') && ammo[gun] <= magOf(gun) / 4 ? 1 + .6 * lv('last') : 1; if (!SY.free()) ammo[gun]--; const owe = Math.max(cd, -(G.dt || 0)); cd = g.rate; if (g.burst) { P.bn = (P.bn > 0 ? P.bn : g.burst) - 1; if (ammo[gun] <= 0) P.bn = 0; if (P.bn) cd = .062; } if (P.over > 0) cd /= 1.4; cd += owe; /* 上一格多等的時間補回來，射速才不會被畫面張數影響 */ let hit1 = null; stat.shots++; G.goal.shot(gun); CO.shotN(); if (RD.on) RD.shot(g); A.gun[g.sfx](); const st = .7 ** lv('gyro'), sp = (g.spread + (g.ads - g.spread) * ads + bloomS * .02 * (1 - ads * .6) + (P.ground || g.rf ? 0 : .012)) * st * (g.still ? 1 - .65 * (P.still || 0) : 1);
  aimAt();
  if (gun === 1 && lv('recoil')) { const q = Math.min(1, g.rate / .64); P.vel.x -= dirv.x * 9 * q; P.vel.z -= dirv.z * 9 * q; if (dirv.y < -.25) { const j = P.rj || 0, u = Math.max(q, .2); P.vel.y = Math.max(P.vel.y, -2) - dirv.y * 11.5 * u * .55 ** j; P.rj = j + u; /* 沒落地前，一發比一發推得低 */ P.ground = false; P.coy = 0; } P.kick = .3; }
  const pw = power(); let any = false, tagged = null; const col = g.tr ? (g.trc ||= new THREE.Color(...g.tr[1])) : CB, n = g.pel + (g.fall ? 3 * lv('bore') : 0);
  if (g.cone) { hit1 = torch(g, g.dmg * SY.dmg(gun) * last * pw); any = !!hit1; }
  else if (g.gush) { hit1 = gush(g, g.dmg * SY.dmg(gun) * last * pw); any = !!hit1; }
  else if (g.saw) { const sd = clearOf(sawDir(g, sp)); AR.saw(cam.position, mz, sd, { turn: sd.length(), to: dirv.clone(), g, max: g.saw, far: g.far, dm: g.dmg * SY.dmg(gun) * 1.25 ** lv('rivet') * last * pw }); }
  else if (g.nail) AR.nails.shoot(cam.position, mz, clearOf(sawDir(g, sp)), { s: gun, r: g.nail * (1 + .2 * lv('coil')), dm: g.dmg * SY.dmg(gun) * last * pw });
  else if (g.lob) AR.lob(cam.position, mz, tmp.copy(dirv).addScaledVector(right, (R() - .5) * sp).addScaledVector(upv, (R() - .5) * sp).normalize(), { k: g.net ? 'net' : g.moon ? 'moon' : 'shell', s: gun, hold: g.net, dm: g.dmg * SY.dmg(gun) * last * pw, r: g.lob * (1 + (g.moon ? 0 : .15 * lv('coil'))) });
  else for (let i = 0; i < n; i++) {
    const a = R() * 6.28, r = Math.sqrt(R()) * sp, d = dirv.clone().addScaledVector(right, Math.cos(a) * r).addScaledVector(upv, Math.sin(a) * r).normalize(), wd = W.rayWorld(cam.position, d, g.far * 1.4), h0 = G.en.ray(cam.position, d, wd, TOUCH ? .14 : .05), mate = g.heal && CO.on ? CO.aimed(cam.position, d, h0 ? h0.t : wd) : null, h = mate ? null : h0, L = mate ? mate.t : h ? h.t : wd, end = cam.position.clone().addScaledVector(d, L);
    if (g.arc) G.fx.arc(mz, end, .16); else if (!g.pierce && (n === 1 || i % 2 === 0)) G.fx.tracer(mz, end, g.tr?.[0] || .028, col);
    if (mate) { any = true; CO.mend(mate.p, g.heal * (1 + .25 * lv('bore'))); G.fx.spray(end, 8, 3, MINT, .06, null, -1, .6); continue; }
    if (h) { any = true; const far = g.id === 'w_swarm' ? 8 * lv('bore') : 0, fall = g.fall ? clamp(1.25 - L / 26, .25, 1) : g.fo && !h.e.T.boss ? clamp(1 - (L - far - g.fo[0]) / (g.fo[1] - g.fo[0]) * (1 - g.fo[2]), g.fo[2], 1) : 1, dm = g.dmg * SY.dmg(gun) * (gun === 0 ? 1.25 ** lv('rivet') : 1) * last * fall * (g.cut && h.h[4] < .3 ? .9 : h.h[4]) * pw * (g.vs?.[h.e.T.boss ? 'boss' : h.e.type] || 1) * (g.wk && h.h[5] ? g.wk : 1) * (g.cut ? saw(h.e, g) : 1); if (g.tag) tagged = h.e; if (g.slow && !h.e.T.boss) h.e.slow = Math.max(h.e.slow || 0, g.slow + lv('bore')); if (gun === 0 && lv('stick')) h.e.st = Math.min(14, (h.e.st || 0) + clamp(Math.round(g.dmg / 18), 1, 5)); G.fx.spray(end, h.h[4] < .3 ? 6 : 3, 5, g.arc ? MINT : CORAL, .045); if (g.arc) chain(h.e, dm, 2 + 2 * lv('coil')); if (g.fall) { const k = (h.e.type === 'pincer' ? .16 : .09) * fall; G.en.nudge(h.e, d.x * k, d.z * k); } if (g.cut) { G.fx.spray(end, 2, 6, col, .05); if (h.e.type === 'sluice' && !h.e.noSh && h.h[4] < .3 && (h.e.jt = (h.e.jt || 0) + dm) > h.e.max * .28) { G.en.breakShield(h.e); A.play('bigboom', .35, 1.7); A.play('door', .8, .7); } } G.en.damage(h.e, dm, end, !!h.h[5]); hit1 ||= [h, dm]; if (g.cut && lv('coil')) end.copy(skewer(h, d, wd, dm / h.h[4], { pierce: 1 + lv('coil') })); if (g.pierce) end.copy(skewer(h, d, wd, dm / h.h[4], g)); if (g.thru) skewer(h, d, wd, dm / h.h[4], { pierce: g.thru }); }
    else if (wd < g.far * 1.3) { if (end.y < G.water) G.fx.spray(end.setY(G.water), 3, 3, '#e8f4ee', .05); else if (Math.max(Math.abs(end.x), Math.abs(end.z)) < W.HALF && (n === 1 || i % 2 === 0)) G.fx.impact(end, W.normalAt(end, d, tmp), n === 1 ? .15 : .10); }
    if (g.pierce) G.fx.tracer(mz, end, .07, CB);
  }
  if (tagged) G.en.tag(tagged, g.tag + 2 * lv('bore')); if (any) { stat.hits++; if (hit1) SY.proc(gun, hit1[0], hit1[1]); } bloomS = Math.min(1, bloomS + (g.auto ? .16 : .5)); kick = 1; recoil += g.kick * st * (1 - ads * .3); P.yaw += (R() - .5) * g.kick * .45 * st; G.muzzle.visible = !g.cut && !g.cone && !g.gush && !g.saw && !g.nail; vfl.intensity = g.cut || g.nail ? 2 : 5; vfl.color.set(g.tag ? '#ff6a4a' : g.arc || g.heal || g.gush ? '#6fffd8' : g.cut ? '#7fd8ff' : g.moon ? '#fff3d6' : '#ffa45e'); if (!g.cut && !g.nail) G.fx.flash(mz, 26, g.cone ? .14 : .07, g.arc || g.heal || g.gush ? MINT : CB);
  if (ammo[gun] <= 0) G.later(.18, g.tmp ? () => { if (GUNS[gun] === g && !ammo[gun]) AR.spent(); } : reload); return true;
}
// 鋸片從槍口飛出，先飛到準星指到的那一點，之後沿著視線直飛
const sawDir = (g, sp) => { const o = cam.position, h = G.en.ray(o, dirv, g.far, .1), L = Math.max(3, Math.min(h ? h.t : 99, W.rayWorld(o, dirv, g.far))); return new V().copy(o).addScaledVector(dirv, L).addScaledVector(right, (R() - .5) * sp * L).addScaledVector(upv, (R() - .5) * sp * L).sub(mz); };
// 從高台邊往下打：槍口那條線會擦到台緣，但眼睛看得到，就改從眼睛的位置射出
const clearOf = d => { const l = d.length(), q = new V().copy(d).divideScalar(l || 1); if (W.rayWorld(mz, q, l) > l - .5) return d; const e = new V().copy(d).add(mz).sub(cam.position), L = e.length(); if (W.rayWorld(cam.position, q.copy(e).divideScalar(L), L) < L - .5) return d; mz.copy(cam.position); return e; };
// 鋸盤槍：鋸片每穿一台少一成；打在大腿以下，殭屍兩條腿都斷、爬得更慢（腿傷超過血量上限＝兩條都斷），機械慢 2 秒
function sawHit(b, h, at) {
  const e = h.e, low = (at.y - e.pos.y) / e.s < .74, dm = b.dm * .9 ** b.n * (low && h.h[4] >= .7 ? Math.max(1, h.h[4]) : h.h[4]); if (!b.n) { stat.hits++; SY.proc(0, { e }, dm); if (!e.alive) return; }
  if (low && h.h[4] >= .3 && !e.T.boss) { if (!e.T.inst) e.slow = Math.max(e.slow || 0, 2); else { e.leg = Math.max(e.leg || 0, e.max * 1.05); if (e.net) e.owl = (e.owl || 0) + e.max * 1.05; } }
  if (lv('stick')) e.st = Math.min(14, (e.st || 0) + 3); G.fx.spray(at, 6, 6, h.h[4] < .3 ? '#ffd08a' : CORAL, .045); G.en.damage(e, dm, at, !!h.h[5]);
}
// 潮閘槍：扇形水浪，越近推得越遠。閘衛正面的閘板頂得住一半；大型的只退一點，也打不斷
function gush(g, dm) {
  const far = g.gush + 1.5 * lv('bore'), o = cam.position; let first = null, best = 99; G.fx.gush(mz, dirv, far); G.shake(.22);
  for (const e of [...G.en.list]) {
    if (e.asleep) continue; const c = G.en.center(e, new V()), v = tmp.copy(c).sub(o), r = e.T.boss ? e.T.R : e.T.r * .5 * e.s, L = v.length() || .01; if (L - r > far || Math.acos(clamp(v.dot(dirv) / L, -1, 1)) > .5 + Math.atan(r / L) || !W.canSee(o, c)) continue;
    const front = e.type === 'sluice' && !e.noSh && (P.pos.x - e.pos.x) * Math.sin(e.yaw) + (P.pos.z - e.pos.z) * Math.cos(e.yaw) > 0, big = e.type === 'brute' || e.type === 'giant', q = clamp(1.15 - L / far * .65, .5, 1), l = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) || .1, f = 24 * q * (big ? .2 : front ? .5 : 1);
    if (!e.T.boss) { e.push = { x: (e.pos.x - P.pos.x) / l * f, z: (e.pos.z - P.pos.z) / l * f, t: .42 }; if (e.net) CO.shove(e, e.push.x, e.push.z); if (!big) { e.stun = Math.max(e.stun || 0, front ? .3 : .6); e.wind = 0; e.grab = 0; } }
    G.fx.spray(c, 5, 5, '#a9d6cf', .035, dirv); if (L < best) { best = L; first = [{ e }, dm * q]; } G.en.damage(e, dm * q * (front ? .2 : 1), c);
  }
  return first;
}
// 焊炬：錐形火焰，燒到的都算；閘衛的正面閘板擋得住火
function torch(g, dm) {
  const far = g.cone + lv('coil'), o = cam.position; let first = null; P.fl = .13;
  for (const e of [...G.en.list]) { const c = G.en.center(e, new V()), v = tmp.copy(c).sub(o), r = e.T.boss ? e.T.R : e.T.r * .5 * e.s, L = v.length() || .01; if (L - r > far || Math.acos(clamp(v.dot(dirv) / L, -1, 1)) > .24 + Math.atan(r / L) || !W.canSee(o, c)) continue; const front = e.type === 'sluice' && !e.noSh && (P.pos.x - e.pos.x) * Math.sin(e.yaw) + (P.pos.z - e.pos.z) * Math.cos(e.yaw) > 0, k = front ? .2 : 1; if (!front) { e.burn = Math.max(e.burn || 0, 1.6); e.bd = Math.max(e.bd || 0, dm * .5); } first ||= [{ e }, dm]; G.en.damage(e, dm * k, c); }
  return first;
}
// 水刀：一直切同一台，傷害最多加六成
function saw(e, g) { const s = P.saw ||= { e: null, t: 0, at: 0 }; if (s.e !== e || G.time - s.at > .35) { s.e = e; s.t = 0; } s.t += g.rate; s.at = G.time; return 1 + Math.min(.6, s.t * .35); }
// 魚叉：穿過第一台後繼續往後打，每多一台傷害少兩成；打在閘板上就停
function skewer(h, d, wd, dm, g) { const o = cam.position, seen = new Set([h.e]); let L = h.t; for (let k = 1; k < g.pierce && h.h[4] >= .3; k++) { h = G.en.ray(o, d, wd, .08, seen); if (!h) { L = wd; break; } seen.add(h.e); L = Math.max(L, h.t); const at = o.clone().addScaledVector(d, h.t); G.fx.spray(at, 4, 6, CORAL, .05); G.en.damage(h.e, dm * .8 ** k * h.h[4], at, !!h.h[5]); } return o.clone().addScaledVector(d, L); }
function chain(e, dmg, n) { // 泡在水裡的目標不受距離限制
  const wet = x => G.water > x.pos.y + .3 && !x.T.boss, from = G.en.center(e, new V()), set = new Set([e]); let c = e, cp = from, wetHit = wet(e), max = n + (wetHit ? 4 : 0);
  for (let i = 0; i < max; i++) { let b = null, bd = 1e9; for (const x of G.en.list) { if (set.has(x)) continue; const d = G.en.center(x, tmp).distanceTo(cp), lim = wetHit && wet(x) ? 26 : 8; if (d < lim && d < bd) { bd = d; b = x; } } if (!b) break; set.add(b); const q = G.en.center(b, new V()); G.fx.arc(cp, q, .24); const w = wet(b); G.later(.04 + i * .03, () => G.en.damage(b, dmg * (w && wetHit ? .95 : .6), q)); cp = q; c = b; } if (set.size > 1) A.play('zap', .4, 1.5);
}
function throwMine() { if (P.down) return; if (mines <= 0) { A.play('err', .4); return; } mines--; const th = GE.kind(); if (th !== 'buoy') { cam.getWorldDirection(dirv); GE.toss(th, dirv); A.play('thrust', .3, 2, 0, .1); return; } const o = G.models.buoy.clone(true); scene.add(o); cam.getWorldDirection(dirv); minesOut.push({ o, p: cam.position.clone().addScaledVector(dirv, .6), v: dirv.clone().multiplyScalar(17).add(tmp.set(0, 3.5, 0)).addScaledVector(P.vel, .5), t: 0, arm: 0 }); A.play('thrust', .3, 2, 0, .1); }
G.surge = pos => { const ax = Math.abs(pos.x) > Math.abs(pos.z) ? 'x' : 'z', s = Math.sign(pos[ax]); CO.ev('w', ax, s, 0); A.play('tide', .9, 1.3); G.say('小滿', '潮浪來了，跳起來或站上高處！', 2.6); G.later(1.2, () => addWave(ax, s)); };
function addWave(ax, s, ally, far) { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, W.HALF * 2 + 2, 18, 1, false, 0, Math.PI), ally ? allyMat : waveMat); m.rotation.order = 'YXZ'; if (ax === 'x') m.rotation.set(Math.PI / 2, 0, 0); else m.rotation.set(0, 0, Math.PI / 2); m.scale.set(1, 1, 1); scene.add(m); surges.push({ m, ax, s, u: (W.HALF + 4) * s, y: G.mp.floors?.[0] ?? 0, hit: false, ally, far, set: new Set() }); A.burst(900, .6, 2.2, .5); }
const waveMat = new THREE.MeshStandardMaterial({ color: '#e8a088', roughness: .15, transparent: true, opacity: .86, side: THREE.DoubleSide, emissive: '#a83a18', emissiveIntensity: .5 }), allyMat = new THREE.MeshStandardMaterial({ color: '#7fd8c4', roughness: .15, transparent: true, opacity: .86, side: THREE.DoubleSide, emissive: '#1d8a74', emissiveIntensity: .5 });

// ── 玩家 ──
const footH = (x, z) => { let m = -99; for (let i = 0; i < 8; i++) m = Math.max(m, W.ground(x + Math.cos(i * .785) * .34, z + Math.sin(i * .785) * .34)); return m; };
function jump() { if (G.state !== 'play' || P.down || SK.jump()) return; if (P.ground || P.coy > 0) { P.vel.y = 8.4; P.ground = false; P.coy = 0; P.slide = 0; A.burst(500, 1, .09, .16); } else if (wallKick()) return; else if (P.jumps > 0) { P.jumps--; P.vel.y = 8; A.play('thrust', .22, 1.9, 0, .1); G.fx.spray(P.pos, 6, 3, MINT, .05); } else P.jb = .16; }
// 按早了先記住：動作做得到時立刻補上，不用再按一次
let want = null, wheelT = 0; const press = f => { want = f() ? null : { f, t: .35 }; };
const KNIFE = () => !P.down && SK.knife(), SKILL = () => { if (P.down) return true; if (SK.fly && SK.ready()) return false; SK.use(); return true; };
const trigger = () => { inp.fire = true; inp.held = false; inp.tap = .22; if (rel && ammo[gun] > 0) { rel = 0; cd = Math.max(cd, .06); } }; // 換彈中按射擊：彈匣還有子彈就中斷換彈
function wallKick() { // 空中貼牆時蹬出去，不消耗二段跳
  if ((P.wj || 0) >= (SY.perks.float ? 3 : 2)) return false; let nx = 0, nz = 0; for (let i = 0; i < 12; i++) { const a = i * .5236, g = W.ground(P.pos.x + Math.cos(a) * .95, P.pos.z + Math.sin(a) * .95); if (g < 50 && g > P.pos.y + 1) { nx -= Math.cos(a); nz -= Math.sin(a); } } const l = Math.hypot(nx, nz); if (l < .5) return false; nx /= l; nz /= l;
  P.wj = (P.wj || 0) + 1; const into = P.vel.x * nx + P.vel.z * nz; P.vel.x += (6.5 - Math.min(0, into)) * nx; P.vel.z += (6.5 - Math.min(0, into)) * nz; P.vel.x -= Math.sin(P.yaw) * 2.2; P.vel.z -= Math.cos(P.yaw) * 2.2; P.vel.y = 8.6; P.kick = .28; P.lean = (nx * Math.cos(P.yaw) - nz * Math.sin(P.yaw)) * -.09; A.burst(700, 1, .12, .3); A.play('hit3', .3, .7); G.fx.spray(tmp.set(P.pos.x - nx * .5, P.pos.y + .3, P.pos.z - nz * .5), 7, 3, '#e8f4ee', .05, null, 9); return true; }
function slide() { if (G.state !== 'play' || P.down || SK.fly) return; if (P.slide > 0) { P.slide = 0; P.slCd = .22; const l = Math.hypot(P.vel.x, P.vel.z) || 1, q = Math.min(9.6, l) / l; P.vel.x *= q; P.vel.z *= q; P.carry = .35; return; } if (!P.ground) { if (lv('anchor') && !P.slam && P.pos.y - footH(P.pos.x, P.pos.z) > 1.1) { P.slam = 1; P.vel.y = -28; P.vel.x *= .4; P.vel.z *= .4; A.burst(420, .8, .3, .4, 'bandpass'); } else P.slBuf = .35; return; } if (!(P.slCd > 0) && !P.deep && Math.hypot(P.vel.x, P.vel.z) > 4) { P.slN = (P.slN || 0) + 1; P.slBuf = 0; P.slide = .75; const l = Math.hypot(P.vel.x, P.vel.z); P.vel.x *= 12.5 / l; P.vel.z *= 12.5 / l; A.burst(1500, .8, .5, .2, 'bandpass'); } }
function quake(v) { // 墜錨落地
  const c = P.pos.clone().setY(P.pos.y + .3), r = 6.2; G.fx.ring(c.x, c.z, r, .45); G.fx.spray(c, 34, 9, MINT, .08); G.fx.puff(c, 1, 3, .6, '#b9b3a4', .4, 0, .6, 2); A.play('bigboom', .8, 1.3); G.shake(.8); const dm = (70 + (v - 11) * 8) * (1 + (G.wave - 1) * .16);
  for (const e of [...G.en.list]) { if (e.T.boss) continue; const d = G.en.center(e, tmp).distanceTo(c); if (d > r) continue; const k = 1.6 / Math.max(.6, d); G.en.nudge(e, (e.pos.x - c.x) * k, (e.pos.z - c.z) * k); G.en.damage(e, dm * (1 - d / r * .5), e.pos); } }
function movePlayer(dt) {
  let x = inp.mx, y = inp.my; if (!TOUCH || !inp.tm) { x = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0); y = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0); } const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  P.deep = G.water > P.pos.y + .35; const wet = P.deep && !lv('boots'), run = !NT.carry && (TOUCH ? l > .92 : K.ShiftLeft || K.ShiftRight) && l > .1 && !inp.aim && (!inp.fire || GUNS[gun].rf), spd = (run ? 8.6 : 5.9) * (1 - ads * .4) * 1.1 ** lv('fins') * (wet ? RD.on ? .75 : .58 : 1) * (NT.carry ? .92 : 1) * (RD.on ? RD.slow : 1) * (HD.on ? HD.slow : 1) * (P.down ? .14 : 1) * (GUNS[gun].spd || 1); P.run = run && l > .1;
  const s = Math.sin(P.yaw), c = Math.cos(P.yaw), wx = (x * c - y * s) * spd, wz = (-x * s - y * c) * spd, k = P.slide > 0 ? .9 : P.kick > 0 ? .4 : P.ground ? (P.carry > 0 ? 3 : 12) : 2.6; P.kick = Math.max(0, (P.kick || 0) - dt); P.carry = Math.max(0, (P.carry || 0) - dt); P.slCd = Math.max(0, (P.slCd || 0) - dt); P.slBuf = Math.max(0, (P.slBuf || 0) - dt); P.lean = (P.lean || 0) * Math.exp(-dt * 6);
  if (P.slide > 0) { P.slide -= dt; const f = Math.exp(-dt * 1.1); P.vel.x *= f; P.vel.z *= f; } if (P.ground || l > .1) { P.vel.x += (wx - P.vel.x) * Math.min(1, k * dt); P.vel.z += (wz - P.vel.z) * Math.min(1, k * dt); }
  P.vel.y -= 22 * dt; const lim = W.HALF - .45;
  for (const a of ['x', 'z']) { const o = P.pos[a]; P.pos[a] = clamp(o + P.vel[a] * dt, -lim, lim); const g = footH(P.pos.x, P.pos.z); if (g > P.pos.y + (P.ground ? .55 : .12)) { P.pos[a] = o; if (!P.ground && g - P.pos.y < 1.15 && P.vel.y < 5 && l > .2) P.vel.y = 5.6; else P.vel[a] *= .2; } }
  P.pos.y += P.vel.y * dt; if (P.vel.y > 0) { const c = W.ceil(P.pos.x, P.pos.z); if (P.pos.y < c && P.pos.y + 1.78 > c) { P.pos.y = c - 1.78; P.vel.y = 0; } } const g = footH(P.pos.x, P.pos.z); P.coy = Math.max(0, (P.coy || 0) - dt);
  if (P.pos.y <= g || (P.ground && P.vel.y <= 0 && P.pos.y - g < .45)) { if (!P.ground && P.vel.y < -7) { A.burst(300, 1, .14, .3); P.dip = Math.min(.3, -P.vel.y * .018); } if (!P.ground && lv('anchor') && P.vel.y < -11.5) quake(-P.vel.y); P.slam = 0; P.smooth = (P.smooth || 0) + (P.pos.y - g); P.pos.y = g; P.vel.y = 0; P.ground = true; P.wj = 0; P.jumps = 1 + lv('jet'); if (P.slBuf > 0) slide(); } else { if (P.ground) P.coy = .1; P.ground = false; }
  P.smooth = clamp((P.smooth || 0) * Math.exp(-dt * 14), -1, 1); P.dip = (P.dip || 0) * Math.exp(-dt * 9); P.h = P.slide > 0 ? .95 : 1.65; P.eye += ((P.down ? .5 : P.slide > 0 ? .85 : 1.7) - P.eye) * Math.min(1, dt * 12);
  const sp = Math.hypot(P.vel.x, P.vel.z); if (P.ground && P.slide <= 0) { const b = bobT; bobT += sp * dt * .78; if (Math.floor(b / Math.PI) !== Math.floor(bobT / Math.PI) && sp > 2) A.burst(P.deep ? 1800 : 420, .8, P.deep ? .16 : .06, P.deep ? .12 : .1, P.deep ? 'bandpass' : 'lowpass'); }
  if (wet && !P.down && G.state === 'play') { const h0 = P.hp; P.hp -= 4 * dt * DIFF[cfg.diff].d * G.ease() * (RD.on ? clamp((G.water - P.pos.y) / 1.5, .35, 1) : 1); P.hurtT = Math.min(P.hurtT, 2); if (R() < dt * 6) G.fx.arc(tmp.set(P.pos.x + R() * 2 - 1, G.water, P.pos.z + R() * 2 - 1), P.pos.clone().setY(G.water + .1), .1); G.soak(h0 - P.hp); if (P.hp <= 0) { P.hp = .1; G.hurt(1, null, '帶電的海水', 1); } }
  P.hurtT += dt; if (P.hurtT > 5 && !P.down && P.hp < P.max * .5 && !lv('brink')) P.hp = Math.min(P.max * .5, P.hp + 9 * dt);
}
function view(dt) {
  const g = GUNS[gun], o = g.obj, a = ads * ads * (3 - 2 * ads), low = SK.view(dt, g); recoil *= Math.exp(-dt * 9); kick *= Math.exp(-dt * 13); shakeA *= Math.exp(-dt * 4); const sh = cfg.shk ? shakeA * .035 : 0;
  cam.position.set(P.pos.x, P.pos.y + P.eye + (P.smooth || 0) - (P.dip || 0) + Math.sin(bobT * 2) * .022 * (1 - a) * cfg.shk, P.pos.z); cam.rotation.set(P.pitch + recoil + (R() - .5) * sh, P.yaw + (R() - .5) * sh, (P.slide > 0 ? .05 : 0) + (P.lean || 0) + (R() - .5) * sh * .6 + (G.state === 'dying' ? (1.8 - dieT) * .5 : 0));
  const f = cfg.fov * (1 - a * (g.zoom || .3)) + (P.run ? 4 : 0) + (P.slide > 0 ? 6 : 0); cam.fov += (f - cam.fov) * Math.min(1, dt * 12); cam.updateProjectionMatrix();
  const swp = swapT > 0 ? Math.min(1, swapT / P.swM) : 0, rt = rel ? 1 - rel / G.relT : 0, rr = rel ? Math.sin(Math.min(1, rt * 1.08) * Math.PI) : 0, run = P.run && P.ground && !inp.fire ? 1 : 0; G.runA = (G.runA || 0) + (run - (G.runA || 0)) * Math.min(1, dt * 9); const q = G.runA * (1 - a), nar = innerWidth < innerHeight ? .55 : 1;
  const L = (i) => g.pos[i] * (i === 0 ? nar : 1) * (1 - a) + g.aim[i] * a; o.position.set(L(0) + .035 * (1 - a) + Math.cos(bobT) * .011 * (1 - a) + (G.swx || 0), L(1) - .035 * (1 - a) - low * .30 - swp * .28 - rr * .07 - q * .04 + Math.abs(Math.sin(bobT)) * -.011 * (1 - a) + (G.swy || 0), L(2) + kick * (g.auto ? .028 : .075)); o.rotation.set(kick * (g.auto ? .02 : .13) * (1 - a * .7) - swp * .7 - low * .55 + rr * .42 - q * .25, q * .55 + rr * .3, rr * -.4 + (P.slide > 0 ? .25 : 0));
  g.magO.position.y = g.magY - (rel ? g.shell ? Math.sin(rel / P.shl % 1 * Math.PI) * .06 : Math.sin(clamp(rt * 1.5, 0, 1) * Math.PI) * .22 : 0); G.swx = (G.swx || 0) * Math.exp(-dt * 10); G.swy = (G.swy || 0) * Math.exp(-dt * 10);
  if (g.spinO) g.spinO.rotation.z += dt * (P.spin || 0) * 26; if (g.boltO) g.boltO.visible = rel ? rt > .6 : ammo[gun] > 0 && cd < g.rate * .45; if (g.saw) g.boltO.rotation.y += dt * (inp.fire || G.autoF ? 42 : 7); if (g.lob || g.tag) g.magO.rotation.z += ((stat.shots % 6) * 1.0472 - g.magO.rotation.z) * Math.min(1, dt * 14);
  if (kick < .55) G.muzzle.visible = false; vfl.intensity *= Math.exp(-dt * 30); if (P.over > 0 || P.hot > 0) { vfl.color.set('#ff4a14'); vfl.intensity = Math.max(vfl.intensity, P.hot > 0 ? 3 * P.hot : 2.4 + Math.sin(G.time * 22) * .8); } G.muzzle.position.copy(o.position).add(tmp.set(0, .012, -.52)); G.muzzle.scale.setScalar(.6 + R() * .9); G.muzzle.rotation.z = R() * 6; G.muzzle.material.color.copy(g.arc ? MINT : CB);
}

// ── 主迴圈 ──
function sim(dt) {
  G.time += dt; G.dt = dt; for (let i = timers.length - 1; i >= 0; i--) { const t = timers[i]; if (!t) continue; if ((t.t -= dt) <= 0) { timers.splice(i, 1); t.f(); } }
  if (SY.prep > 0 && G.state === 'play') { waveT = 0; if (CO.on && !CO.host && SY.prep < .2 && CO.g()?.pr > .3) SY.prep = CO.g().pr; if ((SY.prep -= dt) <= 0) { SY.prep = 0; if (NT.on) NT.go(); else if (HD.on) HD.go(); else if (TL.on) TL.go(); else big(`第 ${G.wave} 波`, tideHi ? '這一波會漲潮' : `退潮，${G.mp.low}可以通行`); A.play('ok', .6); } }
  waveT += dt; if (RD.on) G.water += clamp(RD.level() - G.water, -dt, dt); else { const T = G.mp.tide, low = G.mp.low0 ?? -3, t = waveT - 11, on = tideHi && G.state === 'play', surgeOn = NT.on ? NT.tide && G.state === 'play' : on && t > 0 && (!T.on || t % (T.on + T.off) < T.on), tgt = TL.on ? TL.level(low) : HD.on && G.mp.flood ? G.mp.flood(G.wave, G.state === 'play' && !SY.prep) : surgeOn ? T.hi : on && t > 0 ? T.lo ?? low : low; if (on && T.on && surgeOn && !G.srg && t > 2) { A.play('tide', .7); big('潮水又來了', T.tip); } G.srg = surgeOn; if (tideHi && waveT > 7 && !G.sirened) { G.sirened = true; A.play('tide', .8); big('漲潮', T.tip || '往高處移動'); } G.water += clamp(G.ev.level(tgt) - G.water, -dt * .9, dt * (HD.on ? .2 : .62)); const mk = HD.on && G.mp.marks?.[G.mk]; if (mk && G.water > mk[0]) { G.mk++; A.play('tide', .8); big(mk[1], mk[2]); } }
  if (G.place && !RD.on) G.board.update(dt);
  if (G.state === 'play') {
    if (!P.dead) SK.move(dt) || movePlayer(dt); SK.update(dt); if (G.state !== 'play') return; cd -= dt; swapT -= dt; bloomS = Math.max(0, bloomS - dt * 2.4); ads += ((inp.aim && !rel && !P.run && !(SK.kn > .1) ? 1 : 0) - ads) * Math.min(1, dt * 13); if (rel && GUNS[gun].shell && magOf(gun) - ammo[gun] > 1 && rel - dt <= (magOf(gun) - ammo[gun] - 1) * P.shl) { ammo[gun]++; A.play('mag', .35, 1.5); } if (rel && ((rel -= dt) <= 0 || (GUNS[gun].shell && ammo[gun] >= magOf(gun)))) { rel = 0; ammo[gun] = magOf(gun); A.play('mag', .5, 1.2); }
    SY.update(dt); if (G.state !== 'play') return; if (NT.on) { NT.update(dt); if (G.state === 'end' || G.state === 'note') return; } if (RD.on) { RD.update(dt); if (G.state !== 'play') return; } if (HD.on) { HD.update(dt); if (G.state !== 'play') return; } if (TL.on) { TL.update(dt); if (G.state !== 'play') return; }
    if (cfg.auto && !inp.fire && !rel) { cam.getWorldDirection(dirv); const h = G.en.ray(cam.position, dirv, GUNS[gun].af, .12); G.autoF = !!h && h.h[4] > .2 && h.t < W.rayWorld(cam.position, dirv, h.t + .3, .3) + .2 && !(GUNS[gun].lob && !GUNS[gun].net && h.t < 5); } else G.autoF = false;
    if (P.ground) P.rj = 0; P.still = P.ground && Math.hypot(P.vel.x, P.vel.z) < .6 ? Math.min(1, (P.still || 0) + dt / 1.2) : Math.max(0, (P.still || 0) - dt * 4);
    { const g = GUNS[gun], on = g.spin && !rel && swapT <= 0 && ammo[gun] > 0 && (inp.fire || inp.aim || G.autoF), was = P.spin || 0; P.spin = clamp(was + (on ? dt / g.spin : -dt * 1.6), 0, 1); if (on && was < 1 && (P.whir = (P.whir || 0) - dt) <= 0) { P.whir = .07; A.tone(70 + was * 190, 90 + was * 210, .09, .07, 'sawtooth'); } }
    inp.tap -= dt; if (((inp.fire || inp.tap > 0) && (GUNS[gun].auto || !inp.held)) || G.autoF || P.bn > 0) { if (fire()) { inp.tap = 0; if (inp.fire) inp.held = !GUNS[gun].auto && !TOUCH; } }
    if (P.jb > 0) { P.jb -= dt; if (P.ground) { P.jb = 0; jump(); } } if (want) { if ((want.t -= dt) <= 0 || want.f()) want = null; }
    if (mines < 2 + lv('buoy') && (mineT += dt) > 13 * .7 ** lv('buoy')) { mines++; mineT = 0; A.play('pick', .2, 1.4); }
    if ((flowT -= dt) <= 0) { flowT = .22; G.fl = !G.fl; (G.fl ? G.flowC : G.flowG).update(P.pos.x, P.pos.z); }
    if (!SY.prep && (!CO.on || CO.host) && (spawnT -= dt) <= 0 && queue.length) { const nx = CO.on ? CO.count() - 1 : 0, cap0 = (TOUCH ? 8 : 9) + Math.min(5, G.wave >> 1), cap = nx ? CO.cap(cap0) : cap0 - (!CO.on && G.wave < 4 ? 2 : 0); if (G.en.list.length < cap) { const t = queue.shift(); if (LIM[t] && G.en.list.filter(e => e.type === t).length >= LIM[t] + (nx + 1 >> 1)) queue.push(t); else { spawnOne(t); if (CO.on) CO.assign(G.en.list.at(-1)); } spawnT = Math.max(.45, 1.5 - G.wave * .09) / (1 + nx * .6); } }
    if (!NT.on && !RD.on && !HD.on && !TL.on && (!CO.on || CO.host) && !queue.length && !G.en.list.length && waveT > 4 && !SY.evac) waveDone();
    comboT -= dt; if (comboT <= 0) combo = 0;
    G.pumps.forEach(p => { if (!p.used && !P.down && P.hp < P.max - 5 && p.position.distanceTo(P.pos) < 2.4) { p.used = true; P.hp = Math.min(P.max, P.hp + 45); A.play('pick', .5, 1.2); big('補給完成', '生命 +45'); G.fx.spray(P.pos.clone().setY(P.pos.y + 1), 14, 4, MINT, .06); } });
  } else if (G.state === 'clear') { SK.move(dt) || movePlayer(dt); SK.update(dt); SY.update(dt); ads *= .9; } else if (G.state === 'dying') { P.eye = Math.max(.3, P.eye - dt * .9); if ((dieT -= dt) <= 0) end(false); }
  if (G.state !== 'end') G.en.update(dt); if (P.down) P.hp = 0;
  AR.update(dt); GE.update(dt); G.ev.update(dt);
  if (P.fl > 0) { P.fl -= dt; if (GUNS[gun].cone) { aimAt(); const q = GUNS[gun].cone + lv('coil'); P.fq = (P.fq || 0) + dt * 90; for (; P.fq > 1; P.fq--) { const u = R() * dt; G.fx.flame(tmp.copy(mz).addScaledVector(dirv, .1 + u * 20), dirv, q * (2.5 + R() * .5), .36 + R() * .1); } } }
  for (let i = minesOut.length - 1; i >= 0; i--) { const m = minesOut[i]; m.t += dt; const g = Math.max(W.ground(m.p.x, m.p.z, -9), G.water > 0 ? G.water : -9);
    if (!m.arm) { m.v.y -= 20 * dt; const o = m.p.clone(); m.p.addScaledVector(m.v, dt); const h = G.en.ray(o, tmp.copy(m.v).normalize(), m.v.length() * dt + .15); if (m.p.y < g + .13 || h || m.t > 3) { if (W.ground(m.p.x, m.p.z, -9) > o.y + .3) m.p.copy(o); else m.p.y = Math.max(m.p.y, g + .13); m.arm = .95; A.play('zap', .6, .8); G.fx.ring(m.p.x, m.p.z, 6, .95); } }
    else if (m.tw !== undefined) { m.tw -= dt; m.zap = (m.zap || 0) - dt; if (R() < dt * 8) G.fx.spray(m.p, 2, 2, MINT, .05, null, 0, .3); if (m.zap <= 0) { m.zap = .5; const L = G.en.list.filter(e => !e.T.boss && G.en.center(e, tmp).distanceTo(m.p) < 8.5).sort((a, b) => a.pos.distanceTo(m.p) - b.pos.distanceTo(m.p)).slice(0, 4); for (const e of L) { G.fx.arc(m.p, G.en.center(e, tmp), .16); G.en.damage(e, 24 * (1 + (G.wave - 1) * .14), m.p); } if (L.length) A.play('zap', .3 * G.vol(m.p), 1.6, G.pan(m.p)); } if (m.tw <= 0) { G.fx.spray(m.p, 14, 4, MINT, .06); scene.remove(m.o); minesOut.splice(i, 1); continue; } }
    else if (lv('tesla')) { m.tw = 10; m.p.y += .7; A.play('zap', .7, .7); }
    else { m.arm -= dt; m.p.y += dt * .9; for (const e of G.en.list) { if (e.T.boss) continue; const dx = m.p.x - e.pos.x, dz = m.p.z - e.pos.z, d = Math.hypot(dx, dz); if (d < 7.5 && d > .7) G.en.nudge(e, dx / d * dt * (e.type === 'sluice' ? 1.6 : 6), dz / d * dt * (e.type === 'sluice' ? 1.6 : 6)); if (d < 7.5 && R() < dt * 9) G.fx.arc(m.p, G.en.center(e, tmp), .1); }
      if (m.arm <= 0) { CO.ev('f', m.p.x | 0, m.p.y | 0, m.p.z | 0, 6); G.fx.boom(m.p, 6, MINT); A.play('boom', .9); G.shake(.45 * G.vol(m.p)); for (const e of [...G.en.list]) { const d = G.en.center(e, tmp).distanceTo(m.p) - (e.T.boss ? e.T.R : 0); if (d < 6.5) G.en.damage(e, 175 * (1 - Math.max(0, d) / 6.5 * .55), m.p); } scene.remove(m.o); minesOut.splice(i, 1); continue; } }
    m.o.position.copy(m.p); if (m.tw !== undefined) { m.o.rotation.set(0, m.t * 3, 0); m.o.scale.setScalar(1.7); } else m.o.rotation.x += dt * 6; }
  for (let i = surges.length - 1; i >= 0; i--) { const s = surges[i]; s.u -= s.s * dt * 15; s.m.position.set(s.ax === 'x' ? s.u : 0, s.y - .15, s.ax === 'z' ? s.u : 0); for (let k = 0; k < 2; k++) { const r = (R() - .5) * (W.HALF * 2 - 2); G.fx.part(tmp.set(s.ax === 'x' ? s.u : r, s.y + 1.2, s.ax === 'z' ? s.u : r), new V((R() - .5) * 2, 2 + R() * 2, (R() - .5) * 2), .5, .12, '#ffe6d0'); } if (s.ally && !s.far) for (const e of [...G.en.list]) { if (e.T.boss || e.pos.y > s.y + 1.3 || Math.abs(e.pos[s.ax] - s.u) > 1.6) continue; G.en.nudge(e, s.ax === 'x' ? -s.s * dt * 13 : 0, s.ax === 'z' ? -s.s * dt * 13 : 0); if (!s.set.has(e)) { s.set.add(e); G.fx.spray(G.en.center(e, tmp), 8, 5, '#d9fff0', .08); G.en.damage(e, (e.type === 'sluice' ? 220 : 130) * (1 + (G.wave - 1) * .10), e.pos); } }
    if (!s.hit && Math.abs(P.pos[s.ax] - s.u) < .9 && P.pos.y < s.y + 1.15 && (G.mp.id === 'deck' || W.ceil(P.pos.x, P.pos.z) > 90)) { s.hit = true; G.hurt(s.ally ? 10 : 24, null, '帶電大浪'); P.vel[s.ax] = -s.s * 12; P.vel.y = 5; } if (Math.abs(s.u) > W.HALF + 6) { scene.remove(s.m); surges.splice(i, 1); } }
}
let last = 0, slow = 0, hudT = 0, fN = 0, fT = 0, cut0 = null, noCut = false; const pf = G.pf = { n: 0, t: 0, max: 0, hit: 0, cut: 0 };
function frame(now) {
  requestAnimationFrame(frame); if (cfg.cap && now - last < 9.5) return; /* 高更新率螢幕隔一格才畫（每秒約 60～80 張），顯示卡才不會一直滿載、過熱降速 */ const raw = now - last, dt = Math.min(.05, raw / 1000 || .016); last = now; step(dt); if (G.state !== 'play' || document.visibilityState !== 'visible') { fN = fT = 0; return; }
  if (++fN < 2) return; pf.n++; pf.t += raw; pf.max = Math.max(pf.max, raw); if (raw > 100) pf.hit++;
  // 連續兩段（各約 2 秒）平均都慢才降解析度，而且一次降到位：每次調整都要重建緩衝區，本身就會頓一下
  if (raw < 120) fT += raw; if (fN >= 100 && fT > 2000) { const a = fT / fN; fN = 2; fT = 0; slow = a > 24 ? slow + 1 : 0;
    if (cut0) { if (a > cut0.a * .88) { G.pr = cut0.pr; size(); noCut = true; } cut0 = null; slow = 0; } // 降了也沒變快，代表慢的不是解析度，調回原本的清晰度
    else if (slow > 1 && !noCut && G.pr > .7) { slow = 0; pf.cut++; cut0 = { a, pr: G.pr }; G.pr = Math.max(.7, G.pr * clamp(Math.sqrt(15 / a), .55, .85)); size(); } }
}
const perf = () => pf.n < 30 ? '' : `畫面平均每秒 ${Math.round(1000 * pf.n / pf.t)} 張，最長停頓 ${Math.round(pf.max)} 毫秒，明顯停頓 ${pf.hit} 次${CO.on ? CO.lagText() : ''}`;
// 室內的燈隨天黑變亮、輕輕閃；十次浪潮在暗的地圖也會自動開手電筒，貼近東西時調暗
let nearT = 1; const dirT = new V();
function glow(dt) {
  const n = NT.env.n, b = G.mp.bake, f = 1 + Math.sin(G.time * 7.3) * .03 + Math.sin(G.time * 17.9) * .02; W.BAKE.value.set((b[0] + n * b[1]) * f, (b[2] + n * b[3]) * f); if (G.mode !== 'wave') { G.torch = 0; return; }
  cam.getWorldDirection(dirT); let q = Math.min(9, W.rayWorld(cam.position, dirT, 9)); for (const e of G.en.list) { G.en.center(e, tmp).sub(cam.position); const l = tmp.length(); if (l < q && tmp.dot(dirT) > l * .75) q = l; } if (TL.on) for (const o of TL.folk()) { tmp.copy(o.position).sub(cam.position); tmp.y += 1; const l = tmp.length() * .8; if (l < q && tmp.dot(dirT) > l * .9) q = l; } nearT += (clamp((q / 4.6) ** 1.7, .1, 1) - nearT) * Math.min(1, dt * 9); G.torch = .27 * nearT * clamp((n - .3) * 1.6, 0, 1);
}
let skip = 0;
// 還在載第二段時的選單：只有燈塔、船和海
function lite(dt) {
  G.time += dt; const q = 2.45 + Math.sin(G.time * .05) * .16; cam.position.set(Math.cos(q) * 56, 12 + Math.sin(G.time * .11) * 2, Math.sin(q) * 56); cam.lookAt(6, 10, 2); if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); } G.water += (-1.2 - G.water) * dt;
  const u = water.userData.u; u.t.value = G.time; u.lvl.value = G.water; u.live.value = 0; water.position.y = G.water; G.far.forEach(f => { f.r.rotation.z += dt * f.k; }); if (G.grade) { G.grade.uniforms.t.value = G.time % 7; G.grade.uniforms.hurt.value = 0; } G.fx.sm.uniforms.px.value = innerHeight * G.pr * .5 / Math.tan(cam.fov * .00873); NT.fx(dt); G.rotor.rotation.y -= dt * 1.1; G.fx.update(dt); sky.position.copy(cam.position); if (!document.hidden && !G.warming) draw();
}
function step(dt) {
  if (!booted) return lite(dt);
  edge(dt); G.goal.update(dt); CO.tick(dt); const live = ['play', 'clear', 'dying'].includes(G.state); if (live) { sim(dt); view(dt); CO.view(dt); } if (HD.ready && !G.warming) HD.fx(live ? dt : 0); if (!RD.on && G.mode !== 'raid' && G.mp.bake) glow(live ? dt : 0);
  if (G.state === 'menu' || G.state === 'end') { G.time += dt; const a = G.time * .045 + .55; if ((G.mode === 'wave' || G.mode === 'horde') && G.state === 'end') { const [r, h] = G.mp.cam; cam.position.set(Math.sin(a) * r, h + Math.sin(G.time * .11) * 3, Math.cos(a) * r); cam.rotation.set(0, 0, 0); cam.lookAt(0, 6.5, 0); } else if (G.mode === 'raid') { const q = -2.2 + Math.sin(G.time * .04) * .5; cam.position.set(Math.cos(q) * 60, 21 + Math.sin(G.time * .11) * 2, Math.sin(q) * 60); cam.rotation.set(0, 0, 0); cam.lookAt(-4, 2, -4); } else { const q = 2.45 + Math.sin(G.time * .05) * .16; cam.position.set(Math.cos(q) * 56, 12 + Math.sin(G.time * .11) * 2, Math.sin(q) * 56); cam.rotation.set(0, 0, 0); cam.lookAt(6, 10, 2); } if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); } G.water += (-1.2 - G.water) * dt; G.guns.forEach(g => { g.visible = false; }); G.muzzle.visible = false; if (SK.kn > 0 || SK.fly) SK.off(); } else if (live) G.guns[gun].visible = !P.down;
  if (G.state !== 'pause') { const u = water.userData.u; u.t.value = G.time; u.lvl.value = G.water; u.live.value = clamp(G.water, 0, 1); water.position.y = G.water; G.far.forEach(f => { f.r.rotation.z += dt * f.k * (G.ev.gust > 0 ? 9 : 1); }); if (G.grade) { G.grade.uniforms.t.value = G.time % 7; G.grade.uniforms.hurt.value = P.hp < P.max * .35 && live ? 1 - P.hp / (P.max * .35) : 0; } G.fx.sm.uniforms.px.value = innerHeight * G.pr * .5 / Math.tan(cam.fov * .00873); NT.fx(dt); SK.fx(dt); G.rotor.rotation.y += dt * (G.state === 'end' && G.endless ? 1.1 : -1.1 - (tideHi ? 1.4 : 0)); G.fx.update(dt); }
  sky.position.copy(cam.position); A.music.level = G.state === 'menu' || G.state === 'end' ? 0 : G.state === 'play' ? HD.on ? (SY.prep > 0 ? 1 : G.en.list.length > 20 || G.en.list.some(e => e.type === 'giant') ? 3 : G.en.list.length > 6 ? 2 : 1) : (G.en.list.some(e => e.T.boss) || G.en.list.length > 8 ? 3 : G.en.list.length > 2 ? 2 : 1) : 1;
  G.guide.update(live ? dt : 0); G.nums?.update(dt); if (live && (hudT -= dt) <= 0) { hudT = .05; hud(); } if ((sayT -= dt) <= 0) $('radio').classList.remove('on'); if ((!document.hidden || G.test) && !G.warming && !(['pick', 'pause', 'note'].includes(G.state) && (skip ^= 1))) draw();
}
const rc = $('radar').getContext('2d');
function hud() {
  const g = GUNS[gun], set = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
  set('hpn', '' + Math.ceil(P.hp)); $('hpb').style.width = P.hp / P.max * 100 + '%'; $('hp').classList.toggle('low', P.hp < P.max * .35); $('hud').classList.toggle('close', G.en.list.some(e => !e.calm && !e.asleep && e.pos.distanceTo(P.pos) < 5)); set('am', P.hot > 0 ? '過熱' : rel ? '換彈' : '' + ammo[gun]); const ar = Math.ceil(P.ar || 0); $('hpa').hidden = !ar; if (ar) { $('hpab').style.width = ar * 2 + '%'; set('hpan', '' + ar); } const mg = magOf(gun); set('mx', '／' + mg); set('gn', g.name + (SY.gl[gun] ? ` ${SY.gl[gun]} 級` : '')); $('ab').style.setProperty('--n', mg); SY.hud(TOUCH); SK.hud(); AR.hud(); $('ab').classList.toggle('rl', !!rel); $('abb').style.width = (rel && !GUNS[gun].shell ? 1 - rel / G.relT : ammo[gun] / mg) * 100 + '%'; $('hpt').style.setProperty('--n', P.max / 25); set('hpm', '／' + P.max); const left = CO.on ? CO.left() : queue.length + G.en.list.length; if (CO.on) CO.hud(set); if (!NT.on && !RD.on && !HD.on && !TL.on) $('prb').style.width = left / Math.max(1, G.total) * 100 + '%'; $('ctb').style.width = combo > 1 ? Math.max(0, comboT / 4.5) * 100 + '%' : 0; set('sc', G.score.toLocaleString()); if (NT.on) NT.hud(set); else if (RD.on) RD.hud(set); else if (HD.on) HD.hud(set); else if (TL.on) TL.hud(set); else set('wv', `第 ${G.wave} 波`), CO.on || set('ob', ''), set('lf', SY.prep > 0 ? `整備 ${Math.ceil(SY.prep)} 秒${TOUCH ? '' : `，按 ${G.kt("KeyB")} 提早開始`}` : G.state === 'clear' ? '' : `剩 ${left} 台`); set('cb', combo > 1 ? `連擊 ×${(1 + (combo - 1) * .1).toFixed(1)}` : ''); const th = THROW[GE.kind()], mk = mines + '/' + (2 + lv('buoy')) + th.im; if (G.mk !== mk) { G.mk = mk; $('mn').replaceChildren(...Array.from({ length: 2 + lv('buoy') }, (_, i) => { const m = new Image(); m.src = `ui/${th.im}.webp`; m.alt = ''; m.className = i < mines ? '' : 'off'; return m; })); }
  $('dmg').style.opacity = Math.max(0, .9 - P.hurtT * 1.6, P.hp < P.max * .35 ? .45 : 0); $('dir').style.opacity = Math.max(0, 1 - P.hurtT); const sp = 7 + (1 - ads) * (g.spread * 260 * (g.still ? 1 - .65 * (P.still || 0) : 1) + bloomS * 12 + (P.ground ? 0 : 6)); $('xh').style.setProperty('--g', sp + 'px'); $('xh').style.opacity = ads > .6 && !g.xh ? 0 : 1; $('hud').classList.toggle('wet', !!P.deep && !lv('boots'));
  const lo0 = G.mp?.low0 ?? -3, f = RD.on ? clamp((G.water + .8) / 5.6, 0, 1) : clamp((G.water - lo0) / (G.mp.tide.hi - lo0), 0, 1); if (RD.on) set('tt', G.water < -.35 ? '低潮' : '漲潮中'); else if (!HD.on) set('tt', (NT.on ? NT.tide : tideHi && G.sirened) ? (G.water > G.mp.tide.hi - .25 ? '滿潮' : '漲潮中') : f > .3 ? '退潮中' : '低潮');
  const b = G.en.list.find(e => e.T.boss || e.type === 'giant'); $('boss').hidden = !b; if (b) set('bn', b.T.name); if (b) $('bb').style.width = b.hp / b.max * 100 + '%';
  const S = 344, o = S / 2, h = 142, k = h / 30, A0 = Math.PI * .75, A1 = Math.PI * 1.5; rc.clearRect(0, 0, S, S); rc.lineWidth = 11; rc.lineCap = 'butt';
  rc.strokeStyle = 'rgba(5,30,33,.7)'; rc.beginPath(); rc.arc(o, o, 158, A0, A0 + A1); rc.stroke(); rc.strokeStyle = f > .74 ? '#ff6a3d' : '#7dffd6'; rc.beginPath(); rc.arc(o, o, 158, A0, A0 + A1 * Math.max(.004, f)); rc.stroke(); rc.strokeStyle = '#f4efe3'; rc.lineWidth = 21; rc.beginPath(); rc.arc(o, o, 158, A0 + A1 * .725, A0 + A1 * .735); rc.stroke();
  rc.fillStyle = 'rgba(5,30,33,.66)'; rc.beginPath(); rc.arc(o, o, h, 0, 7); rc.fill(); rc.save(); rc.translate(o, o); rc.rotate(P.yaw); rc.beginPath(); rc.arc(0, 0, h, 0, 7); rc.clip(); rc.drawImage(G.map, (-W.HALF - P.pos.x) * k, (-W.HALF - P.pos.z) * k, W.HALF * 2 * k, W.HALF * 2 * k); if (RD.on) RD.radar(rc, k);
  SY.radar(rc, k); CO.radar(rc, k); if (NT.on) NT.radar(rc, k); if (TL.on) TL.radar(rc, k); rc.fillStyle = '#7dffd6'; for (const p of G.pumps) if (!p.used) rc.fillRect((p.position.x - P.pos.x) * k - 6, (p.position.z - P.pos.z) * k - 6, 12, 12); rc.fillStyle = '#ff6a3d'; for (const e of G.en.list) { if (e.calm && !(e.al > 0) && e.pos.distanceTo(P.pos) > 15) continue; let x = (e.pos.x - P.pos.x) * k, z = (e.pos.z - P.pos.z) * k; const d = Math.hypot(x, z); if (d > h - 10) { x *= (h - 10) / d; z *= (h - 10) / d; } rc.beginPath(); rc.arc(x, z, e.T.boss ? 17 : e.type === 'sluice' || e.type === 'brute' || e.type === 'giant' ? 11 : e.T.inst ? 6 : 7.5, 0, 7); rc.fillStyle = e.type === 'tender' ? '#8cc4ff' : e.asleep || e.calm ? 'rgba(255,106,61,.45)' : '#ff6a3d'; rc.fill(); } rc.restore(); rc.fillStyle = '#f4efe3'; rc.beginPath(); rc.moveTo(o, o - 15); rc.lineTo(o + 11, o + 12); rc.lineTo(o, o + 6); rc.lineTo(o - 11, o + 12); rc.fill();
}

// ── 輸入 ──
const noteClose = () => RD.on ? RD.close() : TL.on ? TL.close() : NT.close(), useKey = () => RD.on ? RD.use() : CO.on && (CO.near || P.down) ? 0 : SY.use(), cv = $('c'), skipPrep = () => { if (SY.prep > .1) { if (CO.on && !CO.host) CO.ev('p'); else SY.prep = .05; } };
function lock() { if (TOUCH) return; try { const p = cv.requestPointerLock(); p?.catch?.(() => { noLock = true; }); } catch { noLock = true; } }
function unlock() { inp.fire = inp.aim = false; if (document.pointerLockElement) document.exitPointerLock(); }
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === cv; if (locked) noLock = false; else if (was && G.state === 'play') pause(); });
document.addEventListener('pointerlockerror', () => { noLock = true; });
// 滑鼠鎖不住時：游標碰到左右邊緣就繼續轉，按任何鍵或點畫面會再試著鎖一次
let edgeX = null, edgeT = 0, relockT = 0, told = false;
document.addEventListener('mouseleave', e => { edgeX = e.clientX; });
function edge(dt) { if (locked) { told = false; return; } if (TOUCH || !noLock || G.ovl || !['play', 'clear'].includes(G.state) || !document.hasFocus()) return; if (!told) { told = true; big('滑鼠沒有鎖住', '點一下畫面重新鎖定，或把滑鼠移到左右邊緣繼續轉'); } const m = innerWidth * .05, d = edgeX === null ? 0 : edgeX <= m ? -1 : edgeX >= innerWidth - m ? 1 : 0; if (!d || (edgeT += dt) > 3.2) return; look(d * 1150 * dt / cfg.sens, 0, .0021); }
const relock = c => { if (locked || !noLock || TOUCH || c === 'Escape' || G.ovl || !['play', 'clear'].includes(G.state) || performance.now() - relockT < 1500) return; relockT = performance.now(); lock(); };
function pause() { $('pst').textContent = perf(); G.goal.pause(); if (CO.on) { if (!['play', 'clear'].includes(G.state) || G.ovl) return; G.ovl = true; unlock(); for (const k in K) K[k] = false; show('pause'); $('ptt').textContent = '選單'; $('pq').hidden = false; $('pq').textContent = HD.on ? '連線中不會暫停，隊友和殭屍還在動。' : '連線中不會暫停，隊友和機械還在動。'; return; } if (G.state !== 'play') return; $('sGd').checked = G.guide.on(); $('ptt').textContent = '暫停'; $('pq').textContent = '現在離開的話，背包會留在原地，下一趟可以撿回來。'; G.state = 'pause'; unlock(); for (const k in K) K[k] = false; show('pause'); $('pq').hidden = !RD.on || !RD.bag.length; A.suspend(true); }
function resume() { if (CO.on) { if (!G.ovl) return; G.ovl = false; lock(); show(null); $('hud').hidden = false; return; } if (G.state !== 'pause') return; G.state = 'play'; A.suspend(false); lock(); show(null); }
const look = (dx, dy, k) => { const s = k * cfg.sens * (1 - ads * .45); P.yaw -= dx * s; P.pitch = clamp(P.pitch - dy * s, -1.5, 1.5); G.swx = clamp((G.swx || 0) - dx * .00012, -.025, .025); G.swy = clamp((G.swy || 0) + dy * .00012, -.025, .025); };
addEventListener('mousemove', e => { edgeX = e.clientX; edgeT = 0; if ((locked || noLock) && !G.ovl && (G.state === 'play' || G.state === 'clear')) look(clamp(e.movementX, -250, 250), clamp(e.movementY, -250, 250), .0021); });
cv.addEventListener('mousedown', e => { if (!TOUCH && G.state === 'clear' && !locked) lock(); if (TOUCH || G.state !== 'play') return; if (!locked) { lock(); if (!noLock) return; } if (e.button === 0) trigger(); if (e.button === 2) inp.aim = true; });
addEventListener('mousedown', e => { if (![1, 3, 4].includes(e.button)) return; e.preventDefault(); if (bindKey('Mouse' + e.button) || AR?.open) return; if (G.state === 'play') down('Mouse' + e.button, e); }); addEventListener('mouseup', e => { if ([1, 3, 4].includes(e.button)) { e.preventDefault(); K[KY.act('Mouse' + e.button)] = false; } });
const bindKey = code => { if (!KY.wait || $('set').hidden) return false; if (code === 'Escape' || KY.set(KY.wait, code)) KY.wait = null; else A.play('err', .4); KY.list($('kbs')); return true; };
addEventListener('mouseup', e => { if (e.button === 0) { inp.fire = false; inp.held = false; } if (e.button === 2) inp.aim = false; }); addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { const n = performance.now(); if (G.state === 'play' && !G.ovl && Math.abs(e.deltaY) > 3 && n - wheelT > 130) { wheelT = n; equip((gun + (e.deltaY > 0 ? 1 : 2)) % 3); } }, { passive: true });
addEventListener('keydown', e => { if (KY.wait && !$('set').hidden) { e.preventDefault(); bindKey(e.code); return; } if (e.target.tagName === 'INPUT') return; if (AR?.open) { if (/^F\d/.test(e.code) || (e.code === 'Enter' && e.target.closest?.('#shop button'))) return; e.preventDefault(); if (!e.repeat) AR.key(e.code); return; } relock(e.code); if (G.state === 'pick' && /^Digit[1-3]$/.test(e.code)) { $('cards').children[+e.code[5] - 1]?.click(); return; } if (G.state === 'note' && /Escape|KeyE|Space|Enter/.test(e.code)) { e.preventDefault(); noteClose(); return; } if (e.code === 'Escape' || e.code === 'KeyP') { if (G.ovl) resume(); else if (G.state === 'play' || CO.on) pause(); return; } if (G.ovl) return; if (G.state !== 'play' && G.state !== 'clear') return; if (!/^F\d/.test(e.code)) e.preventDefault(); if (e.repeat) return; down(e.code, e); });
function down(raw) { const c = KY.act(raw); if (!c || (NT.on && NT.key(c)) || (RD.on && RD.key_(c))) return; K[c] = true;
  if (c === 'Space') jump(); if (c === 'KeyC') slide(); if (c === 'KeyE') useKey(); if (c === 'KeyB') skipPrep(); if (c === 'KeyR') reload(); if (c === 'KeyV') press(KNIFE); if (c === 'KeyZ') press(SKILL); if (c === 'KeyG') throwMine(); if (c === 'KeyX') AR.heal(); if (c === 'KeyF') CO.ping(); if (c === 'KeyQ') AR.place(); if (/^Digit[1-3]$/.test(c)) equip(+c[5] - 1); }
addEventListener('keyup', e => { K[KY.act(e.code)] = false; }); addEventListener('blur', () => { for (const k in K) K[k] = false; if (G.state === 'play' && !TOUCH && !G.test && !CO.on) pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && !G.test && !CO.on) pause(); });
// 觸控：左半搖桿、右半視角
const T = {}; const tz = $('touch');
tz.addEventListener('pointerdown', e => { e.preventDefault(); const b = e.target.closest('[data-t]')?.dataset.t; T[e.pointerId] = { b, x: e.clientX, y: e.clientY, mv: !b && e.clientX < innerWidth * .42 }; tz.setPointerCapture?.(e.pointerId); if (b === 'fire') trigger(); if (b === 'aim') inp.aim = !inp.aim; if (b === 'jump') jump(); if (b === 'slide') slide(); if (b === 'rel') reload(); if (b === 'use') { inp.use = true; useKey(); } if (b === 'bag') RD.panel(); if (b === 'med') RD.heal(); if (b === 'med2') AR.heal(); if (b === 'tur') AR.place(); if (b === 'go') skipPrep(); if (b === 'mine') throwMine(); if (b === 'knife') press(KNIFE); if (b === 'skill') press(SKILL); if (b === 'swap') equip((gun + 1) % 3); if (b === 'lamp') NT.aim(); if (b === 'ping') CO.ping(); if (b === 'sup') NT.panel(); if (b === 'pause') pause(); if (T[e.pointerId]?.mv) { $('stick').style.cssText = `left:${e.clientX}px;top:${e.clientY}px;opacity:1`; } });
tz.addEventListener('pointermove', e => { const t = T[e.pointerId]; if (!t) return; if (t.mv) { let x = (e.clientX - t.x) / 52, y = (e.clientY - t.y) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } inp.tm = true; inp.mx = x; inp.my = -y; $('knob').style.transform = `translate(${x * 34}px,${y * 34}px)`; } else { look(e.clientX - t.x, e.clientY - t.y, .0062); t.x = e.clientX; t.y = e.clientY; } });
const up = e => { const t = T[e.pointerId]; if (!t) return; delete T[e.pointerId]; if (t.mv) { inp.mx = inp.my = 0; $('stick').style.opacity = 0; $('knob').style.transform = ''; } if (t.b === 'fire') inp.fire = inp.held = false; if (t.b === 'use') inp.use = false; }; tz.addEventListener('pointerup', up); tz.addEventListener('pointercancel', up);

// ── 選單 ──
// 第二段還沒載完就按了玩法：先蓋上載入畫面，載完自動繼續
$('menu').addEventListener('click', e => { const b = e.target.closest('button'); if (booted || !b || b.id === 'os' || b.closest('.seg') || b.dataset.wk !== undefined) return; e.stopPropagation(); e.preventDefault(); A.start(cfg.vol); $('lt').textContent = '正在載入槍與敵人'; wait(mp_); $('load').hidden = false; $('bar').style.width = mp_ * 95 + '%'; const t = setInterval(() => { if (booted) { clearInterval(t); $('load').hidden = true; b.click(); } }, 100); }, true);
const click = (id, f) => $(id).addEventListener('click', () => { A.play('click', .5); f(); });
click('kbr', () => { KY.wait = null; KY.reset(); KY.list($('kbs')); }); click('go', () => begin(null, 'night')); click('go6', () => tale(null)); click('tcont', () => tale(store.get('trun', null))); click('go2', () => play('wave', null)); click('go5', () => play('horde', null)); click('hcont', () => play('horde', store.get('hrun', null))); click('ncont', () => begin(store.get('nrun', null), 'night')); click('ntb', () => noteClose()); click('go3', base); click('bgo', () => begin({ ups: RD.ups(), sys: RD.sys(), wave: 1 }, 'raid')); click('bback', menu); click('evac', callEvac); click('oa', () => { SY.arm(); SK.pick($('sk1')); GE.pick($('th1')); show('arm'); }); click('ab2', () => menu()); click('og', () => { G.goal.draw(); show('goals'); }); click('gb', () => menu()); click('arg', () => { SY.prestige(); SY.arm(); A.play('ok', .8, 1.3); }); click('cont', () => play('wave', store.get('run', null))); click('res', resume); click('quit', () => { A.suspend(false); menu(); }); click('go4', () => CO.panel()); click('home', () => menu()); let from = 'menu'; click('os', () => { from = 'menu'; show('set'); }); click('ps', () => { from = 'pause'; show('set'); }); click('sb', () => { store.set('cfg', cfg); show(from); });
document.querySelectorAll('[data-diff]').forEach(b => b.addEventListener('click', () => { cfg.diff = +b.dataset.diff; store.set('cfg', cfg); diffUI(); }));
document.querySelectorAll('[data-wk]').forEach(b => b.addEventListener('click', () => { A.play('click', .5); cfg.wk = cfg.wk ? 0 : 1; store.set('cfg', cfg); wkUI(); CO.panel_?.(); }));
document.querySelectorAll('.mp').forEach(d => d.replaceChildren(...MAPS.map(m => { const b = document.createElement('button'); b.dataset.map = m.id; b.textContent = m.n; return b; }))); document.querySelectorAll('[data-map]').forEach(b => b.addEventListener('click', () => { A.play('click', .5); cfg.map = b.dataset.map; store.set('cfg', cfg); mapUI(); CO.panel_?.(); }));
A.mix(cfg.mus, cfg.sfx); for (const [id, k] of [['sSens', 'sens'], ['sVol', 'vol'], ['sMus', 'mus'], ['sSfx', 'sfx'], ['sFov', 'fov']]) { $(id).value = cfg[k]; $(id).addEventListener('input', () => { cfg[k] = +$(id).value; if (k === 'vol') A.volume(cfg.vol); if (k === 'mus' || k === 'sfx') A.mix(cfg.mus, cfg.sfx); }); if (k === 'vol' || k === 'sfx') $(id).addEventListener('change', () => A.play('pick', .6)); }
const fsUI = () => { document.documentElement.style.setProperty('--fs', [1, 1.15, 1.3][cfg.fs] || 1); document.documentElement.classList.toggle('big', cfg.fs > 1); document.querySelectorAll('[data-fs]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.fs === cfg.fs)); }; fsUI(); document.querySelectorAll('[data-fs]').forEach(b => b.addEventListener('click', () => { A.play('click', .5); cfg.fs = +b.dataset.fs; store.set('cfg', cfg); fsUI(); }));
for (const [id, k] of [['sGfx', 'gfx'], ['sAuto', 'auto'], ['sFree', 'free'], ['sCap', 'cap'], ['sDn', 'dn'], ['sShk', 'shk']]) { $(id).checked = !!cfg[k]; $(id).addEventListener('change', () => { cfg[k] = $(id).checked ? 1 : 0; if (k === 'free') SY?.skin(); if (k === 'gfx') { gfx(); if (!CO.on && ['menu', 'pause'].includes(G.state)) { $('lt').textContent = '正在套用畫質'; $('load').hidden = false; warm(G.state === 'menu' ? [true, false] : [NT.lit]).then(() => { $('load').hidden = true; }); } } }); }
if (TOUCH) document.body.classList.add('touch');
Object.assign(G, { GUNS, ARMS, W_: W, footH, base, world, LP, MAPS, MW, play, prep, reachAt, canSee: W.canSee, step, sim, view, begin, equip, fire, inp, K, take, callEvac, skipPrep, reload, spawnOne, nextWave, throwMine, mineSet: n => { mines = n; }, jump, slide, cfg, renderer, info: () => ({ state: G.state, wave: G.wave, hp: P.hp, water: G.water, n: G.en.list.length, q: queue.length, ammo: [...ammo], score: G.score, scrap: SY.scrap, sys: SY.save(), best, pos: P.pos.toArray(), ups }), skip: () => { queue = []; G.en.clear(); }, q_: () => queue, ups_: () => ups });
load().catch(e => { console.error(e); $('load').hidden = false; $('lt').textContent = e.deny ? '您的帳號還拿不到遊戲的模型檔。請分享的人用邀請的方式加入您，權限選「可留言」，再重新整理。' : '載入失敗，請重新整理頁面。'; });
