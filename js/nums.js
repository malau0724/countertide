// 傷害數字：打中時從命中點飄起來。白＝身體、黃＝弱點、灰＝打在硬殼上；被信號左輪標記的底下多一條紅線
import * as THREE from 'three';
const v = new THREE.Vector3(), R = Math.random;
export function makeNums(G, { cam, $, TOUCH, cfg }) {
  const L = [], pool = [], MAX = TOUCH ? 14 : 26, X = { list: L }, box = $('dns');
  const drop = i => { const n = L.splice(i, 1)[0]; n.el.hidden = true; pool.push(n.el); };
  X.hit = (e, d, crit, hard, at) => {
    if (!cfg.dn || !(d >= .5) || G.state !== 'play') return; const k = hard ? 'h' : crit ? 'c' : 'n';
    let n = L.find(q => q.e === e && q.k === k && q.t < .12); // 散彈和爆炸同時打中很多下：合成一個數字
    if (!n) {
      if (L.length >= MAX) drop(0); const el = pool.pop() || box.appendChild(document.createElement('b')); n = { el, e, k, v: 0, t: 0, x: (R() - .5) * 46, p: new THREE.Vector3() };
      if (at && at !== e.pos) n.p.copy(at); else { G.en.center(e, n.p); n.p.y += e.T.r * .7; } L.push(n); el.className = k + (e.tg > 0 ? ' t' : ''); el.hidden = false; }
    n.v += d; n.el.textContent = Math.round(n.v).toLocaleString();
  };
  X.clear = () => { while (L.length) drop(0); };
  X.update = dt => {
    if (!L.length) return; const w = innerWidth / 2, h = innerHeight / 2;
    for (let i = L.length - 1; i >= 0; i--) {
      const n = L[i]; if ((n.t += dt) > .8 || G.state === 'menu') { drop(i); continue; } v.copy(n.p).project(cam); if (v.z > 1) { n.el.style.opacity = 0; continue; }
      const q = n.t / .8, s = 1 + Math.max(0, .1 - n.t) * 4; n.el.style.opacity = Math.min(1, (1 - q) * 2.2); n.el.style.transform = `translate(${(v.x * w + w + n.x * (.35 + q)).toFixed(1)}px,${(h - v.y * h - 14 - 46 * (1 - (1 - q) ** 2)).toFixed(1)}px) translate(-50%,-50%) scale(${s.toFixed(2)})`;
    }
  };
  return X;
}
