// Browser test for Settings -> Cloud save (src/cloud-save.js).
//
//   node tools/test_cloud_save.mjs
//
// Needs Playwright with Chromium. Serves the built index.html over HTTP and
// runs a small in-memory stand-in for the Supabase Auth and Data API
// endpoints the client uses, then plays two devices through: configure the
// project, create an account, upload, sign in on a second device, download,
// and undo the download. Database rules themselves are tested separately by
// tools/test_supabase.sh against PostgreSQL.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const KEY = 'sb_publishable_test_key_0123456789abcdef';
const fail = (m) => { console.error('FAIL:', m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); console.log('ok -', m); };

// ---------- fake Supabase ----------
const users = new Map(), tokens = new Map(), saves = new Map();
let seq = 0;
function session(u) {
  const t = 'at-' + (++seq), r = 'rt-' + seq; tokens.set(t, u.id); tokens.set(r, u.id);
  return { access_token: t, refresh_token: r, expires_in: 3600, token_type: 'bearer', user: { id: u.id, email: u.email } };
}
const api = http.createServer((req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  let body = ''; req.on('data', (c) => (body += c)); req.on('end', () => {
    const send = (code, obj) => { res.writeHead(code, { ...cors, 'Content-Type': 'application/json' }); res.end(obj === undefined ? '' : JSON.stringify(obj)); };
    if (req.headers.apikey !== KEY) return send(401, { message: 'Invalid API key' });
    const u = new URL(req.url, 'http://x'), j = body ? JSON.parse(body) : {};
    const uid = tokens.get((req.headers.authorization || '').replace(/^Bearer /, ''));
    if (u.pathname === '/auth/v1/signup') {
      if (users.has(j.email)) return send(422, { msg: 'User already registered' });
      const user = { id: crypto.randomUUID(), email: j.email, password: j.password }; users.set(j.email, user);
      return send(200, session(user));
    }
    if (u.pathname === '/auth/v1/token' && u.searchParams.get('grant_type') === 'password') {
      const user = users.get(j.email);
      return user && user.password === j.password ? send(200, session(user)) : send(400, { error_description: 'Invalid login credentials' });
    }
    if (u.pathname === '/auth/v1/logout') return send(204);
    if (u.pathname === '/rest/v1/player_saves') {
      if (!uid) return send(401, { message: 'JWT required' });
      if (req.method === 'GET') {
        const row = saves.get(uid), want = u.searchParams.get('user_id');
        return send(200, row && want === 'eq.' + uid ? [row] : []);
      }
      if (req.method === 'POST') {
        if (j.user_id !== uid) return send(403, { message: 'new row violates row-level security policy' });
        const old = saves.get(uid);
        const row = { user_id: uid, data: j.data, device: j.device, game_build: j.game_build, revision: old ? old.revision + 1 : 1, updated_at: new Date().toISOString() };
        saves.set(uid, row); return send(201, [row]);
      }
    }
    send(404, { message: 'not found' });
  });
});
// ---------- static game ----------
const site = http.createServer((req, res) => {
  const p = new URL(req.url, 'http://x').pathname, file = path.join(root, p === '/' ? 'index.html' : p);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': file.endsWith('.html') ? 'text/html' : 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => api.listen(0, '127.0.0.1', r));
await new Promise((r) => site.listen(0, '127.0.0.1', r));
const API = `http://127.0.0.1:${api.address().port}`, SITE = `http://localhost:${site.address().port}/`;

const mesa = !!process.env.PIER_MESA;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  headless: !mesa,
  args: mesa ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-software-rasterizer']
             : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']
});
const errors = [];
async function device(name) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  // The lobby keeps rendering 3D; on software GL every action is slow.
  page.setDefaultTimeout(180000);
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  page.on('dialog', (d) => d.accept());
  return page;
}
async function openCloud(page) {
  await page.goto(SITE, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => window.SalvoCloud && document.getElementById('cloudCard'), null, { timeout: 120000 });
  await gotoCloud(page);
}
// The way a player gets there: start screen -> hub Settings -> Cloud save.
async function gotoCloud(page) {
  const start = page.locator('#frontStart');
  if (await start.isVisible()) {
    await page.waitForFunction(() => !document.getElementById('frontStart').disabled && /Press any button/.test(document.getElementById('frontStart').textContent), null, { timeout: 120000 });
    await start.click();
  }
  await page.locator('#frontSettings').click();
  await page.locator('#settingsNav [data-settings-group="cloud"]').click();
  await card(page).waitFor({ state: 'visible' });
}
const card = (page) => page.locator('#cloudCard');
const status = (page) => card(page).locator('[role=status]').innerText();
// Wait until the card's text matches re; on timeout, show what it said instead.
async function waitCard(page, re, what) {
  try { await page.waitForFunction((src) => new RegExp(src).test(document.getElementById('cloudCard')?.textContent || ''), re.source); }
  catch (e) { fail(`${what}: card said "${(await card(page).innerText().catch(() => '?')).replace(/\s+/g, ' ')}"`); }
}

