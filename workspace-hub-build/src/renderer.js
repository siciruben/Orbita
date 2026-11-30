'use strict';
/* Workspace Hub — dashboard. I dati vivono in un file gestito dal main process;
   questo script è l'unico editor e ne invia una copia a ogni modifica. */
const api = window.hub;
const IS_MAC_UI = api.platform === 'darwin';
const MODK = IS_MAC_UI ? '⌘' : 'Ctrl+';
const SHORTCUT_LABEL = IS_MAC_UI ? '⇧⌘Spazio' : 'Ctrl+Maiusc+Spazio';
const LEGACY_KEY = 'workspace-hub-data-v1';
const COLORS = ['#ed6b32', '#e0457b', '#9477c8', '#548bd0', '#2fa5a0', '#4fa35c', '#d9a21b', '#6b7280'];
/* Set di icone SVG (tratto 1.8, 24×24) — sostituisce i caratteri unicode */
const P = {
  home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  power: '<path d="M12 3v8"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9 6.7 19.6l1-5.8L3.5 9.7l5.9-.9z"/>',
  dots: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  cards: '<rect x="3" y="4" width="8" height="16" rx="2"/><rect x="13" y="4" width="8" height="16" rx="2"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3 13h18"/>',
  diamond: '<path d="M12 3l9 9-9 9-9-9z"/>',
  sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16v4M17 18h4"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
  flag: '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
  bolt: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
  cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 10.5 3.8 3.8 0 0 1 17.5 18z"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'
};
const ENV_ICONS = ['sun', 'briefcase', 'diamond', 'sparkle', 'layers', 'book', 'flag', 'heart', 'bolt', 'home', 'cloud', 'globe'];
const LEGACY_ICONS = { '☼': 'sun', '▦': 'briefcase', '◇': 'diamond', '✦': 'sparkle', '❖': 'layers', '☰': 'book', '⚑': 'flag', '♥': 'heart', '★': 'bolt', '⌂': 'home', '✎': 'book', '☁': 'cloud' };
const svg = (name, size = 18) => `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
const envIcon = (key, size = 16) => (P[key] ? svg(key, size) : esc(key));
const SUGGESTIONS = [
  { name: 'ChatGPT', url: 'https://chatgpt.com', group: 'AI' },
  { name: 'Claude', url: 'https://claude.ai', group: 'AI' },
  { name: 'Gmail', url: 'https://mail.google.com', group: 'Comunicazione' },
  { name: 'Google Calendar', url: 'https://calendar.google.com', group: 'Comunicazione' },
  { name: 'WhatsApp Web', url: 'https://web.whatsapp.com', group: 'Comunicazione' },
  { name: 'Notion', url: 'https://www.notion.so', group: 'Documenti' },
  { name: 'Google Drive', url: 'https://drive.google.com', group: 'Documenti' },
  { name: 'GitHub', url: 'https://github.com', group: 'Progetti' }
];

/* ───────── utilità ───────── */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = (p = 'ws') => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const sym = (v, n) => Array.from(String(v ?? '').trim()).slice(0, n).join('');
const hexColor = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : '');
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const initials = (n) => Array.from((n || 'W').trim()).slice(0, 2).join('').toUpperCase();

function cleanUrl(raw) {
  raw = String(raw || '').trim();
  if (!raw) return null;
  if (!/^https?:\/\//i.test(raw)) {
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) return null;
    raw = (/^(localhost|\d{1,3}(\.\d{1,3}){3})(:|\/|$)/i.test(raw) ? 'http://' : 'https://') + raw;
  }
  try { const u = new URL(raw); return ['http:', 'https:'].includes(u.protocol) && u.hostname ? u.toString() : null; } catch { return null; }
}

/* ───────── modello dati ───────── */
const defaultSettings = () => ({ theme: 'auto', restoreWindows: true, launchAtLogin: false, globalShortcut: true });
function starter() {
  return {
    version: 2, activeEnvironment: 'start', view: 'dashboard', settings: defaultSettings(),
    environments: [
      { id: 'personal', name: 'Personale', icon: 'sun', color: '#e97845', workspaces: [] },
      { id: 'work', name: 'Lavoro', icon: 'briefcase', color: '#548bd0', workspaces: [] },
      { id: 'pro', name: 'Professionale', icon: 'diamond', color: '#9477c8', workspaces: [] }
    ]
  };
}
function normalize(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.environments)) return starter();
  const envIds = new Set(); const wsIds = new Set();
  const okId = (id, set, p) => {
    id = String(id || '');
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id) || set.has(id)) id = uid(p);
    set.add(id); return id;
  };
  let environments = raw.environments.filter((e) => e && typeof e === 'object').map((e) => ({
    id: okId(e.id, envIds, 'env'),
    name: str(e.name, 40) || 'Ambiente',
    icon: (() => { const k = LEGACY_ICONS[e.icon] || e.icon; return ENV_ICONS.includes(k) ? k : (sym(k, 2) || 'layers'); })(),
    color: hexColor(e.color) || '#e97845',
    workspaces: (Array.isArray(e.workspaces) ? e.workspaces : []).map((w) => {
      const url = cleanUrl(w && w.url);
      if (!url) return null;
      return {
        id: okId(w.id, wsIds, 'ws'), name: str(w.name, 50) || hostOf(url), url,
        description: str(w.description, 90), group: str(w.group, 30) || 'Generale',
        icon: sym(w.icon, 3), color: hexColor(w.color) || '#e97845',
        favorite: !!w.favorite, favicon: /^https?:\/\//i.test(w.favicon || '') ? String(w.favicon).slice(0, 500) : '',
        lastOpened: Number(w.lastOpened) || 0, openCount: Number(w.openCount) || 0, createdAt: Number(w.createdAt) || Date.now()
      };
    }).filter(Boolean)
  }));
  if (!environments.length) environments = starter().environments;
  const s = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  const d = defaultSettings();
  const settings = {
    theme: ['auto', 'light', 'dark'].includes(s.theme) ? s.theme : d.theme,
    restoreWindows: s.restoreWindows !== false, launchAtLogin: !!s.launchAtLogin, globalShortcut: s.globalShortcut !== false
  };
  return {
    version: 2,
    activeEnvironment: raw.activeEnvironment === 'start' || environments.some((e) => e.id === raw.activeEnvironment) ? raw.activeEnvironment : 'start',
    view: ['dashboard', 'grid', 'list'].includes(raw.view) ? raw.view : 'dashboard',
    settings, environments
  };
}

/* ───────── stato ───────── */
let data = starter();
let running = new Set();
let badges = {};
let selectedGroup = 'Tutti';
let query = '';
let dragId = null;
let saveTimer = null;
let modalResolve = null;
let lastFocus = null;
let palette = null;

const activeEnv = () => data.environments.find((e) => e.id === data.activeEnvironment) || null;
const allWorkspaces = () => data.environments.flatMap((e) => e.workspaces.map((w) => ({ ...w, _env: e })));
function findWs(id) {
  for (const e of data.environments) { const w = e.workspaces.find((x) => x.id === id); if (w) return { env: e, ws: w }; }
  return null;
}
function save(rerender = true) {
  clearTimeout(saveTimer); saveTimer = null;
  api.saveData(data);
  if (rerender) render();
}
function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(() => save(false), 400); }
function applyTheme() { document.documentElement.dataset.theme = data.settings.theme; }
function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  $('#toasts').replaceChildren(t); setTimeout(() => { if (t.isConnected) t.remove(); }, 2600);
}

/* ───────── rendering ───────── */
const favHTML = (w) => `<span class="ini">${esc(initials(w.name))}</span><img class="fav" src="${esc(w.favicon)}" alt="" data-fav>`;
function iconInner(w) {
  if (w.icon) return esc(w.icon);
  return w.favicon ? favHTML(w) : esc(initials(w.name));
}
function miniIcon(w) {
  return `<span class="mini" style="--c:${esc(w.color)}">${w.icon ? esc(w.icon) : w.favicon ? favHTML(w) : esc(initials(w.name))}</span>`;
}
function cardHTML(w, { showEnv = false, draggable = false } = {}) {
  const isRun = running.has(w.id);
  const n = badges[w.id] || 0;
  const env = showEnv ? (w._env || findWs(w.id)?.env) : null;
  return `<article class="card${isRun ? ' running' : ''}" data-id="${esc(w.id)}" tabindex="0" role="button" aria-label="Apri ${esc(w.name)}" ${draggable ? 'draggable="true"' : ''} style="--c:${esc(w.color)}">
    <div class="card-top"><div class="app-icon">${iconInner(w)}${n ? `<span class="badge">${n > 99 ? '99+' : n}</span>` : ''}</div></div>
    <div class="card-tools">
      <button class="star${w.favorite ? ' on' : ''}" data-action="fav" title="${w.favorite ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}" aria-label="Preferito">${svg('star', 16)}</button>
      <button data-action="menu" title="Altre azioni" aria-label="Altre azioni">${svg('dots', 16)}</button>
    </div>
    <div class="card-info"><h3>${esc(w.name)}</h3><p>${esc(w.description || hostOf(w.url))}</p></div>
    <div class="card-foot">${isRun ? '<span class="tag run"><span class="dot"></span>Aperto</span>' : ''}<span class="tag">${esc(w.group)}</span>${env ? `<span class="tag">${esc(env.name)}</span>` : ''}</div>
  </article>`;
}
const viewClass = () => (data.view === 'grid' ? 'cards icons' : data.view === 'list' ? 'cards rows' : 'cards');
const cardsHTML = (items, opts) => `<div class="${viewClass()}">${items.map((w) => cardHTML(w, opts)).join('')}</div>`;
const section = (title, count, body) => `<section class="section"><div class="section-head"><h2>${esc(title)}</h2>${count != null ? `<span>${count}</span>` : ''}</div>${body}</section>`;

function renderNav() {
  const nav = $('#nav');
  const runList = [...running].map((id) => findWs(id)).filter(Boolean);
  nav.innerHTML = `
    <button class="nav-item${data.activeEnvironment === 'start' ? ' active' : ''}" data-nav="start" style="--c:var(--accent)"><span class="nav-ico">${svg('home', 15)}</span><span class="nav-name">Start</span></button>
    <div class="side-label">Ambienti</div>
    ${data.environments.map((e, i) => `<button class="nav-item${data.activeEnvironment === e.id ? ' active' : ''}" data-nav="${esc(e.id)}" style="--c:${esc(e.color)}" title="${MODK}${i + 2}"><span class="nav-ico">${envIcon(e.icon, 15)}</span><span class="nav-name">${esc(e.name)}</span><small>${e.workspaces.length}</small></button>`).join('')}
    <button class="nav-item subtle" data-action="new-environment"><span class="nav-ico" style="--c:var(--muted)">${svg('plus', 15)}</span><span class="nav-name">Nuovo ambiente</span></button>
    ${runList.length ? `<div class="side-label">Aperti ora</div>${runList.map(({ ws }) => `<div class="run-item" style="--c:${esc(ws.color)}"><button class="run-main" data-action="focus" data-id="${esc(ws.id)}">${miniIcon(ws)}<span class="t">${esc(ws.name)}</span>${badges[ws.id] ? `<span class="pill">${badges[ws.id]}</span>` : ''}</button><button class="x" data-action="close" data-id="${esc(ws.id)}" title="Chiudi finestra" aria-label="Chiudi ${esc(ws.name)}">${svg('x', 13)}</button></div>`).join('')}` : ''}`;
}

function matchQuery(w) {
  const q = query.trim().toLowerCase();
  return !q || `${w.name} ${w.description} ${w.url} ${w.group}`.toLowerCase().includes(q);
}
function renderHead(env, total) {
  const title = $('#pageTitle'); const sub = $('#pageSubtitle');
  if (env) {
    title.innerHTML = `<span class="h-ico" style="--c:${esc(env.color)}">${envIcon(env.icon, 20)}</span>${esc(env.name)}`;
    const open = env.workspaces.filter((w) => running.has(w.id)).length;
    sub.textContent = `${env.workspaces.length} workspace${open ? ` · ${open} apert${open === 1 ? 'o' : 'i'}` : ''}`;
  } else {
    const h = new Date().getHours();
    title.textContent = h < 5 ? 'Buonanotte' : h < 12 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
    const d = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
    sub.textContent = `${d.charAt(0).toUpperCase()}${d.slice(1)} · ${total} workspace in ${data.environments.length} ambienti`;
  }
  $('#editEnvironment').hidden = !env;
  $$('#viewToggle button').forEach((b) => b.classList.toggle('active', b.dataset.view === data.view));
}
function emptyHTML(title, text, withSuggestions) {
  return `<div class="empty"><div class="empty-icon">${svg('plus', 26)}</div><h2>${esc(title)}</h2><p>${esc(text)}</p>
    <button class="primary" data-action="add">Aggiungi il primo workspace</button>
    ${withSuggestions ? `<div class="suggest-label">Oppure parti da un suggerimento</div><div class="suggest">${SUGGESTIONS.map((s, i) => `<button class="chip-btn" data-action="suggest" data-i="${i}">${esc(s.name)}</button>`).join('')}</div>` : ''}</div>`;
}
function renderContent() {
  const env = activeEnv();
  const content = $('#content'); const chips = $('#chips');
  const everything = allWorkspaces();
  renderHead(env, everything.length);

  if (env) {
    const groups = [...new Set(env.workspaces.map((w) => w.group))];
    if (selectedGroup !== 'Tutti' && !groups.includes(selectedGroup)) selectedGroup = 'Tutti';
    chips.innerHTML = groups.length > 1
      ? ['Tutti', ...groups].map((g) => `<button class="chip-btn${selectedGroup === g ? ' active' : ''}" data-action="group" data-group="${esc(g)}">${esc(g)}<small>${g === 'Tutti' ? env.workspaces.length : env.workspaces.filter((w) => w.group === g).length}</small></button>`).join('')
      : '';
    let items = env.workspaces.filter((w) => selectedGroup === 'Tutti' || w.group === selectedGroup).filter(matchQuery);
    if (!items.length) {
      content.innerHTML = query ? emptyHTML('Nessun risultato', 'Prova con un altro termine di ricerca.', false).replace(/<button class="primary".*?<\/button>/, '')
        : emptyHTML('Questo ambiente è ancora vuoto', 'Aggiungi il tuo primo sito e trasformalo in una piccola web app.', true);
      return;
    }
    const canReorder = selectedGroup === 'Tutti' && !query.trim();
    content.innerHTML = cardsHTML(items, { draggable: canReorder });
    return;
  }

  chips.innerHTML = '';
  if (!everything.length) { content.innerHTML = emptyHTML('Benvenuto in Workspace Hub', 'Raccogli le tue web app in ambienti separati, ognuna con la propria sessione isolata.', true); return; }
  if (query.trim()) {
    const items = everything.filter(matchQuery);
    content.innerHTML = items.length ? section('Risultati', items.length, cardsHTML(items, { showEnv: true }))
      : emptyHTML('Nessun risultato', 'Prova con un altro termine di ricerca.', false).replace(/<button class="primary".*?<\/button>/, '');
    return;
  }
  const open = everything.filter((w) => running.has(w.id));
  const favs = everything.filter((w) => w.favorite);
  const recent = everything.filter((w) => w.lastOpened && !w.favorite).sort((a, b) => b.lastOpened - a.lastOpened).slice(0, 6);
  let html = '';
  if (open.length) html += section('Aperti ora', open.length, cardsHTML(open, { showEnv: true }));
  if (favs.length) html += section('Preferiti', favs.length, cardsHTML(favs, { showEnv: true }));
  if (recent.length) html += section('Usati di recente', null, cardsHTML(recent, { showEnv: true }));
  html += section('Ambienti', data.environments.length, `<div class="env-cards">${data.environments.map((e) => `
    <button class="env-card" data-nav="${esc(e.id)}" style="--c:${esc(e.color)}"><div class="row"><span class="nav-ico">${envIcon(e.icon, 18)}</span><div><b>${esc(e.name)}</b><div class="sub">${e.workspaces.length} workspace${e.workspaces.some((w) => running.has(w.id)) ? ` · ${e.workspaces.filter((w) => running.has(w.id)).length} apert${e.workspaces.filter((w) => running.has(w.id)).length === 1 ? 'o' : 'i'}` : ''}</div></div></div>
    <div class="minis">${e.workspaces.slice(0, 8).map(miniIcon).join('') || '<span class="sub">Vuoto</span>'}</div></button>`).join('')}</div>`);
  content.innerHTML = html;
}
function render() { closeMenu(); renderNav(); renderContent(); }

/* ───────── azioni sui workspace ───────── */
function openWs(id) {
  const f = findWs(id); if (!f) return;
  api.openWorkspace(f.ws);
}
function toggleFav(id) { const f = findWs(id); if (!f) return; f.ws.favorite = !f.ws.favorite; save(); }
function duplicateWs(id) {
  const f = findWs(id); if (!f) return;
  const i = f.env.workspaces.indexOf(f.ws);
  f.env.workspaces.splice(i + 1, 0, { ...f.ws, id: uid(), name: `${f.ws.name} (copia)`, favorite: false, lastOpened: 0, openCount: 0, createdAt: Date.now() });
  save(); toast('Workspace duplicato (con sessione separata)');
}
async function deleteWs(id) {
  const f = findWs(id); if (!f) return;
  const alsoData = await confirmDialog({
    title: `Eliminare “${f.ws.name}”?`,
    text: 'Verranno cancellati anche login, cookie e dati salvati della sua sessione su questo computer.',
    ok: 'Elimina', danger: true
  });
  if (!alsoData) return;
  api.clearSession(id).catch(() => {});
  f.env.workspaces = f.env.workspaces.filter((w) => w.id !== id);
  save(); toast('Workspace eliminato');
}
async function clearSession(id) {
  const f = findWs(id); if (!f) return;
  const ok = await confirmDialog({
    title: `Disconnettere “${f.ws.name}”?`,
    text: 'Cancella login, cookie e dati del sito. Il workspace resta nella dashboard e dovrai accedere di nuovo.',
    ok: 'Cancella dati', danger: true
  });
  if (!ok) return;
  try { await api.clearSession(id); toast('Sessione cancellata'); } catch { toast('Operazione non riuscita'); }
}
function moveWs(id, envId) {
  const f = findWs(id); const target = data.environments.find((e) => e.id === envId);
  if (!f || !target || f.env === target) return;
  f.env.workspaces = f.env.workspaces.filter((w) => w !== f.ws);
  target.workspaces.push(f.ws);
  save(); toast(`Spostato in “${target.name}”`);
}
function reorder(fromId, toId) {
  const env = activeEnv(); if (!env || fromId === toId) return;
  const from = env.workspaces.findIndex((w) => w.id === fromId);
  if (from < 0) return;
  const [item] = env.workspaces.splice(from, 1);
  const to = env.workspaces.findIndex((w) => w.id === toId);
  env.workspaces.splice(to < 0 ? env.workspaces.length : to, 0, item);
  save();
}
function wsMenuItems(id) {
  const f = findWs(id); if (!f) return [];
  const isRun = running.has(id);
  return [
    { label: 'Apri', run: () => openWs(id) },
    ...(isRun ? [{ label: 'Ricarica pagina', run: () => api.reloadWorkspace(id) }, { label: 'Chiudi finestra', run: () => api.closeWorkspace(id) }] : []),
    { hr: true },
    { label: 'Modifica…', run: () => openWorkspaceModal(id) },
    { label: f.ws.favorite ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti', run: () => toggleFav(id) },
    { label: 'Duplica', run: () => duplicateWs(id) },
    { hr: true },
    { label: 'Disconnetti (cancella sessione)…', run: () => clearSession(id) },
    { label: 'Elimina…', cls: 'del', run: () => deleteWs(id) }
  ];
}

/* ───────── menu a comparsa ───────── */
function closeMenu() { $('#menuRoot').innerHTML = ''; }
function openMenu(anchor, items) {
  const root = $('#menuRoot');
  root.innerHTML = `<div class="popmenu" role="menu">${items.map((it, i) => it.hr ? '<hr>' : `<button role="menuitem" data-i="${i}" class="${it.cls || ''}">${esc(it.label)}</button>`).join('')}</div>`;
  const m = $('.popmenu', root); const r = anchor.getBoundingClientRect();
  m.style.left = `${Math.max(8, Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8))}px`;
  m.style.top = `${r.bottom + 6 + m.offsetHeight > innerHeight ? Math.max(8, r.top - m.offsetHeight - 6) : r.bottom + 6}px`;
  m.addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (!b) return; closeMenu(); items[Number(b.dataset.i)].run(); });
  const first = $('button', m); if (first) first.focus();
}

/* ───────── modali ───────── */
function showModal(html) {
  const root = $('#modalRoot');
  lastFocus = document.activeElement;
  root.innerHTML = `<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`;
  root.hidden = false;
  const first = $('[autofocus]', root) || $('input,select,button', root);
  if (first) first.focus();
}
function closeModal(result = false) {
  const root = $('#modalRoot'); root.hidden = true; root.innerHTML = '';
  const r = modalResolve; modalResolve = null;
  if (lastFocus && lastFocus.focus) lastFocus.focus();
  if (r) r(result);
}
function confirmDialog({ title, text, ok = 'Conferma', danger = false }) {
  if (modalResolve) closeModal(false);
  return new Promise((resolve) => {
    showModal(`<h2>${esc(title)}</h2><p class="lead">${esc(text)}</p><div class="modal-actions"><div class="right"><button class="secondary" data-m="no">Annulla</button><button class="${danger ? 'danger-solid' : 'primary'}" data-m="yes" autofocus>${esc(ok)}</button></div></div>`);
    modalResolve = resolve;
  });
}
$('#modalRoot').addEventListener('mousedown', (e) => { if (e.target.classList.contains('modal-backdrop')) closeModal(false); });
$('#modalRoot').addEventListener('click', (e) => {
  const b = e.target.closest('[data-m]'); if (!b) return;
  if (b.dataset.m === 'yes') closeModal(true); else if (b.dataset.m === 'no' || b.dataset.m === 'close') closeModal(false);
});

const swatchesHTML = (current) => `<div class="swatches">${COLORS.map((c) => `<button type="button" class="swatch${c.toLowerCase() === String(current).toLowerCase() ? ' on' : ''}" style="--c:${c}" data-color="${c}" aria-label="Colore ${c}"></button>`).join('')}<input type="color" id="fColorPick" value="${esc(current)}" aria-label="Colore personalizzato"></div><input type="hidden" id="fColor" value="${esc(current)}">`;
function wireSwatches(root) {
  const hidden = $('#fColor', root);
  const set = (c) => { hidden.value = c; $('#fColorPick', root).value = c; $$('.swatch', root).forEach((s) => s.classList.toggle('on', s.dataset.color.toLowerCase() === c.toLowerCase())); };
  root.addEventListener('click', (e) => { const s = e.target.closest('.swatch'); if (s) set(s.dataset.color); });
  $('#fColorPick', root).addEventListener('input', (e) => set(e.target.value));
}

function openWorkspaceModal(id, preset) {
  const f = id ? findWs(id) : null;
  const w = f ? f.ws : (preset || {});
  const envId = f ? f.env.id : (activeEnv() || data.environments[0]).id;
  const color = w.color || COLORS[0];
  const groups = [...new Set(allWorkspaces().map((x) => x.group))];
  showModal(`<h2>${f ? 'Modifica workspace' : 'Nuovo workspace'}</h2>
  <form id="wsForm" novalidate>
    <label class="field"><span>Indirizzo web</span><input id="fUrl" type="text" inputmode="url" placeholder="notion.so oppure https://…" value="${esc(w.url || '')}" autofocus autocomplete="off"></label>
    <label class="field"><span>Nome</span><input id="fName" type="text" maxlength="50" placeholder="Se vuoto uso il nome del sito" value="${esc(w.name || '')}"></label>
    <label class="field"><span>Descrizione (facoltativa)</span><input id="fDesc" type="text" maxlength="90" placeholder="Assistente AI, documenti, email…" value="${esc(w.description || '')}"></label>
    <div class="two">
      <label class="field"><span>Ambiente</span><select id="fEnv">${data.environments.map((e) => `<option value="${esc(e.id)}"${e.id === envId ? ' selected' : ''}>${esc(e.name)}</option>`).join('')}</select></label>
      <label class="field"><span>Gruppo</span><input id="fGroup" type="text" maxlength="30" list="groupList" placeholder="Generale" value="${esc(w.group && w.group !== 'Generale' ? w.group : (w.group || ''))}"><datalist id="groupList">${groups.map((g) => `<option value="${esc(g)}">`).join('')}</datalist></label>
    </div>
    <div class="two">
      <label class="field"><span>Simbolo (facoltativo)</span><input id="fIcon" type="text" maxlength="3" placeholder="✦ — vuoto: logo del sito" value="${esc(w.icon || '')}"></label>
      <div class="field"><span>Colore</span>${swatchesHTML(color)}</div>
    </div>
    <div class="form-error" id="fErr" role="alert"></div>
    <div class="modal-actions"><div class="right"><button type="button" class="secondary" data-m="close">Annulla</button><button type="submit" class="primary">${f ? 'Salva' : 'Aggiungi'}</button></div></div>
  </form>`);
  const root = $('#modalRoot');
  wireSwatches(root);
  $('#wsForm', root).addEventListener('submit', (e) => {
    e.preventDefault();
    const url = cleanUrl($('#fUrl').value);
    if (!url) { $('#fErr').textContent = 'Inserisci un indirizzo valido, per esempio notion.so'; $('#fUrl').focus(); return; }
    const target = data.environments.find((x) => x.id === $('#fEnv').value) || data.environments[0];
    let ws = f ? f.ws : null;
    if (!ws) { ws = { id: uid(), createdAt: Date.now(), favorite: false, favicon: '', lastOpened: 0, openCount: 0 }; target.workspaces.push(ws); }
    else if (f.env !== target) { f.env.workspaces = f.env.workspaces.filter((x) => x !== ws); target.workspaces.push(ws); }
    if (ws.url && ws.url !== url && hostOf(ws.url) !== hostOf(url)) ws.favicon = '';
    Object.assign(ws, {
      name: str($('#fName').value, 50) || hostOf(url), url, description: str($('#fDesc').value, 90),
      group: str($('#fGroup').value, 30) || 'Generale', icon: sym($('#fIcon').value, 3), color: $('#fColor').value
    });
    closeModal(true);
    data.activeEnvironment = target.id; selectedGroup = 'Tutti'; query = ''; $('#search').value = '';
    save(); toast(f ? 'Workspace aggiornato' : 'Workspace aggiunto');
  });
}

function openEnvironmentModal(id) {
  const env = id ? data.environments.find((e) => e.id === id) : null;
  const icon = env ? env.icon : 'layers';
  const color = env ? env.color : COLORS[3];
  showModal(`<h2>${env ? 'Modifica ambiente' : 'Nuovo ambiente'}</h2><p class="lead">Un ambiente raggruppa workspace che usi insieme, per esempio Lavoro o Famiglia.</p>
  <form id="envForm" novalidate>
    <label class="field"><span>Nome</span><input id="eName" type="text" maxlength="40" value="${esc(env ? env.name : '')}" placeholder="Es. Studio" autofocus autocomplete="off"></label>
    <div class="field"><span>Simbolo</span><div class="symbols">${ENV_ICONS.map((k) => `<button type="button" data-sym="${k}" class="${k === icon ? 'on' : ''}" aria-label="${k}">${svg(k, 18)}</button>`).join('')}</div><input type="hidden" id="eIcon" value="${esc(icon)}"></div>
    <div class="field"><span>Colore</span>${swatchesHTML(color)}</div>
    <div class="form-error" id="fErr" role="alert"></div>
    <div class="modal-actions">${env ? '<button type="button" class="danger" id="eDelete">Elimina ambiente</button>' : '<span></span>'}<div class="right"><button type="button" class="secondary" data-m="close">Annulla</button><button type="submit" class="primary">${env ? 'Salva' : 'Crea ambiente'}</button></div></div>
  </form>`);
  const root = $('#modalRoot');
  wireSwatches(root);
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-sym]'); if (!b) return; $('#eIcon').value = b.dataset.sym; $$('[data-sym]', root).forEach((x) => x.classList.toggle('on', x === b)); });
  $('#envForm', root).addEventListener('submit', (e) => {
    e.preventDefault();
    const name = str($('#eName').value, 40);
    if (!name) { $('#fErr').textContent = 'Dai un nome all’ambiente.'; $('#eName').focus(); return; }
    let target = env;
    if (!target) { target = { id: uid('env'), workspaces: [] }; data.environments.push(target); }
    Object.assign(target, { name, icon: $('#eIcon').value || 'layers', color: $('#fColor').value });
    closeModal(true);
    data.activeEnvironment = target.id; selectedGroup = 'Tutti'; save(); toast(env ? 'Ambiente aggiornato' : 'Ambiente creato');
  });
  const del = $('#eDelete', root);
  if (del) del.addEventListener('click', async () => {
    if (data.environments.length === 1) { $('#fErr').textContent = 'Deve rimanere almeno un ambiente.'; return; }
    const n = env.workspaces.length;
    const ok = await confirmDialog({
      title: `Eliminare l’ambiente “${env.name}”?`,
      text: n ? `Verranno rimossi anche i suoi ${n} workspace, insieme a login e dati di sessione.` : 'L’ambiente è vuoto.',
      ok: 'Elimina', danger: true
    });
    if (!ok) return;
    for (const w of env.workspaces) api.clearSession(w.id).catch(() => {});
    data.environments = data.environments.filter((x) => x !== env);
    data.activeEnvironment = 'start'; selectedGroup = 'Tutti'; save(); toast('Ambiente eliminato');
  });
}

async function openSettings() {
  const s = data.settings;
  const meta = await api.getMeta().catch(() => ({ version: '' }));
  const sw = (key, label, hint) => `<div class="set-row"><div><b>${label}</b><small>${hint}</small></div><input type="checkbox" class="switch" data-set="${key}" ${s[key] ? 'checked' : ''} aria-label="${label}"></div>`;
  showModal(`<h2>Impostazioni</h2>
    <div class="set-row"><div><b>Aspetto</b><small>Segue il sistema oppure forza un tema</small></div><div class="seg" id="themeSeg">${[['auto', 'Auto'], ['light', 'Chiaro'], ['dark', 'Scuro']].map(([v, l]) => `<button type="button" data-theme="${v}" class="${s.theme === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    ${sw('restoreWindows', 'Riapri i workspace all’avvio', 'Ripristina le finestre rimaste aperte')}
    ${sw('launchAtLogin', 'Avvia al login', 'Parte in background con il computer (app installata)')}
    ${sw('globalShortcut', `Scorciatoia globale ${SHORTCUT_LABEL}`, 'Mostra o nasconde la dashboard da qualsiasi app')}
    <div class="set-row"><div><b>Backup configurazione</b><small>Ambienti e workspace (senza password né sessioni)</small></div><div style="display:flex;gap:8px"><button type="button" class="secondary" id="bExport">Esporta</button><button type="button" class="secondary" id="bImport">Importa</button></div></div>
    <dl class="kbd-list"><dt><kbd>${MODK}K</kbd></dt><dd>Ricerca rapida</dd><dt><kbd>${MODK}N</kbd></dt><dd>Nuovo workspace</dd><dt><kbd>${MODK}1</kbd>…<kbd>${MODK}9</kbd></dt><dd>Start e ambienti</dd><dt><kbd>${MODK}[</kbd> <kbd>${MODK}]</kbd></dt><dd>Indietro / avanti nel workspace</dd></dl>
    <div class="modal-actions"><small style="color:var(--faint)">Workspace Hub ${esc(meta.version || '')}</small><div class="right"><button type="button" class="primary" data-m="close">Fatto</button></div></div>`);
  const root = $('#modalRoot');
  root.addEventListener('change', (e) => { const k = e.target.dataset && e.target.dataset.set; if (k) { data.settings[k] = e.target.checked; save(false); } });
  $('#themeSeg', root).addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme]'); if (!b) return;
    data.settings.theme = b.dataset.theme; applyTheme(); save(false);
    $$('#themeSeg button', root).forEach((x) => x.classList.toggle('on', x === b));
  });
  $('#bExport', root).addEventListener('click', async () => {
    const r = await api.exportData(data);
    if (r.ok) toast('Backup salvato'); else if (!r.canceled) toast(r.error || 'Esportazione non riuscita');
  });
  $('#bImport', root).addEventListener('click', async () => {
    const r = await api.importData();
    if (!r.ok) { if (!r.canceled) toast(r.error || 'Importazione non riuscita'); return; }
    const next = normalize(r.data);
    const count = next.environments.reduce((n, e) => n + e.workspaces.length, 0);
    closeModal(false);
    const ok = await confirmDialog({
      title: 'Sostituire la configurazione?',
      text: `Il backup contiene ${next.environments.length} ambienti e ${count} workspace. Quelli attuali verranno sostituiti.`, ok: 'Importa', danger: true
    });
    if (!ok) return;
    data = next; applyTheme(); selectedGroup = 'Tutti'; save(); toast('Configurazione importata');
  });
}

