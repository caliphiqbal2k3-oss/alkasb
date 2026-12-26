// AL KASB · Skills tab, skill page and their editing sheets (step 2)
import * as db from './db.js';
import { esc, icon, tree, sheet, closeSheet, toast, daysBetween } from './ui.js';

export const ui = { sub: 0, skillId: null };
const todayIso = () => new Date().toISOString().slice(0, 10);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const mon = (d) => d ? MONTHS[Number(d.slice(5, 7)) - 1] : '';
const range = (s) => s.focus_start ? `${mon(s.focus_start)} – ${mon(s.focus_end)}` : 'No dates yet';
const COLORS = [['#15803D', 'Green'], ['#A16207', 'Gold'], ['#C2410C', 'Terracotta'], ['#1D4ED8', 'Blue'], ['#7C3AED', 'Purple'], ['#0F766E', 'Teal']];
const ICONS = ['excel', 'pbi', 'sql', 'flag', 'study'];
const tint = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

// ---------- model ----------
export const skills = () => db.all('skills').filter(s => !s.archived).sort((a, b) => (a.focus_start || '9999').localeCompare(b.focus_start || '9999') || a.sort - b.sort);
export const stagesOf = (id) => db.all('stages').filter(s => s.skill_id === id).sort((a, b) => a.sort - b.sort);
export const topicsOf = (stageId) => db.all('topics').filter(t => t.stage_id === stageId).sort((a, b) => a.sort - b.sort);
export const skillTopics = (id) => db.all('topics').filter(t => t.skill_id === id);
export function pctOf(id) { const t = skillTopics(id); return t.length ? Math.round(100 * t.filter(x => x.done).length / t.length) : 0; }
export function stageDone(st) { const t = topicsOf(st.id); return t.length > 0 && t.every(x => x.done) && st.challenge_passed; }
export function currentStage(id) { const st = stagesOf(id); return st.find(s => !stageDone(s)) || st.at(-1) || null; }
export function statusOf(s) {
  const t = todayIso(), pct = pctOf(s.id);
  if (pct === 100) return ['Done', '#DDF3E2', '#166534'];
  if (s.focus_start && s.focus_start <= t && (!s.focus_end || s.focus_end >= t)) return ['In progress', '#DDF3E2', '#166534'];
  if (s.focus_end && s.focus_end < t) return ['Review', '#FBE3D3', '#9A3412'];
  const next = skills().find(x => x.focus_start && x.focus_start > t);
  if (next && next.id === s.id) return ['Next', '#FBEFC8', '#854D0E'];
  return ['Later', '#EFE5D0', '#5B5547'];
}
export function focusSkill() {
  const t = todayIso(), all = skills();
  return all.find(s => s.focus_start && s.focus_start <= t && (!s.focus_end || s.focus_end >= t))
    || all.find(s => s.focus_start && s.focus_start > t) || all[0] || null;
}
export function skillsScore() {
  const t = db.all('topics').filter(x => skills().some(s => s.id === x.skill_id));
  return t.length ? t.filter(x => x.done).length / t.length : 0;
}

function tile(s, size = 46, r = 14) {
  const c = s.color || '#15803D';
  return `<span style="width:${size}px;height:${size}px;border-radius:${r}px;background:${tint(c, .14)};display:flex;align-items:center;justify-content:center;flex:none">${icon(s.icon || 'excel', c, Math.round(size * .5), 2.1)}</span>`;
}
const chip = ([t, bg, fg]) => `<span class="chip" style="background:${bg};color:${fg}">${t}</span>`;

