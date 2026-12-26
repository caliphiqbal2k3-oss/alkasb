// AL KASB · reminders (Supabase Edge Function "reminders", JWT verification off)
// GET  ?key=1            -> the public notification key for the app
// POST {"test":true}     -> sends a test notification to the signed-in user (needs their sign-in token)
// POST {"run":true}      -> called every 5 minutes; sends due daily reminders and the Friday review
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import webpush from "npm:web-push@3.6.7";

function serverKey() {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try { const k = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); return (Array.isArray(k) ? k[0] : k.default || Object.values(k)[0]) as string; } catch { return ""; }
}
const sb = createClient(Deno.env.get("SUPABASE_URL")!, serverKey(), { auth: { persistSession: false } });
const APP = "https://caliphiqbal2k3-oss.github.io/alkasb/";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

async function keys() {
  const { data } = await sb.from("push_keys").select("*").eq("id", 1).maybeSingle();
  if (data) return data;
  const k = webpush.generateVAPIDKeys();
  const { data: ins, error } = await sb.from("push_keys").insert({ id: 1, public_key: k.publicKey, private_key: k.privateKey }).select().single();
  if (error) return (await sb.from("push_keys").select("*").eq("id", 1).single()).data;
  return ins;
}

function local(tz: string, d = new Date()) {
  let parts;
  try { parts = new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" }).formatToParts(d); }
  catch { return local("Asia/Dubai", d); }
  const g = (t: string) => parts.find((p) => p.type === t)?.value || "0";
  return { day: `${g("year")}-${g("month")}-${g("day")}`, min: Number(g("hour")) * 60 + Number(g("minute")), wd: g("weekday") };
}
const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const fmt = (m: number) => m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? " " + (m % 60) + "m" : ""}`;
const toMin = (t: string) => { const [h, m] = String(t || "21:00").split(":").map(Number); return h * 60 + (m || 0); };

async function sendTo(userId: string, payload: Record<string, unknown>) {
  const k = await keys();
  webpush.setVapidDetails(APP, k.public_key, k.private_key);
  const { data: subs } = await sb.from("push_subs").select("*").eq("user_id", userId).eq("deleted", false);
  let sent = 0;
  for (const s of subs || []) {
    try { await webpush.sendNotification(s.sub, JSON.stringify(payload), { TTL: 3600 }); sent++; }
    catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) await sb.from("push_subs").update({ deleted: true, updated_at: new Date().toISOString() }).eq("id", s.id); }
  }
  return sent;
}

async function claim(user_id: string, kind: string, day: string) {
  const { data } = await sb.from("reminder_log").upsert({ user_id, kind, day }, { onConflict: "user_id,kind,day", ignoreDuplicates: true }).select();
  return (data || []).length > 0;
}

async function studyInfo(p: Record<string, any>, tz: string, today: string, wdIndex: number) {
  const since = new Date(Date.now() - 9 * 864e5).toISOString();
  const { data: ses } = await sb.from("sessions").select("minutes,started_at").eq("user_id", p.user_id).eq("deleted", false).gte("started_at", since);
  const monday = new Date(today + "T12:00:00Z"); monday.setUTCDate(monday.getUTCDate() - wdIndex);
  const mondayIso = monday.toISOString().slice(0, 10);
  let todayMin = 0, weekMin = 0;
  for (const s of ses || []) { const d = local(tz, new Date(s.started_at)).day; if (d === today) todayMin += s.minutes || 0; if (d >= mondayIso && d <= today) weekMin += s.minutes || 0; }
  const goal = p.weekly_goal_min || 300;
  const lim = new Date(today + "T12:00:00Z"); lim.setUTCDate(lim.getUTCDate() + 7);
  const { data: ex } = await sb.from("exams").select("title,start_date,end_date").eq("user_id", p.user_id).eq("deleted", false).lte("start_date", lim.toISOString().slice(0, 10));
  const examWeek = (ex || []).some((e) => (e.end_date || e.start_date) >= today);
  let target = Math.max(15, Math.round(goal / 7 / 5) * 5); if (examWeek) target = Math.max(15, Math.round(target / 2 / 5) * 5);
  // next topic of the focus skill
  const { data: skills } = await sb.from("skills").select("id,name,focus_start,focus_end,archived").eq("user_id", p.user_id).eq("deleted", false);
  const live = (skills || []).filter((s) => !s.archived).sort((a, b) => (a.focus_start || "9999").localeCompare(b.focus_start || "9999"));
  const focus = live.find((s) => s.focus_start && s.focus_start <= today && (!s.focus_end || s.focus_end >= today)) || live.find((s) => s.focus_start && s.focus_start > today) || live[0];
  let topic = "";
  if (focus) {
    const { data: st } = await sb.from("stages").select("id,sort").eq("skill_id", focus.id).eq("deleted", false);
    const { data: tp } = await sb.from("topics").select("title,stage_id,sort,done").eq("skill_id", focus.id).eq("deleted", false).eq("done", false);
    const order = new Map((st || []).map((s) => [s.id, s.sort ?? 0]));
    const next = (tp || []).sort((a, b) => ((order.get(a.stage_id) ?? 99) - (order.get(b.stage_id) ?? 99)) || (a.sort ?? 0) - (b.sort ?? 0))[0];
    if (next) topic = next.title;
  }
  return { todayMin, weekMin, goal, target, examWeek, topic, focus: focus?.name || "" };
}

async function run() {
  const { data: profs } = await sb.from("profiles").select("*").eq("deleted", false);
  const { data: subUsers } = await sb.from("push_subs").select("user_id").eq("deleted", false);
  const has = new Set((subUsers || []).map((s) => s.user_id));
  let sent = 0;
  for (const p of profs || []) {
    if (!has.has(p.user_id)) continue;
    const tz = p.tz || "Asia/Dubai", L = local(tz), wdIndex = WD.indexOf(L.wd);
    const at = toMin(p.reminder_time);
    if (p.remind_daily !== false && L.min >= at && L.min < at + 120 && await claim(p.user_id, "daily", L.day)) {
      const i = await studyInfo(p, tz, L.day, wdIndex);
      const left = i.target - i.todayMin;
      const body = left <= 0
        ? `${fmt(i.todayMin)} studied today. Goal done, your tree is growing.`
        : `${i.todayMin ? fmt(i.todayMin) + " done, " : ""}${fmt(left)} to go today${i.topic ? `. Next: ${i.topic}` : ""}${i.examWeek ? " (exam week, lighter goal)" : ""}.`;
      sent += await sendTo(p.user_id, { title: left <= 0 ? "Great work today" : "Time to study", body, url: APP + "#study", tag: "daily" });
    }
    if (p.remind_friday !== false && L.wd === "Fri" && L.min >= 18 * 60 && L.min < 20 * 60 && await claim(p.user_id, "friday", L.day)) {
      const i = await studyInfo(p, tz, L.day, wdIndex);
      sent += await sendTo(p.user_id, { title: "Your weekly review", body: `${fmt(i.weekMin)} studied this week of ${fmt(i.goal)}. Open Progress to see how your tree is growing.`, url: APP + "#prog", tag: "friday" });
    }
  }
  return sent;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const url = new URL(req.url);
    if (req.method === "GET" && url.searchParams.has("key")) return json({ key: (await keys()).public_key });
    if (req.method !== "POST") return json({ error: "not found" }, 404);
    const body = await req.json().catch(() => ({}));
    if (body.test) {
      const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      const { data: u } = await sb.auth.getUser(jwt);
      if (!u?.user) return json({ error: "sign in first" }, 401);
      const sent = await sendTo(u.user.id, { title: "AL KASB reminders are on", body: "This is how your study reminders will look.", url: APP + "#home", tag: "test" });
      return json({ sent });
    }
    if (body.run) return json({ sent: await run() });
    return json({ error: "nothing to do" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "server error" }, 500);
  }
});
