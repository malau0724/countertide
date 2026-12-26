// 把所有 GLB 合成一個 gzip 壓縮包（座標 16 位元＋差分＋高低位元組分離）。node tools/bundle.mjs <glb資料夾> <輸出檔>
import fs from 'fs'; import path from 'path'; import zlib from 'zlib';
const [,, dir, out] = process.argv, CN = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, SZ = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const planes = (n, w, f) => { const o = Buffer.alloc(n * w); for (let i = 0; i < n; i++) { const v = f(i); for (let b = 0; b < w; b++) o[b * n + i] = (v >>> (8 * b)) & 255; } return o; };
const files = [], parts = []; let raw = 0;
for (const n of fs.readdirSync(dir).filter(f => f.endsWith('.glb')).sort()) {
  const b = fs.readFileSync(path.join(dir, n)), jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl)), bin = b.subarray(28 + jl), enc = []; raw += b.length;
  j.bufferViews.forEach((v, i) => {
    const d = Buffer.from(bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)), A = j.accessors.filter(a => a.bufferView === i), a = A[0]; let e = { t: 0, l: d.length }, o = d;
    if (A.length === 1 && !a.byteOffset) {
      const c = CN[a.type], N = a.count;
      if (a.componentType === 5126) { // 浮點 -> 每軸 16 位元
        const F = new Float32Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.length)), lo = [], sc = []; o = [];
        for (let k = 0; k < c; k++) { let a0 = 1e30, a1 = -1e30; for (let q = 0; q < N; q++) { const x = F[q * c + k]; a0 = Math.min(a0, x); a1 = Math.max(a1, x); } lo.push(a0); sc.push((a1 - a0) / 65535 || 0); let p = 0; o.push(planes(N, 2, q => { const x = sc[k] ? Math.round((F[q * c + k] - a0) / sc[k]) : 0, r = (x - p) & 65535; p = x; return r; })); }
        o = Buffer.concat(o); e = { t: 1, l: d.length, n: N, c, lo, sc };
      } else if (a.type === 'SCALAR') { const w = SZ[a.componentType]; if (w > 1) { let p = 0; const g = w === 4 ? q => d.readUInt32LE(q * 4) : q => d.readUInt16LE(q * 2); o = planes(N, 4, q => { const x = g(q), r = x - p; p = x; return (r << 1) ^ (r >> 31); }); e = { t: 2, l: d.length, n: N, w }; } }
      else if (d.length === N * 4) { let P = [0, 0, 0, 0]; o = Buffer.alloc(N * 4); for (let k = 0; k < 4; k++) for (let q = 0, p = 0; q < N; q++) { const x = d[q * 4 + k]; o[k * N + q] = x - p; p = x; } e = { t: 3, l: d.length, n: N }; }
    }
    e.s = o.length; enc.push(e); parts.push(o);
  }); files.push({ n: n.slice(0, -4), j, e: enc });
}
const h = Buffer.from(JSON.stringify(files)), hl = Buffer.alloc(4); hl.writeUInt32LE(h.length); const z = zlib.gzipSync(Buffer.concat([hl, h, ...parts]), { level: 9 }); fs.writeFileSync(out, z); console.log((raw / 1e6).toFixed(1), 'MB ->', (z.length / 1e6).toFixed(1), 'MB');
