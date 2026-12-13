// V13 FSP screens (review: Dashboards, FSP reports). The dashboard leads with what needs action today, then the book.
// Directory cards give enough to decide whether to spend a view; the Passport report answers the lending question on
// page one. Every figure here is for businesses that gave this FSP consent.
import { ChevronRight, Download, Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { cheapestPackageFor, fiBill, fiPackage, subscriptionFee, tierOf, viewsThisMonth } from "../../core/billing.js";
import { GATES, affordability, evidenceMix, gates, linkedExposure, score } from "../../core/credit.js";
import { bookEntries } from "../../core/accounting.js";
import { monthlySeries } from "../../core/analysis.js";
import { ageGroup as kpiAge } from "../../core/kpi.js";
import { bandFor, latestRating } from "../../core/rating.js";
import { REGIONS } from "../../core/seed.js";
import { BUSINESS_TYPES, SECTORS } from "../../core/sectors.js";
import { addDays, money, monthKey, startOfMonth, sum, today } from "../../core/util.js";
import { setFiPackage } from "../../lib/actions.js";
import { businessesInScope, myOrg } from "../../lib/access.js";
import { L, tl } from "../../lib/i18n.js";
import { useAction, useStore } from "../../lib/store.jsx";
import { Bars, C, Columns, Gauge, LineChart, Ring, ShareBar, Tile, Tiles } from "../../ui/charts.jsx";
import { Card, Chips, Empty, Field, Select, StatusPill, Text, downloadText, fmtDate, fmtDateTime } from "../../ui/components.jsx";

const mLabel = (mk) => new Date(`${mk}-15T12:00:00Z`).toLocaleString("en-GB", { month: "short" });
const outstandingOf = (l) => sum((l.schedule || []).filter((i) => !i.paidAt), (i) => i.principal);
const par30Of = (loans, t) => {
  const live = loans.filter((l) => l.status === "disbursed");
  const out = sum(live, outstandingOf);
  const late = sum(live.filter((l) => (l.schedule || []).some((i) => !i.paidAt && i.due < addDays(t, -30))), outstandingOf);
  return out ? late / out : 0;
};

export function FiDashboard() {
  const { state, user, go } = useStore();
  const fi = myOrg(state, user);
  const t = today(state);
  const biz = businessesInScope(state, user);
  const loans = state.loans.filter((l) => l.fiId === fi.id);
  const by = (s) => loans.filter((l) => l.status === s);
  const live = by("disbursed");
  const outstanding = sum(live, outstandingOf);
  const lastMonthEnd = addDays(startOfMonth(t), -1);
  const outLast = sum(loans.filter((l) => l.disbursedAt && l.disbursedAt.slice(0, 10) <= lastMonthEnd && l.status !== "rejected"), (l) => sum((l.schedule || []).filter((i) => !i.paidAt || i.paidAt.slice(0, 10) > lastMonthEnd), (i) => i.principal));
  const par = par30Of(loans, t);
  const parLast = par30Of(loans, lastMonthEnd);
  const stale = by("requested").filter((l) => l.requestedAt && l.requestedAt.slice(0, 10) <= addDays(t, -2)).length;
  const expiring = by("offered").filter((l) => l.offeredAt && l.offeredAt.slice(0, 10) <= addDays(t, -9)).length;
  const pkg = fiPackage(state, fi);
  const views = viewsThisMonth(state, fi.id, monthKey(t));
  const daysLeft = Math.max(0, Number(addDays(`${monthKey(addDays(`${monthKey(t)}-28`, 5))}-01`, -1).slice(8)) - Number(t.slice(8)));
  const month = monthKey(t);
  const inMonth = (iso) => iso && iso.slice(0, 7) === month;
  const pipe = [
    { key: "req", label: L("Requested", "Zimeombwa"), value: loans.filter((l) => inMonth(l.requestedAt)).length },
    { key: "off", label: L("Offered", "Zimepewa ofa"), value: loans.filter((l) => inMonth(l.offeredAt)).length },
    { key: "acc", label: L("Accepted", "Zimekubaliwa"), value: loans.filter((l) => inMonth(l.offeredAt) && ["accepted", "disbursed", "repaid"].includes(l.status)).length },
    { key: "dis", label: L("Disbursed", "Zimetolewa"), value: loans.filter((l) => inMonth(l.disbursedAt)).length }
  ];
  const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : "");
  pipe.forEach((p, i) => { if (i) p.note = pct(p.value, pipe[i - 1].value); });
  const bandRows = [["excellent", L("Excellent, 90+", "Bora sana, 90+"), 1], ["good", L("Good, 70 to 89", "Nzuri, 70 hadi 89"), 0.75], ["okay", L("Okay, 50 to 69", "Wastani, 50 hadi 69"), 0.5], ["poor", L("Poor, under 50", "Dhaifu, chini ya 50"), 0.3]].map(([k, label, o]) => ({ key: k, label, opacity: o, color: C.accent, value: biz.filter((b) => { const r = latestRating(state, b.id); return r && bandFor(r.score).key === k; }).length }));
  bandRows.push({ key: "none", label: L("Not yet checked", "Bado haijakaguliwa"), color: C.grey, value: biz.filter((b) => !latestRating(state, b.id)).length });
  const series = [];
  for (let i = 5; i >= 0; i--) {
    const mk = monthKey(addDays(`${month}-15`, -30 * i));
    const end = mk === month ? t : addDays(`${monthKey(addDays(`${mk}-28`, 5))}-01`, -1);
    series.push({ label: mLabel(mk), disbursed: sum(loans.filter((l) => l.disbursedAt && l.disbursedAt.slice(0, 7) === mk), (l) => l.offer?.principal || 0), repaid: sum(loans.flatMap((l) => l.schedule || []).filter((i) => i.paidAt && i.paidAt.slice(0, 7) === mk), (i) => i.amount), par: par30Of(loans, end) });
  }
  const suggest = cheapestPackageFor(state, views.used);
  return (
    <div className="stack">
      <section className="hero"><p className="eyebrow">{fi.name}</p><h1>{L("What needs action today, and how the book is doing", "Kinachohitaji hatua leo, na hali ya mikopo")}</h1><p>{L("Only businesses that gave you consent appear here.", "Zinaonekana biashara zilizokupa ridhaa tu.")}</p></section>
      <Tiles>
        <Tile label={L("Consenting businesses", "Biashara zilizotoa ridhaa")} value={biz.length} note={L("open the directory", "fungua orodha")} onClick={() => go("fi-directory")} />
        <Tile label={L("New requests", "Maombi mapya")} value={by("requested").length} note={stale ? L(`${stale} over 2 days`, `${stale} zimezidi siku 2`) : L("all fresh", "zote mpya")} tone={stale ? "bad" : "good"} onClick={() => go("fi-loans", { status: "requested" })} />
        <Tile label={L("Offers waiting", "Ofa zinazosubiri")} value={by("offered").length} note={expiring ? L(`${expiring} expire soon`, `${expiring} zinaisha karibuni`) : ""} tone={expiring ? "warn" : ""} onClick={() => go("fi-loans", { status: "offered" })} />
        <Tile label={L("Portfolio, TZS", "Mikopo inayodaiwa, TZS")} value={money(outstanding).replace("TZS ", "")} note={`${outstanding >= outLast ? "+" : "−"}${money(Math.abs(outstanding - outLast)).replace("TZS ", "")} ${L("this month", "mwezi huu")}`} tone={outstanding >= outLast ? "good" : ""} trend={series.map((s) => s.disbursed)} onClick={() => go("fi-portfolio")} />
        <Tile label="PAR30" value={`${(par * 100).toFixed(1)}%`} note={Math.abs(par - parLast) < 0.0005 ? L("no change from last month", "hakuna mabadiliko tangu mwezi uliopita") : `${par < parLast ? L("down", "chini") : L("up", "juu")} ${Math.abs((par - parLast) * 100).toFixed(1)} pts`} tone={Math.abs(par - parLast) < 0.0005 ? "" : par < parLast ? "good" : "bad"} trend={series.map((s) => s.par)} onClick={() => go("fi-portfolio")} />
        <div className="tile" onClick={() => go("fi-billing")} role="button" tabIndex={0}>
          <span className="tile-label">{L("Free views this month", "Mitazamo ya bure mwezi huu")}</span>
          <Ring value={Math.min(views.used, pkg?.freeViews || 0)} total={pkg?.freeViews || 0} size={70} label={`${L("of", "kati ya")} ${pkg?.freeViews || 0}`} sub={L(`${daysLeft} days left`, `siku ${daysLeft} zimebaki`)} />
        </div>
      </Tiles>
      <div className="dash-grid">
        <Card title={L("Loan pipeline this month", "Mikopo mwezi huu, hatua kwa hatua")}><Bars rows={pipe} accentKey="dis" labelWidth={110} /><p className="chart-note">{L("Each step shows the share of the step before.", "Kila hatua inaonyesha asilimia ya hatua iliyotangulia.")}</p></Card>
        <Card title={L("Consenting businesses by Records Rating", "Biashara zilizotoa ridhaa kwa Kiwango cha Kumbukumbu")}><Bars rows={bandRows} labelWidth={140} /><p className="chart-note">{L("Good and Excellent pass on their own; Okay needs your own review.", "Nzuri na Bora sana zinapita zenyewe; Wastani inahitaji ukague mwenyewe.")}</p></Card>
        <Card title={L("Disbursed and repaid, last 6 months (TZS)", "Iliyotolewa na kurejeshwa, miezi 6 (TZS)")}><Columns rows={series} aKey="repaid" bKey="disbursed" aLabel={L("Repaid", "Imerejeshwa")} bLabel={L("Disbursed", "Imetolewa")} /></Card>
        <Card title={L("PAR30 by month", "PAR30 kwa mwezi")}><LineChart points={series.map((s) => ({ label: s.label, value: s.par }))} unit="%" limit={0.05} limitLabel={L("5% watch level", "kiwango cha tahadhari 5%")} /></Card>
      </div>
      {suggest && pkg && suggest.p.id !== pkg.id && views.used > (pkg.freeViews || 0) && <p className="notice">{L(`At ${views.used} views this month, ${tl(suggest.p)} would cost less (${money(suggest.cost)}).`, `Kwa mitazamo ${views.used} mwezi huu, ${tl(suggest.p)} ingegharimu kidogo (${money(suggest.cost)}).`)}</p>}
    </div>
  );
}