// ---------- Skills tab ----------
function journeyCard() {
  const f = focusSkill(), all = skills(), p = db.profile() || {};
  if (!f) return '';
  const pct = pctOf(f.id), cur = currentStage(f.id), t = todayIso();
  const startsIn = f.focus_start && f.focus_start > t ? daysBetween(t, f.focus_start) : 0;
  const nodes = all.slice(0, 3).map(s => ({ s, name: s.name, d: range(s), cur: s.id === f.id, ic: s.icon || 'excel' }))
    .concat([{ name: 'Job-ready', d: `${mon(p.ready_by || '2027-09-01')} ${String(p.ready_by || '2027').slice(0, 4)}`, ic: 'flag' }]);
  const tl = nodes.map(n => `<div style="position:relative;display:flex;flex-direction:column;align-items:center;width:72px">
    <span class="${n.cur ? 'breathe' : ''}" style="width:50px;height:50px;border-radius:16px;background:linear-gradient(160deg,#17605F,#0B3233);border:${n.cur ? '2px solid #F3DD8E' : '1.5px solid rgba(231,198,90,.6)'};display:flex;align-items:center;justify-content:center;${n.cur ? 'box-shadow:0 0 16px rgba(231,198,90,.6)' : ''}">${icon(n.ic, n.cur ? '#F3DD8E' : '#E7C65A', 24, 2)}</span>
    <span style="width:${n.cur ? 12 : 10}px;height:${n.cur ? 12 : 10}px;border-radius:50%;margin-top:-6px;background:${n.cur ? '#F3DD8E' : '#0F3D3E'};border:2px solid ${n.cur ? '#FFF4C8' : '#E7C65A'}"></span>
    <span style="font-size:13px;font-weight:800;margin-top:6px;color:${n.cur ? '#F3DD8E' : '#fff'};white-space:nowrap">${esc(n.name)}</span>
    <span style="font-size:11px;color:#E9D9B8;white-space:nowrap">${esc(n.d)}</span></div>`).join('');
  return `<div class="hero fade d2"><div class="sheen"></div>
  <div style="position:relative;height:150px">
    <img src="img/sunset.jpg" alt="" style="position:absolute;right:0;top:0;width:66%;height:100%;object-fit:cover;object-position:75% 62%;-webkit-mask-image:linear-gradient(90deg,transparent,#000 40%);mask-image:linear-gradient(90deg,transparent,#000 40%)">
    <div style="position:absolute;left:0;right:0;bottom:0;height:40px;background:linear-gradient(0deg,#0F3D3E,transparent)"></div>
    <div style="position:relative;padding:18px 16px 0;max-width:230px">
      <div style="font-size:10.5px;font-weight:800;letter-spacing:.2em;color:#E7C65A">YOUR 2027 ROADMAP</div>
      <div class="serif" style="font-size:34px;font-weight:700;line-height:1.05;margin-top:4px;color:#FBF3DD;text-shadow:0 2px 10px rgba(0,0,0,.35)">Skills Journey</div>
      <div style="font-size:12px;color:#E9D9B8;margin-top:6px;line-height:1.35">One focus at a time,<br>toward a job-ready you.</div></div></div>
  <button data-act="skill:${f.id}" class="press" style="position:relative;display:block;width:calc(100% - 24px);margin:0 12px;text-align:left;padding:12px 14px;border-radius:20px;background:rgba(255,255,255,.06);border:1px solid rgba(231,198,90,.6);color:#fff">
    <div style="display:flex;align-items:center;gap:12px">
      <span style="width:52px;height:52px;border-radius:16px;background:linear-gradient(160deg,${tint(f.color || '#15803D', .55)},#0C3B27);border:1px solid rgba(255,255,255,.25);display:flex;align-items:center;justify-content:center;flex:none">${icon(f.icon || 'excel', '#F3F7EC', 26, 2)}</span>
      <span style="width:1px;height:42px;background:rgba(231,198,90,.4)"></span>
      <div style="flex:1;min-width:0"><div style="font-size:10px;font-weight:800;letter-spacing:.18em;color:#E7C65A">${startsIn ? `STARTS IN ${startsIn} DAY${startsIn === 1 ? '' : 'S'}` : 'CURRENT FOCUS'}</div>
        <div class="serif" style="font-size:28px;font-weight:700;line-height:1;margin-top:2px;color:#FBF3DD">${esc(f.name)}</div>
        <div style="font-size:11.5px;color:#E9D9B8;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(range(f))}${cur ? ' · ' + esc(cur.title) : ''}</div></div>
      <span class="serif" style="font-size:30px;font-weight:700;color:#F3DD8E;align-self:flex-start">${pct}%</span></div>
    <div style="margin-top:10px;height:8px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden"><i style="display:block;width:${Math.max(pct, 2)}%;height:100%;border-radius:99px;background:linear-gradient(90deg,#FFF0B3,#D4AF37);transform-origin:left;animation:grow .9s .45s both"></i></div></button>
  <div style="position:relative;display:flex;justify-content:space-between;padding:16px 6px 22px">
    <div style="position:absolute;left:42px;right:42px;top:66px;height:2px;background:rgba(231,198,90,.5)"></div>${tl}</div></div>`;
}

