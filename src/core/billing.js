// Packages and payments (PKG-01 to PKG-06) and FI assessment billing (FIW-05).
import { round, yearsBetween } from "./util.js";

export const annualFromMonthly = (monthly, discountPct = 10) => round(monthly * 12 * (1 - discountPct / 100));

// ---------------------------------------------------------------- FSP packages and founding partners (V13)
// Each package has a monthly fee, free Passport views per billing month and a price for each further view.
// One business opened again by the same FSP within 24 hours counts once. Each view stores the tariff used that day,
// so a later price change never alters an old bill. Founding partners (Business Plan, 26 Nov 2026):
//   Platinum (4 seats, TZS 250m): subscription and view fees waived in Years 1 to 3.
//   Partner (10 seats, TZS 125m): subscription waived in Years 1 to 3; views beyond the free allowance at the
//   Enterprise rate less 50% in Year 1 and 25% in Years 2 and 3.
// Year 1 starts at go-live (settings.goLiveDate), not at signing.
export const REPEAT_HOURS = 24;
export function fiPackage(state, fi) {
  return state.packages.fi.find((p) => p.id === fi.packageId) || null;
}
export function foundingYear(state, fi, todayISO) {
  const start = fi.foundingStart || state.settings.goLiveDate || fi.joinedAt || todayISO;
  if (todayISO < start) return 1;
  return yearsBetween(start, todayISO) + 1;
}
export function tierOf(state, fi) {
  const id = fi.sponsorTier === "vip" ? "platinum" : fi.sponsorTier || "standard";
  return state.packages.sponsorTiers.find((t) => t.id === id) || null;
}
const enterpriseRate = (state) => state.packages.fi.find((p) => p.id === "enterprise")?.perAssessment ?? 1000;
// The charge for the next view this billing month (free, waived, reduced or full price), with the tariff used.
export function viewCharge(state, fi, todayISO, usedThisMonth) {
  const pkg = fiPackage(state, fi);
  if (!pkg) return { fee: 0, free: false, reason: "no package", tariff: null };
  const tariff = { packageId: pkg.id, monthly: pkg.monthly, freeViews: pkg.freeViews || 0, perAssessment: pkg.perAssessment };
  const tier = tierOf(state, fi);
  const year = foundingYear(state, fi, todayISO);
  if (tier?.id === "platinum" && year <= 3) return { fee: 0, free: true, reason: "platinum", tariff };
  if (usedThisMonth < (pkg.freeViews || 0)) return { fee: 0, free: true, reason: "included", tariff };
  if (tier?.id === "partner" && year <= 3) {
    const cut = year <= 1 ? tier.viewDiscountY1 ?? 50 : tier.viewDiscountY23 ?? 25;
    return { fee: Math.min(pkg.perAssessment, round(enterpriseRate(state) * (1 - cut / 100))), free: false, reason: "partner", tariff };
  }
  return { fee: pkg.perAssessment, free: false, reason: "extra", tariff };
}
// Kept for screens that show "the price of a view now".
export function assessmentFee(state, fi, todayISO) {
  const used = (state.assessments || []).filter((a) => a.fiId === fi.id && a.date.slice(0, 7) === todayISO.slice(0, 7)).length;
  return viewCharge(state, fi, todayISO, used).fee;
}
// A view counts once per business per FSP within 24 hours.
export function needsAssessment(state, fiId, businessId, nowIso) {
  const now = Date.parse(nowIso.length > 10 ? nowIso : `${nowIso}T12:00:00Z`);
  return !(state.assessments || []).some((a) => a.fiId === fiId && a.businessId === businessId && now - Date.parse(a.at) < REPEAT_HOURS * 3600000);
}
export function viewsThisMonth(state, fiId, monthKeyStr) {
  const list = (state.assessments || []).filter((a) => a.fiId === fiId && a.date.startsWith(monthKeyStr));
  return { list, used: list.length, free: list.filter((a) => a.free).length, paid: list.filter((a) => !a.free).length, paidTotal: list.reduce((t, a) => t + (a.fee || 0), 0) };
}
export function subscriptionFee(state, fi, todayISO) {
  const pkg = fiPackage(state, fi);
  if (!pkg) return { full: 0, due: 0, waived: false };
  const full = fi.billing === "annual" ? round(pkg.annual / 12) : pkg.monthly;
  const tier = tierOf(state, fi);
  const waived = ["platinum", "partner"].includes(tier?.id) && foundingYear(state, fi, todayISO) <= 3;
  return { full, due: waived ? 0 : full, waived };
}
export function fiBill(state, fi, monthKeyStr, todayISO) {
  const pkg = fiPackage(state, fi);
  const sub = subscriptionFee(state, fi, todayISO);
  const views = viewsThisMonth(state, fi.id, monthKeyStr);
  // Optional services, off unless switched on after partner agreement.
  const fees = state.settings.fiFees || {};
  const mine = (state.loans || []).filter((l) => l.fiId === fi.id);
  const disbursements = fees.disbursementOn ? mine.filter((l) => l.disbursedAt && l.disbursedAt.startsWith(monthKeyStr)).map((l) => ({ loanId: l.id, businessId: l.businessId, amount: l.offer.principal, fee: round((l.offer.principal * fees.disbursementPct) / 100) })) : [];
  const collections = fees.collectionOn ? mine.flatMap((l) => (l.schedule || []).filter((i) => i.paidAt && i.paidAt.startsWith(monthKeyStr)).map((i) => ({ loanId: l.id, businessId: l.businessId, n: i.n, amount: i.amount, fee: round((i.amount * fees.collectionPct) / 100) }))) : [];
  const disbursementTotal = disbursements.reduce((t, x) => t + x.fee, 0);
  const collectionTotal = collections.reduce((t, x) => t + x.fee, 0);
  const tier = tierOf(state, fi);
  return {
    pkg, tier, subscriptionFull: sub.full, subscription: sub.due, subscriptionWaived: sub.waived, freeAllowance: pkg?.freeViews || 0,
    assessments: views.list, viewsUsed: views.used, viewsFree: views.free, viewsPaid: views.paid, assessmentTotal: views.paidTotal,
    disbursements, disbursementTotal, collections, collectionTotal, total: sub.due + views.paidTotal + disbursementTotal + collectionTotal,
    discount: 0
  };
}
// The cheapest package for a number of views a month (the app suggests a change when the last 3 months show it).
export function cheapestPackageFor(state, views) {
  return [...state.packages.fi].map((p) => ({ p, cost: p.monthly + Math.max(0, views - (p.freeViews || 0)) * p.perAssessment })).sort((a, b) => a.cost - b.cost)[0];
}
export function sponsorCounts(state) {
  const c = { platinum: 0, partner: 0 };
  for (const fi of state.fis || []) { const t = fi.sponsorTier === "vip" ? "platinum" : fi.sponsorTier; if (c[t] != null) c[t]++; }
  return c;
}
export function canAssignTier(state, fi, tierId) {
  if (tierId === "standard") return true;
  const tier = state.packages.sponsorTiers.find((t) => t.id === tierId);
  if (!tier) return false;
  const counts = sponsorCounts(state);
  const already = (fi.sponsorTier === "vip" ? "platinum" : fi.sponsorTier) === tierId ? 1 : 0;
  return counts[tierId] - already < tier.max;
}
// Legacy name kept for older screens: the percentage off the subscription now.
export function sponsorDiscountPct(state, fi, todayISO) {
  return subscriptionFee(state, fi, todayISO).waived ? 100 : 0;
}

