'use strict';
const {
  app, BrowserWindow, ipcMain, session, Tray, Menu, nativeImage, nativeTheme,
  shell, dialog, screen, globalShortcut, clipboard
} = require('electron');
const path = require('path');
const fs = require('fs');

// Cartella dati compatibile con le versioni precedenti (le partizioni persistenti restano valide).
app.setPath('userData', path.join(app.getPath('appData'), 'claude-multi-workspace-mac'));
app.setName('Workspace Hub');

const IS_MAC = process.platform === 'darwin';
const IS_WIN = process.platform === 'win32';
if (IS_WIN) app.setAppUserModelId('it.workspacehub.desktop');
const SHORTCUT = 'CommandOrControl+Shift+Space';
const ALLOWED_PERMISSIONS = new Set([
  'notifications', 'media', 'fullscreen', 'clipboard-sanitized-write', 'clipboard-read',
  'pointerLock', 'speaker-selection', 'idle-detection'
]);

const openWindows = new Map();      // id -> BrowserWindow
const badges = new Map();           // id -> numero non letti (dal titolo pagina)
const preparedPartitions = new Set();

let dashboardWindow = null;
let tray = null;
let isQuitting = false;
let hubData = null;                 // copia dei dati (la dashboard è l'unico editor)
let windowState = {};
let pendingRestore = null;
let dataBackedUp = false;
let lastLoginSetting = null;
let writeTimer = null;
let stateTimer = null;
let uiTimer = null;

/* ───────────── utilità ───────────── */
const file = (name) => path.join(app.getPath('userData'), name);
const validId = (id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(id);
const bgColor = () => (nativeTheme.shouldUseDarkColors ? '#181513' : '#fbf5ed');

function readJson(f, fallback) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fallback; } }
function writeJsonAtomic(f, obj) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2));
  fs.renameSync(tmp, f);
}
function validWebUrl(raw) {
  try { const u = new URL(raw); return ['http:', 'https:'].includes(u.protocol) ? u.toString() : null; } catch { return null; }
}
function isValidData(d) { return !!d && typeof d === 'object' && Array.isArray(d.environments); }
function findWorkspace(id) {
  if (!hubData) return null;
  for (const e of hubData.environments) {
    const w = (e.workspaces || []).find((x) => x && x.id === id);
    if (w) return w;
  }
  return null;
}
function workspaceLabel(id) {
  const w = findWorkspace(id);
  const n = badges.get(id);
  return (w ? w.name : id) + (n ? `  (${n})` : '');
}

/* ───────────── persistenza ───────────── */
function loadAll() {
  const d = readJson(file('hub-data.json'), null);
  hubData = isValidData(d) ? d : null;
  const s = readJson(file('window-state.json'), {});
  windowState = s && typeof s === 'object' ? s : {};
}
function flushData() {
  clearTimeout(writeTimer); writeTimer = null;
  if (!hubData) return;
  try {
    const f = file('hub-data.json');
    if (!dataBackedUp && fs.existsSync(f)) { fs.copyFileSync(f, file('hub-data.backup.json')); dataBackedUp = true; }
    writeJsonAtomic(f, hubData);
  } catch (e) { console.error('Salvataggio dati non riuscito:', e); }
}
function scheduleDataWrite() { clearTimeout(writeTimer); writeTimer = setTimeout(flushData, 300); }
function flushState() {
  clearTimeout(stateTimer); stateTimer = null;
  try { writeJsonAtomic(file('window-state.json'), windowState); } catch (e) { console.error(e); }
}
function scheduleStateWrite() { clearTimeout(stateTimer); stateTimer = setTimeout(flushState, 500); }
function saveOpenWindows() {
  try { writeJsonAtomic(file('open-workspaces.json'), [...openWindows.keys()]); } catch (e) { console.error(e); }
}
function readOpenWindows() {
  const a = readJson(file('open-workspaces.json'), []);
  return Array.isArray(a) ? a.filter(validId) : [];
}

