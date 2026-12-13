// V13 BOT dashboard (review: Dashboards, BOT). Overview first: six tiles with the change since the previous period and a
// small trend, then the funnel, women and youth, PAR30 and regions. Themes follow in a fixed order. Aggregated and
// de-identified only: groups under the minimum are hidden, a second cell is hidden when the first could be worked out
// from a total, and regions under the minimum are folded into "Other regions, combined".
import { Download, Printer } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { computeKpis, kpiCharts, kpiCsv } from "../../core/kpi.js";
import { BANDS, GREY } from "../../core/rating.js";
import { REGIONS } from "../../core/seed.js";
import { SECTORS } from "../../core/sectors.js";
import { addDays, daysBetween, money, monthKey, pct, today } from "../../core/util.js";
import { L, tl } from "../../lib/i18n.js";
import { audit } from "../../lib/actions.js";
import { useStore } from "../../lib/store.jsx";
import { Bars, C, Columns, LineChart, Paired, Tile, Tiles } from "../../ui/charts.jsx";
import { Card, DatePicker, Field, Select, downloadText, fmtDate } from "../../ui/components.jsx";

const mLabel = (mk) => new Date(`${mk}-15T12:00:00Z`).toLocaleString("en-GB", { month: "short" });
function Box({ title, def, children }) {
  return <section className="card"><h3>{title}</h3><div className="mt">{children}</div>{def && <p className="tiny muted mt">{def}</p>}</section>;
}
const Big = ({ v, label }) => <div><strong style={{ fontSize: 22, fontFamily: "Manrope, Inter, sans-serif" }}>{v}</strong><div className="small muted">{label}</div></div>;

export const DEFINITIONS = [
  ["active", { en: "Active", sw: "Inatumika" }, { en: "At least 10 trading days in the last 30 days of the chosen period.", sw: "Angalau siku 10 za biashara ndani ya siku 30 za mwisho za kipindi kilichochaguliwa." }],
  ["ready", { en: "Finance-ready", sw: "Tayari kukopa" }, { en: "Passed every gate on the score version in force; cases sent for manual review are counted apart.", sw: "Imepita kila kigezo kwa toleo la alama linalotumika; zinazohitaji ukaguzi wa mkopeshaji zinahesabiwa kando." }],
  ["gap", { en: "Financing gap", sw: "Pengo la mikopo" }, { en: "Amount requested minus amount approved, for the same group of requests.", sw: "Kiasi kilichoombwa ukitoa kilichoidhinishwa, kwa kundi lilelile la maombi." }],
  ["loans", { en: "Loans", sw: "Mikopo" }, { en: "Counted only after the FSP confirms disbursement, with unique borrowers shown beside the number of loans.", sw: "Inahesabiwa baada ya taasisi ya fedha kuthibitisha kutoa mkopo, na idadi ya wakopaji tofauti inaonyeshwa kando." }],
  ["par", { en: "PAR30", sw: "PAR30" }, { en: "Principal more than 30 days overdue, divided by outstanding principal.", sw: "Mkopo uliochelewa zaidi ya siku 30, ukigawanywa kwa jumla ya mikopo inayodaiwa." }],
  ["wy", { en: "Women and youth", sw: "Wanawake na vijana" }, { en: "Owner gender (51% or more of shares) and age as verified at registration; youth is 35 and under.", sw: "Jinsia ya mmiliki (asilimia 51 au zaidi ya umiliki) na umri kama ulivyohakikiwa wakati wa kujisajili; vijana ni miaka 35 na chini." }],
  ["past", { en: "Past periods", sw: "Vipindi vilivyopita" }, { en: "Rebuilt from dated history, so a closed month never changes. Growth compares complete months only.", sw: "Zinajengwa upya kutoka historia yenye tarehe, kwa hiyo mwezi uliofungwa haubadiliki. Ukuaji unalinganisha miezi kamili tu." }],
  ["privacy", { en: "Privacy", sw: "Faragha" }, { en: "Groups under 10 businesses are hidden; cells under 3 show as \"fewer than 3\"; a second cell is hidden when the first could be worked out from a total.", sw: "Makundi chini ya biashara 10 yanafichwa; takwimu chini ya 3 zinaonyeshwa \"chini ya 3\"; takwimu ya pili inafichwa ikiwa ya kwanza ingeweza kupatikana kwa kutoa jumla." }],
  ["impact", { en: "Impact", sw: "Matokeo" }, { en: "Before-and-after changes are shown as changes, not as impact, unless the evaluation design supports that claim.", sw: "Mabadiliko ya kabla na baada yanaonyeshwa kama mabadiliko, si kama matokeo ya mradi, isipokuwa tathmini iliyopangwa iyathibitishe." }]
];

