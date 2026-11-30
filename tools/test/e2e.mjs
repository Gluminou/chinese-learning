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
const br = await chromium.launch();
const ctx = await br.newContext({ viewport: { width: 390, height: 844 } });
await ctx.addInitScript(c => localStorage.setItem('chinese-learning-content', c), content);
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
await open('#lesson/L01/words', 'friend');
await open('#lesson/L01/notes');
await open('#lesson/L01/ex', 'Ask.');
await open('#ex/L01/L01-e01', 'You say');
await open('#review', 'Show answer');
await page.evaluate(() => document.getElementById('showb').click()); await page.waitForTimeout(150);
await page.evaluate(() => document.querySelector('[data-r="3"]').click()); await page.waitForTimeout(150);
const saved = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('cl.srs') || '{}')).length);
if (saved !== 1) problems.push(`review: expected 1 saved card, found ${saved}`);
await open('#write/L01');
await open('#tones/L01', 'Next');
const erhua = await page.evaluate(() => JSON.stringify(align('一点儿', 'yì diǎnr')));
if (erhua !== '[{"c":"一","p":"yì"},{"c":"点儿","p":"diǎnr"}]') problems.push('align(): erhua not joined: ' + erhua);
const sandhi = await page.evaluate(() => JSON.stringify(targets('nǐ hǎo')));
if (sandhi !== '[2,3]') problems.push('targets(): 3rd+3rd should give [2,3], got ' + sandhi);
await open('#settings', 'Meanings in');
await br.close(); srv.close();
errors.forEach(e => problems.push('JavaScript error: ' + e));
if (problems.length) { console.error('Walk-through failed:'); problems.forEach(p => console.error('  - ' + p)); process.exit(1); }
console.log('Walk-through: every screen opens with the sample content, no JavaScript error.');