/* ───────── ricerca rapida (⌘K) ───────── */
function fuzzy(q, t) {
  t = t.toLowerCase();
  if (t.startsWith(q)) return 100;
  const i = t.indexOf(q); if (i >= 0) return 80 - Math.min(i, 30);
  let p = 0; for (const c of t) { if (c === q[p]) p++; if (p === q.length) return 30; }
  return 0;
}
function paletteItems(q) {
  q = q.trim().toLowerCase();
  const ws = allWorkspaces().map((w) => ({
    kind: 'ws', w, label: w.name, sub: `${w._env.name} · ${hostOf(w.url)}`,
    score: q ? Math.max(fuzzy(q, w.name), fuzzy(q, hostOf(w.url)) * 0.8, fuzzy(q, w.group) * 0.6, fuzzy(q, w._env.name) * 0.5) : 1 + (w.lastOpened || 0) / 1e14 + (running.has(w.id) ? 0.5 : 0)
  }));
  const cmds = [
    { kind: 'cmd', label: 'Nuovo workspace…', sub: 'Comando', run: () => openWorkspaceModal(null) },
    { kind: 'cmd', label: 'Nuovo ambiente…', sub: 'Comando', run: () => openEnvironmentModal(null) },
    { kind: 'cmd', label: 'Impostazioni', sub: 'Comando', run: openSettings },
    { kind: 'cmd', label: 'Vai a Start', sub: 'Naviga', run: () => goto('start') },
    ...data.environments.map((e) => ({ kind: 'cmd', label: `Vai a ${e.name}`, sub: 'Naviga', run: () => goto(e.id) }))
  ].map((c) => ({ ...c, score: q ? fuzzy(q, c.label) * 0.7 : 0.01 }));
  return [...ws, ...cmds].filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 12);
}
function openPalette() {
  if (palette) { $('#pInput').focus(); return; }
  if (!$('#modalRoot').hidden) closeModal(false);
  palette = { sel: 0, items: [] };
  const root = $('#paletteRoot');
  lastFocus = document.activeElement;
  root.innerHTML = `<div class="modal-backdrop"><div class="palette" role="dialog" aria-label="Ricerca rapida"><input id="pInput" placeholder="Cerca un workspace o un comando…" autocomplete="off" spellcheck="false"><div class="p-list" id="pList"></div><div class="p-foot"><span>↑↓ naviga</span><span>↵ apri</span><span>esc chiudi</span></div></div></div>`;
  root.hidden = false;
  const input = $('#pInput'); input.focus();
  const draw = () => {
    palette.items = paletteItems(input.value);
    palette.sel = Math.min(palette.sel, Math.max(0, palette.items.length - 1));
    $('#pList').innerHTML = palette.items.length ? palette.items.map((it, i) => `<div class="p-item${i === palette.sel ? ' sel' : ''}" data-i="${i}">${it.kind === 'ws' ? miniIcon(it.w).replace('class="mini"', `class="mini" `) : '<span class="mini" style="--c:var(--muted)">›</span>'}<span class="p-t">${esc(it.label)}</span>${it.kind === 'ws' && running.has(it.w.id) ? '<span class="dot"></span>' : ''}<span class="p-s">${esc(it.sub)}</span></div>`).join('') : '<div class="p-empty">Nessun risultato</div>';
    const sel = $('.p-item.sel'); if (sel) sel.scrollIntoView({ block: 'nearest' });
  };
  const run = (i) => {
    const it = palette.items[i]; if (!it) return;
    closePalette(false);
    if (it.kind === 'ws') api.openWorkspace(it.w); else it.run();
  };
  input.addEventListener('input', () => { palette.sel = 0; draw(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); palette.sel = (palette.sel + 1) % Math.max(1, palette.items.length); draw(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); palette.sel = (palette.sel - 1 + palette.items.length) % Math.max(1, palette.items.length); draw(); }
    else if (e.key === 'Enter') { e.preventDefault(); run(palette.sel); }
  });
  $('#pList').addEventListener('click', (e) => { const r = e.target.closest('.p-item'); if (r) run(Number(r.dataset.i)); });
  $('#pList').addEventListener('mousemove', (e) => { const r = e.target.closest('.p-item'); if (r && Number(r.dataset.i) !== palette.sel) { palette.sel = Number(r.dataset.i); $$('.p-item').forEach((x) => x.classList.toggle('sel', x === r)); } });
  root.firstElementChild.addEventListener('mousedown', (e) => { if (e.target === e.currentTarget) closePalette(true); });
  draw();
}
function closePalette(restore = true) {
  if (!palette) return;
  palette = null; const root = $('#paletteRoot'); root.hidden = true; root.innerHTML = '';
  if (restore && lastFocus && lastFocus.focus) lastFocus.focus();
}