export default function Kpi({ focus }) {
  const { state, user, update } = useStore();
  const t = today(state);
  const [f, setF] = useState({ from: addDays(t, -89), to: t, region: "", sector: "", gender: "", age: "" });
  const k = useMemo(() => computeKpis(state, f, t), [state, f, t]);
  const ch = useMemo(() => kpiCharts(state, f, t), [state, f, t]);
  // The same length of time just before, for the change shown on each tile.
  const prev = useMemo(() => { const n = daysBetween(f.from, f.to) + 1; return computeKpis(state, { ...f, from: addDays(f.from, -n), to: addDays(f.from, -1) }, t); }, [state, f, t]);
  const section = focus || "kpi";
  useEffect(() => { window.scrollTo({ top: 0 }); }, [focus]);
  const canExport = !k.hidden && (!k.filtered || k.count >= 2 * k.minGroup);
  const logExport = (kind) => update((d) => audit(d, user, `KPI export (${kind})`, "reports", { after: { ...f, count: k.count } }));
  const csv = () => { logExport("CSV"); downloadText(`tijapass-kpis-${f.from}-${f.to}.csv`, kpiCsv(k)); };
  const sup = (n, v) => (n > 0 && n < (k.minCell || 3) ? L(`fewer than ${k.minCell || 3}`, `chini ya ${k.minCell || 3}`) : v);
  const amt = (v) => (v === null || v === undefined ? L(`hidden (fewer than ${k.minCell})`, `imefichwa (chini ya ${k.minCell})`) : money(v));
  const delta = (now, before, unit = "", goodUp = true) => {
    if (prev.hidden || before == null || now == null) return { note: "", tone: "" };
    // No comparison when nothing was recorded in the earlier period (the pilot had not started).
    if (!prev.k1.active) return { note: L("no earlier period yet", "hakuna kipindi cha awali bado"), tone: "" };
    const d = now - before;
    const txt = unit === "%" ? `${d >= 0 ? "+" : "−"}${Math.abs(Math.round(d * 1000) / 10)} pts` : `${d >= 0 ? "+" : "−"}${Math.abs(Math.round(d)).toLocaleString("en-US")}`;
    return { note: `${txt} ${L("vs previous period", "dhidi ya kipindi kilichopita")}`, tone: d === 0 ? "" : (d > 0) === goodUp ? "good" : "bad" };
  };
  const months = ch.hidden ? [] : ch.monthly;
  const filters = (
    <Card title={L("Filters", "Vichujio")} actions={<span className="small muted">{L("Share of TijaPass businesses, not national rates", "Asilimia ya biashara za TijaPass, si takwimu za kitaifa")}</span>}>
      <div className="form two no-print">
        <Field label={L("From", "Kuanzia")}><DatePicker name={L("From", "Kuanzia")} min="2020-01-01" max={f.to || t} value={f.from} onChange={(v) => v && setF({ ...f, from: v })} /></Field>
        <Field label={L("To", "Hadi")}><DatePicker name={L("To", "Hadi")} min={f.from || "2020-01-01"} max={t} value={f.to} onChange={(v) => v && setF({ ...f, to: v })} /></Field>
        <Field label={L("Region", "Mkoa")}><Select value={f.region} onChange={(v) => setF({ ...f, region: v })} placeholder={L("All", "Yote")} options={REGIONS.map((r) => ({ value: r, label: r }))} /></Field>
        <Field label={L("Sector", "Sekta")}><Select value={f.sector} onChange={(v) => setF({ ...f, sector: v })} placeholder={L("All", "Zote")} options={SECTORS.map((s) => ({ value: s.id, label: tl(s) }))} /></Field>
        <Field label={L("Gender", "Jinsia")}><Select value={f.gender} onChange={(v) => setF({ ...f, gender: v })} placeholder={L("All", "Wote")} options={[{ value: "female", label: L("Women", "Wanawake") }, { value: "male", label: L("Men", "Wanaume") }]} /></Field>
        <Field label={L("Age group", "Kundi la umri")}><Select value={f.age} onChange={(v) => setF({ ...f, age: v })} placeholder={L("All", "Wote")} options={[{ value: "youth", label: L(`Youth (up to ${state.settings.youthMaxAge})`, `Vijana (hadi miaka ${state.settings.youthMaxAge})`) }, { value: "adult", label: L("Older", "Watu wazima") }]} /></Field>
      </div>
      <p className="small mt"><b>{L("Showing", "Inaonyesha")}:</b> {fmtDate(f.from)} – {fmtDate(f.to)}{[f.region, f.sector && tl(SECTORS.find((s) => s.id === f.sector)), f.gender && (f.gender === "female" ? L("women", "wanawake") : L("men", "wanaume")), f.age && (f.age === "youth" ? L("youth", "vijana") : L("older", "watu wazima"))].filter(Boolean).map((x) => ` · ${x}`).join("")}</p>
    </Card>
  );
  if (k.hidden) return <div className="stack">{filters}<div className="notice warn"><b>{L("Group too small to show", "Kundi ni dogo mno kuonyeshwa")}</b>{k.reason === "complement" ? L(`The businesses outside this filter number fewer than ${k.minGroup}, so they could be identified by subtraction. Figures are hidden to protect privacy.`, `Biashara zilizo nje ya kichujio hiki ni chini ya ${k.minGroup}, kwa hiyo zingeweza kutambulika kwa kutoa jumla. Takwimu zimefichwa ili kulinda faragha.`) : L(`Fewer than ${k.minGroup} businesses match these filters, so figures are hidden to protect privacy.`, `Biashara zinazolingana na vichujio hivi ni chini ya ${k.minGroup}, kwa hiyo takwimu zimefichwa ili kulinda faragha.`)}</div></div>;
  const activeShare = k.k1.registered ? k.k1.active / k.k1.registered : 0;
  const prevActive = prev.hidden ? null : prev.k1.registered ? prev.k1.active / prev.k1.registered : 0;
  const womenLoans = ch.wy?.find((x) => x.key === "women")?.loans;
  const funnel = (ch.funnel || []).map((x) => ({ key: x.key, label: tl(x), value: x.n, hiddenText: L("fewer than 3", "chini ya 3") }));
  const regions = (ch.regions || []).map((r) => ({ key: r.region, label: r.region === "other" ? L("Other regions, combined", "Mikoa mingine, kwa pamoja") : r.region, value: r.n, faded: r.region === "other" }));
  const pairs = (ch.wy || []).map((x) => ({ key: x.key, label: tl(x), a: x.users, b: x.loans }));
  const overview = (
    <>
      <Tiles>
        <Tile label={L("Registered", "Zimesajiliwa")} value={k.k1.registered} {...delta(k.k1.registered, prev.hidden ? null : prev.k1.registered)} trend={months.map((m) => m.registered)} />
        <Tile label={L("Active, last 30 days", "Zinatumika, siku 30")} value={pct(activeShare)} {...delta(activeShare, prevActive, "%")} trend={months.map((m) => m.active)} />
        <Tile label={L("Finance-ready", "Tayari kukopa")} value={sup(k.k3.readyCount, pct(k.k3.ready))} {...delta(k.k3.ready, prev.hidden ? null : prev.k3.ready, "%")} />
        <Tile label={L("Disbursed, TZS", "Iliyotolewa, TZS")} value={sup(k.k5.disbursedCount, amt(k.k5.disbursedValue).replace("TZS ", ""))} note={`${sup(k.k5.disbursedCount, k.k5.disbursedCount)} ${L("loans", "mikopo")}`} />
        <Tile label="PAR30" value={pct(k.k6.par30, 1)} {...delta(k.k6.par30, prev.hidden ? null : prev.k6.par30, "%", false)} trend={months.map((m) => m.par30)} />
        <Tile label={L("Loans to women", "Mikopo kwa wanawake")} value={womenLoans == null ? "—" : pct(womenLoans)} note={L("target 55% (FID)", "lengo 55% (FID)")} tone={womenLoans >= 0.55 ? "good" : "warn"} />
      </Tiles>
      <div className="dash-grid">
        <Card title={L("From registered to financed", "Kutoka kusajiliwa hadi kupata mkopo")}><Bars rows={funnel} accentKey="financed" labelWidth={110} /><p className="chart-note">{L("Businesses at each step, for this group and period. \"Ever financed\" counts any loan in the period, so it can be higher than those passing every check today (a business with a running loan has less room for a new one).", "Biashara katika kila hatua, kwa kundi na kipindi hiki. \"Zimewahi kupata mkopo\" inahesabu mkopo wowote wa kipindi, hivyo inaweza kuzidi zinazofuzu vigezo leo (biashara yenye mkopo unaoendelea ina nafasi ndogo ya mkopo mpya).")}</p></Card>
        <Card title={L("Women and youth: share of users and of loans", "Wanawake na vijana: asilimia ya watumiaji na ya mikopo")}><Paired rows={pairs} aLabel={L("Share of users", "Asilimia ya watumiaji")} bLabel={L("Share of loans", "Asilimia ya mikopo")} target={{ key: "women", value: 0.55, label: L("women target 55%", "lengo la wanawake 55%") }} /></Card>
        <Card title={L("PAR30 by month, against the 5% limit", "PAR30 kwa mwezi, dhidi ya kikomo cha 5%")}><LineChart points={months.map((m) => ({ label: mLabel(m.month), value: m.par30 }))} unit="%" limit={0.05} limitLabel={L("limit 5%", "kikomo 5%")} /></Card>
        <Card title={L("Active businesses by region", "Biashara zinazotumika kwa mkoa")}><Bars rows={regions} labelWidth={160} /><p className="chart-note">{L(`Regions under ${k.minGroup} businesses are combined.`, `Mikoa yenye biashara chini ya ${k.minGroup} imeunganishwa.`)}</p></Card>
      </div>
    </>
  );
  const reach = (
    <>
      <div className="dash-grid">
        <Box title={L("Registered and active", "Zilizosajiliwa na zinazotumika")} def={L(`Active = entries on at least ${state.settings.activeMinDays} days in the last 30 of the period.`, `Inatumika = imeingiza miamala angalau siku ${state.settings.activeMinDays} ndani ya siku 30 za mwisho za kipindi.`)}><Columns rows={months.map((m) => ({ label: mLabel(m.month), reg: m.registered, act: m.active ?? 0 }))} aKey="reg" bKey="act" aLabel={L("Registered", "Zimesajiliwa")} bLabel={L("Active", "Zinatumika")} /></Box>
        <Box title={L("Financial inclusion at joining", "Huduma rasmi za fedha walipojiunga")} def={L(`Answers given once at joining (${k.k2.answered} answered).`, `Majibu yaliyotolewa mara moja wakati wa kujiunga (waliojibu: ${k.k2.answered}).`)}><Bars rows={[{ key: "nb", label: L("No bank account", "Hawana akaunti ya benki"), value: k.k2.noBank, accent: true }, { key: "nf", label: L("Never borrowed formally", "Hawajawahi kukopa rasmi"), value: k.k2.neverBorrowed }, { key: "mm", label: L("Use mobile money", "Wanatumia pesa ya simu"), value: k.k7.mobileMoney }]} unit="%" max={1} labelWidth={170} /></Box>
        <Box title={L("Recording habits", "Tabia ya kuingiza taarifa")}><Bars rows={[{ key: "rec", label: L("Recording in the period", "Wanaingiza taarifa"), value: k.k7.recording, accent: true }, { key: "imp", label: L("Uploading statements", "Wanapakia taarifa"), value: k.k7.importing }]} unit="%" max={1} labelWidth={170} /></Box>
        <Box title={L("Active businesses by region", "Biashara zinazotumika kwa mkoa")}><Bars rows={regions} labelWidth={160} /></Box>
      </div>
    </>
  );
  const credit = (
    <div className="dash-grid">
      <Box title={L("From registered to financed", "Kutoka kusajiliwa hadi kupata mkopo")}><Bars rows={funnel} accentKey="financed" labelWidth={110} /></Box>
      <Box title={L("Financing gap", "Pengo la mikopo")} def={L("Requested compared with approved, for requests made in the period. Stated needs are shown apart and not used in the gap.", "Kilichoombwa ukilinganisha na kilichoidhinishwa, kwa maombi ya kipindi hiki. Mahitaji waliyotaja yanaonyeshwa kando.")}>
        <Bars rows={[{ key: "req", label: L("Requested", "Kiliombwa"), value: k.k4.requested }, { key: "app", label: L("Approved", "Kiliidhinishwa"), value: k.k4.approved, accent: true }, { key: "gap", label: L("Gap", "Pengo"), value: k.k4.gap, color: C.bad, opacity: 0.6 }, { key: "need", label: L("Stated need (apart)", "Mahitaji waliyotaja (kando)"), value: k.k4.statedNeed, faded: true }].map((r) => ({ ...r, hiddenText: L("hidden", "imefichwa") }))} unit="TZS" labelWidth={160} />
      </Box>
      <Box title={L("Access and disbursement", "Upatikanaji na utoaji wa mikopo")}><div className="grid g2 keep2"><Big v={sup(k.k5.approvedCount, k.k5.approvedCount)} label={L("approved", "zimeidhinishwa")} /><Big v={sup(k.k5.disbursedCount, `${k.k5.disbursedCount} · ${amt(k.k5.disbursedValue)}`)} label={L("disbursed", "zimetolewa")} /><Big v={sup(k.k5.outsideCount, k.k5.outsideCount)} label={L("loans outside TijaPass (3-month check-ins)", "mikopo nje ya TijaPass")} /><Big v={`${k.extra.avgCostPct}%`} label={L("average yearly cost of credit", "wastani wa gharama ya mkopo kwa mwaka")} /></div></Box>
      <Box title={L("Productive assets financed", "Vifaa vya uzalishaji kwa mkopo")} def={L("Asset loans disbursed and paid to suppliers in the period.", "Mikopo ya vifaa iliyotolewa na kulipwa kwa wasambazaji katika kipindi.")}><div className="grid g2 keep2"><Big v={sup(k.k9.count, k.k9.count)} label={L("asset loans", "mikopo ya vifaa")} /><Big v={sup(k.k9.count, amt(k.k9.value))} label={L("value", "thamani")} /></div></Box>
    </div>
  );
  const portfolio = (
    <div className="dash-grid">
      <Box title={L("PAR30 by month", "PAR30 kwa mwezi")} def={tl(DEFINITIONS[4][2])}><LineChart points={months.map((m) => ({ label: mLabel(m.month), value: m.par30 }))} unit="%" limit={0.05} limitLabel={L("limit 5%", "kikomo 5%")} /></Box>
      <Box title={L("Repayment", "Marejesho")}><div className="grid g2 keep2"><Big v={pct(k.k6.par30, 1)} label="PAR30" /><Big v={pct(k.k6.repaymentRate)} label={L("instalments paid on time", "marejesho yaliyolipwa kwa wakati")} /><Big v={amt(k.k6.outstanding)} label={L("outstanding principal", "mikopo inayodaiwa")} /></div></Box>
    </div>
  );
  const wy = (
    <div className="dash-grid">
      <Box title={L("Share of users and of loans", "Asilimia ya watumiaji na ya mikopo")} def={tl(DEFINITIONS[5][2])}><Paired rows={pairs} aLabel={L("Share of users", "Asilimia ya watumiaji")} bLabel={L("Share of loans", "Asilimia ya mikopo")} target={{ key: "women", value: 0.55, label: L("women target 55%", "lengo la wanawake 55%") }} /></Box>
      <Box title={L("Funded within each group", "Waliopata mkopo ndani ya kila kundi")}><Bars rows={[{ key: "w", label: L("Women-owned", "Za wanawake"), value: k.k8.womenFundedN > 0 && k.k8.womenFundedN < k.minCell ? null : k.k8.womenFunded, accent: true, hiddenText: L("fewer than 3", "chini ya 3") }, { key: "y", label: L("Youth-owned", "Za vijana"), value: k.k8.youthFundedN > 0 && k.k8.youthFundedN < k.minCell ? null : k.k8.youthFunded, hiddenText: L("fewer than 3", "chini ya 3") }]} unit="%" max={1} labelWidth={120} /><p className="chart-note">{k.k8.womenN} {L("women-owned", "za wanawake")} · {k.k8.youthN} {L("youth-owned", "za vijana")}</p></Box>
    </div>
  );
  const bandRows = [...BANDS.map((b) => ({ key: b.key, label: tl(b), value: k.extra.bands[b.key], color: b.color })), { key: "not_checked", label: L("Not yet checked", "Bado haijakaguliwa"), value: k.extra.bands.not_checked, color: GREY }].map((r) => ({ ...r, value: r.value > 0 && r.value < k.minCell ? null : r.value, hiddenText: L("fewer than 3", "chini ya 3") }));
  const quality = (
    <>
      <div className="dash-grid">
        <Box title={L("Records Rating bands (latest rating)", "Viwango vya Kumbukumbu (cha mwisho)")}><Bars rows={bandRows} labelWidth={130} /></Box>
        <Box title={L("Complaints", "Malalamiko")}><Big v={sup(k.extra.complaints, `${k.extra.complaintsResolved} / ${k.extra.complaints}`)} label={L("resolved / received", "yametatuliwa / yamepokelewa")} /></Box>
      </div>
      <Card title={L("How each figure is defined", "Jinsi kila takwimu inavyopimwa")}>
        <div className="kv">{DEFINITIONS.flatMap(([key, name, def]) => [<span key={`${key}-n`}><b>{tl(name)}</b></span>, <span key={`${key}-d`}>{tl(def)}</span>])}</div>
      </Card>
    </>
  );
  const sandboxRows = months.map((m) => {
    const end = m.month === monthKey(f.to) ? f.to : addDays(`${monthKey(addDays(`${m.month}-28`, 5))}-01`, -1);
    const kk = computeKpis(state, { ...f, from: `${m.month}-01`, to: end }, t);
    return { month: m.month, kk };
  });
  const sandboxCsv = () => { logExport("Sandbox monthly CSV"); downloadText(`tijapass-sandbox-${f.to}.csv`, [["month", "registered", "active", "finance_ready_share", "requested_tzs", "approved_tzs", "loans_disbursed", "par30", "on_time_rate", "women_share", "complaints_received", "complaints_resolved"], ...sandboxRows.map(({ month, kk }) => kk.hidden ? [month, "hidden"] : [month, kk.k1.registered, kk.k1.active, Math.round(kk.k3.ready * 1000) / 10, kk.k4.requested ?? "suppressed", kk.k4.approved ?? "suppressed", kk.k5.disbursedCount, Math.round(kk.k6.par30 * 1000) / 10, Math.round(kk.k6.repaymentRate * 1000) / 10, Math.round(kk.k8.womenShare * 1000) / 10, kk.extra.complaints, kk.extra.complaintsResolved])].map((r) => r.join(",")).join("\n")); };
  const sandbox = (
    <Card title={L("Monthly Sandbox report", "Ripoti ya mwezi ya Sandbox")} actions={<button className="btn small" disabled={!canExport} onClick={sandboxCsv}><Download size={16} />CSV</button>}>
      <div className="table-wrap"><table className="t"><thead><tr><th>{L("Month", "Mwezi")}</th><th className="num">{L("Registered", "Zimesajiliwa")}</th><th className="num">{L("Active", "Zinatumika")}</th><th className="num">{L("Ready", "Tayari")}</th><th className="num">{L("Disbursed", "Zimetolewa")}</th><th className="num">PAR30</th><th className="num">{L("Complaints", "Malalamiko")}</th></tr></thead><tbody>
        {sandboxRows.map(({ month, kk }) => kk.hidden ? <tr key={month}><td>{month}</td><td colSpan={6} className="muted">{L("hidden: group too small", "imefichwa: kundi dogo")}</td></tr> : <tr key={month}><td>{month}</td><td className="num">{kk.k1.registered}</td><td className="num">{kk.k1.active}</td><td className="num">{pct(kk.k3.ready)}</td><td className="num">{kk.k5.disbursedCount}</td><td className="num">{pct(kk.k6.par30, 1)}</td><td className="num">{kk.extra.complaintsResolved} / {kk.extra.complaints}</td></tr>)}
      </tbody></table></div>
      <p className="chart-note">{L("Generated from the app each month; matches the monthly report the Sandbox expects. Incidents and the exit plan are reported alongside by TFL.", "Inatolewa na programu kila mwezi; inaendana na ripoti ya mwezi inayotakiwa na Sandbox. Matukio na mpango wa kujitoa vinaripotiwa pamoja na TFL.")}</p>
    </Card>
  );
  const exportBox = (
    <Card title={L("Export", "Pakua")}>
      <div className="row no-print">
        <button className="btn" disabled={!canExport} onClick={csv}><Download size={18} />{L("Export CSV", "Pakua CSV")}</button>
        <button className="btn" disabled={!canExport} onClick={() => { logExport("PDF"); window.print(); }}><Printer size={18} />{L("Export PDF", "Pakua PDF")}</button>
      </div>
      {!canExport && <p className="small muted mt">{L(`Exports of filtered groups need at least ${2 * k.minGroup} businesses.`, `Ili kupakua makundi yaliyochujwa, yanahitajika biashara angalau ${2 * k.minGroup}.`)}</p>}
      <p className="small muted mt">{L("Every export is logged. Projections, owner-reported figures and verified figures carry different labels in the file.", "Kila upakuaji unarekodiwa. Makadirio, takwimu za wamiliki na takwimu zilizohakikiwa zina lebo tofauti kwenye faili.")}</p>
    </Card>
  );
  const body = { kpi: overview, "kpi-reach": reach, "kpi-credit": credit, "kpi-portfolio": portfolio, "kpi-wy": wy, "kpi-quality": quality, "kpi-sandbox": sandbox, "kpi-export": exportBox }[section] || overview;
  return (
    <div className="stack">
      {filters}
      <p className="small muted">{k.count} {L("businesses in this group", "biashara katika kundi hili")} · {fmtDate(k.from)} – {fmtDate(k.to)} · {L("as of", "hadi")} {fmtDate(t)}</p>
      {body}
      {section === "kpi" && <p className="small muted">{L(`Sales growth compares complete months: ${k.k10.firstMonth} with ${k.k10.lastMonth}.`, `Ukuaji wa mauzo unalinganisha miezi kamili: ${k.k10.firstMonth} na ${k.k10.lastMonth}.`)} {money(k.k10.revenueFirst)} → {money(k.k10.revenueLast)}</p>}
    </div>
  );
}
