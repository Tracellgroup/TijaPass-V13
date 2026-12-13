// Business profile (ONB-08 to ONB-10), revised 29 Oct: business details first, then owners and management.
// Changes that fit the verified record apply at once and are logged; changes that contradict verified details
// (name, owners, ID, main phone, region) wait for Data Admin.
import { MapPin, Plus } from "lucide-react";
import { useState } from "react";
import { balanceSheet, channelBalance, openingLinesFor } from "../../core/accounting.js";
import { ACCOUNTS } from "../../core/kinds.js";
import { EDUCATION, LEGAL_FORMS, MAX_MONTHS_OPERATING, mainOwner, normPhone, ownersOf, validEmail, validPhone } from "../../core/people.js";
import { REGIONS } from "../../core/seed.js";
import { BUSINESS_TYPES, SECTORS, typeBelongs } from "../../core/sectors.js";
import { daysBetween, sum, today } from "../../core/util.js";
import { TEAM_MAX, hasFeature } from "../../core/billing.js";
import { LockedCard } from "./Benefits.jsx";
import { PROFILE_LABELS, addChannel, addMember, removeMember, teamOf, updateMember, changeProfile, confirmOwner, requestCheck, requestCloseChannel, setConsent, setConsentAll, consentValid } from "../../lib/actions.js";
import { LEVEL_NAMES, REASONS, effectiveLevel, reasonLabel } from "../../core/changes.js";
import { SectorPicker } from "../v13/SectorPicker.jsx";
import { myBusiness } from "../../lib/access.js";
import { getLocation } from "../../lib/files.js";
import { L, tl } from "../../lib/i18n.js";
import { useAction, useStore } from "../../lib/store.jsx";
import { AmountInput, Card, Chips, Confirm, Field, Money, Pill, RatingBadge, Select, StatusPill, StoredImage, Tabs, Text, fmtDate, fmtDateTime } from "../../ui/components.jsx";

// Months operating counts up by itself from joining (9 Nov, PRO-7).
export const monthsNow = (business, todayISO) => Number(business.profile.monthsOperating || 0) + Math.floor(daysBetween(business.startDate, todayISO) / 30.4);
const labelOf = (k) => L(PROFILE_LABELS[k] || k, { phone: "simu kuu", phone2: "simu ya pili", email: "barua pepe", businessName: "jina la biashara", businessType: "aina ya biashara", sector: "sekta", region: "mkoa", legalForm: "umiliki", registrationNo: "namba ya leseni au BRELA", gps: "mahali", owners: "wamiliki", monthsOperating: "miezi ya biashara", address: "anwani", closingTime: "muda wa kufunga" }[k] || k);
import { BankName, OPENING_FIELDS, OpeningForm, OwnerForm, PhoneCode, WALLETS } from "../Onboard.jsx";
import { OwnersTable } from "../admin/DataAdmin.jsx";

// V13: the last change of a detail shows under it (before, date, reason, who decided).
export function HistoryLine({ business, field }) {
  const h = business.profile.history?.[field]?.[0];
  if (!h) return null;
  return <div className="history-line">{L("Previously", "Awali")}: {h.before || "—"} · {L("changed", "ilibadilishwa")} {fmtDate(String(h.at).slice(0, 10))} · {L("Reason", "Sababu")}: {h.reason || "—"} · {h.level === 0 ? L("applied by the rules", "imetumika na kanuni") : `${L("approved by", "imeidhinishwa na")} ${h.by?.name || ""}`}</div>;
}

export function ProfileDetails({ business }) {
  const { state } = useStore();
  const p = business.profile;
  const H = ({ f }) => <HistoryLine business={business} field={f} />;
  const sector = SECTORS.find((x) => x.id === p.sector);
  const type = BUSINESS_TYPES.find((x) => x.id === p.businessType);
  const form = LEGAL_FORMS.find((x) => x.id === p.legalForm);
  const m = p.management || { managedBy: "owner", managers: [] };
  const main = mainOwner(p);
  return (
    <div className="stack">
      <Card title={L("Business", "Biashara")}>
        <div className="kv">
          <span>{L("Name", "Jina")}</span><span>{p.businessName}<H f="businessName" /></span>
          <span>{L("Ownership", "Umiliki")}</span><span>{tl(form) || "—"}<H f="legalForm" /></span>
          <span>{L("Licence, BRELA or TIN", "Leseni, BRELA au TIN")}</span><span>{p.registrationNo || p.licenceNo || "—"}{p.licenceNo && !p.licenceSeen ? <span className="small amber"> · {L("licence not yet seen by the officer", "leseni bado haijaonwa na afisa")}</span> : null}<H f="registrationNo" /></span>
          <span>{L("Type", "Aina")}</span><span>{tl(type) || "—"}{p.typeOther ? ` · ${p.typeOther}` : ""}{p.sectorReview ? <span className="small amber"> · {L("to be confirmed at the next visit", "itathibitishwa kwenye ziara ijayo")}</span> : null}<H f="businessType" /></span>
          <span>{L("Sector", "Sekta")}</span><span>{tl(sector) || "—"}<H f="sector" /></span>
          <span>{L("Region", "Mkoa")}</span><span>{p.region}<H f="region" /></span>
          <span>{L("Months operating", "Biashara ina miezi mingapi")}</span><span>{monthsNow(business, today(state))}<H f="monthsOperating" /></span>
          <span>{L("Staff (women, paid)", "Wafanyakazi (wanawake, wanaolipwa)")}</span><span>{p.staffTotal} ({p.staffWomen}, {p.staffPaid})</span>
          <span>{L("Address", "Anwani")}</span><span>{p.address || "—"}</span>
          <span>{L("Location", "Mahali")}</span><span>{p.gps ? <a href={`https://www.openstreetmap.org/?mlat=${p.gps.lat}&mlon=${p.gps.lng}#map=17/${p.gps.lat}/${p.gps.lng}`} target="_blank" rel="noreferrer">{L("Open map", "Fungua ramani")}</a> : "—"}</span>
          <span>{L("Closing time", "Muda wa kufunga")}</span><span>{business.closingTime}</span>
          <span>{L("Money accounts", "Akaunti za pesa")}</span><span>{business.channels.filter((c) => !c.archived).map((c) => c.name).join(", ")}</span>
          <span>{L("Second phone", "Simu ya pili")}</span><span>{p.phone2 || "—"}</span>
          <span>{L("Email", "Barua pepe")}</span><span>{p.email || "—"}</span>
          <span>{L("Joined", "Alijiunga")}</span><span>{fmtDate(business.startDate)}</span>
          <span>{L("Identity check", "Uhakiki wa utambulisho")}</span><span><StatusPill status={business.kyc?.status || "pending"} /></span>
        </div>
      </Card>
      <Card title={L("Owners", "Wamiliki")}>
        <div className="row mb">{main?.photoId && <StoredImage id={main.photoId} />}{main?.idPhotoId && <StoredImage id={main.idPhotoId} />}</div>
        <OwnersTable full owners={ownersOf(p)} />
      </Card>
      <Card title={L("Management", "Uendeshaji")}>
        <p>{m.managedBy === "owner" ? L("Run by the owner(s).", "Inaendeshwa na mmiliki au wamiliki wenyewe.") : m.managedBy === "manager" ? L("Run by a manager.", "Inaendeshwa na meneja.") : L("Run by the owners and a manager.", "Inaendeshwa na wamiliki na meneja.")}</p>
        {(m.managers || []).map((x) => <p key={x.id} className="small">{x.name} · {x.phone}{x.role ? ` · ${x.role}` : ""}</p>)}
      </Card>
    </div>
  );
}

