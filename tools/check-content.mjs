// Checks the Easy Steps to Chinese content before it goes into the private data repo.
//   node tools/check-content.mjs <content.json>
// Fails when: an id is missing or repeated, a Chinese entry has no pinyin, the pinyin has a
// syllable count that doesn't match the characters (erhua 儿 joins the syllable before it,
// e.g. 一点儿 = yì diǎnr), a syllable isn't valid pinyin, a word has no English or French
// meaning, a lesson in the contents is marked done but has no data, a flag code is unknown,
// or a recording is wrong: a track file missing next to content.json, a line cut (clip)
// that isn't [start, end] in seconds, or clips on a text whose CD track has no file.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';

const file = process.argv[2];
if (!file) { console.error('node tools/check-content.mjs <content.json>'); process.exit(1); }
const C = JSON.parse(readFileSync(file, 'utf8'));
const HAN = /[㐀-鿿]/;
const MARKS = 'āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü';
// A pinyin syllable: optional initial, a final, optional erhua r. Checked with tone marks removed (ü kept).
const SYL_PLAIN = /^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(iang|iong|uang|ueng|ang|eng|ing|ong|ian|iao|uai|uan|üan|ai|ei|ao|ou|an|en|er|ia|ie|iu|in|ua|uo|ui|un|üe|ue|ün|a|o|e|i|u|ü)r?$/;
const plain = s => s.normalize('NFD').replace(/[\u0300-\u0307\u0309-\u036f]/g, '').normalize('NFC');
const SYL = { test: s => /^[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+$/.test(s) && SYL_PLAIN.test(plain(s)) };
const marked = s => [...s].filter(ch => 'āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ'.includes(ch)).length;
const bad = [];
const seen = new Set();

function id(x, where) {
  if (!x || typeof x.id !== 'string' || !x.id) bad.push(`${where}: no id`);
  else if (seen.has(x.id)) bad.push(`${where}: id "${x.id}" used twice`);
  else seen.add(x.id);
}

// Expected syllable count: characters, minus 儿 when it is joined as erhua (previous syllable ends in r).
function checkPy(t, py, where) {
  if (!py || !String(py).trim()) { bad.push(`${where}: "${t}" has no pinyin`); return; }
  const syl = String(py).trim().split(/\s+/);
  for (const s of syl) {
    if (!SYL.test(s)) bad.push(`${where}: "${s}" is not a pinyin syllable`);
    else if (marked(s) > 1) bad.push(`${where}: "${s}" has two tone marks`);
  }
  if (!t) return;
  const chars = [...t].filter(ch => HAN.test(ch));
  let n = 0;
  chars.forEach((ch, i) => { if (!(ch === '儿' && i > 0)) n++; });
  const erhua = chars.filter((ch, i) => ch === '儿' && i > 0).length;
  const joined = syl.filter(s => /[a-zü]r$/.test(s.normalize('NFD').replace(/[̀-ͯ]/g, '')) && s !== 'er' && !/^[ēéěè]r$/.test(s)).length;
  const expected = chars.length - Math.min(erhua, joined);
  if (syl.length !== expected) bad.push(`${where}: "${t}" has ${chars.length} character(s) but ${syl.length} pinyin syllable(s)`);
}

// Walk every object: anything with t + py is a Chinese entry.
function walk(o, where) {
  if (Array.isArray(o)) { o.forEach((x, i) => walk(x, `${where}[${i}]`)); return; }
  if (!o || typeof o !== 'object') return;
  if (typeof o.t === 'string' && HAN.test(o.t)) checkPy(o.t, o.py, where);
  else if (o.zh && HAN.test(o.zh)) checkPy(o.zh, o.py ?? o.zhPy, where);
  for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object') walk(v, `${where}.${k}`);
}

const B = C.book || {};
if (!Array.isArray(B.lessons) || !B.lessons.length) bad.push('book: no lessons');
const lessonIds = new Set((C.lessons || []).map(l => l.id));
for (const l of B.lessons || []) {
  if (!l.id || !l.en || !l.zh) bad.push(`book lesson ${l.n}: missing id, en or zh`);
  if (l.status === 'done' && !lessonIds.has(l.id)) bad.push(`book lesson ${l.id}: marked done but has no data`);
  if (l.status !== 'done' && lessonIds.has(l.id)) bad.push(`book lesson ${l.id}: has data but is not marked done`);
}

const tracks = (B.audio && B.audio.tracks) || {};
const here = dirname(resolve(file));
for (const [n, f] of Object.entries(tracks)) {
  if (!/^\d+$/.test(n)) bad.push(`book audio: track "${n}" is not a number`);
  if (typeof f !== 'string' || !/\.mp3$/.test(f)) bad.push(`book audio: track ${n} should be an .mp3 file`);
  else if (!existsSync(join(here, f))) bad.push(`book audio: track ${n} file ${f} is missing`);
}
const span = c => Array.isArray(c) && c.length === 2 && c.every(v => typeof v === 'number' && v >= 0) && c[0] < c[1];

const FLAGS = /^[A-Z]{2}$/;
for (const L of C.lessons || []) {
  const w = `lesson ${L.id}`;
  for (const T of L.texts || []) { id(T, `${w} text`); if (!T.lines?.length) bad.push(`${w} ${T.id}: no lines`); for (const x of T.lines || []) if (!x.en || !x.fr) bad.push(`${w} ${T.id}: "${x.t}" needs en and fr`);
    const clips = (T.lines || []).filter(x => x.clip != null);
    if (clips.length || T.intro) {
      if (!tracks[T.cd]) bad.push(`${w} ${T.id}: has clips but CD track ${T.cd} has no file in book.audio.tracks`);
      clips.forEach(x => { if (!span(x.clip)) bad.push(`${w} ${T.id}: "${x.t}" clip must be [start, end] in seconds`); });
      for (let i = 1; i < clips.length; i++) if (span(clips[i].clip) && span(clips[i - 1].clip) && clips[i].clip[0] < clips[i - 1].clip[1]) bad.push(`${w} ${T.id}: clips of "${clips[i - 1].t}" and "${clips[i].t}" overlap`);
      if (T.intro && !span(T.intro)) bad.push(`${w} ${T.id}: intro must be [start, end] in seconds`);
    } }
  for (const x of [...(L.words || []), ...(L.extraWords || []), ...(L.chars || [])]) {
    id(x, `${w} word`);
    if (!x.en || !x.fr) bad.push(`${w} ${x.id}: "${x.t}" needs en and fr`);
    if (x.flag && !FLAGS.test(x.flag)) bad.push(`${w} ${x.id}: bad flag "${x.flag}"`);
  }
  for (const x of L.notes || []) id(x, `${w} note`);
  for (const e of L.exercises || []) {
    id(e, `${w} exercise`); if (!e.kind || !e.en) bad.push(`${w} ${e.id}: needs kind and en`);
    // a listening exercise played from the CD: one clip per item, on a track that has a file
    if (e.clips) {
      if (!tracks[e.cd]) bad.push(`${w} ${e.id}: has clips but CD track ${e.cd} has no file in book.audio.tracks`);
      if (!Array.isArray(e.clips) || !Array.isArray(e.items) || e.clips.length !== e.items.length) bad.push(`${w} ${e.id}: needs one clip per item`);
      (e.clips || []).forEach((c, i) => { if (!span(c)) bad.push(`${w} ${e.id}: clip ${i + 1} must be [start, end] in seconds`); });
    }
    // answers: a grid has the columns to tick in each row; a match has one letter per name, each used
    // once; anything else has the index of the right choice for each item
    if (e.key && e.kind === 'listenGrid') {
      if (!Array.isArray(e.key) || e.key.length !== (e.rows || []).length) bad.push(`${w} ${e.id}: needs one list of columns per row in key`);
      else e.key.forEach((cols, i) => { if (!Array.isArray(cols) || cols.some(c => !(e.cols || []).includes(c))) bad.push(`${w} ${e.id}: row ${i + 1} ticks a column that doesn't exist`); });
    } else if (e.key && e.kind === 'listenMatch') {
      const letters = Object.keys(e.answers || {});
      if (!Array.isArray(e.key) || e.key.length !== (e.names || []).length) bad.push(`${w} ${e.id}: needs one letter per name in key`);
      else { e.key.forEach((k, i) => { if (!letters.includes(k)) bad.push(`${w} ${e.id}: name ${i + 1} is matched to "${k}", not one of the answers`); });
        if (new Set(e.key).size !== e.key.length) bad.push(`${w} ${e.id}: an answer is used twice in key`); }
    } else if (e.key) {
      if (!Array.isArray(e.key) || !Array.isArray(e.items) || e.key.length !== e.items.length) bad.push(`${w} ${e.id}: needs one answer per item in key`);
      else e.key.forEach((k, i) => { if (!Number.isInteger(k) || k < 0 || !Array.isArray(e.items[i]) || k >= e.items[i].length) bad.push(`${w} ${e.id}: answer ${i + 1} is not one of its choices`); });
    }
    // the listening script: lines with characters, pinyin and both meanings
    if (e.script) {
      if (!Array.isArray(e.script) || !e.script.length) bad.push(`${w} ${e.id}: script must be a list of lines`);
      else e.script.forEach((x, i) => { if (!x.t || !x.en || !x.fr) bad.push(`${w} ${e.id}: script line ${i + 1} needs t, en and fr`); });
    }
  }
}
walk(C, 'content');

if (bad.length) { console.error('Content check failed:'); bad.forEach(b => console.error('  - ' + b)); process.exit(1); }
const L = C.lessons || [];
console.log(`Content OK: ${L.length} lesson(s), ${L.reduce((a, l) => a + (l.words || []).length, 0)} words, ${L.reduce((a, l) => a + (l.extraWords || []).length, 0)} extra words, ${L.reduce((a, l) => a + (l.exercises || []).length, 0)} exercises.`);
