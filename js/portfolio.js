// AL KASB · Portfolio: projects, certificates, career checklist (step 6)
import * as db from './db.js';
import { esc, icon, sheet, closeSheet, toast } from './ui.js';
import * as SK from './skills.js';
import { PROJECT_STEPS } from './score.js';

export const ui = { sub: 0 };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monY = (d) => d ? `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : '';
const shade = (hex, k) => { const n = parseInt((hex || '#0F3D3E').slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
const del = (el, table, id, what) => { const b = el.querySelector('[data-del]'); if (b) b.onclick = () => { if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Tap again to remove'; return; } db.remove(table, id); closeSheet(); toast(`${what} removed`); }; };
const delBtn = (id) => id ? '<button class="btn press" style="border:1.5px solid #E5D6B3;color:#B42318" data-del>Remove</button>' : '';

export const projects = () => db.all('projects').sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
export const certs = () => db.all('certificates').sort((a, b) => Number(!!a.optional) - Number(!!b.optional) || (a.target || '9999').localeCompare(b.target || '9999'));
export const career = () => db.all('career_items').sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));

// shrink a photo to a small JPEG saved with the project (no extra storage setup needed)
function shrink(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let w = img.naturalWidth, h = img.naturalHeight; const k = Math.min(1, 720 / w, 720 / h); w = Math.round(w * k); h = Math.round(h * k);
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h);
      let q = 0.75, out = c.toDataURL('image/jpeg', q);
      while (out.length > 140000 && q > 0.35) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
      res(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
    img.src = url;
  });
}

export function editProject(id) {
  const p = id ? db.get('projects', id) : { status: 'Idea', skill_id: SK.focusSkill()?.id || null };
  let status = p.status || 'Idea', cover = p.cover_path || null;
  const steps = () => PROJECT_STEPS.map(s => `<button type="button" data-st="${s}" class="press" style="flex:1;height:40px;border-radius:12px;border:2px solid ${s === status ? '#0F3D3E' : '#E5D6B3'};background:${s === status ? 'linear-gradient(140deg,#0F3D3E,#17605F)' : '#fff'};color:${s === status ? '#F3DD8E' : '#5B5547'};font-size:13px;font-weight:800">${s}</button>`).join('');
  const coverBox = () => cover ? `<div style="position:relative;border-radius:16px;overflow:hidden;height:140px"><img src="${cover}" alt="Project screenshot" style="width:100%;height:100%;object-fit:cover"><button type="button" data-rmcover class="press" style="position:absolute;right:8px;top:8px;height:32px;padding:0 12px;border-radius:99px;background:rgba(0,0,0,.55);color:#fff;font-size:12px;font-weight:800">Remove</button></div>`
    : `<label class="press" style="display:flex;align-items:center;justify-content:center;gap:8px;height:64px;border-radius:16px;border:2px dashed #D9C79C;color:#0F3D3E;font-size:14px;font-weight:800;cursor:pointer">${icon('image', '#0F3D3E', 20)}Add a screenshot<input type="file" accept="image/*" data-file hidden></label>`;
  const { el } = sheet(`<div style="font-size:20px;font-weight:800">${id ? 'Edit project' : 'Add a project'}</div>
    <label class="field">Project name<input name="title" value="${esc(p.title || '')}" placeholder="e.g. UAE tourism report"></label>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px"><label class="field">Skill<select name="skill"><option value="">None</option>${SK.skills().map(s => `<option value="${s.id}" ${s.id === p.skill_id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
      <label class="field">Finish by<input name="due" type="date" value="${esc(p.due || '')}"></label></div>
    <label class="field">What it shows<textarea name="description" rows="2" placeholder="One or two lines for recruiters">${esc(p.description || '')}</textarea></label>
    <div class="field">Status<div data-steps style="display:flex;gap:6px">${steps()}</div></div>
    <label class="field">Link (LinkedIn post, file or GitHub)<input name="link" type="url" inputmode="url" value="${esc(p.link || '')}" placeholder="https://"></label>
    <div data-cover>${coverBox()}</div>
    <button class="btn btn-teal press" data-save>Save</button>${delBtn(id)}`, { label: 'Project' });
  document.activeElement?.blur();
  const bind = () => {
    el.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { status = b.dataset.st; el.querySelector('[data-steps]').innerHTML = steps(); bind(); });
    const f = el.querySelector('[data-file]');
    if (f) f.onchange = async () => { const file = f.files[0]; if (!file) return; try { cover = await shrink(file); el.querySelector('[data-cover]').innerHTML = coverBox(); bind(); } catch { toast("That photo couldn't be opened"); } };
    const rm = el.querySelector('[data-rmcover]'); if (rm) rm.onclick = () => { cover = null; el.querySelector('[data-cover]').innerHTML = coverBox(); bind(); };
  };
  bind();
  el.querySelector('[data-save]').onclick = () => {
    const v = (n) => el.querySelector(`[name=${n}]`).value.trim();
    if (!v('title')) { toast('Give the project a name'); return; }
    let link = v('link'); if (link && !/^https?:\/\//i.test(link)) link = 'https://' + link;
    db.put('projects', { ...p, title: v('title'), skill_id: v('skill') || null, due: v('due') || null, description: v('description'), status, link: link || null, cover_path: cover });
    closeSheet(); toast(status === 'Posted' ? 'Posted · great proof of your skills' : 'Project saved');
  };
  del(el, 'projects', id, 'Project');
}

export function editCert(id) {
  const c = id ? db.get('certificates', id) : { progress: 0, optional: false };
  const { el } = sheet(`<div style="font-size:20px;font-weight:800">${id ? 'Edit certificate' : 'Add a certificate'}</div>
    <label class="field">Certificate<input name="title" value="${esc(c.title || '')}" placeholder="e.g. Microsoft PL-300"></label>
    <label class="field">Aim to pass by<input name="target" type="date" value="${esc(c.target || '')}"></label>
    <label class="field">How ready are you? <span data-pv style="color:#0F3D3E">${c.progress || 0}%</span><input name="progress" type="range" min="0" max="100" step="5" value="${c.progress || 0}" style="height:32px;padding:0;border:0;background:transparent;accent-color:#0F3D3E"></label>
    <label style="display:flex;align-items:center;gap:10px;font-size:14px;font-weight:700;min-height:44px"><input type="checkbox" name="passed" ${c.passed ? 'checked' : ''} style="width:22px;height:22px;accent-color:#15803D">I passed it</label>
    <label style="display:flex;align-items:center;gap:10px;font-size:14px;font-weight:700;min-height:44px"><input type="checkbox" name="optional" ${c.optional ? 'checked' : ''} style="width:22px;height:22px;accent-color:#0F3D3E">Optional (doesn't count towards readiness)</label>
    <button class="btn btn-teal press" data-save>Save</button>${delBtn(id)}`, { label: 'Certificate' });
  const r = el.querySelector('[name=progress]'); r.oninput = () => { el.querySelector('[data-pv]').textContent = r.value + '%'; };
  el.querySelector('[data-save]').onclick = () => {
    const title = el.querySelector('[name=title]').value.trim(); if (!title) { toast('Name the certificate'); return; }
    const passed = el.querySelector('[name=passed]').checked;
    db.put('certificates', { ...c, title, target: el.querySelector('[name=target]').value || null, progress: passed ? 100 : Number(r.value), passed, optional: el.querySelector('[name=optional]').checked });
    closeSheet(); toast(passed && !c.passed ? 'Congratulations · gold medal earned' : 'Saved');
  };
  del(el, 'certificates', id, 'Certificate');
}

export function editCareer(id) {
  const c = id ? db.get('career_items', id) : { done: false, sort: career().length };
  const { el } = sheet(`<div style="font-size:20px;font-weight:800">${id ? 'Edit step' : 'Add a career step'}</div>
    <label class="field">Step<input name="title" value="${esc(c.title || '')}" placeholder="e.g. Ask a lecturer for a reference"></label>
    <button class="btn btn-teal press" data-save>Save</button>${delBtn(id)}`, { label: 'Career step' });
  const save = () => { const title = el.querySelector('[name=title]').value.trim(); if (!title) { toast('Type the step'); return; } db.put('career_items', { ...c, title }); closeSheet(); toast('Saved'); };
  el.querySelector('[data-save]').onclick = save;
  el.querySelector('input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
  del(el, 'career_items', id, 'Step');
}
export function toggleCareer(id) { const c = db.get('career_items', id); if (c) { db.put('career_items', { ...c, done: !c.done }); if (!c.done) toast('Step done · readiness up'); } }

function seg(items, cur) {
  const n = items.length;
  return `<div class="fade d1" style="position:relative;display:flex;padding:4px;border-radius:16px;background:rgba(239,229,208,.92);border:1px solid #E5D6B3">
    <span aria-hidden="true" style="position:absolute;top:4px;bottom:4px;width:calc((100% - 8px) / ${n});left:calc(4px + (100% - 8px) * ${cur / n});border-radius:12px;background:linear-gradient(140deg,#0F3D3E,#17605F);box-shadow:0 4px 10px rgba(15,61,62,.3);transition:left .45s cubic-bezier(.34,1.3,.5,1)"></span>
    ${items.map((t, i) => `<button data-act="ptsub:${i}" style="position:relative;flex:1;height:38px;font-size:13px;font-weight:800;color:${i === cur ? '#F3DD8E' : '#5B5547'}">${t}</button>`).join('')}</div>`;
}
const pat = '<svg aria-hidden="true" width="100%" height="100%" style="position:absolute;inset:0;opacity:.16"><defs><pattern id="pp" width="48" height="48" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect x="7" y="7" width="34" height="34" fill="none" stroke="#fff" stroke-width="1.2"/></pattern></defs><rect width="100%" height="100%" fill="url(#pp)"/></svg>';

function projectsView() {
  const list = projects(), n = (s) => list.filter(p => p.status === s).length;
  const stats = [[list.length, 'projects', '#0F3D3E'], [n('Doing'), 'in progress', '#A16207'], [n('Done') + n('Posted'), 'finished', '#15803D'], [n('Posted'), 'posted', '#7C3AED']];
  const cards = list.map((p, i) => {
    const s = p.skill_id && db.get('skills', p.skill_id), c = s?.color || '#0F3D3E', at = Math.max(0, PROJECT_STEPS.indexOf(p.status));
    return `<div role="button" tabindex="0" data-act="ptedit:${p.id}" class="card press fade" style="animation-delay:${140 + i * 60}ms;padding:0;overflow:hidden;text-align:left;width:100%;cursor:pointer">
      <div style="position:relative;height:${p.cover_path ? 150 : 110}px;background:linear-gradient(135deg,${c},${shade(c, .55)});display:flex;align-items:center;justify-content:center">
        ${p.cover_path ? `<img src="${p.cover_path}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">` : `${pat}<span style="position:relative;width:56px;height:56px;border-radius:18px;background:rgba(255,255,255,.18);display:flex;align-items:center;justify-content:center">${icon(s?.icon || 'port', '#fff', 28, 2)}</span>`}
        ${p.status === 'Posted' ? `<span class="chip" style="position:absolute;left:10px;top:10px;background:#F3DD8E;color:#10282A">${icon('check', '#10282A', 11, 3)}Posted</span>` : ''}
        ${!p.cover_path ? '<span style="position:absolute;right:10px;bottom:10px;font-size:11px;font-weight:800;color:#fff;background:rgba(0,0,0,.3);padding:4px 9px;border-radius:99px">+ Add screenshot</span>' : ''}</div>
      <div style="padding:12px 14px 14px;display:flex;flex-direction:column;gap:8px">
        <div><div style="font-size:16px;font-weight:800">${esc(p.title)}</div><div style="font-size:12px;color:var(--sub)">${esc(s ? s.name : 'Project')}${p.due ? ' · due ' + monY(p.due) : ''}</div>${p.description ? `<div style="font-size:12.5px;color:#5B5547;margin-top:4px;line-height:1.4">${esc(p.description)}</div>` : ''}</div>
        <div style="display:flex;gap:4px">${PROJECT_STEPS.map((x, k) => `<span style="flex:1;text-align:center;font-size:11px;font-weight:800;padding:5px 0;border-radius:8px;background:${k <= at ? '#0F3D3E' : '#EFE5D0'};color:${k <= at ? '#F3DD8E' : '#7A7263'}">${x}</span>`).join('')}</div>
        ${p.link ? `<a href="${esc(p.link)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:800;color:#0F3D3E">${icon('link', '#0F3D3E', 15)}Open link</a>` : ''}</div></div>`;
  }).join('');
  return `<div class="fade d2" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px">${stats.map(([v, l, c]) => `<div class="card" style="padding:10px 8px;text-align:center"><div style="font-size:22px;font-weight:800;color:${c}">${v}</div><div style="font-size:11px;font-weight:700;color:var(--sub)">${l}</div></div>`).join('')}</div>
    ${cards || '<div class="card soon fade d3"><b>No projects yet</b><div class="muted">One finished project per skill is the best proof for recruiters.</div></div>'}
    <button data-act="ptadd" class="btn btn-line press fade d4" style="height:50px;border-radius:16px;font-size:14px">+ Add a project</button>`;
}

function certsView() {
  const list = certs();
  const rows = list.map((c, i) => `<button data-act="ctedit:${c.id}" class="card press fade" style="animation-delay:${120 + i * 60}ms;display:flex;align-items:center;gap:14px;padding:14px;text-align:left;width:100%">
    <span style="width:56px;height:56px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;${c.passed ? 'background:radial-gradient(circle at 35% 30%,#FFF0B3,#D4AF37 60%,#8A6A12);box-shadow:0 6px 16px rgba(212,175,55,.45)' : 'background:#EFE5D0'}">${icon('medal', c.passed ? '#5B3F00' : '#9A8F78', 28, 1.8)}</span>
    <span style="flex:1;min-width:0"><span style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><span style="font-size:16px;font-weight:800">${esc(c.title)}</span>${c.optional ? '<span class="chip" style="background:#EFE5D0;color:#5B5547">Optional</span>' : ''}${c.passed ? '<span class="chip" style="background:#DDF3E2;color:#166534">Passed</span>' : ''}</span>
      <span style="display:block;font-size:12px;color:var(--sub);margin-top:2px">${c.passed ? 'Earned' : c.target ? 'Aim: ' + monY(c.target) : 'No date yet'} · ${c.progress || 0}% ready</span>
      <span class="bar" style="display:block;height:6px;margin-top:8px"><i style="display:block;height:100%;width:${c.progress || 0}%;background:${c.passed ? '#D4AF37' : '#0F3D3E'}"></i></span></span></button>`).join('');
  return `${rows || '<div class="card soon fade d2"><b>No certificates yet</b><div class="muted">Add the ones you plan to take.</div></div>'}
    <button data-act="ctadd" class="btn btn-line press fade d4" style="height:50px;border-radius:16px;font-size:14px">+ Add a certificate</button>`;
}

function careerView() {
  const list = career(), done = list.filter(c => c.done).length, pct = list.length ? done / list.length : 0, C = 2 * Math.PI * 40;
  return `<div class="hero fade d2" style="padding:16px;display:flex;align-items:center;gap:16px"><div class="sheen"></div>
      <div style="position:relative;width:96px;height:96px;flex:none"><svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true" style="transform:rotate(-90deg)"><circle cx="48" cy="48" r="40" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="9"/><circle cx="48" cy="48" r="40" fill="none" stroke="#D4AF37" stroke-width="9" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}" style="transition:stroke-dashoffset 1s"/></svg><div class="serif" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:700">${Math.round(pct * 100)}%</div></div>
      <div style="position:relative"><div style="font-size:11px;font-weight:800;letter-spacing:.14em;color:#E7C65A">CAREER READY</div><div style="font-size:20px;font-weight:800;color:#FBF3DD;margin-top:2px">${done} of ${list.length} steps</div><div style="font-size:12px;color:#E9D9B8;margin-top:4px;line-height:1.4">CV, LinkedIn and job search, ready before September 2027.</div></div></div>
    <div class="card fade d3" style="padding:2px 14px">${list.map((c, i) => `<div style="display:flex;align-items:center;gap:12px;padding:10px 0;${i ? 'border-top:1px solid #EFE5D0' : ''}">
      <button data-act="crtick:${c.id}" aria-label="${c.done ? 'Untick' : 'Tick'} ${esc(c.title)}" style="width:28px;height:28px;border-radius:9px;flex:none;${c.done ? 'background:#15803D' : 'border:2px solid #CDBE98;box-sizing:border-box'};display:flex;align-items:center;justify-content:center">${c.done ? icon('check', '#fff', 14, 3.4) : ''}</button>
      <button data-act="credit:${c.id}" style="flex:1;text-align:left;font-size:14px;font-weight:${c.done ? 600 : 700};${c.done ? 'color:#7A7263;text-decoration:line-through' : ''}">${esc(c.title)}</button></div>`).join('') || '<div class="muted" style="padding:12px 0">No steps yet.</div>'}</div>
    <button data-act="cradd" class="btn btn-line press fade d4" style="height:50px;border-radius:16px;font-size:14px">+ Add a career step</button>`;
}

export function portBody() { return `${seg(['Projects', 'Certificates', 'Career'], ui.sub)}${[projectsView, certsView, careerView][ui.sub]()}`; }