/* ───────── navigazione ───────── */
function goto(id) {
  if (id !== 'start' && !data.environments.some((e) => e.id === id)) return;
  data.activeEnvironment = id; selectedGroup = 'Tutti'; save();
}

/* ───────── eventi ───────── */
function onContentClick(e) {
  const nav = e.target.closest('[data-nav]');
  if (nav) { goto(nav.dataset.nav); return; }
  const actionEl = e.target.closest('[data-action]');
  const card = e.target.closest('.card');
  const id = (actionEl && actionEl.dataset.id) || (card && card.dataset.id);
  if (actionEl) {
    switch (actionEl.dataset.action) {
      case 'fav': e.stopPropagation(); toggleFav(id); return;
      case 'menu': e.stopPropagation(); openMenu(actionEl, wsMenuItems(id)); return;
      case 'focus': api.focusWorkspace(id); return;
      case 'close': api.closeWorkspace(id); return;
      case 'group': selectedGroup = actionEl.dataset.group; render(); return;
      case 'add': openWorkspaceModal(null); return;
      case 'new-environment': openEnvironmentModal(null); return;
      case 'suggest': openWorkspaceModal(null, SUGGESTIONS[Number(actionEl.dataset.i)]); return;
      default:
    }
  }
  if (card) openWs(card.dataset.id);
}
document.addEventListener('click', (e) => {
  if (e.target.closest('#content,#nav,#chips')) onContentClick(e);
  if (!e.target.closest('.popmenu') && !e.target.closest('[data-action="menu"]')) closeMenu();
});
document.addEventListener('contextmenu', (e) => {
  const card = e.target.closest('.card'); if (!card) return;
  e.preventDefault(); openMenu({ getBoundingClientRect: () => ({ right: e.clientX + 210, bottom: e.clientY - 6, top: e.clientY }) }, wsMenuItems(card.dataset.id));
});
// le favicon mostrano le iniziali finché non sono caricate; se falliscono restano le iniziali
document.addEventListener('load', (e) => {
  const img = e.target;
  if (img && img.tagName === 'IMG' && img.hasAttribute('data-fav')) { img.classList.add('ok'); const p = img.previousElementSibling; if (p && p.classList.contains('ini')) p.remove(); }
}, true);
document.addEventListener('error', (e) => {
  const img = e.target;
  if (img && img.tagName === 'IMG' && img.hasAttribute('data-fav')) img.remove();
}, true);

