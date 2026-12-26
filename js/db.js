// AL KASB · data layer: works offline first, syncs with Supabase when online.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'alkasb-auth' }
});

export const TABLES = ['skills', 'stages', 'topics', 'resources', 'notes', 'sessions', 'day_tasks',
  'schedule_blocks', 'exams', 'projects', 'certificates', 'career_items'];

let uid = null;
const listeners = new Set();
const key = (name) => `ak:${uid}:${name}`;
const read = (name, fallback) => { try { return JSON.parse(localStorage.getItem(key(name))) ?? fallback; } catch { return fallback; } };
const write = (name, value) => { try { localStorage.setItem(key(name), JSON.stringify(value)); } catch { /* storage full or blocked */ } };

export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(table) { listeners.forEach(fn => { try { fn(table); } catch (e) { console.error(e); } }); }

export function setUser(id) { uid = id; }
export function userId() { return uid; }

// ---------- reading ----------
export function all(table) { return read(table, []).filter(r => !r.deleted); }
export function get(table, id) { return read(table, []).find(r => r.id === id && !r.deleted) || null; }
export function everHad(table) { return read(table, []).length > 0; }
export function profile() { return read('profile', null); }

// ---------- writing (local first, then queued for the server) ----------
const nowIso = () => new Date().toISOString();
export function newId() { return crypto.randomUUID(); }

export function put(table, row) {
  const rows = read(table, []);
  const full = { ...row, id: row.id || newId(), user_id: uid, updated_at: nowIso() };
  const i = rows.findIndex(r => r.id === full.id);
  if (i >= 0) rows[i] = { ...rows[i], ...full }; else rows.push({ created_at: nowIso(), deleted: false, ...full });
  write(table, rows);
  queue(table, i >= 0 ? rows[i] : rows.at(-1));
  emit(table);
  return full.id;
}
export function remove(table, id) {
  const row = read(table, []).find(r => r.id === id);
  if (row) put(table, { ...row, deleted: true });
}
export function saveProfile(patch) {
  const p = { ...(profile() || {}), ...patch, user_id: uid, updated_at: nowIso() };
  write('profile', p);
  queue('profiles', p);
  emit('profile');
  return p;
}

// ---------- outbox ----------
function queue(table, row) {
  const box = read('outbox', []).filter(e => !(e.table === table && e.row.id === row.id && table !== 'profiles'));
  box.push({ table, row });
  write('outbox', box);
  flush();
}
export function pending() { return read('outbox', []).length; }

let flushing = false;
export async function flush() {
  if (flushing || !uid || !navigator.onLine) return;
  flushing = true;
  try {
    let box = read('outbox', []);
    while (box.length) {
      const { table, row } = box[0];
      const conflict = table === 'profiles' ? 'user_id' : 'id';
      const { error } = await sb.from(table).upsert(row, { onConflict: conflict });
      if (error) {
        // signed out or expired: try once to refresh, then stop and retry later
        if (/JWT|auth|401|403/i.test(error.message || '')) await sb.auth.refreshSession();
        console.warn('sync paused:', error.message);
        break;
      }
      box = read('outbox', []);
      box.shift();
      write('outbox', box);
    }
  } finally { flushing = false; }
}

// ---------- pulling fresh data ----------
export async function pull() {
  if (!uid || !navigator.onLine) return false;
  await flush();
  const waiting = new Set(read('outbox', []).map(e => e.table + ':' + (e.row.id || e.row.user_id)));
  const { data: prof } = await sb.from('profiles').select('*').maybeSingle();
  if (prof && !waiting.has('profiles:' + uid)) write('profile', prof);
  else if (!prof && !profile()) saveProfile({});
  await Promise.all(TABLES.map(async (t) => {
    const { data, error } = await sb.from(t).select('*');
    if (error || !data) return;
    const local = read(t, []);
    const keep = local.filter(r => waiting.has(t + ':' + r.id));
    const merged = data.filter(r => !keep.some(k => k.id === r.id)).concat(keep);
    write(t, merged);
  }));
  emit('*');
  return true;
}

window.addEventListener('online', () => { flush().then(pull); });
