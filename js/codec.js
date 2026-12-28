// 連線資料的壓縮：90 個可見字元，每個字元存 0–89
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const CH = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).filter(c => !'"\\<&'.includes(c)).join(''), IX = Object.fromEntries([...CH].map((c, i) => [c, i]));
export const enc = (v, k) => { v = clamp(Math.round(v) || 0, 0, 90 ** k - 1); let s = ''; while (k--) { s = CH[v % 90] + s; v = Math.floor(v / 90); } return s; };
export const dec = (s, i, k) => { let v = 0; for (let j = 0; j < k; j++) v = v * 90 + (IX[s[i + j]] ?? 0); return v; };
