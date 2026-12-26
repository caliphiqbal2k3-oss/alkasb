// AL KASB · screens. Step 1: Home countdown is live; the other tabs show what comes in later steps.
import * as db from './db.js';
import { esc, icon, tree, STAGES, stageOf, daysBetween } from './ui.js';
import * as SK from './skills.js';

const todayIso = () => new Date().toISOString().slice(0, 10);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthYear = (d) => `${MONTHS[Number(String(d).slice(5, 7)) - 1] || ''} ${String(d).slice(0, 4)}`;

function header(sub, title, { avatar = false, back = null } = {}) {
  const p = db.profile() || {};
  const left = back
    ? `<button class="back press" data-act="${back}" aria-label="Back">${icon('back', '#0F3D3E', 20, 2.4)}</button>`
    : `<img class="logo" src="img/logo.png" alt="AL KASB logo">`;
  const right = avatar ? `<button class="avatar press" data-act="settings" aria-label="Settings">${esc((p.name || 'K').slice(0, 1).toUpperCase())}</button>` : '';
  return `<div class="hdr fade">${left}<div style="flex:1;min-width:0"><div class="lbl">${sub}</div><h1>${title}</h1></div>${right}</div>`;
}
const scene = (img) => `<div class="scene-wrap"><img class="scene" src="img/${img}.jpg" alt=""></div>`;

// readiness: skills 50 / projects 20 / certificate 15 / career 15 (weights editable later); projects, cert, career arrive in step 6
export function readiness() {
  const w = (db.profile() || {}).weights || { skills: 50, projects: 20, cert: 15, career: 15 };
  return Math.round((Number(w.skills) || 0) * SK.skillsScore());
}

function countdownCard() {
  const p = db.profile() || {};
  const ready = p.ready_by || '2027-09-01', grad = p.graduation || '2027-12-31';
  const days = Math.max(0, daysBetween(todayIso(), ready));
  const pct = readiness(), st = stageOf(pct);
  const arches = STAGES.map((n, i) => {
    const cur = i + 1 === st, done = i + 1 < st;
    const w = cur ? 46 : 38, h = cur ? 52 : 44;
    const bg = cur ? 'linear-gradient(160deg,#F3DD8E,#D4AF37 60%,#B8901C)' : 'linear-gradient(160deg,#17605F,#0B3233)';
    const bd = cur ? 'none' : (done ? '1.5px solid rgba(231,198,90,.85)' : '1.5px solid rgba(231,198,90,.4)');
    const lab = cur
      ? `<span style="font-size:11px;font-weight:800;color:#10282A;background:linear-gradient(140deg,#F3DD8E,#D4AF37);padding:2px 9px;border-radius:99px;box-shadow:0 0 12px rgba(231,198,90,.6);margin-top:-8px;position:relative">${n}</span>`
      : `<span style="font-size:11px;font-weight:700;color:${done ? '#F3DD8E' : '#E9D9B8'};opacity:${done ? 1 : .75}">${n}</span>`;
    return `<div style="display:flex;flex-direction:column;align-items:center;gap:5px;width:48px"><span class="${cur ? 'breathe' : ''}" style="width:${w}px;height:${h}px;border-radius:${w / 2}px ${w / 2}px 9px 9px;background:${bg};border:${bd};display:flex;align-items:flex-end;justify-content:center;overflow:hidden;${cur ? 'box-shadow:0 0 18px rgba(231,198,90,.55);' : ''}opacity:${cur || done ? 1 : .7}">${tree(i + 1, w - 4)}</span>${lab}</div>`;
  }).join('');
  return `<div class="hero fade d2" style="padding:16px"><div class="sheen"></div>
  <div style="position:relative;display:flex;gap:10px">
    <div style="flex:1;min-width:0;padding-top:4px">
      <div style="font-size:10.5px;font-weight:800;letter-spacing:.2em;color:#E9D9B8">JOB-READY BY ${esc(monthYear(ready).toUpperCase())}</div>
      <div style="display:flex;align-items:baseline;gap:6px;margin-top:4px"><span id="days" class="serif" style="font-size:68px;font-weight:700;line-height:.95;background:linear-gradient(180deg,#FFF0B3 0%,#E7C65A 45%,#B8901C 100%);-webkit-background-clip:text;background-clip:text;color:transparent">${days}</span><span class="serif" style="font-style:italic;font-size:22px;font-weight:600;color:#F3E7C7;white-space:nowrap">days left</span></div>
      <div style="margin-top:10px;display:inline-flex;align-items:center;gap:7px;border:1.2px solid rgba(231,198,90,.75);border-radius:99px;padding:5px 11px;font-size:12px;font-weight:700;color:#F3E7C7;white-space:nowrap">${icon('cal', '#E7C65A', 15)}Graduation · ${esc(monthYear(grad))}</div>
    </div>
    <div style="position:relative;width:124px;height:150px;flex:none;margin:-4px -4px 0 0;border-radius:62px 62px 14px 14px;border:2px solid #D4AF37;overflow:hidden;box-shadow:0 0 18px rgba(231,198,90,.35)"><img src="img/sunset.jpg" alt="" style="width:100%;height:100%;object-fit:cover;object-position:62% 60%"></div>
  </div>
  <div style="position:relative;margin-top:14px;display:flex;align-items:center;gap:12px;padding:9px 14px;border-radius:99px;background:rgba(0,0,0,.18);border:1px solid rgba(231,198,90,.4)">
    <span style="font-size:13px;font-weight:700">Readiness</span><span class="serif" style="font-size:26px;font-weight:700;line-height:1;color:#F3DD8E">${pct}%</span><span style="width:1px;height:22px;background:rgba(231,198,90,.45)"></span>
    <div style="flex:1;height:10px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden"><i style="display:block;width:${Math.max(pct, 2)}%;height:100%;border-radius:99px;background:linear-gradient(90deg,#FFF0B3,#D4AF37);animation:grow .9s .5s both;transform-origin:left"></i></div>
  </div>
  <div style="position:relative;margin-top:14px;display:flex;justify-content:space-between;align-items:flex-start"><div style="position:absolute;left:24px;right:24px;top:22px;height:1px;background:rgba(231,198,90,.5)"></div>${arches}</div>
  <button data-act="go:prog" style="position:relative;width:100%;margin-top:10px;display:flex;align-items:center;gap:8px;padding:4px 0;color:#F3DD8E">
    <span style="flex:1;height:1px;background:linear-gradient(90deg,transparent,rgba(231,198,90,.7))"></span>
    <span style="font-size:11px;font-weight:800;letter-spacing:.2em;border:1.2px solid rgba(231,198,90,.8);border-radius:10px;padding:5px 12px;white-space:nowrap">STAGE ${st} OF 6 · ${STAGES[st - 1].toUpperCase()}</span>
    <span style="flex:1;height:1px;background:linear-gradient(90deg,rgba(231,198,90,.7),transparent)"></span></button></div>`;
}