/* ───────────── posizione e dimensione finestre ───────────── */
function boundsVisible(b) {
  return screen.getAllDisplays().some((d) => {
    const a = d.workArea;
    return b.x < a.x + a.width - 80 && b.x + b.width > a.x + 80 && b.y < a.y + a.height - 80 && b.y + b.height > a.y + 40;
  });
}
function initialBounds(key, defaults) {
  const s = windowState[key];
  if (s && [s.x, s.y, s.width, s.height].every(Number.isFinite) && s.width >= 400 && s.height >= 300 && boundsVisible(s)) {
    return { x: s.x, y: s.y, width: s.width, height: s.height };
  }
  return defaults;
}
function trackWindowState(key, win) {
  const save = () => {
    if (win.isDestroyed() || win.isMinimized() || win.isFullScreen()) return;
    windowState[key] = { ...win.getNormalBounds(), maximized: win.isMaximized() };
    scheduleStateWrite();
  };
  let t;
  const debounced = () => { clearTimeout(t); t = setTimeout(save, 400); };
  win.on('resize', debounced); win.on('move', debounced); win.on('close', save);
}

/* ───────────── sessioni, permessi, user agent ───────────── */
function cleanUserAgent(ua) {
  return ua.replace(/\sElectron\/[\d.]+/i, '').replace(/\s(?:Workspace[ -]Hub|workspace-hub-mac)\/[\d.]+/i, '');
}
function prepareSession(partition) {
  const ses = session.fromPartition(partition);
  if (preparedPartitions.has(partition)) return ses;
  preparedPartitions.add(partition);
  // Senza "Electron/x" nello user agent molti siti (login Google incluso) si comportano meglio.
  ses.setUserAgent(cleanUserAgent(ses.getUserAgent()));
  ses.setPermissionRequestHandler((_wc, permission, cb) => cb(ALLOWED_PERMISSIONS.has(permission)));
  ses.setPermissionCheckHandler((_wc, permission) => ALLOWED_PERMISSIONS.has(permission));
  ses.on('will-download', (_e, item) => {
    item.once('done', (_ev, state) => { if (state === 'completed' && IS_MAC && app.dock) app.dock.downloadFinished(item.getSavePath()); });
  });
  return ses;
}

/* ───────────── comportamento comune delle finestre web ───────────── */
const siteOf = (host) => { const p = host.split('.'); return p.length <= 2 ? host : p.slice(-2).join('.'); };
function sameSite(a, b) {
  try { return siteOf(new URL(a).hostname) === siteOf(new URL(b).hostname); } catch { return true; }
}
function looksLikeAuth(u) {
  try { const x = new URL(u); return /(^|[./_-])(accounts|login|signin|sign-in|auth|oauth2?|sso|authorize|idp|openid)([./_-]|$)/i.test(x.hostname + x.pathname); } catch { return false; }
}
const isExternalScheme = (u) => /^(mailto|tel|sms|facetime):/i.test(u);

function joinSections(sections) {
  const out = [];
  for (const s of sections.filter((x) => x.length)) { if (out.length) out.push({ type: 'separator' }); out.push(...s); }
  return out;
}
function attachContextMenu(wc) {
  wc.on('context-menu', (_e, p) => {
    const nav = wc.navigationHistory;
    const sections = [];
    if (p.dictionarySuggestions && p.dictionarySuggestions.length) {
      sections.push(p.dictionarySuggestions.slice(0, 5).map((s) => ({ label: s, click: () => wc.replaceMisspelling(s) })));
    }
    if (p.linkURL) {
      sections.push([
        { label: 'Apri link nel browser', click: () => { if (validWebUrl(p.linkURL)) shell.openExternal(p.linkURL); } },
        { label: 'Copia indirizzo link', click: () => clipboard.writeText(p.linkURL) }
      ]);
    }
    if (p.mediaType === 'image' && p.srcURL) {
      sections.push([
        { label: 'Copia immagine', click: () => wc.copyImageAt(p.x, p.y) },
        { label: 'Salva immagine…', click: () => wc.downloadURL(p.srcURL) }
      ]);
    }
    if (p.isEditable) {
      sections.push([
        { role: 'undo', label: 'Annulla', enabled: p.editFlags.canUndo }, { role: 'redo', label: 'Ripeti', enabled: p.editFlags.canRedo }
      ], [
        { role: 'cut', label: 'Taglia', enabled: p.editFlags.canCut }, { role: 'copy', label: 'Copia', enabled: p.editFlags.canCopy },
        { role: 'paste', label: 'Incolla', enabled: p.editFlags.canPaste }, { role: 'selectAll', label: 'Seleziona tutto' }
      ]);
    } else if (p.selectionText) {
      sections.push([{ role: 'copy', label: 'Copia' }]);
    }
    sections.push([
      { label: 'Indietro', enabled: nav.canGoBack(), click: () => nav.goBack() },
      { label: 'Avanti', enabled: nav.canGoForward(), click: () => nav.goForward() },
      { label: 'Ricarica', click: () => wc.reload() }
    ]);
    sections.push([{ label: 'Ispeziona elemento', click: () => wc.inspectElement(p.x, p.y) }]);
    Menu.buildFromTemplate(joinSections(sections)).popup();
  });
}
function attachCommon(wc, partition) {
  wc.setWindowOpenHandler(({ url, disposition }) => {
    if (!validWebUrl(url)) { if (isExternalScheme(url)) shell.openExternal(url); return { action: 'deny' }; }
    const from = wc.getURL();
    // Link "target=_blank" verso un altro sito → browser di sistema. Popup di login/OAuth → restano nell'app.
    if (from && disposition !== 'new-window' && !sameSite(url, from) && !looksLikeAuth(url)) {
      shell.openExternal(url); return { action: 'deny' };
    }
    return { action: 'allow', overrideBrowserWindowOptions: {
      width: 1000, height: 760, backgroundColor: bgColor(),
      webPreferences: { partition, contextIsolation: true, nodeIntegration: false, sandbox: true }
    } };
  });
  wc.on('did-create-window', (child) => attachCommon(child.webContents, partition));
  wc.on('will-navigate', (event, target) => {
    if (validWebUrl(target)) return;
    event.preventDefault();
    if (isExternalScheme(target)) shell.openExternal(target);
  });
  attachContextMenu(wc);
}

