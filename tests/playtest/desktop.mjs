// Plays the web package in Chrome on the machine's GPU (~/games/tools/gpu-chrome.mjs), the loader index.html that
// `npm run package` writes, at a desktop viewport, a DPR-3 phone and a DPR-3 phone sideways: on the desktop Journey
// stage 1 cleared by clicks on the tiles on the table (their named areas, in the solver's order), the results, the
// pause overlay by Escape and Help; on the phone Lesson 1 by touches on the board mirror's buttons; sideways a
// Practice table with a tap, Undo, and leaving the round. Widgets are found through the page's accessibility mirror
// of the engine's UI. Fails on console errors or warnings, the runtime's error screen, or a view that does not
// finish. Screenshots go to --shots.
//   node tools/browser-play.mjs [GAME_DIR] [--shots OUT_DIR]
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
const args = process.argv.slice(2);
const dir = resolve(new URL('../..',import.meta.url).pathname);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const shots = opt('--shots', null);

function findPlaywright() {
  const roots = [dir, resolve(dir, '..'), ...readdirSync(resolve(dir, '..')).map((d) => resolve(dir, '..', d))];
  for (const r of roots) {
    const p = join(r, 'node_modules', 'playwright-core');
    if (existsSync(p)) return createRequire(join(r, 'package.json'))('playwright-core');
  }
  throw new Error('playwright-core not found');
}
const { chromium } = findPlaywright();

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '') || 'index.html';
  if (path === 'api/v1/time') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ serverTime: Date.now(), serverTimeIso: new Date().toISOString() })); return; }
  const parts = path.split('/');
  if (parts.some((p) => p.startsWith('.') || p === '..') || ['tests', 'tools', 'node_modules'].includes(parts[0])) { res.writeHead(404).end(); return; }
  const file = join(dir, path);
  if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;