function skillCard(s, i) {
  const pct = pctOf(s.id), st = statusOf(s), stages = stagesOf(s.id), cur = currentStage(s.id), t = todayIso();
  const opens = s.focus_start && s.focus_start > t ? daysBetween(t, s.focus_start) : 0;
  const dots = stages.map(g => { const done = stageDone(g), isCur = cur && g.id === cur.id;
    return `<span style="flex:1;height:6px;border-radius:99px;background:${done ? s.color : isCur ? `linear-gradient(90deg,${s.color} ${Math.round(100 * topicsOf(g.id).filter(x => x.done).length / Math.max(1, topicsOf(g.id).length))}%,#EFE5D0 0)` : '#EFE5D0'}"></span>`; }).join('');
  return `<button data-act="skill:${s.id}" class="card fade press" style="animation-delay:${180 + i * 80}ms;padding:14px;display:flex;flex-direction:column;gap:10px;width:100%;text-align:left">
    <div style="display:flex;align-items:center;gap:12px;width:100%">${tile(s)}<div style="flex:1;min-width:0"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span style="font-size:17px;font-weight:800">${esc(s.name)}</span>${chip(st)}</div>
      <div style="font-size:12px;color:var(--sub);margin-top:2px">${opens ? `Opens in ${opens} day${opens === 1 ? '' : 's'} · ` : (cur ? esc(cur.title) + ' · ' : '')}${esc(range(s))}</div></div>
      <div class="serif" style="font-size:26px;font-weight:700;color:${s.color}">${pct}%</div></div>
    <div style="display:flex;gap:5px;width:100%">${dots}</div>
    ${s.why ? `<div style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:#6B5410"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#B8901C" stroke-width="2" aria-hidden="true"><path d="M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z"/></svg>${esc(s.why)}</div>` : ''}</button>`;
}

function seg(items, cur, act) {
  const n = items.length;
  return `<div class="fade d1" style="position:relative;display:flex;padding:4px;border-radius:16px;background:rgba(239,229,208,.92);border:1px solid #E5D6B3">
    <span aria-hidden="true" style="position:absolute;top:4px;bottom:4px;width:calc((100% - 8px) / ${n});left:calc(4px + (100% - 8px) * ${cur / n});border-radius:12px;background:linear-gradient(140deg,#0F3D3E,#17605F);box-shadow:0 4px 10px rgba(15,61,62,.3);transition:left .45s cubic-bezier(.34,1.3,.5,1)"></span>
    ${items.map((t, i) => `<button data-act="${act}:${i}" style="position:relative;flex:1;height:38px;font-size:13px;font-weight:800;color:${i === cur ? '#F3DD8E' : '#5B5547'}">${t}</button>`).join('')}</div>`;
}

export function skillsBody() {
  const all = skills();
  const list = all.map(skillCard).join('');
  const grid = `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">
    ${all.map((s, i) => `<button data-act="skill:${s.id}" class="card fade press" style="animation-delay:${120 + i * 70}ms;padding:14px;display:flex;flex-direction:column;gap:10px;text-align:left">${tile(s, 44)}<div style="font-size:16px;font-weight:800">${esc(s.name)}</div>
      <div style="font-size:12px;color:var(--sub);margin-top:-6px">${skillTopics(s.id).filter(x => x.done).length} of ${skillTopics(s.id).length} topics</div>
      <div class="bar" style="height:6px"><i style="width:${pctOf(s.id)}%;background:${s.color}"></i></div></button>`).join('')}
    <button data-act="skill-add" class="btn-line fade press" style="border-radius:20px;font-size:14px;font-weight:800;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:130px">${icon('plus', '#0F3D3E', 22, 2.6)}Add a skill</button></div>`;
  if (!all.length) return `<div class="card soon fade"><b>Setting up your roadmap…</b><div class="muted">Your starter skills appear as soon as the app is online.</div></div>`;
  return `${seg(['Roadmap', 'My skills'], ui.sub, 'sksub')}
    ${ui.sub === 0 ? `<div style="display:flex;flex-direction:column;gap:12px">${journeyCard()}${list}</div>` : grid}`;
}

// ---------- skill page ----------
function journeyPath(s) {
  const st = stagesOf(s.id); if (!st.length) return '';
  const cur = currentStage(s.id), gap = 86, H = 40 + (st.length - 1) * gap + 50;
  const pts = st.map((g, i) => [i % 2 ? 250 : 60, 34 + i * gap]);
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; d += ` C${x0 + (x1 - x0) * .9} ${y0}, ${x1} ${y0 + (y1 - y0) * .2}, ${x1} ${(y0 + y1) / 2} S${x1 + (x0 - x1) * .1} ${y1}, ${x1} ${y1}`; }
  const ci = Math.max(0, st.findIndex(g => cur && g.id === cur.id));
  const done = pts.slice(0, ci + 1);
  let dd = `M${done[0][0]} ${done[0][1]}`;
  for (let i = 1; i < done.length; i++) { const [x0, y0] = done[i - 1], [x1, y1] = done[i]; dd += ` C${x0 + (x1 - x0) * .9} ${y0}, ${x1} ${y0 + (y1 - y0) * .2}, ${x1} ${(y0 + y1) / 2} S${x1 + (x0 - x1) * .1} ${y1}, ${x1} ${y1}`; }
  const nodes = st.map((g, i) => {
    const [x, y] = pts[i], isDone = stageDone(g), isCur = cur && g.id === cur.id, side = i % 2 ? 'l' : 'r';
    const n = isDone ? `<span style="width:40px;height:40px;border-radius:50%;background:#15803D;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 14px rgba(21,128,61,.35);border:3px solid #fff">${icon('check', '#fff', 18, 3)}</span>`
      : isCur ? `<span class="breathe" style="width:52px;height:52px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#17605F,#0B3233);display:flex;align-items:center;justify-content:center;border:3px solid #E7C65A;box-shadow:0 0 0 7px rgba(231,198,90,.25)">${tree(2, 44)}</span>`
      : `<span style="width:40px;height:40px;border-radius:50%;background:#EFE5D0;display:flex;align-items:center;justify-content:center;border:3px solid #fff">${icon('lock', '#9A8F78', 16)}</span>`;
    const r = isCur ? 26 : 20;
    const tp = topicsOf(g.id), dn = tp.filter(x => x.done).length;
    return `<button data-act="stage-edit:${g.id}" aria-label="Stage ${i + 1}: ${esc(g.title)}" style="position:absolute;left:calc(${x / 3.1}% - ${r}px);top:${y - r}px">${n}
      <span style="position:absolute;${side === 'r' ? 'left' : 'right'}:${r * 2 + 10}px;top:0;width:max-content;max-width:170px;text-align:${side === 'r' ? 'left' : 'right'};background:rgba(251,244,228,.92);padding:3px 8px;border-radius:10px;box-shadow:0 2px 8px rgba(16,40,42,.06)">
      <span style="display:block;font-size:11px;font-weight:800;letter-spacing:.08em;color:#8A6A12">STAGE ${i + 1}</span>
      <span style="display:block;font-size:15px;font-weight:800;color:${isDone || isCur ? '#10282A' : '#7A7263'}">${esc(g.title)}</span>
      <span style="display:block;font-size:12px;color:#5B5547;white-space:nowrap">${dn}/${tp.length} topics${isCur ? ' · <b style="color:#8A6A12">you’re here</b>' : ''}</span></span></button>`;
  }).join('');
  return `<div class="fade d2" style="position:relative;height:${H}px;border-radius:22px;background:linear-gradient(180deg,#FBF4E4,#F3E6C6);border:1px solid #EADFC9;overflow:hidden">
    <svg aria-hidden="true" viewBox="0 0 310 ${H}" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%"><path d="${d}" fill="none" stroke="#E5D6B3" stroke-width="14" stroke-linecap="round" vector-effect="non-scaling-stroke"/><path d="${d}" fill="none" stroke="#D4AF37" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round" vector-effect="non-scaling-stroke"/>${ci > 0 ? `<path d="${dd}" fill="none" stroke="#15803D" stroke-width="6" stroke-linecap="round" vector-effect="non-scaling-stroke"/>` : ''}</svg>
    ${nodes}</div>`;
}

export function skillBody() {
  const s = db.get('skills', ui.skillId);
  if (!s) return `<div class="card soon"><b>This skill was removed.</b><button class="link" data-act="go:skills">Back to Skills</button></div>`;
  const pct = pctOf(s.id), cur = currentStage(s.id), tp = skillTopics(s.id);
  const hours = Math.round(db.all('sessions').filter(x => x.skill_id === s.id).reduce((a, b) => a + (b.minutes || 0), 0) / 6) / 10;
  const C = 2 * Math.PI * 32;
  let stageCard = '';
  if (cur) {
    const topics = topicsOf(cur.id), dn = topics.filter(x => x.done).length, ci = stagesOf(s.id).findIndex(g => g.id === cur.id) + 1;
    const rows = topics.map(t => `<div style="display:flex;align-items:center;gap:12px;min-height:46px">
      <button data-act="topic:${t.id}" aria-label="${t.done ? 'Untick' : 'Tick'} ${esc(t.title)}" style="width:28px;height:28px;border-radius:9px;background:${t.done ? '#15803D' : 'transparent'};border:2px solid ${t.done ? '#15803D' : '#CDBE98'};display:flex;align-items:center;justify-content:center;flex:none">${t.done ? icon('check', '#fff', 14, 3.4) : ''}</button>
      <button data-act="topic-edit:${t.id}" style="flex:1;text-align:left;font-size:14px;font-weight:600;color:${t.done ? '#7A7263' : '#10282A'};text-decoration:${t.done ? 'line-through' : 'none'}">${esc(t.title)}</button></div>`).join('');
    stageCard = `<div class="card fade d3" style="padding:14px 14px 8px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px"><span style="font-size:16px;font-weight:800">Stage ${ci} · ${esc(cur.title)}</span><span style="font-size:13px;font-weight:800;color:#15803D">${dn} / ${topics.length}</span></div>
      ${rows || '<div class="muted" style="padding:8px 0">No topics yet.</div>'}
      <button data-act="topic-add:${cur.id}" class="link" style="margin:8px 0 6px">+ Add a topic</button></div>
    <div class="fade d4" style="position:relative;border-radius:20px;padding:16px;background:linear-gradient(150deg,#FFF8E6,#F6E7BF);border:2px solid #E7C65A">
      <div style="font-size:12px;font-weight:800;letter-spacing:.1em;color:#8A6A12">STAGE CHALLENGE</div>
      <div style="font-size:15px;font-weight:700;line-height:1.45;margin-top:8px">Done when ${esc((cur.done_when || 'you can use this stage without help.').replace(/^you/i, 'you'))}</div>
      ${cur.challenge_passed
        ? `<div style="margin-top:12px;display:flex;align-items:center;gap:10px;background:#DDF3E2;border-radius:14px;padding:10px 12px;font-size:13px;font-weight:700;color:#166534">${icon('check', '#15803D', 18, 3)}Challenge passed.${dn < topics.length ? ' Tick the remaining topics to finish this stage.' : ''}<button data-act="challenge:${cur.id}" class="link" style="margin-left:auto;color:#166534">Undo</button></div>`
        : `<button data-act="challenge:${cur.id}" class="btn btn-teal press" style="margin-top:12px;width:100%;height:48px">I can do this ✓</button>`}</div>`;
  }
  const res = db.all('resources').filter(r => r.skill_id === s.id);
  const resRows = res.map((r, i) => `<div style="display:flex;align-items:center;gap:12px;padding:10px 0;${i ? 'border-top:1px solid #EFE5D0' : ''}">
    <a href="${esc(r.url || '#')}" target="_blank" rel="noopener" style="display:flex;align-items:center;gap:12px;flex:1;min-width:0;color:inherit;text-decoration:none">
      <span style="width:64px;height:44px;border-radius:12px;background:linear-gradient(135deg,${r.kind === 'video' ? '#C2410C' : r.kind === 'practice' ? '#15803D' : '#0F3D3E'},#1F1A17);display:flex;align-items:center;justify-content:center;flex:none;position:relative">${r.kind === 'video' ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>' : icon(r.kind === 'practice' ? 'check' : 'doc', '#F3DD8E', 18)}${r.duration ? `<span style="position:absolute;right:3px;bottom:2px;font-size:9px;font-weight:800;color:#fff;background:rgba(0,0,0,.45);padding:1px 4px;border-radius:4px">${esc(r.duration)}</span>` : ''}</span>
      <span style="flex:1;min-width:0"><span style="display:block;font-size:14px;font-weight:700">${esc(r.title)}</span><span style="display:block;font-size:12px;color:var(--sub)">${esc(r.source || '')} · ${esc(r.kind || '')}</span></span></a>
    <button data-act="res-edit:${r.id}" aria-label="Edit ${esc(r.title)}" style="width:36px;height:36px;display:flex;align-items:center;justify-content:center">${icon('dots', '#9A8F78', 18)}</button></div>`).join('');
  return `<div class="hero fade d1" style="padding:16px;display:flex;align-items:center;gap:16px"><div class="sheen"></div>
    <div style="position:relative;width:78px;height:78px;flex:none"><svg width="78" height="78" viewBox="0 0 78 78" aria-hidden="true" style="transform:rotate(-90deg)"><circle cx="39" cy="39" r="32" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="8"/><circle cx="39" cy="39" r="32" fill="none" stroke="#D4AF37" stroke-width="8" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct / 100)}" style="transition:stroke-dashoffset 1s"/></svg><div class="serif" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700">${pct}%</div></div>
    <div style="position:relative;flex:1;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;text-align:center">
      <div><div style="font-size:19px;font-weight:800;color:#F3DD8E">${hours}h</div><div style="font-size:11px;color:#E9D9B8">studied</div></div>
      <div><div style="font-size:19px;font-weight:800;color:#F3DD8E">${tp.filter(x => x.done).length}/${tp.length}</div><div style="font-size:11px;color:#E9D9B8">topics</div></div>
      <div><div style="font-size:19px;font-weight:800;color:#F3DD8E">${esc(s.level || 'Beginner').slice(0, 9)}</div><div style="font-size:11px;color:#E9D9B8">→ ${esc(s.target || 'Job-ready')}</div></div></div></div>
    ${journeyPath(s)}
    <button data-act="stage-add:${s.id}" class="link fade d2" style="align-self:center">+ Add a stage</button>
    ${stageCard}
    <div class="card fade d5" style="padding:12px 14px 6px"><div style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:16px;font-weight:800">Resources</span><button data-act="res-add:${s.id}" class="link">+ Add</button></div>${resRows || '<div class="muted" style="padding:10px 0">No resources yet.</div>'}</div>`;
}

// ---------- sheets ----------
function field(label, name, value = '', type = 'text', extra = '') { return `<label class="field">${label}<input name="${name}" type="${type}" value="${esc(value ?? '')}" ${extra}></label>`; }
function form(el) { const o = {}; el.querySelectorAll('[name]').forEach(i => o[i.name] = i.type === 'checkbox' ? i.checked : i.value.trim()); return o; }
function enterSaves(el) { el.querySelectorAll('input').forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); el.querySelector('[data-save]')?.click(); } })); }
function confirmBtn(btn, text, fn) { btn.addEventListener('click', () => { if (btn.dataset.armed) fn(); else { btn.dataset.armed = 1; btn.textContent = text; setTimeout(() => { delete btn.dataset.armed; }, 4000); } }); }

