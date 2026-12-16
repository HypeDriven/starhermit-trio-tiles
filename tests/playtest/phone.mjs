import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
const dir = resolve('.');
const shots = 'out/playtest/phone'; mkdirSync(shots, { recursive: true });
function findPlaywright() {
  const roots = [dir, resolve(dir, '..'), ...readdirSync(resolve(dir, '..')).map((d) => resolve(dir, '..', d))];
  for (const r of roots) { const p = join(r, 'node_modules', 'playwright-core'); if (existsSync(p)) return createRequire(join(r, 'package.json'))('playwright-core'); }
  throw new Error('no playwright-core');
}
const { chromium } = findPlaywright();
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.ts': 'text/plain',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };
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

const { launchChrome } = await import('/home/albert/games/tools/gpu-chrome.mjs');
const { browser, close } = await launchChrome(chromium);
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
page.on('console', (m) => { if (m.type() === 'error') console.log('console error:', m.text()); });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(url, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => ['running', 'error'].includes(document.documentElement.dataset.starhermit), null, { timeout: 90000 });
await page.waitForTimeout(4000);
let n = 0;
const shot = async (tag) => { await page.screenshot({ path: `${shots}/${String(n++).padStart(2, '0')}.png` }).catch(() => {}); console.log('shot', n - 1, tag); };
const snapList = () => page.evaluate(() => [...document.querySelectorAll('[role]:not(canvas)')].map((e) => { const r = e.getBoundingClientRect(); return { role: e.getAttribute('role'), t: e.getAttribute('aria-label') ?? e.textContent, x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; }));
const frames = (k) => page.evaluate((k) => new Promise((r) => { let i = 0; const f = () => (++i >= k ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), k);
const sigOf = async () => (await snapList()).map((e) => e.role + e.t).join('|');
const settle = async () => { let p = JSON.stringify(await snapList()); for (let t0 = Date.now(); Date.now() - t0 < 12000;) { await frames(3); await page.waitForTimeout(300); const s = JSON.stringify(await snapList()); if (s === p) return; p = s; } };
const tap = async (x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await page.waitForTimeout(80); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(250); };
const find = async (re, to = 30000) => { for (let t0 = Date.now(); Date.now() - t0 < to;) { const e = (await snapList()).find((e) => re.test(e.t)); if (e) return e; await page.waitForTimeout(400); } return null; };
const press = async (re) => { const e = await find(re); if (!e) { console.log('MISSING', re, (await snapList()).map((e) => e.t).join(' | ').slice(0, 600)); return false; } await settle(); const e2 = await find(re, 5000); const b = await sigOf(); await tap(e2.x, e2.y); for (let t0 = Date.now(); Date.now() - t0 < 8000 && (await sigOf()) === b;) await frames(2); await settle(); return true; };
const dump = async (tag) => console.log(tag, (await snapList()).map((e) => e.t.replace(/\s+/g, ' ').slice(0, 70)).join(' | ').slice(0, 900));
const TILE = /^(.+) tile, (?:layer \d+, )?(?:available, )?(\d+) of (\d+)/;
const tiles = async () => (await snapList()).filter((e) => TILE.test(e.t) && e.h > 0);

await shot('title'); await dump('title');
await press(/^Play$/); await shot('menu'); await dump('menu');
await press(/^Practice$/); await shot('practice'); await dump('practice');
const diffs = (await snapList()).filter((e) => /,\s*\d+ tiles/.test(e.t));
console.log('difficulties', diffs.map((d) => d.t).join(' ; '));
async function playRound(label, strategy, maxMoves = 60) {
  await find(/^Pause$/, 60000); await page.waitForTimeout(1000); await shot(label + ' start'); await dump(label);
  await press(/^Board mirror/);
  for (let m = 0; m < maxMoves; m++) {
    if (await find(/Table cleared|Round over|Out of room|No room|Tray full/i, 500) ) break;
    const ts = await tiles(); if (!ts.length) { await page.waitForTimeout(800); continue; }
    const tray = (await snapList()).filter((e) => /tray/i.test(e.t)).map((e) => e.t);
    if (m === 0) console.log('tray mirror:', tray.join(' ; '));
    const pick = strategy(ts, m);
    const b = await sigOf(); await tap(pick.x, pick.y);
    for (let t0 = Date.now(); Date.now() - t0 < 8000 && (await sigOf()) === b;) await frames(2);
    await settle();
    console.log(label, m, pick.t.slice(0,40), '=>', (await snapList()).filter((e) => /^Tray/.test(e.t)).map((e) => e.t).join(';'));
    if (m % 4 === 3) await shot(label + ' move ' + m);
  }
  await page.waitForTimeout(1000); await shot(label + ' end'); await dump(label + ' end');
}
// Round 1: greedy match - prefer a symbol with most copies visible
const greedy = (ts) => { const c = {}; ts.forEach((t) => { const k = t.t.match(TILE)[1]; c[k] = (c[k] || 0) + 1; }); return ts.slice().sort((a, b) => c[b.t.match(TILE)[1]] - c[a.t.match(TILE)[1]])[0]; };
await press(/Easy/);
await playRound('easy-greedy', greedy, 80);
await dump('after1');
// Round 2: lose on purpose: random distinct
await press(/Play again|Retry|Again|Replay/i) || await press(/Menu|Home|Back|Leave/i);
await dump('after-retry');
const hard = (await snapList()).find((e) => /Hard|Medium/.test(e.t));
if (hard) await press(new RegExp(hard.t.slice(0, 6)));
await playRound('lose', (ts, m) => ts[(m * 7) % ts.length], 40);
await close(); server.close(); process.exit(0);