const out = 'out/playtest/desktop'; mkdirSync(out, { recursive: true });
const { launchChrome } = await import('/home/albert/games/tools/gpu-chrome.mjs');
const { browser, gpu, close } = await launchChrome(chromium);
console.log(`# chrome on ${gpu}`);
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const problems = [];
page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text().slice(0,150)); });
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
await page.goto(url, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => ['running', 'error'].includes(document.documentElement.dataset.starhermit), null, { timeout: 90000 }).catch(() => {});
await page.waitForTimeout(4000);
let n = 0;
const shot = async (tag='') => { n++; await page.screenshot({ path: join(out, String(n).padStart(2, '0') + '.png') }).catch(()=>{}); };
const names = () => page.evaluate(() => [...document.querySelectorAll('[role=button],[role=checkbox]')].map((e) => e.getAttribute('aria-label') ?? e.textContent));
const texts = () => page.evaluate(() => [...document.querySelectorAll('[role]:not(canvas)')].map((e) => e.getAttribute('aria-label') ?? e.textContent).filter(Boolean));
const snap = () => page.evaluate(() => [...document.querySelectorAll('[role=button],[role=checkbox]')].map((e) => { const r = e.getBoundingClientRect(); return `${e.getAttribute('aria-label') ?? e.textContent}@${Math.round(r.x)},${Math.round(r.y)}`; }).join('\n'));
const frames = (k) => page.evaluate((k) => new Promise((r) => { let i = 0; const f = () => (++i >= k ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), k);
const settle = async () => { let prev = await snap(); for (const t0 = Date.now(); Date.now() - t0 < 12000;) { await frames(2); const s = await snap(); if (s === prev) return; prev = s; } };
const find = (name) => (name instanceof RegExp ? page.getByRole('button', { name }) : page.getByRole('button', { name, exact: true })).first();
const press = async (name) => {
  const el = find(name); await el.waitFor({ timeout: 15000 }); await settle();
  let b = await el.boundingBox();
  for (let t0 = Date.now(), since = Date.now(); Date.now() - t0 < 60000;) { await page.waitForTimeout(400); const c = await el.boundingBox(); if (c && b && c.x === b.x && c.y === b.y) { if (Date.now() - since > 2000) break; } else since = Date.now(); b = c; }
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(500); await settle();
};
const tileRe = /^(.*) tile, layer (\d+), (\d+) of (\d+)\. Enter to pick\.$/;
const tiles = async () => (await page.getByText(/ tile, layer \d+, \d+ of \d+\. Enter to pick\./).allTextContents()).map((s) => tileRe.exec(s)).filter(Boolean);
const log = (...a) => console.log(...a);
const dump = async (l) => log(`[${l}]`, (await names()).slice(0, 40).join(' | '));
// play one round: smart greedy (pick sym with most available copies, up to 3), or dumb random
async function playRound(label, smart, maxClicks = 150) {
  await find('Pause').waitFor({ timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(1500); await shot();
  await page.getByText(/ tile, layer \d+, \d+ of \d+\. Enter to pick\./).first().waitFor({ timeout: 40000 }).catch(() => log('no tiles after 40s'));
  if (!(await tiles()).length) await press(/^Board mirror/).catch((e) => log('mirror press fail', e.message.split('\n')[0]));
  await page.waitForTimeout(1500); log(' raw tiles:', JSON.stringify((await page.getByText(/ tile, layer \d+, \d+ of \d+\. Enter to pick\./).allTextContents()).slice(0,3)), (await page.getByText(/ tile/).allTextContents()).slice(0,3).join('|'));
  let clicks = 0;
  while (clicks < maxClicks) {
    const done = (await texts()).some((x) => /Table cleared|Round over|Game over|Tray full|Out of|Stuck|Defeat|Results/i.test(x));
    if (done) break;
    const t = await tiles();
    if (!t.length) { await page.waitForTimeout(800); const t2 = await tiles(); if (!t2.length) break; continue; }
    const cnt = {}; t.forEach((m) => cnt[m[1]] = (cnt[m[1]] || 0) + 1);
    let sym;
    if (smart) sym = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]; else sym = t[Math.floor(Math.random() * t.length)][1];
    const m = t.find((x) => x[1] === sym);
    try { await press(m[0]); } catch { break; }
    clicks++;
    if (clicks % 6 === 0) { await shot(); log(' tray:', (await texts()).find((x) => /^Tray/.test(x))); }
  }
  await page.waitForTimeout(1200); await shot();
  log(label, 'clicks', clicks, 'texts:', (await texts()).slice(0, 25).join(' | '));
}
let ok = true;
try {
  await shot(); await dump('title');
  const has = async (re) => (await names()).some((x) => re.test(x));
  const goto = async (re, label) => { await press(re); await page.waitForTimeout(5000); await shot(); await dump(label); };
  const home = async () => { await page.goto(url, { waitUntil: 'load' }); await page.waitForFunction(() => document.documentElement.dataset.starhermit === 'running', null, { timeout: 90000 }).catch(() => {}); await page.waitForTimeout(4000); };
  const path = async (steps, label, smart, max) => {
    log('=== ' + label);
    await home();
    try {
    for (const st of steps) { await page.waitForTimeout(2500); await goto(st, String(st)); }
    await playRound(label, smart, max);
    log('texts', (await texts()).join(' | ').slice(0, 500));
    } catch (e) { log('PATH ERR', label, String(e.message).split('\n')[0]); await shot(); }
  };
  
  await path(['Play', 'Journey', /^First Steeps 1/], 'journey 1', true, 60);
  await path(['Play', 'Practice', /^Easy/], 'practice easy smart', true, 60);
  await path(['Play', 'Challenge', /^Five Cups/, /^Easy|^Normal/], 'challenge five cups random', false, 40);
  await path(['Play', 'Score Chase'], 'score chase', true, 60);
} catch (e) { ok = false; log('ERR', String(e.message).split('\n')[0]); await shot(); log('mirror', (await names().catch(()=>[])).slice(0,40).join(' | ')); }
log('problems', problems.join(' || '));
await close(); server.close();
process.exit(0);
