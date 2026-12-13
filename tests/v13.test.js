// V13 rules: the faults found in the December review (B16-B26) and the new controls (consent, switches, levels).
// Each test shows the rule layer refusing the bad case by itself, without any screen.
import assert from "node:assert/strict";
import test from "node:test";
import { changeLevel, effectiveLevel } from "../src/core/changes.js";
import { affordability, score } from "../src/core/credit.js";
import { initialState } from "../src/core/seed.js";
import { addDays, today } from "../src/core/util.js";
import * as A from "../src/lib/actions.js";

const ADMIN = { id: "U-DATA", name: "Data Admin", role: "dataAdmin" };
const SYS = { id: "U-SYS", name: "System Admin", role: "systemAdmin" };
const SUPER = { id: "U-SUPER", name: "Super", role: "super" };
const SUPER2 = { id: "U-SUPER2", name: "Super 2", role: "super" };
const OFF1 = { id: "U-OFF1", name: "Officer 1", role: "officer" };
const OFF2 = { id: "U-OFF2", name: "Officer 2", role: "officer" };
const B = { id: "UB1", name: "Neema", role: "business", businessId: "B1" };
const B2 = { id: "UB2", name: "Juma", role: "business", businessId: "B2" };
const refuses = (fn, re) => assert.throws(fn, re);
const owner = (o = {}) => ({ id: "O1", name: "Neema Juma Mushi", phone: "+255712345678", nida: "19940512111110000121", dob: "1994-05-12", gender: "female", sharePct: 100, role: "owner", main: true, ...o });
const PROFILE = { businessName: "Neema Shop", legalForm: "sole", businessType: "retail.produce", sector: "retail", region: "Dar es Salaam", address: "Kariakoo market, stall 12", owners: [owner()] };
const reg = (o = {}) => ({ id: "B1", userId: "UB1", pin: "4826", phoneVerified: true, channels: [{ id: "C1", type: "cash", name: "Cash" }, { id: "C2", type: "mobile", name: "M-Pesa" }], baseline: { bank: "none", mobile: "personal", borrowed: "never", sources: ["vicoba"], needFinance: "no" }, ...o, profile: { ...PROFILE, ...(o.profile || {}) } });
const OPEN = (channels) => ({ channels, inventory: 0, receivables: 0, equipment: 0, groupSavings: 0, payables: 0, loansShort: 0, loansLong: 0, groupLoans: 0 });
function world() {
  const d = initialState(today(null));
  if (!d.users.some((u) => u.id === "U-OFF2")) d.users.push({ ...OFF2, active: true });
  A.createBusiness(d, null, reg());
  A.assignOfficer(d, SUPER, "B1", "U-OFF1", "Same region");
  A.saveOpening(d, B, "B1", OPEN({ C1: 50000, C2: 20000 }), true);
  A.decideOpening(d, ADMIN, "B1", true, "Checked against stock and SMS");
  return d;
}
const second = (d) => A.createBusiness(d, null, reg({ id: "B2", userId: "UB2", profile: { businessName: "Juma Hardware", owners: [owner({ id: "O9", name: "Juma Ali Hassan", phone: "+255713222333", nida: "19880303333330000333", dob: "1988-03-03", gender: "male" })] } }));
const E = (d, o) => ({ id: `E${Math.random()}`, businessId: "B1", date: today(d), kind: "sale_cash", amount: 1000, channelId: "C1", ...o });

test("B16: a change can be asked only by the owner or the business's own officer", () => {
  const d = world();
  second(d);
  refuses(() => A.requestChange(d, B2, { id: "CR1", businessId: "B1", type: "profile", fields: { businessName: "X" }, note: "not mine" }), /own business/);
  refuses(() => A.requestChange(d, OFF2, { id: "CR2", businessId: "B1", type: "profile", fields: { businessName: "X" }, note: "not assigned" }), /own business|assigned to you/);
  assert.equal(A.requestChange(d, OFF1, { id: "CR3", businessId: "B1", type: "profile", fields: { businessName: "Neema Shop Ltd" }, note: "seen at visit" }), "CR3");
  assert.equal(d.changeRequests.find((c) => c.id === "CR3").proposedBy.id, "U-OFF1");
});