function errorPage(url, desc) {
  const e = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const html = `<!doctype html><meta charset="utf-8"><title>Impossibile caricare</title><style>
:root{color-scheme:light dark}body{font:15px/1.5 -apple-system,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#fbf5ed;color:#1c1a18}
@media(prefers-color-scheme:dark){body{background:#181513;color:#f3ece5}}main{max-width:440px;text-align:center;padding:24px}
h1{font-size:22px;margin:0 0 10px}p{opacity:.7;margin:6px 0}code{word-break:break-all;font-size:12px}
a{display:inline-block;margin-top:18px;background:#ed6b32;color:#fff;text-decoration:none;padding:10px 20px;border-radius:10px;font-weight:600}
</style><main><h1>Impossibile caricare la pagina</h1><p><code>${e(url)}</code></p><p>${e(desc)}</p><a href="${e(url)}">Riprova</a></main>`;
  return 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
}

/* ───────────── eventi verso la dashboard ───────────── */
function emit(payload) {
  const w = dashboardWindow;
  if (w && !w.isDestroyed()) w.webContents.send('ws:event', payload);
}
function parseBadge(title) {
  const m = /^\s*[([](\d{1,4})\+?[)\]]/.exec(title || '');
  return m ? Number(m[1]) : 0;
}
function updateDockBadge() {
  if (!IS_MAC || !app.dock) return;
  const total = [...badges.values()].reduce((a, b) => a + b, 0);
  app.dock.setBadge(total ? String(total) : '');
}
function setBadge(id, n) {
  if ((badges.get(id) || 0) === n) return;
  if (n) badges.set(id, n); else badges.delete(id);
  emit({ type: 'badge', id, count: n });
  updateDockBadge(); refreshUI();
}

/* ───────────── finestre workspace ───────────── */
function focusWindow(id) {
  const w = openWindows.get(id);
  if (!w || w.isDestroyed()) return;
  if (w.isMinimized()) w.restore();
  w.show(); w.focus();
}
function closeWorkspace(id) { const w = openWindows.get(id); if (w && !w.isDestroyed()) w.close(); }

