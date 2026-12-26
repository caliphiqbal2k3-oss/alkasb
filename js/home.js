// AL KASB · Home: today's plan, next milestone, this week, today's line (step 5)
import * as db from './db.js';
import { esc, icon, sheet, closeSheet, toast } from './ui.js';
import * as SK from './skills.js';
import * as ST from './study.js';
import * as WK from './week.js';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LINES = [
  'Small daily effort beats a big weekend rush.',
  'Every formula you learn is a tool you keep for life.',
  'You are not behind. You are building.',
  'Ten focused minutes still count.',
  'The skill you practise today is the interview answer you give tomorrow.',
  'Consistency grows trees. Motivation only plants seeds.',
  'Finish one topic properly before starting the next.',
  'Show your work: a finished project speaks louder than a certificate.',
  'Hard today means easy in the exam room.',
  'Your future job is hidden in today\'s practice file.',
  'Rest is part of the plan. Quitting is not.',
  'Learn it, use it, post it.',
  'Clear data, clear thinking.',
  'One more topic ticked is one step closer to job-ready.',
];
export const todaysLine = () => { const d = new Date(); return LINES[(d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate()) % LINES.length]; };

const todayTasks = () => db.all('day_tasks').filter(t => t.day === WK.localIso()).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || String(a.created_at).localeCompare(String(b.created_at)));
const minsOn = (iso) => ST.sessions().filter(x => WK.localIso(new Date(x.started_at)) === iso).reduce((a, b) => a + (b.minutes || 0), 0);

export function addTask(id) {
  const t = id ? db.get('day_tasks', id) : { day: WK.localIso(), status: 'todo', minutes: 30 };
  const { el } = sheet(`<div style="font-size:20px;font-weight:800">${id ? 'Edit task' : 'Add a task for today'}</div>
    <label class="field">Task<input name="title" value="${esc(t.title || '')}" placeholder="e.g. Watch the pivot tables video"></label>
    <label class="field">Minutes (optional)<input name="minutes" type="number" inputmode="numeric" min="0" max="240" value="${t.minutes ?? ''}"></label>
    <button class="btn btn-teal press" data-save>Save</button>
    ${id ? '<button class="btn press" style="border:1.5px solid #E5D6B3;color:#B42318" data-del>Remove</button>' : ''}`, { label: 'Task' });
  const save = () => { const title = el.querySelector('[name=title]').value.trim(); if (!title) { toast('Type the task'); return; }
    const m = Math.round(Number(el.querySelector('[name=minutes]').value)); db.put('day_tasks', { ...t, title, minutes: m > 0 ? Math.min(240, m) : null, sort: t.sort ?? todayTasks().length }); closeSheet(); toast('Task saved'); };
  el.querySelector('[data-save]').onclick = save;
  el.querySelectorAll('input').forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(); } }));
  const del = el.querySelector('[data-del]');
  if (del) del.onclick = () => { if (!del.dataset.armed) { del.dataset.armed = 1; del.textContent = 'Tap again to remove'; return; } db.remove('day_tasks', id); closeSheet(); toast('Removed'); };
}
export function toggleTask(id) { const t = db.get('day_tasks', id); if (t) db.put('day_tasks', { ...t, status: t.status === 'done' ? 'todo' : 'done' }); }

const box = (done) => `<span style="width:26px;height:26px;border-radius:9px;flex:none;${done ? 'background:#15803D' : 'border:2px solid #CDBE98;box-sizing:border-box'};display:flex;align-items:center;justify-content:center">${done ? icon('check', '#fff', 13, 3.4) : ''}</span>`;

