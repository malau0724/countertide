// 近身與主動技能：割纜刀（V）、七種主動技能（Z）；放在場上的東西由 gear.js 處理。只影響玩家本人，支援的擊殺不充能、也吃不到聲納加成
import * as THREE from 'three';
import * as W from './world.js';
import * as A from './audio.js';
import { CORAL, MINT } from './enemies.js';
const V = THREE.Vector3, R = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), t1 = new V(), t2 = new V(), UP = new V(0, 1, 0);
export const SKILL = {
  tide: { n: '潮湧', d: '推開 9 公尺內的敵人，癱瘓 2.5 秒，並打掉飛來的砲彈', im: 'k_tide', need: 14 },
  sonar: { n: '聲納', d: '12 秒內隔牆看見敵人與好箱子，您對被標記的敵人多 20% 傷害', im: 'k_sonar', need: 22 },
  hook: { n: '鉤索', d: '把自己拉到 30 公尺內的高處或遠處，被纜住時也能脫身', im: 'k_hook', need: 5 },
  heal: { n: '修復站', d: '原地放一座補血站，4 公尺內持續補血 8 秒，隊友也有效', im: 'k_heal', need: 20, lv: 4, place: 8 },
  decoy: { n: '誘餌浮標', d: '把 15 公尺內的敵人引過去 6 秒，然後爆炸', im: 'k_decoy', need: 17, lv: 10, place: 6 },
  wall: { n: '防波牆', d: '在身前立一面牆，擋砲彈 8 秒，您可以從後面射擊', im: 'k_wall', need: 14, lv: 18, place: 8 },
  over: { n: '過載', d: '8 秒內射速快 40%，結束後槍會過熱 2 秒', im: 'k_over', need: 18, lv: 25, place: 8 } };
const WORTH = { pincer: 1, lantern: 1, roller: 1, hook: 2, tender: 2, spotter: 2, sluice: 3, brute: 5, dredger: 8, b_strad: 8, b_stilt: 8, b_serp: 8, b_ray: 8, b_bore: 8 };
const KT = .5, HIT = .13, REACH = 30, TIDE = 9, STUN = 2.5, SONAR = 12, FAR = 45;

