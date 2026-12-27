// 場景：高度場碰撞、導航、天空、海面、材質與道具擺放
import * as THREE from 'three';
import L from './layout.js';
export let HALF = L.half;
export const SUN = new THREE.Vector3(-0.62, 0.26, -0.74).normalize();
// 天氣：所有天空、海面、材質共用。nite 黑夜、storm 暴風、fl 閃電、wet 積水、amp 浪高、lamp 光束落點 (x, z, 半徑, 亮度)
export const ENV = { nite: { value: 0 }, storm: { value: 0 }, fl: { value: 0 }, wt: { value: 0 }, wet: { value: 0 }, mist: { value: new THREE.Vector4(0, 0, 0, 0) }, amp: { value: 1 }, lamp: { value: new THREE.Vector4(0, 0, 8, 0) }, half: { value: 32 }, bake: { value: 1 } };
const POSTS = [[-26.5, -27], [-26.5, -15], [-21.5, -27], [-21.5, -15]]; // 起重機腳
export const DYNS = L.dyn, PUMPS = L.pump, RAMPS = L.ramp;

// ── 碰撞：0.25 公尺高度格；RF 是天花板高度（99 代表露天），屋頂厚 1 公尺 ──
const Q = 4; let N, H, RI, RF, RAMP, M, CH, WALL, SOLID, cur, BI; // SOLID：塔、牆、起重機腳，誰都過不去
const fill = (x0, z0, x1, z1, h, inside, A = H, op = Math.max) => {
  for (let j = Math.max(0, Math.floor((z0 + HALF) * Q)); j < Math.min(N, Math.ceil((z1 + HALF) * Q)); j++) for (let i = Math.max(0, Math.floor((x0 + HALF) * Q)); i < Math.min(N, Math.ceil((x1 + HALF) * Q)); i++) {
    const x = (i + .5) / Q - HALF, z = (j + .5) / Q - HALF; if (x < x0 || x > x1 || z < z0 || z > z1 || (inside && !inside(x, z))) continue; const k = j * N + i; A[k] = op(A[k], h); }
};
const disc = (x, z, r, h) => fill(x - r, z - r, x + r, z + r, h, (a, b) => (a - x) ** 2 + (b - z) ** 2 <= r * r);
export const COVH = { shelf: 2.1, car: 1.5, bunk: 1.8, winch: 1.2, xfmr: 2.4, coil: 1.1, bus: 2.8 }, BOX = { crate: [.45, .72], chest: [.5, .7], locker: [.42, 1.95], safe: [.5, 1.25] };
// 切換地圖：重建高度格與導航格
export function setMap(L) {
  if (cur === L) return; cur = L; HALF = L.half; ENV.half.value = HALF; N = HALF * 2 * Q; M = HALF * 2; H = new Float32Array(N * N); RI = new Int8Array(N * N).fill(-1); RF = new Float32Array(N * N).fill(99); RAMP = L.ramp;
  for (const [a, b, c, d, h] of [...L.plat || [], ...L.deck || []]) fill(a, b, c, d, h);
  for (const [x, z, r, c, h] of L.oct) fill(x - r, z - r, x + r, z + r, h, (a, b) => Math.abs(a - x) + Math.abs(b - z) <= 2 * r - c);
  for (const [a, b, c, d, h] of L.hall || []) fill(a, b, c, d, h);
  for (const [a, b, c, d, h] of L.roof || []) fill(a, b, c, d, h, null, RF, Math.min);
  for (const [a, b, c, d] of L.block || []) fill(a, b, c, d, 13);
  BOARDS.length = 0; BI = L.block ? new Uint8Array(N * N) : null;
  for (const [ax, c, a, b, y, , , doors] of L.seg || []) { const X = ax === 'x', put = (u, v, h, A, op) => X ? fill(u, c, v, c + .5, h, null, A, op) : fill(c, u, c + .5, v, h, null, A, op); let u = a; for (const [d0, d1, , h] of [...doors].sort((p, q) => p[0] - q[0])) { put(u, d0, 13); put(d0, d1, y + h, RF, Math.min); u = d1; } put(u, b, 13);
    if (BI) for (const [d0, d1, kind, h, sill] of doors) { BOARDS.push({ i: BOARDS.length, X, c: c + .25, a: d0, b: d1, x: X ? (d0 + d1) / 2 : c + .25, z: X ? c + .25 : (d0 + d1) / 2, y, sill, top: y + h, win: kind === 'win', hp: 0, t: 0 }); if (sill) put(d0, d1, y + sill, H); put(d0, d1, BOARDS.length, BI); } }
  if (L.bow) { const [x0, x1, zc, w] = L.bow; fill(x0, zc - w, x1, zc + w, 13, (x, z) => Math.abs(z - zc) <= w * Math.sqrt((x - x0) / (x1 - x0))); }
  for (const [x, z, r, h] of [...L.tower, ...(L.tank || []), ...(L.rock || [])]) disc(x, z, r, h);
  for (const [x, z] of L.post || []) disc(x, z, .34, 9);
  for (const [x, z, t] of L.boat || []) fill(x - (t ? 1.15 : 3.4), z - (t ? 3.4 : 1.15), x + (t ? 1.15 : 3.4), z + (t ? 3.4 : 1.15), 1.5);
  for (const [a, b, c, d, y] of L.cont) fill(a, b, c, d, y + 2.5);
  for (const [a, b, c, d, y, k] of L.cover) fill(a, b, c, d, y + (COVH[k] || 1));
  for (const [a, b, c, d, y] of L.cab || []) fill(a, b, c, d, y + 1.8);
  for (const [x, z] of L.crane ? [[-2.5, -6], [-2.5, 6], [2.5, -6], [2.5, 6]].map(([a, b]) => [a + L.crane[0], b + L.crane[1]]) : L.block ? [] : POSTS) fill(x - .38, z - .5, x + .38, z + .5, 12);
  for (const [x, y, z] of L.drum) disc(x, z, .3, y + .92);
  for (const [x, y, z] of L.pump || []) disc(x, z, .55, y + 1.1);
  for (const [id, x, y, z, r] of L.station || []) if (id === 'rack') for (const k of [-.85, 0, .85]) disc(x + Math.cos(r) * k, z - Math.sin(r) * k, .48, y + 2.5); else disc(x, z, id === 'gate' || id === 'ev' ? .38 : id === 'forge' || id === 'mod' ? .68 : .55, y + (id === 'gate' ? 1.2 : id === 'ev' ? 1.4 : 2.2));
  for (const [x, y, z] of L.dyn || []) disc(x, z, .8, y + 1.2);
  for (const k in L.beacon || {}) { const [x, z, y] = L.beacon[k]; disc(x, z, .4, y + 1.2); }
  RAMP.forEach((r, n) => { for (let j = (r[1] + HALF) * Q; j < (r[3] + HALF) * Q; j++) for (let i = (r[0] + HALF) * Q; i < (r[2] + HALF) * Q; i++) RI[j * N + i] = n; });
  L.lootY = (L.loot || []).map(([x, z, , k]) => { const y = ground(x, z); disc(x, z, BOX[k][0], y + BOX[k][1]); return y; });
  for (const d of L.door || []) fill(d[0], d[1], d[2], d[3], 13); nav();
}
// 可以釘木板的門窗：hp 0～PLANKS，大於 0 就誰都過不去，但子彈穿得過縫隙
export const BOARDS = [], PLANKS = 5;
export const boardAt = (x, z) => { if (!BI) return null; const i = Math.floor((x + HALF) * Q), j = Math.floor((z + HALF) * Q); return i < 0 || j < 0 || i >= N || j >= N ? null : BOARDS[BI[j * N + i] - 1] || null; };
export const shut = (x, z) => { const b = boardAt(x, z); return b && b.hp > 0 ? b : null; };
// 兩點之間有沒有釘著的木板
export const between = (x0, z0, x1, z1) => { if (!BI) return null; const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .2); for (let i = 0; i <= n; i++) { const b = shut(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n); if (b) return b; } return null; };
// 開關上鎖的門
export function setDoor(i, shut) { const d = cur.door[i]; fill(d[0], d[1], d[2], d[3], shut ? 13 : d[4], null, H, (a, b) => b); nav(); }
// 海底隧道的防火門：放下時誰都過不去
export function setFire(L, shut) { for (const d of L) fill(d[0], d[1], d[2], d[3], shut ? 13 : d[4], null, H, (a, b) => b); nav(); }
export const ceil = (x, z) => { const i = Math.floor((x + HALF) * Q), j = Math.floor((z + HALF) * Q); return i < 0 || j < 0 || i >= N || j >= N ? 99 : RF[j * N + i]; };
const slab = (x, y, z) => { const c = ceil(x, z); return y > c && y < c + 1; };
export const roofHit = p => slab(p.x, p.y, p.z);
// 站在屋頂上方時，地面就是屋頂
export const groundAt = (x, z, y, out) => { const c = ceil(x, z); return y > c ? c + 1 : ground(x, z, out); };