try {
  // Device A: configure, create an account, upload.
  const a = await device('A');
  await openCloud(a);
  ok(await card(a).isVisible(), 'Settings -> Cloud save shows the card');
  ok(await a.evaluate(() => [...document.querySelectorAll('#settingsNav button')].some((b) => b.textContent === 'Cloud save')), 'Settings has a Cloud save category');
  await a.evaluate(() => { localStorage.setItem('salvo.prog', JSON.stringify({ xp: 4242, cr: 900 })); localStorage.setItem('salvo.fov', '97'); localStorage.setItem('salvo.token', 'device-only'); });
  await card(a).locator('#cloudKey').fill('sb_secret_should_be_refused_000000');
  await card(a).locator('#cloudUrl').fill(API);
  await card(a).locator('#cloudSaveCfg').click();
  ok(/secret key/.test(await status(a)), 'a secret key is refused');
  await card(a).locator('#cloudKey').fill(KEY);
  await card(a).locator('#cloudSaveCfg').click();
  await card(a).locator('#cloudEmail').fill('player@example.com');
  await card(a).locator('#cloudPass').fill('correct horse');
  await card(a).locator('#cloudUp').click();
  await waitCard(a, /[Ss]igned in/, 'signed in after sign-up');
  ok(true, 'account created and signed in');
  await waitCard(a, /No cloud save yet/, 'No cloud save yet');
  await card(a).locator('#cloudPush').click();
  await waitCard(a, /Uploaded/, 'Uploaded');
  const row = [...saves.values()][0];
  ok(row && JSON.parse(row.data.keys['salvo.prog']).xp === 4242, 'upload stores progression');
  ok(row && !('salvo.token' in row.data.keys), 'device-only keys are not uploaded');
  ok(row && row.data.keys['salvo.fov'] === '97', 'settings are uploaded');

  // The upload is complete. Release A's WebGL context before the second
  // device signs in so software renderers need only one active lobby.
  await a.context().close();
  // Device B: own progress, sign in, download, then undo.
  const b = await device('B');
  await openCloud(b);
  await b.evaluate(() => localStorage.setItem('salvo.prog', JSON.stringify({ xp: 1, cr: 0 })));
  await card(b).locator('#cloudUrl').fill(API);
  await card(b).locator('#cloudKey').fill(KEY);
  await card(b).locator('#cloudSaveCfg').click();
  await card(b).locator('#cloudEmail').fill('player@example.com');
  await card(b).locator('#cloudPass').fill('wrong password');
  await card(b).locator('#cloudIn').click();
  await waitCard(b, /Invalid login/, 'Invalid login');
  ok(true, 'a wrong password is reported');
  await card(b).locator('#cloudPass').fill('correct horse');
  await card(b).locator('#cloudIn').click();
  await waitCard(b, /Revision 1/, 'Revision 1');
  ok(true, 'second device sees the cloud copy');
  await Promise.all([b.waitForEvent('load', { timeout: 180000 }), card(b).locator('#cloudPull').click()]);
  ok(await b.evaluate(() => JSON.parse(localStorage.getItem('salvo.prog')).xp) === 4242, 'download replaces local progression and reloads');
  ok(await b.evaluate(() => localStorage.getItem('salvo.fov')) === '97', 'download brings settings');
  ok(await b.evaluate(() => typeof PROG === 'object' && PROG.xp === 4242), 'the reloaded game uses the downloaded progression');
  await b.waitForFunction(() => window.SalvoCloud && document.getElementById('cloudCard'), null, { timeout: 120000 });
  await gotoCloud(b);
  await Promise.all([b.waitForEvent('load', { timeout: 180000 }), card(b).locator('#cloudUndo').click()]);
  ok(await b.evaluate(() => JSON.parse(localStorage.getItem('salvo.prog')).xp) === 1, 'undo restores the earlier local progression');

  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join('; ') : ''));
  console.log('cloud save: all checks passed');
} finally {
  await browser.close(); api.close(); site.close();
}