// Details the business may change at once (logged, officer told).
function QuickDetails({ business }) {
  const { user } = useStore();
  const act = useAction();
  const p = business.profile;
  const [f, setF] = useState({ phone2: p.phone2 || "", email: p.email || "", address: p.address || "", closingTime: business.closingTime, staffTotal: p.staffTotal ?? "", staffWomen: p.staffWomen ?? "", staffPaid: p.staffPaid ?? "" });
  const changes = {};
  for (const k of ["email", "address", "closingTime"]) if ((f[k] ?? "") !== ((k === "closingTime" ? business.closingTime : p[k]) ?? "")) changes[k] = String(f[k]).trim();
  if ((f.phone2 ? normPhone(f.phone2) : "") !== (p.phone2 || "")) changes.phone2 = f.phone2 ? normPhone(f.phone2) : "";
  for (const k of ["staffTotal", "staffWomen", "staffPaid"]) if (Number(f[k] || 0) !== Number(p[k] || 0)) changes[k] = Number(f[k] || 0);
  const problem = f.phone2 && !validPhone(f.phone2) ? L("Check the second phone number.", "Hakiki namba ya simu ya pili.")
    : f.email && !validEmail(f.email) ? L("Check the email address, e.g. name@example.com.", "Hakiki barua pepe, k.m. jina@mfano.com.")
      : f.address.trim().length < 5 ? L("Write the address or a landmark (at least 5 characters).", "Andika anwani au alama ya eneo (angalau herufi 5).")
        : Number(f.staffWomen || 0) > Number(f.staffTotal || 0) || Number(f.staffPaid || 0) > Number(f.staffTotal || 0) ? L("Women and paid staff cannot be more than the total.", "Wanawake na wanaolipwa hawawezi kuzidi wote.") : null;
  const valid = !problem;
  const num = (k) => (v) => setF({ ...f, [k]: v.replace(/\D/g, "").slice(0, 4) });
  return (
    <Card title={L("Update my details", "Badilisha taarifa zangu")}>
      <p className="small muted mb">{L("These change at once and are recorded; your officer is told.", "Taarifa hizi zinabadilika papo hapo na zinahifadhiwa; afisa wako atajulishwa.")}</p>
      <div className="form two">
        <Field label={L("Second phone", "Simu ya pili")}><Text value={f.phone2} onChange={(v) => setF({ ...f, phone2: v })} inputMode="tel" /></Field>
        <Field label={L("Email", "Barua pepe")}><Text value={f.email} maxLength={80} onChange={(v) => setF({ ...f, email: v.trim() })} inputMode="email" /></Field>
        <Field label={L("Written address or landmark *", "Anwani au alama ya eneo *")}><Text value={f.address} maxLength={120} onChange={(v) => setF({ ...f, address: v })} /></Field>
        <Field label={L("Closing time", "Muda wa kufunga")}><input type="time" className="input" value={f.closingTime} onChange={(e) => setF({ ...f, closingTime: e.target.value })} /></Field>
        <Field label={L("Staff in total", "Idadi ya wafanyakazi wote")}><Text value={String(f.staffTotal)} onChange={num("staffTotal")} inputMode="numeric" /></Field>
        <Field label={L("Of whom women", "Kati yao wanawake")}><Text value={String(f.staffWomen)} onChange={num("staffWomen")} inputMode="numeric" /></Field>
        <Field label={L("Of whom paid", "Kati yao wanaolipwa")}><Text value={String(f.staffPaid)} onChange={num("staffPaid")} inputMode="numeric" /></Field>
      </div>
      {problem && <p className="small amber mt">{problem}</p>}
      <button className="btn primary mt" disabled={!Object.keys(changes).length || !valid} onClick={() => act((d) => changeProfile(d, user, business.id, changes), L("Saved", "Imehifadhiwa"))}>{L("Save", "Hifadhi")}</button>
    </Card>
  );
}

