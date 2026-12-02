// The content checker must accept good content and refuse each kind of mistake.
//   node tools/test/test-check.mjs
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const checker = join(here, '..', 'check-content.mjs');
const good = JSON.parse(readFileSync(join(here, 'sample.json'), 'utf8'));
// written next to sample.json, so the recordings it points to (tone.mp3) are found
const run = (c, name) => { const f = join(here, '.tmp-' + name + '.json'); writeFileSync(f, JSON.stringify(c)); const r = spawnSync(process.execPath, [checker, f], { encoding: 'utf8' }); rmSync(f); return r; };
let failed = 0;
const expect = (name, c, ok, text) => {
  const r = run(c, name), out = r.stdout + r.stderr;
  const pass = ok ? r.status === 0 : r.status !== 0 && (!text || out.includes(text));
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}`); if (!pass) { failed++; console.log(out); }
};
const mut = f => { const c = structuredClone(good); f(c); return c; };

expect('good content passes', good, true);
expect('erhua 一点儿 = yì diǎnr passes', good, true);
expect('too many syllables', mut(c => c.lessons[0].words[0].py = 'péng you you'), false, 'pinyin syllable');
expect('too few syllables', mut(c => c.lessons[0].texts[0].lines[0].py = 'nǐ'), false, 'pinyin syllable');
expect('not a syllable', mut(c => c.lessons[0].words[1].py = 'nǎrr'), false, 'not a pinyin syllable');
expect('two tone marks', mut(c => c.lessons[0].words[0].py = 'péng yóū'), false);
expect('missing French', mut(c => delete c.lessons[0].words[0].fr), false, 'needs en and fr');
expect('repeated id', mut(c => c.lessons[0].words[1].id = 'L01-w01'), false, 'used twice');
expect('lesson done without data', mut(c => c.book.lessons[1].status = 'done'), false, 'no data');
expect('no pinyin', mut(c => delete c.lessons[0].exercises[0].items[0].py), false, 'no pinyin');

expect('track file missing', mut(c => c.book.audio.tracks['1'] = 'nope.mp3'), false, 'is missing');
expect('clip not [start, end]', mut(c => c.lessons[0].texts[0].lines[0].clip = [2, 1]), false, 'clip must be');
expect('clips overlap', mut(c => c.lessons[0].texts[0].lines[1].clip = [1.0, 3.6]), false, 'overlap');
expect('clips without a track file', mut(c => c.lessons[0].texts[0].cd = 7), false, 'has no file');
expect('listening exercise: a clip missing', mut(c => c.lessons[0].exercises[1].clips.pop()), false, 'one clip per item');
expect('listening exercise: answer out of range', mut(c => c.lessons[0].exercises[1].key = [1, 2]), false, 'not one of its choices');

const ex = (c, kind) => c.lessons[0].exercises.find(e => e.kind === kind);
expect('grid: a column that does not exist', mut(c => ex(c, 'listenGrid').key[0] = ['JP']), false, "doesn't exist");
expect('grid: one list per row', mut(c => ex(c, 'listenGrid').key.pop()), false, 'one list of columns per row');
expect('match: a letter that is not an answer', mut(c => ex(c, 'listenMatch').key = ['z']), false, 'not one of the answers');
expect('script line without French', mut(c => delete ex(c, 'listenGrid').script[0].fr), false, 'needs t, en and fr');

if (failed) { console.error(`\n${failed} test(s) failed`); process.exit(1); }
console.log('\nContent checker: all tests pass.');