// Business package active on a date (PKG-02). Basic is always active.
export function activePackage(state, business, todayISO) {
  const subs = (state.subscriptions || []).filter((s) => s.ownerId === business.id && s.status === "active" && s.from <= todayISO && s.to >= todayISO);
  return subs.length ? subs[subs.length - 1].packageId : "basic";
}

// ---------------------------------------------------------------- What each business package gives (decided 11 Nov 2026)
// Recording, the daily close, on-screen reports, the credit passport, loan requests and supplier quotes stay free so
// every business can join; paid packages add things that save time or produce a document someone else asks for.
// The benefits are fixed here, in the rules, so a package always unlocks exactly what its card says.
export const FREE_BENEFITS = [
  { en: "Record money in and out by typing or voice, with no limit", sw: "Andika pesa zinazoingia na kutoka kwa kuandika au sauti, bila kikomo" },
  { en: "Close your day and see your reports on screen", sw: "Funga siku yako na uone ripoti zako kwenye skrini" },
  { en: "Credit passport, loan requests and supplier quotes", sw: "Pasipoti ya mkopo, maombi ya mkopo na kotesheni za wasambazaji" },
  { en: "Help by WhatsApp, phone and questions", sw: "Msaada kwa WhatsApp, simu na maswali" }
];
export const FEATURES = {
  pdf: { en: "Download or print your statements as PDF", sw: "Pakua au chapisha taarifa zako kama PDF", note: { en: "Income statement, balance sheet and cash flow for a bank, TRA, a tender or a landlord", sw: "Taarifa ya mapato, mali na madeni, na mtiririko wa pesa kwa benki, TRA, zabuni au mwenye nyumba" } },
  upload: { en: "Upload bank and mobile money statements", sw: "Pakia taarifa za benki na pesa ya simu", note: { en: "The lines are read for you instead of typed one by one", sw: "Mistari inasomwa kwa ajili yako badala ya kuandikwa moja moja" } },
  trend: { en: "12-month trend and month comparison", sw: "Mwenendo wa miezi 12 na kulinganisha miezi", note: { en: "Sales, costs, profit and money at the end of each month", sw: "Mauzo, gharama, faida na pesa mwishoni mwa kila mwezi" } },
  analysis: { en: "Financial analysis: key ratios and trends", sw: "Uchambuzi wa fedha: uwiano muhimu na mwenendo", note: { en: "Margins, stock, customer and cash days, debt, growth, explained in plain words with what to do", sw: "Faida kwa mauzo, stoku, siku za wateja na pesa, madeni, ukuaji, kwa maneno rahisi na cha kufanya" } },
  team: { en: "Up to 3 staff sign-ins", sw: "Hadi wafanyakazi 3 kuingia" },
  fastCheck: { en: "Faster TijaPass check of your records", sw: "Ukaguzi wa haraka wa kumbukumbu zako na TijaPass", note: { en: "You move up the list to be checked; it never changes your rating", sw: "Unapanda kwenye orodha ya kukaguliwa; haibadilishi kiwango chako" } },
  prioritySupport: { en: "Priority support, answered the same day", sw: "Msaada wa kipaumbele, unajibiwa siku hiyohiyo" }
};
FEATURES.team.note = { en: "Each has their own phone and PIN and can record and close the day; only the owner changes the profile, money accounts, loans and packages", sw: "Kila mmoja ana simu na PIN yake na anaweza kuandika na kufunga siku; mmiliki pekee ndiye hubadilisha wasifu, akaunti za pesa, mikopo na vifurushi" };
// Short names for the package cards ("Everything in Basic, plus …").
const SHORT = { pdf: ["PDF statements", "taarifa za PDF"], upload: ["statement upload", "kupakia taarifa"], trend: ["the 12-month trend", "mwenendo wa miezi 12"], analysis: ["financial analysis", "uchambuzi wa fedha"], team: ["3 staff sign-ins", "wafanyakazi 3 kuingia"], fastCheck: ["a faster TijaPass check", "ukaguzi wa haraka wa TijaPass"], prioritySupport: ["priority support", "msaada wa kipaumbele"] };
FEATURES.verified = { en: "Monthly officer visit, Records Rating and a verified Passport for lenders", sw: "Ziara ya afisa kila mwezi, Kiwango cha Kumbukumbu na Pasipoti iliyohakikiwa kwa taasisi za fedha", note: { en: "Without it your Passport shows your own figures, marked not verified", sw: "Bila hii Pasipoti yako inaonyesha takwimu zako mwenyewe, zikiwa hazijahakikiwa" } };
FEATURES.coach = { en: "Full money coach: weekly advice, savings goals and shortfall alerts", sw: "Mshauri kamili wa biashara: ushauri wa kila wiki, malengo ya akiba na tahadhari za upungufu" };
FEATURES.fastCheck.note = { en: "Faster service only. It never changes your score, your rating or the lender's decision", sw: "Ni huduma ya haraka tu. Haibadilishi alama, kiwango wala uamuzi wa mkopeshaji" };
SHORT.verified = ["the monthly visit and verified Passport", "ziara ya kila mwezi na Pasipoti iliyohakikiwa"];
SHORT.coach = ["the full money coach", "mshauri kamili wa biashara"];
for (const [k, [en, sw]] of Object.entries(SHORT)) FEATURES[k].short = { en, sw };
// V13, aligned with the Business Plan: the TZS 5,000 Verified plan carries the monthly officer visit, the Records
// Rating and the verified Passport, so every visit is paid for. Premium Plus (TZS 10,000) adds analysis, the full
// money coach, staff sign-ins, a faster check (service only, never a better score) and priority support.
const PAID = ["pdf", "upload", "trend"];
export const PACKAGE_FEATURES = { basic: [], day: PAID, week: PAID, month: [...PAID, "verified"], premium: [...PAID, "verified", "analysis", "coach", "team", "fastCheck", "prioritySupport"] };
export const PACKAGE_RANK = { basic: 0, day: 1, week: 2, month: 3, premium: 4 };
export const TEAM_MAX = 3;

export const featuresOf = (packageId) => PACKAGE_FEATURES[packageId] || [];
// A feature that is switched off (upload) is off for every package (V13).
export const hasFeature = (state, business, feature, todayISO) => !!business && featuresOf(activePackage(state, business, todayISO)).includes(feature) && !(feature === "upload" && !state.settings?.switches?.upload?.on);
// The cheapest package that gives a feature (for "Get a Day pass" or "See Premium").
export const cheapestWith = (state, feature) => (state.packages?.business || []).filter((p) => p.price > 0 && featuresOf(p.id).includes(feature)).sort((a, b) => a.price - b.price)[0] || null;
// The active subscription (to show its end date).
export function activeSubscription(state, business, todayISO) {
  const subs = (state.subscriptions || []).filter((s) => s.ownerId === business?.id && s.status === "active" && s.from <= todayISO && s.to >= todayISO);
  return subs[subs.length - 1] || null;
}