// Details that contradict what was verified: sent to Data Admin.
function ApprovalChanges({ business }) {
  const { state, user, notify } = useStore();
  const act = useAction();
  const p = business.profile;
  const [f, setF] = useState({ phone: p.phone, businessName: p.businessName, businessType: p.businessType, sector: p.sector, region: p.region, legalForm: p.legalForm || "sole", registrationNo: p.registrationNo || "", monthsOperating: String(p.monthsOperating ?? ""), gps: null, note: "" });
  const [reasons, setReasons] = useState({});
  const [phoneOk, setPhoneOk] = useState(false);
  const changes = {};
  for (const k of ["businessName", "businessType", "sector", "region", "legalForm", "registrationNo"]) if ((f[k] ?? "") !== (p[k] ?? "")) changes[k] = String(f[k]).trim();
  if (normPhone(f.phone) !== p.phone) changes.phone = normPhone(f.phone);
  if (Number(f.monthsOperating || 0) !== Number(p.monthsOperating || 0)) changes.monthsOperating = Number(f.monthsOperating || 0);
  if (f.gps) changes.gps = f.gps;
  const pending = state.changeRequests.filter((c) => c.businessId === business.id && ["profile", "channelOpening", "closeChannel"].includes(c.type));
  // One pending request per detail (PRO-6): details already waiting cannot be sent again.
  const waiting = new Set(pending.filter((c) => c.type === "profile" && c.status === "pending").flatMap((c) => Object.keys(c.fields || {})));
  const again = Object.keys(changes).filter((k) => waiting.has(k));
  const phoneTaken = changes.phone && state.users.some((u) => u.role === "business" && u.login === changes.phone);
  const problem = f.businessName.trim().length < 2 ? L("Enter the business name.", "Andika jina la biashara.")
    : again.length ? L(`Already waiting for approval: ${again.map(labelOf).join(", ")}.`, `Tayari inasubiri idhini: ${again.map(labelOf).join(", ")}.`)
      : Number(f.monthsOperating || 0) > MAX_MONTHS_OPERATING ? L(`Months operating can be at most ${MAX_MONTHS_OPERATING}.`, `Miezi isizidi ${MAX_MONTHS_OPERATING}.`) : null;
  const reasonMissing = Object.keys(changes).filter((k) => REASONS[k] && !reasons[k]?.code);
  const valid = validPhone(f.phone) && !phoneTaken && (!changes.phone || phoneOk) && !reasonMissing.length && typeBelongs(f.sector, f.businessType) && !problem;
  const setR = (k, patch) => setReasons((r) => ({ ...r, [k]: { ...(r[k] || {}), ...patch } }));
  return (
    <Card title={L("Changes that need approval", "Mabadiliko yanayohitaji idhini")}>
      <p className="small muted mb">{L("Choose why each detail changed. A simple correction can apply at once after a quick check; others go to your officer, and identity details to Data Admin. Each change leaves a line under the detail.", "Chagua kwa nini kila taarifa imebadilika. Marekebisho rahisi yanaweza kutumika papo hapo baada ya ukaguzi mfupi; mengine yanaenda kwa afisa wako, na taarifa za utambulisho kwa Msimamizi wa Data. Kila badiliko linaacha mstari chini ya taarifa husika.")}</p>
      <div className="form two">
        <Field label={L("Business name", "Jina la biashara")}><Text value={f.businessName} maxLength={80} onChange={(v) => setF({ ...f, businessName: v })} /></Field>
        <Field label={L("Ownership", "Umiliki")}><Select value={f.legalForm} onChange={(v) => setF({ ...f, legalForm: v })} options={LEGAL_FORMS.map((x) => ({ value: x.id, label: tl(x) }))} /></Field>
        <Field label={L("Licence, BRELA or TIN", "Leseni, BRELA au TIN")}><Text value={f.registrationNo} onChange={(v) => setF({ ...f, registrationNo: v })} /></Field>
        <SectorPicker sector={f.sector} type={f.businessType} onChange={(patch) => setF((x) => ({ ...x, ...patch }))} />
        <Field label={L("Region", "Mkoa")}><Select value={f.region} onChange={(v) => setF({ ...f, region: v })} options={REGIONS.map((r) => ({ value: r, label: r }))} /></Field>
        <Field label={L("Main phone (sign-in)", "Simu kuu (ya kuingia)")} hint={phoneTaken ? L("This number is already registered.", "Namba hii tayari imesajiliwa.") : null}><Text value={f.phone} onChange={(v) => { setF({ ...f, phone: v }); setPhoneOk(false); }} inputMode="tel" /></Field>
        {changes.phone && !phoneTaken && <Field label={L("Confirm the new number", "Thibitisha namba mpya")}><PhoneCode phone={changes.phone} done={phoneOk} onDone={() => setPhoneOk(true)} /></Field>}
        <div className="field"><span>{L("Business location", "Mahali pa biashara")}</span><button className="btn" onClick={async () => { const g = await getLocation(); if (g) setF({ ...f, gps: g }); }}><MapPin size={18} />{f.gps ? L("New location captured", "Mahali papya pamepatikana") : L("Capture new location", "Chukua mahali papya")}</button><small>{L("Within 2 km of the old one it changes at once.", "Ukihama ndani ya km 2, mahali panabadilika papo hapo.")}</small></div>
        <Field label={L("Months operating when you joined", "Miezi ya biashara ulipojiunga")} hint={L("TijaPass adds the months since you joined", "TijaPass inaongeza miezi tangu ujiunge")}><Text value={f.monthsOperating} maxLength={3} onChange={(v) => setF({ ...f, monthsOperating: v.replace(/\D/g, "") })} inputMode="numeric" /></Field>
      </div>
      {Object.keys(changes).filter((k) => REASONS[k]).map((k) => (
        <div key={k} className="notice mt">
          <b>{L("Why did this change?", "Kwa nini imebadilika?")} · {labelOf(k)}</b>
          <div className="form two">
            <Field label={L("Reason *", "Sababu *")}><Select value={reasons[k]?.code || ""} onChange={(v) => setR(k, { code: v })} placeholder={L("Choose", "Chagua")} options={REASONS[k].reasons.map((x) => ({ value: x.code, label: tl(x) }))} /></Field>
            {REASONS[k].questions.filter((q) => q.kind !== "photo").map((q) => <Field key={q.key} label={tl(q)}><Text value={reasons[k]?.answers?.[q.key] || ""} maxLength={60} inputMode={q.kind === "number" ? "numeric" : undefined} onChange={(v) => setR(k, { answers: { ...(reasons[k]?.answers || {}), [q.key]: v } })} /></Field>)}
            {REASONS[k].questions.some((q) => q.kind === "photo") && <label className="check"><input type="checkbox" checked={Boolean(reasons[k]?.answers?.doc)} onChange={(e) => setR(k, { answers: { ...(reasons[k]?.answers || {}), doc: e.target.checked ? "attached" : "" } })} />{tl(REASONS[k].questions.find((q) => q.kind === "photo"))}</label>}
          </div>
        </div>
      ))}
      {problem && Object.keys(changes).length > 0 && <p className="small amber mt">{problem}</p>}
      <button className="btn primary mt" disabled={!Object.keys(changes).length || !valid} onClick={() => { const r = act((d) => changeProfile(d, user, business.id, changes, { phoneCodeOk: phoneOk, reasons })); if (r) { setReasons({}); notify(r.requested?.length ? L(`Sent. Waiting: ${r.requested.map(labelOf).join(", ")}.${r.applied?.length ? ` Applied now: ${r.applied.map(labelOf).join(", ")}.` : ""}`, `Imetumwa. Zinasubiri: ${r.requested.map(labelOf).join(", ")}.${r.applied?.length ? ` Zimetumika sasa: ${r.applied.map(labelOf).join(", ")}.` : ""}`) : L("Changed. A line was added under each detail.", "Imebadilishwa. Mstari umeongezwa chini ya kila taarifa.")); } }}>{L("Send", "Tuma")}</button>
      {pending.length > 0 && (
        <div className="list mt">
          {pending.slice(0, 8).map((c) => (
            <div className="item" key={c.id}><div className="grow"><b>{c.type === "profile" ? `${L("Change", "Mabadiliko")}: ${Object.keys(c.fields || {}).map(labelOf).join(", ")}` : c.note}</b><div className="small muted">{fmtDateTime(c.at)}{c.status === "pending" ? ` · ${L("with", "iko kwa")}: ${tl(LEVEL_NAMES[effectiveLevel(state, c, today(state))])}` : ""}{c.reason ? ` · ${c.reason}` : ""}</div></div><StatusPill status={c.status} /></div>
          ))}
        </div>
      )}
    </Card>
  );
}