// 釘著木板的開口對走路的人和殭屍來說是牆；raw 是給子彈和視線用的，穿得過縫隙
export function ground(x, z, out = 60) { return BI && shut(x, z) ? 13 : raw(x, z, out); }
export const reach = (a, b) => !BI || (!between(a.x, a.z, b.x, b.z) && canSee({ x: a.x, y: a.y + 1.1, z: a.z }, { x: b.x, y: b.y + 1.1, z: b.z }));
function raw(x, z, out = 60) {
  const i = Math.floor((x + HALF) * Q), j = Math.floor((z + HALF) * Q);
  if (i < 0 || j < 0 || i >= N || j >= N) return out;
  const k = j * N + i, n = RI[k];
  if (n < 0) return H[k];
  const r = RAMP[n], t = r[4] === 'x' ? (x - r[0]) / (r[2] - r[0]) : (z - r[1]) / (r[3] - r[1]);
  return r[5] + (r[6] - r[5]) * t;
}
// 沿射線步進，回傳撞到地形的距離
export function rayWorld(o, d, max, step = 0.12) {
  for (let t = step; t < max; t += step) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < raw(x, z, -8) || slab(x, y, z)) return t - step * .5; }
  return max;
}
// 彈著點的表面法線
export function normalAt(p, d, out) {
  if (d.y > 0 && slab(p.x + d.x * .1, p.y + d.y * .1, p.z + d.z * .1)) return out.set(0, -1, 0);
  const g = ground(p.x - d.x * .16, p.z - d.z * .16, -8); if (p.y - d.y * .16 < g + .2 && g > -5 && d.y < 0 && p.y > g - .2) return out.set(0, 1, 0);
  const hx = ground(p.x - d.x * .2, p.z, -8) < p.y, hz = ground(p.x, p.z - d.z * .2, -8) < p.y;
  if (hx && hz) return out.set(-d.x, 0, -d.z).normalize(); if (hx) return out.set(-Math.sign(d.x), 0, 0); return out.set(0, 0, -Math.sign(d.z) || 1);
}
export function canSee(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz) || 1, n = Math.ceil(l / .4);
  for (let i = 1; i < n; i++) { const t = i / n; const x = a.x + dx * t, y = a.y + dy * t, z = a.z + dz * t; if (y < raw(x, z, -8) || slab(x, y, z)) return false; }
  return true;
}

let BC;
// 流場導航：由玩家位置向外擴散；climb=true 時清淤機可以爬牆
function nav() {
  const old = CH?.length === M * M; if (!old) { CH = new Float32Array(M * M); WALL = new Uint8Array(M * M); SOLID = new Uint8Array(M * M); } WALL.fill(0); SOLID.fill(0);
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { let m = ground(i - HALF + .5, j - HALF + .5); if (RI[(j * Q + 2) * N + i * Q + 2] < 0) for (let a = 0; a < Q; a++) for (let b = 0; b < Q; b++) { const h = ground(i - HALF + (a + .5) / Q, j - HALF + (b + .5) / Q); if (h > 8) SOLID[j * M + i] = 1; else m = m > 8 ? h : Math.max(m, h); } CH[j * M + i] = m; }
  if (BI) { BC = new Uint8Array(M * M); BOARDS.forEach((b, n) => { for (let u = b.a; u < b.b; u++) { const i = Math.floor((b.X ? u : b.c) + HALF), j = Math.floor((b.X ? b.c : u) + HALF); BC[j * M + i] = n + 1; } }); }
  for (let j = 1; j < M - 1; j++) for (let i = 1; i < M - 1; i++) { const h = CH[j * M + i]; for (const d of [1, -1, M, -M]) if (Math.abs(CH[j * M + i + d] - h) > .7) WALL[j * M + i] = 1; }
}
setMap(L);
const DIRS = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];
export class Flow {
  constructor(climb) { this.climb = climb; this.d = new Int32Array(M * M).fill(1e9); }
  update(x, z) {
    if (this.d.length !== M * M) this.d = new Int32Array(M * M); const d = this.d; d.fill(1e9);
    const ci = v => Math.max(0, Math.min(M - 1, Math.floor(v + HALF))), s = ci(z) * M + ci(x), q = [[s]];
    d[s] = 0;
    const near = () => { for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const i = (s % M) + a, j = ((s / M) | 0) + b, n = j * M + i, c = 60 + Math.round(Math.hypot(a, b) * 12); if (i < 0 || j < 0 || i >= M || j >= M || SOLID[n] || n === s) continue; if (c < d[n]) { d[n] = c; (q[c] ||= []).push(n); } } };
    let got = 0; for (let c = 0; c <= q.length; c++) {
      if (c === q.length) { if (this.climb || got > 40) break; got = 1e9; near(); c = 59; continue; } // 玩家站在箱頂、走不到時，改走到附近
      const b = q[c]; if (!b) continue;
      for (const k of b) {
        if (d[k] !== c) continue; got++;
        const i = k % M, j = (k / M) | 0;
        for (const [a, e, w] of DIRS) {
          const x2 = i + a, z2 = j + e; if (x2 < 0 || z2 < 0 || x2 >= M || z2 >= M) continue;
          const n = z2 * M + x2, up = CH[k] - CH[n]; let cost = w; if (SOLID[n] || (w === 14 && (SOLID[j * M + x2] || SOLID[z2 * M + i]))) continue;
          if (w === 14 && (Math.abs(CH[j * M + x2] - CH[n]) > .7 || Math.abs(CH[z2 * M + i] - CH[n]) > .7)) continue;
          if (up > .7) { if (!this.climb || up > 6) continue; cost += 25 + up * 12 | 0; }
          if (BI && this.climb && BC[n]) { const b = BOARDS[BC[n] - 1]; if (b.hp > 0) cost += 30 + b.hp * 8 | 0; }
          if (!this.climb && WALL[n]) cost += 12;
          const nd = c + cost; if (nd < d[n]) { d[n] = nd; (q[nd] ||= []).push(n); }
        }
      }
    }
  }
  dir(x, z, out) {
    if (this.d.length !== M * M) { out.set(0, 0, 0); return false; }
    const i = Math.max(0, Math.min(M - 1, Math.floor(x + HALF))), j = Math.max(0, Math.min(M - 1, Math.floor(z + HALF)));
    let best = SOLID[j * M + i] && this.d[j * M + i] ? 1e9 : this.d[j * M + i], bi = 0, bj = 0;
    for (const [a, e, w] of DIRS) {
      const x2 = i + a, z2 = j + e; if (x2 < 0 || z2 < 0 || x2 >= M || z2 >= M) continue;
      const n = z2 * M + x2, up = CH[n] - CH[j * M + i]; if (SOLID[n] && this.d[n]) continue;
      if (up > .7 && !this.climb) continue;
      if (w === 14 && (SOLID[j * M + x2] || SOLID[z2 * M + i] || Math.abs(CH[j * M + x2] - CH[j * M + i]) > .7 || Math.abs(CH[z2 * M + i] - CH[j * M + i]) > .7)) continue;
      if (this.d[n] < best) { if (SOLID[j * M + i]) { const cx = i + a - HALF + .5, cz = j + e - HALF + .5; let hit = false; for (let t = .15; t < 1 && !hit; t += .14) hit = ground(x + (cx - x) * t, z + (cz - z) * t) > 8; if (hit) continue; } best = this.d[n]; bi = a; bj = e; }
    }
    out.set(i + bi - HALF + .5 - x, 0, j + bj - HALF + .5 - z);
    if (!bi && !bj) out.set(0, 0, 0); else out.normalize();
    return best < 1e9;
  }
}
// 雷達底圖：直接由高度格畫出
export function radarMap() {
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const h = ground((i + .5) / Q - HALF, (j + .5) / Q - HALF), k = (j * N + i) * 4, a = h < .3 ? 26 : h < 1.4 ? 80 : 56 + Math.min(h, 5) * 24; im.data[k] = 214; im.data[k + 1] = 232; im.data[k + 2] = 226; im.data[k + 3] = a; }
  g.putImageData(im, 0, 0); return c;
}

