// V13 money coach (Mshauri wa Biashara) and affordability check (Je, naweza kulipa?). Everything comes from the
// owner's own records; nothing here approves or refuses a loan.
import { balancesAt, bookEntries, incomeStatement } from "./accounting.js";
import { affordability, schedule } from "./credit.js";
import { KINDS } from "./kinds.js";
import { addDays, sum } from "./util.js";

export function coach(state, business, todayISO) {
  const wk = (from, to) => incomeStatement(state, business.id, from, to);
  const thisWeek = wk(addDays(todayISO, -6), todayISO);
  const lastWeek = wk(addDays(todayISO, -13), addDays(todayISO, -7));
  const entries = bookEntries(state, business.id, todayISO, addDays(todayISO, -6)).filter((e) => !e.contra && !e.reversedBy);
  const home = sum(entries.filter((e) => e.kind === "drawings"), (e) => e.amount);
  // Best sellers: the words that come up most in this week's sales descriptions.
  const words = new Map();
  for (const e of entries.filter((x) => KINDS[x.kind]?.flow === "in" && /sale/.test(x.kind))) for (const w of String(e.description || "").toLowerCase().split(/[^a-zÀ-ɏ]+/).filter((x) => x.length > 3 && !["nimeuza", "sold", "cash", "elfu", "customers", "goods", "walk", "kwa", "bidhaa"].includes(x))) words.set(w, (words.get(w) || 0) + e.amount);
  const best = [...words.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w]) => w);
  // Money that must go out in the next 14 days: loan instalments and the usual monthly rent.
  const dues = [];
  for (const l of (state.loans || []).filter((x) => x.businessId === business.id && x.status === "disbursed")) for (const i of l.schedule || []) if (!i.paidAt && i.due >= todayISO && i.due <= addDays(todayISO, 14)) dues.push({ what: { en: "Loan instalment", sw: "Rejesho la mkopo" }, date: i.due, amount: i.amount });
  const rents = bookEntries(state, business.id, todayISO, addDays(todayISO, -62)).filter((e) => e.kind === "rent" && !e.contra);
  if (rents.length) { const last = rents[rents.length - 1]; const next = addDays(last.date, 30); if (next >= todayISO && next <= addDays(todayISO, 14)) dues.push({ what: { en: "Rent", sw: "Kodi ya pango" }, date: next, amount: last.amount }); }
  const bal = balancesAt(state, business.id, todayISO);
  const cash = Object.entries(bal).filter(([k]) => k.startsWith("ch:")).reduce((t, [, v]) => t + v, 0);
  const dueTotal = sum(dues, (x) => x.amount);
  const shortfall = Math.max(0, dueTotal - cash);
  const firstDue = dues.map((x) => x.date).sort()[0];
  const daysTo = firstDue ? Math.max(1, Math.round((Date.parse(firstDue) - Date.parse(todayISO)) / 86400000)) : 14;
  return { thisWeek, lastWeek, change: lastWeek.profit ? (thisWeek.profit - lastWeek.profit) / Math.abs(lastWeek.profit) : null, home, best, dues, dueTotal, cash, shortfall, setAside: shortfall ? Math.ceil(shortfall / daysTo / 500) * 500 : 0, daysTo };
}

// Before any loan request: the instalment, the total cost, the yearly rate, and whether it fits (green, amber, red).
export function affordCheck(state, business, todayISO, { amount, months, annualRate = 24, feePct = 2, frequency = "monthly" }) {
  const n = frequency === "weekly" ? Math.round(months * 52 / 12) : frequency === "daily" ? months * 30 : months;
  const sc = schedule({ principal: Number(amount) || 0, annualRate, frequency, instalments: Math.max(1, n), feePct, start: todayISO });
  const largest = Math.max(0, ...sc.rows.map((r) => r.amount));
  const perMonth = frequency === "weekly" ? (largest * 52) / 12 : frequency === "daily" ? largest * 30 : largest;
  const a = affordability(state, business, todayISO);
  const ratio = a.capacity > 0 ? perMonth / a.capacity : Infinity;
  const light = ratio <= 0.8 ? "green" : ratio <= 1 ? "amber" : "red";
  const years = Math.max(1 / 12, months / 12);
  return { instalment: largest, perMonth, totalRepay: sc.totalRepay, cost: sc.costOfCredit, yearlyPct: amount ? Math.round(((sc.costOfCredit / amount) / years) * 1000) / 10 : 0, capacity: a.capacity, light, rows: sc.rows };
}