export function editSkill(id) {
  const s = id ? db.get('skills', id) : { color: '#1D4ED8', icon: 'study', level: 'Beginner', target: 'Job-ready' };
  const { el } = sheet(`<div style="font-size:20px;font-weight:800">${id ? 'Edit skill' : 'Add a skill'}</div>
    ${field('Name', 'name', s.name, 'text', 'placeholder="e.g. Presentation skills"')}
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">${field('Focus from', 'focus_start', s.focus_start, 'date')}${field('Until', 'focus_end', s.focus_end, 'date')}</div>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">${field('Level now', 'level', s.level)}${field('Target', 'target', s.target)}</div>
    ${field('Why it matters', 'why', s.why, 'text', 'placeholder="One line"')}
    <div class="field">Colour<div style="display:flex;gap:10px;flex-wrap:wrap">${COLORS.map(([c, n]) => `<button type="button" data-color="${c}" aria-label="${n}" style="width:40px;height:40px;border-radius:50%;background:${c};border:3px solid ${c === s.color ? '#10282A' : '#fff'};box-shadow:0 0 0 1px #E5D6B3"></button>`).join('')}</div></div>
    <div class="field">Icon<div style="display:flex;gap:10px">${ICONS.map(k => `<button type="button" data-icon="${k}" aria-label="${k}" style="width:44px;height:44px;border-radius:13px;background:#fff;border:2px solid ${k === s.icon ? '#0F3D3E' : '#E5D6B3'};display:flex;align-items:center;justify-content:center">${icon(k, '#0F3D3E', 22)}</button>`).join('')}</div></div>
    <button class="btn btn-teal press" data-save>Save</button>
    ${id ? '<button class="btn press" style="border:1.5px solid #E5D6B3;color:#B42318" data-del>Remove this skill</button>' : ''}`, { label: id ? 'Edit skill' : 'Add skill' });
  let color = s.color, ic = s.icon;
  el.querySelectorAll('[data-color]').forEach(b => b.onclick = () => { color = b.dataset.color; el.querySelectorAll('[data-color]').forEach(x => x.style.borderColor = x === b ? '#10282A' : '#fff'); });
  el.querySelectorAll('[data-icon]').forEach(b => b.onclick = () => { ic = b.dataset.icon; el.querySelectorAll('[data-icon]').forEach(x => x.style.borderColor = x === b ? '#0F3D3E' : '#E5D6B3'); });
  enterSaves(el);
  el.querySelector('[data-save]').onclick = () => {
    const f = form(el);
    if (!f.name) { toast('Give the skill a name'); return; }
    if (f.focus_start && f.focus_end && f.focus_end < f.focus_start) { toast('"Until" must be after "Focus from"'); return; }
    const nid = db.put('skills', { ...s, ...f, focus_start: f.focus_start || null, focus_end: f.focus_end || null, color, icon: ic, sort: s.sort ?? skills().length });
    if (!id) db.put('stages', { skill_id: nid, title: 'Basics', done_when: 'you can use the basics without help.', sort: 0 });
    closeSheet(); toast(id ? 'Skill saved' : 'Skill added');
  };
  const del = el.querySelector('[data-del]');
  if (del) confirmBtn(del, 'Tap again to remove it', () => { db.put('skills', { ...s, archived: true }); closeSheet(); toast('Skill removed'); window.AK.go('skills', 'back'); });
}

