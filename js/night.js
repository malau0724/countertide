// 守燈：五更的劇情模式。一盞燈，照甲板讓機械變脆弱、還能回電；照長庚號帶它避開暗礁，但會耗電
import * as THREE from 'three';
import * as W from './world.js';
import * as A from './audio.js';
import { CORAL, MINT } from './enemies.js';
const V = THREE.Vector3, R = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, E = W.ENV, t1 = new V(), t2 = new V(), WARM = new THREE.Color(2.2, 1.7, 1.0), ICE = new THREE.Color(1.2, 1.9, 3);
const NUM = '初二三四五';
// 每一更：名稱、目標、難度對應的波數、天色 [夜, 暴風]、出怪權重與間隔
const WATCH = [
  { t: '點燈', d: '啟動三台發電機', wave: 2, env: [.80, .10], w: { pincer: 10, lantern: 2 }, gap: 2.2, horde: 5 },
  { t: '引航', d: '用燈照著長庚號，累計 45 秒', wave: 3, env: [1, .35], w: { pincer: 10, lantern: 3, roller: 2, hook: 1.2 }, gap: 1.35, horde: 8, sleep: 1 },
  { t: '搬運', d: '把 4 支訊號電芯搬回燈塔', wave: 5, env: [1, .70], w: { pincer: 10, lantern: 3, roller: 3, hook: 1.5, tender: 1, sluice: .8 }, gap: 1.3, horde: 8, sleep: 2 },
  { t: '斷纜', d: '用燈照住疏浚母機，打斷牠的鋼纜', wave: 6, env: [1, .90], w: { pincer: 10, lantern: 3, hook: 1.2, roller: 2 }, gap: 1.8, horde: 6 },
  { t: '護航', d: '燈照著長庚號，它才敢通過暗礁', wave: 8, env: [1, 1], w: { pincer: 10, lantern: 3, roller: 3, hook: 1.6, tender: 1, sluice: 1, spotter: 1 }, gap: 1.05, horde: 10, sleep: 1 },
];
const LIM = { sluice: 2, tender: 1, spotter: 1, hook: 2, roller: 3 };
const PATH = [[60, 420], [35, 330], [14, 240], [-20, 170], [-60, 126], [-108, 150], [-135, 260]]; // 船的方位角與距離；最後兩點是通過暗礁之後
const REEF = [42, -74], NEED = 45, PASS = 90;
const SAY = [
  [['小滿', '羅盤，風暴提早到了。外海有一艘貨輪「長庚號」，船上三百一十二人，雷達全壞，正往暗礁漂。', 9], ['小滿', '只有燈塔能替它指路，可是滿月把電切斷了。去啟動三台發電機，站在旁邊就會轉起來。', 9]],
  [['小滿', '把燈對準長庚號，它才知道往哪裡轉舵。可是照得越遠越耗電，甲板也會變暗。', 8], ['小滿', '暗處的機械外殼是鎖死的，很難打穿。沒電就把燈拉回甲板，在光裡擊毀牠們就能回電。', 8], ['小滿', '對了，有台大傢伙在甲板上睡著了。別拿燈照牠，也別靠近。', 7], ['滿月', '守燈人，您的光會把他們引到這裡來。這裡只有暗礁。', 7]],
  [['小滿', '發電機快撐不住了。下層有四支訊號電芯，一次搬一支，送回燈塔腳下。', 8], ['小滿', '潮水隔一陣子就會漲上來，聽到警報先往高處走。', 6], ['滿月', '海水蓋住暗礁，船就碰不到它。所以我不讓潮水退。這樣有什麼不對？', 8]],
  [['阿蘅', '船尾被什麼東西拉住了！主機全速也動不了！', 6], ['小滿', '是疏浚母機，牠用鋼纜勾住長庚號！把燈打在牠身上，外殼會鬆開，再打亮著的地方。', 8]],
  [['小滿', '最後一段了。長庚號要從暗礁旁邊擦過去，有光它才敢走。', 7], ['阿蘅', '我們什麼都看不見，只看得見您那盞燈。', 6], ['滿月', '停下來。上一次燈熄掉的時候，我聽見他們沉下去的聲音。', 8]],
];
const LOGS = [
  [[17, 3.5, 16], '沈夜的日誌（一）', '十一月三日。今晚熄燈十一分鐘。保險絲燒斷，我一個人換，手一直在抖。\n燈再亮起來的時候，海面上已經沒有船了。\n「啟明號」，船上四十七人。'],
  [[28.2, 2, -23.4], '沈夜的日誌（二）', '我教了滿月一條規則：不要讓任何東西再沉在這裡。\n它問我，怎樣才算「這裡」。我說，暗礁以內。\n它想了很久，說它明白了。'],
  [[12, 5, 20.7], '沈夜的日誌（三）', '我現在才懂它明白了什麼。水夠高，暗礁就碰不到船，所以它不肯讓潮水退。\n我該告訴它的是：燈亮著就夠了。\n傍晚的長庚，清晨的啟明，是同一顆星。守得到天亮，它就會再出來。'],
];
const SUP = [ // 圖示、名稱、電力、冷卻、說明；面板打開後按 1～5 呼叫
  { id: 'pod', n: '補給艙', p: 25, cd: 45, d: '補滿彈藥與浮標，生命 +60' }, { id: 'flare', n: '照明彈', p: 15, cd: 14, d: '第二個光區，25 秒' }, { id: 'sentry', n: '哨戒砲塔', p: 35, cd: 40, d: '自動射擊 30 秒' },
  { id: 'shell', n: '岸防砲擊', p: 45, cd: 40, d: '五發重砲，會傷到自己' }, { id: 'bolt', n: '引雷', p: 60, cd: 60, d: '雷擊甲板上所有敵人', at: 3 }];
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };

export function makeNight(G, api) {
  const { P, store, big, $, scene, cam, sun, hemi, vhemi, vs, renderer, TOUCH } = api, SY = () => api.sys(), kit = G.kit;
  const ally = (...a) => { G.sup = 1; G.en.damage(...a); G.sup = 0; }; // 支援造成的傷害：不充能、不吃聲納加成
  const N = G.night = { on: false, w: 0, pw: 60, drift: 0, logs: [], obj: { t: '', k: 0 }, marks: [], s: 0, env: { n: 0, s: 0, tn: 0, ts: 0, r: .1 } };
  // ── 場景物件 ──
  const shipM = W.kitMat(api.tex, { glow: 3.4 }), ship = G.models.s_ship, reef = G.models.s_reef; ship.traverse(o => { if (o.isMesh) { o.material = shipM; o.frustumCulled = false; } }); reef.traverse(o => { if (o.isMesh) o.material = kit; }); reef.position.set(REEF[0], -4.4, REEF[1]); reef.rotation.y = .7; ship.visible = reef.visible = false; scene.add(ship, reef);
  const yoke = G.lampO.getObjectByName('yoke'), head = G.lampO.getObjectByName('head'), lens = new THREE.Sprite(new THREE.SpriteMaterial({ map: api.glow, color: new THREE.Color(5, 4.2, 2.8), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); lens.visible = false; scene.add(lens);
  const spot = new THREE.SpotLight('#ffe9bf', 0, 0, .3, .45, 2); spot.castShadow = !TOUCH; spot.shadow.mapSize.setScalar(1024); spot.shadow.bias = -.0012; spot.shadow.normalBias = .06; spot.shadow.camera.near = 2;
  const torch = new THREE.SpotLight('#dfe9ff', 0, 34, .46, .9, 1.6), flareL = new THREE.PointLight('#ffb478', 0, 26, 1.5); scene.add(spot, spot.target, torch, torch.target, flareL);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).rotateX(Math.PI / 2).translate(0, 0, .5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { L: { value: 40 }, r: { value: 8 }, k: { value: 0 }, t: E.wt, far: { value: 0 } },
    vertexShader: 'uniform float L,r;varying vec3 n,v;varying float u;varying vec3 w;void main(){u=position.z;float q=mix(.62,r,u);vec3 p=vec3(position.xy*q,u*L);vec4 m=modelViewMatrix*vec4(p,1.);n=normalMatrix*vec3(position.xy,-(r-.62)/L);v=-m.xyz;w=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*m;}',
    fragmentShader: `uniform float k,t,r,L,far;varying vec3 n,v,w;varying float u;${W.NOISE}void main(){float f=abs(dot(normalize(n),normalize(v)));f=pow(f,2.4);float d=u*L,a=f*(.55/(1.+d*.05)+.05)*(1.-smoothstep(.72,1.,u)*mix(1.,.6,far));a*=.70+.6*fb(vec2(w.x+w.z,w.y)*.35+t*vec2(.5,.9));a*=smoothstep(.5,5.,length(v));gl_FragColor=vec4(vec3(1.,.88,.66)*a*k,1.);
    #include <colorspace_fragment>
    }` })); cone.frustumCulled = false; cone.renderOrder = 3; cone.visible = false; scene.add(cone);
  // 雨：頂點著色器在鏡頭周圍循環，光束裡的雨會變亮
  const RN = TOUCH ? 900 : 2600, rg = new THREE.BufferGeometry(), rp = new Float32Array(RN * 6), re = new Float32Array(RN * 2); for (let i = 0; i < RN; i++) { const x = R() * 36, y = R() * 22, z = R() * 36; rp.set([x, y, z, x, y, z], i * 6); re[i * 2 + 1] = 1; } rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('e', new THREE.BufferAttribute(re, 1));
  const rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new V() }, t: E.wt, k: { value: 0 }, wd: { value: 0 }, fl: E.fl, lamp: E.lamp, lo: { value: new V() } },
    vertexShader: `attribute float e;uniform vec3 c,lo;uniform float t,wd,k,fl;uniform vec4 lamp;varying float a;void main(){vec3 vel=vec3(-6.*wd-1.,-21.,-4.*wd),q=position+vel*t;q=mod(q-c+18.,vec3(36.,22.,36.))-vec3(18.,9.,18.)+c;vec3 p=q-vel*.030*e*(.7+wd*.5);
      vec3 ax=vec3(lamp.x,0.,lamp.y)-lo;float L=length(ax);ax/=L;vec3 d=q-lo;float s=dot(d,ax),rr=length(d-ax*s),R0=mix(.6,lamp.z,clamp(s/L,0.,1.));float b=smoothstep(R0,R0*.6,rr)*step(0.,s)*step(s,L+3.)*lamp.w;float dist=length(q-c);a=(.050+fl*.35+b*.55)*k*smoothstep(18.,9.,dist)*smoothstep(.8,3.,dist);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(vec3(.72,.84,1.)*a,1.);}' })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  N.rain = rain; const lights = N.lights = on => { N.lit = on; spot.visible = torch.visible = flareL.visible = on; }; lights(false);
  const fuses = [], logO = LOGS.map(([p]) => { const o = G.models.s_log.clone(true); o.scale.setScalar(1.7); o.position.set(...p); o.visible = false; scene.add(o); return o; }), logB = LOGS.map(([p]) => { const b = SY().beam(p[0], p[1], p[2], '#ffcf8a', .55); b.scale.y = .22; b.visible = false; return b; });
  const pods = [], flares = [], strikes = [];
  const clearSup = () => { G.arms?.clear(); for (const L of [pods, flares]) { L.forEach(o => { scene.remove(o.o); }); L.length = 0; } for (const s of strikes) s.dead = 1; strikes.length = 0; flareL.intensity = 0; fuses.forEach(f => { scene.remove(f.o); scene.remove(f.b); }); fuses.length = 0; };

  // ── 天色 ──
  const cDay = new THREE.Color('#ffd3a0'), cMoon = new THREE.Color('#8fb4ea'), hA = new THREE.Color('#bcd6e2'), hB = new THREE.Color('#5d7f9c'), gA = new THREE.Color('#7d7262'), gB = new THREE.Color('#252c30'), fA = new THREE.Color(.80, .78, .68), fB = new THREE.Color(.030, .044, .056), vA = new THREE.Color('#ffdcb0'), vB = new THREE.Color('#a9c4ea');
  N.sky = (n, s, r = .1, now) => { const e = N.env; e.tn = n; e.ts = s; e.r = r; if (now) { e.n = n; e.s = s; } };
  let flT = 6, flash = 0, seen = -1, inn = 0; const ceil = W.ceil; // inn：鏡頭在屋頂下，不下雨
  N.lightning = (near = 0) => { flash = near ? 1.25 : .7 + R() * .4; A.thunder(near ? 1 : .35 + R() * .4, near ? .05 : .5 + R() * 1.6); };
  const weather = dt => {
    const e = N.env; e.n += clamp(e.tn - e.n, -e.r * dt, e.r * dt); e.s += clamp(e.ts - e.s, -e.r * dt, e.r * dt); const n = e.n, s = e.s; if (s > .3 && n > .5 && (flT -= dt) <= 0) { flT = 5 + R() * 14 * (1.3 - s); N.lightning(); }
    flash = Math.max(0, flash - dt * 2.6); const fl = flash > 0 ? flash * (.55 + .45 * Math.sin(G.time * 47)) : 0, fk = G.wk?.fog || 0, key = n * 7 + s * 13 + fl * 3 + fk * 1e4; E.wt.value = G.time % 2000; E.fl.value = Math.max(0, fl); if (key === seen) return; seen = key;
    E.nite.value = n; E.storm.value = s; E.wet.value = clamp(s * 1.7, 0, 1); E.amp.value = 1 + s * 1.5; const d = (1 - n) ** 1.6;
    sun.color.copy(cDay).lerp(cMoon, Math.min(1, n * 1.5)); sun.intensity = 5.2 * d + n * (1.35 - .55 * s) + fl * 7; hemi.color.copy(hA).lerp(hB, n); hemi.groundColor.copy(gA).lerp(gB, n); hemi.intensity = mix(1, .95, n) + fl * 1.4; scene.fog.color.copy(fA).lerp(fB, Math.min(1, n * 1.15)); scene.fog.color.r += fl * .05; scene.fog.color.g += fl * .07; scene.fog.color.b += fl * .11; scene.fog.density = .0019 + n * .0012 + s * .0011 + fk; W.ENV.mist.value.set(scene.fog.color.r, scene.fog.color.g, scene.fog.color.b, fk);
    vhemi.intensity = mix(.6, .34, n) + fl * .5; vs.color.copy(vA).lerp(vB, n); vs.intensity = 3.4 * d + n * .85 + fl * 3; renderer.toneMappingExposure = mix(.82, 1.16, n); const ni = n > .6; scene.environment = api.vscene.environment = ni ? api.envN : api.envD; scene.environmentIntensity = ni ? mix(2.2, 3.0, (n - .6) / .4) + fl * 4 : 1.05 * (1 - n * 1.35); api.vscene.environmentIntensity = ni ? 4.2 : .8 * (1 - n * 1.1); const b = api.bloom(); if (b) { b.threshold = mix(3.2, 1.35, n); b.strength = mix(.16, .30, n); }
    rain.material.uniforms.k.value = s * (G.cfg.gfx ? 1 : .55); rain.material.uniforms.wd.value = s; N.wet = s > .02; A.ambience(clamp(s * 1.3, 0, 1), clamp(s, 0, 1));
  };

  // ── 船 ──
  const pathAt = (s, out) => { s = clamp(s, 0, PATH.length - 1.001); const i = s | 0, f = s - i, g = k => PATH[clamp(k, 0, PATH.length - 1)], cr = j => { const a = g(i - 1)[j], b = g(i)[j], c = g(i + 1)[j], d = g(i + 2)[j]; return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }, a = cr(0) * Math.PI / 180, r = cr(1); return out.set(Math.cos(a) * r, 0, Math.sin(a) * r); };
  const sp = new V(), sq = new V(); N.ship = new V();
  const moveShip = dt => { N.sv = (N.sv ?? N.s) + (N.s - (N.sv ?? N.s)) * Math.min(1, dt * .8); pathAt(N.sv, sp); pathAt(N.sv + .06, sq); const k = (N.drift / 100) ** 1.5 * .42; sp.x = mix(sp.x, REEF[0], k); sp.z = mix(sp.z, REEF[1], k); N.ship.copy(sp).setY(9); const t = G.time, a = E.amp.value; ship.position.set(sp.x, -4.2 + Math.sin(t * .55) * .55 * a, sp.z); ship.rotation.order = 'YXZ'; ship.rotation.set(Math.sin(t * .47) * .018 * a, Math.atan2(sq.x - sp.x, sq.z - sp.z) + (N.drift - 30) * .004 * Math.sin(t * .2), Math.sin(t * .61 + 1) * .026 * a); };

  // ── 燈 ──
  const lamp = N.lamp = { on: false, a: 0, r: 16, y: 0, R: 8.5, tx: 0, tz: 14, mode: 'deck', k: 0, out: 0, pos: new V(), dir: new V(0, 0, 1), L: 20 };
  const POOL = 8.5;
  N.inLight = p => { if (lamp.k > .3) { t1.copy(p).sub(lamp.pos); const t = t1.dot(lamp.dir); if (t > 0 && t < lamp.L + 14) { const q = Math.sqrt(Math.max(0, t1.lengthSq() - t * t)); if (q < mix(.9, lamp.R, Math.min(1.15, t / lamp.L)) && W.canSee(lamp.pos, p)) return true; } } for (const f of flares) if (f.p.distanceTo(p) < 13 && W.canSee(f.p, p)) return true; return false; };
  G.litMul = e => { if (!N.on || N.w < 1 || (!lamp.lit && N.w === 1)) return 1; if (e.type === 'dredger') return e.lit ? 1.35 : .08; return e.lit ? 1.5 : e.type === 'lantern' || e.type === 'spotter' ? .85 : .6; };
  N.aim = () => {
    if (!lamp.on) { A.play('err', .5); if (N.on) G.say('小滿', '燈還沒亮，先啟動發電機。', 3); return; } const d = cam.getWorldDirection(new V()), ang = p => Math.acos(clamp(t1.copy(p).sub(cam.position).normalize().dot(d), -1, 1)) * 57.3, boss = G.en.list.find(e => e.type === 'dredger'), sa = N.w > 1 ? ang(N.ship) : 99, ba = boss ? ang(G.en.center(boss, t2)) : 99;
    A.play('sw', .5, .7); const low = () => { if (N.pw >= 12) return false; A.play('err', .7); big('電力不足', '先讓燈照著甲板，擊毀光裡的敵人'); return true; }; if (ba < 13 && ba <= sa) { if (!low()) lamp.mode = 'boss'; } else if (sa < 11) { if (!low()) lamp.mode = 'ship'; } else { const L = W.rayWorld(cam.position, d, 80), p = t2.copy(cam.position).addScaledVector(d, L); lamp.mode = 'deck'; lamp.tx = clamp(p.x, -31, 31); lamp.tz = clamp(p.z, -31, 31); G.fx.ring(lamp.tx, lamp.tz, POOL * .8, .5); } };
  const drive = dt => {
    let x = lamp.tx, z = lamp.tz, y, Rt = POOL, boss; if (lamp.mode === 'boss') { boss = G.en.list.find(e => e.type === 'dredger'); if (boss) { x = boss.pos.x; z = boss.pos.z; Rt = 9; } else { lamp.mode = 'deck'; } } if (lamp.mode === 'ship') { x = N.ship.x; z = N.ship.z; Rt = 40; }
    const ta = Math.atan2(x, z), tr = Math.max(6, Math.hypot(x, z)); let da = ta - lamp.a; da = Math.atan2(Math.sin(da), Math.cos(da)); const v = lamp.sweep ? 9 : 2.1; if (lamp.sweep) { lamp.a += dt * v; } else lamp.a += clamp(da, -v * dt, v * dt); lamp.r += (tr - lamp.r) * Math.min(1, dt * (Math.abs(da) > .5 ? 2 : 5)); lamp.R += (Rt - lamp.R) * Math.min(1, dt * 4);
    const gx = Math.sin(lamp.a) * lamp.r, gz = Math.cos(lamp.a) * lamp.r; y = lamp.mode === 'ship' ? 8 : boss ? 3 : Math.max(G.water, W.ground(clamp(gx, -31.5, 31.5), clamp(gz, -31.5, 31.5), 0)); if (y > 9) y = 4; lamp.y += (y - lamp.y) * Math.min(1, dt * 8);
    lamp.pos.set(Math.sin(lamp.a) * 4.45, 14.25, Math.cos(lamp.a) * 4.45); t1.set(gx, lamp.y, gz).sub(lamp.pos); lamp.L = t1.length(); lamp.dir.copy(t1).divideScalar(lamp.L); lamp.aim = Math.abs(da) < .12 && Math.abs(lamp.r - tr) < Math.max(5, tr * .15);
    yoke.rotation.y = lamp.a; head.rotation.x = Math.asin(clamp(-lamp.dir.y, -1, 1)); lamp.out = Math.max(0, lamp.out - dt); const want = lamp.on && lamp.out <= 0 ? lamp.sweep ? 2.2 : 1 : 0; lamp.k += clamp(want - lamp.k, -dt * 6, dt * 1.6); const fk = lamp.k * (lamp.k < .95 && lamp.k > .05 ? .6 + .4 * Math.sin(G.time * 60) : 1);
    spot.position.copy(lamp.pos); spot.target.position.set(gx, lamp.y, gz); spot.angle = Math.min(.9, Math.atan(lamp.R / lamp.L) * 1.12); spot.intensity = (lamp.mode === 'ship' ? 3.4 : 11) * lamp.L * lamp.L * fk * E.nite.value; spot.castShadow && (spot.shadow.autoUpdate = lamp.k > .02 && lamp.L < 90);
    const u = cone.material.uniforms, far = lamp.L > 90; cone.visible = lens.visible = lamp.k > .01; u.L.value = lamp.L * (far ? .92 : 1.02); u.r.value = lamp.R; u.k.value = (G.cfg.gfx ? 1 : .16) * fk * (.42 + .30 * E.storm.value) * E.nite.value; u.far.value = far ? 1 : 0; cone.position.copy(lamp.pos); cone.lookAt(gx, lamp.y, gz); lens.position.copy(lamp.pos).addScaledVector(lamp.dir, .3); lens.material.opacity = fk * E.nite.value; t2.copy(cam.position).sub(lamp.pos).normalize(); lens.scale.setScalar(1.6 + 7 * Math.max(0, t2.dot(lamp.dir)) ** 5);
    E.lamp.value.set(gx, gz, lamp.R, fk * E.nite.value); rain.material.uniforms.lo.value.copy(lamp.pos); rain.material.uniforms.c.value.copy(cam.position);
  };
  const strikeTower = () => { N.lightning(1); G.fx.arc(t1.set(6, 60, -4), t2.set(0, 24, 0), .35); G.fx.arc(t1.set(-8, 58, 6), t2, .3); for (let i = 0; i < 3; i++) G.fx.spray(t2.set(0, 18, 0), 14, 9, '#cfe4ff', .07); G.shake(.8); lamp.out = 8; A.play('bigboom', .7, 1.5); big('雷擊中燈塔', '八秒後重新點亮'); };

  // ── 節奏導演：累積、高潮、放鬆 ──
  const D = N.dir = { ph: 'build', t: 0, i: 0, sp: 3, hd: 20 };
  N.took = d => { D.i += d * .011; }; N.killed = (e, lit) => { if (e.pos.distanceTo(P.pos) < 10) D.i += .05; N.power(e.type === 'dredger' ? 40 : lit ? 2.6 : .5); };
  const pick = w => { let s = 0; for (const k in w) s += w[k]; s *= R(); for (const k in w) if ((s -= w[k]) <= 0) return k; return 'pincer'; };
  const alive = () => G.en.list.filter(e => !e.asleep && e.type !== 'dredger').length;
  const spawn = t => { const n = G.en.list.filter(e => e.type === t).length; if (LIM[t] && n >= LIM[t]) t = 'pincer'; api.spawnOne(t); };
  const horde = n => { const ax = R() < .5, s = R() < .5 ? -31.4 : 31.4, c = (R() - .5) * 36; A.play('tide', .55, 1.7); for (let i = 0; i < n; i++) G.later(i * .22, () => { if (G.state !== 'play' || N.done) return; const u = clamp(c + (R() - .5) * 14, -30, 30), e = G.en.spawn(R() < .12 && N.w > 1 ? 'roller' : 'pincer', ax ? s : u, ax ? u : s, -3.2); G.fx.spray(e.pos.clone().setY(G.water), 5, 5, '#cfe0ea', .09); }); };
  const direct = dt => {
    const C = WATCH[Math.min(4, N.w - 1)], h = P.hp / P.max, cap = (TOUCH ? 8 : 10) + Math.min(N.w, 5) + (N.hold ? 3 : 0); D.t += dt; D.i = Math.max(0, D.i - dt * (D.ph === 'relax' ? .10 : .035));
    if (D.ph === 'build' && D.i > 1) { D.ph = 'peak'; D.t = 0; } else if (D.ph === 'peak' && D.t > 5) { D.ph = 'relax'; D.t = 0; D.len = (h < .4 ? 13 : 9) - (N.w > 4 ? 3 : 0); } else if (D.ph === 'relax' && D.t > D.len && D.i < .5) { D.ph = 'build'; D.t = 0; D.hd = Math.min(D.hd, 8); }
    if (D.ph === 'relax') return; D.sp -= dt; D.hd -= dt; if (D.sp <= 0 && alive() < cap) { spawn(pick(C.w)); D.sp = C.gap * (h < .35 ? 1.5 : 1) * (.7 + R() * .6) * (N.hold ? .7 : 1); }
    if (D.hd <= 0) { D.hd = (N.w > 4 ? 16 : 21) + R() * 7; if (h > .3 && alive() < cap) horde(C.horde + (N.hold ? 2 : 0)); }
  };
  G.woke = e => { e.roar = 1.1; e.warn = 0; A.play('tide', .9, 1.5); G.shake(.5); big('牠醒了', '「蟄伏」只認得您'); const S = SY(); if (S) S.told = 1; };
  G.grabbed = () => { if (N.carry) dropFuse(); if (!N.tipHook) { N.tipHook = 1; G.say('小滿', '是「拖纜」！' + (TOUCH ? '點「割刀」' : `按 ${G.kt("KeyV")} `) + '砍斷鋼纜！打牠的絞盤或躲到掩體後面也會鬆開。', 5); } };

  // ── 電力與支援 ──
  N.glare = (p, t) => { const o = lens.clone(); o.material = lens.material.clone(); o.material.opacity = 1; o.material.color.setRGB(2.2, 2.1, 1.8); o.visible = true; scene.add(o); flares.push({ o, p: p.clone().setY(p.y + 2.2), t }); };
  N.power = d => { N.pw = clamp(N.pw + d, 0, 100); };
  const S = N.sup = { open: false, cd: {} };
  N.panel = v => { if (!N.on || G.state !== 'play') return; S.open = v ?? !S.open; A.play('click', .5, S.open ? 1.2 : .9); drawSup(); };
  const ok = s => (s.at || 1) <= N.w || N.w > 5, can = s => ok(s) && N.pw >= s.p && !(S.cd[s.id] > 0);
  N.key = code => { // 回傳 true 代表按鍵已處理
    if (!N.on || G.state !== 'play') return false; if (code === 'KeyQ') { N.panel(); return true; } if (code === 'KeyF') { N.aim(); return true; } const n = /^Digit([1-5])$/.exec(code); if (!S.open || !n) return false; const f = SUP[n[1] - 1]; if (ok(f)) N.call(f); else A.play('err', .5); return true; };
  N.call = f => {
    if (!can(f)) { A.play('err', .6); big(f.n, S.cd[f.id] > 0 ? `還要 ${Math.ceil(S.cd[f.id])} 秒` : `電力不足，需要 ${f.p}`); drawSup(true); return false; }
    const d = cam.getWorldDirection(new V()), L = Math.min(45, W.rayWorld(cam.position, d, 45)), p = cam.position.clone().addScaledVector(d, Math.max(0, L - .3)); p.x = clamp(p.x, -30, 30); p.z = clamp(p.z, -30, 30); if (Math.hypot(p.x, p.z) < 3.6) { const k = 4.4 / (Math.hypot(p.x, p.z) || 1); p.x *= k; p.z *= k; } p.y = W.ground(p.x, p.z, 0); if (p.y > 8) p.y = 0;
    N.power(-f.p); S.cd[f.id] = f.cd; S.open = false; A.play('ok', .6, 1.1); drawSup(); const dm = 1 + (G.wave - 1) * .14; N.used = (N.used || 0) + 1;
    if (f.id === 'pod') { G.fx.ring(p.x, p.z, 2.6, 1.6); const o = G.models.s_pod.clone(true); o.traverse(m => { if (m.isMesh) { m.material = kit; m.castShadow = true; } }); o.position.copy(p).setY(60); scene.add(o); pods.push({ o, p, t: 0, dm, lid: o.getObjectByName('lid') }); }
    if (f.id === 'flare') { const o = lens.clone(); o.material = lens.material.clone(); o.material.opacity = 1; o.material.color.setRGB(1.9, 1.15, .6); o.visible = true; o.scale.setScalar(2.2); scene.add(o); flares.push({ o, p: p.clone().setY(p.y + 9.5), t: 25 }); A.play('thrust', .6, 1.6, 0, .4); }
    if (f.id === 'sentry') G.arms.turret(p, dm);
    if (f.id === 'shell') { G.say('小滿', '岸防砲已發射，離開落點！', 3); for (let i = 0; i < 5; i++) { const a = i * 2.4, q = p.clone(); if (i) { q.x = clamp(p.x + Math.cos(a) * (2 + i * 1.1), -31, 31); q.z = clamp(p.z + Math.sin(a) * (2 + i * 1.1), -31, 31); } q.y = Math.min(8, W.ground(q.x, q.z, 0)); G.later(.2 + i * .45, () => { G.fx.ring(q.x, q.z, 4.5, 1.3); A.tone(1500, 260, 1.2, .07, 'sine'); }); G.later(1.5 + i * .45, () => blast(q, 5, 270 * dm, 38)); } }
    if (f.id === 'bolt') { N.lightning(1); const L = G.en.list.filter(e => !e.asleep).sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos)).slice(0, 12); L.forEach((e, i) => G.later(.15 + i * .13, () => { if (!e.alive) return; const c = G.en.center(e, new V()); bolt(c); ally(e, (e.type === 'dredger' ? 420 : 360) * dm / Math.max(.6, G.litMul(e)), c); })); }
    return true; };
  const bolt = c => { let a = c.clone().add(t1.set((R() - .5) * 14, 46, (R() - .5) * 14)); const n = 6, top = a.clone(); for (let i = 1; i <= n; i++) { const b = top.clone().lerp(c, i / n); if (i < n) b.add(t1.set((R() - .5) * 5, 0, (R() - .5) * 5)); G.fx.arc(a, b, .22); G.fx.tracer(a, b, .16, ICE); a = b; } flash = Math.max(flash, .8); G.fx.boom(c, 1.6, ICE); A.play('zap', .7 * G.vol(c), .8, G.pan(c)); A.play('boom2', .5 * G.vol(c), 1.2, G.pan(c)); };
  const blast = (q, r, dm, self) => { G.fx.boom(q.clone().setY(q.y + .5), r, CORAL); A.play('bigboom', .8 * G.vol(q), 1.1, G.pan(q)); G.shake(.9 * G.vol(q)); for (const e of [...G.en.list]) { const d = G.en.center(e, t1).distanceTo(q) - (e.type === 'dredger' ? 5 : 0); if (d < r + 1) ally(e, dm * (1 - Math.max(0, d) / (r + 1) * .5), e.pos); } const d = P.pos.distanceTo(q); if (self && d < r) G.hurt(self * (1 - d / r * .6), q, '自己呼叫的砲擊'); };
  const supports = dt => {
    for (const k in S.cd) S.cd[k] = Math.max(0, S.cd[k] - dt);
    for (let i = pods.length - 1; i >= 0; i--) { const o = pods[i]; o.t += dt; if (o.t < 1.6) { o.o.position.y = o.p.y + 60 * (1 - o.t / 1.6); G.fx.puff(t1.copy(o.o.position).setY(o.o.position.y + 1), .5, .9, .25, '#ffb060', .8, 1, 2); } else { if (!o.land) { o.land = 1; o.o.position.y = o.p.y; blast(o.p, 3.4, 240 * o.dm, 20); } o.lid.rotation.x = Math.min(1.9, o.lid.rotation.x + dt * 3); if (P.pos.distanceTo(o.p) < 2.4) { api.refill(); P.hp = Math.min(P.max, P.hp + 60); A.play('pick', .7, 1.1); big('補給完成', '彈藥全滿，生命 +60'); G.fx.spray(t1.copy(o.p).setY(o.p.y + 1.2), 16, 4, MINT, .06); o.t = 99; } } if (o.t > 50) { scene.remove(o.o); pods.splice(i, 1); } }
    flareL.intensity = 0; for (let i = flares.length - 1; i >= 0; i--) { const f = flares[i]; f.t -= dt; f.p.y -= dt * .12; f.o.position.copy(f.p); const k = Math.min(1, f.t / 2) * (.88 + R() * .12); f.o.scale.setScalar(1.7 * k); flareL.position.copy(f.p); flareL.intensity = 190 * k; if (R() < dt * 14) G.fx.puff(f.p, .3, 1.1, 1.2, '#6b5f58', .35, 0, .9); if (R() < dt * 20) G.fx.spray(f.p, 1, 2, '#ffb060', .05, null, 6, .8); if (f.t <= 0) { scene.remove(f.o); f.o.material.dispose(); flares.splice(i, 1); } }
  };

  // ── 任務 ──
  const free = (min = 14, sign) => { let x, z, n = 0; do { x = (R() - .5) * 54; z = (R() - .5) * 54; if (sign) { x = Math.abs(x) * sign[0]; z = Math.abs(z) * sign[1]; } } while (([[0, 0], [1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]].some(([a, b]) => W.ground(x + a, z + b) > .1) || Math.hypot(x - P.pos.x, z - P.pos.z) < min || Math.hypot(x, z) < 13 || G.en.list.some(e => e.asleep && Math.hypot(e.pos.x - x, e.pos.z - z) < 9) || fuses.some(f => Math.hypot(f.p.x - x, f.p.z - z) < 10)) && n++ < 160); return [x, z]; };
  const sleeper = () => { const [x, z] = free(15); const e = G.en.spawn('brute', x, z, 0); e.asleep = true; e.yaw = R() * 6; };
  const dropFuse = () => { const f = N.carry; if (!f) return; N.carry = null; f.p.copy(P.pos).setY(Math.max(0, Math.min(8, W.ground(P.pos.x, P.pos.z, 0)))); f.wait = 1.2; f.b.position.set(f.p.x, f.p.y, f.p.z); f.b.visible = true; };
  const C = () => WATCH[N.w - 1], cn = n => NUM[n - 1];
  N.start = w => {
    N.w = w; N.done = false; N.hold = 0; N.carry = null; N.t = 0; N.ev = 0; const c = C(); G.wave = c.wave; G.state = 'play'; api.show(null); G.en.clear(); clearSup(); N.save(); Object.assign(D, { ph: 'build', t: 0, i: 0, sp: 1, hd: 16 }); S.open = false; N.pw = Math.max(N.pw, 55); N.s = w - 1; N.tide = false; N.tideT = 0;
    if (w === 1) { N.gen = [0, 0, 0]; lamp.on = lamp.lit = false; lamp.k = 0; N.sky(.62, .06, .012); G.dyns.forEach(o => { o.getObjectByName('on').visible = false; o.getObjectByName('off').visible = true; }); } else { N.gen = [8, 8, 8]; lamp.on = lamp.lit = true; N.sky(...c.env, .08); G.dyns.forEach(o => { o.getObjectByName('on').visible = true; o.getObjectByName('off').visible = false; }); }
    if (w === 2) { N.nav = 0; N.drift = Math.max(N.drift, 35); } if (w === 3) { N.got = 0; for (const s of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const [x, z] = free(8, s), o = G.models.s_fuse.clone(true); o.scale.setScalar(1.25); scene.add(o); fuses.push({ o, p: new V(x, 0, z), wait: 0, b: SY().beam(x, 0, z, '#8fe9ff', .8) }); } } if (w === 5) { N.drift = Math.max(N.drift, 35); N.pass = 0; N.zap = 24; }
    for (let i = 0; i < (c.sleep || 0); i++) sleeper(); SY().salvage(); SY().prep = w === 1 ? 14 : 25; big(`${cn(w)}更　${c.t}`, w === 1 ? `先看看四周，按 ${G.kt("KeyB")} 提早開始` : `整備 25 秒，按 ${G.kt("KeyB")} 提早開始`); A.bell(w); if (w > 1) G.later(2.5, () => A.horn(.35));
    SAY[w - 1].forEach(([a, b, d], i) => G.later(3 + i * 9.5, () => { if (N.on && N.w === w && !N.done && (G.state === 'play')) G.say(a, b, d); })); drawSup(); };
  N.go = () => { const c = C(); big(c.t, c.d); A.play('ok', .6); if (N.w === 4) api.spawnOne('dredger'); };
  N.fuse = f => { N.carry = f; f.b.visible = false; A.play('pick', .6, .8); big('搬起電芯', '送回燈塔腳下'); };
  const ignite = () => { lamp.on = lamp.lit = true; lamp.mode = 'deck'; lamp.tx = P.pos.x; lamp.tz = P.pos.z; A.play('bigboom', .6, 1.6); A.play('tide', .5, 2); N.sky(...C().env, .22); G.shake(.4); };
  const complete = () => {
    if (N.done) return; N.done = true; G.state = 'clear'; N.carry = null; SY().prep = 0; S.open = false; drawSup(); const w = N.w; if (w === 1) ignite(); lamp.out = 0; lamp.sweep = true; A.play('thrust', .8, .6); G.later(1.5, () => { lamp.sweep = false; lamp.mode = 'deck'; });
    for (const e of [...G.en.list]) { let q = Math.atan2(e.pos.x, e.pos.z) - lamp.a; q = (q % 6.283 + 6.283) % 6.283; G.later(.15 + q / 9, () => { if (e.alive) { G.fx.arc(lamp.pos, G.en.center(e, t1), .15); G.en.kill(e); } }); }
    const sc = 1200 * w; G.score += sc; SY().gain(180 + 60 * w); SY().addXp(260 + 160 * w); N.drift = Math.max(0, N.drift - 30); G.later(.4, () => big(w === 1 ? '燈亮了' : `${cn(w)}更已過`, `+${sc.toLocaleString()}`)); A.bell(1); if (w > 1) G.later(1.4, () => A.horn(.5));
    const L = { 1: ['小滿', `燈亮了！按 ${G.kt("KeyF")}，光就會照到您看的地方。機械被照到，外殼會失靈，傷害多一半。`, 7], 2: ['阿蘅', '這裡是長庚號大副阿蘅。看見您的光了，正在轉舵。', 5], 3: ['小滿', '電力回來了！支援清單多了一項「引雷」。', 5], 4: ['阿蘅', '鋼纜斷了！我們又能動了！', 5], 5: ['阿蘅', '過了！礁石在船尾了！三百一十二人，全部平安！', 7] }[w]; G.later(1.2, () => G.say(...L));
    if (w === 5) { N.s = 5; G.later(6, choice); } else G.later(w === 1 ? 6.5 : 4.6, () => { G.en.clear(); api.offer(w === 1 || w === 3); }); };
  N.next = () => N.start(N.w + 1);
  // 通過暗礁之後的抉擇
  const choice = () => { G.en.clear(); const all = N.logs.length === 3; api.cards('長庚號安全了，您呢？', [['c_pod', '上船', '撤離艇 35 秒後到東南角，跟長庚號一起離開。', '分數 ×1.25', () => leave()], ['c_lamp', '守到天亮', all ? '再撐 45 秒。帶著三本日誌，跟滿月把話說清楚。' : '再撐 45 秒。燈還亮著，就還有人看得見。', all ? '三本日誌都在身上' : `日誌 ${N.logs.length}/3`, () => stay()]]); };
  const last = w => { N.w = w; N.done = false; N.hold = 1; N.t = 0; G.state = 'play'; api.show(null); api.lock(); P.hp = Math.min(P.max, P.hp + 40); Object.assign(D, { ph: 'build', t: 0, i: 0, sp: 1, hd: 4 }); N.s = 5; };
  const leave = () => { last(6); SY().startEvac(); big('上船', '撐到撤離艇抵達東南角'); G.later(1.5, () => G.say('小滿', '撤離艇出發了，三十五秒後到！', 5)); };
  const stay = () => { last(7); N.sky(.0, .0, 1 / 50); big('守到天亮', '再撐 45 秒'); const all = N.logs.length === 3; G.later(3, () => G.say('滿月', all ? '那是……沈夜的字。請您唸給我聽。' : '船已經走了。您為什麼還不熄燈？', 7)); G.later(14, () => all ? G.say('羅盤', '「燈亮著就夠了。」滿月，你不必再把海抬高了。', 8) : G.say('小滿', '雨小了，東邊開始亮了。再一下下！', 6)); G.later(27, () => G.say('滿月', all ? '燈亮著，就夠了嗎？' : '我還是不懂。但是燈亮著的時候，沒有東西沉下去。', 8)); };
  N.missed = () => { G.say('小滿', '艇走了……那就陪您守到天亮。', 5); stay(); };

  const read = i => { N.logs.push(i); logO[i].visible = logB[i].visible = false; N.save(); A.play('pick', .8, .7); G.state = 'note'; api.unlock(); $('nt1').textContent = LOGS[i][1]; $('nt2').textContent = LOGS[i][2]; $('nt3').textContent = `日誌 ${N.logs.length}/3`; api.show('note'); };
  N.close = () => { if (G.state !== 'note') return; G.state = 'play'; api.show(null); api.lock(); if (N.logs.length === 3) G.later(1, () => G.say('小滿', '三本都找到了……原來滿月一直守著的，是那天晚上的規則。', 7)); };

  N.update = dt => { // 只在遊戲進行中呼叫
    N.t += dt; supports(dt); if ((N.lt = (N.lt || 0) - dt) <= 0) { N.lt = .15; for (const e of G.en.list) e.lit = N.inLight(G.en.center(e, t2)); N.pl = N.inLight(t2.copy(P.pos).setY(P.pos.y + 1.2)); }
    if (P.grabbed > 0) P.grabbed -= dt; LOGS.forEach(([p], i) => { const o = logO[i], v = !N.logs.includes(i) && N.w < 6; o.visible = logB[i].visible = v; o.rotation.y += dt; o.position.y = p[1] + .25 + Math.sin(G.time * 2) * .05; if (v && Math.hypot(P.pos.x - p[0], P.pos.z - p[2]) < 1.5 && Math.abs(P.pos.y - p[1]) < 1.4) read(i); });
    const O = N.obj, M = N.marks; M.length = 0; const prep = SY().prep > 0, w = N.w, on = lamp.k > .5, boss = G.en.list.find(e => e.type === 'dredger'); if (G.state !== 'play') return;
    if (!prep) { direct(dt); N.power(dt * (on ? lamp.mode === 'ship' ? -1.5 : lamp.mode === 'boss' ? -.8 : .8 : 1.6)); if (N.pw <= 0 && lamp.mode !== 'deck') { lamp.mode = 'deck'; lamp.tx = P.pos.x; lamp.tz = P.pos.z; A.play('err', .8, .7); big('電力用完', '燈轉回甲板，在光裡擊毀敵人來回電'); } }
    N.onShip = on && lamp.mode === 'ship' && lamp.aim; if (w > 1 && w < 6 && !prep) { let r = (1.45 + w * .1) * .65; if (w === 4) r = boss?.lit ? -.9 : .75; else if (N.onShip) r = -2.4; N.drift = clamp(N.drift + r * dt * api.diff(), 0, 100); N.reefT = r > 0 ? (100 - N.drift) / (r * api.diff()) : 99; if (N.drift > 35 && r > 0 && !N.told) { N.told = 1; G.say('阿蘅', w === 4 ? '船在偏！把燈照在母機身上，牠就推不動我們！' : `船在偏！偏航滿了就會觸礁。面向我們${TOUCH ? '點「照燈」' : `按 ${G.kt("KeyF")}`}，把燈照過來！`, 6); } if (N.drift > 70 && !N.warned) { N.warned = 1; A.horn(.6); big('船快觸礁了', w === 4 ? '把燈照在母機身上' : `面向長庚號${TOUCH ? '點「照燈」' : `按 ${G.kt("KeyF")}`}`); G.say('阿蘅', '船在往礁石偏！我們需要光！', 4); } if (N.drift < 45) N.warned = 0; if (N.drift < 20) N.told = 0; if (N.drift >= 100) { A.play('bigboom', 1, .5); A.horn(.8); G.shake(1); G.cause = `不是血量歸零：偏航到 100%，船觸礁就算失敗。偏航升高時，${w === 4 ? '把燈照在母機身上' : `面向長庚號${TOUCH ? '點「照燈」' : `按 ${G.kt("KeyF")} `}把燈照過去`}。`; N.end('reef'); return; } }
    if (w > 1) M.push({ p: t2.copy(N.ship).setY(34).clone(), l: '長庚號', c: N.drift > 60 ? 'bad' : 'ship', far: 1 });
    if (w === 1) { let n = 0; G.dyns.forEach((o, i) => { const g = N.gen[i], d = Math.hypot(o.position.x - P.pos.x, o.position.z - P.pos.z); if (g >= 8) { n++; return; } M.push({ p: t2.copy(o.position).setY(o.position.y + 2.4).clone(), l: g > 0 ? `${Math.round(g / 8 * 100)}%` : '發電機' }); if (prep) return; const near = d < 3.4 && Math.abs(P.pos.y - o.position.y) < 2; if (near) { N.gen[i] = Math.min(8, g + dt); if (R() < dt * 9) G.fx.spray(t1.copy(o.position).setY(o.position.y + 1.2), 2, 3, WARM, .04); if ((N.hum = (N.hum || 0) - dt) <= 0) { N.hum = .28; A.tone(60 + g * 14, 58 + g * 14, .3, .22, 'triangle'); } if (N.gen[i] >= 8) { o.getObjectByName('on').visible = true; o.getObjectByName('off').visible = false; A.play('door', .8, 1.2); big('發電機啟動', `${N.gen.filter(x => x >= 8).length}/3`); N.power(8); SY().gain(60); horde(4); } } }); O.k = N.gen.reduce((a, b) => a + b, 0) / 24; O.t = `發電機 ${n}/3，站到旁邊啟動`; if (n === 3) complete(); }
    if (w === 2) { if (N.onShip && !prep) N.nav += dt; O.k = N.nav / NEED; O.t = N.onShip ? `長庚號轉舵中，還要 ${Math.ceil(NEED - N.nav)} 秒` : `看向長庚號，按 ${G.kt("KeyF")} 把燈照過去（還要 ${Math.ceil(NEED - N.nav)} 秒）`; N.s = 1 + O.k * .9; if (N.nav >= NEED) complete(); }
    if (w === 3) { if (!prep) { N.tideT += dt; const q = N.tideT % 46, up = q > 28; if (up && !N.tide) { N.tide = true; A.play('tide', .8); big('漲潮', '離開下層'); } if (!up) N.tide = false; if (q > 23.5 && q < 28 && N.tw !== (N.tideT / 46 | 0)) { N.tw = N.tideT / 46 | 0; A.play('err', .6, .6); G.say('小滿', '潮水要上來了，還有四秒！', 3); } }
      for (const f of fuses) { f.wait -= dt; if (f === N.carry) { f.o.position.set(P.pos.x - Math.sin(P.yaw + .55) * .62, P.pos.y + P.eye - .85, P.pos.z - Math.cos(P.yaw + .55) * .62); f.o.rotation.y = P.yaw; if (Math.hypot(P.pos.x, P.pos.z) < 5.4 && P.pos.y > 3.4) { N.carry = null; scene.remove(f.o); scene.remove(f.b); fuses.splice(fuses.indexOf(f), 1); N.got++; N.power(25); SY().gain(80); A.play('ok', .8, 1.1); G.fx.spray(t1.copy(P.pos).setY(P.pos.y + 1), 18, 5, WARM, .06); big('電芯裝好了', `${N.got}/4，電力 +25`); if (N.got < 4) horde(4); break; } } else { f.o.position.set(f.p.x, f.p.y + .35 + Math.sin(G.time * 2) * .08, f.p.z); f.o.rotation.y += dt * 1.2; if (!N.carry) M.push({ p: f.o.position.clone().setY(f.p.y + 1.7), l: '電芯' }); if (!N.carry && !prep && f.wait <= 0 && Math.hypot(P.pos.x - f.p.x, P.pos.z - f.p.z) < 1.7 && Math.abs(P.pos.y - f.p.y) < 1.8) N.fuse(f); } }
      { const c = M.filter(m => m.l === '電芯').sort((a, b) => a.p.distanceTo(P.pos) - b.p.distanceTo(P.pos)).slice(2); for (const m of c) M.splice(M.indexOf(m), 1); } if (N.carry) M.push({ p: t2.set(0, 6.2, 0).clone(), l: '送到這裡' }); O.k = N.got / 4; O.t = N.carry ? '把電芯送回燈塔腳下' : `電芯 ${N.got}/4，到下層找發光的電芯`; N.s = 2 + O.k * .9; if (N.got >= 4) complete(); }
    if (w === 4) { N.s = 3 + Math.min(.3, N.t * .002); if (boss) { O.k = 1 - boss.hp / boss.max; O.t = boss.lit ? '外殼鬆開了，打亮著的地方' : `看向母機，按 ${G.kt("KeyF")} 把燈照過去`; if (boss.rise >= 1) { const a = G.en.world(boss, [0, 4.6, -.9], new V()), b = N.ship.clone().setY(6); G.en.ext = [a, b, .13, boss.lit ? CORAL : N.steel ||= new THREE.Color(.16, .19, .21)]; M.push({ p: G.en.world(boss, [0, 5.6, 0], new V()), l: boss.lit ? '' : '疏浚母機', c: 'bad' }); } } else if (!prep && N.t > 3) complete(); else O.t = '準備迎戰疏浚母機'; }
    if (w === 5) { if (N.onShip && !prep) N.pass += dt; O.k = N.pass / PASS; O.t = lamp.out > 0 ? `燈塔重新點亮中，${Math.ceil(lamp.out)} 秒` : N.onShip ? `長庚號通過中，還要 ${Math.ceil(PASS - N.pass)} 秒` : '燈離開了，長庚號停在原地'; N.s = 4 + O.k; if (!prep) { N.zap -= dt; if (N.zap <= 0) { N.zap = 30 + R() * 8; if (N.ev++ % 2 === 0) strikeTower(); else { const s = R() < .5 ? -1 : 1; A.play('tide', .9, 1.3); G.say('小滿', '大浪打上來了，跳起來或站上高處！', 3); G.later(1.4, () => G.wave_(R() < .5 ? 'x' : 'z', s)); } } } if (N.pass >= PASS) complete(); }
    if (w === 6) { N.s = 5 + Math.min(.4, N.t * .01); O.k = clamp(N.t / 35, 0, 1); O.t = '前往東南角，登上撤離艇'; M.push({ p: SY().PAD.clone().setY(3), l: '撤離艇' }); }
    if (w === 7) { N.s = 5 + N.t / 45 * .9; O.k = N.t / 45; O.t = `天亮還要 ${Math.max(0, Math.ceil(45 - N.t))} 秒`; if (N.t >= 45) { G.state = 'clear'; N.done = true; lamp.sweep = true; for (const e of [...G.en.list]) G.later(R() * .8, () => e.alive && G.en.kill(e)); A.bell(3); A.horn(.6); big('天亮了'); G.later(1.2, () => { lamp.sweep = false; lamp.on = false; }); G.later(4.5, () => N.end(N.logs.length === 3 ? 'star' : 'dawn')); } }
  };
  N.fx = dt => { // 每格都跑：天色、船、燈、手電筒、標記
    weather(dt); if (ship.visible) moveShip(dt); if (N.on || N.menu) drive(dt); G.dyns.forEach((o, i) => { const r = N.on || N.menu ? (N.gen?.[i] || 0) / 8 : 0; if (r > 0) o.getObjectByName('fly').rotation.x += dt * 16 * r; });
    if (torch.visible) { const k = N.on ? E.nite.value * (N.pl ? .35 : 1) : G.horde?.torch || G.raid?.torch || G.torch || 0; torch.intensity = 420 * k; cam.getWorldDirection(t1); torch.position.copy(cam.position).addScaledVector(t1, .2); torch.position.y -= .15; torch.target.position.copy(cam.position).addScaledVector(t1, 10); if (N.on) { api.vscene.environmentIntensity += (N.pl ? 2.2 : 0); seen = -1; } }
    inn += ((ceil(cam.position.x, cam.position.z) > cam.position.y && ceil(cam.position.x, cam.position.z) < 90 ? 1 : 0) - inn) * Math.min(1, dt * 4); rain.visible = !!N.wet && inn < .5; if (G.raid) { G.raid.fx(dt); if (rain.visible) rain.material.uniforms.c.value.copy(cam.position); } marks(); };
  // 選單背景：暴風夜，燈塔慢慢掃過海面
  N.idle = () => { N.on = false; N.menu = true; clearSup(); lights(true); ship.visible = reef.visible = true; N.s = 2.75; N.sv = 2.75; N.drift = 0; N.gen = [8, 8, 8]; N.sky(.93, .55, .5, true); lamp.on = lamp.lit = true; lamp.out = 0; lamp.sweep = false; lamp.mode = 'ship'; S.open = false; drawSup(); logO.forEach((o, i) => { o.visible = logB[i].visible = false; }); };
  N.off = () => { N.on = N.menu = false; clearSup(); lights(false); ship.visible = reef.visible = lens.visible = cone.visible = false; lamp.on = false; lamp.k = 0; spot.intensity = 0; E.lamp.value.w = 0; N.sky(0, 0, 1, true); logO.forEach((o, i) => { o.visible = logB[i].visible = false; }); S.open = false; drawSup(); };
  N.begin = run => { N.on = true; N.menu = false; lights(true); ship.visible = reef.visible = true; N.pw = run?.pw ?? 60; N.drift = Math.max(0, Math.min(40, (run?.drift ?? 15))); N.told = N.warned = 0; N.reefT = 99; N.logs = [...(run?.logs || [])]; S.cd = {}; S.i = ''; lamp.sweep = false; lamp.out = 0; lamp.mode = 'deck'; lamp.tx = 0; lamp.tz = 14; N.sv = undefined; N.tipHook = 0; N.used = 0; const w = run?.w || 1; if (w === 1) N.sky(.36, 0, .1, true); else N.sky(...WATCH[w - 2].env, .1, true); N.start(w); };
  N.save = () => api.save({ w: Math.min(5, N.w), pw: N.pw, drift: N.drift, logs: N.logs });
  N.end = k => {
    const w = N.w, c = WATCH[Math.min(4, w - 1)], win = ['board', 'dawn', 'star'].includes(k), won = win && G.goal.win('night'), T = {
      reef: ['長庚號觸礁了', '船身撞上暗礁，無線電只剩下雜訊。燈離開它太久了。'], dead: ['燈熄了', w > 5 ? '長庚號已經安全。您差一點就能看見天亮。' : `您在${cn(w)}更倒下，海面上最後一點光也不見了。`],
      board: ['結局：上船', '撤離艇追上長庚號，阿蘅在甲板上伸手把您拉過去。身後的燈塔自己亮著，滿月替您守完了最後一段夜。'],
      dawn: ['結局：守到天亮', '風停了。長庚號鳴笛三聲，消失在晨光裡。滿月沒有再說話，海水也還沒退。今晚，這盞燈還是得有人點。'],
      star: ['真結局：同一顆星', '滿月安靜了很久，終於打開閘門。三十年來第一次，海水退了下去。東邊升起一顆很亮的星：昨晚它叫長庚，今早它叫啟明。'] }[k];
    if (k === 'board') G.score = Math.round(G.score * 1.25); if (k === 'star') G.score = Math.round(G.score * 1.5); if (win) { const g = store.get('ends', []); if (!g.includes(k)) store.set('ends', [...g, k]); }
    lamp.sweep = false; N.menu = true; api.result({ t: T[0], d: T[1], win, again: win ? '再守一夜' : `重試${w > 5 ? '五' : cn(w)}更・${c.t}`, keep: { drift: Math.min(15, N.drift) }, extra: win ? ['結局', `${store.get('ends', []).length}/3`] : ['日誌', `${N.logs.length}/3`] }); };

  // ── 介面 ──
  const rows = SUP.map((s, i) => { const b = el('button', 'sp'), im = new Image(); im.alt = ''; im.src = `ui/c_${s.id}.webp`; const t = el('span'), c = el('i'); t.append(c, el('strong', '', s.n)); if (TOUCH) c.remove(); else c.append(el('u', '', '' + (i + 1))); b.title = s.d; const p = el('em', '', '' + s.p); b.append(im, t, p); b.title = s.d; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (S.open) N.call(s); }); $('spl').append(b); return { s, b, c, p }; });
  const drawSup = err => { $('sup').classList.toggle('open', S.open); $('sup').hidden = !N.on || G.state !== 'play'; if (err) { $('sup').classList.remove('err'); void $('sup').offsetWidth; $('sup').classList.add('err'); } for (const r of rows) { r.b.hidden = !ok(r.s); } };
  N.sync = () => { for (const r of rows) { const cd = S.cd[r.s.id] || 0, t = cd > 0 ? Math.ceil(cd) + '秒' : '' + r.s.p; if (r.p.textContent !== t) r.p.textContent = t; r.b.classList.toggle('no', !can(r.s)); } };
  const pool = []; let vw = new V();
  const marks = () => { const L = G.state !== 'play' ? [] : [...(N.on ? N.marks : G.tale?.on ? G.tale.marks : G.horde?.on ? G.horde.marks : G.raid?.marks || []), ...(G.skill?.marks || []), ...(G.co?.pins?.() || [])]; while (pool.length < L.length) { const d = el('div', 'mk'); d.append(el('i'), el('b')); $('mks').append(d); pool.push(d); } const w = innerWidth, h = innerHeight, sm = w < 900; pool.forEach((d, i) => { const m = L[i]; if (d.hidden !== !m) d.hidden = !m; if (!m) return; vw.copy(m.p).project(cam); let x = vw.x, y = vw.y, back = vw.z > 1; if (back) { x = -x; y = -y; } const off = back || Math.max(Math.abs(x), Math.abs(y)) > .97; if (m.in && off) { d.hidden = true; return; } const k = off ? Math.max(Math.abs(x) / (1 - (w < 600 ? 150 : sm ? 440 : 660) / w), Math.abs(y) / Math.max(.3, 1 - 440 / h), .001) : 1; x /= k; y /= k; d.className = `mk ${m.c || ''}${off ? ' edge' : ''}`; if (d.k_ !== m.k) { d.k_ = m.k; if (m.k) d.style.setProperty('--k', m.k); else d.style.removeProperty('--k'); } d.style.transform = `translate(${((x + 1) / 2 * w).toFixed(1)}px,${((1 - y) / 2 * h).toFixed(1)}px)`; const t = m.l ? m.far ? m.l : `${m.l} ${Math.round(m.p.distanceTo(P.pos))} m` : ''; if (d.lastChild.textContent !== t) d.lastChild.textContent = t; }); };
  N.hud = set => {
    set('wv', N.w > 5 ? (N.w === 6 ? '上船' : '天亮之前') : `${cn(N.w)}更　${C().t}`); const pr = SY().prep; set('lf', ''); set('ob', N.done ? '' : pr > 0 ? `整備 ${Math.ceil(pr)} 秒${TOUCH ? '' : `，按 ${G.kt("KeyB")} 提早開始`}` : N.drift > 60 && N.reefT < 60 ? `${Math.ceil(N.reefT)} 秒後觸礁！${N.w === 4 ? '把燈照在母機身上' : `面向長庚號${TOUCH ? '點「照燈」' : `按 ${G.kt("KeyF")}`}`}` : N.obj.t); $('prb').style.width = N.obj.k * 100 + '%';
    set('pwn', '' + Math.floor(N.pw)); $('pwb').style.width = N.pw + '%'; const dr = N.w > 1 && N.w < 6; $('drr').hidden = !dr; if (dr) { set('drn', Math.floor(N.drift) + '%'); $('drb').style.width = N.drift + '%'; $('drr').classList.toggle('bad', N.drift > 60); }
    set('lms', !lamp.on ? '未點亮' : lamp.out > 0 ? `熄滅 ${Math.ceil(lamp.out)} 秒` : lamp.mode === 'ship' ? '照著長庚號' : lamp.mode === 'boss' ? '照著母機' : '照著甲板'); N.sync(); };
  N.radar = (rc, k) => { if (lamp.k > .3 && lamp.mode === 'deck') { rc.fillStyle = 'rgba(255,214,140,.30)'; rc.beginPath(); rc.arc((E.lamp.value.x - P.pos.x) * k, (E.lamp.value.y - P.pos.z) * k, lamp.R * k, 0, 7); rc.fill(); } for (const m of N.marks) { let x = (m.p.x - P.pos.x) * k, z = (m.p.z - P.pos.z) * k; const d = Math.hypot(x, z), h = 128; if (d > h) { x *= h / d; z *= h / d; } rc.fillStyle = m.c === 'bad' ? '#ff6a3d' : '#ffd98a'; rc.beginPath(); rc.arc(x, z, 12, 0, 7); rc.fill(); rc.fillStyle = '#07282b'; rc.beginPath(); rc.arc(x, z, 6, 0, 7); rc.fill(); } };
  return N;
}