// ── 天空與海 ──
export const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return vn(p)*.55+vn(p*2.1+3.7)*.29+vn(p*4.3+9.1)*.16;}`;
// HDR 天空貼圖只存上半球；讓貼圖裡的太陽對準 SUN
const ROT = Math.atan2(SUN.z, SUN.x) - (.5996 - .5) * Math.PI * 2;
const SKY = /* glsl */`
uniform sampler2D skyT;uniform float nite,storm,fl,wt;
vec3 night(vec3 d){float y=max(d.y,0.),m=max(dot(d,vec3(${SUN.x.toFixed(4)},${SUN.y.toFixed(4)},${SUN.z.toFixed(4)})),0.);vec2 q=d.xz/(y+.17)*.85;
  float a=fb(q+wt*vec2(.021,.013)),b=fb(q*2.4-wt*vec2(.034,.012)+7.),k=a*.66+b*.34,cl=smoothstep(mix(.47,.20,storm),mix(.74,.52,storm),k);
  vec3 n=mix(vec3(.030,.050,.070),vec3(.007,.012,.024),smoothstep(0.,.5,y));vec2 g=d.xz/(y+.25)*120.;float st=h21(floor(g));n+=vec3(.75,.85,1.)*step(.9965,st)*smoothstep(.45,.05,length(fract(g)-.5))*smoothstep(.06,.3,y)*1.3;
  n+=vec3(.16,.21,.28)*(pow(m,9.)*.7+pow(m,60.)*1.2)+vec3(5.,5.4,6.)*smoothstep(.99935,.9996,m);
  vec3 c=mix(vec3(.010,.014,.020),vec3(.055,.072,.090),smoothstep(.32,.72,b))*mix(1.,.72,storm)+vec3(.22,.28,.36)*pow(m,7.)*(1.-k)*mix(1.,.35,storm);
  n=mix(n,c,cl*mix(.92,1.,storm));n=mix(n,vec3(.034,.050,.062),smoothstep(.14,0.,y)*.75);
  return n+fl*vec3(.50,.66,1.)*(.10+.95*smoothstep(.35,.75,b)*smoothstep(.2,.8,a*1.3));}
