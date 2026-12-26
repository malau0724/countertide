// 壓縮 GLB：法線改 8 位元、頂點色改 8 位元（KHR_mesh_quantization，three.js 內建支援）。node tools/pack.mjs countertide/models
import fs from 'fs'; import path from 'path';
const dir = process.argv[2]; let A = 0, B = 0;
for (const n of fs.readdirSync(dir).filter(f => f.endsWith('.glb'))) {
  const f = path.join(dir, n), b = fs.readFileSync(f), jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl)), bin = b.subarray(28 + jl); A += b.length;
  if (j.extensionsUsed?.includes('KHR_mesh_quantization')) { B += b.length; continue; }
  const N = new Set(), C = new Set(); for (const m of j.meshes) for (const p of m.primitives) { if (p.attributes.NORMAL != null) N.add(p.attributes.NORMAL); if (p.attributes.COLOR_0 != null) C.add(p.attributes.COLOR_0); }
  const views = j.bufferViews.map(v => bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength));
  const T = { 5126: [4, 'getFloat32', 1], 5123: [2, 'getUint16', 65535], 5121: [1, 'getUint8', 255] }, W = { VEC3: 3, VEC4: 4 };
  for (const [S, isN] of [[N, 1], [C, 0]]) for (const i of S) {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView]; if (a.byteOffset || v.byteStride) throw Error(n + ' 交錯格式'); const [sz, get, mx] = T[a.componentType], w = W[a.type], d = views[a.bufferView], dv = new DataView(d.buffer, d.byteOffset, d.byteLength), o = Buffer.alloc(a.count * 4);
    for (let k = 0; k < a.count; k++) for (let c = 0; c < 4; c++) { const x = c < w ? dv[get]((k * w + c) * sz, true) / mx : isN ? 0 : 1; if (isN) o.writeInt8(Math.round(Math.max(-1, Math.min(1, x)) * 127), k * 4 + c); else o[k * 4 + c] = Math.round(Math.max(0, Math.min(1, x)) * 255); }
    a.componentType = isN ? 5120 : 5121; a.normalized = true; a.type = isN ? 'VEC3' : 'VEC4'; delete a.min; delete a.max; if (isN) v.byteStride = 4; views[a.bufferView] = o;
  }
  let off = 0; const parts = views.map((d, i) => { j.bufferViews[i].byteOffset = off; j.bufferViews[i].byteLength = d.length; const p = (4 - d.length % 4) % 4; off += d.length + p; return Buffer.concat([d, Buffer.alloc(p)]); }), body = Buffer.concat(parts); j.buffers = [{ byteLength: body.length }];
  j.extensionsUsed = [...(j.extensionsUsed || []), 'KHR_mesh_quantization']; j.extensionsRequired = [...(j.extensionsRequired || []), 'KHR_mesh_quantization'];
  let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]); const h = Buffer.alloc(20), h2 = Buffer.alloc(8); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + body.length, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16); h2.writeUInt32LE(body.length, 0); h2.write('BIN\0', 4); const out = Buffer.concat([h, js, h2, body]); fs.writeFileSync(f, out); B += out.length;
}
console.log((A / 1e6).toFixed(1), 'MB ->', (B / 1e6).toFixed(1), 'MB');