// trascinamento: riordina le schede o sposta un workspace in un altro ambiente
document.addEventListener('dragstart', (e) => {
  const card = e.target.closest && e.target.closest('.card[draggable="true"]'); if (!card) return;
  dragId = card.dataset.id; card.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId);
});
document.addEventListener('dragend', () => { dragId = null; $$('.dragging,.drop-before,.drop').forEach((x) => x.classList.remove('dragging', 'drop-before', 'drop')); });
document.addEventListener('dragover', (e) => {
  if (!dragId) return;
  const card = e.target.closest('.card'); const nav = e.target.closest('.nav-item[data-nav]');
  if (card && card.dataset.id !== dragId) { e.preventDefault(); $$('.drop-before').forEach((x) => x.classList.remove('drop-before')); card.classList.add('drop-before'); }
  else if (nav && nav.dataset.nav !== 'start' && nav.dataset.nav !== data.activeEnvironment) { e.preventDefault(); $$('.drop').forEach((x) => x.classList.remove('drop')); nav.classList.add('drop'); }
});
document.addEventListener('drop', (e) => {
  if (!dragId) return;
  const card = e.target.closest('.card'); const nav = e.target.closest('.nav-item[data-nav]');
  const id = dragId; dragId = null;
  if (card && card.dataset.id !== id) { e.preventDefault(); reorder(id, card.dataset.id); }
  else if (nav && nav.dataset.nav !== 'start') { e.preventDefault(); moveWs(id, nav.dataset.nav); }
});

