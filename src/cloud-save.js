// Optional cloud saves through Supabase. See SUPABASE.md.
//
// A signed-in player can upload a snapshot of the game's browser storage
// (every "salvo." key except device-only ones) to their own row of
// public.player_saves, and download it on another device. Talks to Supabase
// Auth and the Data API with fetch, so no client library is bundled.
// Nothing here runs or contacts the network until a project is configured
// and the player signs in.
const SalvoCloud = window.SalvoCloud = (() => {
  'use strict';
  const PREFIX = 'salvo.';
  // Device-specific or bulky keys that should not follow a player around.
  const EXCLUDE = new Set(['salvo.token', 'salvo.user', 'salvo.svcUrl', 'salvo.netUrl', 'salvo.replay']);
  // Kept outside the "salvo." prefix so they are never part of a snapshot.
  const CONFIG_KEY = 'salvo-cloud.config', SESSION_KEY = 'salvo-cloud.session', BACKUP_KEY = 'salvo-cloud.backup';
  const FORMAT = 1, TIMEOUT_MS = 15000;

  const read = (k) => { try { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch (_) { return null; } };
  const write = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } };

  function config() {
    const shipped = window.SALVO_SUPABASE || {}, local = read(CONFIG_KEY) || {};
    const url = String(local.url || shipped.url || '').trim().replace(/\/+$/, '');
    const key = String(local.publishableKey || shipped.publishableKey || '').trim();
    return { url, key, local: !!(local.url || local.publishableKey) };
  }
  function validUrl(url) {
    try { const u = new URL(url); return u.protocol === 'https:' || (u.protocol === 'http:' && /^(localhost|127\.0\.0\.1)$/.test(u.hostname)); } catch (_) { return false; }
  }
  const configured = () => { const c = config(); return validUrl(c.url) && c.key.length > 20; };

  async function request(path, { method = 'GET', body, token, prefer } = {}) {
    const c = config();
    if (!configured()) throw Error('Cloud save is not set up. Enter your Supabase project URL and publishable key.');
    const headers = { apikey: c.key, Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;
    if (prefer) headers.Prefer = prefer;
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    let res;
    try { res = await fetch(c.url + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl.signal, cache: 'no-store' }); }
    catch (e) { throw Error(e.name === 'AbortError' ? 'Supabase did not respond in time.' : 'Could not reach Supabase. Check the project URL and your connection.'); }
    finally { clearTimeout(timer); }
    const text = await res.text();
    let json = null; try { json = text ? JSON.parse(text) : null; } catch (_) {}
    if (!res.ok) {
      let msg = json && (json.msg || json.error_description || json.message || json.error) || ('HTTP ' + res.status);
      // PostgREST reports a missing table as PGRST205 (or 42P01 from Postgres).
      if (json && (json.code === 'PGRST205' || json.code === '42P01')) msg = 'The player_saves table is missing in this Supabase project. Apply the migration described in SUPABASE.md.';
      const err = Error(String(msg)); err.status = res.status; throw err;
    }
    return json;
  }

  // ---------- session ----------
  let session = read(SESSION_KEY);
  function keep(s) {
    if (!s || !s.access_token) throw Error('Supabase did not return a session.');
    session = {
      access_token: s.access_token, refresh_token: s.refresh_token,
      expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600),
      user: { id: s.user && s.user.id, email: s.user && s.user.email },
    };
    write(SESSION_KEY, session);
    return session;
  }
  function forget() { session = null; write(SESSION_KEY, null); }
  async function token() {
    if (!session) throw Error('Sign in first.');
    if (session.expires_at - 60 > Date.now() / 1000) return session.access_token;
    try { return keep(await request('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refresh_token } })).access_token; }
    catch (e) { if (e.status === 400 || e.status === 401) { forget(); throw Error('Your session expired. Sign in again.'); } throw e; }
  }
  async function signIn(email, password) {
    return keep(await request('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } }));
  }
  async function signUp(email, password) {
    const r = await request('/auth/v1/signup', { method: 'POST', body: { email, password } });
    if (r && r.access_token) { keep(r); return { signedIn: true }; }
    return { signedIn: false }; // email confirmation is on: the player must confirm, then sign in
  }
  async function signOut() {
    const t = session && session.access_token;
    forget();
    if (t) { try { await request('/auth/v1/logout', { method: 'POST', token: t }); } catch (_) {} }
  }

  // ---------- snapshots ----------
  function localKeys() {
    const out = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(PREFIX) && !EXCLUDE.has(k)) out.push(k); }
    return out.sort();
  }
  function snapshot() {
    const keys = {};
    for (const k of localKeys()) keys[k] = localStorage.getItem(k);
    return { format: FORMAT, savedAt: new Date().toISOString(), keys };
  }
  function apply(data) {
    if (!data || data.format !== FORMAT || typeof data.keys !== 'object' || Array.isArray(data.keys)) throw Error('The cloud save is not in a format this build understands.');
    for (const k of localKeys()) localStorage.removeItem(k);
    for (const [k, v] of Object.entries(data.keys)) if (k.startsWith(PREFIX) && !EXCLUDE.has(k) && typeof v === 'string') localStorage.setItem(k, v);
  }
  function device() {
    const ua = navigator.userAgent, b = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
    const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
    return (b + (os ? ' on ' + os : '')).slice(0, 120);
  }
  const build = () => { try { return String(BUILD_ID).slice(0, 40); } catch (_) { return ''; } };

  async function status() {
    const t = await token();
    const rows = await request('/rest/v1/player_saves?select=revision,updated_at,device,game_build&user_id=eq.' + encodeURIComponent(session.user.id), { token: t });
    return rows && rows[0] || null;
  }
  async function upload() {
    const t = await token(), data = snapshot();
    const rows = await request('/rest/v1/player_saves?on_conflict=user_id', {
      method: 'POST', token: t, prefer: 'resolution=merge-duplicates,return=representation',
      body: { user_id: session.user.id, data, device: device(), game_build: build() },
    });
    return { row: rows && rows[0], keys: Object.keys(data.keys).length };
  }
  async function download() {
    const t = await token();
    const rows = await request('/rest/v1/player_saves?select=data,revision,updated_at,device&user_id=eq.' + encodeURIComponent(session.user.id), { token: t });
    const row = rows && rows[0];
    if (!row) throw Error('There is no cloud save for this account yet. Upload one first.');
    // Keep what this device had, so a download can be undone.
    if (!write(BACKUP_KEY, snapshot())) throw Error('Not enough browser storage to keep a backup; nothing was changed.');
    apply(row.data);
    return row;
  }
  function undoDownload() {
    const b = read(BACKUP_KEY);
    if (!b) throw Error('There is no earlier download to undo.');
    apply(b); write(BACKUP_KEY, null);
  }

  // ---------- Settings -> Cloud save ----------
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const when = (iso) => { try { return new Date(iso).toLocaleString(); } catch (_) { return iso; } };
  // draft keeps what the player typed into the project form across redraws.
  let card = null, busy = false, cloudInfo = undefined, message = '', draft = null, lastEmail = '';

  function render() {
    if (!card) return;
    const c = config(), ready = configured(), signed = !!session;
    let html = `<span class="lbl">Cloud save</span>
      <span class="hint" style="font-size:11px;color:var(--muted)">Keep your progress, loadouts and settings in your own Supabase project and carry them between devices. Optional; the game works fully offline without it.</span>`;
    if (!ready || card.dataset.editing === '1') {
      html += `<label class="xrow"><span>Project URL</span><input type="url" id="cloudUrl" placeholder="https://xxxx.supabase.co" value="${esc(draft ? draft.url : c.url)}" autocomplete="off" spellcheck="false"></label>
        <label class="xrow"><span>Publishable key</span><input type="text" id="cloudKey" placeholder="sb_publishable_..." value="${esc(draft ? draft.key : c.key)}" autocomplete="off" spellcheck="false"></label>
        <div class="xrow"><span></span><span><button class="btn2" id="cloudSaveCfg">Save project</button>${c.local ? ' <button class="btn2" id="cloudClearCfg">Use built-in</button>' : ''}</span></div>
        <span class="hint" style="font-size:11px;color:var(--muted)">Find both in your Supabase dashboard under Project Settings → API keys. Use the publishable key, never the secret key.</span>`;
    } else if (!signed) {
      html += `<div class="xrow"><span>Project</span><span>${esc(new URL(c.url).host)} <button class="btn2" id="cloudEdit">Change</button></span></div>
        <label class="xrow"><span>Email</span><input type="email" id="cloudEmail" autocomplete="email" value="${esc(lastEmail)}"></label>
        <label class="xrow"><span>Password</span><input type="password" id="cloudPass" autocomplete="current-password" minlength="8"></label>
        <div class="xrow"><span></span><span><button class="btn2" id="cloudIn">Sign in</button> <button class="btn2" id="cloudUp">Create account</button></span></div>`;
    } else {
      const info = cloudInfo === undefined ? 'Checking…' : cloudInfo === null ? 'No cloud save yet' : `Revision ${esc(cloudInfo.revision)}, ${esc(when(cloudInfo.updated_at))}${cloudInfo.device ? ' from ' + esc(cloudInfo.device) : ''}`;
      html += `<div class="xrow"><span>Signed in</span><span>${esc(session.user.email || 'player')} <button class="btn2" id="cloudOut">Sign out</button></span></div>
        <div class="xrow"><span>Cloud copy</span><span id="cloudInfo">${info}</span></div>
        <div class="xrow"><span>This device</span><span>${localKeys().length} saved items</span></div>
        <div class="xrow"><span></span><span><button class="btn2" id="cloudPush">Upload to cloud</button> <button class="btn2" id="cloudPull"${cloudInfo ? '' : ' disabled'}>Download to this device</button>${read(BACKUP_KEY) ? ' <button class="btn2" id="cloudUndo">Undo download</button>' : ''}</span></div>
        <span class="hint" style="font-size:11px;color:var(--muted)">Upload replaces the cloud copy with this device's progress. Download replaces this device's progress with the cloud copy and reloads the game; Undo download restores what was here before.</span>`;
    }
    if (message) html += `<p class="hint" role="status" style="font-size:12px">${esc(message)}</p>`;
    card.innerHTML = html;
    card.querySelectorAll('button').forEach((b) => { b.disabled = b.disabled || busy; });
    bind();
  }
  async function run(fn) {
    if (busy) return; busy = true; message = ''; render();
    try { message = (await fn()) || ''; } catch (e) { message = e.message || String(e); }
    busy = false; render();
  }
  const on = (id, fn) => { const el = card.querySelector('#' + id); if (el) el.onclick = fn; };
  function bind() {
    on('cloudSaveCfg', () => {
      const url = card.querySelector('#cloudUrl').value.trim().replace(/\/+$/, ''), key = card.querySelector('#cloudKey').value.trim();
      draft = { url, key };
      if (!validUrl(url)) { message = 'Enter the project URL, e.g. https://xxxx.supabase.co'; return render(); }
      if (/^sb_secret_/.test(key) || /service_role/.test(atobSafe(key.split('.')[1]))) { message = 'That is a secret key. Use the publishable key; the secret key must never be in the game.'; return render(); }
      if (key.length < 20) { message = 'Enter the publishable key.'; return render(); }
      draft = null; write(CONFIG_KEY, { url, publishableKey: key }); forget(); delete card.dataset.editing; cloudInfo = undefined; message = 'Project saved.'; render();
    });
    on('cloudClearCfg', () => { draft = null; write(CONFIG_KEY, null); forget(); delete card.dataset.editing; message = ''; render(); });
    on('cloudEdit', () => { card.dataset.editing = '1'; message = ''; render(); });
    const creds = () => {
      const email = card.querySelector('#cloudEmail').value.trim(), pass = card.querySelector('#cloudPass').value;
      lastEmail = email;
      if (!/^\S+@\S+\.\S+$/.test(email)) throw Error('Enter your email address.');
      if (pass.length < 8) throw Error('Passwords are at least 8 characters.');
      return [email, pass];
    };
    // Read the fields before run() redraws the card.
    const withCreds = (fn) => () => { let c; try { c = creds(); } catch (e) { message = e.message; return render(); } run(() => fn(...c)); };
    on('cloudIn', withCreds(async (email, pass) => { await signIn(email, pass); refreshInfo(); return 'Signed in.'; }));
    on('cloudUp', withCreds(async (email, pass) => { const r = await signUp(email, pass); if (r.signedIn) { refreshInfo(); return 'Account created and signed in.'; } return 'Account created. Confirm it from the email Supabase sent, then sign in.'; }));
    on('cloudOut', () => run(async () => { await signOut(); cloudInfo = undefined; return 'Signed out. Progress on this device is unchanged.'; }));
    on('cloudPush', () => run(async () => {
      if (cloudInfo && !confirm(`Replace the cloud save (revision ${cloudInfo.revision}, ${when(cloudInfo.updated_at)}) with this device's progress?`)) return '';
      const r = await upload(); cloudInfo = r.row || null; return `Uploaded ${r.keys} items.`;
    }));
    on('cloudPull', () => run(async () => {
      if (!confirm('Replace the progress, loadouts and settings on this device with the cloud save? The game will reload.')) return '';
      await download(); setTimeout(() => location.reload(), 400); return 'Downloaded. Reloading…';
    }));
    on('cloudUndo', () => run(async () => {
      if (!confirm('Restore the progress this device had before the last download? The game will reload.')) return '';
      undoDownload(); setTimeout(() => location.reload(), 400); return 'Restored. Reloading…';
    }));
  }
  function atobSafe(s) { try { return atob((s || '').replace(/-/g, '+').replace(/_/g, '/')); } catch (_) { return ''; } }
  async function refreshInfo() {
    if (!session || !configured()) return;
    cloudInfo = undefined; render();
    try { cloudInfo = await status(); } catch (e) { cloudInfo = null; message = e.message; }
    render();
  }

  function mount() {
    const pane = document.getElementById('pane-settings'), col = pane && pane.querySelector('.mcol');
    if (!col || document.getElementById('cloudCard')) return;
    card = document.createElement('div');
    card.className = 'card opts'; card.id = 'cloudCard'; card.dataset.settings = 'cloud';
    const empty = document.getElementById('settingsEmpty');
    if (empty && empty.parentNode === col) col.insertBefore(card, empty); else col.append(card);
    render();
    if (window.SalvoFront && SalvoFront.filterSettings) SalvoFront.filterSettings();
    // Check the cloud copy whenever the Cloud save page is opened.
    const nav = document.querySelector('#settingsNav [data-settings-group="cloud"]');
    if (nav) nav.addEventListener('click', () => { if (session) refreshInfo(); });
    if (session) refreshInfo();
  }
  try { mount(); } catch (e) { console.warn('Cloud save unavailable:', e); }

  return { configured, signIn, signUp, signOut, upload, download, undoDownload, status, snapshot, get user() { return session && session.user; } };
})();