export function homeBody() {
  const now = new Date(), iso = WK.localIso(now), target = WK.dailyTarget(now), today = minsOn(iso), pct = Math.min(1, today / target);
  const t = ST.timer(), active = ST.active(), streak = ST.streak();
  const f = SK.focusSkill(), cur = f && SK.currentStage(f.id);
  const exam = WK.upcomingExams(30)[0];
  const C = 2 * Math.PI * 26;

  // today
  const sugg = WK.todaySuggestions().filter(s => !s.past);
  const next = cur ? SK.topicsOf(cur.id).filter(x => !x.done).slice(0, 3) : [];
  const doneToday = f ? SK.skillTopics(f.id).filter(x => x.done && x.done_at && WK.localIso(new Date(x.done_at)) === iso) : [];
  const tasks = todayTasks();
  const rows = [
    ...sugg.map(s => `<button data-act="wkstudy:${s.minutes}" class="press" style="display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:10px 0">
      <span style="width:26px;height:26px;border-radius:9px;background:linear-gradient(140deg,#F3DD8E,#D4AF37);display:flex;align-items:center;justify-content:center;flex:none">${icon('study', '#10282A', 15, 2.2)}</span>
      <span style="flex:1"><span style="display:block;font-size:14px;font-weight:700">Study ${WK.fmtWeekMin(s.minutes)}</span><span style="display:block;font-size:12px;color:var(--sub)">${s.guess ? 'This evening' : 'Free from ' + WK.clock(s.start)}</span></span><span style="font-size:12px;font-weight:800;color:#0F3D3E">Start</span></button>`),
    ...doneToday.map(x => `<div style="display:flex;align-items:center;gap:12px;padding:10px 0"><button data-act="topic:${x.id}" aria-label="Untick ${esc(x.title)}">${box(true)}</button><span style="flex:1;font-size:14px;font-weight:600;color:#7A7263;text-decoration:line-through">${esc(x.title)}</span></div>`),
    ...next.map(x => `<div style="display:flex;align-items:center;gap:12px;padding:10px 0"><button data-act="topic:${x.id}" aria-label="Tick ${esc(x.title)}">${box(false)}</button><button data-act="hmuse:${x.id}" style="flex:1;text-align:left"><span style="display:block;font-size:14px;font-weight:700">${esc(x.title)}</span><span style="display:block;font-size:12px;color:var(--sub)">${esc(f.name)} · about ${WK.fmtWeekMin(x.est_min || 45)}</span></button></div>`),
    ...tasks.map(x => `<div style="display:flex;align-items:center;gap:12px;padding:10px 0"><button data-act="hmtask:${x.id}" aria-label="${x.status === 'done' ? 'Untick' : 'Tick'} ${esc(x.title)}">${box(x.status === 'done')}</button><button data-act="hmtaskedit:${x.id}" style="flex:1;text-align:left"><span style="display:block;font-size:14px;font-weight:${x.status === 'done' ? 600 : 700};${x.status === 'done' ? 'color:#7A7263;text-decoration:line-through' : ''}">${esc(x.title)}</span>${x.minutes ? `<span style="display:block;font-size:12px;color:var(--sub)">${WK.fmtWeekMin(x.minutes)}</span>` : ''}</button></div>`),
  ].map((r, i) => `<div${i ? ' style="border-top:1px solid #EFE5D0"' : ''}>${r}</div>`).join('');
  const dateLine = `${DAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]}`;
  const todayCard = `<div class="card fade d3" style="padding:14px 14px 6px">
    <div style="display:flex;align-items:center;gap:14px">
      <div style="position:relative;width:64px;height:64px;flex:none"><svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true" style="transform:rotate(-90deg)"><circle cx="32" cy="32" r="26" fill="none" stroke="#EFE5D0" stroke-width="7"/><circle cx="32" cy="32" r="26" fill="none" stroke="#15803D" stroke-width="7" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}" style="transition:stroke-dashoffset 1s"/></svg><div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800">${Math.round(pct * 100)}%</div></div>
      <div style="flex:1;min-width:0"><div style="font-size:11px;font-weight:800;letter-spacing:.12em;color:#8A6A12">TODAY · ${dateLine.toUpperCase()}</div>
        <div style="font-size:18px;font-weight:800;margin-top:2px">${WK.fmtWeekMin(today)} of ${WK.fmtWeekMin(target)}</div>
        <div style="display:flex;gap:6px;margin-top:4px;flex-wrap:wrap"><span class="chip" style="background:#FBE3D3;color:#9A3412">${icon('flame', '#C2410C', 12, 2.4)}${streak ? `${streak} day streak` : 'Start a streak today'}</span>${exam ? `<span class="chip" style="background:#FBEFC8;color:#854D0E">${icon('book', '#A16207', 12, 2.4)}${esc(exam.title)} ${WK.examLabel(exam)}</span>` : ''}</div></div></div>
    <button data-act="hmstart" class="btn btn-teal press" style="width:100%;margin-top:12px;height:50px">${active ? `${icon('study', '#F3DD8E', 18)}${t.since ? 'Back to my session' : 'Resume my session'}` : `▶ Start studying`}</button>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px"><span style="font-size:15px;font-weight:800">Today's plan</span><button data-act="hmtaskadd" class="link">+ Add task</button></div>
    ${rows || '<div class="muted" style="padding:10px 0">Nothing planned. Add a task, or open My Week.</div>'}</div>`;

  // next milestone
  let mile = '';
  if (f && cur) {
    const tp = SK.topicsOf(cur.id), left = tp.filter(x => !x.done).length, idx = SK.stagesOf(f.id).findIndex(g => g.id === cur.id) + 1;
    const need = [left ? `${left} topic${left === 1 ? '' : 's'}` : '', cur.challenge_passed ? '' : 'the challenge'].filter(Boolean).join(' and ');
    mile = `<button data-act="skill:${f.id}" class="hero fade d4 press" style="padding:14px 16px;display:flex;align-items:center;gap:14px;text-align:left;width:100%"><div class="sheen"></div>
      <span style="position:relative;width:48px;height:48px;border-radius:15px;background:rgba(255,255,255,.08);border:1.5px solid rgba(231,198,90,.6);display:flex;align-items:center;justify-content:center;flex:none">${icon('target', '#F3DD8E', 24)}</span>
      <span style="position:relative;flex:1;min-width:0"><span style="display:block;font-size:11px;font-weight:800;letter-spacing:.14em;color:#E7C65A">NEXT MILESTONE</span>
        <span style="display:block;font-size:17px;font-weight:800;color:#FBF3DD;margin-top:2px">${esc(f.name)} · Stage ${idx} ${esc(cur.title)}</span>
        <span style="display:block;font-size:12px;color:#E9D9B8;margin-top:2px">${need ? `${need} left` : 'Stage complete'}</span></span>${icon('chev', '#F3DD8E', 20)}</button>`;
  }

  // this week (Mon–Sun)
  const wd = WK.weekdayOf(now), mon = new Date(now); mon.setHours(0, 0, 0, 0); mon.setDate(now.getDate() - wd);
  const mins = [0, 1, 2, 3, 4, 5, 6].map(i => { const d = new Date(mon); d.setDate(mon.getDate() + i); return minsOn(WK.localIso(d)); });
  const max = Math.max(target, ...mins), wk = mins.reduce((a, b) => a + b, 0), goal = (db.profile() || {}).weekly_goal_min || 300;
  const bars = mins.map((m, i) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px"><div style="height:80px;width:100%;display:flex;align-items:flex-end;justify-content:center"><span style="width:60%;max-width:26px;height:${Math.max(4, Math.round(80 * m / max))}px;border-radius:7px;background:${i === wd ? 'linear-gradient(180deg,#F3DD8E,#D4AF37)' : m ? '#17605F' : '#EFE5D0'};transform-origin:bottom;animation:grow .7s ${300 + i * 50}ms both"></span></div><span style="font-size:11px;font-weight:${i === wd ? 800 : 700};color:${i === wd ? '#0F3D3E' : '#8A8170'}">${'MTWTFSS'[i]}</span></div>`).join('');
  const week = `<div class="card fade d5" style="padding:14px">
    <div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:16px;font-weight:800">This week</span><span class="muted">${WK.fmtWeekMin(wk)} of ${WK.fmtWeekMin(goal)}</span></div>
    <div style="display:flex;gap:4px;margin-top:10px">${bars}</div></div>`;

  const line = `<div class="fade d6" style="position:relative;padding:16px 18px;border-radius:20px;background:linear-gradient(150deg,#FFF8E6,#F6E7BF);border:1px solid #E7C65A;text-align:center">
    <div style="font-size:11px;font-weight:800;letter-spacing:.14em;color:#8A6A12">TODAY'S LINE</div>
    <div class="serif" style="font-size:22px;font-weight:700;line-height:1.25;margin-top:6px;color:#0F3D3E">${esc(todaysLine())}</div></div>`;
  return todayCard + mile + week + line;
}