vec3 sky(vec3 d){if(nite>.997)return night(d);float u=(atan(d.z,d.x)-(${ROT.toFixed(5)}))*.15915494+.5,v=asin(clamp(d.y,0.,1.))*.63661977;
  vec3 x=min(pow(texture2D(skyT,vec2(u,v*.996+.002)).rgb,vec3(2.2)),vec3(.984));x=x/(1.-x);return nite<.003?x:mix(x*mix(vec3(1.),vec3(.55,.42,.62),nite),night(d),nite);}`;
export function makeSky(tex, env) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { skyT: { value: tex.sky }, mist: ENV.mist, nite: ENV.nite, storm: ENV.storm, fl: ENV.fl, wt: ENV.wt },
    vertexShader: env ? 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}' : 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec4 mist;${NOISE}${SKY}void main(){vec3 n=normalize(d),c=sky(n);${env ? 'c=min(c,vec3(9.));c=mix(vec3(.13,.135,.12)*mix(1.,.13,nite),c,smoothstep(-.06,.02,n.y));' : ''}gl_FragColor=vec4(c${env ? '' : '*mix(vec3(.80,.83,.90),vec3(1.),nite)'},1.);${env ? '' : 'gl_FragColor.rgb=mix(gl_FragColor.rgb,mist.rgb,min(1.,mist.a*40.)*(1.-.5*smoothstep(.1,1.,n.y)));'}\n${env ? '' : '#include <tonemapping_fragment>\n#include <colorspace_fragment>'}\n}` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), m); s.frustumCulled = false; s.renderOrder = -5; return s;
}
export function makeWater(tex) {
  const m = new THREE.ShaderMaterial({ transparent: true, uniforms: { skyT: { value: tex.sky }, wT: { value: tex.water }, mist: ENV.mist, sun: { value: SUN }, t: { value: 0 }, lvl: { value: -3 }, live: { value: 0 }, nite: ENV.nite, storm: ENV.storm, fl: ENV.fl, wt: ENV.wt, amp: ENV.amp, lamp: ENV.lamp, hf: ENV.half },
    vertexShader: `uniform float t,amp,hf;varying vec3 w;varying float hgt;void main(){vec4 p=modelMatrix*vec4(position,1.);float o=smoothstep(hf+1.,hf+18.,max(abs(p.x),abs(p.z)))*(1.-smoothstep(90.,108.,length(p.xz)));
      hgt=(sin(p.x*.16+t*.9)*.42+sin(p.z*.21-t*.7+p.x*.07)*.40+sin((p.x-p.z)*.37+t*1.3)*.16)*o*amp;p.y+=hgt;w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `uniform vec4 mist;uniform float t,lvl,live,hf;uniform vec3 sun;uniform vec4 lamp;uniform sampler2D wT;varying vec3 w;varying float hgt;${NOISE}${SKY}
      void main(){vec2 p=w.xz;vec3 v=cameraPosition-w;float dist=length(v);v/=dist;
      vec3 a=texture2D(wT,p/24.+t*vec2(.011,.006)).rgb,b=texture2D(wT,p.yx/9.3-t*vec2(.017,.012)).rgb,c2=texture2D(wT,p/61.-t*vec2(.004,.006)).rgb,s3=texture2D(wT,p/3.1+t*vec2(.05,-.034)).rgb;
      float e=max(abs(p.x),abs(p.y)),ins=1.-smoothstep(hf-.4,hf+.6,e),k=1./(1.+dist*.010);
      vec2 g=((a.rg-.5)*1.15+(b.rg-.5)*.75+(c2.rg-.5)*.8+(s3.rg-.5)*.45*k)*mix(1.,.30,ins);
      vec3 n=normalize(vec3(g.x*mix(.55,1.,k),1.,g.y*mix(.55,1.,k)));vec3 r=reflect(-v,n);r.y=abs(r.y)+.01;r=normalize(r);
      float f=.03+.97*pow(1.-max(dot(n,v),0.),5.);f=mix(f,min(f,.62),smoothstep(30.,260.,dist));
      float crest=clamp((a.b+b.b)*.5+hgt*.5,0.,1.5);
      vec3 deep=mix(vec3(.004,.035,.045),vec3(.02,.13,.125),smoothstep(.35,1.1,crest));
      deep+=vec3(.05,.16,.11)*pow(max(dot(-v,sun),0.),3.)*smoothstep(.5,1.1,crest);
      deep*=mix(1.,.26,nite);vec3 c=mix(deep,min(sky(r),vec3(6.))*mix(vec3(1.),vec3(.50,.62,.64),ins),f*mix(1.,.86,ins));
      c+=mix(vec3(9.,6.2,3.4),vec3(.8,1.,1.3)*(1.-storm*.8),nite)*pow(max(dot(r,sun),0.),700.)*2.2;
      float fo=fb(p*.9+t*vec2(.25,-.15))*.6+b.b*.5,foam=smoothstep(2.6,0.,abs(e-hf-.9))*step(lvl,.05)*step(hf,40.)*smoothstep(.52,.74,fo);
      foam+=smoothstep(.98,1.25,crest)*smoothstep(.45,.7,fo)*(1.-ins)*.6;foam+=ins*smoothstep(.72,.82,fo)*.16;
      c=mix(c,vec3(.92,.88,.80)*1.15*mix(1.,.10,nite)+fl*vec3(.3,.38,.5),clamp(foam,0.,.85));
      if(lamp.w>.001){float q=length(p-lamp.xy)/lamp.z,lp=(exp(-q*q*2.2)+.10*exp(-q*1.2))*lamp.w;c+=vec3(1.,.90,.70)*lp*(.16+foam*1.6+crest*.35+f*.9);}
      float vq=abs(fb(p*.55+vec2(t*.45,-t*.3))-.5),vein=smoothstep(fwidth(vq)*1.6+.004,0.,vq)*ins*live*(.35+.65*step(.45,vn(p*.4-t*1.7)));c+=vec3(.10,1.1,.74)*vein*.9;
      c=mix(c,sky(normalize(vec3(-v.x,.012,-v.z))),smoothstep(90.,620.,dist)*.92);
      c=mix(mist.rgb,c,exp(-dist*dist*mist.a*mist.a));
      gl_FragColor=vec4(c,mix(1.,.56+f*.4,ins));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
  const g2 = new THREE.PlaneGeometry(220, 220, 110, 110).rotateX(-Math.PI / 2), grp = new THREE.Group(), near = new THREE.Mesh(g2, m), far = new THREE.Mesh(new THREE.RingGeometry(109, 1100, 72, 1).rotateX(-Math.PI / 2), m);
  far.position.y = -.12; grp.add(near, far); grp.userData.u = m.uniforms; return grp;
}

export const BAKE = { value: new THREE.Vector2(6, 6) }; // 烘好的室內燈、窗光的亮度
// ── 材質 ──
// Kit：顏色在頂點色，uv1＝(金屬度, 粗糙度)，金屬度 2 代表發光
export function kitMat(tex, { glow = 2.6, grime = 0, rim = 0, worn = 0, lit = 0, lc = 'vec3(1.,.70,.40)' } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: tex.paint_d, normalMap: tex.paint_n, roughnessMap: tex.paint_r, roughness: 1, metalness: 1, normalScale: new THREE.Vector2(.55, .55) });
  m.onBeforeCompile = s => { s.uniforms.uWet = ENV.wet; s.uniforms.uNite = ENV.nite; if (lit) s.uniforms.uBake = BAKE;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 uv1;varying vec2 vKit;varying vec3 vWp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvKit=uv1;vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvWp=(modelMatrix*wq).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uWet,uNite;${lit ? 'uniform vec2 uBake;' : ''}varying vec2 vKit;varying vec3 vWp;${NOISE}`)
      .replace('#include <map_fragment>', `vec3 pt=texture2D(map,vMapUv).rgb*${(1 / tex.paint_d.userData.avg).toFixed(3)};diffuseColor.rgb*=mix(vec3(1.),pt,vKit.x>.5?.35:.75);
        ${grime ? `float gr=fb(vWp.xz*.7+vWp.y*vec2(1.9,.35))*fb(vWp.zy*vec2(1.6,.5)+4.);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.42,.31,.24),smoothstep(.27,.46,gr)*${grime.toFixed(2)});` : ''}${worn ? 'diffuseColor.a*=smoothstep(.30,.46,fb(vWp.xz*1.7)+.12*pt.g);' : ''}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(vKit.y*mix(1.,texture2D(roughnessMap,vRoughnessMapUv).g*${(1 / tex.paint_r.userData.avgG).toFixed(3)},.8)*(1.-uWet*.42),.06,1.);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vKit.x>1.5?0.:vKit.x;')
      .replace('#include <emissivemap_fragment>', `if(vKit.x>1.5){totalEmissiveRadiance+=vColor.rgb*${glow.toFixed(2)};diffuseColor.rgb*=.05;}${lit ? 'else totalEmissiveRadiance+=diffuseColor.rgb*vColor.a*vColor.a*' + lc + '*uBake.x*' + (+lit).toFixed(2) + ';' : ''}${rim ? `else{float fr=pow(1.-max(dot(normalize(vViewPosition),normal),0.),3.);totalEmissiveRadiance+=mix(vec3(.9,.62,.42),vec3(.10,.15,.20),uNite)*fr*${rim.toFixed(2)};}` : ''}`);
  };
  m.customProgramCacheKey = () => `kit${glow}|${grime}|${rim}|${worn}|${lit}|${lc}`; return m;
}
const LC = { ferry: 'vec3(1.,.86,.66)', wind: 'vec3(.86,.94,1.)', tunnel: 'vec3(1.,.78,.50)' }; // 每張地圖的燈色，沒寫就是暖黃
const LIKE = { wallg: 'wall', wallr: 'wall', corr2: 'corr', shipw: 'hullin', shipin: 'hullin', carpet: 'wall', tile: 'floor', liner: 'floor' }; // 只換顏色的同款材質
const SRC = { hull: 'plate', hullin: 'plate' }, REP = { hull: 1 / 2.4, hullin: 1 / 2, mud: 1 / 4.5, floor: 1 / 3.2, wall: 1 / 3, plate: 1 / 1.6, top: 1 / 2.2, corr: 1 / 2, plank: 1 / 2 }, TINT = { plank: '#b9a68c', wallg: '#8fa89a', wallr: '#b5705c', corr2: '#9a5a44', shipw: '#f0ebdc', shipin: '#d8d4c4', carpet: '#7a3a34', tile: '#fffdf4', liner: '#d6d8d0', floor: '#c9c6bd', wall: '#cfc8b8', plate: '#c9c4b8', top: '#b9bcb6', corr: '#4d8f92', hull: '#a9563f', hullin: '#8d9a94', mud: '#b9ae9c' };
// 大面積：光照貼圖＋世界座標雜訊（打散重複感、潮位水漬、甲板積水）
function bigMat(kind, tex, port) {
  const vill = typeof port === 'string', k0 = kind; kind = LIKE[kind] || kind; const mud = kind === 'mud', t = n => tex[`${SRC[kind] || kind}_${n}`], own = {}, tt = n => own[n] ||= SRC[kind] ? Object.assign(t(n).clone(), { needsUpdate: true }) : t(n), TY = vill ? '(-1.9)' : port ? '2.55' : '1.12', m = new THREE.MeshStandardMaterial({ map: tt('d'), normalMap: tt('n'), roughnessMap: tt('r'), metalnessMap: tt('r'), roughness: 1, metalness: kind === 'corr' ? .25 : SRC[kind] ? .55 : 1, aoMap: vill ? tex[port] : port ? tex.port : tex.ao, aoMapIntensity: 1, color: TINT[k0], normalScale: new THREE.Vector2(1, 1).multiplyScalar(SRC[kind] ? .3 : 1), ...(mud ? { envMapIntensity: .34 } : null), ...(port && kind === 'top' ? { side: THREE.DoubleSide } : null) });
  for (const n of ['d', 'n', 'r']) tt(n).repeat.setScalar(REP[kind]); const deck = kind === 'floor' && (!port || vill);
  m.onBeforeCompile = s => { s.uniforms.uWet = ENV.wet; s.uniforms.uWt = ENV.wt; if (port) s.uniforms.uBake = BAKE;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;varying vec3 vWn;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;vWn=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uWet,uWt;${port ? 'uniform vec2 uBake;' : ''}varying vec3 vWp;varying vec3 vWn;${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        ${kind === 'corr' ? `diffuseColor.rgb*=${(1 / tex.corr_d.userData.avg * .8).toFixed(3)};` : ''}
        float oc=texture2D(aoMap,vAoMapUv).r,up=step(.6,vWn.y),fl=step(.6,abs(vWn.y));vec2 q=mix(vec2(vWp.x+vWp.z,vWp.y),vWp.xz,fl);
        float big=fb(q*mix(vec2(.5,.16),vec2(.13),fl));diffuseColor.rgb*=mix(.66,1.22,big)*mix(${port ? '.7' : '.42'},1.,smoothstep(.05,.85,oc));
        ${kind === 'hull' ? 'float ru=smoothstep(.40,.62,fb(q*vec2(.9,.45)+2.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.062,.038)*(.7+.6*fb(q*5.)),ru*.8);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.085,.045)*(.6+.8*fb(q*3.)),smoothstep(3.2,1.2,vWp.y+fb(q*1.1)*1.6)*.75);' : ''}${kind === 'hullin' ? 'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.33)))*' + (k0 === 'shipw' ? 'vec3(1.9,1.88,1.72),vec3(.56,.57,.52),.62)' : k0 === 'shipin' ? 'vec3(1.8,1.76,1.55),vec3(.40,.40,.35),.55)' : 'vec3(1.75,1.7,1.45),vec3(.30,.31,.27),.45)') + ';float ru=smoothstep(.50,.80,fb(q*vec2(2.4,.35)+7.)+.10*smoothstep(1.6,0.,abs(vWp.y-1.2)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.085,.045)*(.7+.6*fb(q*5.)),ru*.8);' : ''}
        ${k0 === 'tile' ? 'vec2 tg=fract(q*vec2(2.5,5.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.49,.44),.45)*mix(.45,1.,step(.035,tg.x)*step(.06,tg.y))*(.82+.36*h21(floor(q*vec2(2.5,5.))));' : ''}
        float streak=smoothstep(.50,.72,fb(vec2((vWp.x+vWp.z)*2.2,vWp.y*.22+5.)))*(1.-fl);diffuseColor.rgb*=mix(vec3(1.),vec3(.60,.50,.42),streak*.7);
        float tide=smoothstep(.22,-.22,vWp.y-${TY}-(fb(q*1.3)-.5)*${port ? '1.1' : '.5'})*(1.-up);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.40,.47,.41),tide*.85);
        float pud=${deck ? 'up*step(vWp.y,.3)*smoothstep(.535-uWet*.10,.575-uWet*.08,fb(vWp.xz*.21+11.))' : mud ? 'smoothstep(.55,.60,fb(vWp.xz*.19+3.))' : '0.'};pud=max(pud,up*uWet*smoothstep(.54,.60,fb(vWp.xz*.37+3.)));
        float damp=${deck ? 'up*step(vWp.y,.3)*smoothstep(.42,.55,fb(vWp.xz*.21+11.))' : mud ? 'smoothstep(.40,.56,fb(vWp.xz*.19+3.))' : '0.'};damp=max(damp,up*uWet*.85);diffuseColor.rgb*=1.-damp*.38-pud*.22;
        float grit=smoothstep(.75,.35,oc)*up;diffuseColor.rgb*=mix(vec3(1.),vec3(.72,.62,.52),grit*.6);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (mud ? 'roughnessFactor=mix(mix(max(roughnessFactor,.82),.62,damp),.17,pud);' : 'roughnessFactor=mix(mix(roughnessFactor,roughnessFactor*.6,max(damp,tide*.8)),.05,pud);'))
      .replace('#include <emissivemap_fragment>', port ? `vec3 bk=texture2D(aoMap,vAoMapUv).rgb;totalEmissiveRadiance+=diffuseColor.rgb*(bk.g*bk.g*${LC[port] || 'vec3(1.,.74,.46)'}*uBake.x+bk.b*bk.b*${vill ? 'vec3(1.,.13,.05)' : 'vec3(.74,.90,1.)'}*uBake.y);` : '#include <emissivemap_fragment>')
      .replace('#include <normal_fragment_maps>', `${port && kind === 'top' ? 'normal=normalize(vNormal);' : '#include <normal_fragment_maps>'}
normal=normalize(mix(normal,nonPerturbedNormal,pud*.97));
        if(uWet>.01&&pud>.05){vec2 rp=vec2(0.);for(int l=0;l<2;l++){vec2 g=vWp.xz*(l==0?1.7:2.6)+float(l)*4.3,i=floor(g);float h=h21(i),tt=fract(uWt*1.25+h*7.);vec2 e=fract(g)-.5-(vec2(h21(i+3.1),h21(i+7.7))-.5)*.4;float L=length(e),q=L-tt*.42;rp+=e/(L+.02)*sin(q*70.)*smoothstep(.09,0.,abs(q))*(1.-tt);}normal=normalize(normal+(viewMatrix*vec4(rp.x,0.,rp.y,0.)).xyz*.42*uWet*pud);}`);
  };
  m.customProgramCacheKey = () => (vill ? 'vill' + (LC[port] ? port : '') : port ? 'port' : 'big') + (kind === 'hullin' || k0 === 'tile' ? k0 : kind); return m;
}

