// AL KASB · readiness score: skills 50 / projects 20 / certificate 15 / career 15 (weights editable in Settings)
import * as db from './db.js';
import * as SK from './skills.js';

export const DEFAULT_W = { skills: 50, projects: 20, cert: 15, career: 15 };
export const PROJECT_STEPS = ['Idea', 'Doing', 'Done', 'Posted'];
const STEP_SCORE = { Idea: 0, Doing: 0.4, Done: 0.8, Posted: 1 };

export function weights() {
  const w = (db.profile() || {}).weights || {};
  const out = {}; for (const k in DEFAULT_W) out[k] = Number.isFinite(Number(w[k])) ? Number(w[k]) : DEFAULT_W[k];
  return out;
}
export function parts() {
  const pr = db.all('projects'), ce = db.all('certificates').filter(c => !c.optional), ca = db.all('career_items');
  return {
    skills: SK.skillsScore(),
    projects: pr.length ? pr.reduce((a, p) => a + (STEP_SCORE[p.status] ?? 0), 0) / pr.length : 0,
    cert: ce.length ? ce.reduce((a, c) => a + (c.passed ? 1 : Math.min(100, Number(c.progress) || 0) / 100 * 0.7), 0) / ce.length : 0,
    career: ca.length ? ca.filter(c => c.done).length / ca.length : 0,
  };
}
export function readiness() {
  const w = weights(), p = parts();
  const total = Object.values(w).reduce((a, b) => a + b, 0) || 100;
  return Math.round(100 * Object.keys(w).reduce((a, k) => a + w[k] * p[k], 0) / total);
}