// Owners: education updates apply at once; any other change (people, shares, ID) needs every current owner's
// phone code and then Data Admin.
function OwnersEditor({ business }) {
  const { state, user } = useStore();
  const act = useAction();
  const current = ownersOf(business.profile);
  const [owners, setOwners] = useState(() => structuredClone(current));
  const [codes, setCodes] = useState({});
  const t = today(state);
  const changed = JSON.stringify(owners) !== JSON.stringify(current);
  const shares = sum(owners, (o) => o.sharePct);
  const identityKeys = ["name", "dob", "gender", "nida", "phone", "sharePct", "role", "guardianName", "guardianPhone", "photoId", "idPhotoId", "main"];
  const needsApproval = owners.length !== current.length || owners.some((o) => { const x = current.find((y) => y.id === o.id); return !x || identityKeys.some((k) => String(x[k] ?? "") !== String(o[k] ?? "")); });
  const allCodes = current.every((o) => codes[o.id]);
  const unconfirmed = current.filter((o) => o.confirmed === false);
  const waiting = state.changeRequests.find((c) => c.businessId === business.id && c.type === "profile" && c.status === "pending" && c.fields?.owners);
  if (waiting) return <Card title={L("Owners", "Wamiliki")}><p className="notice">{L("A change to the owners is waiting for Data Admin. You can change owners again after it is decided.", "Mabadiliko ya wamiliki yanasubiri Msimamizi wa Data. Unaweza kubadilisha tena baada ya uamuzi.")} {fmtDateTime(waiting.at)}</p><OwnersTable owners={current} /></Card>;
  return (
    <Card title={L("Owners", "Wamiliki")}>
      {unconfirmed.length > 0 && (
        <div className="notice warn mb">
          <b>{L("Owners still to confirm", "Wamiliki ambao bado hawajathibitisha")}</b>
          {unconfirmed.map((o) => <div key={o.id} className="mt"><span className="small">{o.name}: </span><PhoneCode phone={o.phone} done={false} onDone={() => act((d) => confirmOwner(d, user, business.id, o.id, true), L("Owner confirmed", "Mmiliki amethibitisha"))} /></div>)}
        </div>
      )}
      <p className="small muted mb">{L("Education updates apply at once. Adding or removing an owner, or changing a name, ID, phone or share, needs a code to every current owner's phone and then Data Admin's approval.", "Kubadilisha elimu kunafanyika papo hapo. Kuongeza au kuondoa mmiliki, au kubadilisha jina, kitambulisho, simu au asilimia ya umiliki, kunahitaji namba ya uthibitisho kwenye simu ya kila mmiliki aliyopo, kisha idhini ya Msimamizi wa Data.")}</p>
      <div className="stack">
        {owners.map((o, i) => <OwnerForm key={o.id} owner={o} index={i} t={t} onChange={(x) => setOwners(owners.map((y, j) => (j === i ? x : y)))} onRemove={!o.main ? () => setOwners(owners.filter((_, j) => j !== i)) : null} />)}
      </div>
      <div className="between mt">
        <button className="btn" onClick={() => setOwners([...owners, { id: `O-${Date.now().toString(36)}`, name: "", phone: "", dob: "", gender: "", nida: "", education: "", sharePct: 0, role: "owner", main: false, confirmed: false }])}><Plus size={18} />{L("Add an owner", "Ongeza mmiliki")}</button>
        <span className={`small ${shares === 100 ? "green" : "amber"}`}>{L("Shares", "Asilimia ya umiliki")}: {shares}% / 100%</span>
      </div>
      {changed && needsApproval && (
        <div className="stack mt">
          <b>{L("Every current owner confirms this change", "Kila mmiliki wa sasa anathibitisha mabadiliko haya")}</b>
          {current.map((o) => <Field key={o.id} label={o.name}><PhoneCode phone={o.phone} done={codes[o.id]} label={L("Confirmed", "Amethibitisha")} onDone={() => setCodes({ ...codes, [o.id]: true })} /></Field>)}
        </div>
      )}
      {changed && <button className="btn primary mt" disabled={shares !== 100 || (needsApproval && !allCodes)} onClick={() => act((d) => changeProfile(d, user, business.id, { owners }, { ownersConfirmed: allCodes, note: L("Owners changed", "Wamiliki wamebadilishwa") }), needsApproval ? L("Sent to Data Admin", "Imetumwa kwa Msimamizi wa Data") : L("Saved", "Imehifadhiwa"))}>{needsApproval ? L("Send for approval", "Tuma ili iidhinishwe") : L("Save", "Hifadhi")}</button>}
      <p className="tiny muted mt">{L("Education", "Elimu")}: {EDUCATION.map((e) => tl(e)).join(" · ")}</p>
    </Card>
  );
}