function openWorkspace(data, opts = {}) {
  if (!data || !validId(String(data.id))) return;
  const id = String(data.id);
  const url = validWebUrl(String(data.url || ''));
  if (!url) return;
  const existing = openWindows.get(id);
  if (existing && !existing.isDestroyed()) { focusWindow(id); return; }

  const partition = `persist:workspace-${id}`;
  prepareSession(partition);
  const key = 'ws:' + id;
  const win = new BrowserWindow({
    ...initialBounds(key, { width: 1280, height: 860 }),
    minWidth: 720, minHeight: 520,
    title: String(data.name || 'Workspace').slice(0, 100),
    backgroundColor: bgColor(),
    show: !opts.inactive,
    webPreferences: { partition, contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true }
  });
  if (windowState[key] && windowState[key].maximized) win.maximize();
  if (opts.inactive) win.showInactive();
  trackWindowState(key, win);
  attachCommon(win.webContents, partition);

  openWindows.set(id, win);
  saveOpenWindows();
  emit({ type: 'opened', id, restored: !!opts.inactive });
  refreshUI();

  win.on('page-title-updated', (event, title) => {
    event.preventDefault();
    win.setTitle(String(title || data.name || 'Workspace').slice(0, 120));
    setBadge(id, parseBadge(title));
  });
  win.webContents.on('page-favicon-updated', (_e, favs) => {
    const f = (favs || []).find((u) => /^https?:/i.test(u));
    if (f) emit({ type: 'favicon', id, url: f });
  });
  win.webContents.on('did-fail-load', (_e, code, desc, failedUrl, isMainFrame) => {
    if (!isMainFrame || code === -3 || String(failedUrl).startsWith('data:')) return;
    win.loadURL(errorPage(failedUrl || url, desc)).catch(() => {});
  });
  let crashes = 0;
  win.webContents.on('render-process-gone', () => { if (++crashes <= 2 && !win.isDestroyed()) setTimeout(() => win.reload(), 800); });
  win.on('closed', () => {
    if (openWindows.get(id) === win) { openWindows.delete(id); badges.delete(id); }
    if (isQuitting) return;
    saveOpenWindows();
    emit({ type: 'closed', id });
    updateDockBadge(); refreshUI();
  });
  win.loadURL(url).catch((err) => { if (err && err.code !== 'ERR_ABORTED') console.error('Caricamento non riuscito:', err.message); });
}

/* ───────────── dashboard ───────────── */
function showDashboard() {
  if (dashboardWindow && !dashboardWindow.isDestroyed()) {
    if (dashboardWindow.isMinimized()) dashboardWindow.restore();
    dashboardWindow.show(); dashboardWindow.focus();
    return dashboardWindow;
  }
  dashboardWindow = new BrowserWindow({
    ...initialBounds('hub', { width: 1380, height: 920 }),
    minWidth: 900, minHeight: 620, title: 'Workspace Hub', backgroundColor: bgColor(),
    ...(IS_MAC ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 20, y: 20 } } : {}),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  trackWindowState('hub', dashboardWindow);
  dashboardWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  dashboardWindow.webContents.on('will-navigate', (e) => e.preventDefault());
  dashboardWindow.loadFile(path.join(__dirname, 'index.html'));
  dashboardWindow.on('close', (event) => { if (!isQuitting) { event.preventDefault(); dashboardWindow.hide(); } });
  dashboardWindow.on('closed', () => { dashboardWindow = null; });
  return dashboardWindow;
}
function toggleDashboard() {
  const w = dashboardWindow;
  if (w && !w.isDestroyed() && w.isVisible() && w.isFocused()) w.hide(); else showDashboard();
}
function sendCommand(cmd) {
  const w = showDashboard();
  const go = () => { if (!w.isDestroyed()) w.webContents.send('ui:command', cmd); };
  if (w.webContents.isLoading()) w.webContents.once('did-finish-load', go); else go();
}
function quitApp() { isQuitting = true; app.quit(); }