document.addEventListener('keydown', (e) => {
  const meta = e.metaKey || e.ctrlKey;
  if (e.key === 'Escape') {
    if ($('#menuRoot').firstChild) { closeMenu(); return; }
    if (palette) { closePalette(true); return; }
    if (!$('#modalRoot').hidden) { closeModal(false); return; }
    if (query) { query = ''; $('#search').value = ''; render(); }
    return;
  }
  if (e.target.closest && e.target.closest('input,select,textarea') && !meta) return;
  if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('card')) { openWs(e.target.dataset.id); return; }
  if (!meta || !$('#modalRoot').hidden || palette) return;
  if (e.key === 'f') { e.preventDefault(); $('#search').focus(); $('#search').select(); }
  else if (/^[1-9]$/.test(e.key)) {
    const n = Number(e.key); e.preventDefault();
    if (n === 1) goto('start'); else if (data.environments[n - 2]) goto(data.environments[n - 2].id);
  }
});

$('#search').addEventListener('input', (e) => { query = e.target.value; renderContent(); });
$('#viewToggle').addEventListener('click', (e) => { const b = e.target.closest('button[data-view]'); if (b) { data.view = b.dataset.view; save(); } });
$('#addWorkspace').addEventListener('click', () => openWorkspaceModal(null));
$('#editEnvironment').addEventListener('click', () => { const env = activeEnv(); if (env) openEnvironmentModal(env.id); });
$('#openPalette').addEventListener('click', openPalette);
$('#openSettings').addEventListener('click', openSettings);
$('#quitApp').addEventListener('click', () => api.quit());