// Money accounts (9 Nov, PRO-1/2/5): the list first; "Open a new account" shows the form. A new account's
// starting balance counts at once and is marked "not verified" until TijaPass checks it.
function MoneyAccounts({ business }) {
  const { state, user } = useStore();
  const act = useAction();
  const empty = { type: "mobile", name: "M-Pesa", number: "", openingBalance: "" };
  const [f, setF] = useState(empty);
  const [open, setOpen] = useState(false);
  const [closeId, setCloseId] = useState(null);
  const t = today(state);
  const startSaved = ["submitted", "approved"].includes(business.opening?.status);
  const unverified = (id) => state.entries.find((e) => e.businessId === business.id && e.channelId === id && e.kind === "channel_opening" && e.unverified && !e.reversedBy);
  const closing = (id) => state.changeRequests.some((c) => c.businessId === business.id && c.type === "closeChannel" && c.status === "pending" && c.fields.channelId === id);
  const numberOk = !f.number || (f.type === "mobile" ? validPhone(f.number) : /^\d{4}$/.test(f.number));
  const add = () => { if (act((d) => addChannel(d, user, business.id, { ...f, openingBalance: Number(f.openingBalance) || 0 }), L("Account added", "Akaunti imeongezwa"))) { setF(empty); setOpen(false); } };
  return (
    <Card title={L("Money accounts", "Akaunti za pesa")} actions={!open && <button className="btn small primary" onClick={() => setOpen(true)}><Plus size={16} />{L("Open a new account", "Fungua akaunti mpya")}</button>}>
      <div className="list mb">
        {business.channels.filter((c) => !c.archived).map((c) => {
          const bal = channelBalance(state, business.id, c.id, t);
          const u = unverified(c.id);
          return (
            <div key={c.id} className="item">
              <div className="grow">
                <b>{c.name}</b>{c.number ? <span className="small muted"> · {c.number}</span> : null}
                <div className="small muted"><Money v={bal} /> {u && <Pill tone="orange">{L("starting balance not verified", "salio la kuanzia halijahakikiwa")}</Pill>}{closing(c.id) && <Pill tone="grey">{L("closing: waiting for approval", "inafungwa: inasubiri idhini")}</Pill>}</div>
              </div>
              {c.type !== "cash" && !closing(c.id) && <button className="btn small" onClick={() => setCloseId(c.id)}>{L("Close account", "Funga akaunti")}</button>}
            </div>
          );
        })}
      </div>
      {open && (
        <div className="stack">
          <h3>{L("Open a new account", "Fungua akaunti mpya")}</h3>
          <div className="form two">
            <Field label={L("Kind", "Aina")}><Chips value={f.type} onChange={(v) => setF({ ...f, type: v, name: v === "mobile" ? "M-Pesa" : "", number: "" })} options={[{ value: "mobile", label: L("Mobile money", "Pesa ya simu") }, { value: "bank", label: L("Bank", "Benki") }]} /></Field>
            {f.type === "mobile" ? <Field label={L("Provider", "Mtandao au benki")}><Select value={f.name} onChange={(v) => setF({ ...f, name: v })} options={WALLETS.map((w) => ({ value: w, label: w }))} /></Field> : <Field label={L("Bank", "Benki")}><BankName value={f.name} onChange={(v) => setF({ ...f, name: v })} /></Field>}
            <Field label={f.type === "mobile" ? L("Wallet phone number (optional)", "Namba ya simu ya pochi (si lazima)") : L("Last 4 digits of the account (optional)", "Tarakimu 4 za mwisho za akaunti (si lazima)")} hint={!numberOk ? <span className="amber">{f.type === "mobile" ? L("Use a phone number, e.g. 0712 345 678.", "Tumia namba ya simu, k.m. 0712 345 678.") : L("Exactly 4 digits.", "Tarakimu 4 hasa.")}</span> : null}>
              <Text value={f.number} maxLength={f.type === "mobile" ? 16 : 4} onChange={(v) => setF({ ...f, number: f.type === "mobile" ? v : v.replace(/\D/g, "") })} inputMode="numeric" />
            </Field>
            {startSaved
              ? <Field label={L("Money in it today (TZS)", "Pesa iliyomo leo (TZS)")} hint={L("Counts at once, marked not verified until TijaPass checks it", "Inahesabiwa mara moja, haijahakikiwa hadi TijaPass ikague")}><AmountInput value={f.openingBalance} onChange={(v) => setF({ ...f, openingBalance: v })} /></Field>
              : <p className="small muted">{L("Enter this account's money in your Starting position (tab above), so it is counted once.", "Andika pesa ya akaunti hii kwenye Hali ya kuanzia (juu), ili ihesabiwe mara moja.")}</p>}
          </div>
          <div className="row">
            <button className="btn" onClick={() => { setF(empty); setOpen(false); }}>{L("Cancel", "Sitisha")}</button>
            <button className="btn primary" disabled={!f.name.trim() || !numberOk} onClick={add}><Plus size={18} />{L("Add account", "Ongeza akaunti")}</button>
          </div>
        </div>
      )}
      {closeId && <Confirm title={L("Close this account?", "Ufunge akaunti hii?")} body={channelBalance(state, business.id, closeId, t) ? L(`It still holds ${Math.round(channelBalance(state, business.id, closeId, t)).toLocaleString("en-US")} TZS. Move the money to another account first (Record → Move money).`, `Bado ina TZS ${Math.round(channelBalance(state, business.id, closeId, t)).toLocaleString("en-US")}. Hamisha pesa kwanza (Andika → Hamisha pesa).`) : L("Data Admin approves the closure. Its history stays in your records.", "Msimamizi wa Data anaidhinisha kufunga. Historia yake inabaki kwenye kumbukumbu.")} onClose={() => setCloseId(null)} onOk={() => act((d) => requestCloseChannel(d, user, business.id, closeId), L("Sent for approval", "Imetumwa ili iidhinishwe"))} />}
    </Card>
  );
}