export function makeSkill(G, api) {
  const { P, scene, vscene, cam, $, big, TOUCH, prog } = api, el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const S = { act: 0, ch: 0, kn: 0, cd: 0, son: 0, fly: null, marks: [], used: 0, cuts: 0 }; let struck = true, waves = [], markT = 0, tip = {}, vary = 1, aimed = null;
  const open = c => !c.lv || api.open(c.lv), id = () => SKILL[prog().sk] && open(SKILL[prog().sk]) ? prog().sk : 'tide', cur = () => SKILL[id()]; S.id = id; S.empty = api.rel; S.need = () => cur().need * api.slow(); S.ready = () => S.ch >= S.need(); // 難度越高充得越慢

  // ── 模型 ──
  const kn = new THREE.Group(), km = G.models.w_knife; km.rotation.y = Math.PI; kn.add(km); kn.visible = false; vscene.add(kn);
  const kb = km.getObjectByName('body') || km, glow = new THREE.Mesh(new THREE.BoxGeometry(.0105, .0035, .20), new THREE.MeshBasicMaterial({ color: new THREE.Color(.55, 2.6, 2) })); glow.position.set(0, .001, .175); kb.add(glow);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(.013, .007, 1, 6).rotateX(Math.PI / 2).translate(0, 0, .5), new THREE.MeshStandardMaterial({ color: '#2b3034', metalness: .7, roughness: .5 })), claw = new THREE.Group(); rope.visible = claw.visible = false; scene.add(rope, claw);
  { const st = rope.material, rd = new THREE.MeshStandardMaterial({ color: '#d8442a', roughness: .5 }), bd = new THREE.Mesh(new THREE.CylinderGeometry(.035, .045, .26, 10).rotateX(Math.PI / 2), st); claw.add(bd); for (let i = 0; i < 3; i++) { const g = new THREE.Group(); g.rotation.z = i * 2.094; const p = new THREE.Mesh(new THREE.TorusGeometry(.13, .018, 6, 10, 2.3).rotateY(Math.PI / 2).translate(0, .13, .08), st), c = new THREE.Mesh(new THREE.ConeGeometry(.03, .10, 8).rotateX(-2.4).translate(0, .245, .02), rd); g.add(p, c); claw.add(g); } }
  // 擴散的水牆：潮湧與聲納共用
  const wg = new THREE.CylinderGeometry(1, 1, 1, 64, 1, true).translate(0, .5, 0), wmat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 1 }, t: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float a,t;varying vec2 u;void main(){float w=sin(u.x*75.+t*9.)*.06+sin(u.x*31.-t*5.)*.08;float f=smoothstep(1.,.0,u.y+w)*smoothstep(0.,.04,u.y);f+=smoothstep(.09,.0,abs(u.y+w-.80))*.8;gl_FragColor=vec4(vec3(.42,1.7,1.25)*f*a,1.);}' });
  const wave = (r, h, T, a) => { const m = new THREE.Mesh(wg, wmat()); m.position.set(P.pos.x, P.pos.y - .1, P.pos.z); m.frustumCulled = false; scene.add(m); waves.push({ m, r, h, T, a, t: 0 }); };

  S.warm = () => new THREE.Mesh(wg, wmat());
  S.begin = () => { S.off(); S.ch = S.need() * (G.mode === 'raid' && api.slow() <= 1 ? 1 : .5); S.cd = 0; tip = {}; S.used = S.cuts = 0; };
  S.off = () => { S.act = 0; S.kn = 0; S.son = 0; S.fly = null; S.marks = []; kn.visible = rope.visible = claw.visible = false; struck = true; waves.forEach(w => scene.remove(w.m)); waves = []; G.en.xray(false); };

  // ── 充能：自己擊毀才算 ──
  S.kill = e => { if (G.sup) return; const was = S.ready(); S.ch = Math.min(S.need(), S.ch + (WORTH[e.type] ?? e.T.ch) * (G.mode === 'raid' ? 1.6 : 1)); if (!was && S.ready()) { A.play('ok', .45, 1.5); if (!tip.z && G.wave > 0) { tip.z = 1; G.say('小滿', `「${cur().n}」充好了，${TOUCH ? '點技能鈕' : `按 ${G.kt('KeyZ')}`} 就能用。`, 4); } } };

  // ── 刀 ──
  const rng = e => Math.max(3.4, (e.T.keep || 2.4) + .75) + .45 * edge(), rad = e => e.T.r * .5 * e.s, edge = () => G.up('edge'), shock = () => G.up('shock');
  const target = max => { // 準星附近、砍得到的敵人
    const o = cam.position, d = cam.getWorldDirection(new V()); let b = null, bs = 1e9;
    for (const e of G.en.list) { if (e.T.boss) continue; const c = G.en.center(e, t1), dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, f = Math.hypot(dx, dz), dy = c.y - P.pos.y - 1; if (f > rng(e) + max || Math.abs(dy) > 2.7) continue; t2.copy(c).sub(o); const l = t2.length() || 1, a = Math.acos(clamp(t2.dot(d) / l, -1, 1)) - Math.atan(rad(e) / l) * 1.4; if (a > .62) continue; if (!W.canSee(o, c)) continue; const s = f + a * 4; if (s < bs) { bs = s; b = e; } }
    return b;
  };
  S.knife = () => {
    if (G.state !== 'play' || S.cd > 0 || S.fly) return false; S.kn = KT; S.cd = KT + .08; struck = false; vary = -vary; A.burst(3400, 1.1, .17, .34, 'bandpass'); A.play('sw', .3, 1.7);
    const e = target(2.1); if (e) { const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz) || 1, v = clamp((d - rng(e) + .7) / HIT, 0, 15); if (v > 1) { P.vel.x = dx / d * v; P.vel.z = dz / d * v; P.kick = HIT + .03; } } return true;
  };
  const cut = () => { let n = 0; for (const e of G.en.list) if (e.grab > 0) { n++; e.grab = 0; e.wind = 0; e.cd = 9 + R() * 3; e.stun = Math.max(e.stun || 0, 1.2); G.fx.spray(t1.set(P.pos.x, P.pos.y + 1.1, P.pos.z).addScaledVector(cam.getWorldDirection(t2), .9), 16, 6, '#ffd9a0', .05); A.play('hit1', .8, .6); A.play('hit2', .5, 1.5); } if (n) { P.grabbed = 0; P.vel.x *= .2; P.vel.z *= .2; S.cuts += n; } return n; };
  // 帶電刀刃：電到身邊另外 3 台。滾雷只癱瘓不引爆；沒發現您的、睡著的不碰；同一台 3 秒內只癱瘓一次
  const zap = (e, c, dm) => { let n = 0; for (const x of [...G.en.list].filter(x => x !== e && !x.T.boss && !x.calm && !x.asleep).map(x => [x, G.en.center(x, new V())]).filter(q => q[1].distanceTo(c) < 6 && W.canSee(c, q[1])).sort((a, b) => a[1].distanceTo(c) - b[1].distanceTo(c)).slice(0, 3)) { const [y, q] = x; n++; G.fx.arc(c, q, .2); if (G.time - (y.zk ?? -9) > 3) { y.zk = G.time; y.stun = Math.max(y.stun || 0, y.type === 'brute' || y.type === 'giant' ? .5 : 1); y.wind = 0; } if (y.type !== 'roller') G.en.damage(y, dm, q); } A.play('zap', n ? .5 : .25, 1.4); };
  const strike = () => {
    const did = cut(), e = target(.25); if (!e) return; const c = G.en.center(e, new V()), fx = Math.sin(e.yaw), fz = Math.cos(e.yaw), dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1, front = (dx * fx + dz * fz) / d, at = c.clone().lerp(cam.position, .32);
    G.shake(.14); G.fx.spray(at, 9, 6, '#ffd9a0', .04); G.fx.spray(at, 5, 4, CORAL, .05); A.play('hit2', .55, 1.25); if (!did) A.tone(1500, 380, .09, .12, 'triangle');
    if (e.type === 'sluice' && !e.noSh && front > -.1 && !e.calm) { G.en.breakShield(e); A.play('bigboom', .35, 1.7); A.play('door', .8, .7); if (!tip.s) { tip.s = 1; big('閘板破了', '正面也打得穿了'); } return; }
    const back = e.calm && front < .3; let dm = 82 * (1 + (G.wave - 1) * .12) * api.power() * (1 + .3 * edge()), zd = dm * .5; // 刀不受黑暗減傷
    if (back) { G.quiet = true; e.ward = 0; if (e.type !== 'brute') dm = 1e5; } else if (e.asleep) dm *= 3;
    if (G.litMul) dm /= Math.min(1, G.litMul(e)); e.cut = true; G.en.damage(e, dm, at, back); e.cut = false; G.quiet = false; if (shock() && !back) zap(e, c, zd);
    if (e.alive) { G.en.nudge(e, -dx / d * .35, -dz / d * .35); if (e.type === 'pincer' && e.wind > 0) { e.wind = 0; e.cd = .5; } }
    else if (back && !tip.b) { tip.b = 1; big('無聲解決', '其他機械沒有發現'); }
  };

  // ── 技能 ──
  S.use = () => { if (G.state !== 'play' || S.fly) return false; if (!S.ready()) { A.play('err', .4); return false; } const k = id(), ok = k === 'over' ? over() : cur().place ? G.gear.place(k) : { tide, sonar, hook }[k](); if (ok) { G.goal.broke('noskill'); S.ch = 0; S.used++; S.act = cur().place || 0; } return ok; };
  const over = () => { P.over = 8; P.hot = 0; A.play('thrust', .7, 1.5, 0, .4); A.tone(180, 720, .5, .2, 'sawtooth'); big('過載', '8 秒內射速快 40%'); return true; };
  const tide = () => {
    const c = t1.set(P.pos.x, P.pos.y + 1.1, P.pos.z).clone(); cut(); wave(TIDE, 1.7, .5, .42); G.fx.spray(c, 44, 13, '#d9fff0', .09); G.fx.puff(c, 1, 5, .5, '#a9c9c4', .3, 0, .4, 2); A.play('tide', 1, 1.9); A.burst(700, .7, .7, .7); A.play('bigboom', .4, 1.6); G.shake(.55);
    for (const e of G.en.list) { if (e.T.boss || e.asleep) continue; const q = G.en.center(e, t2), d = q.distanceTo(c); if (d > TIDE || !W.canSee(c, q)) continue; if (e.calm) G.alert?.(e); const l = Math.hypot(e.pos.x - c.x, e.pos.z - c.z) || .1, f = (21 - d * 1.2) * (e.type === 'brute' || e.type === 'giant' ? .3 : e.type === 'sluice' ? .5 : 1); e.push = { x: (e.pos.x - c.x) / l * f, z: (e.pos.z - c.z) / l * f, t: .42 }; e.stun = e.type === 'brute' ? STUN * .5 : STUN; e.wind = 0; e.grab = 0; }
    G.en.shots = G.en.shots.filter(s => { if (s.p.distanceTo(c) > TIDE) return true; G.fx.spray(s.p, 4, 4, MINT, .05); return false; }); if (G.mode === 'raid') G.raid.noise(P.pos, 15); return true;
  };
  const sonar = () => { S.son = SONAR; markT = 0; wave(FAR, 1.1, 1.3, .16); A.tone(1250, 1180, .9, .3); G.later(.32, () => A.tone(1250, 1190, .7, .1)); G.en.xray(true); return true; };
  // 鉤索落點：平台邊緣會拉上去，高牆則停在牆前
  S.aim = () => {
    const o = cam.position, d = cam.getWorldDirection(new V()), L = W.rayWorld(o, d, REACH, .08); if (L >= REACH - .1) return { ok: false, why: '太遠了' }; if (L < 3) return { ok: false, why: '太近了' };
    const p = o.clone().addScaledVector(d, L), h = Math.hypot(d.x, d.z) || .01, ux = d.x / h, uz = d.z / h, lim = W.HALF - .6, fit = (x, z) => { if (Math.abs(x) > lim || Math.abs(z) > lim) return null; const y = api.footH(x, z), c = W.ceil(x, z); return y > 8 || y < -1.5 || (c < 99 && (y >= c || y + 1.8 > c)) ? null : y; };
    if (W.ceil(p.x, p.z) < p.y + .25 && W.ceil(p.x, p.z) > W.ground(p.x, p.z)) return { ok: false, why: '鉤不住屋頂' };
    for (let s = -.1; s < 1.7; s += .15) { const x = p.x + ux * s, z = p.z + uz * s, y = fit(x, z); if (y === null || y - p.y > 3.2 || y - p.y < -.7) continue; if (s > .3 || y - p.y < .3) return { ok: true, p, to: new V(x, y, z), L }; }
    for (let s = .5; s < 1.6; s += .2) { const x = p.x - ux * s, z = p.z - uz * s, y = fit(x, z); if (y === null) continue; if (y - p.y > .4) continue; return { ok: true, p, to: new V(x, Math.max(y, p.y - 1.7), z), L }; }
    return { ok: false, why: '站不住' };
  };
  const hook = () => {
    if (api.carry()) { big('兩手都滿了', '先把電芯放好'); A.play('err', .4); return false; } const a = S.aim(); if (!a.ok) { A.play('err', .4); big(a.why, '鉤索找平台邊緣或地面'); return false; }
    cut(); const from = P.pos.clone(), T = clamp(from.distanceTo(a.to) / 24, .22, 1.3); S.fly = { from, to: a.to, p: a.p, t: -.12, T }; P.slide = 0; P.ground = false; A.play('thrust', .6, 1.9, 0, .18); A.play('click', .7, .7); G.later(.12, () => { A.play('hit1', .5, .8); G.fx.spray(a.p, 8, 4, '#ffd9a0', .04); }); return true;
  };
  // 飛行中由這裡移動玩家；每 10 公分檢查一次，碰到過不去的牆就停在牆前
  S.move = dt => {
    const f = S.fly; if (!f) return false; P.hurtT += dt; P.smooth = (P.smooth || 0) * Math.exp(-dt * 14); f.t += dt; if (f.t < 0) { P.vel.set(0, 0, 0); return true; }
    const k = Math.min(1, f.t / f.T), e = k * k * (3 - 2 * k) * .5 + k * .5, y0 = P.pos.y; t1.set(f.from.x + (f.to.x - f.from.x) * e, f.from.y + (f.to.y - f.from.y) * Math.min(1, e * 1.3) + Math.sin(e * Math.PI) * .25, f.from.z + (f.to.z - f.from.z) * e); const dx = t1.x - P.pos.x, dz = t1.z - P.pos.z, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .1)); let stop = false;
    for (let i = 1; i <= n && !stop; i++) { const x = P.pos.x + dx / n, z = P.pos.z + dz / n, g = api.footH(x, z), want = y0 + (t1.y - y0) * i / n; let y = Math.max(want, g); const c = W.ceil(x, z); if (c < 99 && y + 1.78 > c) y = c - 1.78; if (g - Math.min(P.pos.y, want) > 2.3 || g > 8.2 || y < g - .02) { stop = true; break; } P.pos.set(x, y, z); }
    const hv = Math.hypot(f.to.x - f.from.x, f.to.z - f.from.z) || 1; P.vel.set((f.to.x - f.from.x) / hv * 5, 0, (f.to.z - f.from.z) / hv * 5); P.eye += (1.7 - P.eye) * Math.min(1, dt * 12); if (stop || k >= 1) { S.fly = null; P.vel.y = stop ? 2 : 0; P.jumps = Math.max(P.jumps, 1); P.wj = 0; if (!stop) A.burst(320, 1, .14, .3); } return true;
  };
  S.jump = () => { const f = S.fly; if (!f || f.t < 0) return false; const d = t1.copy(f.to).sub(P.pos).setY(0).normalize(); S.fly = null; P.vel.set(d.x * 11, 7.5, d.z * 11); P.kick = .25; return true; };

  // ── 每格 ──
  S.update = dt => {
    if (!tip.v && api.rel() && G.en.list.some(e => !e.calm && !e.asleep && e.pos.distanceTo(P.pos) < 5)) { tip.v = 1; G.say('小滿', `來不及換彈就${TOUCH ? '點「割刀」' : `按 ${G.kt('KeyV')} 揮刀`}，被刀打倒的機械一定會掉補血包。`, 5); }
    S.act = Math.max(0, S.act - dt); S.cd = Math.max(0, S.cd - dt); if (S.kn > 0) { S.kn -= dt; if (!struck && S.kn < KT - HIT) { struck = true; strike(); } }
    if (S.son > 0) { S.son -= dt; if ((markT -= dt) <= 0) { markT = .25; for (const e of G.en.list) if (e.pos.distanceTo(P.pos) < FAR) e.mark = .4; S.marks = api.goods(FAR); G.en.xray(true); } if (S.son <= 0) { S.son = 0; S.marks = []; G.en.xray(false); A.tone(900, 420, .3, .12); } }
  };
  const K = [ // 時間、位置、角度
    [0, -.34, -.46, -.34, .5, -.4, .5], [.17, -.36, -.13, -.44, .55, -.75, .9], [.30, -.10, -.10, -.60, .05, .15, .25], [.46, .20, -.20, -.52, -.25, 1.05, -.5], [.62, .16, -.30, -.44, -.3, 1.1, -.6], [1, -.25, -.62, -.30, .3, .2, .2]];
  S.view = (dt, gun) => { // 回傳槍要壓低多少（0~1）
    const on = S.kn > 0 || S.fly, u = 1 - S.kn / KT; let low = 0; kn.visible = S.kn > 0; if (kn.visible) { kb.scale.z = 1 + .16 * edge(); glow.visible = shock() > 0; } const lh = gun.obj.lh === undefined ? gun.obj.lh = gun.obj.getObjectByName('handL') || null : gun.obj.lh; if (lh) lh.visible = !(S.kn > 0);
    if (S.kn > 0) { let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], q = clamp((u - a[0]) / (b[0] - a[0]), 0, 1), s = q * q * (3 - 2 * q), m = j => a[j] + (b[j] - a[j]) * s, nar = innerWidth < innerHeight ? .55 : 1; kn.position.set(m(1) * nar, m(2) + (vary > 0 ? 0 : .03), m(3)); kn.rotation.set(m(4), -m(5), m(6) + (vary > 0 ? 0 : .5)); low = Math.sin(clamp(u * 1.15, 0, 1) * Math.PI); }
    rope.visible = claw.visible = !!S.fly; if (S.fly) { const q = clamp((S.fly.t + .12) / .12, 0, 1), a = t1.set(-.34, -.42, -.75).applyQuaternion(cam.quaternion).add(cam.position), b = t2.copy(a).lerp(S.fly.p, q); claw.position.copy(b); claw.lookAt(S.fly.p.x * 2 - a.x, S.fly.p.y * 2 - a.y, S.fly.p.z * 2 - a.z); rope.position.copy(a); rope.lookAt(b); rope.scale.z = a.distanceTo(b); low = Math.max(low, .5); } return on ? low : 0;
  };
  S.fx = dt => { for (let i = waves.length - 1; i >= 0; i--) { const w = waves[i]; w.t += dt; const k = w.t / w.T; if (k >= 1) { scene.remove(w.m); w.m.material.dispose(); waves.splice(i, 1); continue; } const q = 1 - (1 - k) ** 2; w.m.scale.set(.4 + w.r * q, w.h * (1 - k * .5), .4 + w.r * q); w.m.material.uniforms.a.value = w.a * (1 - k) ** .8; w.m.material.uniforms.t.value = G.time; } if (G.state !== 'play' && G.state !== 'pause') S.marks = []; };

  // ── 介面 ──
  let hk = '';
  S.hud = () => {
    const c = cur(), on = S.son > 0 || S.act > 0, p = S.son > 0 ? S.son / SONAR : on ? S.act / (c.place || 8) : S.ch / S.need(), r = S.ready(), k = `${c.im}|${p.toFixed(2)}|${r}|${on}`; if (k !== hk) { hk = k; for (const i of ['skl', 'tsk']) { const e = $(i); e.style.setProperty('--p', p * 100 + '%'); e.classList.toggle('rdy', r); e.classList.toggle('act', on); const im = e.querySelector('img'), s = `ui/${c.im}.webp`; if (!im.src.endsWith(s)) { im.src = s; im.alt = c.n; } } }
    let h = ''; if (r && id() === 'hook' && !S.fly && G.state === 'play') { aimed = S.aim(); h = aimed.ok ? 'on' : 'no'; } if ($('hkm').className !== h) $('hkm').className = h;
  };
  S.swap = k => { api.choose(k); S.ch = S.act = 0; S.son = Math.min(S.son, .01); };
  S.pick = box => box.replaceChildren(...Object.entries(SKILL).map(([k, c]) => { const ok = open(c), b = el('button', 'cls sk'), im = new Image(), t = el('span'); im.src = `ui/${c.im}.webp`; im.alt = ''; t.append(el('strong', '', c.n), el('span', '', ok ? c.d : `等級 ${c.lv} 解鎖`)); b.disabled = !ok; b.title = c.d; b.append(im, t); b.setAttribute('aria-pressed', id() === k); b.onclick = () => { api.choose(k); A.play('click', .5); for (const i of ['sk1', 'sk2']) S.pick($(i)); }; return b; }));
  return S;
}
