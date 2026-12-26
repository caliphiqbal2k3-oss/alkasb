// AL KASB · Study tab: focus timer, reflection, session history (step 3)
import * as db from './db.js';
import { esc, icon, tree, sheet, closeSheet, toast } from './ui.js';
import * as SK from './skills.js';
import * as WK from './week.js';

export const ui = { sub: 0 };
const KEY = () => `ak:${db.userId() || 'x'}:timer`;
const MAX_MIN = 240;
const pad2 = (n) => String(n).padStart(2, '0');
const localIso = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const tint = (hex, a) => { const n = parseInt((hex || '#0F3D3E').slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FACES = [['Easy', '#15803D', '<path d="M8 14c1 1.5 2.4 2 4 2s3-.5 4-2"/>'], ['Okay', '#A16207', '<path d="M8 15h8"/>'], ['Hard', '#C2410C', '<path d="M8 16c1-1.5 2.4-2 4-2s3 .5 4 2"/>']];
const faceSvg = (p, c, s = 26) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r=".6" fill="${c}"/><circle cx="15" cy="10" r=".6" fill="${c}"/>${p}</svg>`;
export const fmtMin = (m) => { m = Math.round(m || 0); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? ' ' + (m % 60) + 'm' : ''}`; };

// ---------- timer state (kept on the phone so it survives closing the app) ----------
function load() { try { return JSON.parse(localStorage.getItem(KEY())) || null; } catch { return null; } }
function save(t) { try { t ? localStorage.setItem(KEY(), JSON.stringify(t)) : localStorage.removeItem(KEY()); } catch {} }
export function timer() {
  let t = load();
  if (!t) {
    const f = SK.focusSkill(), cur = f && SK.currentStage(f.id), tp = cur && SK.topicsOf(cur.id).find(x => !x.done);
    t = { goal: 45, acc: 0, since: null, skillId: f?.id || null, topicId: tp?.id || null, startedAt: null };
  }
  if (t.skillId && !db.get('skills', t.skillId)) { t.skillId = null; t.topicId = null; }
  if (t.topicId && !db.get('topics', t.topicId)) t.topicId = null;
  return t;
}
export const elapsed = (t) => Math.min(MAX_MIN * 60, Math.floor((t.acc + (t.since ? Date.now() - t.since : 0)) / 1000));
export const running = () => { const t = load(); return !!(t && t.since); };
export const active = () => { const t = load(); return !!(t && (t.since || t.acc > 0)); };
const mmss = (s) => s >= 3600 ? `${Math.floor(s / 3600)}:${pad2(Math.floor(s / 60) % 60)}:${pad2(s % 60)}` : `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`;
function label(t) {
  const s = t.skillId && db.get('skills', t.skillId), tp = t.topicId && db.get('topics', t.topicId);
  return { s, tp, title: tp ? tp.title : (t.title || (s ? `${s.name} practice` : 'General study')) };
}

// keep the screen awake while the timer runs (works where the phone allows it)
let lock = null;
async function wake(on) {
  try {
    if (on && !lock && 'wakeLock' in navigator && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
    if (!on && lock) { await lock.release(); lock = null; }
  } catch { lock = null; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && running()) wake(true); });

// ---------- live updates (once a second, without redrawing the page) ----------
let ticker = null, goalShown = false;
export function tick() {
  const t = load();
  const tab = document.querySelector('nav.tabbar [data-tab="study"]'), lab = tab?.querySelector('span');
  if (!t || (!t.since && !t.acc)) { if (tab?.classList.contains('live')) { tab.classList.remove('live', 'paused'); lab.textContent = 'Study'; tab.setAttribute('aria-label', 'Study'); } return; }
  const s = elapsed(t), goal = t.goal * 60, p = Math.min(1, s / goal);
  const clk = document.getElementById('st-clock');
  if (clk) {
    clk.textContent = mmss(s);
    document.getElementById('st-ring')?.setAttribute('stroke-dashoffset', String(653 - 653 * p));
    const leaf = document.getElementById('st-leaf'); if (leaf) leaf.style.transform = `scale(${(0.5 + 0.5 * p).toFixed(3)})`;
    const sub = document.getElementById('st-sub'); if (sub) sub.textContent = s >= goal ? 'Goal reached ✓' : `of ${t.goal} min`;
  }
  if (tab) { tab.classList.add('live'); tab.classList.toggle('paused', !t.since); lab.textContent = mmss(s); tab.setAttribute('aria-label', `Study, timer ${t.since ? 'running' : 'paused'}`); }
  if (t.since && s >= goal && !goalShown) { goalShown = true; toast(`${t.goal} minutes done · great focus`); try { navigator.vibrate?.(200); } catch {} }
  if (s >= MAX_MIN * 60 && t.since) { t.acc = MAX_MIN * 60000; t.since = null; save(t); wake(false); window.AK?.refresh(); }
}
export function startTicker() { clearInterval(ticker); ticker = setInterval(tick, 1000); tick(); }

// ---------- actions ----------
export function toggle() {
  const t = timer();
  if (t.since) { t.acc += Date.now() - t.since; t.since = null; wake(false); }
  else { if (!t.startedAt) t.startedAt = new Date().toISOString(); t.since = Date.now(); goalShown = elapsed(t) >= t.goal * 60; wake(true); }
  save(t); window.AK.refresh();
}
export function setGoal(m) { const t = timer(); t.goal = m; goalShown = elapsed(t) >= m * 60; save(t); window.AK.refresh(); }
export function customGoal() {
  const t = timer();
  const { el } = sheet(`<div style="font-size:20px;font-weight:800">Session length</div>
    <label class="field">Minutes<input name="m" type="number" inputmode="numeric" min="5" max="${MAX_MIN}" value="${t.goal}"></label>
    <button class="btn btn-teal press" data-save>Set</button>`, { label: 'Session length' });
  const go = () => { const m = Math.round(Number(el.querySelector('input').value)); if (!(m >= 5 && m <= MAX_MIN)) { toast(`Choose 5 to ${MAX_MIN} minutes`); return; } closeSheet(); setGoal(m); };
  el.querySelector('[data-save]').onclick = go;
  el.querySelector('input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
}
export function pickTopic() {
  const t = timer(), all = SK.skills();
  const list = all.map(s => {
    const rows = SK.stagesOf(s.id).map(g => SK.topicsOf(g.id).map(tp => `<button data-pick="${s.id}|${tp.id}" class="press" style="display:flex;align-items:center;gap:10px;width:100%;min-height:44px;text-align:left;padding:4px 0;border-top:1px solid #EFE5D0">
      <span style="width:20px;height:20px;border-radius:7px;flex:none;${tp.done ? 'background:#15803D' : 'border:2px solid #CDBE98;box-sizing:border-box'};display:flex;align-items:center;justify-content:center">${tp.done ? icon('check', '#fff', 11, 3.4) : ''}</span>
      <span style="flex:1;font-size:14px;font-weight:${tp.id === t.topicId ? 800 : 600};color:${tp.done ? '#7A7263' : '#10282A'}">${esc(tp.title)}</span>
      ${tp.id === t.topicId ? icon('check', '#0F3D3E', 16, 3) : `<span style="font-size:11px;color:#8A8170">${esc(g.title)}</span>`}</button>`).join('')).join('');
    return `<details ${s.id === t.skillId ? 'open' : ''} style="border-radius:16px;background:#fff;border:1px solid #EADFC9;padding:0 12px">
      <summary style="list-style:none;display:flex;align-items:center;gap:10px;height:54px;font-size:15px;font-weight:800;cursor:pointer"><span style="width:32px;height:32px;border-radius:10px;background:${tint(s.color, .14)};display:flex;align-items:center;justify-content:center">${icon(s.icon || 'excel', s.color, 17, 2.1)}</span>${esc(s.name)}<span style="margin-left:auto;font-size:12px;font-weight:700;color:var(--sub)">${SK.pctOf(s.id)}%</span></summary>
      <button data-pick="${s.id}|" class="press" style="display:flex;align-items:center;gap:10px;width:100%;min-height:44px;text-align:left;font-size:14px;font-weight:700;color:#0F3D3E;border-top:1px solid #EFE5D0">${icon('study', '#0F3D3E', 18)}General ${esc(s.name)} practice</button>${rows}</details>`;
  }).join('');
  const { el } = sheet(`<div style="font-size:20px;font-weight:800">What are you studying?</div>
    <div style="display:flex;flex-direction:column;gap:10px;max-height:58vh;overflow:auto;margin:0 -4px;padding:0 4px">${list}
    <button data-pick="|" class="press" style="min-height:48px;border-radius:16px;border:2px dashed #D9C79C;font-size:14px;font-weight:800;color:#0F3D3E">General study (no skill)</button></div>`, { label: 'Choose topic' });
  el.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => {
    const [sid, tid] = b.dataset.pick.split('|'), n = timer();
    n.skillId = sid || null; n.topicId = tid || null; delete n.title;
    save(n); closeSheet(); window.AK.refresh();
  });
}
export function useTopic(id) { const tp = db.get('topics', id); if (!tp) return; const n = timer(); n.skillId = tp.skill_id; n.topicId = tp.id; delete n.title; save(n); window.AK.refresh(); toast('Topic chosen'); }

function faceRow(cur) {
  return `<div style="display:flex;gap:10px">${FACES.map(([n, c, p]) => `<button type="button" data-face="${n}" aria-pressed="${n === cur}" class="press" style="flex:1;height:70px;border-radius:16px;border:2px solid ${n === cur ? '#D4AF37' : '#E5D6B3'};background:${n === cur ? '#FFF4D1' : '#fff'};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-size:12px;font-weight:800;color:${c};transition:all .2s">${faceSvg(p, c)}${n}</button>`).join('')}</div>`;
}
function bindFaces(el, set) {
  el.querySelectorAll('[data-face]').forEach(b => b.onclick = () => {
    set(b.dataset.face);
    el.querySelectorAll('[data-face]').forEach(x => { const on = x === b; x.style.borderColor = on ? '#D4AF37' : '#E5D6B3'; x.style.background = on ? '#FFF4D1' : '#fff'; x.setAttribute('aria-pressed', on); });
  });
}

export function finish() {
  const t = timer(); if (t.since) { t.acc += Date.now() - t.since; t.since = null; save(t); wake(false); window.AK.refresh(); }
  const secs = elapsed(t), mins = Math.round(secs / 60), { s, tp, title } = label(t);
  if (mins < 1) {
    const { el } = sheet(`<div style="font-size:20px;font-weight:800">Too short to save</div><div class="muted">Sessions under 1 minute aren't saved. Keep going, or throw this one away.</div>
      <button class="btn btn-teal press" data-k>Keep going</button><button class="btn press" style="border:1.5px solid #E5D6B3;color:#B42318" data-d>Throw it away</button>`, { label: 'Too short' });
    el.querySelector('[data-k]').onclick = () => { closeSheet(); toggle(); };
    el.querySelector('[data-d]').onclick = () => { save(null); closeSheet(); window.AK.refresh(); };
    return;
  }
  let face = null;
  const { el } = sheet(`<div style="display:flex;align-items:center;gap:14px"><span style="width:64px;height:64px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#17605F,#0B3233);border:3px solid #E7C65A;display:flex;align-items:center;justify-content:center;flex:none">${tree(3, 54)}</span>
      <div style="min-width:0"><div style="font-size:12px;font-weight:800;letter-spacing:.1em;color:#8A6A12">SESSION COMPLETE</div><div style="font-size:22px;font-weight:800">${fmtMin(mins)} of ${esc(s ? s.name : 'study')}</div><div class="muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(title)}</div></div></div>
    <label class="field" style="color:#10282A;font-size:14px">What did you learn?<textarea name="learned" rows="2" placeholder="One line is enough…"></textarea></label>
    <div style="font-size:14px;font-weight:800;margin-bottom:-6px">How hard was it?</div>${faceRow(null)}
    ${tp && !tp.done ? `<label style="display:flex;align-items:center;gap:10px;font-size:14px;font-weight:700;min-height:44px"><input type="checkbox" name="done" style="width:22px;height:22px;accent-color:#15803D">I finished this topic: ${esc(tp.title)}</label>` : ''}
    <button class="btn btn-teal press" data-save>Save and grow my tree</button>
    <button class="link" data-back style="align-self:center">Not yet, keep studying</button>`, { label: 'Session complete' });
  bindFaces(el, v => face = v);
  el.querySelector('[data-back]').onclick = () => { closeSheet(); toggle(); };
  el.querySelector('[data-save]').onclick = () => {
    const learned = el.querySelector('[name=learned]').value.trim(), done = el.querySelector('[name=done]')?.checked;
    // reset the timer first, so the screen redrawn by the saves below already shows a fresh timer
    save({ goal: t.goal, acc: 0, since: null, skillId: t.skillId, topicId: done ? null : t.topicId, startedAt: null }); goalShown = false;
    if (done && tp) db.put('topics', { ...tp, done: true, done_at: new Date().toISOString() });
    if (done && s) { const cur = SK.currentStage(s.id), n = load(); n.topicId = cur && SK.topicsOf(cur.id).find(x => !x.done)?.id || null; save(n); }
    db.put('sessions', { skill_id: s?.id || null, topic_id: tp?.id || null, title, started_at: t.startedAt || new Date(Date.now() - secs * 1000).toISOString(), minutes: mins, learned, difficulty: face });
    closeSheet(); toast('Session saved · your tree grew');
  };
}
export function cancel(btn) {
  if (!btn.dataset.armed) { btn.dataset.armed = 1; btn.textContent = 'Tap again to throw this session away'; setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = 'Throw away this session'; } }, 4000); return; }
  const t = timer(); save({ goal: t.goal, acc: 0, since: null, skillId: t.skillId, topicId: t.topicId, startedAt: null }); wake(false); goalShown = false; window.AK.refresh();
}

