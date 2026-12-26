// AL KASB · Progress: the tree, readiness breakdown, study charts, records, recent learnings (step 7)
import * as db from './db.js';
import { esc, icon, tree, STAGES, stageOf } from './ui.js';
import * as SK from './skills.js';
import * as ST from './study.js';
import * as WK from './week.js';
import { weights, parts, readiness } from './score.js';

const THRESH = [0, 10, 25, 45, 65, 85, 101];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fm = (m) => ST.fmtMin(m);

function treeHero() {
  const pct = readiness(), st = stageOf(pct), next = THRESH[st];
  return `<div class="hero fade d1" style="padding:18px 16px 16px;display:flex;align-items:center;gap:14px"><div class="sheen"></div>
    <div style="position:relative;width:150px;height:150px;flex:none;border-radius:50%;background:radial-gradient(circle at 50% 60%,rgba(243,221,142,.28),rgba(15,61,62,0) 70%);display:flex;align-items:flex-end;justify-content:center">${tree(st, 140, false)}</div>
    <div style="position:relative;flex:1;min-width:0"><div style="font-size:11px;font-weight:800;letter-spacing:.14em;color:#E7C65A">STAGE ${st} OF 6</div>
      <div class="serif" style="font-size:34px;font-weight:700;line-height:1;margin-top:4px;color:#FBF3DD">${STAGES[st - 1]}</div>
      <div style="display:flex;align-items:baseline;gap:6px;margin-top:8px"><span class="serif" style="font-size:40px;font-weight:700;color:#F3DD8E;line-height:1">${pct}%</span><span style="font-size:12px;color:#E9D9B8">job-ready</span></div>
      <div style="font-size:12px;color:#E9D9B8;margin-top:6px;line-height:1.35">${st < 6 ? `${next - pct}% more to reach ${STAGES[st]}` : 'Full fruit · you are job-ready'}</div></div></div>`;
}

function breakdown() {
  const w = weights(), p = parts();
  const rows = [['skills', 'Skills', 'Topics ticked across your roadmap', 'skills'], ['projects', 'Projects', 'Idea → Doing → Done → Posted', 'port'], ['cert', 'Certificate', 'How ready you are, or passed', 'medal'], ['career', 'Career', 'CV, LinkedIn and job search steps', 'target']];
  return `<div class="card fade d2" style="padding:14px">
    <div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:16px;font-weight:800">What makes your readiness</span><span class="muted">points</span></div>
    ${rows.map(([k, n, d, ic]) => { const got = Math.round(w[k] * p[k] * 10) / 10;
      return `<div style="display:flex;align-items:center;gap:12px;margin-top:12px"><span style="width:38px;height:38px;border-radius:12px;background:#F1E7CF;display:flex;align-items:center;justify-content:center;flex:none">${icon(ic, '#8A6A12', 19)}</span>
        <div style="flex:1;min-width:0"><div style="display:flex;justify-content:space-between;gap:8px"><span style="font-size:14px;font-weight:800">${n}</span><span style="font-size:13px;font-weight:800;color:#0F3D3E;white-space:nowrap">${got} / ${w[k]}</span></div>
          <div style="font-size:11.5px;color:var(--sub)">${d}</div><div class="bar" style="height:6px;margin-top:6px"><i style="display:block;height:100%;width:${Math.round(p[k] * 100)}%;background:linear-gradient(90deg,#17605F,#0F3D3E);transform-origin:left;animation:grow .8s .3s both"></i></div></div></div>`; }).join('')}</div>`;
}