// Starting position (9 Nov): counts as soon as it is saved, marked "not verified" until TijaPass checks it.
export function StartingPosition({ business }) {
  const { user } = useStore();
  const act = useAction();
  const o = business.opening;
  const lines = o?.values ? openingLinesFor(business, o.values) : [];
  const ask = business.checkRequest && !business.checkRequest.doneAt;
  const Items = () => (
    <div className="kv">
      {lines.filter((l) => l.acc !== "openingEquity").map((l) => {
        const ch = business.channels.find((c) => `ch:${c.id}` === l.acc);
        const key = OPENING_FIELDS.find(([k]) => k === l.acc);
        return [<span key={`a${l.acc}`}>{ch ? ch.name : key ? L(key[1], key[2]) : tl(ACCOUNTS[l.acc]) || l.acc}</span>, <Money key={`b${l.acc}`} v={l.dr || -l.cr} />];
      })}
      <span><b>{L("Owner's starting stake", "Mtaji wa mwanzo wa mmiliki")}</b></span><Money v={sum(lines.filter((l) => l.acc !== "openingEquity"), (l) => l.dr - l.cr)} />
    </div>
  );
  if (o?.status === "approved") {
    return (
      <Card title={L("Starting position", "Mali na madeni ya kuanzia")} actions={<Pill tone="green">{L("Verified", "Imehakikiwa")}</Pill>}>
        <p className="small muted mb">{L("Verified by TijaPass and locked. Only TijaPass can change it, with a reason.", "Imehakikiwa na TijaPass na imefungwa. TijaPass pekee inaweza kuibadilisha, kwa sababu.")} {fmtDate(o.decidedAt || o.date)}</p>
        <Items />
      </Card>
    );
  }
  return (
    <Card title={L("Starting position", "Mali na madeni ya kuanzia")} actions={o?.status === "submitted" ? <Pill tone="orange">{L("Not verified yet", "Bado haijahakikiwa")}</Pill> : null}>
      {o?.returned && <p className="notice warn mb"><b>{L("TijaPass asks you to correct it", "TijaPass inaomba uisahihishe")}</b>{o.returned.reason}</p>}
      {o?.status === "submitted" && (
        <div className="notice mb">
          {L("These figures are in use now. TijaPass will check them; you can correct them until then.", "Takwimu hizi zinatumika sasa. TijaPass itazikagua; unaweza kuzisahihisha hadi wakati huo.")}
          <div className="mt"><Items /></div>
          <div className="mt">{ask ? <span className="small">{L("You asked for a check on", "Uliomba ukaguzi tarehe")} {fmtDate(business.checkRequest.at)}.</span> : <button className="btn small" onClick={() => act((d) => requestCheck(d, user, business.id, "Starting position"), L("Sent. TijaPass will contact you.", "Imetumwa. TijaPass itawasiliana nawe."))}>{L("Ask TijaPass to check my records", "Omba TijaPass ikague kumbukumbu zangu")}</button>}</div>
        </div>
      )}
      <OpeningForm key={o?.at || "new"} business={business} />
    </Card>
  );
}

