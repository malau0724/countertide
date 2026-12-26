// 解開 tools/bundle.mjs 做的模型壓縮包，還原成 GLTFLoader 看得懂的 GLB
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
function restore(e, d) {
  if (!e.t) return d; const n = e.n;
  if (e.t === 1) { const o = new Float32Array(n * e.c); for (let k = 0; k < e.c; k++) { const b = k * n * 2; let p = 0; for (let q = 0; q < n; q++) { p = (p + d[b + q] + (d[b + n + q] << 8)) & 65535; o[q * e.c + k] = e.lo[k] + p * e.sc[k]; } } return new Uint8Array(o.buffer); }
  if (e.t === 2) { const o = e.w === 4 ? new Uint32Array(n) : new Uint16Array(n); let p = 0; for (let q = 0; q < n; q++) { const z = (d[q] | d[n + q] << 8 | d[2 * n + q] << 16 | d[3 * n + q] << 24) >>> 0; p += (z >>> 1) ^ -(z & 1); o[q] = p; } return new Uint8Array(o.buffer); }
  const o = new Uint8Array(n * 4); for (let k = 0; k < 4; k++) { let p = 0; for (let q = 0; q < n; q++) { p = (p + d[k * n + q]) & 255; o[q * 4 + k] = p; } } return o;
}
export async function loadPack(url, size, onBytes) {
  const res = await fetch(url); if (!res.ok) throw Object.assign(Error('models ' + res.status), { deny: res.status >= 400 && res.status < 500 }); const rd = res.body.getReader(), ch = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; ch.push(value); got += value.length; onBytes(Math.min(1, got / size)); }
  let blob = new Blob(ch); const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer()); if (head[0] === 31 && head[1] === 139) blob = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob();
  const all = new Uint8Array(await blob.arrayBuffer()), hl = new DataView(all.buffer).getUint32(0, true), files = JSON.parse(new TextDecoder().decode(all.subarray(4, 4 + hl))), gl = new GLTFLoader(), out = {}; let at = 4 + hl;
  const jobs = []; for (const { n, j, e } of files) {
    const V = e.map(x => { const v = restore(x, all.subarray(at, at + x.s)); at += x.s; return v; });
    // 貼圖自己解碼，不經過 blob 網址
    const ims = (j.images || []).map(i => createImageBitmap(new Blob([V[i.bufferView]], { type: i.mimeType }), { colorSpaceConversion: 'none' })), T = (j.textures || []).map(t => t.source ?? 0), want = {};
    for (const m of j.materials || []) { const p = m.pbrMetallicRoughness || {}; want[m.name] = { map: p.baseColorTexture?.index, nor: m.normalTexture?.index, arm: p.metallicRoughnessTexture?.index }; delete p.baseColorTexture; delete p.metallicRoughnessTexture; delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture; delete m.extensions; }
    const used = new Set((j.images || []).map(i => i.bufferView)); delete j.images; delete j.textures; delete j.samplers;
    let off = 0; V.forEach((v, i) => { if (used.has(i)) V[i] = v = new Uint8Array(4); j.bufferViews[i].byteOffset = off; j.bufferViews[i].byteLength = v.length; off += (v.length + 3) & ~3; }); j.buffers = [{ byteLength: off }];
    let js = new TextEncoder().encode(JSON.stringify(j)); const jp = (js.length + 3) & ~3, b = new Uint8Array(28 + jp + off), dv = new DataView(b.buffer); dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, b.length, true); dv.setUint32(12, jp, true); dv.setUint32(16, 0x4e4f534a, true); b.fill(32, 20, 20 + jp); b.set(js, 20); dv.setUint32(20 + jp, off, true); dv.setUint32(24 + jp, 0x4e4942, true); V.forEach((v, i) => b.set(v, 28 + jp + j.bufferViews[i].byteOffset));
    jobs.push((async () => { const s = (await gl.parseAsync(b.buffer, '')).scene, I = await Promise.all(ims), made = {}; const tx = (i, srgb) => { if (i == null) return null; const t = made[i] ||= new THREE.Texture(I[T[i]]); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t; };
      const seen = new Set(); s.traverse(o => { const m = o.material, w = m && want[m.name]; if (!w || seen.has(m) || !I.length) return; seen.add(m); m.map = tx(w.map, 1); m.normalMap = tx(w.nor); m.roughnessMap = m.metalnessMap = tx(w.arm); m.needsUpdate = true; }); out[n] = s; })());
  } await Promise.all(jobs); return out;
}