function onCommand(cmd) {
  if (cmd === 'palette') openPalette();
  else if (cmd === 'settings') { if ($('#modalRoot').hidden) openSettings(); }
  else if (cmd === 'new-workspace') { if ($('#modalRoot').hidden) { closePalette(false); openWorkspaceModal(null); } }
  else if (cmd === 'new-environment') { if ($('#modalRoot').hidden) { closePalette(false); openEnvironmentModal(null); } }
}
function onHubEvent(ev) {
  if (!ev || !ev.id) return;
  if (ev.type === 'opened') {
    running.add(ev.id);
    const f = findWs(ev.id);
    if (f && !ev.restored) { f.ws.lastOpened = Date.now(); f.ws.openCount = (f.ws.openCount || 0) + 1; saveSoon(); }
    render();
  } else if (ev.type === 'closed') { running.delete(ev.id); delete badges[ev.id]; render(); }
  else if (ev.type === 'badge') { if (ev.count) badges[ev.id] = ev.count; else delete badges[ev.id]; render(); }
  else if (ev.type === 'favicon') {
    const f = findWs(ev.id);
    if (f && /^https?:\/\//i.test(ev.url) && f.ws.favicon !== ev.url) { f.ws.favicon = ev.url.slice(0, 500); saveSoon(); render(); }
  }
}

/* ───────── avvio ───────── */
$$('[data-i]').forEach((el) => { el.innerHTML = svg(el.dataset.i, Number(el.dataset.s) || 18); });
(async function init() {
  if (IS_MAC_UI) document.body.classList.add('mac');
  $$('kbd').forEach((k) => { k.textContent = k.textContent.replace('⌘', MODK); });
  let loaded = null;
  try { loaded = await api.loadData(); } catch { /* primo avvio */ }
  let migrate = false;
  if (!loaded) {
    try { loaded = JSON.parse(localStorage.getItem(LEGACY_KEY)); } catch { loaded = null; }
    migrate = true;
  }
  data = normalize(loaded);
  if (migrate) save(false);
  try { const st = await api.getState(); running = new Set(st.open); badges = st.badges || {}; } catch { /* nessuna finestra */ }
  api.onEvent(onHubEvent);
  api.onCommand(onCommand);
  applyTheme();
  render();
})();
