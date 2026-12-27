// 圖片轉 webp（用本機 Edge 的畫布，不必另外裝工具）。node tools/webp.mjs <檔案或資料夾> <輸出資料夾>
// .jpg 直接轉檔；.glb 把裡面的貼圖換成 webp（法線與粗糙度縮到 512，顏色維持原尺寸），輸出同名 .glb
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const [,, src, out] = process.argv, port = 9700 + (process.pid % 200), dir = path.join(os.tmpdir(), 'webp_' + process.pid); fs.mkdirSync(out, { recursive: true });
const E = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const W = ms => new Promise(r => setTimeout(r, ms)); let T; for (let i = 0; i < 60 && !T; i++) { await W(250); try { T = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch { } }
const ws = new WebSocket(T.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let id = 0; const P = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); P.get(d.id)?.(d); P.delete(d.id); };
const ev = s => new Promise(r => { const i = ++id; P.set(i, r); ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: `(async()=>{${s}})()`, awaitPromise: true, returnByValue: true } })); }).then(r => { if (r.result.exceptionDetails) throw Error(r.result.exceptionDetails.exception.description); return r.result.result.value; });
const conv = async (b, type, q, max) => Buffer.from(await ev(`const u=Uint8Array.from(atob('${b.toString('base64')}'),c=>c.charCodeAt(0)),i=await createImageBitmap(new Blob([u],{type:'${type}'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'}),k=Math.min(1,${max}/Math.max(i.width,i.height)),c=new OffscreenCanvas(Math.round(i.width*k),Math.round(i.height*k)),g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(i,0,0,c.width,c.height);const o=new Uint8Array(await (await c.convertToBlob({type:'image/webp',quality:${q}})).arrayBuffer());let s='';for(let n=0;n<o.length;n+=32768)s+=String.fromCharCode(...o.subarray(n,n+32768));return btoa(s)`), 'base64');
let a = 0, z = 0; const L = fs.statSync(src).isDirectory() ? fs.readdirSync(src).map(f => path.join(src, f)) : [src];
for (const f of L) {
  const n = path.basename(f), b = fs.readFileSync(f); let o;
  if (/\.jpg$/.test(n)) o = await conv(b, 'image/jpeg', /_n\./.test(n) ? .88 : /_[dr]\.|water/.test(n) ? .8 : n === 'sky.jpg' ? .96 : .84, 4096);
  else if (/\.glb$/.test(n)) {
    const jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl)), bin = b.subarray(28 + jl); if (!j.images?.length) continue; const V = j.bufferViews.map(v => bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength));
    for (const i of j.images) if (i.mimeType !== 'image/webp') { const col = /diff/.test(i.name || ''); V[i.bufferView] = await conv(V[i.bufferView], i.mimeType, col ? .8 : .84, col ? 1024 : 512); i.mimeType = 'image/webp'; }
    let off = 0; const ps = V.map((d, i) => { j.bufferViews[i].byteOffset = off; j.bufferViews[i].byteLength = d.length; const p = (4 - d.length % 4) % 4; off += d.length + p; return Buffer.concat([d, Buffer.alloc(p)]); }), body = Buffer.concat(ps); j.buffers = [{ byteLength: body.length }]; let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]);
    const h = Buffer.alloc(20), h2 = Buffer.alloc(8); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + body.length, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16); h2.writeUInt32LE(body.length, 0); h2.write('BIN\0', 4); o = Buffer.concat([h, js, h2, body]);
  } else continue;
  a += b.length; z += o.length; fs.writeFileSync(path.join(out, n.replace(/\.jpg$/, '.webp')), o); console.log(n, b.length >> 10, '->', o.length >> 10, 'KB');
}
console.log((a / 1e6).toFixed(2), 'MB ->', (z / 1e6).toFixed(2), 'MB'); ws.close(); E.kill(); await W(400); fs.rmSync(dir, { recursive: true, force: true }); process.exit();
