// 屍潮：沉船乘客從海裡走上甲板。成群出現、怕爆頭、打斷腿會用爬的，撐過八波到天亮
// 同一種殭屍一次畫完整群：每隻 14 根骨頭的矩陣寫進一張貼圖，頂點著色器自己取用
import * as THREE from 'three';
import * as W from './world.js';
import * as A from './audio.js';
import { loadPack } from './pack.js';
import { Enemies, TYPE, CORAL } from './enemies.js';
const V = THREE.Vector3, R = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), t1 = new V(), t2 = new V();
const SIZE = 1, HIT = [[0, 1.66, .02, .15, 2.6, 1], [0, 1.28, 0, .21, 1], [0, 1.0, 0, .18, 1], [0, .60, 0, .20, .7, 0, 1], [0, .25, 0, .20, .7, 0, 1]];
// inst 用整群畫法、climb 爬牆速度、ch 技能充能、sc 零件
const ZT = {
  zombie: { name: '溺屍', hp: 46, spd: 1, r: .46, pts: 20, keep: 1.6, c: 1.15, climb: 2.8, ch: .34, sc: 12, vr: ['z_crew', 'z_vest'] },
  runner: { name: '奔屍', hp: 38, spd: 1, r: .46, pts: 35, keep: 1.65, c: 1.15, climb: 4.2, ch: .5, sc: 18, vr: ['z_coat'] },
  bloater: { name: '脹屍', hp: 120, spd: 1, r: .62, pts: 60, keep: 1.75, c: 1.1, climb: 2.2, ch: 1, sc: 35, vr: ['z_bloat'], s: 1.06 },
  howler: { name: '嚎屍', hp: 110, spd: 1, r: .46, pts: 120, keep: 1.65, c: 1.2, climb: 3.6, ch: 1.5, sc: 60, vr: ['z_howl'], s: 1.08 },
  spitter: { name: '嘔屍', hp: 62, spd: 1, r: .5, pts: 80, keep: 1.65, c: 1.15, climb: 2.8, ch: .9, sc: 40, vr: ['z_spit'], s: 1.05 },
  climber: { name: '攀屍', hp: 58, spd: 1, r: .46, pts: 80, keep: 1.65, c: 1.1, climb: 7.5, ch: .9, sc: 40, vr: ['z_climb'], s: 1.02 },
  giant: { name: '沉鐘', hp: 1500, spd: 1, r: 1.0, pts: 1200, keep: 2.7, c: 1.2, climb: 3, ch: 6, sc: 420, vr: ['z_diver'], s: 1.62 } };
for (const k in ZT) TYPE[k] = { inst: 1, s: SIZE, model: ZT[k].vr[0], hit: HIT, ...ZT[k] };
// 沉鐘：頭盔與鉛衣擋子彈，正面圓窗與背後氣瓶是弱點
const HITG = [[0, 1.66, 0, .175, .15], [0, 1.655, .150, .085, 2.4, 1], [0, 1.28, 0, .25, .45], [0, 1.20, -.27, .16, 2.2, 1], [0, .98, 0, .22, .45], [0, .60, 0, .22, .4, 0, 1], [0, .25, 0, .22, .4, 0, 1]]; TYPE.giant.hit = HITG;

// ── 骨架（y 向上、z 朝前） ──
const [PEL, CHE, HEAD, JAW, UAL, LAL, UAR, LAR, THL, SHL, FTL, THR, SHR, FTR] = Array(14).keys(), NB = 14, ROWS = 128;
const PV = [[0, .95, 0], [0, 1.04, 0], [0, 1.5, .005], [0, 1.6, 0], [-.185, 1.415, -.005], [-.33, 1.165, -.015], [.185, 1.415, -.005], [.33, 1.165, -.015], [-.092, .93, 0], [-.108, .505, .012], [-.114, .095, -.025], [.092, .93, 0], [.108, .505, .012], [.114, .095, -.025]], PA = [-1, 0, 1, 2, 1, 4, 1, 6, 0, 8, 9, 0, 11, 12];
const WR = new Float32Array(NB * 9), WP = new Float32Array(NB * 3), LR = new Float32Array(9), TG = new Float32Array(NB * 3), RR = new Float32Array(9);
const euler = (o, x, y, z) => { const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z); o[0] = c * e; o[1] = -c * f; o[2] = d; o[3] = a * f + b * e * d; o[4] = a * e - b * f * d; o[5] = -b * c; o[6] = b * f - a * e * d; o[7] = b * e + a * f * d; o[8] = a * c; };
const mul = (o, i, a, j, b) => { for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[i + r * 3 + c] = a[j + r * 3] * b[c] + a[j + r * 3 + 1] * b[3 + c] + a[j + r * 3 + 2] * b[6 + c]; };