function soon(step, title, items) {
  return `<div class="card soon fade d3"><span class="chip" style="background:#F1E2B4;color:#0F3D3E">Coming in step ${step}</span><b>${title}</b>
    <div class="muted" style="line-height:1.5">${items.map(esc).join(' · ')}</div></div>`;
}

export const SCREENS = {
  home: () => `${scene('home')}<div class="pad">
    ${header('AL KASB · الكسب', `Let's go, ${esc((db.profile() || {}).name || 'Khalifa')}`, { avatar: true })}
    <div style="height:56px"></div>
    ${countdownCard()}
    ${soon(5, 'Your daily plan', ['Today\'s tasks', 'Next milestone', 'This week', 'Streak', 'Today\'s line'])}
  </div><img class="footer-art" src="img/footer.jpg" alt="">`,
  skills: () => `${scene('skills')}<div class="pad">${header('YOUR ROADMAP', 'Skills')}<div style="height:48px"></div>${SK.skillsBody()}</div>`,
  skill: () => {
    const s = db.get('skills', SK.ui.skillId);
    return `${scene('skills')}<div class="pad">${header(s ? esc((SK.statusOf(s)[0] + ' · ' + (s.focus_start ? s.focus_start.slice(0, 4) : '')).toUpperCase()) : 'SKILL', esc(s ? s.name : 'Skill'), { back: 'go:skills' })}
      ${s ? `<button data-act="skill-edit:${s.id}" class="press" style="align-self:flex-end;margin-top:-4px;display:flex;align-items:center;gap:6px;height:34px;padding:0 14px;border-radius:99px;background:rgba(251,244,228,.95);border:1px solid #E5D6B3;font-size:13px;font-weight:800;color:#0F3D3E;box-shadow:0 4px 10px rgba(16,40,42,.08)">${icon('edit', '#0F3D3E', 14, 2.2)}Edit skill</button>` : ''}
      <div style="height:6px"></div>${SK.skillBody()}</div>`;
  },
  study: () => `<div class="pad">${header('FOCUS SESSION', 'Study')}
    ${soon(3, 'Focus timer and sessions', ['25 / 45 / 60 min sessions', 'Growing sprout', 'What did you learn?', 'Session history'])}
    ${soon(4, 'My Week', ['Classes, gym, WINGRA, hostel', 'Exam dates', 'Suggested study slots'])}</div>`,
  port: () => `${scene('port')}<div class="pad">${header('PROOF OF YOUR SKILLS', 'Portfolio')}<div style="height:56px"></div>
    ${soon(6, 'Projects, certificates, career', ['Project cards', 'Gold medals', 'Career checklist'])}</div>`,
  prog: () => `<div class="pad">${header("HOW YOU'RE GROWING", 'Progress')}
    ${soon(7, 'Your growth', ['Hours vs plan', 'Heatmap', 'Records', 'Weekly review', 'Monthly story'])}</div><img class="footer-art" src="img/footer.jpg" alt="">`,
};

export function afterRender(name, root) {
  if (name === 'home') {
    const el = root.querySelector('#days');
    if (el) import('./ui.js').then(u => u.countUp(el, Number(el.textContent)));
  }
}
