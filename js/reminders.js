// AL KASB · reminders on this phone (step 8)
import * as db from './db.js';
import { REMIND_URL } from './config.js';
import { esc, toast } from './ui.js';

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const b64 = (s) => { const p = '='.repeat((4 - s.length % 4) % 4), raw = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, c => c.charCodeAt(0)); };

async function currentSub() { try { const reg = await navigator.serviceWorker.ready; return await reg.pushManager.getSubscription(); } catch { return null; } }

export async function status() {
  if (!supported()) return isIOS() && !installed() ? 'install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return (await currentSub()) && Notification.permission === 'granted' ? 'on' : 'off';
}

export async function turnOn() {
  if (!navigator.onLine) { toast('Connect to the internet first'); return false; }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { toast('Notifications were not allowed'); return false; }
  try {
    const r = await fetch(REMIND_URL + '?key=1'); const { key } = await r.json();
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
    const j = sub.toJSON();
    const { error } = await db.sb.from('push_subs').upsert({ endpoint: j.endpoint, sub: j, user_id: db.userId(), deleted: false, updated_at: new Date().toISOString() }, { onConflict: 'endpoint' });
    if (error) throw error;
    db.saveProfile({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Dubai' });
    return true;
  } catch (e) { console.warn('push', e); toast("Couldn't turn on reminders. Try again"); return false; }
}

export async function turnOff() {
  const sub = await currentSub(); if (!sub) return;
  try { await db.sb.from('push_subs').update({ deleted: true, updated_at: new Date().toISOString() }).eq('endpoint', sub.endpoint); } catch {}
  try { await sub.unsubscribe(); } catch {}
}

export async function test() {
  const { data } = await db.sb.auth.getSession();
  try {
    const r = await fetch(REMIND_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (data.session?.access_token || '') }, body: JSON.stringify({ test: true }) });
    const j = await r.json(); toast(j.sent ? 'Test sent · check your notifications' : 'No phone is set up for reminders yet');
  } catch { toast("Couldn't send the test. Check your internet"); }
}

// the Reminders part of Settings
export function section(p) {
  const t = String(p.reminder_time || '21:00').slice(0, 5);
  return `<div style="border-radius:16px;background:#fff;border:1px solid #EADFC9;padding:12px;display:flex;flex-direction:column;gap:10px">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px"><span style="font-size:15px;font-weight:800">Reminders</span><span data-rstatus class="muted">Checking…</span></div>
    <div data-rhelp class="muted" style="line-height:1.45;display:none"></div>
    <button type="button" data-ron class="btn btn-teal press" style="height:46px;display:none">Turn on reminders on this phone</button>
    <label style="display:flex;align-items:center;gap:10px;font-size:14px;font-weight:700;min-height:40px"><input type="checkbox" name="remind_daily" ${p.remind_daily !== false ? 'checked' : ''} style="width:22px;height:22px;accent-color:#0F3D3E">Daily study reminder at<input name="reminder_time" type="time" value="${esc(t)}" style="height:40px;padding:0 8px;border-radius:12px;border:1.5px solid #E5D6B3;background:#fff;font-weight:700;margin-left:auto"></label>
    <label style="display:flex;align-items:center;gap:10px;font-size:14px;font-weight:700;min-height:40px"><input type="checkbox" name="remind_friday" ${p.remind_friday !== false ? 'checked' : ''} style="width:22px;height:22px;accent-color:#0F3D3E">Friday weekly review at 6 PM</label>
    <div data-ractions style="display:none;justify-content:space-between;gap:10px"><button type="button" data-rtest class="link">Send a test</button><button type="button" data-roff class="link" style="color:#B42318">Turn off on this phone</button></div></div>`;
}
export async function bind(el) {
  const st = el.querySelector('[data-rstatus]'), help = el.querySelector('[data-rhelp]'), on = el.querySelector('[data-ron]'), acts = el.querySelector('[data-ractions]');
  const paint = async () => {
    const s = await status();
    st.textContent = { on: 'On', off: 'Off', install: 'Off', denied: 'Blocked', unsupported: 'Not available' }[s];
    st.style.color = s === 'on' ? '#15803D' : '';
    help.style.display = s === 'install' || s === 'denied' || s === 'unsupported' ? 'block' : 'none';
    help.textContent = s === 'install' ? 'On iPhone, reminders only work from the Home Screen app: tap Share, then "Add to Home Screen", and open AL KASB from there.'
      : s === 'denied' ? 'Notifications are blocked for AL KASB. Allow them in iPhone Settings → Notifications → AL KASB.'
      : s === 'unsupported' ? 'This browser cannot show reminders.' : '';
    on.style.display = s === 'off' ? 'flex' : 'none';
    acts.style.display = s === 'on' ? 'flex' : 'none';
  };
  on.onclick = async () => { on.disabled = true; on.textContent = 'Turning on…'; if (await turnOn()) toast('Reminders are on'); on.disabled = false; on.textContent = 'Turn on reminders on this phone'; paint(); };
  el.querySelector('[data-rtest]').onclick = () => test();
  el.querySelector('[data-roff]').onclick = async () => { await turnOff(); toast('Reminders off on this phone'); paint(); };
  paint();
}
export function values(el) {
  return { remind_daily: el.querySelector('[name=remind_daily]').checked, remind_friday: el.querySelector('[name=remind_friday]').checked, reminder_time: el.querySelector('[name=reminder_time]').value || '21:00' };
}