// V13 consent: "Select all" covers the lenders named now; a lender that joins later is asked about separately.
// Each allow or withdraw makes a dated receipt. Consent lasts 12 months. Owners see every view of their Passport.
function ConsentCard({ business }) {
  const { state, user } = useStore();
  const act = useAction();
  const [ask, setAsk] = useState(null);
  const t = today(state);
  const fis = state.fis.filter((f) => f.status === "approved");
  const allOn = fis.length > 0 && fis.every((f) => consentValid(business, f.id, t));
  const log = (state.consentLog || []).filter((x) => x.businessId === business.id);
  const views = log.filter((x) => x.kind === "view");
  const receipts = log.filter((x) => x.kind !== "view");
  return (
    <div className="stack">
      <Card title={L("Who can see my records", "Nani anaweza kuona kumbukumbu zangu")}>
        <p className="small muted mb">{L("Each lender sees your Passport, Records Rating and statements only if you allow it here. Consent lasts 12 months; you get a reminder 30 days before it ends.", "Kila taasisi ya fedha inaona Pasipoti, Kiwango cha Kumbukumbu na taarifa zako pale tu utakapoiruhusu hapa. Ridhaa inadumu miezi 12; utakumbushwa siku 30 kabla haijaisha.")}</p>
        <label className="check mb"><input type="checkbox" checked={allOn} onChange={(e) => setAsk({ all: true, grant: e.target.checked })} /><b>{L("All licensed lenders on TijaPass now", "Taasisi zote za fedha zilizopo TijaPass sasa")}</b></label>
        <div className="list">
          {fis.map((f) => {
            const c = business.consent?.fis?.[f.id];
            const on = consentValid(business, f.id, t);
            return (
              <div key={f.id} className="item">
                <div className="grow"><b>{f.name}</b><div className="small muted">{on ? `${L("Allowed since", "Imeruhusiwa tangu")} ${fmtDate(c.at.slice(0, 10))}${c.expiresAt ? ` · ${L("until", "hadi")} ${fmtDate(c.expiresAt)}` : ""}` : c?.granted ? L("Ended: allow again to renew", "Imeisha: ruhusu tena kuihuisha") : L("Not allowed", "Hairuhusiwi")}</div></div>
                <button className={`btn small ${on ? "danger" : ""}`} onClick={() => setAsk({ fi: f, grant: !on })}>{on ? L("Withdraw", "Ondoa ruhusa") : L("Allow", "Ruhusu")}</button>
              </div>
            );
          })}
        </div>
      </Card>
      <Card title={L("Who viewed my Passport", "Nani ameangalia Pasipoti yangu")}>
        {!views.length && <p className="small muted">{L("No lender has opened your Passport yet.", "Bado hakuna taasisi iliyofungua Pasipoti yako.")}</p>}
        <div className="list">{views.slice(0, 30).map((v) => <div key={v.id} className="item"><div className="grow"><b>{v.fiName}</b><div className="small muted">{fmtDateTime(v.at)} · {v.what}</div></div></div>)}</div>
      </Card>
      <Card title={L("Consent receipts", "Stakabadhi za ridhaa")}>
        {!receipts.length && <p className="small muted">{L("No receipts yet.", "Bado hakuna stakabadhi.")}</p>}
        <div className="list">{receipts.slice(0, 30).map((r) => <div key={r.id} className="item"><div className="grow"><b>{r.kind === "allow" ? L("Allowed", "Umeruhusu") : L("Withdrawn", "Umeondoa ruhusa")}: {r.fiName}</b><div className="small muted">{fmtDateTime(r.at)} · {L("Receipt", "Stakabadhi")} {r.id} · {r.scope}</div></div></div>)}</div>
      </Card>
      {ask && <Confirm title={ask.all ? (ask.grant ? L("Allow all lenders named here?", "Ruhusu taasisi zote zilizotajwa hapa?") : L("Withdraw from all lenders?", "Ondoa ruhusa kwa taasisi zote?")) : ask.grant ? L("Allow this lender?", "Umruhusu mkopeshaji huyu?") : L("Withdraw consent?", "Uondoe ridhaa?")}
        body={ask.all ? (ask.grant ? L(`These ${fis.length} lenders will see your Passport, Records Rating and statements: ${fis.map((f) => f.name).join(", ")}. A lender that joins later is not included; you will be asked.`, `Taasisi hizi ${fis.length} zitaona Pasipoti, Kiwango cha Kumbukumbu na taarifa zako: ${fis.map((f) => f.name).join(", ")}. Taasisi itakayojiunga baadaye haimo; utaulizwa.`) : L("Every lender loses access at once.", "Kila taasisi inakoma kuona papo hapo.")) : ask.grant ? L(`${ask.fi.name} will see your credit passport, Records Rating and statements.`, `${ask.fi.name} ataona pasipoti yako ya mkopo, Kiwango cha Kumbukumbu na taarifa zako za fedha.`) : L(`${ask.fi.name} will lose access at once.`, `${ask.fi.name} hataweza tena kuona taarifa zako, kuanzia sasa hivi.`)}
        danger={!ask.grant} onClose={() => setAsk(null)} onOk={() => act((d) => (ask.all ? setConsentAll(d, user, business.id, ask.grant) : setConsent(d, user, business.id, ask.fi.id, ask.grant)), L("Saved. A receipt was added.", "Imehifadhiwa. Stakabadhi imeongezwa."))} />}
    </div>
  );
}

