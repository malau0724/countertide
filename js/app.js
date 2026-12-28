// 裝成 App 與離線遊玩：只在自己的網址上有用（GitHub 網頁版）。Claude 的遊戲頁面不允許，整塊不顯示
const MB = n => Math.max(1, Math.round(n / 1048576));
export async function makeApp($) {
  const nav = navigator, inst = () => matchMedia('(display-mode: fullscreen),(display-mode: standalone)').matches || nav.standalone; let ask = null, busy = false;
  if (!nav.serviceWorker || window.top !== window || window.claude) return null;
  let reg; try { reg = await nav.serviceWorker.register('sw.js', { updateViaCache: 'none' }); await nav.serviceWorker.ready; } catch { reg = await nav.serviceWorker.getRegistration().catch(() => null); /* 沒網路時用已經裝好的 */ if (!reg?.active) return null; }
  const talk = t => new Promise((r, j) => { const c = new MessageChannel(), to = setTimeout(j, 9000, Error('sw')); c.port1.onmessage = e => { clearTimeout(to); r(e.data); }; reg.active.postMessage({ t }, [c.port2]); });
  const ios = /iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1), say = t => { $('aps').textContent = t; };
  const ui = s => {
    const full = s.full && s.full === s.v; $('apw').hidden = false; $('apd').hidden = !!full; $('apd').disabled = busy; $('apd').textContent = s.full ? '更新離線版' : `下載離線版（${MB(s.miss.reduce((a, x) => a + x[1], 0) || s.all)} MB）`; $('api').hidden = !ask || inst();
    const how = inst() ? '' : ios ? '加到主畫面：用 Safari 點「分享」，選「加入主畫面」。主畫面版的進度另外存，請在那邊再下載一次。' : ask ? '' : '加到主畫面：瀏覽器選單裡選「安裝」或「加到主畫面」。';
    say((full ? '離線版已經存好，沒有網路也能玩（連線合作除外）。' : '下載後，沒有網路也能玩（連線合作除外）。') + how);
  };
  // 外部檔案：畫面引擎與字型。字型表裡列的字型檔也一起存
  const outer = async () => { const L = new Set(performance.getEntriesByType('resource').map(r => r.name).filter(u => /^https:\/\/(cdn\.jsdelivr\.net|fonts\.g\w+\.com)\//.test(u))); for (const l of document.querySelectorAll('link[href*="fonts.googleapis"]')) { L.add(l.href); try { for (const m of (await (await fetch(l.href)).text()).matchAll(/url\((https:[^)]+)\)/g)) L.add(m[1]); } catch { } } return [...L]; };
  async function save(quiet) {
    if (busy) return; busy = true; if (!quiet) { $('apd').disabled = true; say('正在準備下載'); } try {
      let s = await talk('look'); const big = s.miss.reduce((a, x) => a + x[1], 0) || 1; let got = 0, bad = 0; if (!quiet) nav.storage?.persist?.().catch(() => { });
      const Q = [...s.miss.map(([p, n]) => [p, n]), ...(await outer()).map(u => [u, 0])], run = async () => { for (let q; (q = Q.shift());) { try { const r = await fetch(q[0]); if (!r.ok) throw 0; await r.arrayBuffer(); } catch { bad++; } got += q[1]; if (!quiet) say(`正在下載 ${Math.min(99, Math.floor(got / big * 100))}%`); } };
      await Promise.all([run(), run(), run(), run()]); for (let i = 0; i < 12; i++) { s = await talk('done'); if (!s.miss.length) break; await new Promise(r => setTimeout(r, 500)); }
      busy = false; ui(s); if (!quiet && (bad || s.miss.length)) say('有些檔案沒有下載完，請確認網路後再按一次。');
    } catch { busy = false; $('apd').disabled = false; if (!quiet) say('下載失敗，請確認網路後再試一次。'); }
  }
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; talk('look').then(s => s && ui(s)).catch(() => { }); });
  addEventListener('appinstalled', () => { ask = null; $('api').hidden = true; });
  $('apd').addEventListener('click', () => save()); $('api').addEventListener('click', async () => { if (!ask) return; ask.prompt(); await ask.userChoice.catch(() => { }); ask = null; $('api').hidden = true; });
  try { const s = await talk('look'); if (!s) return null; ui(s); if (s.full && s.full !== s.v) save(true); /* 下載過離線版的人：有新版時只補改過的檔 */ } catch { return null; }
  return { save, talk };
}