// Directory cards: enough to decide whether to open a Passport, and no records until consent is checked.
export function DirectoryCards() {
  const { state, user, go } = useStore();
  const fi = myOrg(state, user);
  const t = today(state);
  const [f, setF] = useState({ sector: "", region: "", band: "", gender: "", age: "", minScore: "", maxLoan: "", sort: "score" });
  const rows = useMemo(() => businessesInScope(state, user).map((b) => {
    const s = score(state, b, t);
    const a = affordability(state, b, t);
    const recent = Object.values(b.profile.history || {}).flat().filter((h) => h.at && h.at.slice(0, 10) >= addDays(t, -30)).length;
    return { b, score: s.value, months: s.months, rating: latestRating(state, b.id), cap: a.capacity, recent };
  }), [state, user, t]);
  const shown = rows.filter(({ b, score: s, rating, cap }) =>
    (!f.sector || b.profile.sector === f.sector) && (!f.region || b.profile.region === f.region) && (!f.gender || b.profile.gender === f.gender) && (!f.age || kpiAge(b, t, state.settings.youthMaxAge) === f.age) &&
    (!f.minScore || s >= Number(f.minScore)) && (!f.band || (f.band === "none" ? !rating : rating && bandFor(rating.score).key === f.band)) && (!f.maxLoan || cap * 6 >= Number(f.maxLoan))
  ).sort((a, b) => (f.sort === "name" ? a.b.profile.businessName.localeCompare(b.b.profile.businessName) : f.sort === "rating" ? (b.rating?.score || 0) - (a.rating?.score || 0) : b.score - a.score));
  const pkg = fiPackage(state, fi);
  const views = viewsThisMonth(state, fi.id, monthKey(t));
  const left = Math.max(0, (pkg?.freeViews || 0) - views.used);
  const viewed = new Set(state.assessments.filter((a) => a.fiId === fi.id && Date.now() + (state.clock?.offsetMs || 0) - Date.parse(a.at) < 24 * 3600000).map((a) => a.businessId));
  return (
    <div className="stack">
      <Card>
        <div className="form two">
          <Field label={L("Sector", "Sekta")}><Select value={f.sector} onChange={(v) => setF({ ...f, sector: v })} placeholder={L("All", "Zote")} options={SECTORS.map((s) => ({ value: s.id, label: tl(s) }))} /></Field>
          <Field label={L("Region", "Mkoa")}><Select value={f.region} onChange={(v) => setF({ ...f, region: v })} placeholder={L("All", "Yote")} options={REGIONS.map((r) => ({ value: r, label: r }))} /></Field>
          <Field label={L("Records Rating", "Kiwango cha Kumbukumbu")}><Select value={f.band} onChange={(v) => setF({ ...f, band: v })} placeholder={L("All", "Vyote")} options={[{ value: "excellent", label: L("Excellent", "Bora sana") }, { value: "good", label: L("Good", "Nzuri") }, { value: "okay", label: L("Okay", "Wastani") }, { value: "poor", label: L("Poor", "Dhaifu") }, { value: "none", label: L("Not yet checked", "Bado haijakaguliwa") }]} /></Field>
          <Field label={L("Minimum score", "Alama ya chini")}><Text value={f.minScore} onChange={(v) => setF({ ...f, minScore: v.replace(/\D/g, "") })} inputMode="numeric" /></Field>
          <Field label={L("Loan size you have in mind (TZS)", "Kiasi cha mkopo unachofikiria (TZS)")}><Text value={f.maxLoan} onChange={(v) => setF({ ...f, maxLoan: v.replace(/\D/g, "") })} inputMode="numeric" /></Field>
          <Field label={L("Gender", "Jinsia")}><Select value={f.gender} onChange={(v) => setF({ ...f, gender: v })} placeholder={L("All", "Wote")} options={[{ value: "female", label: L("Women", "Wanawake") }, { value: "male", label: L("Men", "Wanaume") }]} /></Field>
          <Field label={L("Age group", "Kundi la umri")}><Select value={f.age} onChange={(v) => setF({ ...f, age: v })} placeholder={L("All", "Wote")} options={[{ value: "youth", label: L("Youth (35 and under)", "Vijana (miaka 35 na chini)") }, { value: "adult", label: L("Over 35", "Zaidi ya miaka 35") }]} /></Field>
          <Field label={L("Sort by", "Panga kwa")}><Chips value={f.sort} onChange={(v) => setF({ ...f, sort: v })} options={[{ value: "score", label: L("Score", "Alama") }, { value: "rating", label: L("Rating", "Kiwango") }, { value: "name", label: L("Name", "Jina") }]} /></Field>
        </div>
      </Card>
      <p className="small muted">{L(`Searching is free; cards show no records. Opening a Passport uses one view (${left} free views left this month, then ${money(pkg?.perAssessment || 0)} each). The same business again within 24 hours is not counted again.`, `Kutafuta ni bure; kadi hazionyeshi kumbukumbu. Kufungua Pasipoti kunatumia mtazamo mmoja (zimebaki ${left} za bure mwezi huu, kisha ${money(pkg?.perAssessment || 0)} kila mmoja). Biashara ileile ndani ya saa 24 haihesabiwi tena.`)}</p>
      {!shown.length && <Card><Empty text={L("No consenting businesses match.", "Hakuna biashara zinazolingana na vichujio.")} /></Card>}
      <div className="dash-grid">
        {shown.map(({ b, score: s, rating, cap, months, recent }) => {
          const band = rating ? bandFor(rating.score) : null;
          return (
            <div key={b.id} className="dir-card">
              <div className="between"><b style={{ fontSize: 15 }}>{b.profile.businessName}</b>{recent ? <span className="small amber">● {L(`${recent} detail(s) changed in 30 days`, `taarifa ${recent} zimebadilika ndani ya siku 30`)}</span> : <span className="small muted">{L("No recent changes", "Hakuna mabadiliko ya karibuni")}</span>}</div>
              <span className="small muted">{tl(BUSINESS_TYPES.find((x) => x.id === b.profile.businessType)) || tl(SECTORS.find((x) => x.id === b.profile.sector))} · {b.profile.region}</span>
              <div className="dir-chips"><span className="dir-chip">{L("Passport", "Pasipoti")} {s}</span><span className="dir-chip">{band ? `${L("Rating", "Kiwango")} ${tl(band)}, ${rating.score}` : L("Not yet checked", "Bado haijakaguliwa")}</span><span className="dir-chip">{months} {L("months", "miezi")}</span></div>
              <span className="small">{L("Fits an instalment up to", "Inaweza kulipa rejesho hadi")} <b>{money(cap)}</b> {L("a month", "kwa mwezi")}</span>
              <button className="btn primary small" onClick={() => go("fi-business", { id: b.id })}>{L("Open Passport", "Fungua Pasipoti")} · {viewed.has(b.id) ? L("already counted today", "imeshahesabiwa") : left ? L("uses 1 free view", "mtazamo 1 wa bure") : money(pkg?.perAssessment || 0)} <ChevronRight size={16} /></button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// The FSP Passport report, page 1: the answer first, the detail behind it.
export function PassportReport({ business: b }) {
  const { state } = useStore();
  const t = today(state);
  const g = gates(state, b, t);
  const a = affordability(state, b, t);
  const s = g.score;
  const r = latestRating(state, b.id);
  const months = monthlySeries(state, b.id, t, 6);
  const ev = evidenceMix(bookEntries(state, b.id, t).filter((e) => !e.contra && !e.reversedBy));
  const changes = Object.entries(b.profile.history || {}).flatMap(([k, list]) => list.map((h) => ({ k, ...h }))).filter((h) => h.at && h.at.slice(0, 10) >= addDays(t, -90)).sort((x, y) => y.at.localeCompare(x.at));
  const consent = Object.values(b.consent?.fis || {}).find((c) => c.granted);
  const verifiedAt = b.opening?.status === "approved" ? b.opening.decidedAt || b.opening.at : null;
  const needed = state.settings.qualifyScore ?? 70;
  const keys = Object.keys(GATES).filter((k) => g.results[k] !== undefined);
  const met = keys.filter((k) => g.results[k] === true).length;
  const comps = r ? [["cash", L("Cash", "Pesa"), 25], ["completeness", L("Completeness", "Ukamilifu"), 25], ["correctness", L("Correctness", "Usahihi"), 20], ["timeliness", L("Timeliness", "Kwa wakati"), 15], ["stock", L("Stock", "Mzigo"), 15]].map(([k, label, max]) => ({ key: k, label, value: r.points?.[k] ?? 0, max })) : [];
  const linked = linkedExposure(state, b, t);
  return (
    <Card className="passport-report">
      <div className="passport-head">
        <div><h2>{b.profile.businessName}</h2><p className="small muted">{tl(BUSINESS_TYPES.find((x) => x.id === b.profile.businessType))} · {b.profile.region} · {s.months} {L("months on TijaPass", "miezi kwenye TijaPass")}</p></div>
        <div className="right"><b className={verifiedAt ? "green" : "amber"}>● {verifiedAt ? `${L("Verified", "Imehakikiwa")} ${fmtDate(verifiedAt.slice(0, 10))}` : L("Owner's figures, not verified", "Takwimu za mmiliki, hazijahakikiwa")}</b>{consent?.expiresAt && <div className="small muted">{L("Consent valid to", "Ridhaa inatumika hadi")} {fmtDate(consent.expiresAt)}</div>}{b.frozen && <div className="small red">{L("Frozen for review", "Imesimamishwa kwa ukaguzi")}</div>}</div>
      </div>
      <div className="dash-grid3 mt">
        <div><h3>{L("Passport score", "Alama ya Pasipoti")}</h3><Gauge value={s.value} pass={needed} label={s.value >= needed ? L(`Qualifies: ${needed} needed`, `Inafuzu: inahitajika ${needed}`) : L(`Below the ${needed} needed`, `Chini ya ${needed} inayohitajika`)} sub={L("out of 100", "kati ya 100")} /><p className="tiny muted">{L("Score version", "Toleo la alama")} {s.version}</p></div>
        <div><h3>{r ? `${L("Records Rating", "Kiwango cha Kumbukumbu")} ${r.score} · ${tl(bandFor(r.score))}` : L("Records Rating: not yet checked", "Kiwango cha Kumbukumbu: bado hakijakaguliwa")}</h3>
          {r ? <><Bars rows={comps.map((c) => ({ key: c.key, label: c.label, value: c.value, note: `/${c.max}`, accent: true }))} max={25} labelWidth={96} /><p className="tiny muted mt">{L("Checked by the officer on", "Imekaguliwa na afisa tarehe")} {fmtDate(r.date)}</p></> : <p className="small muted">{L("The monthly officer visit comes with the Verified plan.", "Ziara ya afisa ya kila mwezi inakuja na Mpango wa Uhakiki.")}</p>}</div>
        <div><h3>{L(`Gates: ${met} of ${keys.length} met`, `Vigezo: ${met} kati ya ${keys.length} vimetimia`)}</h3>
          <ul className="check-list">{keys.map((k) => { const v = g.results[k]; return <li key={k}><span className={`check-dot ${v === true ? "ok" : v === "review" ? "mid" : "no"}`}>{v === true ? "✓" : v === "review" ? "!" : "×"}</span>{tl(GATES[k])}</li>; })}</ul></div>
      </div>
      <hr />
      <div className="dash-grid">
        <div><h3>{L("Sales and profit, last 6 months (TZS)", "Mauzo na faida, miezi 6 (TZS)")}</h3><Columns rows={months.map((m) => ({ label: mLabel(m.month), sales: m.sales, profit: m.profit }))} aKey="sales" bKey="profit" aLabel={L("Sales", "Mauzo")} bLabel={L("Profit", "Faida")} /></div>
        <div><h3>{L("Can the business carry the loan? (TZS a month)", "Biashara inaweza kubeba mkopo? (TZS kwa mwezi)")}</h3>
          <Bars labelWidth={150} rows={[
            { key: "gross", label: L("Repayment capacity", "Uwezo wa kurejesha"), value: a.gross },
            { key: "exist", label: L("Existing loans", "Mikopo iliyopo"), value: a.existing.total + (a.linked || 0), color: C.bad, opacity: 0.6, note: linked.monthly ? L(`incl. ${money(linked.monthly)} in other businesses`, `pamoja na ${money(linked.monthly)} za biashara nyingine`) : "" },
            { key: "room", label: L("Room for a new instalment", "Nafasi ya rejesho jipya"), value: a.capacity, accent: true }
          ]} max={Math.max(1, a.gross)} />
          <p className="chart-note">{L(`Capacity = the lower of monthly profit and operating cash × ${Math.round(a.buffer * 100)}% buffer × ${Math.round(a.share * 100)}% repayment share.`, `Uwezo = kidogo kati ya faida ya mwezi na pesa ya uendeshaji × ${Math.round(a.buffer * 100)}% akiba × ${Math.round(a.share * 100)}% ya kurejesha.`)}</p>
          <p className={`mt bold ${a.capacity > 0 ? "green" : "red"}`}>{a.capacity > 0 ? L(`Fits an instalment up to ${money(a.capacity)} a month`, `Inaweza kulipa rejesho hadi ${money(a.capacity)} kwa mwezi`) : L("No room for a new instalment now", "Hakuna nafasi ya rejesho jipya kwa sasa")}</p></div>
      </div>
      <hr />
      <div className="dash-grid">
        <div><h3>{L("Evidence behind the records", "Ushahidi wa kumbukumbu")}</h3><ShareBar parts={[{ key: "s", label: L("Supported", "Zenye ushahidi"), share: ev.total ? ev.supported / ev.total : 0, color: C.accent }, { key: "d", label: L("Owner's word only", "Maelezo ya mmiliki tu"), share: ev.total ? ev.declared / ev.total : 0, color: C.grey }]} />
          <div className="between small mt"><span>{ev.total ? Math.round((ev.supported / ev.total) * 100) : 0}% {L("supported", "zenye ushahidi")}</span><span className="muted">{ev.total ? Math.round((ev.declared / ev.total) * 100) : 0}% {L("owner's word only", "maelezo ya mmiliki tu")}</span></div>
          <p className="tiny muted">{L("Supported means a provider statement line, an officer check or an approved correction.", "Zenye ushahidi ni mstari wa taarifa ya mtoa huduma, ukaguzi wa afisa au marekebisho yaliyoidhinishwa.")}</p></div>
        <div><h3>{L("Changes in the last 90 days", "Mabadiliko ndani ya siku 90")}</h3>
          {!changes.length ? <p className="small muted">● {L("No changes to owners, NIDA, phone or location", "Hakuna mabadiliko ya wamiliki, NIDA, simu au mahali")}</p> : changes.slice(0, 5).map((h, i) => <p key={i} className="small"><span className="amber">●</span> {h.k}: {h.before} → {h.after} · {fmtDate(h.at.slice(0, 10))} · {h.by?.name}</p>)}</div>
      </div>
      <p className="tiny muted mt">{L(`Management accounts prepared from the owner's records${verifiedAt ? ` and checked by TijaPass on ${fmtDate(verifiedAt.slice(0, 10))}` : ""}. Not audited. TijaPass does not approve loans; the lender decides.`, `Hesabu za usimamizi zimeandaliwa kutoka kumbukumbu za mmiliki${verifiedAt ? ` na kukaguliwa na TijaPass tarehe ${fmtDate(verifiedAt.slice(0, 10))}` : ""}. Hazijakaguliwa na mkaguzi wa hesabu. TijaPass haitoi idhini ya mkopo; uamuzi ni wa mkopeshaji.`)}</p>
      <div className="row mt no-print"><button className="btn small" onClick={() => window.print()}><Printer size={16} />{L("Print or save as PDF", "Chapisha au hifadhi kama PDF")}</button></div>
    </Card>
  );
}

// Portfolio and repayments: due this week, overdue by age band, repayment history per business.
export function FiPortfolio() {
  const { state, user, go } = useStore();
  const fi = myOrg(state, user);
  const t = today(state);
  const loans = state.loans.filter((l) => l.fiId === fi.id && ["disbursed", "repaid"].includes(l.status));
  const live = loans.filter((l) => l.status === "disbursed");
  const inst = live.flatMap((l) => (l.schedule || []).map((i) => ({ ...i, loan: l })));
  const dueWeek = inst.filter((i) => !i.paidAt && i.due >= t && i.due <= addDays(t, 7));
  const late = inst.filter((i) => !i.paidAt && i.due < t);
  const ageBand = (i) => { const d = Math.round((Date.parse(t) - Date.parse(i.due)) / 86400000); return d <= 30 ? "1-30" : d <= 60 ? "31-60" : d <= 90 ? "61-90" : "90+"; };
  const bands = ["1-30", "31-60", "61-90", "90+"].map((k, i) => ({ key: k, label: L(`${k} days late`, `siku ${k} za kuchelewa`), value: sum(late.filter((x) => ageBand(x) === k), (x) => x.amount), color: i ? C.bad : C.warn, opacity: 0.4 + i * 0.2 }));
  const bizName = (id) => state.businesses.find((b) => b.id === id)?.profile.businessName || id;
  const due = loans.flatMap((l) => l.schedule || []).filter((i) => i.due <= t);
  const ontime = due.filter((i) => i.paidAt && i.paidAt.slice(0, 10) <= i.due).length;
  const csv = () => downloadText(`portfolio-${fi.id}-${t}.csv`, [["loan", "business", "status", "principal", "outstanding", "instalments_due", "paid_on_time", "oldest_overdue"], ...loans.map((l) => { const d2 = (l.schedule || []).filter((i) => i.due <= t); const od = (l.schedule || []).filter((i) => !i.paidAt && i.due < t).map((i) => i.due).sort()[0] || ""; return [l.id, bizName(l.businessId), l.status, l.offer?.principal || 0, outstandingOf(l), d2.length, d2.filter((i) => i.paidAt && i.paidAt.slice(0, 10) <= i.due).length, od]; })].map((r) => r.join(",")).join("\n"));
  return (
    <div className="stack">
      <Tiles>
        <Tile label={L("Loans outstanding", "Mikopo inayodaiwa")} value={live.length} note={money(sum(live, outstandingOf))} />
        <Tile label={L("Due in 7 days", "Yanatakiwa ndani ya siku 7")} value={money(sum(dueWeek, (i) => i.amount))} note={`${dueWeek.length} ${L("instalments", "marejesho")}`} />
        <Tile label={L("Overdue now", "Yaliyochelewa sasa")} value={money(sum(late, (i) => i.amount))} tone={late.length ? "bad" : "good"} note={`${late.length} ${L("instalments", "marejesho")}`} />
        <Tile label={L("Paid on time", "Yalilipwa kwa wakati")} value={`${due.length ? Math.round((ontime / due.length) * 100) : 0}%`} note={`${ontime} / ${due.length}`} />
        <Tile label="PAR30" value={`${(par30Of(loans, t) * 100).toFixed(1)}%`} />
      </Tiles>
      <div className="dash-grid">
        <Card title={L("Overdue by age (TZS)", "Yaliyochelewa kwa umri (TZS)")}><Bars rows={bands} unit="TZS" labelWidth={140} /></Card>
        <Card title={L("Due this week", "Yanatakiwa wiki hii")}>
          {!dueWeek.length && <p className="small muted">{L("Nothing due this week.", "Hakuna linalotakiwa wiki hii.")}</p>}
          <div className="list">{dueWeek.sort((a, b) => a.due.localeCompare(b.due)).map((i) => <button key={`${i.loan.id}-${i.n}`} className="item" onClick={() => go("fi-loan", { id: i.loan.id })}><div className="grow"><b>{bizName(i.loan.businessId)}</b><div className="small muted">{fmtDate(i.due)} · {L("instalment", "rejesho")} {i.n}</div></div><b>{money(i.amount)}</b></button>)}</div>
        </Card>
      </div>
      <Card title={L("Repayment history by loan", "Historia ya marejesho kwa kila mkopo")} actions={<button className="btn small" onClick={csv}><Download size={16} />CSV</button>}>
        <div className="table-wrap"><table className="t"><thead><tr><th>{L("Loan", "Mkopo")}</th><th>{L("Business", "Biashara")}</th><th className="num">{L("Principal", "Mkopo")}</th><th className="num">{L("Outstanding", "Inadaiwa")}</th><th>{L("On time", "Kwa wakati")}</th><th>{L("Status", "Hali")}</th></tr></thead><tbody>
          {loans.map((l) => { const d2 = (l.schedule || []).filter((i) => i.due <= t); const ok = d2.filter((i) => i.paidAt && i.paidAt.slice(0, 10) <= i.due).length; return <tr key={l.id} onClick={() => go("fi-loan", { id: l.id })} style={{ cursor: "pointer" }}><td>{l.id}</td><td>{bizName(l.businessId)}</td><td className="num">{money(l.offer?.principal || 0)}</td><td className="num">{money(outstandingOf(l))}</td><td>{ok} / {d2.length}</td><td><StatusPill status={l.status} /></td></tr>; })}
        </tbody></table></div>
      </Card>
    </div>
  );
}

// Package and billing: monthly free views, the price of further views, founding partner terms, and a bill that lists
// every view with the tariff used that day.
export function FiBilling() {
  const { state, user } = useStore();
  const act = useAction();
  const fi = myOrg(state, user);
  const t = today(state);
  const [month, setMonth] = useState(monthKey(t));
  const [pkg, setPkg] = useState(fi.packageId || "starter");
  const [billing, setBillingMode] = useState(fi.billing || "monthly");
  const bill = fiBill(state, fi, month, t);
  const tier = tierOf(state, fi);
  const sub = subscriptionFee(state, fi, t);
  const months = [monthKey(t), monthKey(addDays(startOfMonth(t), -1)), monthKey(addDays(startOfMonth(addDays(startOfMonth(t), -1)), -1))];
  const views = viewsThisMonth(state, fi.id, monthKey(t));
  const bizName = (id) => state.businesses.find((b) => b.id === id)?.profile.businessName || id;
  const csv = () => downloadText(`views-${fi.id}-${month}.csv`, [["date", "time", "business", "free", "fee_tzs", "package", "staff"], ...bill.assessments.map((a) => [a.date, fmtDateTime(a.at), bizName(a.businessId), a.free ? "yes" : "no", a.fee, a.tariff?.packageId || "", a.by?.name || ""])].map((r) => r.join(",")).join("\n"));
  return (
    <div className="stack">
      <div className="dash-grid">
        <Card title={L("This month", "Mwezi huu")}>
          <Ring value={Math.min(views.used, fiPackage(state, fi)?.freeViews || 0)} total={fiPackage(state, fi)?.freeViews || 0} label={L(`${views.used} views used`, `mitazamo ${views.used} imetumika`)} sub={L(`${views.paid} paid · ${money(views.paidTotal)}`, `${views.paid} za kulipia · ${money(views.paidTotal)}`)} />
          <p className="chart-note">{L("You are warned at 80% and at 100% of the month's free views. Free views do not carry over.", "Unaonywa ukifikia 80% na 100% ya mitazamo ya bure ya mwezi. Mitazamo ya bure haihamii mwezi unaofuata.")}</p>
        </Card>
        <Card title={L("Founding partner terms", "Masharti ya mshirika mwanzilishi")}>
          <p><b>{tl(tier)}</b></p>
          {tier?.id === "platinum" && <p className="small">{L("Subscription and view fees waived in Years 1 to 3. Logo on the business home screen; 2 co-branded SMS campaigns a year.", "Ada ya kifurushi na ya mitazamo hazilipwi mwaka 1 hadi 3. Nembo kwenye ukurasa wa mwanzo wa biashara; kampeni 2 za SMS kwa mwaka.")}</p>}
          {tier?.id === "partner" && <p className="small">{L("Subscription waived in Years 1 to 3. Views beyond your free allowance at the Enterprise rate less 50% in Year 1 and 25% in Years 2 and 3.", "Ada ya kifurushi hailipwi mwaka 1 hadi 3. Mitazamo zaidi ya ile ya bure kwa bei ya Enterprise ukitoa 50% mwaka wa 1 na 25% mwaka wa 2 na 3.")}</p>}
          {(!tier || tier.id === "standard") && <p className="small muted">{L("Standard terms.", "Masharti ya kawaida.")}</p>}
          <p className="small muted mt">{L("Subscription now", "Ada ya kifurushi sasa")}: {sub.waived ? L("waived", "hailipwi") : money(sub.due)}</p>
        </Card>
      </div>
      <div className="grid g4 keep2">
        {state.packages.fi.map((p) => (
          <Card key={p.id} title={tl(p)}>
            <strong style={{ fontSize: 20, fontFamily: "Manrope, Inter, sans-serif" }}>{money(p.monthly)}</strong><span className="small muted"> / {L("month", "mwezi")}</span>
            <p className="small mt"><b>{p.freeViews}</b> {L("free views a month", "mitazamo ya bure kwa mwezi")}</p>
            <p className="small">{L("Then", "Kisha")} <b>{money(p.perAssessment)}</b> {L("each", "kila mmoja")}</p>
            <p className="small muted">{money(p.annual)} / {L("year (10% off)", "mwaka (punguzo la 10%)")}</p>
            <button className={`btn block mt ${pkg === p.id ? "navy" : ""}`} onClick={() => setPkg(p.id)}>{pkg === p.id ? L("Selected", "Imechaguliwa") : L("Choose", "Chagua")}</button>
          </Card>
        ))}
      </div>
      <Card>
        <Field label={L("Billing", "Malipo ya kifurushi")}><Chips value={billing} onChange={setBillingMode} options={[{ value: "monthly", label: L("Monthly", "Kila mwezi") }, { value: "annual", label: L("Annual (10% off)", "Kila mwaka (punguzo la 10%)") }]} /></Field>
        <button className="btn primary mt" disabled={pkg === fi.packageId && billing === fi.billing} onClick={() => act((d) => setFiPackage(d, user, fi.id, pkg, billing), L("Package changed", "Kifurushi kimebadilishwa"))}>{L("Save package", "Hifadhi kifurushi")}</button>
      </Card>
      <Card title={L("Bill", "Bili")} actions={<div className="row"><Select value={month} onChange={setMonth} options={months.map((m) => ({ value: m, label: m }))} /><button className="btn small" onClick={csv}><Download size={16} />CSV</button></div>}>
        <div className="kv">
          <span>{L("Package", "Kifurushi")}</span><span>{tl(fiPackage(state, fi))} · {fi.billing}</span>
          <span>{L("Subscription", "Ada ya kifurushi")}</span><span>{bill.subscriptionWaived ? `${money(bill.subscriptionFull)} · ${L("waived (founding partner)", "hailipwi (mshirika mwanzilishi)")}` : money(bill.subscription)}</span>
          <span>{L("Views", "Mitazamo")}</span><span>{bill.viewsUsed} · {bill.viewsFree} {L("free", "bure")} · {bill.viewsPaid} {L("paid", "za kulipia")} · {money(bill.assessmentTotal)}</span>
          {state.settings.fiFees?.disbursementOn && <><span>{L("Disbursement service", "Huduma ya kutoa mkopo")}</span><span>{money(bill.disbursementTotal)}</span></>}
          {state.settings.fiFees?.collectionOn && <><span>{L("Collection service", "Huduma ya kukusanya marejesho")}</span><span>{money(bill.collectionTotal)}</span></>}
          <span><b>{L("Total", "Jumla")}</b></span><span><b>{money(bill.total)}</b></span>
        </div>
        <div className="table-wrap mt"><table className="t"><thead><tr><th>{L("When", "Lini")}</th><th>{L("Business", "Biashara")}</th><th>{L("Opened by", "Imefunguliwa na")}</th><th className="num">{L("Fee", "Ada")}</th></tr></thead><tbody>
          {bill.assessments.map((a) => <tr key={a.id}><td>{fmtDateTime(a.at)}</td><td>{bizName(a.businessId)}</td><td className="small">{a.by?.name}</td><td className="num">{a.free ? L("free", "bure") : money(a.fee)}</td></tr>)}
        </tbody></table></div>
        <p className="chart-note">{L("Each view keeps the price in force that day, so a later price change never alters this bill.", "Kila mtazamo unabaki na bei ya siku hiyo, kwa hiyo mabadiliko ya bei baadaye hayabadilishi bili hii.")}</p>
      </Card>
    </div>
  );
}