// Staff sign-ins (Premium, 11 Nov): up to 3 staff with their own phone and PIN.
function TeamCard({ business }) {
  const { state, user } = useStore();
  const act = useAction();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [reports, setReports] = useState(false);
  const [remove, setRemove] = useState(null);
  const team = teamOf(state, business.id);
  const on = hasFeature(state, business, "team", today(state));
  if (!on && !team.length) return <LockedCard feature="team" />;
  const add = () => act((d) => addMember(d, user, business.id, { name, phone, reports }), L("Staff member added", "Mfanyakazi ameongezwa")) && (setName(""), setPhone(""), setReports(false));
  return (
    <div className="stack">
      {!on && <p className="notice warn"><b>{L("Staff sign-ins are paused", "Kuingia kwa wafanyakazi kumesitishwa")}</b>{L("Premium has ended. Your staff cannot sign in until you renew it; nothing they recorded is lost.", "Premium imeisha. Wafanyakazi wako hawawezi kuingia hadi uihuishe; hakuna walichoandika kinachopotea.")}</p>}
      <Card title={`${L("Staff sign-ins", "Wafanyakazi wanaoingia")} (${team.length}/${TEAM_MAX})`}>
        <p className="small muted mb">{L("Staff record money and close the day with their own phone and PIN. Every entry shows who made it. Only you change the profile, money accounts, loans and packages.", "Wafanyakazi wanaandika pesa na kufunga siku kwa simu na PIN zao. Kila muamala unaonyesha aliyeuandika. Wewe pekee ndiye hubadilisha wasifu, akaunti za pesa, mikopo na vifurushi.")}</p>
        {!team.length && <p className="muted small">{L("No staff added yet.", "Bado hujaongeza mfanyakazi.")}</p>}
        <div className="list">
          {team.map((m) => (
            <div key={m.id} className="item">
              <div className="grow"><b>{m.name}</b><div className="small muted">{m.login} · {m.pin ? L("PIN set", "PIN imewekwa") : L("Has not set a PIN yet", "Bado hajaweka PIN")}</div></div>
              <label className="check small"><input type="checkbox" checked={!!m.reports} onChange={(e) => act((d) => updateMember(d, user, m.id, { reports: e.target.checked }), L("Saved", "Imehifadhiwa"))} />{L("Can see reports", "Anaweza kuona ripoti")}</label>
              <button className="btn small danger" onClick={() => setRemove(m)}>{L("Remove", "Ondoa")}</button>
            </div>
          ))}
        </div>
      </Card>
      {on && team.length < TEAM_MAX && (
        <Card title={L("Add a staff member", "Ongeza mfanyakazi")}>
          <div className="form two">
            <Field label={L("Full name", "Jina kamili")}><Text value={name} onChange={setName} maxLength={60} /></Field>
            <Field label={L("Their own phone number", "Namba yao ya simu")}><Text value={phone} onChange={setPhone} inputMode="tel" placeholder="0712 345 678" /></Field>
          </div>
          <label className="check mt"><input type="checkbox" checked={reports} onChange={(e) => setReports(e.target.checked)} />{L("Can see reports (sales, costs and profit)", "Anaweza kuona ripoti (mauzo, gharama na faida)")}</label>
          <p className="small muted mt">{L("They sign in with this phone: on first sign-in they tap \"Forgot my PIN\" and set their own PIN with the code sent to them.", "Wanaingia kwa simu hii: mara ya kwanza wanabonyeza \"Nimesahau PIN yangu\" na kuweka PIN yao kwa namba ya uthibitisho waliyotumiwa.")}</p>
          <button className="btn primary mt" disabled={name.trim().length < 5 || !validPhone(phone)} onClick={add}><Plus size={18} />{L("Add", "Ongeza")}</button>
        </Card>
      )}
      {remove && <Confirm title={L("Remove this staff member?", "Ondoa mfanyakazi huyu?")} body={`${remove.name}: ${L("they will no longer be able to sign in. What they recorded stays.", "hataweza kuingia tena. Alichoandika kinabaki.")}`} okLabel={L("Remove", "Ondoa")} danger onOk={() => { act((d) => removeMember(d, user, remove.id), L("Removed", "Ameondolewa")); setRemove(null); }} onClose={() => setRemove(null)} />}
    </div>
  );
}

export default function Profile() {
  const { state, user, params } = useStore();
  const b = myBusiness(state, user);
  const [tab, setTab] = useState(params.tab || "details");
  const officer = state.users.find((u) => u.id === b.officerId);
  return (
    <div className="stack">
      <div className="between"><RatingBadge business={b} big /><span className="small muted">{L("Your officer", "Afisa wako")}: <b>{officer?.name || L("being assigned", "anapangwa")}</b></span></div>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "details", label: L("My details", "Taarifa zangu") }, { value: "owners", label: L("Owners", "Wamiliki") }, { value: "accounts", label: L("Money accounts", "Akaunti za pesa") }, { value: "opening", label: L("Starting position", "Mali na madeni ya kuanzia") }, { value: "consent", label: L("Consent", "Ridhaa") }, { value: "team", label: L("Staff", "Wafanyakazi") }]} />
      {tab === "details" && <><ProfileDetails business={b} /><QuickDetails business={b} /><ApprovalChanges business={b} /></>}
      {tab === "owners" && <OwnersEditor business={b} />}
      {tab === "accounts" && <MoneyAccounts business={b} />}
      {tab === "opening" && <StartingPosition business={b} />}
      {tab === "consent" && <ConsentCard business={b} />}
      {tab === "team" && <TeamCard business={b} />}
    </div>
  );
}