// ── 組裝 ──
export function buildWorld(world, tex, models) {
  const scene = new THREE.Group(); world.add(scene);
  const kit = kitMat(tex, { grime: .75 }), kitC = kitMat(tex, { grime: 1 }), D = new THREE.Object3D(), rnd = i => { const s = Math.sin(i * 91.7 + 3.1) * 43758.5; return s - Math.floor(s); };
  const decal = kitMat(tex, { grime: .9, worn: 1 }); decal.transparent = true; decal.opacity = .82; decal.polygonOffset = true; decal.polygonOffsetFactor = decal.polygonOffsetUnits = -2; decal.depthWrite = false;
  models.level.traverse(o => { if (!o.isMesh) return; const n = o.material.name; if (n.startsWith('big_')) { o.material = bigMat(n.slice(4), tex); o.castShadow = n !== 'big_floor'; } else if (n === 'decal') o.material = decal; else { o.material = kit; o.castShadow = true; } o.receiveShadow = true; }); scene.add(models.level);
  const at = (x, y, z, ry = 0, sx = 1, sy = sx, sz = sx) => { D.position.set(x, y, z); D.rotation.set(0, ry, 0); D.scale.set(sx, sy, sz); D.updateMatrix(); return D.matrix.clone(); };
  const inst = (name, ms, cols, mat) => { models[name].updateMatrixWorld(true); models[name].traverse(o => { if (!o.isMesh) return; const im = new THREE.InstancedMesh(o.geometry, mat || o.material, ms.length), t = new THREE.Matrix4(); ms.forEach((m, i) => { im.setMatrixAt(i, t.multiplyMatrices(m, o.matrixWorld)); if (cols) im.setColorAt(i, cols[i]); }); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); }); };
  const spot = r => { const w = r[2] - r[0], d = r[3] - r[1]; return [(r[0] + r[2]) / 2, r[4], (r[1] + r[3]) / 2, w >= d ? 0 : Math.PI / 2, Math.max(w, d)]; };
  inst('s_cont', L.cont.map((r, i) => { const [x, y, z, ry] = spot(r); return at(x, y, z, ry + (i % 2 ? Math.PI : 0)); }), L.cont.map(r => new THREE.Color(r[5]).multiplyScalar(1.35)), kitC);
  inst('s_tank', L.tank.map(([x, z, r, h], i) => at(x, 0, z, i * 1.9, r, h, r)), null, kitC);
  const cv = k => L.cover.filter(r => r[5] === k).map(spot);
  inst('p_concrete_road_barrier', cv('barrier').map(([x, y, z, r, l]) => at(x, y, z, r, l / 1.54, 1.18, 1.25)));
  inst('p_concrete_road_barrier_02', cv('barrier2').map(([x, y, z, r, l]) => at(x, y, z, r, l / 1.56, .92, 1.5)));
  inst('p_portable_generator', cv('gen').map(([x, y, z, r], i) => at(x, y, z, r + (i % 2 ? Math.PI : 0), 1.9, 1.72, 1.6)));
  inst('s_pipes', cv('pipes').map(([x, y, z, r]) => at(x, y, z, r)), null, kitC);
  const cr = []; cv('crate').forEach(([x, y, z, r], n) => { for (let l = 0; l < 3; l++) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { if (l === 2 && a + b === n % 3) continue; const u = (a - .5) * .98, v = (b - .5) * .52, c = Math.cos(r), s = Math.sin(r); cr.push(at(x + u * c + v * s, y + l * .335, z - u * s + v * c, r + (rnd(cr.length) - .5) * .09, 1.16, 1.12, 1.08)); } }); inst('p_old_military_crate', cr);
  inst('p_utility_box_02', L.cab.map(r => { const [x, y, z, ry, l] = spot(r); return at(x, y, z, ry, l / .92 * .95, 1.6, 2); }));
  const dr = L.drum.map(([x, y, z], i) => at(x, y, z, i * 2.3)); inst('p_barrel_01', dr.filter((_, i) => i % 3)); inst('p_barrel_03', dr.filter((_, i) => i % 3 === 0));
  const put = (name, x, y, z, ry = 0, s = 1, mat = kit) => { const o = models[name].clone(true); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); o.traverse(m => { if (m.isMesh) { m.material = mat; m.castShadow = m.receiveShadow = Math.hypot(x, z) < 45; } }); scene.add(o); return o; };
  const turbine = put('s_turbine', 0, 4, 0), pumps = PUMPS.map(([x, y, z, r]) => put('s_pump', x, y, z, r)); put('s_crane', -24, 0, -21);
  const far = [[120, -210], [-60, -290], [-210, -170], [230, -40], [-260, 40], [170, 190], [-120, 250], [30, 300]].map(([x, z], i) => { const o = put('s_wind', x, -4, z, Math.atan2(SUN.x, SUN.z) + .5, 1, kit); return { r: o.getObjectByName('rotor'), k: .5 + i * .07 }; });
  const dyns = DYNS.map(([x, y, z, r]) => put('s_dyn', x, y, z, r)), lampO = put('s_lamp', 0, 4, 0); dyns.forEach(o => { o.getObjectByName('on').visible = false; });
  put('s_rig', 150, -4, -150, .6); put('s_rig', -170, -4, 120, 2.2);
  const stations = machines(L.station, put);
  return { root: scene, stations, kit, rotor: turbine.getObjectByName('rotor'), pumps, far, dyns, lampO };
}
// 機台：汽水機各自上色
function machines(list, put) {
  const VC = { salt: [.10, .55, .60], rush: [.85, .16, .08], float: [.95, .55, .10], ginger: [.92, .90, .84] }; return list.map(([id, x, y, z, ry]) => {
    const o = put(VC[id] ? 's_vend' : 's_' + id, x, y, z, ry); if (VC[id]) o.traverse(m => { if (!m.isMesh || !/tint/.test(m.name + m.parent.name)) return; const g = m.geometry = m.geometry.clone(), c = g.attributes.color, n = new THREE.BufferAttribute(new Float32Array(c.count * 3), 3); for (let i = 0; i < c.count; i++) n.setXYZ(i, c.getX(i) * VC[id][0], c.getY(i) * VC[id][1], c.getZ(i) * VC[id][2]); g.setAttribute('color', n); });
    const press = o.getObjectByName('press'); return { id, o, pos: new THREE.Vector3(x, y, z), fx: Math.sin(ry), fz: Math.cos(ry), press, py: press?.position.y, lever: o.getObjectByName('lever'), wheel: o.getObjectByName('wheel') }; });
}

