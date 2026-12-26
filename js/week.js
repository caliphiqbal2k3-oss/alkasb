// AL KASB · My Week: fixed weekly blocks, exam dates, and suggested study slots (step 4)
import * as db from './db.js';
import { esc, icon, sheet, closeSheet, toast } from './ui.js';

export const ui = { day: null };
const pad2 = (n) => String(n).padStart(2, '0');
export const localIso = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// weekday stored as 0 = Monday … 6 = Sunday
export const weekdayOf = (d = new Date()) => (d.getDay() + 6) % 7;
export const KINDS = {
  class: { name: 'Class', color: '#1D4ED8', icon: 'book', hint: 'e.g. Microeconomics' },
  gym: { name: 'Gym', color: '#C2410C', icon: 'gym', hint: 'e.g. Gym' },
  wingra: { name: 'WINGRA', color: '#0F766E', icon: 'plane', hint: 'e.g. Cabin crew practice' },
  hostel: { name: 'Hostel', color: '#A16207', icon: 'moon', hint: 'e.g. Attendance' },
  other: { name: 'Other', color: '#5B5547', icon: 'cal', hint: 'e.g. Family call' },
};
const toMin = (t) => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
const toTime = (m) => `${pad2(Math.floor(m / 60) % 24)}:${pad2(m % 60)}`;
export const clock = (t) => { const m = typeof t === 'number' ? t : toMin(t); let h = Math.floor(m / 60) % 24; const ap = h < 12 ? 'AM' : 'PM'; h = h % 12 || 12; return `${h}:${pad2(m % 60)} ${ap}`; };
const fmtMin = (m) => m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? ' ' + (m % 60) + 'm' : ''}`;

export const blocks = () => db.all('schedule_blocks').filter(b => b.start_time && b.end_time).sort((a, b) => a.weekday - b.weekday || toMin(a.start_time) - toMin(b.start_time));
export const blocksOn = (wd) => blocks().filter(b => Number(b.weekday) === wd);
export const exams = () => db.all('exams').filter(e => e.start_date).sort((a, b) => a.start_date.localeCompare(b.start_date));
export function upcomingExams(days = 60) {
  const t = localIso(), lim = localIso(new Date(Date.now() + days * 864e5));
  return exams().filter(e => (e.end_date || e.start_date) >= t && e.start_date <= lim);
}
const daysUntil = (iso) => Math.round((new Date(iso + 'T00:00') - new Date(localIso() + 'T00:00')) / 864e5);
export function examWeek(date = new Date()) {
  const d = localIso(date), lim = localIso(new Date(date.getTime() + 7 * 864e5));
  return exams().find(e => e.start_date <= lim && (e.end_date || e.start_date) >= d) || null;
}

// daily study target in minutes, lighter in exam weeks
export function dailyTarget(date = new Date()) {
  const goal = (db.profile() || {}).weekly_goal_min || 300;
  const t = Math.max(15, Math.round(goal / 7 / 5) * 5);
  return examWeek(date) ? Math.max(15, Math.round(t / 2 / 5) * 5) : t;
}

// free gaps between 8:00 and 23:00 (15 minutes kept clear around each block), study slots placed in them, evening first
export function suggestions(wd, date) {
  const day = blocksOn(wd), target = dailyTarget(date || new Date());
  if (!day.length && !blocks().length) return [{ start: 20 * 60, minutes: target, guess: true }];
  const busy = day.map(b => [toMin(b.start_time) - 15, toMin(b.end_time) + 15]).sort((a, b) => a[0] - b[0]);
  const gaps = []; let cur = 8 * 60;
  for (const [s, e] of busy) { if (s - cur >= 30) gaps.push([cur, s]); cur = Math.max(cur, e); }
  if (23 * 60 - cur >= 30) gaps.push([cur, 23 * 60]);
  const score = ([s]) => (s >= 16 * 60 && s < 22 * 60 ? 0 : s >= 9 * 60 && s < 16 * 60 ? 1 : 2);
  gaps.sort((a, b) => score(a) - score(b) || b[1] - b[0] - (a[1] - a[0]));
  const out = []; let left = target;
  for (const [s, e] of gaps) {
    if (left <= 0 || out.length >= 2) break;
    const m = Math.min(left, e - s, 60); if (m < 20) continue;
    out.push({ start: s, minutes: Math.round(m / 5) * 5 }); left -= m;
  }
  return out.sort((a, b) => a.start - b.start);
}
export function todaySuggestions() {
  const now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
  return suggestions(weekdayOf(now), now).map(s => ({ ...s, past: s.start + s.minutes <= nowMin }));
}

// ---------- sheets ----------
export function editBlock(id) {
  const b = id ? db.get('schedule_blocks', id) : { kind: 'class', weekday: ui.day ?? weekdayOf(), start_time: '09:00', end_time: '10:30' };
  let kind = b.kind || 'other', days = new Set([Number(b.weekday)]);
  const kindBtns = () => Object.entries(KINDS).map(([k, v]) => `<button type="button" data-kind="${k}" class="press" style="display:flex;align-items:center;gap:6px;height:40px;padding:0 12px;border-radius:12px;border:2px solid ${k === kind ? v.color : '#E5D6B3'};background:${k === kind ? v.color + '14' : '#fff'};font-size:13px;font-weight:800;color:${k === kind ? v.color : '#5B5547'}">${icon(v.icon, k === kind ? v.color : '#8A8170', 16)}${v.name}</button>`).join('');
  const dayBtns = () => DAY_NAMES.map((n, i) => `<button type="button" data-day="${i}" aria-pressed="${days.has(i)}" class="press" style="flex:1;height:42px;border-radius:12px;border:2px solid ${days.has(i) ? '#0F3D3E' : '#E5D6B3'};background:${days.has(i) ? 'linear-gradient(140deg,#0F3D3E,#17605F)' : '#fff'};color:${days.has(i) ? '#F3DD8E' : '#5B5547'};font-size:12px;font-weight:800">${n}</button>`).join('');
  const { el } = sheet(`<div style="font-size:20px;font-weight:800">${id ? 'Edit time block' : 'Add to my week'}</div>
    <div class="field">Type<div data-kinds style="display:flex;flex-wrap:wrap;gap:8px">${kindBtns()}</div></div>
    <label class="field">Name<input name="label" value="${esc(b.label || '')}" placeholder="${KINDS[kind].hint}"></label>
    <div class="field">${id ? 'Day' : 'Days (pick all that repeat)'}<div data-days style="display:flex;gap:5px">${dayBtns()}</div></div>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px"><label class="field">From<input name="s" type="time" value="${esc(String(b.start_time).slice(0, 5))}"></label><label class="field">Until<input name="e" type="time" value="${esc(String(b.end_time).slice(0, 5))}"></label></div>
    <button class="btn btn-teal press" data-save>Save</button>
    ${id ? '<button class="btn press" style="border:1.5px solid #E5D6B3;color:#B42318" data-del>Remove</button>' : ''}`, { label: 'Time block' });
  document.activeElement?.blur();
  const bind = () => {
    el.querySelectorAll('[data-kind]').forEach(x => x.onclick = () => { kind = x.dataset.kind; el.querySelector('[data-kinds]').innerHTML = kindBtns(); el.querySelector('[name=label]').placeholder = KINDS[kind].hint; bind(); });
    el.querySelectorAll('[data-day]').forEach(x => x.onclick = () => { const i = Number(x.dataset.day); if (id) days = new Set([i]); else days.has(i) ? days.delete(i) : days.add(i); el.querySelector('[data-days]').innerHTML = dayBtns(); bind(); });
  };
  bind();
  el.querySelector('[data-save]').onclick = () => {
    const s = el.querySelector('[name=s]').value, e = el.querySelector('[name=e]').value, label = el.querySelector('[name=label]').value.trim();
    if (!s || !e) { toast('Choose the start and end time'); return; }
    if (toMin(e) <= toMin(s)) { toast('"Until" must be after "From"'); return; }
    if (!days.size) { toast('Pick at least one day'); return; }
    const row = { kind, label: label || KINDS[kind].name, start_time: s, end_time: e };
    if (id) db.put('schedule_blocks', { ...b, ...row, weekday: [...days][0] });
    else [...days].sort().forEach(d => db.put('schedule_blocks', { ...row, weekday: d }));
    closeSheet(); toast(id ? 'Saved' : days.size > 1 ? `Added to ${days.size} days` : 'Added');
  };
  const del = el.querySelector('[data-del]');
  if (del) {
    const same = blocks().filter(x => x.id !== id && x.label === b.label && x.start_time === b.start_time && x.end_time === b.end_time && x.kind === b.kind);
    del.onclick = () => {
      if (!del.dataset.armed) { del.dataset.armed = 1; del.textContent = 'Tap again to remove this day'; if (same.length) del.insertAdjacentHTML('afterend', `<button class="link" data-all style="align-self:center;color:#B42318">Remove it from all ${same.length + 1} days</button>`); el.querySelector('[data-all]')?.addEventListener('click', () => { [b, ...same].forEach(x => db.remove('schedule_blocks', x.id)); closeSheet(); toast('Removed from all days'); }); return; }
      db.remove('schedule_blocks', id); closeSheet(); toast('Removed');
    };
  }
}

export function editExam(id) {
  const x = id ? db.get('exams', id) : { start_date: localIso(new Date(Date.now() + 14 * 864e5)) };
  const { el } = sheet(`<div style="font-size:20px;font-weight:800">${id ? 'Edit exam' : 'Add an exam'}</div>
    <label class="field">What is it?<input name="title" value="${esc(x.title || '')}" placeholder="e.g. Midterms, Macroeconomics final"></label>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px"><label class="field">Starts<input name="s" type="date" value="${esc(x.start_date || '')}"></label><label class="field">Ends (optional)<input name="e" type="date" value="${esc(x.end_date || '')}"></label></div>
    <div class="muted">In the week before an exam, the app halves your daily study suggestion so you can focus on university.</div>
    <button class="btn btn-teal press" data-save>Save</button>
    ${id ? '<button class="btn press" style="border:1.5px solid #E5D6B3;color:#B42318" data-del>Remove</button>' : ''}`, { label: 'Exam' });
  el.querySelector('[data-save]').onclick = () => {
    const title = el.querySelector('[name=title]').value.trim(), s = el.querySelector('[name=s]').value, e = el.querySelector('[name=e]').value;
    if (!title) { toast('Give the exam a name'); return; }
    if (!s) { toast('Choose the start date'); return; }
    if (e && e < s) { toast('The end date must be after the start'); return; }
    db.put('exams', { ...x, title, start_date: s, end_date: e || null }); closeSheet(); toast('Exam saved');
  };
  const del = el.querySelector('[data-del]');
  if (del) del.onclick = () => { if (!del.dataset.armed) { del.dataset.armed = 1; del.textContent = 'Tap again to remove'; return; } db.remove('exams', id); closeSheet(); toast('Removed'); };
}

// ---------- view ----------
export function examLabel(e) {
  const n = daysUntil(e.start_date);
  return n > 1 ? `in ${n} days` : n === 1 ? 'tomorrow' : n === 0 ? 'today' : 'now';
}
export function weekBody() {
  const today = weekdayOf(), day = ui.day ?? today;
  const monday = new Date(); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - today);
  const date = new Date(monday); date.setDate(monday.getDate() + day);
  const ex = examWeek(date), up = upcomingExams(30)[0];
  const banner = up ? `<button data-act="wkexam:${up.id}" class="fade d1 press" style="display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:18px;background:linear-gradient(150deg,#FFF8E6,#F6E7BF);border:2px solid #E7C65A;text-align:left;width:100%">
    <span style="width:40px;height:40px;border-radius:12px;background:#0F3D3E;display:flex;align-items:center;justify-content:center;flex:none">${icon('book', '#F3DD8E', 20)}</span>
    <span style="flex:1;min-width:0"><span style="display:block;font-size:15px;font-weight:800">${esc(up.title)} ${examLabel(up)}</span><span style="display:block;font-size:12px;color:#6B5410">${ex ? 'Exam week: your study suggestions are halved' : 'Study suggestions get lighter the week before'}</span></span></button>` : '';
  const chips = DAY_NAMES.map((n, i) => { const d = new Date(monday); d.setDate(monday.getDate() + i); const on = i === day, isToday = i === today;
    return `<button data-act="wkday:${i}" class="press" style="flex:1;min-width:0;height:62px;border-radius:16px;border:2px solid ${on ? '#0F3D3E' : '#E5D6B3'};background:${on ? 'linear-gradient(140deg,#0F3D3E,#17605F)' : 'rgba(255,253,248,.92)'};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px">
      <span style="font-size:11px;font-weight:800;color:${on ? '#E9D9B8' : '#8A8170'}">${n}</span><span style="font-size:18px;font-weight:800;color:${on ? '#F3DD8E' : '#10282A'}">${d.getDate()}</span>
      <span style="width:5px;height:5px;border-radius:50%;background:${isToday ? '#D4AF37' : 'transparent'}"></span></button>`; }).join('');
  const items = blocksOn(day).map(b => ({ t: toMin(b.start_time), html: (() => { const k = KINDS[b.kind] || KINDS.other;
    return `<button data-act="wkedit:${b.id}" class="press" style="display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:10px 0">
      <span style="width:4px;align-self:stretch;border-radius:4px;background:${k.color}"></span>
      <span style="width:38px;height:38px;border-radius:12px;background:${k.color}18;display:flex;align-items:center;justify-content:center;flex:none">${icon(k.icon, k.color, 19)}</span>
      <span style="flex:1;min-width:0"><span style="display:block;font-size:15px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(b.label || k.name)}</span><span style="display:block;font-size:12px;color:var(--sub)">${clock(b.start_time)} – ${clock(b.end_time)} · ${k.name}</span></span></button>`; })() }));
  const sug = suggestions(day, date);
  sug.forEach(s => items.push({ t: s.start, html: `<button data-act="wkstudy:${s.minutes}" class="press" style="display:flex;align-items:center;gap:12px;width:100%;text-align:left;margin:6px 0;padding:10px 12px;border-radius:14px;border:2px dashed #E0C56A;background:#FFF9E8">
    <span style="width:38px;height:38px;border-radius:12px;background:linear-gradient(140deg,#F3DD8E,#D4AF37);display:flex;align-items:center;justify-content:center;flex:none">${icon('study', '#10282A', 19)}</span>
    <span style="flex:1;min-width:0"><span style="display:block;font-size:15px;font-weight:800">Study · ${fmtMin(s.minutes)}</span><span style="display:block;font-size:12px;color:#6B5410">${s.guess ? 'Suggested for this evening' : `Free from ${clock(s.start)}`}</span></span>
    <span style="font-size:13px;font-weight:800;color:#0F3D3E">Start</span></button>` }));
  items.sort((a, b) => a.t - b.t);
  const dayTotal = sug.reduce((a, s) => a + s.minutes, 0);
  const weekTotal = [0, 1, 2, 3, 4, 5, 6].reduce((a, i) => { const d = new Date(monday); d.setDate(monday.getDate() + i); return a + suggestions(i, d).reduce((x, s) => x + s.minutes, 0); }, 0);
  const exList = exams().filter(e => (e.end_date || e.start_date) >= localIso()).slice(0, 8);
  const fmtD = (iso) => { const d = new Date(iso + 'T00:00'); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };
  return `${banner}
    <div class="fade d1" style="display:flex;gap:5px">${chips}</div>
    <div class="card fade d2" style="padding:6px 14px">
      <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0 4px"><span style="font-size:16px;font-weight:800">${day === today ? 'Today' : DAY_NAMES[day]} · ${fmtD(localIso(date))}</span><span class="muted">${fmtMin(dayTotal)} study suggested</span></div>
      ${items.map(x => x.html).join('') || '<div class="muted" style="padding:10px 0">Nothing planned.</div>'}
      ${!blocks().length ? '<div class="muted" style="padding:4px 0 10px;line-height:1.45">Add your classes, gym, WINGRA practice and hostel times, and the app will find the free gaps for you.</div>' : ''}</div>
    <button data-act="wkadd" class="btn btn-line press fade d3" style="height:50px;border-radius:16px;font-size:14px">+ Add to my week</button>
    <div class="fade d3 muted" style="text-align:center;margin-top:-6px">This week: ${fmtMin(weekTotal)} of study suggested · goal ${fmtMin((db.profile() || {}).weekly_goal_min || 300)}</div>
    <div class="card fade d4" style="padding:12px 14px 6px">
      <div style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:16px;font-weight:800">Exams</span><button data-act="wkexamadd" class="link">+ Add</button></div>
      ${exList.map((e, i) => `<button data-act="wkexam:${e.id}" class="press" style="display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:10px 0;${i ? 'border-top:1px solid #EFE5D0' : ''}">${icon('book', '#8A6A12', 20)}<span style="flex:1;min-width:0"><span style="display:block;font-size:14px;font-weight:700">${esc(e.title)}</span><span style="display:block;font-size:12px;color:var(--sub)">${fmtD(e.start_date)}${e.end_date && e.end_date !== e.start_date ? ' – ' + fmtD(e.end_date) : ''}</span></span><span class="chip" style="background:#FBEFC8;color:#854D0E">${examLabel(e)}</span></button>`).join('') || '<div class="muted" style="padding:10px 0">No exams added yet.</div>'}</div>`;
}
export { fmtMin as fmtWeekMin, toTime };
