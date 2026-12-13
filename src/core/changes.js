// V13 change requests (review: "Change requests, approvals and escalation limits").
// The "Why?" box becomes a short list of reasons for each detail, with one or two follow-up questions. The rules
// sort each change into Level 0 to 3, and a pre-check (rules here; AI in the live service) looks at the answers.
//   Level 0  rules and AI, logged: low-risk details of a Basic (unverified) business when the pre-check is satisfied
//   Level 1  the business's own officer
//   Level 2  Data Admin
//   Level 3  Super user
// AI never declines and never approves identity, ownership, consent or money; only people do.
import { addDays, daysBetween } from "./util.js";

const r = (code, en, sw) => ({ code, en, sw });
const q = (key, en, sw, kind = "text") => ({ key, en, sw, kind });
export const REASONS = {
  businessName: { reasons: [r("spelling", "Spelling correction", "Kurekebisha tahajia"), r("brela", "Registered a new name with BRELA", "Nimesajili jina jipya BRELA"), r("brand", "New brand", "Jina jipya la biashara"), r("newOwner", "New owner", "Mmiliki mpya")], questions: [q("doc", "Upload the BRELA certificate (if registered)", "Pakia cheti cha BRELA (kama umesajili)", "photo")] },
  sector: { reasons: [r("newActivity", "Started a new main activity", "Nimeanza shughuli kuu mpya"), r("mostSales", "Most sales now come from another activity", "Mauzo mengi sasa yanatoka shughuli nyingine"), r("wrong", "Chose wrongly at registration", "Nilichagua vibaya wakati wa kujisajili")], questions: [q("share", "Share of sales from the new activity (%)", "Asilimia ya mauzo kutoka shughuli mpya (%)", "number")] },
  businessType: { reasons: [r("newActivity", "Started a new main activity", "Nimeanza shughuli kuu mpya"), r("mostSales", "Most sales now come from another activity", "Mauzo mengi sasa yanatoka shughuli nyingine"), r("wrong", "Chose wrongly at registration", "Nilichagua vibaya wakati wa kujisajili")], questions: [q("share", "Share of sales from the new activity (%)", "Asilimia ya mauzo kutoka shughuli mpya (%)", "number")] },
  gps: { reasons: [r("moved", "Moved to new premises", "Nimehamia sehemu mpya"), r("branch", "Opened a second branch", "Nimefungua tawi la pili"), r("wrong", "Location was wrong at registration", "Mahali palikosewa wakati wa kujisajili")], questions: [q("date", "Date of the move", "Tarehe ya kuhama", "date"), q("landmark", "New landmark", "Alama maarufu ya karibu")] },
  region: { reasons: [r("moved", "Moved to new premises", "Nimehamia sehemu mpya"), r("branch", "Opened a second branch", "Nimefungua tawi la pili"), r("wrong", "Region was wrong at registration", "Mkoa ulikosewa wakati wa kujisajili")], questions: [q("date", "Date of the move", "Tarehe ya kuhama", "date"), q("landmark", "New landmark", "Alama maarufu ya karibu")] },
  phone: { reasons: [r("lost", "Lost phone or SIM", "Nimepoteza simu au laini"), r("network", "Changed network", "Nimebadilisha mtandao"), r("notMine", "Old number no longer mine", "Namba ya zamani si yangu tena")], questions: [] },
  owners: { reasons: [r("joined", "New partner joined", "Mbia mpya amejiunga"), r("left", "Partner left", "Mbia ameondoka"), r("shares", "Shares changed", "Asilimia za umiliki zimebadilika"), r("inheritance", "Inheritance", "Urithi"), r("correction", "Correction", "Marekebisho")], questions: [] },
  legalForm: { reasons: [r("registered", "Registered a company or partnership", "Nimesajili kampuni au ubia"), r("correction", "Correction", "Marekebisho")], questions: [q("doc", "Upload the certificate", "Pakia cheti", "photo")] },
  registrationNo: { reasons: [r("renewed", "Licence renewed", "Leseni imehuishwa"), r("registered", "Newly registered", "Nimesajili sasa"), r("correction", "Correction", "Marekebisho")], questions: [q("doc", "Upload the licence", "Pakia leseni", "photo")] },
  monthsOperating: { reasons: [r("correction", "Correction", "Marekebisho")], questions: [q("year", "Year the business started", "Mwaka biashara ilipoanza", "number")] },
  opening: { reasons: [r("counting", "Counting mistake", "Kosa la kuhesabu"), r("forgot", "Forgot an asset or a debt", "Nilisahau mali au deni"), r("account", "Wrong account", "Akaunti isiyo sahihi")], questions: [q("item", "Which item and by how much", "Kipi na kwa kiasi gani")] },
  closeChannel: { reasons: [r("providerClosed", "Provider closed it", "Mtoa huduma ameifunga"), r("unused", "No longer used", "Haitumiki tena"), r("movedBank", "Moved to another bank", "Nimehamia benki nyingine")], questions: [] },
  correction: { reasons: [r("amount", "Wrong amount", "Kiasi kimekosewa"), r("date", "Wrong date", "Tarehe imekosewa"), r("kind", "Wrong kind of entry", "Aina ya muamala imekosewa"), r("duplicate", "Recorded twice", "Imeingizwa mara mbili")], questions: [] }
};
export const reasonLabel = (field, code) => (REASONS[field]?.reasons || []).find((x) => x.code === code) || null;