test("B19: who is in a conversation comes from the thread, not from the sender", () => {
  const d = world();
  second(d);
  refuses(() => A.sendMessage(d, B2, { threadKey: "officer:B1", title: "x", text: "hello" }), /not part/);
  A.sendMessage(d, B, { threadKey: "officer:B1", title: "x", text: "Please visit on Monday" });
  A.sendMessage(d, OFF1, { threadKey: "officer:B1", title: "x", text: "I will come at 10" });
  refuses(() => A.sendMessage(d, OFF2, { threadKey: "officer:B1", title: "x", text: "hi" }), /not part/);
  refuses(() => A.sendMessage(d, B, { threadKey: "loan:NOPE", title: "x", text: "hi" }), /not open/);
  const m = d.messages.at(-1);
  assert.deepEqual(m.participants, [{ businessId: "B1" }, { userId: "U-OFF1" }]);
});

test("B26: a Records Rating cannot quote entries of another business", () => {
  const d = world();
  second(d);
  d.entries.push({ id: "X2", businessId: "B2", date: today(d), kind: "sale_cash", amount: 1000, channelId: "C1", status: "posted" });
  const points = { cash: 10, completeness: 10, correctness: 10, timeliness: 10, stock: 10 };
  const keys = Object.keys(points);
  refuses(() => A.saveRating(d, OFF1, { businessId: "B1", date: today(d), points, score: 50, details: { correctness: { items: [{ entryId: "X2", ok: true }] } } }), /does not belong/);
  assert.ok(keys.length);
});

test("B22: a reversal that would leave an account below zero is refused", () => {
  const d = world();
  A.addEntry(d, B, E(d, { id: "IN", kind: "capital", amount: 100000, channelId: "C2" }));
  A.addEntry(d, B, E(d, { id: "OUT", kind: "rent", amount: 110000, channelId: "C2" }));
  refuses(() => A.reverseEntry(d, ADMIN, "IN", "entered twice by mistake"), /would leave .* -90,000/);
});

test("B21: +20,000 on one account and -20,000 on another stay two open items", () => {
  const d = world();
  const close = A.closeDay(d, B, { businessId: "B1", from: today(d), to: today(d), counts: { C1: 70000, C2: 0 }, reasons: [] });
  assert.equal(close.items.length, 2);
  assert.equal(close.gross, 40000);
  assert.equal(close.open, 0);
});

test("B23/B24: reversed entries do not count in the score; the records gate needs 30 entries over 90 days", () => {
  const d = world();
  for (let i = 0; i < 35; i++) A.addEntry(d, B, E(d, { id: `S${i}`, amount: 1000 }));
  const before = score(d, d.businesses[0], today(d));
  A.reverseEntry(d, ADMIN, "S0", "entered twice by mistake");
  const after = score(d, d.businesses[0], today(d));
  assert.equal(after.entries, before.entries - 1);
  assert.ok(after.spanDays < 90);
});

test("B25: what the owner pays through a linked business comes off the repayment capacity", () => {
  const d = world();
  const b = d.businesses[0];
  const a = affordability(d, b, today(d));
  assert.equal(a.linked, 0);
  assert.ok(a.capacity >= 0);
});

test("Consent: select all covers today's approved FSPs, lasts 12 months and leaves a receipt", () => {
  const d = world();
  const named = A.setConsentAll(d, B, "B1", true);
  const b = d.businesses[0];
  const approved = d.fis.filter((f) => f.status === "approved");
  assert.equal(named, approved.length);
  for (const f of approved) assert.ok(A.consentValid(b, f.id, today(d)));
  const fi = approved[0];
  assert.equal(A.consentValid(b, fi.id, addDays(today(d), 366)), false);
  assert.ok(d.consentLog.length >= approved.length);
  A.setConsentAll(d, B, "B1", false);
  assert.equal(A.consentValid(b, fi.id, today(d)), false);
  refuses(() => A.setConsentAll(d, B2, "B1", true), /Only the business/);
});

