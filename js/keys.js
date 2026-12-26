// 按鍵設定：實際按下的鍵 → 遊戲動作。動作用固定代號（下表第一欄），程式其他地方只認代號
export const ACTS = [ // 代號、名稱、預設鍵、備用鍵
  ['ShiftLeft', '衝刺', 'ShiftLeft', 'ShiftRight'], ['Space', '跳', 'Space'], ['KeyC', '滑鏟', 'KeyC'], ['KeyV', '割纜刀', 'KeyV', 'Mouse1'], ['KeyZ', '主動技能', 'KeyQ', 'KeyZ', 'Mouse4'],
  ['KeyG', '投擲物', 'KeyG', 'Mouse3'], ['KeyR', '換彈', 'KeyR'], ['KeyE', '使用', 'KeyE'], ['KeyF', '移動燈塔光束', 'KeyF'], ['KeyQ', '呼叫支援、放砲塔', 'KeyT'], ['KeyX', '急救包', 'KeyX'], ['Tab', '背包', 'Tab'], ['KeyB', '提早開始', 'KeyB']];
// Ctrl 不開放：按著 Ctrl 再按 W 會關掉瀏覽器分頁
const FIX = /^(Key[WASD]|Arrow|Digit|Escape|KeyP$|Mouse[02]$|Meta|Control|Alt|F\d)/, NAME = { Space: '空白鍵', ShiftLeft: 'Shift', ShiftRight: '右 Shift', CapsLock: 'Caps', Mouse1: '滑鼠中鍵', Mouse3: '滑鼠側鍵 1', Mouse4: '滑鼠側鍵 2', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Enter: 'Enter' };
export const label = c => NAME[c] || c.replace(/^Key|^Digit/, '');
export function makeKeys(store, onChange) {
  let own = store.get('keys', {}), map = {}; const X = { wait: null };
  X.of = a => own[a] || ACTS.find(r => r[0] === a)[2]; X.name = a => label(X.of(a));
  const build = () => { map = {}; for (const r of ACTS) map[X.of(r[0])] = r[0]; for (const r of ACTS) for (const k of r.slice(3)) map[k] ||= r[0]; document.querySelectorAll('[data-k]').forEach(e => { e.textContent = X.name(e.dataset.k); }); onChange?.(); };
  X.act = code => map[code] || (FIX.test(code) ? code : ''); // 沒設定的鍵回傳空字串
  X.set = (a, code) => { if (FIX.test(code)) return false; const was = X.of(a), b = ACTS.find(r => r[0] !== a && X.of(r[0]) === code); if (b) own[b[0]] = was; own[a] = code; store.set('keys', own); build(); return true; }; // 撞鍵時兩個動作互換
  X.reset = () => { own = {}; store.set('keys', own); build(); };
  X.list = box => { box.replaceChildren(...ACTS.map(([a, n]) => { const b = document.createElement('button'), s = document.createElement('span'), k = document.createElement('b'), w = X.wait === a; b.className = 'kb'; b.type = 'button'; s.textContent = n; k.textContent = w ? '按一個鍵' : X.name(a); b.classList.toggle('on', w); b.append(s, k); b.onclick = () => { X.wait = w ? null : a; X.list(box); }; return b; })); };
  build(); return X;
}