export function editStage(id, skillId) {
  const g = id ? db.get('stages', id) : { skill_id: skillId, sort: stagesOf(skillId).length };
  const { el } = sheet(`<div style="font-size:20px;font-weight:800">${id ? 'Edit stage' : 'Add a stage'}</div>
    ${field('Stage name', 'title', g.title, 'text', 'placeholder="e.g. Advanced"')}
    <label class="field">Done when…<textarea name="done_when" rows="2" placeholder="you can … without help.">${esc(g.done_when || '')}</textarea></label>
    <button class="btn btn-teal press" data-save>Save</button>
    ${id ? '<button class="btn press" style="border:1.5px solid #E5D6B3;color:#B42318" data-del>Remove this stage</button>' : ''}`, { label: 'Stage' });
  enterSaves(el);
  el.querySelector('[data-save]').onclick = () => { const f = form(el); if (!f.title) { toast('Give the stage a name'); return; } db.put('stages', { ...g, ...f }); closeSheet(); toast('Stage saved'); };
  const del = el.querySelector('[data-del]');
  if (del) confirmBtn(del, 'Tap again: its topics go too', () => { topicsOf(id).forEach(t => db.remove('topics', t.id)); db.remove('stages', id); closeSheet(); toast('Stage removed'); });
}

export function editTopic(id, stageId) {
  const t = id ? db.get('topics', id) : (() => { const st = db.get('stages', stageId); return { stage_id: stageId, skill_id: st.skill_id, sort: topicsOf(stageId).length, est_min: 45 }; })();
  const { el } = sheet(`<div style="font-size:20px;font-weight:800">${id ? 'Edit topic' : 'Add a topic'}</div>
    ${field('Topic', 'title', t.title, 'text', 'placeholder="e.g. Pivot tables"')}
    ${field('Usual study time (minutes)', 'est_min', t.est_min, 'number', 'inputmode="numeric" min="5" max="240"')}
    <button class="btn btn-teal press" data-save>Save</button>
    ${id ? '<button class="btn press" style="border:1.5px solid #E5D6B3;color:#B42318" data-del>Remove this topic</button>' : ''}`, { label: 'Topic' });
  enterSaves(el);
  el.querySelector('[data-save]').onclick = () => { const f = form(el); if (!f.title) { toast('Type the topic'); return; } db.put('topics', { ...t, title: f.title, est_min: Math.min(240, Math.max(5, Number(f.est_min) || 45)) }); closeSheet(); toast('Topic saved'); };
  const del = el.querySelector('[data-del]');
  if (del) confirmBtn(del, 'Tap again to remove', () => { db.remove('topics', id); closeSheet(); toast('Topic removed'); });
}