function mondayOf(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - WK.weekdayOf(x)); return x; }
function weeklyChart() {
  const list = ST.sessions(), mon = mondayOf(new Date()), goal = (db.profile() || {}).weekly_goal_min || 300;
  const weeks = Array.from({ length: 8 }, (_, i) => { const s = new Date(mon); s.setDate(s.getDate() - 7 * (7 - i)); const e = new Date(s); e.setDate(e.getDate() + 7);
    return { s, m: list.filter(x => { const t = new Date(x.started_at); return t >= s && t < e; }).reduce((a, b) => a + (b.minutes || 0), 0) }; });
  const max = Math.max(goal, ...weeks.map(w => w.m)), H = 110, gy = H - Math.round(H * goal / max);
  return `<div class="card fade d3" style="padding:14px">
    <div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:16px;font-weight:800">Study time · 8 weeks</span><span class="muted">goal ${fm(goal)} a week</span></div>
    <div style="position:relative;margin-top:14px;height:${H}px"><div style="position:absolute;left:0;right:0;top:${gy}px;border-top:2px dashed #E0C56A"></div>
      <div style="position:absolute;inset:0;display:flex;gap:6px;align-items:flex-end">${weeks.map((w, i) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%">
        ${w.m ? `<span style="font-size:10px;font-weight:800;color:#0F3D3E;margin-bottom:3px">${w.m >= 60 ? Math.round(w.m / 6) / 10 + 'h' : w.m + 'm'}</span>` : ''}
        <span style="width:100%;max-width:28px;height:${Math.max(4, Math.round((H - 16) * w.m / max))}px;border-radius:8px 8px 4px 4px;background:${i === 7 ? 'linear-gradient(180deg,#F3DD8E,#D4AF37)' : w.m >= goal ? '#15803D' : '#17605F'};${w.m ? '' : 'background:#EFE5D0;'}transform-origin:bottom;animation:grow .7s ${250 + i * 50}ms both"></span></div>`).join('')}</div></div>
    <div style="display:flex;gap:6px;margin-top:6px">${weeks.map((w, i) => `<span style="flex:1;text-align:center;font-size:9.5px;font-weight:700;white-space:nowrap;color:${i === 7 ? '#0F3D3E' : '#8A8170'}">${i === 7 ? 'Now' : w.s.getDate() + ' ' + MONTHS[w.s.getMonth()]}</span>`).join('')}</div></div>`;
}

function heatmap() {
  const byDay = {}; ST.sessions().forEach(x => { const k = WK.localIso(new Date(x.started_at)); byDay[k] = (byDay[k] || 0) + (x.minutes || 0); });
  const start = mondayOf(new Date()); start.setDate(start.getDate() - 7 * 11);
  const today = WK.localIso(), cols = [];
  for (let w = 0; w < 12; w++) { const c = []; for (let d = 0; d < 7; d++) { const x = new Date(start); x.setDate(start.getDate() + w * 7 + d); const k = WK.localIso(x); c.push({ k, m: byDay[k] || 0, future: k > today }); } cols.push(c); }
  const col = (m) => m >= 90 ? '#0F3D3E' : m >= 45 ? '#17605F' : m >= 20 ? '#5E9C8F' : m > 0 ? '#A9CFC2' : '#EFE5D0';
  const days = Object.keys(byDay).length;
  return `<div class="card fade d4" style="padding:14px">
    <div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:16px;font-weight:800">Study days · 12 weeks</span><span class="muted">${days} day${days === 1 ? '' : 's'} studied</span></div>
    <div style="display:flex;gap:4px;margin-top:12px"><div style="display:grid;grid-template-rows:repeat(7,1fr);gap:4px;font-size:9.5px;font-weight:700;color:#8A8170;padding-right:2px">${'MTWTFSS'.split('').map((d, i) => `<span style="line-height:1;display:flex;align-items:center;${i % 2 ? 'visibility:hidden' : ''}">${d}</span>`).join('')}</div>
      ${cols.map(c => `<div style="flex:1;display:grid;grid-template-rows:repeat(7,1fr);gap:4px">${c.map(x => `<span title="${x.k}: ${x.m} min" style="aspect-ratio:1;border-radius:4px;background:${x.future ? 'transparent' : col(x.m)};${x.k === today ? 'outline:2px solid #D4AF37;outline-offset:-1px' : ''}"></span>`).join('')}</div>`).join('')}</div>
    <div style="display:flex;align-items:center;justify-content:flex-end;gap:4px;margin-top:8px;font-size:10.5px;color:#8A8170">Less${[0, 10, 30, 60, 100].map(m => `<span style="width:11px;height:11px;border-radius:3px;background:${col(m)}"></span>`).join('')}More</div></div>`;
}

function skillsList() {
  const list = SK.skills();
  return `<div class="card fade d5" style="padding:4px 14px">${list.map((s, i) => { const pct = SK.pctOf(s.id), mins = db.all('sessions').filter(x => x.skill_id === s.id).reduce((a, b) => a + (b.minutes || 0), 0);
    return `<button data-act="skill:${s.id}" class="press" style="display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:12px 0;${i ? 'border-top:1px solid #EFE5D0' : ''}">
      <span style="width:38px;height:38px;border-radius:12px;background:${s.color}22;display:flex;align-items:center;justify-content:center;flex:none">${icon(s.icon || 'excel', s.color, 19, 2.1)}</span>
      <span style="flex:1;min-width:0"><span style="display:flex;justify-content:space-between"><span style="font-size:14px;font-weight:800">${esc(s.name)}</span><span style="font-size:13px;font-weight:800;color:${s.color}">${pct}%</span></span>
        <span class="bar" style="display:block;height:6px;margin-top:6px"><i style="display:block;height:100%;width:${pct}%;background:${s.color}"></i></span>
        <span style="display:block;font-size:11.5px;color:var(--sub);margin-top:4px">${SK.skillTopics(s.id).filter(x => x.done).length} of ${SK.skillTopics(s.id).length} topics · ${fm(mins)} studied</span></span></button>`; }).join('') || '<div class="muted" style="padding:12px 0">No skills yet.</div>'}</div>`;
}

function records() {
  const list = ST.sessions(), longest = list.reduce((a, b) => Math.max(a, b.minutes || 0), 0);
  const wk = {}; list.forEach(x => { const k = WK.localIso(mondayOf(new Date(x.started_at))); wk[k] = (wk[k] || 0) + (x.minutes || 0); });
  const best = Math.max(0, ...Object.values(wk));
  const days = [...new Set(list.map(x => WK.localIso(new Date(x.started_at))))].sort();
  let run = 0, top = 0, prev = null; days.forEach(d => { run = prev && (new Date(d + 'T00:00') - new Date(prev + 'T00:00')) === 864e5 ? run + 1 : 1; top = Math.max(top, run); prev = d; });
  const items = [['study', fm(longest), 'Longest session'], ['bolt', fm(best), 'Best week'], ['flame', `${top} day${top === 1 ? '' : 's'}`, 'Longest streak']];
  return `<div class="fade d5" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px">${items.map(([ic, v, l]) => `<div class="card" style="padding:12px;display:flex;flex-direction:column;gap:6px"><span style="width:34px;height:34px;border-radius:11px;background:#F6EAC9;display:flex;align-items:center;justify-content:center">${icon(ic, '#8A6A12', 17)}</span><div style="font-size:17px;font-weight:800;margin-top:2px;white-space:nowrap">${v}</div><div style="font-size:11px;font-weight:700;color:var(--sub);line-height:1.25">${l}</div></div>`).join('')}</div>`;
}