/* ───────────── menu applicazione e tray ───────────── */
function launchMenus() {
  if (!hubData) return [];
  return hubData.environments.filter((e) => (e.workspaces || []).length).map((e) => ({
    label: e.name,
    submenu: e.workspaces.map((w) => ({
      label: w.name, type: 'checkbox', checked: openWindows.has(w.id), click: () => openWorkspace(w)
    }))
  }));
}
function openItems() {
  return [...openWindows.keys()].map((id) => ({ label: workspaceLabel(id), click: () => focusWindow(id) }));
}
function focusedNav(fn) {
  const w = BrowserWindow.getFocusedWindow();
  if (w && w !== dashboardWindow) fn(w.webContents.navigationHistory, w.webContents);
}
function buildAppMenu() {
  const open = openItems();
  const template = [
    ...(!IS_MAC ? [] : [{ label: app.name, submenu: [
      { role: 'about', label: 'Informazioni su Workspace Hub' },
      { type: 'separator' },
      { label: 'Impostazioni…', accelerator: 'CmdOrCtrl+,', click: () => sendCommand('settings') },
      { type: 'separator' },
      { role: 'services', label: 'Servizi' },
      { type: 'separator' },
      { role: 'hide', label: 'Nascondi Workspace Hub' }, { role: 'hideOthers', label: 'Nascondi altri' }, { role: 'unhide', label: 'Mostra tutto' },
      { type: 'separator' },
      { label: 'Esci completamente', accelerator: 'CmdOrCtrl+Q', click: quitApp }
    ] }]),
    { label: 'File', submenu: [
      { label: 'Nuovo workspace…', accelerator: 'CmdOrCtrl+N', click: () => sendCommand('new-workspace') },
      { label: 'Nuovo ambiente…', accelerator: 'CmdOrCtrl+Shift+N', click: () => sendCommand('new-environment') },
      { type: 'separator' },
      { role: 'close', label: 'Chiudi finestra' },
      ...(IS_MAC ? [] : [
        { type: 'separator' },
        { label: 'Impostazioni…', accelerator: 'CmdOrCtrl+,', click: () => sendCommand('settings') },
        { label: 'Esci completamente', accelerator: 'CmdOrCtrl+Q', click: quitApp }
      ])
    ] },
    { label: 'Modifica', submenu: [
      { role: 'undo', label: 'Annulla' }, { role: 'redo', label: 'Ripeti' }, { type: 'separator' },
      { role: 'cut', label: 'Taglia' }, { role: 'copy', label: 'Copia' }, { role: 'paste', label: 'Incolla' },
      { role: 'pasteAndMatchStyle', label: 'Incolla e adatta stile' }, { role: 'selectAll', label: 'Seleziona tutto' }
    ] },
    { label: 'Vista', submenu: [
      { role: 'reload', label: 'Ricarica' }, { role: 'forceReload', label: 'Ricarica da zero' }, { type: 'separator' },
      { role: 'resetZoom', label: 'Dimensione reale' }, { role: 'zoomIn', label: 'Ingrandisci' }, { role: 'zoomOut', label: 'Riduci' },
      { type: 'separator' }, { role: 'togglefullscreen', label: 'Schermo intero' }, { role: 'toggleDevTools', label: 'Strumenti sviluppatore' }
    ] },
    { label: 'Naviga', submenu: [
      { label: 'Indietro', accelerator: 'CmdOrCtrl+[', click: () => focusedNav((h) => h.canGoBack() && h.goBack()) },
      { label: 'Avanti', accelerator: 'CmdOrCtrl+]', click: () => focusedNav((h) => h.canGoForward() && h.goForward()) },
      { type: 'separator' },
      { label: 'Mostra dashboard', accelerator: 'CmdOrCtrl+Shift+H', click: showDashboard },
      { label: 'Cerca workspace…', accelerator: 'CmdOrCtrl+K', click: () => sendCommand('palette') },
      { type: 'separator' },
      { label: 'Workspace aperti', enabled: open.length > 0, submenu: open.length ? open : [{ label: 'Nessuno', enabled: false }] }
    ] },
    { role: 'windowMenu', label: 'Finestra' }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
function createTray() {
  let img = nativeImage.createFromPath(path.join(__dirname, '..', 'build', IS_MAC ? 'trayTemplate.png' : 'tray.png'));
  if (img.isEmpty()) img = nativeImage.createFromPath(path.join(__dirname, '..', 'build', 'icon.png'));
  img = img.resize({ width: IS_WIN ? 16 : 18, height: IS_WIN ? 16 : 18 });
  if (IS_MAC) img.setTemplateImage(true);
  tray = new Tray(img);
  tray.setToolTip('Workspace Hub');
  tray.on('click', showDashboard);
  refreshTray();
}
function refreshTray() {
  if (!tray) return;
  const open = openItems();
  const total = [...badges.values()].reduce((a, b) => a + b, 0);
  const items = [
    { label: 'Mostra Workspace Hub', accelerator: SHORTCUT, click: showDashboard },
    { label: 'Cerca workspace…', click: () => sendCommand('palette') },
    { type: 'separator' },
    { label: open.length ? `Aperti ora (${open.length})` : 'Nessun workspace aperto', enabled: false },
    ...open
  ];
  if (open.length) items.push({ label: 'Porta tutti in primo piano', click: () => { for (const id of openWindows.keys()) focusWindow(id); } });
  const envs = launchMenus();
  if (envs.length) items.push({ type: 'separator' }, { label: 'Apri workspace', enabled: false }, ...envs);
  items.push({ type: 'separator' }, { label: 'Esci completamente da Workspace Hub', click: quitApp });
  tray.setContextMenu(Menu.buildFromTemplate(items));
  tray.setToolTip(total ? `Workspace Hub — ${total} non lette` : 'Workspace Hub');
}
function refreshUI() {
  clearTimeout(uiTimer);
  uiTimer = setTimeout(() => { try { buildAppMenu(); refreshTray(); } catch (e) { console.error(e); } }, 120);
}

/* ───────────── impostazioni di sistema ───────────── */
function applySettings() {
  const s = (hubData && hubData.settings) || {};
  const login = !!s.launchAtLogin;
  if (app.isPackaged && login !== lastLoginSetting && (IS_MAC || process.platform === 'win32')) {
    try { app.setLoginItemSettings({ openAtLogin: login }); } catch (e) { console.error(e); }
  }
  lastLoginSetting = login;
  globalShortcut.unregisterAll();
  if (s.globalShortcut !== false) { try { globalShortcut.register(SHORTCUT, toggleDashboard); } catch (e) { console.error(e); } }
}
function restoreWindows(ids) {
  for (const id of ids) { const w = findWorkspace(id); if (w) openWorkspace(w, { inactive: true }); }
}

/* ───────────── IPC ───────────── */
ipcMain.handle('data:load', () => hubData);
ipcMain.on('data:save', (_e, d) => {
  if (!isValidData(d)) return;
  hubData = d;
  scheduleDataWrite(); applySettings(); refreshUI();
  if (pendingRestore) { const ids = pendingRestore; pendingRestore = null; if (d.settings && d.settings.restoreWindows === false) return; restoreWindows(ids); }
});
ipcMain.on('ws:open', (_e, d) => openWorkspace(d));
ipcMain.on('ws:close', (_e, id) => { if (validId(String(id))) closeWorkspace(String(id)); });
ipcMain.on('ws:focus', (_e, id) => { if (validId(String(id))) focusWindow(String(id)); });
ipcMain.on('ws:reload', (_e, id) => { const w = openWindows.get(String(id)); if (w && !w.isDestroyed()) w.webContents.reload(); });
ipcMain.handle('ws:state', () => ({ open: [...openWindows.keys()], badges: Object.fromEntries(badges) }));
ipcMain.handle('ws:clear-session', async (_e, id) => {
  id = String(id);
  if (!validId(id)) return false;
  closeWorkspace(id);
  const ses = session.fromPartition(`persist:workspace-${id}`);
  await ses.clearStorageData();
  await ses.clearCache();
  return true;
});
ipcMain.handle('data:export', async (_e, d) => {
  const stamp = new Date().toISOString().slice(0, 10);
  const r = await dialog.showSaveDialog(dashboardWindow, {
    defaultPath: `workspace-hub-backup-${stamp}.json`, filters: [{ name: 'JSON', extensions: ['json'] }]
  });
  if (r.canceled || !r.filePath) return { ok: false, canceled: true };
  try { fs.writeFileSync(r.filePath, JSON.stringify(isValidData(d) ? d : hubData, null, 2)); return { ok: true, path: r.filePath }; }
  catch (err) { return { ok: false, error: String(err.message || err) }; }
});
ipcMain.handle('data:import', async () => {
  const r = await dialog.showOpenDialog(dashboardWindow, { properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] });
  if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
  try {
    if (fs.statSync(r.filePaths[0]).size > 5 * 1024 * 1024) return { ok: false, error: 'File troppo grande.' };
    const j = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8'));
    return isValidData(j) ? { ok: true, data: j } : { ok: false, error: 'Il file non è un backup di Workspace Hub.' };
  } catch (err) { return { ok: false, error: 'Impossibile leggere il file.' }; }
});
ipcMain.handle('app:meta', () => ({ version: app.getVersion(), platform: process.platform }));
ipcMain.on('app:quit', quitApp);

/* ───────────── avvio ───────────── */
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => showDashboard());
  app.whenReady().then(() => {
    loadAll();
    buildAppMenu();
    createTray();
    if (IS_MAC && app.dock) { try { app.dock.setIcon(path.join(__dirname, '..', 'build', 'icon.png')); } catch { /* icona del Dock */ } }
    const atLogin = (IS_MAC || IS_WIN) && app.getLoginItemSettings().wasOpenedAtLogin;
    if (!atLogin) showDashboard();
    applySettings();
    const ids = readOpenWindows();
    if (!hubData) pendingRestore = ids;   // primo avvio dopo l'aggiornamento: i dati arrivano dalla dashboard
    else if (hubData.settings && hubData.settings.restoreWindows === false) { /* ripristino disattivato */ }
    else restoreWindows(ids);
    app.on('activate', showDashboard);
  });
  app.on('before-quit', () => { isQuitting = true; saveOpenWindows(); flushData(); flushState(); });
  app.on('will-quit', () => globalShortcut.unregisterAll());
  app.on('window-all-closed', () => { /* resta attiva nella barra dei menu */ });
}
