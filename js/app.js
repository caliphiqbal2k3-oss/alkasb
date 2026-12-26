// AL KASB · app shell: sign-in, liquid menu, page transitions, settings, update bar, offline note.
import * as db from './db.js';
import { VERSION } from './config.js';
import { SCREENS, afterRender } from './screens.js';
import { esc, icon, sheet, closeSheet, toast } from './ui.js';
import * as SK from './skills.js';
import * as ST from './study.js';
import * as WK from './week.js';
import * as HM from './home.js';
import * as PT from './portfolio.js';
import * as W from './score.js';
import * as RM from './reminders.js';
import { seedIfEmpty, seedExtras } from './seed.js';

const TABS = [['home', 'Home'], ['skills', 'Skills'], ['study', 'Study'], ['port', 'Portfolio'], ['prog', 'Progress']];
const ORDER = ['home', 'skills', 'skill', 'study', 'port', 'prog'];
const state = { scr: 'home', pop: 0 };
const $ = (s, r = document) => r.querySelector(s);

// ---------- sign-in ----------
function showAuth(mode = 'in') {
  $('#auth')?.remove();
  const a = document.createElement('div');
  a.id = 'auth'; a.className = 'auth';
  a.innerHTML = `<img class="art" src="img/home.jpg" alt="">
  <form class="box" novalidate>
    <div class="brand"><img src="img/logo.png" alt="AL KASB logo"><h1>AL KASB</h1>
      <div class="muted" style="font-weight:700">${mode === 'up' ? 'Create your account' : 'Skills · Study · Portfolio · Progress'}</div></div>
    <label class="field">Email<input name="email" type="email" autocomplete="email" inputmode="email" required></label>
    <label class="field">Password<input name="password" type="password" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}" minlength="8" required></label>
    <div class="err" role="alert"></div>
    <button class="btn btn-teal press" type="submit">${mode === 'up' ? 'Create account' : 'Sign in'}</button>
    <div style="display:flex;justify-content:space-between;gap:10px">
      <button type="button" class="link" data-mode="${mode === 'up' ? 'in' : 'up'}">${mode === 'up' ? 'I already have an account' : 'First time? Create account'}</button>
      ${mode === 'in' ? '<button type="button" class="link" data-forgot>Forgot password?</button>' : ''}
    </div>
  </form>`;
  document.body.appendChild(a);
  const f = $('form', a), err = $('.err', a), btn = $('button[type=submit]', a);
  $('[data-mode]', a).onclick = (e) => showAuth(e.target.dataset.mode);
  $('[data-forgot]', a)?.addEventListener('click', async () => {
    const email = f.email.value.trim();
    if (!email) { err.textContent = 'Type your email first.'; return; }
    const { error } = await db.sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    err.textContent = error ? error.message : 'Check your email for the reset link.';
  });
  f.onsubmit = async (e) => {
    e.preventDefault();
    const email = f.email.value.trim(), password = f.password.value;
    if (!email || password.length < 8) { err.textContent = 'Enter your email and a password of at least 8 characters.'; return; }
    btn.disabled = true; btn.textContent = mode === 'up' ? 'Creating…' : 'Signing in…'; err.textContent = '';
    const res = mode === 'up'
      ? await db.sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } })
      : await db.sb.auth.signInWithPassword({ email, password });
    btn.disabled = false; btn.textContent = mode === 'up' ? 'Create account' : 'Sign in';
    if (res.error) { err.textContent = res.error.message; return; }
    if (mode === 'up' && !res.data.session) { err.textContent = 'Account created. Open the link in your email, then sign in here.'; showAuthLater(email); return; }
    a.remove(); start(res.data.session.user);
  };
  setTimeout(() => f.email.focus(), 300);
}
function showAuthLater(email) { setTimeout(() => { showAuth('in'); const i = $('#auth input[name=email]'); if (i) i.value = email; $('#auth .err').textContent = 'Confirmed your email? Sign in now.'; }, 2500); }

// ---------- shell ----------
function buildShell() {
  document.body.insertAdjacentHTML('beforeend', `
  <div class="statusbar"></div>
  <main id="screens"></main>
  <nav class="tabbar" aria-label="Main">
    <div class="bg"></div><div class="notch"></div><div class="bub"></div>
    <div class="row">${TABS.map(([k, l]) => `<button class="tab" data-tab="${k}" aria-label="${l}">${icon(k, 'rgba(255,255,255,.8)', 22, 2)}<span>${l}</span></button>`).join('')}</div>
  </nav>`);
  $('nav.tabbar').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) go(b.dataset.tab); });
  document.addEventListener('click', onAct);
  window.addEventListener('resize', placeBubble);
}