// ---------- sessions ----------
export const sessions = () => db.all('sessions').filter(x => x.started_at).sort((a, b) => b.started_at.localeCompare(a.started_at));
function weekStart(d = new Date()) { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; } // week starts Monday
export function weekMinutes() { const ws = weekStart().getTime(); return sessions().filter(x => new Date(x.started_at).getTime() >= ws).reduce((a, b) => a + (b.minutes || 0), 0); }
export function streak() {
  const days = new Set(sessions().map(x => localIso(new Date(x.started_at))));
  const d = new Date(); if (!days.has(localIso(d))) d.setDate(d.getDate() - 1);
  let n = 0; while (days.has(localIso(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function dayLabel(iso) {
  const t = localIso(), y = new Date(); y.setDate(y.getDate() - 1);
  if (iso === t) return 'Today'; if (iso === localIso(y)) return 'Yesterday';
  const d = new Date(iso + 'T00:00'); return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`;
}
const timeOf = (iso) => { const d = new Date(iso); let h = d.getHours(); const ap = h < 12 ? 'AM' : 'PM'; h = h % 12 || 12; return `${h}:${pad2(d.getMinutes())} ${ap}`; };

export function editSession(id) {
  const x = id ? db.get('sessions', id) : null, t = timer();
  const when = x ? new Date(x.started_at) : new Date(Date.now() - 3600e3);
  let face = x?.difficulty || null;
  const skillOpts = `<option value="">General study</option>` + SK.skills().map(s => `<option value="${s.id}" ${s.id === (x ? x.skill_id : t.skillId) ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
  const topicOpts = (sid, cur) => `<option value="">No specific topic</option>` + (sid ? SK.skillTopics(sid).sort((a, b) => (SK.stagesOf(sid).findIndex(g => g.id === a.stage_id) - SK.stagesOf(sid).findIndex(g => g.id === b.stage_id)) || a.sort - b.sort).map(tp => `<option value="${tp.id}" ${tp.id === cur ? 'selected' : ''}>${esc(tp.title)}</option>`).join('') : '');
  const sid0 = x ? x.skill_id : t.skillId;
  const { el } = sheet(`<div style="font-size:20px;font-weight:800">${x ? 'Edit session' : 'Add a past session'}</div>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px"><label class="field">Skill<select name="skill">${skillOpts}</select></label><label class="field">Topic<select name="topic">${topicOpts(sid0, x ? x.topic_id : t.topicId)}</select></label></div>
    <div style="display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1.15fr) minmax(0,.75fr);gap:8px">
      <label class="field">Day<input name="day" type="date" style="padding:0 10px" value="${localIso(when)}" max="${localIso()}"></label>
      <label class="field">Started<input name="time" type="time" style="padding:0 10px" value="${pad2(when.getHours())}:${pad2(when.getMinutes())}"></label>
      <label class="field">Minutes<input name="min" type="number" inputmode="numeric" min="1" max="${MAX_MIN}" value="${x ? x.minutes : 45}"></label></div>
    <label class="field">What did you learn?<textarea name="learned" rows="2" placeholder="One line is enough…">${esc(x?.learned || '')}</textarea></label>
    <div style="font-size:13px;font-weight:800;color:var(--sub);margin-bottom:-6px">How hard was it?</div>${faceRow(face)}
    <button class="btn btn-teal press" data-save>Save</button>
    ${x ? '<button class="btn press" style="border:1.5px solid #E5D6B3;color:#B42318" data-del>Delete this session</button>' : ''}`, { label: x ? 'Edit session' : 'Add session' });
  bindFaces(el, v => face = v);
  document.activeElement?.blur();
  const sSel = el.querySelector('[name=skill]'), tSel = el.querySelector('[name=topic]');
  sSel.onchange = () => { tSel.innerHTML = topicOpts(sSel.value, null); };
  el.querySelector('[data-save]').onclick = () => {
    const day = el.querySelector('[name=day]').value, tm = el.querySelector('[name=time]').value || '12:00', min = Math.round(Number(el.querySelector('[name=min]').value));
    if (!day) { toast('Choose the day'); return; }
    if (!(min >= 1 && min <= MAX_MIN)) { toast(`Minutes must be 1 to ${MAX_MIN}`); return; }
    const start = new Date(`${day}T${tm}`);
    if (start.getTime() > Date.now()) { toast("That time hasn't happened yet"); return; }
    const sk = sSel.value && db.get('skills', sSel.value), tp = tSel.value && db.get('topics', tSel.value);
    db.put('sessions', { ...(x || {}), skill_id: sk?.id || null, topic_id: tp?.id || null, title: tp ? tp.title : (sk ? `${sk.name} practice` : 'General study'), started_at: start.toISOString(), minutes: min, learned: el.querySelector('[name=learned]').value.trim(), difficulty: face });
    closeSheet(); toast(x ? 'Session saved' : 'Session added');
  };
  const del = el.querySelector('[data-del]');
  if (del) del.onclick = () => { if (!del.dataset.armed) { del.dataset.armed = 1; del.textContent = 'Tap again to delete'; return; } db.remove('sessions', id); closeSheet(); toast('Session deleted'); };
}

// ---------- screens ----------
function seg(items, cur) {
  const n = items.length;
  return `<div class="fade d1" style="position:relative;display:flex;padding:4px;border-radius:16px;background:rgba(239,229,208,.92);border:1px solid #E5D6B3">
    <span aria-hidden="true" style="position:absolute;top:4px;bottom:4px;width:calc((100% - 8px) / ${n});left:calc(4px + (100% - 8px) * ${cur / n});border-radius:12px;background:linear-gradient(140deg,#0F3D3E,#17605F);box-shadow:0 4px 10px rgba(15,61,62,.3);transition:left .45s cubic-bezier(.34,1.3,.5,1)"></span>
    ${items.map((t, i) => `<button data-act="stsub:${i}" style="position:relative;flex:1;height:38px;font-size:13px;font-weight:800;color:${i === cur ? '#F3DD8E' : '#5B5547'}">${t}</button>`).join('')}</div>`;
}

function focusView() {
  const t = timer(), secs = elapsed(t), p = Math.min(1, secs / (t.goal * 60)), { s, tp, title } = label(t), on = !!t.since, started = on || t.acc > 0;
  const preset = [25, 45, 60].includes(t.goal);
  const lens = [25, 45, 60].map(m => { const a = t.goal === m; return `<button data-act="stlen:${m}" class="press" style="flex:1;height:58px;border-radius:16px;border:2px solid ${a ? '#0F3D3E' : '#E5D6B3'};background:${a ? 'linear-gradient(140deg,#0F3D3E,#17605F)' : 'rgba(255,253,248,.9)'};display:flex;flex-direction:column;align-items:center;justify-content:center;transition:all .25s"><span style="font-size:18px;font-weight:800;color:${a ? '#F3DD8E' : '#10282A'}">${m}</span><span style="font-size:11px;font-weight:700;color:${a ? '#E9D9B8' : '#5B5547'}">min</span></button>`; }).join('')
    + `<button data-act="stlen:custom" class="press" style="flex:1;height:58px;border-radius:16px;border:2px solid ${!preset ? '#0F3D3E' : '#E5D6B3'};background:${!preset ? 'linear-gradient(140deg,#0F3D3E,#17605F)' : 'rgba(255,253,248,.9)'};display:flex;flex-direction:column;align-items:center;justify-content:center"><span style="font-size:${preset ? 15 : 18}px;font-weight:800;color:${!preset ? '#F3DD8E' : '#10282A'}">${preset ? 'Other' : t.goal}</span><span style="font-size:11px;font-weight:700;color:${!preset ? '#E9D9B8' : '#5B5547'}">${preset ? 'choose' : 'min'}</span></button>`;
  const c = s?.color || '#0F3D3E';
  const topicBtn = `<button data-act="stpick" class="card press fade d2" style="display:flex;align-items:center;gap:12px;padding:12px 14px;text-align:left;width:100%">
    <span style="width:42px;height:42px;border-radius:13px;background:${tint(c, .14)};display:flex;align-items:center;justify-content:center;flex:none">${icon(s?.icon || 'study', c, 21, 2.1)}</span>
    <span style="flex:1;min-width:0"><span style="display:block;font-size:11px;font-weight:800;letter-spacing:.1em;color:#8A6A12">STUDYING</span><span style="display:block;font-size:15px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(title)}</span><span style="display:block;font-size:12px;color:var(--sub)">${esc(s ? s.name : 'No skill')}${tp ? ' · ' + esc(db.get('stages', tp.stage_id)?.title || '') : ''}</span></span>
    <span style="font-size:13px;font-weight:800;color:#0F3D3E">Change</span></button>`;
  // up next: undone topics of the focus skill's current stage
  const f = s || SK.focusSkill(), cur = f && SK.currentStage(f.id);
  const next = cur ? SK.topicsOf(cur.id).filter(x => !x.done && x.id !== t.topicId).slice(0, 3) : [];
  const upNext = next.length ? `<div class="fade d4" style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:-6px"><span style="font-size:17px;font-weight:800">Up next in ${esc(f.name)}</span><span class="muted">${esc(cur.title)}</span></div>
    <div class="card fade d4" style="padding:2px 14px">${next.map((x, i) => `<button data-act="stuse:${x.id}" class="press" style="display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:11px 0;${i ? 'border-top:1px solid #EFE5D0' : ''}"><span style="width:24px;height:24px;border-radius:8px;border:2px solid #CDBE98;box-sizing:border-box;flex:none"></span><span style="flex:1"><span style="display:block;font-size:14px;font-weight:700">${esc(x.title)}</span><span style="display:block;font-size:12px;color:var(--sub)">about ${fmtMin(x.est_min || 45)}</span></span><span style="font-size:12px;font-weight:800;color:#0F3D3E">Study this</span></button>`).join('')}</div>` : '';
  return `<div class="fade d1" style="display:flex;gap:8px">${lens}</div>
    ${topicBtn}
    <div class="fade d3" style="position:relative;height:430px;border-radius:28px;overflow:hidden;box-shadow:0 18px 36px rgba(11,50,51,.4);background:#0B3233">
      <img src="img/study.jpg" alt="" aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
      <div style="position:absolute;left:50%;top:26px;transform:translateX(-50%);width:236px;height:236px">
        <svg width="236" height="236" viewBox="0 0 236 236" aria-hidden="true" style="position:absolute;inset:0;transform:rotate(-90deg)"><circle cx="118" cy="118" r="104" fill="rgba(11,50,51,.4)" stroke="rgba(255,255,255,.12)" stroke-width="10"/><circle id="st-ring" cx="118" cy="118" r="104" fill="none" stroke="#E7C65A" stroke-width="10" stroke-linecap="round" stroke-dasharray="653" stroke-dashoffset="${653 - 653 * p}" style="transition:stroke-dashoffset 1s linear;filter:drop-shadow(0 0 6px rgba(231,198,90,.6))"/></svg>
        <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,.35)">
          <div style="font-size:13px;font-weight:800;color:#F3DD8E;max-width:170px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(s ? s.name : 'Study')}${on ? '' : started ? ' · paused' : ''}</div>
          <div id="st-clock" style="font-size:50px;font-weight:800;letter-spacing:-.02em;margin-top:2px;font-variant-numeric:tabular-nums">${mmss(secs)}</div>
          <div id="st-sub" style="font-size:12px;color:#E9D9B8">${secs >= t.goal * 60 ? 'Goal reached ✓' : `of ${t.goal} min`}</div>
          <div style="height:44px;margin-top:4px;display:flex;align-items:flex-end"><div id="st-leaf" style="transform:scale(${(0.5 + 0.5 * p).toFixed(3)});transform-origin:50% 100%;transition:transform 1s linear">${tree(2, 44)}</div></div></div></div>
      <div style="position:absolute;left:16px;right:16px;bottom:16px;display:flex;gap:10px">
        ${started
          ? `<button data-act="sttoggle" class="press" style="flex:1;height:54px;border-radius:17px;border:1.5px solid rgba(231,198,90,.7);background:rgba(11,50,51,.6);color:#F3DD8E;font-size:15px;font-weight:800;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)">${on ? 'Pause' : 'Resume'}</button>
             <button data-act="stfinish" class="press" style="flex:1.3;height:54px;border-radius:17px;background:linear-gradient(140deg,#F3DD8E,#D4AF37);color:#10282A;font-size:15px;font-weight:800;box-shadow:0 8px 20px rgba(212,175,55,.4)">✓ Finish</button>`
          : `<button data-act="sttoggle" class="press" style="flex:1;height:56px;border-radius:17px;background:linear-gradient(140deg,#F3DD8E,#D4AF37);color:#10282A;font-size:16px;font-weight:800;box-shadow:0 8px 20px rgba(212,175,55,.4)">▶ Start ${t.goal} min</button>`}</div></div>
    ${started ? `<button data-act="stcancel" class="link fade" style="align-self:center;color:#9A3412">Throw away this session</button>` : `<div class="muted fade d3" style="text-align:center;margin-top:-6px">The timer keeps going if you leave the app or lock your phone.</div>`}
    ${upNext}`;
}

function sessionsView() {
  const list = sessions(), p = db.profile() || {}, goal = p.weekly_goal_min || 300, wk = weekMinutes(), st = streak();
  const total = list.reduce((a, b) => a + (b.minutes || 0), 0);
  const stats = [[fmtMin(wk), `this week · goal ${fmtMin(goal)}`], [`${st} day${st === 1 ? '' : 's'}`, 'study streak'], [fmtMin(total), 'in total']];
  const head = `<div class="hero fade d2" style="padding:14px 16px"><div class="sheen"></div>
    <div style="position:relative;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;text-align:center">${stats.map(([a, b]) => `<div><div style="font-size:19px;font-weight:800;color:#F3DD8E;white-space:nowrap">${a}</div><div style="font-size:11px;color:#E9D9B8;line-height:1.25;margin-top:2px">${b}</div></div>`).join('')}</div>
    <div style="position:relative;margin-top:12px;height:8px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden"><i style="display:block;width:${Math.max(2, Math.min(100, Math.round(100 * wk / goal)))}%;height:100%;border-radius:99px;background:linear-gradient(90deg,#FFF0B3,#D4AF37);transform-origin:left;animation:grow .9s .3s both"></i></div></div>`;
  const groups = []; list.forEach(x => { const d = localIso(new Date(x.started_at)); const g = groups.at(-1); if (g && g.d === d) g.items.push(x); else groups.push({ d, items: [x] }); });
  const body = groups.slice(0, 40).map((g, j) => `<div class="fade" style="animation-delay:${140 + Math.min(j, 6) * 60}ms;display:flex;justify-content:space-between;font-size:12px;font-weight:800;letter-spacing:.1em;color:#8A6A12;margin-bottom:-6px"><span>${dayLabel(g.d).toUpperCase()}</span><span>${fmtMin(g.items.reduce((a, b) => a + (b.minutes || 0), 0))}</span></div>
    <div class="card fade" style="animation-delay:${170 + Math.min(j, 6) * 60}ms;padding:2px 14px">${g.items.map((x, i) => { const s = x.skill_id && db.get('skills', x.skill_id), c = s?.color || '#0F3D3E';
      return `<button data-act="stedit:${x.id}" class="press" style="display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:11px 0;${i ? 'border-top:1px solid #EFE5D0' : ''}">
        <span style="width:38px;height:38px;border-radius:12px;background:${tint(c, .14)};display:flex;align-items:center;justify-content:center;flex:none">${icon(s?.icon || 'study', c, 19, 2.1)}</span>
        <span style="flex:1;min-width:0"><span style="display:block;font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(x.title || 'Study')}</span><span style="display:block;font-size:12px;color:var(--sub)">${timeOf(x.started_at)}${x.difficulty ? ' · felt ' + x.difficulty.toLowerCase() : ''}</span>${x.learned ? `<span style="display:block;font-size:12px;color:#5B5547;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">“${esc(x.learned)}”</span>` : ''}</span>
        <span style="font-size:14px;font-weight:800;color:#0F3D3E;white-space:nowrap">${fmtMin(x.minutes)}</span></button>`; }).join('')}</div>`).join('');
  return `${head}${list.length ? body : `<div class="card soon fade d3"><b>No sessions yet</b><div class="muted">Start the timer on Focus, or add a session you already did.</div></div>`}
    <button data-act="stadd" class="btn btn-line press fade d4" style="height:50px;border-radius:16px;font-size:14px">+ Add a past session</button>`;
}

export function studyBody() { return `${seg(['Focus', 'Sessions', 'My Week'], ui.sub)}${[focusView, sessionsView, WK.weekBody][ui.sub]()}`; }
