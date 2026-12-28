// 產生離線用的檔案清單 files.json。改過任何檔案後、上傳前，在遊戲根目錄執行：node tools/offline.mjs
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
const SKIP = /^(files\.json|sw\.js|.*\.md|__.*|zz.*)$/, TXT = /\.(js|html|json|md)$/, f = {}; let n = 0;
const walk = d => { for (const x of fs.readdirSync(d || '.', { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) { const p = d ? d + '/' + x.name : x.name; if (x.isDirectory()) { if (!/^(\.git|tools|node_modules)$/.test(x.name)) walk(p); continue; } if (SKIP.test(x.name) || x.name[0] === '.') continue; let b = fs.readFileSync(p); if (TXT.test(p)) b = b.filter(c => c !== 13); f[p] = [createHash('sha256').update(b).digest('hex').slice(0, 16), b.length]; n += b.length; } };
walk(''); const v = createHash('sha256').update(JSON.stringify(f)).digest('hex').slice(0, 12); fs.writeFileSync('files.json', JSON.stringify({ v, f })); console.log(v, Object.keys(f).length, '個檔', (n / 1048576).toFixed(1), 'MB');