function tabOf(scr) { return scr === 'skill' ? 'skills' : scr; }
function placeBubble(pop = false) {
  const act = tabOf(state.scr), btn = $(`nav.tabbar [data-tab="${act}"]`), nav = $('nav.tabbar');
  if (!btn || !nav) return;
  const cx = btn.offsetLeft + btn.offsetWidth / 2;
  $('.notch', nav).style.left = (cx - 37) + 'px';
  const bub = $('.bub', nav);
  bub.style.left = (cx - 27) + 'px';
  bub.innerHTML = icon(act, '#0F3D3E', 24, 2.3);
  nav.querySelectorAll('.tab').forEach(t => { t.classList.toggle('on', t.dataset.tab === act); t.setAttribute('aria-current', t.dataset.tab === act ? 'page' : 'false'); });
  if (pop) { bub.classList.remove('popA', 'popB'); void bub.offsetWidth; bub.classList.add(state.pop % 2 ? 'popA' : 'popB'); }
}

function render(name, cls) {
  const host = $('#screens');
  const el = document.createElement('section');
  el.className = 'scr ' + (cls || '');
  el.dataset.scr = name;
  el.innerHTML = `<div class="scr-in">${(SCREENS[name] || SCREENS.home)()}</div>`;
  host.appendChild(el);
  afterRender(name, el);
  return el;
}