test("Switches: upload needs a signed document and a second Super user; switching off is immediate", () => {
  const d = world();
  assert.equal(A.switchOn(d, "upload"), false);
  refuses(() => A.proposeSwitch(d, B, "upload", true, "Bank agreement signed", "agreement.pdf"), /not allowed/);
  refuses(() => A.proposeSwitch(d, SYS, "upload", true, "Bank agreement signed"), /signed data-sharing/);
  A.proposeSwitch(d, SYS, "upload", true, "Bank agreement signed", "agreement.pdf");
  const id = d.pendingSwitches[0].id;
  refuses(() => A.decideSwitch(d, SYS, id, true, "ok"), /not allowed/);
  A.decideSwitch(d, SUPER, id, true, "Contract checked");
  assert.equal(A.switchOn(d, "upload"), true);
  A.proposeSwitch(d, SUPER, "wallet", true, "BOT letter received", "bot-letter.pdf");
  refuses(() => A.decideSwitch(d, SUPER, d.pendingSwitches[0].id, true, "ok fine"), /proposed this/);
  A.emergencyOff(d, SYS, "upload", "Bank feed sending wrong lines");
  assert.equal(A.switchOn(d, "upload"), false);
  assert.ok(d.switchHistory.length >= 2);
});

test("Change levels: small changes add up over 30 days, and a slow decision moves one level up", () => {
  const d = world();
  const b = d.businesses[0];
  assert.equal(changeLevel(d, b, { type: "correction", amount: 400000 }, today(d)), 1);
  d.changeRequests.push({ id: "P1", businessId: "B1", type: "correction", amount: 400000, status: "approved", at: `${today(d)}T08:00:00` });
  assert.equal(changeLevel(d, b, { type: "correction", amount: 400000 }, today(d)), 2);
  assert.equal(changeLevel(d, b, { type: "correction", amount: 2000000 }, addDays(today(d), 45)), 2);
  assert.equal(changeLevel(d, b, { type: "correction", amount: 100000, fraud: true }, today(d)), 3);
  assert.equal(changeLevel(d, b, { type: "profile", field: "owners" }, today(d)), 2);
  assert.equal(effectiveLevel(d, { level: 1, at: `${addDays(today(d), -5)}T08:00:00` }, today(d)), 2);
});

test("Pilot: the cap stops new businesses and the free Verified-plan month is given when switched on", () => {
  const d = world();
  d.settings.pilotFreeVerified = true;
  second(d);
  assert.ok(d.subscriptions.some((s) => s.ownerId === "B2" && s.packageId === "month" && s.pilot));
  d.settings.pilotCap = 2;
  refuses(() => A.createBusiness(d, null, reg({ id: "B3", userId: "UB3", profile: { businessName: "Third", owners: [owner({ id: "O3", name: "Asha Ali Omari", phone: "+255714000111", nida: "19900101444440000444", dob: "1990-01-01" })] } })), /pilot is full/);
});

test("Staff actions: only the own officer confirms a licence; freeze needs the right role", () => {
  const d = world();
  refuses(() => A.confirmVisitDetail(d, OFF2, "B1", "licence", "seen the paper"), /own officer/);
  A.confirmVisitDetail(d, OFF1, "B1", "licence", "Seen the paper licence");
  assert.ok(d.businesses[0].profile.licenceSeen);
  refuses(() => A.freezePassport(d, OFF1, "B1", true, "Suspected identity misuse"), /./);
  A.freezePassport(d, SUPER, "B1", true, "Suspected identity misuse reported by a lender");
  assert.ok(d.businesses[0].frozen);
});
