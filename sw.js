// 離線遊玩：遊戲檔案照 files.json 裡的內容指紋存放。每次開啟先問有沒有新版；問不到就用上次整套下載好的版本，新舊不會混在一起。
const OWN = 'ct-files', EXT = 'ct-ext', HOSTS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'], S = registration.scope;
const key = (p, h) => `${S}${p}?h=${h}`, meta = n => S + '__' + n; let man = null;
const read = async n => (await (await caches.open(OWN)).match(meta(n)))?.json() ?? null, write = async (n, o) => (await caches.open(OWN)).put(meta(n), new Response(JSON.stringify(o)));
const TXT = /\.(js|html|json|md)$/;
const sum = async (p, b) => { let u = new Uint8Array(b); if (TXT.test(p)) u = u.filter(c => c !== 13); return [...new Uint8Array(await crypto.subtle.digest('SHA-256', u))].slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join(''); };
const now = async () => man ||= await read('now') || await read('full');

async function file(p, req, wait) {
  const m = await now(), h = m?.f[p]?.[0], c = await caches.open(OWN); if (!h) return fetch(req);
  const hit = await c.match(key(p, h)); if (hit) return hit;
  try {
    const r = await fetch(S + p, { cache: 'no-cache' }); if (!r.ok) return r; const k = r.clone();
    wait((async () => { const b = await k.arrayBuffer(); if (await sum(p, b) === h) await c.put(key(p, h), new Response(b, { headers: { 'content-type': k.headers.get('content-type') || 'application/octet-stream', 'content-length': b.byteLength } })); })().catch(() => { })); return r;
  } catch (e) { const f = (await read('full'))?.f[p]?.[0], o = f && await c.match(key(p, f)); if (o) return o; throw e; }
}
async function open_(req, wait) {
  try { const r = await fetch(S + 'files.json', { cache: 'no-store', signal: AbortSignal.timeout(3500) }); if (!r.ok) throw 0; man = await r.json(); await write('now', man); } catch { man = await read('full') || await read('now'); }
  return file('index.html', req, wait);
}
async function ext(req) { const c = await caches.open(EXT), hit = await c.match(req.url); if (hit) return hit; let r; try { r = await fetch(req.url, { mode: 'cors', credentials: 'omit' }); } catch { return fetch(req); } if (r.ok) await c.put(req.url, r.clone()); return r; }

addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET') return; if (HOSTS.includes(u.hostname)) return e.respondWith(ext(q)); if (!u.href.startsWith(S)) return;
  const p = decodeURIComponent(u.href.slice(S.length).split(/[?#]/)[0]), w = x => e.waitUntil(x); if (p === 'files.json' || p === 'sw.js') return;
  if (q.mode === 'navigate') { if (!p || p === 'index.html') e.respondWith(open_(q, w)); return; } e.respondWith(file(p, q, w));
});
// 頁面問「還缺哪些」；全部到齊時把這一版記成可以離線的整套，舊檔才刪掉
addEventListener('message', e => e.waitUntil((async () => {
  const c = await caches.open(OWN); if (e.data.t === 'look' || !await now()) try { const r = await fetch(S + 'files.json', { cache: 'no-store' }); if (r.ok && !await now()) { man = await r.json(); await write('now', man); } } catch { }
  const m = await now(); if (!m) return e.ports[0].postMessage(null); const have = new Set((await c.keys()).map(r => r.url)), miss = Object.entries(m.f).filter(([p, [h]]) => !have.has(key(p, h))).map(([p, [, n]]) => [p, n]); let full = await read('full');
  if (e.data.t === 'done' && !miss.length) { await write('full', m); full = m; const ok = new Set(Object.entries(m.f).map(([p, [h]]) => key(p, h))); for (const r of await c.keys()) if (!ok.has(r.url) && !r.url.startsWith(S + '__')) await c.delete(r); }
  e.ports[0].postMessage({ v: m.v, full: full?.v || '', miss, all: Object.values(m.f).reduce((a, x) => a + x[1], 0) });
})()));