export function go(to, dirOverride) {
  if (to === state.scr) { $('#screens .scr:last-child')?.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  const from = state.scr;
  const dir = dirOverride || (ORDER.indexOf(to) > ORDER.indexOf(from) ? 'fwd' : 'back');
  state.scr = to; state.pop++;
  const old = $('#screens .scr:last-child');
  if (old) { old.className = 'scr out-' + (dir === 'zoom' ? 'fwd' : dir); setTimeout(() => old.remove(), 330); }
  render(to, dir === 'zoom' ? 'in-zoom' : 'in-' + dir);
  placeBubble(true);
  ST.tick();
}
function refresh() {
  const cur = $('#screens .scr:last-child');
  if (!cur) return;
  const top = cur.scrollTop;
  const el = render(state.scr, '');
  el.scrollTop = top;
  cur.remove();
  el.querySelectorAll('.fade').forEach(f => f.style.animation = 'none');
  ST.tick();
}

function onAct(e) {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const [act, arg] = [b.dataset.act.split(':')[0], b.dataset.act.split(':').slice(1).join(':')];
  const A = {
    go: () => go(arg, arg === 'skills' && state.scr === 'skill' ? 'back' : undefined),
    settings: openSettings,
    sksub: () => { SK.ui.sub = Number(arg); refresh(); },
    skill: () => { SK.ui.skillId = arg; go('skill', 'zoom'); },
    'skill-add': () => SK.editSkill(null),
    'skill-edit': () => SK.editSkill(arg),
    'stage-edit': () => SK.editStage(arg),
    'stage-add': () => SK.editStage(null, arg),
    topic: () => SK.toggleTopic(arg),
    'topic-edit': () => SK.editTopic(arg),
    'topic-add': () => SK.editTopic(null, arg),
    challenge: () => SK.toggleChallenge(arg),
    'res-add': () => SK.editResource(null, arg),
    'res-edit': () => SK.editResource(arg),
    stsub: () => { ST.ui.sub = Number(arg); refresh(); },
    stlen: () => arg === 'custom' ? ST.customGoal() : ST.setGoal(Number(arg)),
    stpick: ST.pickTopic,
    stuse: () => ST.useTopic(arg),
    sttoggle: ST.toggle,
    stfinish: ST.finish,
    stcancel: () => ST.cancel(b),
    stedit: () => ST.editSession(arg),
    stadd: () => ST.editSession(null),
    wkday: () => { WK.ui.day = Number(arg); refresh(); },
    wkadd: () => WK.editBlock(null),
    wkedit: () => WK.editBlock(arg),
    wkexam: () => WK.editExam(arg),
    wkexamadd: () => WK.editExam(null),
    wkstudy: () => { const m = Number(arg); ST.ui.sub = 0; if (!ST.active()) ST.setGoal(m); if (state.scr === 'study') refresh(); else go('study'); },
    hmstart: () => { ST.ui.sub = 0; if (state.scr === 'study') refresh(); else go('study'); },
    hmuse: () => { ST.useTopic(arg); ST.ui.sub = 0; go('study'); },
    hmtask: () => HM.toggleTask(arg),
    hmtaskedit: () => HM.addTask(arg),
    hmtaskadd: () => HM.addTask(null),
    ptsub: () => { PT.ui.sub = Number(arg); refresh(); },
    ptedit: () => PT.editProject(arg),
    ptadd: () => PT.editProject(null),
    ctedit: () => PT.editCert(arg),
    ctadd: () => PT.editCert(null),
    crtick: () => PT.toggleCareer(arg),
    credit: () => PT.editCareer(arg),
    cradd: () => PT.editCareer(null),
  };
  if (A[act]) { e.preventDefault(); A[act](); }
}

// ---------- settings ----------
function openSettings() {
  const p = db.profile() || {};
  const { el } = sheet(`
    <div style="display:flex;align-items:center;gap:14px"><span class="avatar" style="width:56px;height:56px;font-size:20px">${esc((p.name || 'K').slice(0, 1))}</span>
      <div><div style="font-size:12px;font-weight:800;letter-spacing:.1em;color:var(--goldd)">SETTINGS</div><div style="font-size:20px;font-weight:800">${esc(p.name || 'Khalifa')}</div><div class="muted">${esc(db.sb.auth._email || '')}</div></div></div>
    <label class="field">Your name<input name="name" value="${esc(p.name || 'Khalifa')}" autocomplete="name"></label>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
      <label class="field">Job-ready by<input name="ready_by" type="date" value="${esc(p.ready_by || '2027-09-01')}"></label>
      <label class="field">Graduation<input name="graduation" type="date" value="${esc(p.graduation || '2027-12-31')}"></label></div>
    <label class="field">Weekly study goal (hours)<input name="goal" type="number" inputmode="decimal" min="1" max="40" step="0.5" value="${Math.round((p.weekly_goal_min || 300) / 30) / 2}"></label>
    <details style="border-radius:14px;background:#fff;border:1px solid #EADFC9;padding:0 12px"><summary style="list-style:none;height:46px;display:flex;align-items:center;font-size:14px;font-weight:800;cursor:pointer">Readiness weights <span class="muted" style="margin-left:auto">${Object.values(W.weights()).join(' / ')}</span></summary>
      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;padding-bottom:12px">${[['skills', 'Skills'], ['projects', 'Projects'], ['cert', 'Certificate'], ['career', 'Career']].map(([k, n]) => `<label class="field" style="font-size:11px">${n}<input name="w_${k}" type="number" inputmode="numeric" min="0" max="100" value="${W.weights()[k]}" style="padding:0 8px"></label>`).join('')}</div>
      <div class="muted" style="padding-bottom:12px">The four numbers must add up to 100.</div></details>
    ${RM.section(p)}
    <button class="btn btn-teal press" data-save>Save</button>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding-top:4px">
      <button class="link" data-check>${icon('refresh', '#0F3D3E', 15)} Check for update</button>
      <span class="muted">Version ${VERSION}</span></div>
    <button class="btn press" style="border:1.5px solid #E5D6B3;color:#B42318" data-out>${icon('out', '#B42318', 18)} Sign out</button>`, { label: 'Settings' });
  el.querySelector('[data-save]').onclick = () => {
    const ready_by = el.querySelector('[name=ready_by]').value, graduation = el.querySelector('[name=graduation]').value;
    if (!ready_by || !graduation) { toast('Both dates are needed'); return; }
    const goal = Number(el.querySelector('[name=goal]').value);
    if (!(goal >= 1 && goal <= 40)) { toast('Weekly goal: 1 to 40 hours'); return; }
    const w = {}; for (const k of ['skills', 'projects', 'cert', 'career']) w[k] = Math.round(Number(el.querySelector(`[name=w_${k}]`).value) || 0);
    if (Object.values(w).some(v => v < 0) || Object.values(w).reduce((x, y) => x + y, 0) !== 100) { toast('Readiness weights must add up to 100'); return; }
    db.saveProfile({ name: el.querySelector('[name=name]').value.trim() || 'Khalifa', ready_by, graduation, weekly_goal_min: Math.round(goal * 60), weights: w, ...RM.values(el), tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Dubai' });
    closeSheet(); toast('Saved'); refresh();
  };
  el.querySelectorAll('input').forEach(i => i.addEventListener('keydown', ev => { if (ev.key === 'Enter') el.querySelector('[data-save]').click(); }));
  el.querySelector('[data-check]').onclick = () => checkUpdate(true);
  RM.bind(el);
  el.querySelector('[data-out]').onclick = async () => { await db.sb.auth.signOut(); location.reload(); };
}

// ---------- update bar ----------
let reg = null;
async function checkUpdate(manual = false) {
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    const { version } = await r.json();
    if (version && version !== VERSION) showUpdate(version);
    else if (manual) toast('You have the latest version');
  } catch { if (manual) toast('No internet. Try again later'); }
}
function showUpdate(v) {
  if ($('.update')) return;
  const bar = document.createElement('div');
  bar.className = 'update'; bar.setAttribute('role', 'status');
  bar.innerHTML = `<b>New version ready (${esc(v)})</b><button>Update</button>`;
  bar.querySelector('button').onclick = applyUpdate;
  document.body.appendChild(bar);
}
async function applyUpdate() {
  const b = $('.update button'); if (b) b.textContent = 'Updating…';
  try {
    await db.flush();
    if (reg) { await reg.update(); if (reg.waiting) reg.waiting.postMessage('skip'); }
    const keys = await caches.keys(); await Promise.all(keys.map(k => caches.delete(k)));
  } catch { /* fall through to reload */ }
  location.reload();
}

// ---------- offline note ----------
function netNote() {
  $('.offline')?.remove();
  if (!navigator.onLine) document.body.insertAdjacentHTML('beforeend', '<div class="offline">Offline · changes will sync later</div>');
}

// ---------- start ----------
async function start(user) {
  db.setUser(user.id);
  db.sb.auth._email = user.email;
  if (!$('#screens')) buildShell();
  const h = location.hash.slice(1);
  if (TABS.some(([k]) => k === h)) { state.scr = h; history.replaceState(null, '', location.pathname); }
  $('#screens').innerHTML = '';
  render(state.scr, 'in-fwd');
  placeBubble();
  netNote();
  db.onChange(() => refresh());
  db.pull().then(ok => { if (!ok) return; const a = seedIfEmpty(); seedExtras(); if (a) toast('Your starter roadmap is ready'); }).catch(() => {});
  checkUpdate();
  window.AK = { go, refresh };
  ST.startTicker();
}

async function boot() {
  if ('serviceWorker' in navigator) {
    try { reg = await navigator.serviceWorker.register('sw.js'); } catch (e) { console.warn('sw', e); }
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    navigator.serviceWorker.addEventListener('message', (e) => { const t = e.data && e.data.go; if (t && TABS.some(([k]) => k === t) && db.userId()) go(t); });
  }
  window.addEventListener('online', netNote);
  window.addEventListener('offline', netNote);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && db.userId()) { db.sb.auth.getSession(); db.pull().catch(() => {}); checkUpdate(); }
  });
  // offline: the saved sign-in is read from this phone, so the app still opens
  const { data } = await db.sb.auth.getSession();
  if (data.session) start(data.session.user); else showAuth('in');
  db.sb.auth.onAuthStateChange((ev, session) => {
    if (ev === 'PASSWORD_RECOVERY') setTimeout(newPassword, 300);
    if (ev === 'SIGNED_OUT') location.reload();
  });
}

function newPassword() {
  const { el } = sheet(`<div style="font-size:20px;font-weight:800">Set a new password</div>
    <label class="field">New password<input name="pw" type="password" autocomplete="new-password" minlength="8"></label>
    <button class="btn btn-teal press" data-go>Save password</button>`, { label: 'New password' });
  el.querySelector('[data-go]').onclick = async () => {
    const pw = el.querySelector('[name=pw]').value;
    if (pw.length < 8) { toast('At least 8 characters'); return; }
    const { error } = await db.sb.auth.updateUser({ password: pw });
    if (error) toast(error.message); else { closeSheet(); toast('Password saved'); }
  };
}

boot();
