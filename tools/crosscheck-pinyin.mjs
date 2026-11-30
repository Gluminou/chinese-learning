// Second opinion on the pinyin of new content: compares every syllable with pinyin-pro.
// Differences are for a person to look at, not all errors: the book writes neutral tones
// without a mark (qù guo, jiā li, péng you) and keeps 一 (yī) as a number in names.
//   npm install --no-save pinyin-pro
//   node tools/crosscheck-pinyin.mjs <content.json>
import { readFileSync } from 'node:fs';
import { pinyin } from 'pinyin-pro';

const C = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const HAN = /[㐀-鿿]/;
const bare = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC');
const seen = new Set(); const notes = [];
function check(t, py, where) {
  const key = t + '|' + py; if (seen.has(key)) return; seen.add(key);
  const han = [...t].filter(c => HAN.test(c));
  const ref = pinyin(han.join(''), { type: 'array', toneSandhi: true });
  const mine = py.trim().split(/\s+/), joined = [];
  han.forEach((c, i) => { if (c === '儿' && i > 0 && mine.length < ref.length && /r$/.test(bare(mine[joined.length - 1] || ''))) joined[joined.length - 1] += 'r'; else joined.push(ref[i]); });
  const d = [];
  mine.forEach((s, i) => { const r = joined[i] || '?'; if (s === r) return; d.push(bare(s) === bare(r) && bare(s) === s ? `${s} (book: neutral; pinyin-pro ${r})` : `${s} ≠ ${r}`); });
  if (mine.length !== joined.length) d.push(`${mine.length} syllables, pinyin-pro has ${joined.length}`);
  if (d.length) notes.push(`${where}  ${t}  [${py}]  ${d.join(', ')}`);
}
(function walk(o, where) {
  if (Array.isArray(o)) return o.forEach(x => walk(x, where));
  if (!o || typeof o !== 'object') return;
  if (typeof o.t === 'string' && HAN.test(o.t) && o.py) check(o.t, o.py, o.id || where);
  if (o.zh && (o.py || o.zhPy)) check(o.zh, o.py || o.zhPy, o.id || where);
  for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v, o.id || where);
})(C, 'content');
const real = notes.filter(n => !/book: neutral/.test(n) || /≠/.test(n));
console.log(notes.join('\n'));
console.log(`\n${seen.size} entries checked, ${notes.length} differences, ${real.length} not just a neutral tone.`);