// ── 燈下村 ──
export function buildVillage(world, tex, models, V, id = 'vill') {
  const root = new THREE.Group(), kit = kitMat(tex, { grime: .6, glow: 2.4, lit: 1, lc: LC[id] }), kitP = kitMat(tex, { grime: .75 }), kitN = kitMat(tex, { grime: .6, lit: .2, lc: LC[id] }), D = new THREE.Object3D(); world.add(root); // kitN：木板沒有烘焙資料，給一點固定的燈光
  models[id].traverse(o => { if (!o.isMesh) return; const n = o.material.name; if (n.startsWith('big_')) { const k = n.slice(4); o.material = bigMat(k, tex, id); if (/^corr|top/.test(k)) o.material.side = THREE.DoubleSide; o.castShadow = k !== 'floor'; } else { o.material = kit; o.castShadow = true; } o.receiveShadow = true; }); root.add(models[id]);
  const put = (name, x, y, z, ry = 0, s = 1, mat = kitP) => { const o = models[name].clone(true); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); o.traverse(m => { if (m.isMesh) { m.material = mat; m.castShadow = m.receiveShadow = true; } }); root.add(o); return o; };
  const inst = (name, L) => { models[name].updateMatrixWorld(true); models[name].traverse(o => { if (!o.isMesh) return; const im = new THREE.InstancedMesh(o.geometry, o.material, L.length), t = new THREE.Matrix4(); L.forEach(([x, y, z], i) => { D.position.set(x, y, z); D.rotation.set(0, i * 2.3, 0); D.updateMatrix(); im.setMatrixAt(i, t.multiplyMatrices(D.matrix, o.matrixWorld)); }); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); root.add(im); }); };
  inst('p_barrel_01', V.drum.filter((_, i) => i % 3)); inst('p_barrel_03', V.drum.filter((_, i) => i % 3 === 0));
  // 貨櫃、木箱、護欄、發電機：跟其他地圖同一批模型
  const many = (name, ms, cols, mat) => { if (!ms.length) return; models[name].updateMatrixWorld(true); models[name].traverse(o => { if (!o.isMesh) return; const im = new THREE.InstancedMesh(o.geometry, mat || o.material, ms.length), t = new THREE.Matrix4(); ms.forEach((m, i) => { im.setMatrixAt(i, t.multiplyMatrices(m, o.matrixWorld)); if (cols) im.setColorAt(i, cols[i]); }); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); root.add(im); }); };
  const at = (x, y, z, ry = 0, sx = 1, sy = sx, sz = sx) => { D.position.set(x, y, z); D.rotation.set(0, ry, 0); D.scale.set(sx, sy, sz); D.updateMatrix(); return D.matrix.clone(); }, spot = r => { const w = r[2] - r[0], d = r[3] - r[1]; return [(r[0] + r[2]) / 2, r[4], (r[1] + r[3]) / 2, w >= d ? 0 : Math.PI / 2, Math.max(w, d)]; }, cv = k => V.cover.filter(r => r[5] === k).map(spot);
  many('s_cont', V.cont.map((r, i) => { const [x, y, z, ry] = spot(r); return at(x, y, z, ry + (i % 2 ? Math.PI : 0)); }), V.cont.map(r => new THREE.Color(r[5]).multiplyScalar(1.15)), kitMat(tex, { grime: 1 }));
  many('p_concrete_road_barrier', cv('barrier').map(([x, y, z, r, l]) => at(x, y, z, r, l / 1.54, 1.18, 1.25))); many('p_concrete_road_barrier_02', cv('barrier2').map(([x, y, z, r, l]) => at(x, y, z, r, l / 1.56, .92, 1.5)));
  many('p_portable_generator', cv('gen').map(([x, y, z, r], i) => at(x, y, z, r + (i % 2 ? Math.PI : 0), 1.7, 1.72, 1.6)));
  const cr = []; cv('crate').forEach(([x, y, z, r], n) => { for (let l = 0; l < 3; l++) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { if (l === 2 && a + b === n % 3) continue; const u = (a - .5) * .98, v = (b - .5) * .52, c = Math.cos(r), s = Math.sin(r); cr.push(at(x + u * c + v * s, y + l * .335, z - u * s + v * c, r + Math.sin(cr.length * 7) * .04, 1.16, 1.12, 1.08)); } }); many('p_old_military_crate', cr); D.scale.set(1, 1, 1);
  // 風場：塔筒、機艙和會轉的葉片，近的四座加上遠處一排
  const far = id === 'wind' ? [...V.tower.map(([x, z], i) => [x, -1.2, z, 1.3, i]), ...[[120, -150], [-40, -190], [-190, -60], [170, 60], [60, 180], [-130, 150], [10, 240], [-230, 110]].map(([x, z], i) => [x, -4, z, 1.1, i])].map(([x, y, z, s, i], n) => { const o = put('s_wind', x, y, z, Math.atan2(SUN.x, SUN.z) + .5 + (n < 4 ? [.1, -.5, .3, -.2][i] : 0), s); if (n > 3) o.traverse(m => { m.castShadow = false; }); return { r: o.getObjectByName('rotor'), k: n === 2 ? .04 : .32 + (i % 4) * .06 }; }) : [];
  return { root, far, kit: kitN, pumps: V.pump.map(([x, y, z, r]) => put('s_pump', x, y, z, r)), stations: machines(V.station, put) };
}

