// Netlify Function: the only place the AI key is used. The browser never sees it.
// Environment variables (Netlify > Site configuration > Environment variables), WITHOUT a VITE_ prefix:
//   AI_API_KEY  – the Anthropic API key
//   AI_MODEL    – optional, defaults to claude-haiku-5-5
//   AI_ALLOWED_ORIGINS  – V13: comma-separated site origins allowed to call (e.g. https://tijapass.netlify.app)
//   AI_HOURLY_LIMIT     – V13: calls per caller per hour (default 30)
//   AI_DAILY_CAP        – V13: calls per day for the whole site on this instance (default 2000)
//   AI_TOKEN_SECRET     – V13: when set, every call must carry a signed session token (issued by the live API)
// When AI_API_KEY is missing, the function answers {fallback: true} and the app uses its built-in rules.
// V13 (review B3): calls are limited to the site's own origin, rate-limited per caller and per day, numbers that could
// be phone, NIDA or account numbers are masked before anything leaves, replies are checked against the expected shape,
// and every call is logged without its content.
import { createHmac, timingSafeEqual } from "node:crypto";
import { HELP_SYSTEM, READ_ENTRY_SYSTEM, READ_STATEMENT_SYSTEM } from "./prompts.mjs";

// Masks 9 or more digits in a row (phones, NIDA, account numbers), keeping the last 3 for matching.
export const maskNumbers = (t) => String(t || "").replace(/\+?(?:\d[\s-]?){8,}\d/g, (m) => `•••${m.replace(/\D/g, "").slice(-3)}`);
const hits = new Map();
let day = "";
let dayCount = 0;
function allow(key, hourlyLimit, dailyCap) {
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  if (today !== day) { day = today; dayCount = 0; hits.clear(); }
  if (dayCount >= dailyCap) return false;
  const list = (hits.get(key) || []).filter((t) => now - t < 3600000);
  if (list.length >= hourlyLimit) return false;
  list.push(now);
  hits.set(key, list);
  dayCount += 1;
  return true;
}
function tokenOk(token, secret) {
  // token = "<userId>.<expiresMs>.<hmac>"; issued by the live API, never by the browser.
  const [user, exp, sig] = String(token || "").split(".");
  if (!user || !exp || !sig || Number(exp) < Date.now()) return false;
  const want = createHmac("sha256", secret).update(`${user}.${exp}`).digest("hex");
  try { return timingSafeEqual(Buffer.from(sig), Buffer.from(want)); } catch { return false; }
}
const KINDS_OK = (o) => o && typeof o.kind === "string" && o.kind.length < 40;
const LINES_OK = (o) => o && Array.isArray(o.lines) && o.lines.length <= 2000;
const HELP_OK = (o) => o && typeof o.answer === "string" && o.answer.length < 3000;

const API = "https://api.anthropic.com/v1/messages";
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

function firstJson(text) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no JSON in reply");
  return JSON.parse(text.slice(start, end + 1));
}

async function ask(system, user, maxTokens) {
  const res = await fetch(API, {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.AI_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: process.env.AI_MODEL || "claude-haiku-5-5", max_tokens: maxTokens, system, messages: [{ role: "user", content: user }] })
  });
  if (!res.ok) throw new Error(`AI ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  return firstJson((data.content || []).filter((c) => c.type === "text").map((c) => c.text).join(""));
}

export default async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  if (!process.env.AI_API_KEY) return json({ fallback: true, reason: "AI_API_KEY not set" });
  const origins = String(process.env.AI_ALLOWED_ORIGINS || "").split(",").map((x) => x.trim()).filter(Boolean);
  const origin = req.headers.get("origin") || "";
  if (origins.length && !origins.includes(origin)) return json({ error: "origin not allowed" }, 403);
  if (process.env.AI_TOKEN_SECRET && !tokenOk(req.headers.get("x-tijapass-token"), process.env.AI_TOKEN_SECRET)) return json({ error: "sign in first" }, 401);
  const caller = req.headers.get("x-nf-client-connection-ip") || req.headers.get("x-forwarded-for") || "unknown";
  if (!allow(caller, Number(process.env.AI_HOURLY_LIMIT) || 30, Number(process.env.AI_DAILY_CAP) || 2000)) return json({ fallback: true, reason: "limit reached" }, 429);
  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad JSON" }, 400);
  }
  const { task } = body;
  try {
    if (task === "read_entry") {
      const text = maskNumbers(String(body.text || "").slice(0, 500));
      const out = await ask(READ_ENTRY_SYSTEM, `Direction chosen: ${body.direction || "null"}\nDescription: ${text}`, 400);
      console.log(JSON.stringify({ at: new Date().toISOString(), task, ok: KINDS_OK(out) }));
      return json(KINDS_OK(out) ? out : { fallback: true, reason: "unexpected reply" });
    }
    if (task === "read_statement") {
      const text = maskNumbers(String(body.text || "").slice(0, 12000));
      const out = await ask(READ_STATEMENT_SYSTEM, text, 8000);
      console.log(JSON.stringify({ at: new Date().toISOString(), task, ok: LINES_OK(out) }));
      return json(LINES_OK(out) ? out : { fallback: true, reason: "unexpected reply" });
    }
    if (task === "help") {
      const faq = (body.faq || []).slice(0, 60).map((f) => `Q: ${f.q}\nA: ${f.a}`).join("\n\n");
      const out = await ask(HELP_SYSTEM, `Language: ${body.lang === "sw" ? "Kiswahili" : "English"}\n\nFAQ:\n${faq}\n\nQuestion: ${maskNumbers(String(body.question || "").slice(0, 600))}`, 500);
      console.log(JSON.stringify({ at: new Date().toISOString(), task, ok: HELP_OK(out) }));
      return json(HELP_OK(out) ? out : { fallback: true, reason: "unexpected reply" });
    }
    return json({ error: "unknown task" }, 400);
  } catch (e) {
    // Any AI failure falls back to the app's rules; the reason is logged for the developer.
    console.error(e);
    return json({ fallback: true, reason: String(e.message || e).slice(0, 200) });
  }
};