// Details whose change touches identity, ownership or money never go to the pre-check alone.
export const IDENTITY_FIELDS = ["owners", "phone", "nida"];
const LEVEL2_FIELDS = ["legalForm", "registrationNo", "region"];
const LEVEL1_FIELDS = ["businessName", "sector", "businessType", "gps", "monthsOperating"];

export const hasLiveLoan = (d, businessId) => (d.loans || []).some((l) => l.businessId === businessId && ["requested", "offered", "accepted", "disbursed"].includes(l.status));

// Money moved by approved or waiting changes of this business in the last N days (stops splitting a big change).
export function recentChangeAmount(d, businessId, todayISO, days) {
  const since = addDays(todayISO, -days);
  return (d.changeRequests || []).filter((c) => c.businessId === businessId && ["pending", "approved"].includes(c.status) && String(c.at).slice(0, 10) >= since).reduce((t, c) => t + Math.abs(Number(c.amount) || 0), 0);
}

// The level of a change. `amount` is what it moves in shillings (0 for profile details).
export function changeLevel(d, business, { type, field, amount = 0, fraud = false, proposerRole = "business", verifiedBase = 0 }, todayISO) {
  const L = d.settings.changeLimits || {};
  const live = hasLiveLoan(d, business.id);
  if (fraud) return 3;
  if (type === "profile") {
    if (IDENTITY_FIELDS.includes(field)) return live ? 3 : 2;
    if (LEVEL2_FIELDS.includes(field)) return 2;
    if (LEVEL1_FIELDS.includes(field)) return 1;
    return 2;
  }
  // Money changes: cumulative over the window, plus a relative test against the verified balance.
  const total = Math.abs(amount) + recentChangeAmount(d, business.id, todayISO, L.windowDays ?? 30);
  let level;
  if (total > (L.l3Any ?? 10000000) || (total > (L.l2Max ?? 3000000) && live)) level = 3;
  else if (total > (L.l2Max ?? 3000000)) level = 3;
  else if (type === "closeChannel") level = 1;
  else if (type === "stock") level = proposerRole === "officer" ? 2 : total <= (L.l1Stock ?? 1000000) ? 1 : 2;
  else if (total <= (L.l1Entry ?? 500000)) level = 1;
  else level = 2;
  if (type === "opening") level = Math.max(level, 2);
  if (verifiedBase > 0 && Math.abs(amount) > verifiedBase * ((L.relativePct ?? 10) / 100)) level = Math.min(3, level + 1);
  return level;
}

// A request not decided within its time limit moves up one level, and the owner sees where it is.
export function effectiveLevel(d, cr, todayISO) {
  const sla = d.settings.changeLimits?.slaDays || { 1: 2, 2: 3, 3: 5 };
  let lvl = cr.level ?? 2;
  let start = String(cr.at).slice(0, 10);
  while (lvl < 3 && daysBetween(start, todayISO) > (sla[lvl] ?? 3)) { start = addDays(start, sla[lvl] ?? 3); lvl += 1; }
  return lvl;
}

// The pre-check (rules; the live service adds an AI read of the answers). Satisfied only when every check passes.
export function precheck(d, business, field, value, answer, todayISO) {
  const notes = [];
  const reasons = REASONS[field];
  if (reasons && !reasonLabel(field, answer?.code)) notes.push({ en: "No reason chosen", sw: "Sababu haijachaguliwa" });
  const recent = (business.profile.history?.[field] || []).filter((h) => daysBetween(String(h.at).slice(0, 10), todayISO) <= 90).length;
  if (recent >= 2) notes.push({ en: `This detail changed ${recent} times in 90 days`, sw: `Taarifa hii imebadilika mara ${recent} ndani ya siku 90` });
  if (hasLiveLoan(d, business.id)) notes.push({ en: "There is an open loan request or loan", sw: "Kuna ombi la mkopo au mkopo unaoendelea" });
  for (const qq of reasons?.questions || []) {
    if (qq.kind === "photo" && answer?.code === "brela" && !answer?.answers?.[qq.key]) notes.push({ en: "Document not attached", sw: "Hati haijaambatishwa" });
    if (qq.kind === "number" && qq.key === "share" && answer?.answers?.share !== undefined && Number(answer.answers.share) < 50 && answer.code === "mostSales") notes.push({ en: "Says most sales, but gives under 50%", sw: "Anasema mauzo mengi, lakini ametaja chini ya 50%" });
    if (qq.kind === "date" && answer?.answers?.[qq.key] && answer.answers[qq.key] > todayISO) notes.push({ en: "Date of the move is in the future", sw: "Tarehe ya kuhama ni ya baadaye" });
  }
  return { ok: notes.length === 0, notes, engine: "rules" };
}

export const LEVEL_NAMES = {
  0: { en: "Applied by the rules", sw: "Imetumika na kanuni" },
  1: { en: "Your officer", sw: "Afisa wako" },
  2: { en: "Data Admin", sw: "Msimamizi wa Data" },
  3: { en: "Super user", sw: "Msimamizi Mkuu" }
};