function learnings() {
  const list = ST.sessions().filter(x => x.learned).slice(0, 5);
  if (!list.length) return '';
  return `<div class="card fade d6" style="padding:4px 14px">${list.map((x, i) => { const s = x.skill_id && db.get('skills', x.skill_id), d = new Date(x.started_at);
    return `<button data-act="stedit:${x.id}" class="press" style="display:block;width:100%;text-align:left;padding:12px 0;${i ? 'border-top:1px solid #EFE5D0' : ''}"><span style="display:block;font-size:14px;font-weight:600;line-height:1.4">“${esc(x.learned)}”</span><span style="display:block;font-size:11.5px;color:var(--sub);margin-top:3px">${esc(s ? s.name : 'Study')} · ${d.getDate()} ${MONTHS[d.getMonth()]}</span></button>`; }).join('')}</div>`;
}
const title = (t, d) => `<div class="fade" style="display:flex;justify-content:space-between;align-items:baseline;margin:4px 0 -6px"><span style="font-size:17px;font-weight:800">${t}</span>${d ? `<span class="muted">${d}</span>` : ''}</div>`;

export function progBody() {
  const l = learnings();
  return treeHero() + breakdown() + weeklyChart() + heatmap() + title('Records') + records() + title('Skills') + skillsList() + (l ? title('Recent learnings', 'from your sessions') + l : '');
}
