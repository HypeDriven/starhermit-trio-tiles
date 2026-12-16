import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
const dir = resolve('.');
const OUT = resolve('out/playtest/casual'); mkdirSync(OUT, { recursive: true });
function findPW() { for (const r of [dir, resolve(dir, '..'), ...readdirSync(resolve(dir, '..')).map((d) => resolve(dir, '..', d))]) { const p = join(r, 'node_modules', 'playwright-core'); if (existsSync(p)) return createRequire(join(r, 'package.json'))('playwright-core'); } throw new Error('no pw'); }
const { chromium } = findPW();
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.ts': 'text/plain', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '') || 'index.html';
  if (path === 'api/v1/time') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ serverTime: Date.now(), serverTimeIso: new Date().toISOString() })); return; }
  const parts = path.split('/');
  if (parts.some((p) => p.startsWith('.') || p === '..') || ['tests', 'tools', 'node_modules', 'out'].includes(parts[0])) { res.writeHead(404).end(); return; }
  const file = join(dir, path);
  if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;
const { launchChrome } = await import('/home/albert/games/tools/gpu-chrome.mjs');
const { browser, gpu, close } = await launchChrome(chromium);
console.log('# chrome on', gpu);
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/adapter|GL Driver|\/api\//.test(m.text())) errs.push(m.text()); });
await page.goto(url, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => ['running', 'error'].includes(document.documentElement.dataset.starhermit), null, { timeout: 90000 }).catch(() => {});
await page.waitForTimeout(4000);
let n = 0; const T0 = Date.now();
const shot = async (tag = '') => { const f = join(OUT, `${String(n++).padStart(2, '0')}.png`); await page.screenshot({ path: f }); console.log('shot', f, tag); };
const snap = () => page.evaluate(() => [...document.querySelectorAll('[role=button],[role=checkbox],[role=scrollbar],[data-kind=label]')].map((e) => { const r = e.getBoundingClientRect(); return `${e.getAttribute('aria-label') ?? e.textContent.trim()}@${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)}`; }));
const labels = async () => (await snap()).map((s) => s.replace(/@.*$/, ''));
const frames = (k) => page.evaluate((k) => new Promise((r) => { let i = 0; const f = () => (++i >= k ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), k);
const settle = async () => { let prev = (await snap()).join('\n'); const t = Date.now(); while (Date.now() - t < 10000) { await frames(2); const s = (await snap()).join('\n'); if (s === prev) return; prev = s; } };
const find = (name) => page.getByRole('button', { name, exact: true }).or(page.getByText(name, { exact: true })).first();
const rectOf = async (name) => { const e = (await snap()).find((s) => s.startsWith(name + '@')); if (!e) return null; const [x, y, w, h] = e.slice(name.length + 1).split(',').map(Number); return { x, y, w, h }; };
const press = async (name) => {
  const t0 = Date.now(); let b = null;
  while (Date.now() - t0 < 60000) { const a = await rectOf(name); await page.waitForTimeout(500); const c = await rectOf(name); if (a && c && a.x === c.x && a.y === c.y && c.w > 0) { b = c; break; } }
  if (!b) { console.log('no rect for', name); return; }
  await page.mouse.click(b.x + b.w / 2, b.y + b.h / 2); await page.waitForTimeout(400); await settle();
};
const dump = async (t) => console.log(`[${Math.round((Date.now() - T0) / 1000)}s] ${t}:`, (await labels()).filter((l)=>!/ tile, layer/.test(l)).slice(0, 14).join(' | '));
await shot('title'); await dump('title');
await press('Play'); await dump('after play'); await shot();
await press('Journey'); await dump('journey'); await shot();
const waitL = (re, ms = 60000) => page.waitForFunction((src) => [...document.querySelectorAll('[aria-label]')].some((e) => new RegExp(src).test(e.getAttribute('aria-label'))), re.source, { timeout: ms }).catch(() => {});
await waitL(/^Easy/); await press((await labels()).find((l) => /^Easy/.test(l))); await shot('easy');
await waitL(/^First Steeps 1|1, \d+ tiles/); await dump('stages');
const stage = (await labels()).find((l) => /1, \d+ tiles/.test(l)) ?? (await labels())[0];
await press(stage);
await find('Pause').waitFor({ timeout: 60000 }); await page.waitForTimeout(2000); await shot('stage'); await dump('stage');
const tileRe = /^(.*) tile, layer (\d+), (\d+) of (\d+)\./;
const play = async (mode, maxMoves, endBy) => {
  for (let i = 0; i < maxMoves && Date.now() < endBy; i++) {
    const ls = await labels();
    const tiles = ls.filter((l) => tileRe.test(l)).map((l) => ({ l, name: l.match(tileRe)[1] }));
    if (!tiles.length) { await dump(`no tiles (move ${i})`); return; }
    const cnt = {}; tiles.forEach((t) => (cnt[t.name] = (cnt[t.name] || 0) + 1));
    let pick;
    if (mode === 'smart') pick = tiles.sort((a, b) => cnt[b.name] - cnt[a.name])[0];
    else pick = tiles[Math.floor(Math.random() * tiles.length)];
    await press(pick.l);
    if (i % 3 === 2) await shot(`${mode} move ${i}`);
    const ends = (await labels()).filter((l) => /cleared|failed|full|Try again|Retry|Next stage|Results|Game over|Stage complete/i.test(l));
    if (ends.length) { await dump('end?'); return; }
  }
};
await play('smart', 40, Date.now() + 60000);
await shot('after smart'); await dump('after smart');
await page.waitForTimeout(1500); await shot(); await dump('state');
// try to lose: restart via whatever retry button, else continue randomly
const l1 = await labels();
const again = l1.find((l) => /Retry|Try again|Restart|Play again|Replay/i.test(l));
if (again) { await press(again); await page.waitForTimeout(1500); }
else if (!l1.some((l) => tileRe.test(l)) && l1.includes('Next stage')) { await press('Next stage'); await find('Pause').waitFor({ timeout: 60000 }); }
await play('random', 40, Date.now() + 45000);
await shot('after random'); await dump('final');
await page.waitForTimeout(1500); await shot(); await dump('final2');
console.log('errors:', JSON.stringify(errs.slice(0, 5)));
await close(); server.close();
