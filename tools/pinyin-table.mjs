// Makes vendor/pinyin-chars.js: the most common pinyin of each of the 6,763 characters of GB2312.
// The app uses it to write pinyin under what the microphone heard, when a character isn't in the lessons.
//   npm install --no-save pinyin-pro@3.29.5 && node tools/pinyin-table.mjs
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { pinyin } = createRequire(import.meta.url)('pinyin-pro');
const dec = new TextDecoder('gb2312'), cs = [];
for (let hi = 0xB0; hi < 0xF8; hi++) for (let lo = 0xA1; lo < 0xFF; lo++) {
  const c = dec.decode(new Uint8Array([hi, lo]));
  if (c.length === 1 && /\p{Script=Han}/u.test(c)) cs.push(c);
}
let out = '';
for (const c of cs) { const p = pinyin(c, { toneType: 'symbol' }); if (p && p !== c) out += c + p + ' '; }
writeFileSync(new URL('../vendor/pinyin-chars.js', import.meta.url),
  '// Most common pinyin of the 6,763 characters of GB2312, made with pinyin-pro (node tools/pinyin-table.mjs).\n' +
  '// Used to show pinyin under what the microphone heard when a character is not in the lessons.\n' +
  'window.PY_CHARS="' + out.trim() + '";\n');
console.log(cs.length + ' characters');
