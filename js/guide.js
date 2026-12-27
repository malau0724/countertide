// 新手引導：第一次玩時邊打邊教，一次只提示一件事，做到就換下一件。連線與沉港不出現
import { Vector3 as V } from 'three';
import * as A from './audio.js';

export function makeGuide(G, api) {
  const { P, $, store, TOUCH, cfg } = api, S = () => G.sys, k = a => G.kt(a), at = id => G.stations.find(s => s.id === id), near = r => G.en.list.some(e => !e.asleep && e.pos.distanceTo(P.pos) < r), v = new V();
  const X = { cur: null }; let sv = store.get('guide', null), t = 0, off = 0, gap = 1.5, ok = 0, m = {}, last = '', bye = 0; const late = {};
  if (!sv) { sv = { on: api.fresh() ? 1 : 0, done: [] }; store.set('guide', sv); }
  const save = () => store.set('guide', sv), pump = () => G.pumps.filter(p => !p.used).sort((a, b) => a.position.distanceTo(P.pos) - b.position.distanceTo(P.pos))[0];
  // id、標題、說明、什麼時候出現、怎樣算做到、要不要指路
  const STEP = [
    { id: 'move', n: '移動', d: () => TOUCH ? '拖左半邊畫面走動，拖右半邊轉視角' : 'W A S D 走動，滑鼠轉視角', on: () => 1, ok: () => m.go > 4 && m.yaw > .8 },
    { id: 'fire', n: '開火', d: () => cfg.auto ? '準星對準敵人，會自動開火' : TOUCH ? '對準敵人，按「開火」' : '對準敵人，按滑鼠左鍵。按住右鍵瞄得更準', on: () => near(45), ok: () => api.hits() - m.hits >= 3 || G.score > m.sc },
    { id: 'reload', n: '換彈', d: () => `${TOUCH ? '按「換彈」' : `按 ${k('KeyR')} 換彈`}。打空了也會自動換`, on: () => api.ammo() < .6, ok: () => api.rel() > 0 },
    { id: 'heal', n: '補血', d: () => pump() ? '走到補給站旁邊，生命 +45' : '離開敵人 5 秒，生命會慢慢回到一半', on: () => P.hp < P.max * .5 && !G.up('brink'), ok: () => P.hp > m.hp + 15, to: () => pump()?.position },
    { id: 'slide', n: '滑鏟', d: () => TOUCH ? '跑步時按「滑鏟」，可以閃開攻擊' : `按住 ${k('ShiftLeft')} 跑，再按 ${k('KeyC')} 滑鏟，可以閃開攻擊`, on: () => sv.done.includes('fire'), ok: () => P.slide > 0 },
    { id: 'forge', n: '升級槍', d: () => `零件夠了。到鍛造台${TOUCH ? '按「使用」' : `按 ${k('KeyE')}`}，傷害會提高`, on: () => { const s = at('forge'); return s && !near(13) && (S().info(s).c || 1e9) <= S().scrap; }, ok: () => S().gl.some(l => l > 0), to: () => at('forge')?.pos },
    { id: 'ev', n: '啟動機關', d: () => `到黃色機台${TOUCH ? '按「使用」' : `按 ${k('KeyE')}`}。每張地圖的機關都不一樣`, on: () => at('ev') && G.ev.cd <= 0 && !(S().prep > 0) && G.en.list.length > 2 && !G.en.list.some(e => e.T.boss), ok: () => G.ev.cd > 0, to: () => at('ev')?.pos },
  ];
  const left = () => STEP.filter(s => !sv.done.includes(s.id)), start = s => { X.cur = s; t = off = ok = 0; m = { go: 0, yaw: 0, sc: G.score, hits: api.hits(), hp: P.hp, x: P.pos.x, z: P.pos.z, y: P.yaw }; };
  const finish = () => { sv.done.push(X.cur.id); if (!left().length) { sv.on = 0; bye = 5; } save(); };
  X.on = () => !!sv.on; X.set = v => { sv = { on: v ? 1 : 0, done: [] }; save(); X.cur = null; bye = 0; gap = .6; for (const i in late) delete late[i]; draw(); };
  X.step = id => { const s = STEP.find(s => s.id === id); if (s) start(s); };
  X.update = dt => {
    if (G.state !== 'play' || G.co?.on || G.mode === 'raid' || P.down || !(sv.on || X.cur || bye > 0)) { if (last) draw(); return; }
    if (bye > 0 && !X.cur) { bye -= dt; return draw(); }
    if (ok > 0) { if ((ok -= dt) <= 0) { X.cur = null; gap = 1.4; } return draw(); }
    if (!X.cur) { if ((gap -= dt) <= 0) { const s = left().find(s => !(late[s.id] > G.time) && s.on()); if (s) start(s); else gap = .4; } return draw(); }
    { const h = STEP[3]; if (X.cur !== h && t > 1.5 && !sv.done.includes('heal') && !(late.heal > G.time) && h.on()) start(h); } // 血少的時候先教補血
    const s = X.cur; t += dt; m.go += Math.min(1, Math.hypot(P.pos.x - m.x, P.pos.z - m.z)); m.x = P.pos.x; m.z = P.pos.z; m.yaw += Math.abs(P.yaw - m.y); m.y = P.yaw; m.hp = Math.min(m.hp, P.hp);
    if (t > .8 && s.ok()) { ok = 1.1; A.play('ok', .45, 1.4); finish(); return draw(); }
    off = s.on() ? 0 : off + dt; if (off > 4 || t > 26) { late[s.id] = G.time + 25; if (t > 26 && (s.no = (s.no || 0) + 1) > 1) finish(); X.cur = null; gap = 2; } // 一直沒做就先放著，出現兩次還是沒做就不再提
    draw();
  };
  function draw() {
    const s = X.cur, live = G.state === 'play' && !G.co?.on && G.mode !== 'raid' && !P.down, end = !s && bye > 0, key = live && (s || end) ? `${s?.id}|${ok > 0}|${s ? s.d() : ''}` : '';
    if (key !== last) { last = key; $('gd').hidden = !key; if (key) { const q = $('sup'), b = q.hidden ? 0 : q.getBoundingClientRect().bottom + 10; $('gd').style.top = b > innerHeight * .42 ? b + 'px' : ''; /* 守燈的支援欄在左邊，往下讓開 */ $('gdn').textContent = end ? '引導完成' : s.n; $('gdd').textContent = end ? '想再看一次，到設定打開「新手引導」' : ok > 0 ? '做到了' : s.d(); $('gdi').textContent = end ? '' : `${STEP.indexOf(s) + 1}／${STEP.length}`; $('gd').classList.toggle('ok', ok > 0 || end); } }
    const to = key && s?.to && !(ok > 0) ? s.to() : null; $('gda').hidden = !to; if (to) { v.copy(to).sub(P.pos); $('gda').style.setProperty('--a', `${(-(Math.atan2(-v.x, -v.z) - P.yaw)).toFixed(2)}rad`); const d = `${Math.round(Math.hypot(v.x, v.z))} 公尺`; if ($('gdm').textContent !== d) $('gdm').textContent = d; }
  }
  return X;
}