// ── 沉港 ──
export function buildPort(world, tex, models, kit, X) {
  const scene = new THREE.Group(), L = cur, kitC = kitMat(tex, { grime: 1 }), kitI = kitMat(tex, { glow: 2.2, grime: .55 }), D = new THREE.Object3D(); world.add(scene);
  const decal = kitMat(tex, { grime: .9, worn: 1 }); decal.transparent = true; decal.opacity = .82; decal.polygonOffset = true; decal.polygonOffsetFactor = decal.polygonOffsetUnits = -2; decal.depthWrite = false;
  const pane = new THREE.MeshStandardMaterial({ color: '#1d2c30', roughness: .14, metalness: .2 }); pane.onBeforeCompile = s => { s.uniforms.uBake = BAKE; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uBake;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(.50,.62,.70)*uBake.y*.09;'); };
  models.port.traverse(o => { if (!o.isMesh) return; const n = o.material.name; if (n.startsWith('big_')) { const k = n.slice(4); o.material = bigMat(k, tex, true); o.castShadow = k !== 'mud'; if (k === 'hull') o.material.side = THREE.DoubleSide; } else if (n === 'decal') o.material = decal; else if (n === 'panes') o.material = pane; else { o.material = kit; o.castShadow = true; } o.receiveShadow = true; }); scene.add(models.port);
  const at = (x, y, z, ry = 0, sx = 1, sy = sx, sz = sx) => { D.position.set(x, y, z); D.rotation.set(0, ry, 0); D.scale.set(sx, sy, sz); D.updateMatrix(); return D.matrix.clone(); };
  const inst = (name, ms, cols, mat, part) => { const out = []; models[name].updateMatrixWorld(true); models[name].traverse(o => { if (!o.isMesh || (part && !part(o))) return; const im = new THREE.InstancedMesh(o.geometry, mat || o.material, ms.length), t = new THREE.Matrix4(), base = o.matrixWorld.clone(); ms.forEach((m, i) => { im.setMatrixAt(i, t.multiplyMatrices(m, base)); if (cols) im.setColorAt(i, cols[i]); }); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); im.userData.base = base; scene.add(im); out.push(im); }); return out; };
  const spot = r => { const w = r[2] - r[0], d = r[3] - r[1]; return [(r[0] + r[2]) / 2, r[4], (r[1] + r[3]) / 2, w >= d ? 0 : Math.PI / 2, Math.max(w, d)]; };
  inst('s_cont', L.cont.map((r, i) => { const [x, y, z, ry] = spot(r); return at(x, y, z, ry + (i % 2 ? Math.PI : 0)); }), L.cont.map(r => new THREE.Color(r[5]).multiplyScalar(1.15)), kitC);
  const cv = k => L.cover.filter(r => r[5] === k).map(spot);
  inst('p_concrete_road_barrier', cv('barrier').map(([x, y, z, r, l]) => at(x, y, z, r, l / 1.54, 1.18, 1.25)));
  inst('p_concrete_road_barrier_02', cv('barrier2').map(([x, y, z, r, l]) => at(x, y, z, r, l / 1.56, .92, 1.5)));
  inst('p_portable_generator', cv('gen').map(([x, y, z, r], i) => at(x, y, z, r + (i % 2 ? Math.PI : 0), 1.7, 1.72, 1.6)));
  const cr = []; cv('crate').forEach(([x, y, z, r], n) => { for (let l = 0; l < 3; l++) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { if (l === 2 && a + b === n % 3) continue; const u = (a - .5) * .98, v = (b - .5) * .52, c = Math.cos(r), s = Math.sin(r); cr.push(at(x + u * c + v * s, y + l * .335, z - u * s + v * c, r + Math.sin(cr.length * 7) * .04, 1.16, 1.12, 1.08)); } }); inst('p_old_military_crate', cr);
  for (const [a, b, c, d, h] of L.deck || []) { const g = new THREE.BoxGeometry(c - a, .16, d - b), p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < p.count; i++) u.setXY(i, (Math.abs(n.getX(i)) > .5 ? p.getZ(i) : p.getX(i)) / 1.6, (Math.abs(n.getY(i)) > .5 ? p.getZ(i) : p.getY(i)) / 1.6); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex.plate_d, normalMap: tex.plate_n, roughnessMap: tex.plate_r, metalnessMap: tex.plate_r, metalness: .55, roughness: 1, color: TINT.plate })); m.position.set((a + c) / 2, h - .08, (b + d) / 2); m.castShadow = m.receiveShadow = true; scene.add(m); }
  inst('s_shelf', cv('shelf').map(([x, y, z, r, l]) => at(x, y, z, r, l / 5, 1, 1)), null, kitI); inst('s_desk', cv('desk').map(([x, y, z, r, l]) => at(x, y, z, r, l / 3, 1, 1)), null, kitI);
  const dr = L.drum.map(([x, y, z], i) => at(x, y, z, i * 2.3)); inst('p_barrel_01', dr.filter((_, i) => i % 3)); inst('p_barrel_03', dr.filter((_, i) => i % 3 === 0));
  inst('s_boat', L.boat.map(([x, z, t], i) => at(x, 0, z, (t ? Math.PI / 2 : 0) + (i % 2 ? Math.PI : 0))), null, kitC);
  const put = (name, x, y, z, ry = 0, s = 1, mat = kit) => { const o = models[name].clone(true); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); o.traverse(m => { if (m.isMesh) { m.material = mat; m.castShadow = m.receiveShadow = true; } }); scene.add(o); return o; };
  put('s_crane', L.crane[0], 3, L.crane[1]); const light = put('s_oldlight', L.tower[0][0], 0, L.tower[0][1]), beacons = {}; for (const k in L.beacon) { const [x, z, y, r] = L.beacon[k]; beacons[k] = put('s_beacon', x, y, z, r, 1, kitI); }
  const doors = L.door.map(d => { const X = d[2] - d[0] > d[3] - d[1], o = put('s_door', (d[0] + d[2]) / 2, d[4], (d[1] + d[3]) / 2, X ? 0 : Math.PI / 2, 1, kitI); o.scale.y = d[5] / 2.6; return o; });
  // 容器：每種用一組實例，蓋子另外一組，打開時只改那一格的矩陣
  const boxes = L.loot.map(([x, z, r, k, t], i) => ({ i, k, t, pos: new THREE.Vector3(x, L.lootY[i], z), ry: r })), lids = {}, M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4();
  for (const k of ['locker', 'chest', 'safe']) { const B = boxes.filter(b => b.k === k), ms = B.map(b => at(b.pos.x, b.pos.y, b.pos.z, b.ry)); B.forEach((b, i) => { b.n = i; b.m = ms[i]; }); inst('s_' + k, ms, null, kitI, o => !/lid/.test(o.name + o.parent.name)); lids[k] = inst('s_' + k, ms, null, kitI, o => /lid/.test(o.name + o.parent.name)); }
  { const B = boxes.filter(b => b.k === 'crate'); B.forEach((b, i) => { b.n = i; b.m = at(b.pos.x, b.pos.y + .37, b.pos.z, b.ry + .12, 1.12, 1.1, 1.2); }); inst('p_old_military_crate', B.map(b => at(b.pos.x, b.pos.y, b.pos.z, b.ry, 1.12, 1.1, 1.2))); lids.crate = inst('p_old_military_crate', B.map(b => b.m)); }
  const swing = (b, k) => { for (const im of lids[b.k]) { if (b.k === 'crate') M4.copy(b.m).multiply(M5.makeRotationY(k * .55)).setPosition(b.pos.x + Math.sin(b.ry) * k * .1, b.pos.y + .37, b.pos.z + Math.cos(b.ry) * k * .1); else { const p = im.userData.base.elements; M4.copy(b.m).multiply(M5.makeTranslation(p[12], p[13], p[14])).multiply(b.k === 'chest' ? M5.makeRotationX(-k * 1.75) : M5.makeRotationY(-k * 1.9)); } im.setMatrixAt(b.n, M4); im.instanceMatrix.needsUpdate = true; } };
  const kitP = kitMat(tex, { grime: .75 }), mk = (...a) => put(...a, 1, kitP), pumps = X.pump.map(([x, y, z, r]) => mk('s_pump', x, y, z, r)), stations = machines(X.station, mk);
  return { root: scene, doors, boxes, swing, beacons, light, kitI, pumps, stations, extra: [...pumps, ...stations.map(s => s.o)] };
}
