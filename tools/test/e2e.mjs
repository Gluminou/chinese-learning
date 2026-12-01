// Opens every screen of the app with the sample content (tools/test/sample.json) and fails on
// any JavaScript error. The real lessons live in the private repo, so CI uses this sample.
//   node tools/test/e2e.mjs        (needs Playwright: npm install --no-save playwright)
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve, extname, relative, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '..', '..');
const content = readFileSync(join(here, 'sample.json'), 'utf8');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = createServer((q, r) => { const p = decodeURIComponent(q.url.split('?')[0]); const f = resolve(root, '.' + (p === '/' ? '/index.html' : p));
  try { if (relative(root, f).startsWith('..')) throw 0; const b = readFileSync(f); r.writeHead(200, { 'Content-Type': types[extname(f)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404).end(); } });
await new Promise(r => srv.listen(0, r));
const base = `http://127.0.0.1:${srv.address().port}/index.html`;
const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(c => localStorage.setItem('chinese-learning-content', c), content);
// The book recordings come from the private repo through the GitHub API with the device's key:
// here a fake key, and the API answers only for the sample track (tone.mp3); every other call fails.
const tone = readFileSync(join(here, 'tone.mp3'));
await ctx.route('https://api.github.com/**', r => r.request().url().includes('/contents/tone.mp3')
  ? r.fulfill({ status: 200, contentType: 'application/octet-stream', body: tone }) : r.abort());
const page = await ctx.newPage(); const errors = [];
page.on('pageerror', e => errors.push(`${page.url().split('#')[1] || 'home'}: ${e}`));
const problems = [];
async function open(hash, mustSee) {
  await page.goto(base + hash); await page.waitForTimeout(400);
  const text = await page.evaluate(() => document.getElementById('view').innerText);
  if (mustSee && !text.includes(mustSee)) problems.push(`${hash || "home"}: expected "${mustSee}" on screen`);
  return text;
}
await open('', 'Greetings');
// Without a key the key screen must cover everything (the lessons render underneath, unusable).
const lockShown = await page.evaluate(() => { const l = document.querySelector('.as-lock'); return !!l && !l.hidden; });
if (!lockShown) problems.push('the key screen is not shown without a key');
await open('#lesson/L01', 'Hello!');
// a text line plays its cut of the recording; then the same with a key, then from the cache offline
await page.evaluate(() => document.querySelector('[data-line="L01-T1:1"]').click()); await page.waitForTimeout(400);
let src = await page.evaluate(() => player.src);
if (src.startsWith('blob:')) problems.push('without a key the recording must not play');
await page.evaluate(() => localStorage.setItem('gsync.key.chinese-learning', 'test-key'));
await open('#lesson/L01', 'book recording');
await page.evaluate(() => document.querySelector('[data-line="L01-T1:1"]').click()); await page.waitForTimeout(1200);
const at1 = await page.evaluate(() => ({ src: player.src, t: player.currentTime }));
if (!at1.src.startsWith('blob:') || at1.t < 2.4 || at1.t > 3.7) problems.push(`line 2 should play its clip (2.4 to 3.6 s): ${JSON.stringify(at1)}`);
await page.waitForTimeout(1300);
const after = await page.evaluate(() => ({ paused: player.paused, t: player.currentTime }));
if (!after.paused || after.t > 3.9) problems.push(`the clip should stop at its end: ${JSON.stringify(after)}`);
const cached = await page.evaluate(async () => !!(await (await caches.open('cl-audio')).match('/tone.mp3')));
if (!cached) problems.push('the recording should be kept in the cache for offline use');
// a listening exercise: the right cut plays, the right choice counts
await open('#ex/L01/L01-e02', 'Listen'); await page.waitForTimeout(900);
const pt = await page.evaluate(() => player.currentTime);
if (pt < 0.4 || pt > 1.7) problems.push(`listening exercise item 1 should play 0.4 to 1.6 s, at ${pt}`);
await page.evaluate(() => document.querySelector('[data-k="1"]').click()); await page.waitForTimeout(200);
if (!(await page.evaluate(() => document.querySelector('[data-k="1"]').classList.contains('ok')))) problems.push('listening exercise: the right answer is not marked right');
// a listening exercise without answers: the whole track loads in the player
await open('#ex/L01/L01-e03', 'page 154'); await page.waitForTimeout(600);
if (!(await page.evaluate(() => document.getElementById('trk').src.startsWith('blob:')))) problems.push('listening sheet: the track did not load');
await page.evaluate(() => localStorage.removeItem('gsync.key.chinese-learning'));
await page.reload(); await page.waitForTimeout(400);
await open('#lesson/L01/words', 'friend');
const kept = await page.evaluate(async () => (await caches.keys()).includes('cl-audio') && !!(await (await caches.open('cl-audio')).match('/tone.mp3')));
if (kept) problems.push('without a key the cached recordings must be removed from the device');
await open('#lesson/L01/notes');
await open('#lesson/L01/ex', 'Ask.');
await open('#ex/L01/L01-e01', 'You say');
// every exercise of the sample opens without an error (the kinds are listed in KIND)
for (const ex of JSON.parse(content).lessons[0].exercises) await open('#ex/L01/' + ex.id);
const kinds = await page.evaluate(() => Object.keys(KIND));
for (const ex of JSON.parse(content).lessons[0].exercises) if (!kinds.includes(ex.kind)) problems.push(`exercise kind "${ex.kind}" has no screen`);
// review: a new word is shown first ("Got it"), then comes back a few cards later as a test
await open('#review', 'Got it');
await page.evaluate(() => document.getElementById('nxb').click()); await page.waitForTimeout(150);
const saved = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('cl.srs') || '{}')).length);
if (saved !== 1) problems.push(`review: expected 1 saved card, found ${saved}`);
await open('#write/L01');
await open('#tones/L01', 'Next');
const erhua = await page.evaluate(() => JSON.stringify(align('一点儿', 'yì diǎnr')));
if (erhua !== '[{"c":"一","p":"yì"},{"c":"点儿","p":"diǎnr"}]') problems.push('align(): erhua not joined: ' + erhua);
const sandhi = await page.evaluate(() => JSON.stringify(targets('nǐ hǎo')));
if (sandhi !== '[2,3]') problems.push('targets(): 3rd+3rd should give [2,3], got ' + sandhi);
// exercise states for the list borders, and the heard/expected comparison
const st = await page.evaluate(() => [exState(null), exState({ best: '4/5' }), exState({ best: '3/5' }), exState({ best: 'done' }), exState({ best: '0/0' })].join(' '));
if (st !== 'new ok part ok part') problems.push('exState(): got ' + st);
const ms = await page.evaluate(() => { const a = [1, 2, 3, 4, 5, 4, 3, 2, 1, 2, 3, 4], b = [5, 5, 5, 4, 1, 1, 1, 2, 5, 5, 5, 3]; return [melodySim(a, a), melodySim(a, b) < MELODY_PASS, melodySim([1, 2], a)].join(' ') });
if (ms !== '1 true ') problems.push('melodySim(): got ' + ms);
const lm = await page.evaluate(() => JSON.stringify(lcsMarks([...'没去过'], [...'去国'])));
if (lm !== '[[false,true,false],[true,false]]') problems.push('lcsMarks(): got ' + lm);
await open('#settings', 'Meanings in');
await br.close(); srv.close();
errors.forEach(e => problems.push('JavaScript error: ' + e));
if (problems.length) { console.error('Walk-through failed:'); problems.forEach(p => console.error('  - ' + p)); process.exit(1); }
console.log('Walk-through: every screen opens with the sample content, no JavaScript error.');
