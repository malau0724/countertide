// 火花、煙霧、曳光、電弧、彈痕、警示圈：全部用物件池，避免遊戲中配置記憶體
import * as THREE from 'three';
import { ground } from './world.js';
const V = THREE.Vector3, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new V(), Z = new V(0, 0, 1), a = new V(), b3 = new V(), gp = new V(), gd = new V(), col = new THREE.Color(), OFF = new THREE.Matrix4().makeScale(0, 0, 0), R = Math.random;
function canvasTex(n, f) { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export const flashTex = () => canvasTex(128, (g, n) => { g.translate(n / 2, n / 2); const r = g.createRadialGradient(0, 0, 0, 0, 0, 40); r.addColorStop(0, '#fff'); r.addColorStop(.3, 'rgba(255,235,200,.8)'); r.addColorStop(1, 'rgba(255,160,60,0)'); g.fillStyle = r; g.fillRect(-64, -64, 128, 128); for (let i = 0; i < 7; i++) { g.save(); g.rotate(i * .9 + (i % 2) * .3); const L = i % 2 ? 60 : 40, l = g.createLinearGradient(0, 0, L, 0); l.addColorStop(0, 'rgba(255,240,210,.95)'); l.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(0, -5); g.lineTo(L, 0); g.lineTo(0, 5); g.fill(); g.restore(); } });
export class FX {
  constructor(scene, low) {
    const inst = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; for (let i = 0; i < n; i++) { o.setMatrixAt(i, OFF); o.setColorAt(i, col.set('#fff')); } scene.add(o); return o; };
    this.n = low ? 160 : 340; this.p = Array.from({ length: this.n }, () => ({ life: 0, pos: new V(), v: new V() })); this.pi = 0;
    this.sp = inst(new THREE.OctahedronGeometry(.62, 0), new THREE.MeshBasicMaterial(), this.n);
    const rod = new THREE.CylinderGeometry(.5, .5, 1, 6, 1, true).rotateX(Math.PI / 2), add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
    this.tr = Array.from({ length: 40 }, () => ({ life: 0, a: new V(), b: new V(), w: 0 })); this.ti = 0; this.tm = inst(rod, new THREE.MeshBasicMaterial({ ...add, opacity: .85 }), 40);
    this.ax = low ? 260 : 520; this.am = inst(rod, new THREE.MeshBasicMaterial({ ...add, color: new THREE.Color(.9, 3.4, 2.5) }), this.ax); this.arcs = [];
    // 軟粒子：煙（一般混合）與火光（加亮）共用一組點
    const K = this.K = low ? 110 : 240; this.s = Array.from({ length: K }, () => ({ life: 0, pos: new V(), v: new V(), c: new THREE.Color() })); this.si = 0; const g = this.sg = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(K * 3), 3)); g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(K * 4), 4)); g.setAttribute('info', new THREE.BufferAttribute(new Float32Array(K * 3), 3));
    this.sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { px: { value: 900 } },
      vertexShader: 'attribute vec4 tint;attribute vec3 info;varying vec4 c;varying vec3 f;uniform float px;void main(){c=tint;f=info;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(info.x*px/max(.6,-p.z),900.);c.a*=smoothstep(.4+info.x*.15,1.2+info.x*1.3,-p.z);}',
      fragmentShader: `varying vec4 c;varying vec3 f;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),k=fract(p);k=k*k*(3.-2.*k);return mix(mix(h(i),h(i+vec2(1,0)),k.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),k.x),k.y);}
        void main(){vec2 u=gl_PointCoord*2.-1.;float r=length(u);if(r>1.||c.a<.004)discard;float w=n(u*2.1+f.y*17.)*.6+n(u*4.7+f.y*31.)*.4;float a=smoothstep(1.,.15,r+(w-.45)*.85)*c.a;float lit=.62+.55*smoothstep(-.7,.8,-u.y*.6+w-.3);
        gl_FragColor=vec4(c.rgb*mix(lit,1.,f.z)*a,a*(1.-f.z));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }` });
    const pts = new THREE.Points(g, this.sm); pts.frustumCulled = false; pts.renderOrder = 4; scene.add(pts);
    // 彈痕
    const dt = canvasTex(64, (g, n) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, 'rgba(8,8,8,.95)'); r.addColorStop(.22, 'rgba(14,12,10,.85)'); r.addColorStop(.34, 'rgba(120,110,95,.5)'); r.addColorStop(.6, 'rgba(30,24,18,.28)'); r.addColorStop(1, 'rgba(20,16,12,0)'); g.fillStyle = r; g.fillRect(0, 0, n, n); });
    this.dm = inst(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: dt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 80); this.di = 0;
    const rg = new THREE.RingGeometry(.90, 1, 56).rotateX(-Math.PI / 2), dg = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
    this.rings = Array.from({ length: 18 }, () => { const mt = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, .4, .15), transparent: true, depthWrite: false }), g = new THREE.Group(), r = new THREE.Mesh(rg, mt), d = new THREE.Mesh(dg, mt.clone()); d.material.opacity = .25; g.add(r, d); g.visible = false; scene.add(g); return { g, d, t: 0, T: 1 }; }); this.ri = 0;
    this.light = new THREE.PointLight('#ff9a5a', 0, 22, 1.8); scene.add(this.light); this.lt = 0;
  }
  part(p, v, life, size, c, grav = 14) { const o = this.p[this.pi], i = this.pi; this.pi = (this.pi + 1) % this.n; o.life = o.max = life; o.pos.copy(p); o.v.copy(v); o.s = size; o.g = grav; this.sp.setColorAt(i, c.isColor ? c : col.set(c)); this.sp.instanceColor.needsUpdate = true; }
  spray(p, n, spd, c, size = .05, dir, grav, life = .55) { for (let i = 0; i < n; i++) { a.set(R() - .5, R() - .35, R() - .5).normalize().multiplyScalar(spd * (.3 + R() * .9)); if (dir) a.addScaledVector(dir, spd * .7); this.part(p, a, life * (.5 + R() * .8), size * (.6 + R() * .8), c, grav); } }
  // glow=1 為加亮火光，0 為煙
  puff(p, size, grow, life, c, alpha, glow = 0, up = .6, spread = 0) { const o = this.s[this.si]; this.si = (this.si + 1) % this.K; o.life = o.max = life; o.pos.copy(p); if (spread) o.pos.add(a.set(R() - .5, R() - .3, R() - .5).multiplyScalar(spread)); o.v.set((R() - .5) * .9, up * (.6 + R() * .8), (R() - .5) * .9); o.s = size; o.gr = grow; o.c.set(c); o.al = alpha; o.gl = glow; o.sd = R(); }
  // 往前噴的火焰
  flame(p, d, spd, life) { const o = this.s[this.si]; this.puff(p, .2, 1.3, life, R() < .4 ? '#ffc65a' : '#ff6a1c', 1, .55, 0); o.v.copy(d).multiplyScalar(spd).add(a.set((R() - .5) * 1.6, (R() - .4) * 1.6, (R() - .5) * 1.6)); }
  // 往前推的水浪
  gush(p, d, far) { const n = this.K < 200 ? 7 : 13; for (let i = 0; i < n; i++) { const o = this.s[this.si]; this.puff(p, .25, 3.2, .42, i % 3 ? '#a9d6cf' : '#e8fff8', .34, 0, 0); o.v.copy(d).multiplyScalar(far * (1.5 + R() * 1.1)).add(a.set(R() - .5, (R() - .5) * .5, R() - .5).multiplyScalar(far * 1.1)); } this.spray(gp.copy(d).multiplyScalar(1.6).add(p), n * 3, far * .9, '#a9d6cf', .032, gd.copy(d).multiplyScalar(1.6), 9, .42); }
  tracer(from, to, w, c) { const i = this.ti, t = this.tr[i]; this.ti = (i + 1) % 40; t.a.copy(from); t.b.copy(to); t.w = w; t.life = .07; this.tm.setColorAt(i, c); this.tm.instanceColor.needsUpdate = true; }
  arc(from, to, life = .2) { this.arcs.push({ a: from.clone(), b: to.clone(), life }); }
  impact(p, n, size = .13) { q.setFromUnitVectors(Z, n); this.dm.setMatrixAt(this.di, m4.compose(a.copy(p).addScaledVector(n, .012), q, s.setScalar(size * (.8 + R() * .5)))); this.di = (this.di + 1) % 80; this.dm.instanceMatrix.needsUpdate = true; this.spray(p, 4, 4.5, '#ffc88a', .022, n, 12, .3); this.puff(p, .22, .9, .55, '#9c948a', .34, 0, .5); }
  boom(p, R0, c) { const r = Math.min(R0, 2.2 + R0 * .2), k = Math.max(c.r, c.g, c.b), hot = b3.set(c.r / k, c.g / k, c.b / k); const H = new THREE.Color(hot.x * 7 + .1, hot.y * 8.5 + .1, hot.z * 5);
    this.flash(p, 60 + R0 * 40, .22, c); for (let i = 0; i < 6; i++) this.puff(p, r * .5, r * 1.2, .9 + R() * .8, R() < .5 ? '#1c1b1a' : '#3a3632', .72, 0, 1.7, r * .8); for (let i = 0; i < 7; i++) this.puff(p, r * .7, r * 1.3, .32 + R() * .22, col.copy(H).multiplyScalar(i < 3 ? .75 : .3), 1, .12, 1.4, r * .75); this.puff(p, r * 2, r * 1.4, .15, H, .6, 1, 0);
    this.spray(p, 18, 10, c, .055); this.spray(p, 10, 6, '#28302f', .12, null, 12, 1); }
  ring(x, z, r, T) { const k = this.rings[this.ri]; this.ri = (this.ri + 1) % 18; k.g.position.set(x, ground(x, z, 0) + .06, z); k.g.scale.set(r, 1, r); k.t = k.T = T; k.g.visible = true; }
  flash(p, i, t, c) { this.light.position.copy(p); this.light.color.copy(c); this.light.color.multiplyScalar(1 / Math.max(c.r, c.g, c.b)); this.li = i; this.lt = this.lT = t; }
  clear() { for (const o of this.p) o.life = 0; for (const o of this.s) o.life = 0; for (const r of this.rings) { r.t = 0; r.g.visible = false; } this.arcs.length = 0; for (let i = 0; i < 80; i++) this.dm.setMatrixAt(i, OFF); this.dm.instanceMatrix.needsUpdate = true; }
  update(dt) {
    this.p.forEach((o, i) => {
      if (o.life <= 0) { if (o.on) { this.sp.setMatrixAt(i, OFF); o.on = false; } return; } o.on = true; o.life -= dt; o.v.y -= o.g * dt; o.pos.addScaledVector(o.v, dt);
      if (o.g > 0 && o.v.y < 0) { const g = ground(o.pos.x, o.pos.z, -9); if (o.pos.y < g && o.pos.y > g - .6) { o.pos.y = g; o.v.y *= -.35; o.v.x *= .6; o.v.z *= .6; } }
      const k = o.s * Math.max(0, Math.min(1, o.life / o.max * 1.6)), L = o.v.length(); if (L > .5) q.setFromUnitVectors(Z, a.copy(o.v).divideScalar(L)); s.set(k, k, k * (1 + L * .38)); this.sp.setMatrixAt(i, m4.compose(o.pos, q, s));
    }); this.sp.instanceMatrix.needsUpdate = true;
    const P = this.sg.attributes.position, T = this.sg.attributes.tint, I = this.sg.attributes.info;
    this.s.forEach((o, i) => { if (o.life <= 0) { T.array[i * 4 + 3] = 0; return; } o.life -= dt; const k = 1 - Math.max(0, o.life / o.max); o.pos.addScaledVector(o.v, dt); o.v.multiplyScalar(1 - dt * 1.2); P.setXYZ(i, o.pos.x, o.pos.y, o.pos.z); T.setXYZW(i, o.c.r, o.c.g, o.c.b, o.al * Math.min(1, k * 12 + .3) * (1 - k) ** 1.4); I.setXYZ(i, o.s + o.gr * (1 - (1 - k) ** 2), o.sd, o.gl); }); P.needsUpdate = T.needsUpdate = I.needsUpdate = true;
    const seg = (A, B, w) => { a.subVectors(B, A); const L = a.length() || .01; q.setFromUnitVectors(Z, a.divideScalar(L)); s.set(w, w, L); return m4.compose(b3.copy(A).addScaledVector(a, L / 2), q, s); };
    this.tr.forEach((t, i) => { if (t.life <= 0) { if (t.on) { this.tm.setMatrixAt(i, OFF); t.on = false; } return; } t.on = true; t.life -= dt; this.tm.setMatrixAt(i, seg(t.a, t.b, t.w * Math.max(0, t.life / .07))); }); this.tm.instanceMatrix.needsUpdate = true;
    let n = 0; const A = this._a ||= new V(), B = this._b ||= new V();
    for (let i = this.arcs.length - 1; i >= 0; i--) { const c = this.arcs[i]; c.life -= dt; if (c.life <= 0) { this.arcs.splice(i, 1); continue; } const J = Math.min(.5, c.a.distanceTo(c.b) * .12);
      for (let k = 0; k < 3; k++) { A.copy(c.a); for (let j = 1; j <= 9 && n < this.ax; j++) { B.lerpVectors(c.a, c.b, j / 9); if (j < 9) B.add(a.set(R() - .5, R() - .5, R() - .5).multiplyScalar(J * 2)); this.am.setMatrixAt(n++, seg(A, B, k ? .012 : .034)); A.copy(B); } } }
    this.am.count = n; this.am.instanceMatrix.needsUpdate = true;
    for (const r of this.rings) if (r.t > 0) { r.t -= dt; if (r.t <= 0) r.g.visible = false; const k = 1 - Math.max(0, r.t / r.T); r.d.scale.set(k, 1, k); }
    this.lt = Math.max(0, this.lt - dt); this.light.intensity = this.lt > 0 ? this.li * this.lt / this.lT : 0;
  }
}