export function editResource(id, skillId) {
  const r = id ? db.get('resources', id) : { skill_id: skillId, kind: 'video' };
  const { el } = sheet(`<div style="font-size:20px;font-weight:800">${id ? 'Edit resource' : 'Add a resource'}</div>
    ${field('Title', 'title', r.title, 'text', 'placeholder="e.g. XLOOKUP explained"')}
    ${field('From', 'source', r.source, 'text', 'placeholder="e.g. Leila Gharani"')}
    ${field('Link', 'url', r.url, 'url', 'inputmode="url" placeholder="https://"')}
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
      <label class="field">Type<select name="kind">${['video', 'article', 'practice'].map(k => `<option ${k === r.kind ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
      ${field('Length', 'duration', r.duration, 'text', 'placeholder="18 min"')}</div>
    <button class="btn btn-teal press" data-save>Save</button>
    ${id ? '<button class="btn press" style="border:1.5px solid #E5D6B3;color:#B42318" data-del>Remove</button>' : ''}`, { label: 'Resource' });
  enterSaves(el);
  el.querySelector('[data-save]').onclick = () => {
    const f = form(el);
    if (!f.title) { toast('Give it a title'); return; }
    if (f.url && !/^https?:\/\//i.test(f.url)) f.url = 'https://' + f.url;
    db.put('resources', { ...r, ...f }); closeSheet(); toast('Resource saved');
  };
  const del = el.querySelector('[data-del]');
  if (del) confirmBtn(del, 'Tap again to remove', () => { db.remove('resources', id); closeSheet(); toast('Removed'); });
}

export function toggleTopic(id) {
  const t = db.get('topics', id); if (!t) return;
  db.put('topics', { ...t, done: !t.done, done_at: t.done ? null : new Date().toISOString() });
  if (!t.done) toast('Topic done · your tree grew');
}
export function toggleChallenge(id) {
  const g = db.get('stages', id); if (!g) return;
  db.put('stages', { ...g, challenge_passed: !g.challenge_passed });
  if (!g.challenge_passed) toast('Challenge passed');
}
