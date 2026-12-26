// 檢查燈下村地圖：畫出俯視圖，確認每個出生邊、機台、角落都走得到，以及木板釘上後的路線
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const T = fs.mkdtempSync(path.join(process.env.TEMP, 'mt')); for (const f of ['layout.js', 'layout_vill.js']) fs.copyFileSync('countertide/js/' + f, path.join(T, f)); fs.writeFileSync(path.join(T, 'package.json'), '{"type":"module"}');
fs.writeFileSync(path.join(T, 'three.js'), 'const C=class{constructor(...a){this.a=a}normalize(){return this}};export const Vector2=C;export const Vector3=class extends C{constructor(x,y,z){super();this.x=x;this.y=y;this.z=z}},Vector4=C;');
fs.writeFileSync(path.join(T, 'world.js'), fs.readFileSync('countertide/js/world.js', 'utf8').replace("from 'three'", "from './three.js'"));
const W = await import(pathToFileURL(path.join(T, 'world.js'))), L = (await import(pathToFileURL(path.join(T, 'layout_vill.js')))).default; W.setMap(L);
const h = L.half, M = h * 2, F = new W.Flow(true); let bad = 0;
const at = (x, z) => F.d[Math.floor(z + h) * M + Math.floor(x + h)], edge = []; for (let u = -31.4; u <= 31.4; u += 2.09) for (const e of [[u, -31.4], [u, 31.4], [-31.4, u], [31.4, u]]) edge.push(e);
const run = n => { F.update(L.start[0], L.start[2]); let mx = 0; for (const [x, z] of edge) { if (at(x, z) >= 1e9) { bad++; console.log('走不到', n, x, z); } else mx = Math.max(mx, at(x, z)); } console.log(n, '最遠路程', (mx / 10).toFixed(0), '公尺'); };
run('全開'); console.log('門窗', W.BOARDS.length); for (const b of W.BOARDS) b.hp = W.PLANKS; run('全封'); for (const b of W.BOARDS) b.hp = b.win ? 5 : 0; run('只封窗'); for (const b of W.BOARDS) b.hp = 0; F.update(L.start[0], L.start[2]);
for (const [id, x, y, z, r] of L.station) { const X = x + Math.sin(r) * .95, Z = z + Math.cos(r) * .95; if (at(X, Z) >= 1e9 || Math.abs(W.ground(X, Z) - y) > .3) { bad++; console.log('機台前面走不到', id, X, Z, W.ground(X, Z)); } }
for (const [x, y, z] of L.pump) { let ok = 0; for (let a = 0; a < 8; a++) { const X = x + Math.cos(a * .785) * 1.2, Z = z + Math.sin(a * .785) * 1.2; if (at(X, Z) < 1e9 && Math.abs(W.ground(X, Z) - y) < .3) ok++; } if (ok < 3) { bad++; console.log('補給筒走不到', x, z, ok); } }
const ST = new Set([...L.station.map(s => Math.floor(s[3] + h) * M + Math.floor(s[1] + h))]), PU = new Set(L.pump.map(s => Math.floor(s[2] + h) * M + Math.floor(s[0] + h)));
for (let j = 0; j < M; j++) { let s = ''; for (let i = 0; i < M; i++) { const x = i - h + .5, z = j - h + .5, n = j * M + i, b = W.BOARDS.find(b => (b.X ? x > b.a && x < b.b && Math.abs(z - b.c) < .6 && Math.floor(b.c + h) === j : z > b.a && z < b.b && Math.floor(b.c + h) === i)), g = W.ground(x, z); s += ST.has(n) ? 'S' : PU.has(n) ? '+' : b ? (b.win ? 'w' : 'D') : F.d[n] >= 1e9 ? '#' : g > 2 ? '=' : g > .3 ? 'o' : '.'; } console.log(s); }
console.log('問題', bad);