const SKY = [[.93, 0], [.96, .1], [.98, .3], [1, .6], [1, .8], [.99, .45], [.97, .15], [.93, 0]], LAST = 8, pickS = () => { const L = G_.sides(); return L[R() * L.length | 0]; }; let G_;
const CLOCK = w => { const m = (1140 + (w - 1) * 90) % 1440; return `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }; // 19:00 開始，一波一個半小時
const TALK = [
  ['羅盤，聲納上有東西從海底走過來。是走，不是游。', '那是遠潮號的制服……三十年前沉在外海的那艘渡輪。打頭！打頭才有用！'],
  ['穿雨衣的會跑，還會撲。先打牠們。', '打斷腿的還會用爬的，小心腳邊。'],
  ['肚子鼓起來的那種別讓牠靠近，會炸。在牠們自己人中間打爆最划算！', '喉嚨發綠光的那個會從遠處吐東西。看到地上綠綠的就走開，別踩。'],
  ['長頭髮的那個在吸氣……牠一叫，整片海都會聽到。快打斷牠！'],
  ['有鐘聲，從水底傳來的。是潛水鐘，他們當年派下去救人的……正面圓窗和背後氣瓶打得穿！'],
  ['名單上三百零七個人。羅盤，牠們好像都來了。', '有東西貼著牆爬……是輪機組的人。別站在同一個地方，牠會跳過來！'],
  ['再撐一個多小時就天亮了。牠們怕光，我看得出來。'],
  ['東邊開始發白了！最後一批，有兩個潛水鐘。撐住！']];

export function makeHorde(G, api) {
  const { P, $, big, scene, cam, TOUCH } = api, SY = () => api.sys(), NT = () => api.night();
  const H = G.horde = { on: false, ready: false, torch: 0, slow: 1, marks: [], total: 0, left: 0, rage: 0 }; let puds = [], campP = null, plan = [], ph = null, corpses = [], sets = {}, att = 0, moanT = 0, tipd = {}, tex, data, warmOn = false, near_ = 1;

  // ── 模型 ──
  H.load = async bar => {
    if (H.ready) return; const m = await loadPack('horde.bin', api.pack, bar); data = new Float32Array(ROWS * NB * 3 * 4); tex = new THREE.DataTexture(data, NB * 3, ROWS, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
    const HEADV = 'attribute vec2 skn;attribute vec4 aI;uniform highp sampler2D uB;mat4 bm(int b){int r=int(aI.x+.5);b*=3;return transpose(mat4(texelFetch(uB,ivec2(b,r),0),texelFetch(uB,ivec2(b+1,r),0),texelFetch(uB,ivec2(b+2,r),0),vec4(0.,0.,0.,1.)));}\n', BM = '\nint kk=int(skn.x+.5);mat4 BM=bm(kk&15)*(1.-skn.y)+bm((kk>>4)&15)*skn.y;', MOVE = '\ntransformed=(BM*vec4(transformed,1.)).xyz;';
    const mat = W.kitMat(api.tex, { glow: 1.7, rim: .6 }), was = mat.onBeforeCompile;
    mat.onBeforeCompile = s => { was(s); s.uniforms.uB = { value: tex };
      s.vertexShader = (HEADV + 'attribute vec3 aT;varying vec4 vI;varying vec3 vT;\n' + s.vertexShader).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>' + BM + 'objectNormal=normalize(mat3(BM)*objectNormal+vec3(0.,1e-6,0.));vI=aI;vT=kk>255?aT:vec3(1.);').replace('#include <begin_vertex>', '#include <begin_vertex>' + MOVE);
      s.fragmentShader = ('varying vec4 vI;varying vec3 vT;\n' + s.fragmentShader).replace('#include <color_fragment>', '#include <color_fragment>\nif(vI.z>0.){float ds=fb(vWp.xz*5.+vWp.y*vec2(4.,3.));if(ds<vI.z*1.05-.05)discard;}if(vKit.x<1.5){diffuseColor.rgb*=vT*.62;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.75,.85),clamp(-vI.w,0.,1.)*.6);}')
        .replace('if(vKit.x>1.5){', 'totalEmissiveRadiance+=vec3(.55,.40,.30)*vI.y+vec3(.9,.22,.03)*max(0.,vI.w)*.35;if(vKit.x>1.5){'); };
    mat.customProgramCacheKey = () => 'zed';
    const plain = (mt, key) => { mt.onBeforeCompile = s => { s.uniforms.uB = { value: tex }; s.vertexShader = (HEADV + s.vertexShader).replace('#include <begin_vertex>', '#include <begin_vertex>' + BM + MOVE); }; mt.customProgramCacheKey = () => key; return mt; };
    const dep = plain(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 'zedd'), xm = plain(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, .34, .12), transparent: true, opacity: .34, depthWrite: false, depthFunc: THREE.GreaterDepth, fog: false }), 'zedx');
    for (const n in m) { let src; m[n].traverse(o => { if (o.isMesh) src = o; }); const g = new THREE.InstancedBufferGeometry(), a = src.geometry.attributes; g.index = src.geometry.index; for (const k of ['position', 'normal', 'color', 'uv', 'uv1']) g.setAttribute(k, a[k]); for (let i = 1, u = a.uv2.array; i < u.length; i += 2) u[i] = 1 - u[i]; /* 匯出時 v 會上下顛倒 */ g.setAttribute('skn', a.uv2);
      const N = 80, I = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage), T = new THREE.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', I); g.setAttribute('aT', T); g.instanceCount = 0;
      const o = new THREE.Mesh(g, mat), x = new THREE.Mesh(g, xm); o.customDepthMaterial = dep; o.castShadow = o.receiveShadow = true; o.frustumCulled = x.frustumCulled = false; x.visible = false; x.renderOrder = 6; scene.add(o, x); sets[n] = { g, I, T, N, o, x, n: 0 }; G.models[n] = m[n]; }
    H.ready = true;
  };
  H.xray = on => { for (const n in sets) sets[n].x.visible = on; };
  H.warm = on => { warmOn = on; for (const n in sets) sets[n].g.instanceCount = on ? 1 : 0; };

  // ── 一隻的外觀參數 ──
  const TINT = [[1, 1, 1], [1.5, .72, .62], [.72, 1.05, .74], [1.25, 1.12, .85], [.62, .70, 1.0], [.55, .55, .58]];
  H.init = e => { e.A = new Float32Array(NB * 3); H.skin(e); };
  // 連線時外觀由編號決定，每個人看到的同一隻才會長一樣
  H.skin = e => { let q = (e.id + 1) * 48271 % 2147483647; const R = G.co?.on ? () => (q = q * 48271 % 2147483647) / 2147483647 : Math.random, T = e.T; e.kc = false; e.bz = 0; e.owl = 0; e.vr = T.vr[R() * T.vr.length | 0]; e.tint = T === TYPE.runner ? (R() < .6 ? TINT[0] : TINT[R() < .5 ? 1 : 4]) : T === TYPE.giant ? TINT[0] : TINT[R() * TINT.length | 0]; e.sd = [R() - .5, R() - .5, R() - .5, R()]; e.s = T.s * (T === TYPE.giant ? 1 : .95 + R() * .11); e.w = R() * 6; e.sp = 0; e.py = -.02; e.pz = 0; /* 一出生就被冰住時不會算姿勢，這兩個要先有值 */ e.hit = HIT_(T); e.cy = T.c; e.lx = e.pos.x; e.lz = e.pos.z; e.hide = 0; e.leg = 0; e.crawl = false; e.stag = 0; e.dead = -1; e.act = ''; e.leap = 0; e.climbs = 0; e.pop = 0;
    const w = G.wave; e.v0 = e.type === 'runner' ? 6.0 + R() * .8 : e.type === 'bloater' ? 2.1 : e.type === 'howler' ? 4.4 : e.type === 'spitter' ? 3.0 + R() * .4 : e.type === 'climber' ? 5.0 + R() * .5 : e.type === 'giant' ? 2.7 : R() < .15 + w * .065 + (G.co?.on ? .07 * (G.co.count() - 1) : 0) ? 3.9 + R() * 1.1 : 2.0 + R() * .9; e.cd = .3 + R() * .5; };
  const HIT_ = T => T.hit.map(h => h.slice());

  // ── 動作：先算目標角度，再平滑過去 ──
  const set3 = (b, x, y = 0, z = 0) => { TG[b * 3] = x; TG[b * 3 + 1] = y; TG[b * 3 + 2] = z; };
  const pose = (e, dt, row) => {
    const sd = e.sd, big_ = e.type === 'giant', frozen = e.ice > 0, tt = e.t + e.ph; let py = -.02, pz = 0, tilt = 0, roll = 0, k = 13; TG.fill(0);
    const vx = (e.pos.x - e.lx) / Math.max(dt, .001), vz = (e.pos.z - e.lz) / Math.max(dt, .001); e.lx = e.pos.x; e.lz = e.pos.z; if (dt > 0) e.sp += (Math.min(12, Math.hypot(vx, vz)) - e.sp) * Math.min(1, dt * 9); const sp = e.sp, run = clamp((sp - 2.9) / 2.4, 0, 1), m = Math.min(1, sp / .9); e.w += dt * sp * (big_ ? 1.35 : 2.55 - run * .85); const s = Math.sin(e.w), c = Math.cos(e.w), D = .46;
    if (e.dead >= 0) { // 倒下
      const q = e.dead, f = Math.min(1, q / e.fallT), g = f * f; k = 9; if (e.fall === 2) { py = -.70 * Math.min(1, f * 1.5); set3(THL, -1.75, 0, .2); set3(THR, -1.55, 0, -.3); set3(SHL, 2.25); set3(SHR, 2.0); set3(CHE, .5 + sd[0], sd[1], sd[2]); roll = (sd[0] < 0 ? -1 : 1) * g * 1.2; pz = -.1; }
      else { tilt = (e.fall ? -1.52 : 1.50) * g; set3(THL, -.15 + sd[0] * .7, 0, .12); set3(THR, -.10 + sd[1] * .7, 0, -.16); set3(SHL, .35 + sd[2] * .5); set3(SHR, .3 - sd[2] * .5); set3(CHE, e.fall ? -.08 : .06, sd[1] * .4, sd[0] * .3); }
      set3(HEAD, sd[1] * .7, sd[0] * 1.2, sd[2] * .8); set3(JAW, .4); set3(UAL, -.4 + sd[0] * 1.8, 0, -.5 - sd[3] * .5); set3(UAR, -.3 + sd[1] * 1.8, 0, .4 + sd[3] * .6); set3(LAL, -.5 - sd[3] * .5); set3(LAR, -.3 - Math.abs(sd[2])); if (e.crawl) { py = -.76; tilt = 0; set3(PEL, 1.45); set3(HEAD, .3); }
    } else if (e.crawl) { const q = Math.sin(tt * 5.5); py = -.74; pz = -.30; set3(PEL, 1.36, q * .10, q * .08); set3(CHE, -.30, 0, q * .12); set3(HEAD, -.85, sd[0] * .5); set3(JAW, .35 + .12 * q); set3(UAL, -2.55 + q * .55, 0, .30); set3(UAR, -2.55 - q * .55, 0, -.30); set3(LAL, -.75 + q * .4); set3(LAR, -.75 - q * .4); set3(THL, .12, 0, .12); set3(THR, .18, 0, -.10); if (e.wind > 0) { set3(UAR, -3.1, 0, -.3); k = 20; } if (e.lunge > 0) { set3(UAR, -1.9, 0, -.3); k = 30; } }
    else if (e.climbs > 0) { const q = Math.sin(tt * 8); set3(CHE, .12, q * .15); set3(HEAD, -.55); set3(JAW, .2); set3(UAL, -2.55 + q * .6, 0, .35); set3(UAR, -2.55 - q * .6, 0, -.35); set3(LAL, -.55 + q * .4); set3(LAR, -.55 - q * .4); set3(THL, -.95 - q * .6, 0, -.12); set3(THR, -.95 + q * .6, 0, .12); set3(SHL, 1.25 + q * .5); set3(SHR, 1.25 - q * .5); }
    else {
      const th = (.40 + .42 * run) * m; set3(THL, -s * th - .05, 0, 0); set3(THR, s * th * (.72 + sd[3] * .28) - .05, 0, 0); set3(SHL, (Math.max(0, c + .25) * (.62 + run * .85)) * m + .06); set3(SHR, (Math.max(0, -c + .25) * (.62 + run * .85)) * m * (.5 + sd[3] * .5) + .06); set3(FTL, s * .22 * m); set3(FTR, -s * .22 * m); py = -.035 + Math.abs(c) * .035 * m - run * .03;
      set3(PEL, .04, s * .13 * m, s * .05 * m + sd[1] * .06); set3(CHE, .20 + sd[0] * .16 + run * .24, -s * .22 * m, sd[2] * .22 + c * .06 * m); set3(HEAD, -.16 - run * .24 + Math.sin(tt * 1.7) * .08, Math.sin(tt * .9) * .22, sd[1] * .75 + Math.sin(tt * 2.3) * .06); set3(JAW, .12 + .10 * Math.sin(tt * 3.1) + run * .25);
      const near = e.dp < 7, re = big_ ? 2 : sd[3] < .35 || near ? 0 : sd[3] < .7 ? 1 : 2; if (run > .5 && !near) { set3(UAL, -.55 + s * 1.0, 0, .30); set3(UAR, -.55 - s * 1.0, 0, -.30); set3(LAL, -1.0 - s * .3); set3(LAR, -1.0 + s * .3); }
      else { const L = [-1.28 + Math.sin(tt * 2.1) * .12, 0, D - .15, -.38], O = [.10 + s * .28 * m, 0, D - .06, -.28], a = re === 0 || re === 1 ? L : O, b = re === 0 ? L : O; set3(UAL, a[0] + sd[0] * .3, 0, a[2]); set3(LAL, a[3]); set3(UAR, b[0] - sd[2] * .3, 0, -b[2]); set3(LAR, b[3]); }
      if (e.type === 'climber') { py -= .13; set3(CHE, .72 + run * .15, -s * .25 * m, c * .06 * m); set3(HEAD, -.72, Math.sin(tt * 1.3) * .3, sd[1] * .4); set3(UAL, -.75 + s * .75 * m, 0, .22); set3(UAR, -.75 - s * .75 * m, 0, -.22); set3(LAL, -.35 - s * .2 * m); set3(LAR, -.35 + s * .2 * m); TG[THL * 3] -= .35; TG[THR * 3] -= .35; TG[SHL * 3] += .5; TG[SHR * 3] += .5; }
      if (big_) { set3(UAL, -.35 + s * .3 * m, 0, .30); set3(LAL, -.6); set3(UAR, .18 - s * .10 * m, 0, -.22); set3(LAR, -.12); set3(CHE, .16, -s * .10 * m, c * .05 * m); set3(HEAD, -.06, Math.sin(tt * .6) * .15, 0); }
    }
    if (e.dead < 0 && !e.crawl) {
      if (e.act === 'dash' || e.leap > 0) { set3(CHE, .75); set3(HEAD, -.55); set3(JAW, .55); set3(UAL, -2.0, 0, .2); set3(UAR, -2.0, 0, -.2); set3(LAL, -.3); set3(LAR, -.3); k = 20; if (e.leap > 0) { set3(THL, .5); set3(THR, .2); set3(SHL, .7); set3(SHR, .9); } }
      else if (e.act === 'crouch' && e.type === 'climber') { py = -.36; set3(CHE, 1.0); set3(HEAD, -1.0); set3(JAW, .6); set3(THL, -1.35, 0, .25); set3(THR, -1.35, 0, -.25); set3(SHL, 1.75); set3(SHR, 1.75); set3(UAL, -.6, 0, .35); set3(UAR, -.6, 0, -.35); set3(LAL, -.2); set3(LAR, -.2); k = 18; }
      else if (e.act === 'spit') { const u = e.wind > .22; set3(CHE, u ? -.40 + Math.sin(tt * 30) * .04 : .55); set3(HEAD, u ? -.45 : .1); set3(JAW, u ? .35 : .85); set3(UAL, -.35, 0, -.45); set3(UAR, -.35, 0, .45); set3(LAL, -.7); set3(LAR, -.7); k = u ? 12 : 30; }
      else if (e.act === 'scream') { const q = Math.sin(tt * 37) * .05; set3(CHE, -.42 + q); set3(HEAD, -.52 + q); set3(JAW, .62); set3(UAL, -.2, 0, -.65 + q); set3(UAR, -.2, 0, .65 - q); set3(LAL, -.5); set3(LAR, -.5); }
      else if (e.act === 'roar') { set3(CHE, -.22); set3(UAR, -2.7, 0, -.2); set3(LAR, -.3); set3(HEAD, -.25); }
      else if (e.wind > 0) { const a = big_ ? -2.95 : -2.25; if (!big_) { set3(UAL, a, 0, .25); set3(LAL, -.65); } set3(UAR, a - sd[0] * .4, 0, -.25); set3(LAR, -.65); set3(CHE, -.16, .1); set3(HEAD, -.3); set3(JAW, .5); k = 18; if (e.type === 'bloater') { set3(UAL, -.5, 0, -.6); set3(UAR, -.5, 0, .6); set3(CHE, -.3); } }
      else if (e.lunge > 0) { if (!big_) { set3(UAL, -.75, 0, .35); set3(LAL, -.15); } set3(UAR, -.55, 0, -.35); set3(LAR, -.12); set3(CHE, big_ ? .75 : .52, -.1); set3(HEAD, -.4); set3(JAW, .55); k = 30; }
      if (e.stag > 0 || e.stun > 0 || e.vs > 0) { const q = e.stun > 0 || e.vs > 0 ? Math.sin(tt * 40) * .08 : 0; set3(CHE, -.42 + q, sd[0] * .8, q); set3(HEAD, -.45, sd[1], q); set3(UAL, -.6, 0, -.25 + q); set3(UAR, -.6, 0, .25 + q); set3(LAL, -.6); set3(LAR, -.6); k = 22; }
    }
    if (!frozen) { const u = dt > 0 ? 1 - Math.exp(-dt * k) : 0, a = e.A; for (let i = 0; i < a.length; i++) a[i] += (TG[i] - a[i]) * u; e.py = (e.py ?? py) + (py - (e.py ?? py)) * u; e.pz = (e.pz ?? pz) + (pz - (e.pz ?? pz)) * u; }
    // 骨頭 → 世界
    const a = e.A, S = e.s; euler(RR, 0, e.yaw + (e.stun > 0 && !frozen ? Math.sin(tt * 34) * .04 : 0), 0); if (tilt || roll) { euler(LR, tilt, 0, roll); const q = new Float32Array(9); mul(q, 0, RR, 0, LR); RR.set(q); } const gy = e.dead >= 0 ? .10 * Math.min(1, Math.abs(tilt)) : 0; // 躺平時身體有厚度
    const sw = e.act === 'swell' ? 1 + .16 * (1 - e.wind / .8) : 1;
    for (let b = 0; b < NB; b++) { const p = PA[b]; euler(LR, a[b * 3], a[b * 3 + 1], a[b * 3 + 2]); let ox, oy, oz, px, pyy, pzz, M, j; if (p < 0) { M = RR; j = 0; ox = 0; oy = PV[0][1] + e.py; oz = e.pz; px = e.pos.x; pyy = e.pos.y + gy * S; pzz = e.pos.z; } else { M = WR; j = p * 9; ox = PV[b][0] - PV[p][0]; oy = PV[b][1] - PV[p][1]; oz = PV[b][2] - PV[p][2]; px = WP[p * 3]; pyy = WP[p * 3 + 1]; pzz = WP[p * 3 + 2]; }
      WP[b * 3] = px + (M[j] * ox + M[j + 1] * oy + M[j + 2] * oz) * S; WP[b * 3 + 1] = pyy + (M[j + 3] * ox + M[j + 4] * oy + M[j + 5] * oz) * S; WP[b * 3 + 2] = pzz + (M[j + 6] * ox + M[j + 7] * oy + M[j + 8] * oz) * S; mul(WR, b * 9, M, j, LR);
      const z = e.hide >> b & 1 ? .002 /* 不能是 0，法線會變成無效值，光暈整片變黑 */ : S * (b < 2 ? sw : 1), o = (row * NB + b) * 12, r = b * 9, v = PV[b]; for (let i = 0; i < 3; i++) { const x = WR[r + i * 3] * z, y = WR[r + i * 3 + 1] * z, w = WR[r + i * 3 + 2] * z; data[o + i * 4] = x; data[o + i * 4 + 1] = y; data[o + i * 4 + 2] = w; data[o + i * 4 + 3] = WP[b * 3 + i] - x * v[0] - y * v[1] - w * v[2]; } }
    // 命中球跟著身體走：前傾、趴下時照樣打得準
    if (e.dead < 0) { const h = e.hit, cs = Math.cos(e.yaw), sn = Math.sin(e.yaw), at = (i, b, x, y, z) => { const r = b * 9, X = WP[b * 3] + (WR[r] * x + WR[r + 1] * y + WR[r + 2] * z) * S - e.pos.x, Y = WP[b * 3 + 1] + (WR[r + 3] * x + WR[r + 4] * y + WR[r + 5] * z) * S - e.pos.y, Z = WP[b * 3 + 2] + (WR[r + 6] * x + WR[r + 7] * y + WR[r + 8] * z) * S - e.pos.z; h[i][0] = (X * cs - Z * sn) / S; h[i][1] = Y / S; h[i][2] = (X * sn + Z * cs) / S; };
      if (big_) { at(0, HEAD, 0, .16, 0); at(1, HEAD, 0, .155, .150); at(2, CHE, 0, .24, 0); at(3, CHE, 0, .16, -.27); at(4, PEL, 0, .03, 0); e.cy = h[2][1]; } else { at(0, HEAD, 0, .16, .02); at(1, CHE, 0, .25, 0); at(2, PEL, 0, .06, 0); if (e.crawl) { h[3][1] = h[4][1] = -9; } e.cy = h[1][1]; } }
  };
  // 每格把活的和倒下的都寫進貼圖
  H.fx = dt => {
    if (!H.ready || warmOn) return; const n = NT().env.n; if (H.on) { cam.getWorldDirection(t2); let q = 9; for (const e of G.en.list) { t1.copy(e.pos).setY(e.pos.y + 1.2).sub(cam.position); const l = t1.length(); if (l < q && t1.dot(t2) > l * .75) q = l; } near_ += (clamp((q / 4.6) ** 1.7, .10, 1) - near_) * Math.min(1, dt * 9); /* 貼臉時把手電筒調暗，免得一片死白 */ } H.torch = H.on ? .27 * near_ * clamp((n - .3) * 1.6, 0, 1) : 0; if (!H.on && !corpses.length && !H.dirty) return; H.dirty = H.on; let row = 0; for (const k in sets) sets[k].n = 0;
    const draw = (e, d) => { const S = sets[e.vr]; if (!S || row >= ROWS || S.n >= S.N) return; pose(e, d, row); const i = S.n++; S.I.setXYZW(i, row++, e.flash > 0 ? 1 : 0, e.fade || 0, e.ice > 0 || e.slow > 0 || e.net && e.vf & 8 ? -1 : e.burn > 0 || e.net && e.vf & 16 ? 1 : 0); S.T.setXYZ(i, ...e.tint); };
    if (H.on) for (const e of G.en.list) if (e.T.inst) { e.dp = e.pos.distanceTo(P.pos); draw(e, dt); }
    for (let i = corpses.length - 1; i >= 0; i--) { const e = corpses[i]; e.dead += dt; e.t += dt; if (e.flash > 0) e.flash -= dt; if (e.fv) { e.pos.x += e.fv.x * dt; e.pos.z += e.fv.z * dt; const f = Math.exp(-dt * 3.2); e.fv.x *= f; e.fv.z *= f; const l = W.HALF - .3; e.pos.x = clamp(e.pos.x, -l, l); e.pos.z = clamp(e.pos.z, -l, l); } const g = W.ground(e.pos.x, e.pos.z, -4); if (g > e.pos.y + .7) { e.pos.x -= e.fv.x * dt * 2; e.pos.z -= e.fv.z * dt * 2; e.fv.set(0, 0, 0); } else if (e.pos.y > g + .02) { e.vy = (e.vy || 0) - 20 * dt; e.pos.y = Math.max(g, e.pos.y + e.vy * dt); } else { e.pos.y = g; e.vy = 0; }
      const T = 3.2 - Math.max(0, corpses.length - 14) * .12; e.fade = clamp((e.dead - T) / 1.1, 0, 1); if (e.fade >= 1) { corpses.splice(i, 1); continue; } if (e.fade > 0 && R() < dt * 5) G.fx.spray(t1.copy(e.pos).setY(e.pos.y + .1), 1, 1.2, '#7fb7ac', .05); draw(e, dt); }
    for (const k in sets) { const S = sets[k]; S.g.instanceCount = S.n; if (S.n) { S.I.needsUpdate = S.T.needsUpdate = true; } } tex.needsUpdate = true;
  };

  // ── 受傷與倒下 ──
  const GORE = '#4a0d12', SLIME = '#7d8f4a';
  H.hit = (e, dm, at, crit) => {
    const T = e.T, y = at ? (at.y - e.pos.y) / e.s : 1; if (R() < .8) G.fx.spray(at || G.en.center(e, t1), 4, 3.2, GORE, .06, null, 13, .5); e.crit = !!crit; e.big = dm > e.max * .8 && !crit; if (e.type === 'giant') return; if (e.net) { if (dm > e.max * .3) e.stag = Math.max(e.stag, .34); if (y < .74) { e.owl = (e.owl || 0) + dm; leg(e, dm); } if (dm > e.max * .3 && !e.crawl) push(e); return; } // 隊友那邊的：先給畫面反應，結果由對方電腦決定
    if (hush(e, dm) || (y < .74 && leg(e, dm))) return;
    if (stag_(e, dm)) push(e);
  };
  const push = e => { const l = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) || 1; G.en.nudge(e, (e.pos.x - P.pos.x) / l * .16, (e.pos.z - P.pos.z) / l * .16); };
  const stag_ = (e, dm) => { if (!(dm > e.max * .3) || e.crawl || e.act === 'swell') return false; e.stag = Math.max(e.stag, .34); e.wind = 0; e.leap = 0; return true; };
  const hush = (e, dm) => { if (e.act !== 'scream' || !((e.sc = (e.sc || 0) + dm) > e.max * .22)) return false; e.act = ''; e.wind = 0; e.cd = 6; e.stag = .7; big('嚎叫被打斷'); if (G.co?.on) G.co.ev('i'); return true; };
  const leg = (e, dm, far) => { if (e.crawl || e.type === 'bloater' || e.type === 'giant' || (e.climbs > 0 && !far) || !((e.leg += dm) > e.max * .42) || !(e.hp > 0)) return false; cripple(e, e.leg > e.max); return true; };
  // 隊友打在我這邊的殭屍
  H.hitNet = (e, dm, lg) => { if (e.type === 'giant' || hush(e, dm) || (lg && leg(e, lg, true))) return; stag_(e, dm); };
  const cripple = (e, both) => { e.crawl = true; e.act = ''; e.wind = 0; e.leap = 0; e.hide |= 1 << SHL | 1 << FTL | (both || R() < .5 ? 1 << SHR | 1 << FTR : 0); e.v0 = Math.min(e.v0, both ? .9 + R() * .3 : 1.5 + R() * .7); A.splat(.6 * G.vol(e.pos), G.pan(e.pos)); G.fx.spray(t1.copy(e.pos).setY(e.pos.y + .5), 14, 5, GORE, .09, null, 14, .8); };
  H.die = (e, far) => {
    const c = G.en.center(e, new V()), pan = G.pan(c), vol = G.vol(c); e.dead = 0; e.fade = 0; e.fallT = .42 + R() * .25; const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, l = Math.hypot(dx, dz) || 1, f = e.big ? 5 : 1.6; e.fall = e.crawl ? 0 : R() < .28 ? 2 : (-dx * Math.sin(e.yaw) - dz * Math.cos(e.yaw)) / l > 0 ? 1 : R() < .5 ? 0 : 1; e.fv = new V(dx / l * f, 0, dz / l * f); if (e.big) e.vy = 3; e.pos.y += .03; e.act = ''; e.wind = e.lunge = e.stag = e.leap = 0; e.stun = 0; e.climbs = 0;
    if (e.type === 'giant') { e.fall = 1; e.fallT = 1.1; A.bell(1); A.play('bigboom', .9, .8, pan); G.shake(.9); G.later(1, () => { G.shake(.6); A.play('boom', .8 * G.vol(c), .6, pan); G.fx.spray(c, 30, 7, '#c9b79a', .12); }); G.fx.spray(c, 26, 7, '#ffb45a', .10); }
    else if ((e.crit && !far) || e.kc) { e.hide |= 1 << HEAD | 1 << JAW; const h = G.en.world(e, e.hit[0], new V()); G.fx.spray(h, 20, 5.5, GORE, .10, null, 13, .8); G.fx.puff(h, .25, .7, .35, '#5a1a1c', .55, 0, .3); A.splat(.9 * vol, pan); }
    else { G.fx.spray(c, 10, 4, GORE, .10, null, 13, .8); if (e.big) { for (const [b, c2] of [[UAL, LAL], [UAR, LAR], [SHL, FTL], [SHR, FTR]]) if (R() < .4) e.hide |= 1 << b | 1 << c2; G.fx.spray(c, 22, 8, GORE, .13, null, 13, 1); A.splat(.8 * vol, pan); } else A.splat(.45 * vol, pan); }
    if (e.type === 'bloater') { burst(c, far && !e.bz); e.hide |= 1 << CHE | 1 << HEAD | 1 << JAW | 1 << UAL | 1 << LAL | 1 << UAR | 1 << LAR; } if (R() < .3) A.moan(.35 * vol, pan, .8, .5); corpses.push(e); if (corpses.length > 30) corpses[0].dead = Math.max(corpses[0].dead, 4);
  };
  // 脹屍爆開：不分敵我
  const burst = (c, far) => { const r = 3.7, up = 1 + (G.wave - 1) * .14; G.fx.flash(c, 60, .15, CORAL); G.fx.spray(c, 44, 9, SLIME, .15, null, 13, 1.1); G.fx.spray(c, 20, 7, GORE, .14, null, 13, 1); for (let i = 0; i < 8; i++) G.fx.puff(c, .9, 2.6, .8 + R() * .6, R() < .5 ? '#5f6d3a' : '#39401f', .6, 0, .9, 2); A.play('boom2', .9 * G.vol(c), .6, G.pan(c)); A.splat(1.1 * G.vol(c), G.pan(c)); G.shake(.5 * G.vol(c)); const d = Math.hypot(P.pos.x - c.x, P.pos.y + .9 - c.y, P.pos.z - c.z); if (d < 3.4) G.hurt(24 * (1 - d / 3.4 * .5), c, '脹屍爆開');
    if (!far && G.place) G.board.blast(c, r, 2);
    if (!far) G.later(.08, () => { for (const x of [...G.en.list]) { const q = G.en.center(x, t2).distanceTo(c); if (q < r) G.en.damage(x, 150 * up * (1 - q / r * .5), x.pos); } }); };
  // 雷擊補給：全場一次倒下，沉鐘只受重傷
  H.strike = far => { const co = G.co?.on; if (co && !far) G.co.ev('z'); NT().lightning(1); G.shake(.8); let i = 0; for (const e of [...G.en.list]) if (e.T.inst && !(co && e.net)) G.later(Math.min(1.1, i++ * .035), () => { if (!e.alive || (co && e.net)) return; const c = G.en.center(e, new V()); G.fx.arc(t1.copy(c).setY(c.y + 9), c, .22); G.en.damage(e, e.type === 'giant' ? e.max * .25 : 1e5, c); }); };

  // ── 行為 ──
  const Z = Enemies.prototype;
  const base = (E, e, dt, dx, dz, d, dy, dmg, wind = .5) => { // 走過去、抓一把；同時出手的有上限，其他的圍著等
    const reach = (e.crawl ? 1.95 : 2.2), near = d < reach - .1 && Math.abs(dy) < 1.5 && W.reach(e.pos, P.pos); let climb = 0; if (bash(E, e, dt)) return 0; e.lunge = Math.max(0, (e.lunge || 0) - dt);
    if (e.wind > 0) { e.wind -= dt; E.turn(e, Math.atan2(dx, dz), dt * 7); if (e.wind <= 0) { if (d < reach + .2 && Math.abs(dy) < 1.7 && W.reach(e.pos, P.pos)) { G.hurt(dmg, e.pos, e.T.name); A.play('hit2', .3, .8, G.pan(e.pos)); } e.lunge = .24; e.cd = .95 + R() * .6; } }
    else if (near) { E.turn(e, Math.atan2(dx, dz), dt * 7); if (e.cd <= 0 && att < (G.cfg.diff ? 4 : 3)) { att++; e.wind = wind; if (R() < .5) A.moan(.5 * G.vol(e.pos), G.pan(e.pos), 1.25, .45); } }
    else climb = E.walk(e, dt, dx, dz, d, dy, e.v0 * G.spdMul * (H.rage > 0 ? 1.35 : 1) * (d < 3.2 ? .8 : 1));
    return climb; };
  // 被木板擋住：站在前面一下一下打
  H.atBoard = (E, e, b, dt) => { e.tb = b; E.turn(e, b.X ? (b.z > e.pos.z ? 0 : Math.PI) : (b.x > e.pos.x ? 1 : -1) * Math.PI / 2, dt * 7); if (e.type === 'bloater') { e.act = 'swell'; e.wind = .8; A.moan(.9 * G.vol(e.pos), G.pan(e.pos), .7, .8); } else if (e.cd <= 0 && !(e.wind > 0)) { e.wind = e.type === 'giant' ? .8 : .45; e.bw = 1; } };
  const bash = (E, e, dt) => { if (!e.bw) return false; if (!(e.wind > 0)) { e.bw = 0; return false; } e.wind -= dt; if (e.wind <= 0) { e.bw = 0; e.lunge = .24; e.cd = .8 + R() * .5; G.board.hit(e.tb, e.type === 'giant' ? 5 : .2); } return true; };
  const fin = (E, e, dt, climb) => { E.settle(e, dt, climb); e.climbs = climb || e.pos.y < W.ground(e.pos.x, e.pos.z, 0) - .15 ? .15 : Math.max(0, e.climbs - dt); };
  const stagger = (E, e, dt) => { if (e.stag > 0) { e.stag -= dt; E.settle(e, dt, 0); return true; } return false; };
  Z.zombie = function (e, dt, dx, dz, d, dy) { if (!stagger(this, e, dt)) fin(this, e, dt, base(this, e, dt, dx, dz, d, dy, 9)); };
  Z.runner = function (e, dt, dx, dz, d, dy) {
    if (stagger(this, e, dt)) return;
    if (e.leap > 0) { e.leap -= dt; const s = 9.5 * dt, nx = e.pos.x + e.ld[0] * s, nz = e.pos.z + e.ld[1] * s; const lb = W.shut(nx, nz); if (W.ground(nx, nz) - e.pos.y < .6 && Math.max(Math.abs(nx), Math.abs(nz)) < W.HALF - .5) { e.pos.x = nx; e.pos.z = nz; } else e.leap = 0; if (lb) { G.board.hit(lb, .4); e.lunge = .24; e.cd = 1.2; } if (d < 1.9 && Math.abs(dy) < 1.6 && W.reach(e.pos, P.pos)) { e.leap = 0; e.lunge = .24; e.cd = 1.3; G.hurt(12, e.pos, '奔屍撲擊'); if (!this.lu) { P.vel.x += dx / d * 5; P.vel.z += dz / d * 5; } } fin(this, e, dt, 0); return; }
    if (e.act === 'crouch') { e.wind -= dt; this.turn(e, Math.atan2(dx, dz), dt * 10); if (e.wind <= 0) { e.act = ''; e.wind = 0; e.leap = .46; e.ld = [Math.sin(e.yaw), Math.cos(e.yaw)]; e.cd = 2.6; } fin(this, e, dt, 0); return; }
    if (!e.crawl && d > 3.2 && d < 5.4 && Math.abs(dy) < .8 && e.cd <= 0 && e.climbs <= 0 && !e.bw && W.reach(e.pos, P.pos)) { e.act = 'crouch'; e.wind = .32; A.moan(.8 * G.vol(e.pos), G.pan(e.pos), 1.9, .4); return; }
    fin(this, e, dt, base(this, e, dt, dx, dz, d, dy, 9, .42));
  };
  Z.bloater = function (e, dt, dx, dz, d, dy) {
    if (e.act === 'swell') { e.wind -= dt; this.turn(e, Math.atan2(dx, dz), dt * 4); if ((e.bp = (e.bp || 0) - dt) <= 0) { e.bp = .14; e.flash = .06; A.play('click', .5 * G.vol(e.pos), .6, G.pan(e.pos)); } fin(this, e, dt, 0); if (e.wind <= 0) { e.bz = 1; /* 自己爆的也算數，才會炸到木板和旁邊的殭屍 */ G.co?.killed(e, 0, 1); this.gone(e); } return; }
    if (d < 2.6 && Math.abs(dy) < 1.8) { e.act = 'swell'; e.wind = .8; A.moan(.9 * G.vol(e.pos), G.pan(e.pos), .7, .8); return; } fin(this, e, dt, this.walk(e, dt, dx, dz, d, dy, e.v0 * G.spdMul * (H.rage > 0 ? 1.35 : 1)));
  };
  Z.howler = function (e, dt, dx, dz, d, dy, eye) {
    if (stagger(this, e, dt)) return; if ((e.see = (e.see || 0) - dt) <= 0) { e.see = .3; e.los = W.canSee(t1.set(e.pos.x, e.pos.y + 1.6, e.pos.z), eye); }
    if (e.act === 'scream') { if (!(e.wind > 0)) { e.act = ''; e.cd = 7; return; } e.wind -= dt; this.turn(e, Math.atan2(dx, dz), dt * 6); if (R() < dt * 14) G.fx.puff(this.world(e, [0, 1.62, .2], t1), .1, 1.4, .5, '#9fb8b4', .25, 0, .2); if (e.wind <= 0) { e.act = ''; e.cd = 13; H.call(e); } fin(this, e, dt, 0); return; }
    if (!e.crawl && d < 20 && d > 3 && e.los && e.cd <= 0 && e.climbs <= 0) { e.act = 'scream'; e.wind = 2.5; e.sc = 0; A.howl(G.vol(e.pos) * 1.1, G.pan(e.pos)); big('嚎屍吸氣了', '打牠，打斷嚎叫'); return; }
    if (e.los && d < 13 && d > 3 && !e.crawl) { this.turn(e, Math.atan2(dx, dz), dt * 5); const s = e.T.r * dt * 2.4 * e.side, nx = e.pos.x + dz / d * s, nz = e.pos.z - dx / d * s; if (Math.abs(W.ground(nx, nz) - e.pos.y) < .5) { e.pos.x = nx; e.pos.z = nz; } fin(this, e, dt, 0); return; } fin(this, e, dt, base(this, e, dt, dx, dz, d, dy, 10));
  };
  // 嘔屍：站在遠處拋酸水，落地留下一灘，踩著會扣血、走不快
  Z.spitter = function (e, dt, dx, dz, d, dy, eye) {
    if (stagger(this, e, dt)) { e.act = ''; return; } if ((e.see = (e.see || 0) - dt) <= 0) { e.see = .3; e.los = W.canSee(t1.set(e.pos.x, e.pos.y + 1.6, e.pos.z), eye); }
    if (e.act === 'spit') { e.wind -= dt; this.turn(e, Math.atan2(dx, dz), dt * 6); drool(this, e, dt);
      if (e.wind <= 0) { e.act = ''; e.wind = 0; e.lunge = 0; e.cd = (H.camp > 9 ? 2.6 : 4) + R(); const p = this.world(e, [0, 1.58, .22], new V()), l = this.lu ? 0 : .45, T = clamp(d / 13, .75, 1.5), g = 12, v = new V((dx + P.vel.x * l + (R() - .5) * 1.6) / T, 0, (dz + P.vel.z * l + (R() - .5) * 1.6) / T); v.y = (e.pos.y + dy + .1 - p.y) / T + g * T / 2; this.shoot(p, v, { r: .15, dmg: 9, g, boom: 1.6, by: '嘔屍' }); A.splat(.8 * G.vol(p), G.pan(p)); G.fx.spray(p, 10, 4, ACID, .08); }
      fin(this, e, dt, 0); return; }
    if (!e.crawl && e.los && d > 5.5 && d < 20 && e.cd <= 0 && e.climbs <= 0 && !e.bw) { e.act = 'spit'; e.wind = .95; retch(e); return; }
    if (!e.crawl && e.los && d > 5.5 && d < 14) { this.turn(e, Math.atan2(dx, dz), dt * 5); const s = 1.5 * dt * e.side, nx = e.pos.x + dz / d * s, nz = e.pos.z - dx / d * s; if (Math.abs(W.ground(nx, nz) - e.pos.y) < .5) { e.pos.x = nx; e.pos.z = nz; } else e.side *= -1; fin(this, e, dt, 0); return; }
    fin(this, e, dt, base(this, e, dt, dx, dz, d, dy, 9));
  };
  const ACID = '#a8e03c', retch = e => { A.moan(1 * G.vol(e.pos), G.pan(e.pos), .55, .8); }, drool = (E, e, dt) => { if (R() < dt * 22) G.fx.spray(E.world(e, [0, 1.5, .2], t1), 1, 1.4, ACID, .06, null, 9, .5); };
  // 攀屍：不繞路，牆直接爬過去；看得到人就蹲下來，跳過障礙撲到面前
  Z.climber = function (e, dt, dx, dz, d, dy, eye) {
    if (e.leap > 0) { e.leap -= dt; const nx = e.pos.x + e.lv[0] * dt, nz = e.pos.z + e.lv[1] * dt, g = W.ground(nx, nz); const lb = W.shut(nx, nz); if (lb) { G.board.hit(lb, .4); e.leap = 0; } else if (Math.max(Math.abs(nx), Math.abs(nz)) < W.HALF - .5 && (g < e.pos.y + .35 || g < 50 && g - e.pos.y < .9)) { e.pos.x = nx; e.pos.z = nz; } else e.leap = 0;
      if (d < 1.7 && Math.abs(dy) < 1.5 && W.reach(e.pos, P.pos)) { e.leap = 0; e.lunge = .24; e.cd = H.camp > 9 ? 3 : 4.5; G.hurt(13, e.pos, '攀屍撲擊'); if (!this.lu) { P.vel.x += dx / d * 5; P.vel.z += dz / d * 5; } } if (!(e.leap > 0)) { fin(this, e, dt, 0); return; } const f = W.ground(e.pos.x, e.pos.z, 0); e.climbs = 0; e.vy -= 20 * dt; e.pos.y = Math.max(f, e.pos.y + e.vy * dt); if (e.pos.y <= f + .01 && e.vy < 0) { e.leap = 0; e.vy = 0; } return; }
    if (stagger(this, e, dt)) { e.act = ''; return; } if ((e.see = (e.see || 0) - dt) <= 0) { e.see = .25; e.los = W.canSee(t1.set(e.pos.x, e.pos.y + 1.3, e.pos.z), eye); }
    if (e.act === 'crouch') { e.wind -= dt; this.turn(e, Math.atan2(dx, dz), dt * 10); fin(this, e, dt, 0); if (e.wind <= 0) { e.act = ''; e.wind = 0; const T = clamp(d / 10, .6, 1.05), k = Math.max(0, d - .9) / d / T; e.lt = e.leap = T + .25; e.lv = [dx * k, dz * k]; e.vy = Math.max(2.5, dy / T + 10 * T); e.pos.y += .06; e.cd = 3.6; A.moan(.9 * G.vol(e.pos), G.pan(e.pos), 2.2, .35); } return; }
    if (!e.crawl && e.los && d > 3.6 && d < 11 && dy < 6 && e.cd <= 0 && e.climbs <= 0 && !e.bw) { e.act = 'crouch'; e.wind = .55; A.moan(.9 * G.vol(e.pos), G.pan(e.pos), 1.7, .5); return; }
    // 直線走；卡住（一秒沒有靠近）就改走一般的路三秒
    if ((e.pt = (e.pt ?? 1) - dt) <= 0) { e.pt = 1; const q = Math.hypot(d, dy); if (!(e.flow > 0) && q > (e.pd ?? 99) - .5) e.flow = 3; e.pd = q; } e.flow = (e.flow || 0) - dt; e.over = !(e.flow > 0) && !e.crawl;
    fin(this, e, dt, base(this, e, dt, dx, dz, d, dy, 9, .4));
  };
  // 酸水灘
  const pudG = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), pudT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (let i = 0; i < 26; i++) { const a = R() * 6.3, l = R() * 40, r = 8 + R() * 18, q = x.createRadialGradient(64 + Math.cos(a) * l, 64 + Math.sin(a) * l, 0, 64 + Math.cos(a) * l, 64 + Math.sin(a) * l, r); q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(.7, 'rgba(255,255,255,.4)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); } return new THREE.CanvasTexture(c); })(), pool = [];
  H.puddle = p => { const y = W.ground(p.x, p.z, -9); if (y < G.water || y > 40) return; if (puds.length > 9) drain(0); const m = pool.pop() || new THREE.Mesh(pudG, new THREE.MeshBasicMaterial({ map: pudT, color: '#86b52e', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(p.x, y + .03, p.z); m.rotation.y = R() * 6; m.visible = true; scene.add(m); puds.push({ m, p: m.position, t: 5, r: 1.75 }); };
  const drain = i => { const q = puds.splice(i, 1)[0]; scene.remove(q.m); pool.push(q.m); }; H.puds = () => puds; let acidT = 0;
  const pools = dt => { let on = false; for (let i = puds.length - 1; i >= 0; i--) { const q = puds[i]; if ((q.t -= dt) <= 0) { drain(i); continue; } q.m.scale.setScalar(q.r * Math.min(1, (5 - q.t) * 5 + .3)); q.m.material.opacity = Math.min(.62, q.t); if (R() < dt * 5) G.fx.spray(t1.set(q.p.x + (R() - .5) * 2, q.p.y + .05, q.p.z + (R() - .5) * 2), 1, 1, ACID, .05); if (!P.down && Math.abs(P.pos.y - q.p.y) < .6 && Math.hypot(P.pos.x - q.p.x, P.pos.z - q.p.z) < q.r) on = true; } acidT -= dt; if (on) { H.slow = Math.min(H.slow, .62); if (acidT <= 0) { acidT = .5; G.hurt(3, null, '嘔屍的酸水'); } } };
  Z.giant = function (e, dt, dx, dz, d, dy) {
    if (bash(this, e, dt)) { e.lunge = Math.max(0, (e.lunge || 0) - dt); fin(this, e, dt, 0); return; } e.lunge = Math.max(0, (e.lunge || 0) - dt); const st = Math.floor(e.w / Math.PI); if (e.sp > .8 && st !== e.stp) { e.stp = st; A.play('hit2', .7 * G.vol(e.pos), .42, G.pan(e.pos)); if (d < 16) G.shake(.13); }
    if (e.act === 'roar') { e.wind -= dt; this.turn(e, Math.atan2(dx, dz), dt * 5); if (R() < dt * 20) G.fx.spray(this.world(e, [0, 1.65, .16], t1), 1, 2, CORAL, .08); if (e.wind <= 0) { e.act = 'dash'; e.wind = 0; e.dt = 1.15; e.ld = [Math.sin(e.yaw), Math.cos(e.yaw)]; e.done = 0; A.play('thrust', .9, .6, G.pan(e.pos), .4); } fin(this, e, dt, 0); return; }
    if (e.act === 'dash') { e.dt -= dt; const s = 12.5 * dt, nx = e.pos.x + e.ld[0] * s, nz = e.pos.z + e.ld[1] * s, db = W.shut(nx, nz); if (db) { G.board.hit(db, 5); G.shake(.5); } if (W.ground(nx, nz) - e.pos.y < .7 && Math.max(Math.abs(nx), Math.abs(nz)) < W.HALF - 1) { e.pos.x = nx; e.pos.z = nz; } else { e.dt = 0; e.cd = 3.4; e.stun = 1.6; G.shake(.7); A.play('bigboom', .8 * G.vol(e.pos), 1.1, G.pan(e.pos)); G.fx.spray(this.center(e, t1), 20, 7, '#ffd9a0', .06); }
      for (const x of [...this.list]) if (x !== e && x.T.inst && x.type !== 'giant' && Math.hypot(x.pos.x - e.pos.x, x.pos.z - e.pos.z) < 1.7 && Math.abs(x.pos.y - e.pos.y) < 1.5) { x.big = true; G.co?.killed(x, 0, 1); this.gone(x); }
      if (!e.done && d < 2.9 && Math.abs(dy) < 2.4) { e.done = 1; G.hurt(24, e.pos, '沉鐘衝撞'); if (!this.lu) { P.vel.x += dx / d * 14; P.vel.z += dz / d * 14; P.vel.y = 6; P.ground = false; } } if (e.dt <= 0) { e.act = ''; e.cd = Math.max(e.cd, 2.2); } fin(this, e, dt, 0); return; }
    if (e.wind > 0) { e.wind -= dt; this.turn(e, Math.atan2(dx, dz), dt * (e.wind > .3 ? 5 : 0)); if (e.wind <= 0) { const x = e.pos.x + Math.sin(e.yaw) * 2.3, z = e.pos.z + Math.cos(e.yaw) * 2.3; e.lunge = .35; e.cd = 1.7; G.shake(.7 * G.vol(e.pos)); A.play('bigboom', .8 * G.vol(e.pos), .95, G.pan(e.pos)); G.fx.spray(t1.set(x, e.pos.y + .2, z), 24, 7, '#c9b79a', .11); if (Math.hypot(P.pos.x - x, P.pos.z - z) < 2.7 && Math.abs(dy) < 1.7 && P.pos.y - e.pos.y < 1.1) { G.hurt(26, e.pos, '沉鐘的船錨'); if (!this.lu) { P.vel.x += dx / d * 9; P.vel.z += dz / d * 9; P.vel.y = 5; P.ground = false; } } } fin(this, e, dt, 0); return; }
    if (d < 3.7 && Math.abs(dy) < 1.7 && W.reach(e.pos, P.pos)) { this.turn(e, Math.atan2(dx, dz), dt * 5); if (e.cd <= 0) { e.wind = .85; G.fx.ring(e.pos.x + dx / d * 2.3, e.pos.z + dz / d * 2.3, 2.7, .85); A.tone(120, 60, .5, .3 * G.vol(e.pos), 'sawtooth'); } fin(this, e, dt, 0); return; }
    if (d > 7 && d < 20 && Math.abs(dy) < .8 && e.cd <= 0 && !(e.wind > 0) && W.canSee(this.center(e, t1), t2.set(P.pos.x, P.pos.y + 1.2, P.pos.z))) { e.act = 'roar'; e.wind = 1.1; A.bell(1); return; }
    fin(this, e, dt, this.walk(e, dt, dx, dz, d, dy, e.v0 * G.spdMul));
  };

  // ── 出怪：平常三三兩兩，隔一陣子從一側整群湧上來 ──
  const co = () => G.co?.on ? G.co : null, nx = () => co() ? Math.min(3, G.co.count() - 1) : 0, MANY = [1, 1.8, 2.6, 3.4], CAP = () => co() ? G.co.crowd(30) : TOUCH ? 16 : G.cfg.gfx ? 38 : 30, alive = () => G.en.list.length;
  const pickT = (w, surge) => { const r = R(), run = w < 2 ? 0 : Math.min(.42, .10 + w * .035); return r < run ? 'runner' : 'zombie'; };
  const put = (t, side, spread) => { const [x, z, y] = G.entry(side, side ? spread : 58, side ? H.off_ : 0, 11), e = G.en.spawn(t, x, z, y); G.fx.spray(t1.set(x, Math.max(G.water, y + (G.mp.near ? 1.9 : .6)), z), 6, 4, '#bfe4dc', .09); return e; };
  const seen = (k, a, b) => { if (tipd[k]) return; tipd[k] = 1; big(a, b); };
  H.arrive = t => { if (intro[t]) seen(t, ...intro[t]); if (t === 'giant') { A.bell(3); G.shake(.3); } };
  const intro = { spitter: ['嘔屍', '在遠處吐酸水，別踩地上綠色那灘'], climber: ['攀屍', '會爬牆、會跳過障礙，別站在同一處'], runner: ['奔屍', '會跑、會撲，優先打'], bloater: ['脹屍', '靠近會炸，在屍群裡打爆牠'], howler: ['嚎屍', '嚎叫會引來更多，快打斷'], giant: ['沉鐘上岸了', '打正面圓窗，或繞到背後打氣瓶'] };
  H.build = w => { // 每波的安排：散步、湧入、散步、湧入……
    const m = MANY[nx()], df = [.8, 1, 1.12][G.cfg.diff] * m * G.wk.num, sN = w < 2 ? 1 : w < 5 ? 2 : 3, sz = Math.round((11 + Math.min(w, 14) * 2.6) * df), tr = Math.round((10 + w * 2.6) * df / sN), L = [], sp = [];
    for (let i = 0; i < (w < 3 ? 0 : Math.round((1 + (w - 3 >> 1)) * m)); i++) sp.push('bloater'); for (let i = 0; i < (w < 4 ? 0 : 1 + (w > 6 ? 1 : 0) + (nx() > 1 ? 1 : 0)); i++) sp.push('howler'); for (let i = 0; i < (w < 3 ? 0 : Math.round((w < 5 ? 1 : w < 8 ? 2 : 3) * m)); i++) sp.push('spitter'); for (let i = 0; i < (w < 6 ? 0 : Math.round((w < 8 ? 2 : 3) * m)); i++) sp.push('climber'); if (G.wk.z && w > 1) for (let i = 0; i < 1 + (w - 2) / 3 | 0; i++) sp.push(G.wk.z); /* 本週規則：第二波起另外多幾隻 */ const g = w === 5 ? 1 : w === LAST ? 2 : w > LAST && w % 2 ? 1 + (w > 11 ? 1 : 0) : 0; let last = -1;
    for (let i = 0; i < sN; i++) { const S = G.sides(); let s; do s = R() * S.length | 0; while (s === last && S.length > 1); last = s; L.push({ k: 't', n: tr, sp: [] }, { k: 's', n: sz, side: S[s], sp: [] }); } sp.forEach((t, i) => L[(i * 2 + 1) % L.length].sp.push(t)); { const x = sp.filter(t => t === 'spitter' || t === 'climber').length; for (let i = 0; i < x * 2; i++) { const q = L[(i * 2 + 1) % L.length]; if (q.n > 6) q.n--; } } /* 多了難纏的，一般的就少一點 */ if (g) { L[L.length - 1].sp.push('giant'); if (g > 1) L[1].sp.push('giant'); } H.total = L.reduce((a, p) => a + p.n + p.sp.length, 0); return L; };
  H.left_ = () => plan.reduce((a, p) => a + p.n + p.sp.length, 0) + (ph ? ph.n + ph.sp.length : 0) + alive();
  // 房主換人時，把剩下的份量重新排成三批
  H.queue = () => { const L = ph ? [ph, ...plan] : plan, c = t => L.reduce((a, p) => a + p.sp.filter(x => x === t).length, 0); return [L.reduce((a, p) => a + p.n, 0), c('bloater'), c('howler'), c('giant'), c('spitter'), c('climber')]; };
  H.restore = q => { const n = Math.max(0, +q[0] || 0), sp = [['bloater', q[1]], ['howler', q[2]], ['giant', q[3]], ['spitter', q[4]], ['climber', q[5]]].flatMap(([t, c]) => Array(Math.min(20, Math.max(0, +c || 0))).fill(t)); plan = []; ph = null; if (!n && !sp.length) return; for (let i = 0; i < 3; i++) plan.push({ k: 's', n: i < 2 ? Math.floor(n / 3) : n - 2 * Math.floor(n / 3), side: pickS(), sp: sp.filter((_, j) => j % 3 === i) }); };
  // 連線事件：z 雷擊、l 嚎叫、m 屍潮方向、i 嚎叫被打斷
  H.event = (k, a, b, c) => { if (k === 'z') H.strike(true); else if (k === 'l') { const e = { pos: { x: clamp(+a || 0, -W.HALF - 8, W.HALF + 8), z: clamp(+b || 0, -W.HALF - 8, W.HALF + 8) } }; H.call(e, true); } else if (k === 'm') wave_(G.sides()[clamp(a | 0, 0, G.sides().length - 1)], clamp(+b || 0, -12, 12), !!c); else if (k === 'i') big('嚎叫被打斷'); };
  H.call = (e, far) => { H.rage = 8; big('嚎叫引來了更多', '牠們會狂奔 8 秒'); G.shake(.3); if (co() && !far) G.co.ev('l', Math.round(e.pos.x), Math.round(e.pos.z)); if (co() && !G.co.host) return; const n = Math.round((7 + Math.min(8, G.wave)) * (1 + nx() * .4)), s = G.sides().reduce((b, q) => q[1] * e.pos.x + q[2] * e.pos.z > b[1] * e.pos.x + b[2] * e.pos.z ? q : b); H.total += n; plan.unshift({ k: 's', n, side: s, sp: [], fast: 1 }); if (ph) plan.splice(1, 0, ph); ph = null; };
  const wave_ = (s, off, fast) => { H.off_ = off; const h = W.HALF - 2, q = s[3], p = q ? new V((q[0] + q[2]) / 2, Math.max(q[4], 0) + 2.4, (q[1] + q[3]) / 2) : G.mp.near ? new V(clamp(P.pos.x + s[1] * 22, -h, h), 2.4, clamp(P.pos.z + s[2] * 22, -h, h)) : new V(s[1] ? s[1] * h : off, 2.4, s[2] ? s[2] * h : off); H.marks.push({ p, l: '屍潮', t: 9 }); if (!fast) { big('屍潮來了', `${s[0]}側湧上來`); A.horn(.55); A.howl(.35, G.pan(p)); } H.side = s[0]; };
  const direct = dt => {
    if (!ph) { if (!plan.length) { if (!alive()) done(); return; } const q = plan[0]; if (q.k === 's' && !q.fast && alive() > 10 + nx() * 9) return; ph = plan.shift(); ph.t = ph.k === 's' ? (ph.fast ? .8 : 3.6) : 1; if (ph.k === 's') { const o = Math.round((R() - .5) * 240) / 10; wave_(ph.side, o, ph.fast); co()?.ev('m', G.sides().indexOf(ph.side), o, ph.fast ? 1 : 0); } }
    if ((ph.t -= dt) > 0 || alive() >= CAP()) return; if (ph.sp.length && (ph.n < 6 || R() < .12)) { const t = ph.sp.shift(), e = put(t, ph.side, 8); co()?.assign(e); seen(t, ...intro[t]); if (t === 'giant') { A.bell(3); G.shake(.3); } ph.t = .4; return; }
    if (ph.n > 0) { ph.n--; const t = pickT(G.wave, ph.k === 's'); const e = put(ph.fast ? 'zombie' : t, ph.side, 13); if (ph.k === 's' && e.v0 < 3) e.v0 = Math.min(4.4, e.v0 + 1.1 + G.wave * .06); co()?.assign(e); if (t === 'runner') seen(t, ...intro[t]); ph.t = (ph.k === 's' ? .13 : ph.n % 4 ? .3 : Math.max(.9, 2.3 - G.wave * .16)) / (1 + nx() * .85); }
    if (ph.n <= 0 && !ph.sp.length) ph = null;
  };

  // ── 一波的開始與結束 ──
  H.begin = bd => { G_ = G; G.board.reset(bd); H.on = true; H.dirty = true; H.camp = 0; campP = null; while (puds.length) drain(0); tipd = {}; plan = []; ph = null; corpses = []; H.marks = []; H.rage = 0; NT().lights(true); const s = SKY[Math.min(LAST - 1, G.wave)]; NT().sky(s[0], s[1], .05, true); H.next(); };
  H.off = () => { if (H.on || corpses.length) H.dirty = true; H.on = false; while (puds.length) drain(0); H.torch = 0; H.slow = 1; plan = []; ph = null; corpses = []; H.marks = []; };
  H.next = () => {
    G.goal.wave(); G.wave++; const w = G.wave; G.state = 'play'; G.board.wave(); api.show(null); api.save(); plan = H.build(w); ph = null; H.rage = 0; const s = SKY[w > LAST ? 2 + w % 4 : w - 1]; NT().sky(s[0], s[1], .03); G.pumps.forEach(p => { p.used = false; }); SY().prep = w === 1 ? 0 : 20; if (SY().prep) big('整備 20 秒', G.place ? `${CLOCK(w)}，去強化、補木板` : `${CLOCK(w)}，去強化或換槍`); else big(G.mp.name || '屍潮', '撐過八波，天就亮了'); if (w === 1 && G.place) G.later(4.5, () => { if (H.on && G.wave === 1) G.say('小滿', '門窗旁邊有木板，靠近按住使用鍵就能釘上。牠們要花時間才打得破，您可以從縫隙開槍。', 8); }); SY().salvage(); A.play('ok', .6); if (G.wk.i) G.later(w === 1 ? 5 : 3, () => { if (H.on && G.wave === w && G.state === 'play') big(`本週規則：${G.wk.n}`, G.wk.d + (w > 1 ? `，${TYPE[G.wk.z].name}也比較多` : '')); });
    (TALK[w - 1] || ['太陽下山，牠們又來了。羅盤，看你能撐多久。']).forEach((l, i) => G.later(2.5 + i * 8, () => { if (G.wave === w && G.state === 'play' && H.on) G.say('小滿', l, 7); }));
  };
  H.go = () => { big(`第 ${G.wave} 波`, G.wave === LAST ? '天亮前的最後一波' : CLOCK(G.wave)); };
  // 隊友那邊的殭屍：動作代號換回姿勢；大範圍的攻擊照樣打得到我
  H.net = (e, a, ACT) => { const t = ACT[a & 7] || '', was = e.act; if (a & 8 && !e.crawl) cripple(e); if (a & 16) e.stag = Math.max(e.stag, .15); if (t === 'leap') { e.act = ''; e.leap = .2; return; } if (t === was) return; e.act = t; if (t === 'scream') { A.howl(G.vol(e.pos) * 1.1, G.pan(e.pos)); big('嚎屍吸氣了', '打牠，打斷嚎叫'); } else if (t === 'roar') { A.bell(1); e.done = 0; } else if (t === 'swell') A.moan(.9 * G.vol(e.pos), G.pan(e.pos), .7, .8); else if (t === 'spit') retch(e); else if (t === 'crouch' && e.type === 'climber') A.moan(.9 * G.vol(e.pos), G.pan(e.pos), 1.7, .5); else if (t === 'dash') { e.done = 0; A.play('thrust', .9 * G.vol(e.pos), .6, G.pan(e.pos), .4); } };
  H.puppet = (e, dt, fired) => {
    e.stag = Math.max(0, e.stag - dt); e.leap = Math.max(0, e.leap - dt); const vy = (e.pos.y - (e.ly ?? e.pos.y)) / Math.max(dt, .001); e.ly = e.pos.y; e.climbs = vy > 1 && vy < 9 ? .15 : Math.max(0, e.climbs - dt);
    if (e.act === 'swell' && (e.bp = (e.bp || 0) - dt) <= 0) { e.bp = .14; e.flash = .06; A.play('click', .5 * G.vol(e.pos), .6, G.pan(e.pos)); } if (e.act === 'spit') drool(G.en, e, dt); if (e.type !== 'giant') return; const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1, dy = P.pos.y - e.pos.y;
    if (e.act === 'dash' && !e.done && d < 2.6 && Math.abs(dy) < 2.4) { e.done = 1; G.hurt(24, e.pos, '沉鐘衝撞'); P.vel.x += dx / d * 14; P.vel.z += dz / d * 14; P.vel.y = 6; P.ground = false; }
    if (fired && !e.act) { const x = e.pos.x + Math.sin(e.yaw) * 2.3, z = e.pos.z + Math.cos(e.yaw) * 2.3; G.shake(.7 * G.vol(e.pos)); A.play('bigboom', .8 * G.vol(e.pos), .95, G.pan(e.pos)); G.fx.spray(t1.set(x, e.pos.y + .2, z), 24, 7, '#c9b79a', .11); if (Math.hypot(P.pos.x - x, P.pos.z - z) < 2.7 && Math.abs(dy) < 1.7 && P.pos.y - e.pos.y < 1.1) { G.hurt(26, e.pos, '沉鐘的船錨'); P.vel.x += dx / d * 9; P.vel.z += dz / d * 9; P.vel.y = 5; P.ground = false; } }
  };
  const done = H.done = () => { G.goal.cleared(); co()?.clear(); const w = G.wave, S = SY(); G.score += 250 * w; big(G.mp.quiet, `+${250 * w}`); A.play('ok', .8, .8); S.gain(80 + 20 * w); S.addXp(120 + 60 * w); G.state = 'clear'; A.music.level = 1; if (w === LAST) { NT().sky(0, 0, .25); A.bell(3); G.later(1.5, () => big('天亮了', '牠們一個接一個走回海裡')); } G.later(w === LAST ? 5 : 2.4, () => { if (G.state === 'clear' && G.wave === w && H.on) w === LAST ? api.end(true) : api.offer(); }); };
  H.update = dt => {
    H.rage = Math.max(0, H.rage - dt); H.marks = H.marks.filter(m => (m.t -= dt) > 0); att = 0; let n = 0; for (const e of G.en.list) { if (e.wind > 0 && !e.act && !e.net && !e.bw) att++; if (!e.crawl && Math.abs(e.pos.y - P.pos.y) < 1.4 && Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) < 1.9) n++; } H.slow = P.ground ? Math.max(.55, 1 - Math.max(0, n - 1) * .12) : 1; pools(dt); if (!campP || campP.distanceTo(P.pos) > 5.5) { campP = P.pos.clone(); H.camp = 0; } else H.camp += dt; /* 同一個地方待多久 */
    if ((moanT -= dt) <= 0 && alive()) { moanT = .35 + R() * 1.5 / Math.min(4, 1 + alive() / 10); const e = G.en.list[R() * alive() | 0]; if (e.T.inst && e.type !== 'giant') A.moan(.55 * G.vol(e.pos), G.pan(e.pos), e.type === 'runner' ? 1.5 : e.type === 'bloater' ? .7 : .85 + e.sd[0] * .4, .9 + R() * .8); }
    if (!SY().prep && (!co() || G.co.host)) direct(dt);
  };
  H.hud = set => { const n = co() ? G.co.left() : H.left_(), pr = SY().prep; set('wv', `第 ${G.wave} 波`); set('tt', CLOCK(G.wave)); set('lf', pr > 0 ? `整備 ${Math.ceil(pr)} 秒${TOUCH ? '' : `，按 ${G.kt('KeyB')} 提早開始`}` : G.state === 'clear' ? '' : `剩 ${n} 隻`); if (!co() || G.state === 'play') set('ob', pr > 0 || G.state !== 'play' ? '' : ph?.k === 's' || H.marks.length ? `屍潮從${ph?.side?.[0] || H.side}側湧上來` : H.rage > 0 ? '牠們在狂奔' : ''); $('prb').style.width = n / Math.max(1, H.total) * 100 + '%'; };
  H.LAST = LAST; H.info = () => ({ plan: plan.map(p => p.k + p.n + p.sp), ph: ph && ph.k + ph.n, alive: alive(), corpses: corpses.length, rage: H.rage }); H.put = put; H.corpses = () => corpses; H.skipTo = () => { plan = []; ph = null; G.en.clear(); };
  return H;
}
