// V13 dashboards for TijaPass staff: Super user home, Data Admin operations, officer "My day", System Admin
// "System health", feature switches, and partners with adverts. Tiles first, then charts in a fixed order.
import { AlertTriangle, MapPin, Power } from "lucide-react";
import { useMemo, useState } from "react";
import { PACKAGE_RANK, fiBill, sponsorCounts, tierOf } from "../../core/billing.js";
import { effectiveLevel } from "../../core/changes.js";
import { isClosed } from "../../core/dailyClose.js";
import { openDifference } from "../../core/credit.js";
import { bandFor, dueList, latestRating } from "../../core/rating.js";
import { REGIONS } from "../../core/seed.js";
import { SECTORS } from "../../core/sectors.js";
import { verifyQueue } from "../../core/verify.js";
import { addDays, money, monthKey, sum, today } from "../../core/util.js";
import { AD_PLACES, SWITCHES, canDecideChange, decideAdvert, decideSwitch, emergencyOff, proposeAdvert, proposeSwitch, setFoundingTier, transferOfficer, OFFICER_CHANGE_REASONS } from "../../lib/actions.js";
import { aiStatus } from "../../lib/ai.js";
import { businessesInScope, can } from "../../lib/access.js";
import { L, tl } from "../../lib/i18n.js";
import { useAction, useStore } from "../../lib/store.jsx";
import { Bars, C, Columns, Tile, Tiles } from "../../ui/charts.jsx";
import { AmountInput, Card, Chips, Empty, Field, Pill, ReasonModal, Select, Text, fmtDate, fmtDateTime } from "../../ui/components.jsx";

const mLabel = (mk) => new Date(`${mk}-15T12:00:00Z`).toLocaleString("en-GB", { month: "short" });
const lastMonths = (t, n = 6) => { const out = []; for (let i = n - 1; i >= 0; i--) out.push(monthKey(addDays(`${monthKey(t)}-15`, -30 * i))); return [...new Set(out)]; };
const monthEnd = (mk) => addDays(`${monthKey(addDays(`${mk}-28`, 5))}-01`, -1);

// ------------------------------------------------------------------ Super user home (replaces "My businesses")
export function SuperHome() {
  const { state, user, go } = useStore();
  const t = today(state);
  const biz = state.businesses.filter((b) => b.status !== "archived");
  const since30 = addDays(t, -30);
  const days = new Map();
  for (const e of state.entries) if (e.status === "posted" && e.date >= since30) { const s = days.get(e.businessId) || new Set(); s.add(e.date); days.set(e.businessId, s); }
  const active = biz.filter((b) => (days.get(b.id)?.size || 0) >= (state.settings.activeMinDays ?? 10)).length;
  const paidNow = biz.filter((b) => state.subscriptions.some((s) => s.ownerId === b.id && s.status === "active" && s.from <= t && s.to >= t && (PACKAGE_RANK[s.packageId] || 0) >= 3)).length;
  const month = monthKey(t);
  const bizIncome = sum(state.payments.filter((p) => p.status === "success" && p.at.slice(0, 7) === month), (p) => p.amount);
  const fspBills = state.fis.filter((f) => f.status === "approved").map((f) => fiBill(state, f, month, t));
  const income = [
    { key: "biz", label: L("Business plans", "Vifurushi vya biashara"), value: bizIncome },
    { key: "subs", label: L("FSP subscriptions", "Ada za taasisi za fedha"), value: sum(fspBills, (b) => b.subscription) },
    { key: "views", label: L("Passport views", "Mitazamo ya Pasipoti"), value: sum(fspBills, (b) => b.assessmentTotal) },
    { key: "ads", label: L("Adverts", "Matangazo"), value: sum((state.adverts || []).filter((a) => a.status === "approved" && a.from <= t && a.to >= t), (a) => a.monthlyFee || 0) }
  ];
  const l3 = state.changeRequests.filter((c) => c.status === "pending" && canDecideChange(state, user, c)).length;
  const proposals = (state.pendingConfig || []).length + (state.pendingSwitches || []).length + state.users.filter((u) => u.status === "pending" || u.pendingRole).length + (state.adverts || []).filter((a) => a.status === "proposed").length;
  const months = lastMonths(t);
  const regPaid = months.map((mk) => ({ label: mLabel(mk), reg: biz.filter((b) => b.startDate <= monthEnd(mk)).length, paid: biz.filter((b) => state.subscriptions.some((s) => s.ownerId === b.id && s.status !== "replaced" && s.from <= monthEnd(mk) && s.to >= `${mk}-01` && (PACKAGE_RANK[s.packageId] || 0) >= 3)).length }));
  const decided = state.changeRequests.filter((c) => c.decidedAt);
  const sla = state.settings.changeLimits?.slaDays || { 1: 2, 2: 3, 3: 5 };
  const times = [1, 2, 3].map((lvl) => { const list = decided.filter((c) => (c.decidedLevel ?? c.level) === lvl); const avg = list.length ? sum(list, (c) => (Date.parse(c.decidedAt) - Date.parse(c.at)) / 86400000) / list.length : null; return { key: `l${lvl}`, label: L(`Level ${lvl} (limit ${sla[lvl]} days)`, `Ngazi ${lvl} (kikomo siku ${sla[lvl]})`), value: avg == null ? null : Math.round(avg * 10) / 10, color: avg != null && avg > sla[lvl] ? C.bad : C.accent }; });
  const officers = state.users.filter((u) => u.role === "officer" && u.active !== false);
  const load = officers.map((o) => { const mine = biz.filter((b) => b.officerId === o.id); return { key: o.id, label: o.name, value: mine.length, note: `${dueList(state, mine, t).filter((x) => x.overdue).length} ${L("overdue", "zimechelewa")}` }; });
  const bands = ["excellent", "good", "okay", "poor"].map((k, i) => ({ key: k, label: tl(bandFor({ excellent: 95, good: 80, okay: 60, poor: 30 }[k])), value: biz.filter((b) => { const r = latestRating(state, b.id); return r && bandFor(r.score).key === k; }).length, color: C.accent, opacity: 1 - i * 0.2 }));
  return (
    <div className="stack">
      <Tiles>
        <Tile label={L("Businesses registered", "Biashara zilizosajiliwa")} value={biz.length} note={`${active} ${L("active", "zinatumika")}`} trend={regPaid.map((x) => x.reg)} onClick={() => go("off-businesses")} />
        <Tile label={L("On a paid verified plan", "Kwenye mpango wa uhakiki unaolipiwa")} value={paidNow} note={biz.length ? `${Math.round((paidNow / biz.length) * 100)}%` : ""} trend={regPaid.map((x) => x.paid)} />
        <Tile label={L("Income this month", "Mapato mwezi huu")} value={money(sum(income, (x) => x.value)).replace("TZS ", "")} note="TZS" />
        <Tile label={L("Level 3 approvals waiting", "Idhini za ngazi ya 3 zinazosubiri")} value={l3} tone={l3 ? "warn" : "good"} note={l3 ? L("open the queue", "fungua orodha") : L("none waiting", "hakuna")} onClick={() => go("approvals")} />
        <Tile label={L("Proposals to approve", "Mapendekezo ya kuidhinisha")} value={proposals} note={L("settings, switches, staff, adverts", "mipangilio, swichi, wafanyakazi, matangazo")} onClick={() => go("switches")} />
        <Tile label={L("Frozen Passports", "Pasipoti zilizosimamishwa")} value={biz.filter((b) => b.frozen).length} tone={biz.some((b) => b.frozen) ? "bad" : ""} onClick={() => go("approvals")} />
      </Tiles>
      <div className="dash-grid">
        <Card title={L("Registered and on a paid plan, by month", "Zilizosajiliwa na zenye mpango wa kulipia, kwa mwezi")}><Columns rows={regPaid} aKey="reg" bKey="paid" aLabel={L("Registered", "Zimesajiliwa")} bLabel={L("Paid verified plan", "Mpango wa uhakiki")} /></Card>
        <Card title={L("Income by source this month (TZS)", "Mapato kwa chanzo mwezi huu (TZS)")}><Bars rows={income} unit="TZS" labelWidth={150} accentKey="views" /></Card>
        <Card title={L("Average days to decide a change, against the limit", "Wastani wa siku kuamua badiliko, dhidi ya kikomo")}><Bars rows={times} labelWidth={170} /><p className="chart-note">{L("Red: slower than the time limit for that level.", "Nyekundu: polepole kuliko kikomo cha ngazi hiyo.")}</p></Card>
        <Card title={L("Officer workload", "Kazi ya kila afisa")}><Bars rows={load} labelWidth={130} /><p className="chart-note">{L("The Business Plan assumes about 200 visits a month per officer.", "Mpango wa Biashara unakadiria takriban ziara 200 kwa mwezi kwa kila afisa.")}</p></Card>
        <Card title={L("Records Rating bands", "Viwango vya Kumbukumbu")}><Bars rows={bands} labelWidth={110} /></Card>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Data Admin: operations dashboard
export function OpsDashboard() {
  const { state, user, go } = useStore();
  const act = useAction();
  const t = today(state);
  const pending = state.changeRequests.filter((c) => c.status === "pending");
  const byLevel = [1, 2, 3].map((lvl) => { const list = pending.filter((c) => effectiveLevel(state, c, t) === lvl); const oldest = list.map((c) => c.at).sort()[0]; return { key: `l${lvl}`, label: L(`Level ${lvl}`, `Ngazi ${lvl}`), value: list.length, note: oldest ? L(`oldest ${Math.round((Date.parse(t) - Date.parse(oldest.slice(0, 10))) / 86400000)} days`, `kongwe siku ${Math.round((Date.parse(t) - Date.parse(oldest.slice(0, 10))) / 86400000)}`) : "", accent: lvl === 2 }; });
  const vq = verifyQueue(state, user, t);
  const identity = state.businesses.filter((b) => b.status !== "archived" && (b.kyc?.status || "pending") === "pending").length;
  const suspense = state.closes.filter((c) => openDifference(c) > 0.004);
  const officers = state.users.filter((u) => u.role === "officer" && u.active !== false);
  const biz = state.businesses.filter((b) => b.status !== "archived");
  const overdueBy = officers.map((o) => ({ key: o.id, label: o.name, value: dueList(state, biz.filter((b) => b.officerId === o.id), t).filter((x) => x.overdue).length, color: C.bad, opacity: 0.6 }));
  const [transfer, setTransfer] = useState(null);
  const [toId, setToId] = useState("");
  const [why, setWhy] = useState("workload");
  return (
    <div className="stack">
      <Tiles>
        <Tile label={L("Changes waiting", "Mabadiliko yanayosubiri")} value={pending.length} note={L("by level below", "kwa ngazi hapa chini")} onClick={() => go("approvals")} />
        <Tile label={L("To verify", "Za kuhakiki")} value={vq.rows.length} onClick={() => go("verify")} />
        <Tile label={L("Identity checks", "Uhakiki wa utambulisho")} value={identity} tone={identity ? "warn" : "good"} onClick={() => go("approvals")} />
        <Tile label={L("Cash differences open", "Tofauti za pesa zilizo wazi")} value={suspense.length} note={money(sum(suspense, openDifference))} tone={suspense.length ? "bad" : "good"} onClick={() => go("approvals")} />
        <Tile label={L("Held entries", "Miamala iliyozuiliwa")} value={state.entries.filter((e) => e.status === "held").length} onClick={() => go("approvals")} />
        <Tile label={L("Without an officer", "Bila afisa")} value={biz.filter((b) => !b.officerId).length} onClick={() => go("approvals")} />
      </Tiles>
      <div className="dash-grid">
        <Card title={L("Changes waiting, by level", "Mabadiliko yanayosubiri, kwa ngazi")}><Bars rows={byLevel} labelWidth={90} /><p className="chart-note">{L("Level 1 sits with officers, Level 3 with the Super user. Requests move up when their time limit passes.", "Ngazi ya 1 iko kwa maafisa, ngazi ya 3 kwa Msimamizi Mkuu. Maombi yanapanda muda ukipita.")}</p></Card>
        <Card title={L("Overdue Records Ratings by officer", "Viwango vilivyochelewa kwa kila afisa")}><Bars rows={overdueBy} labelWidth={130} /></Card>
      </div>
      <Card title={L("Officers and their businesses", "Maafisa na biashara zao")}>
        <div className="table-wrap"><table className="t"><thead><tr><th>{L("Officer", "Afisa")}</th><th className="num">{L("Businesses", "Biashara")}</th><th className="num">{L("Checks due", "Ukaguzi unaotakiwa")}</th><th /></tr></thead><tbody>
          {officers.map((o) => { const mine = biz.filter((b) => b.officerId === o.id); return <tr key={o.id}><td>{o.name}</td><td className="num">{mine.length}</td><td className="num">{dueList(state, mine, t).length}</td><td>{can(user, "assignOfficer") && mine.length > 0 && <button className="btn small" onClick={() => { setTransfer(o); setToId(""); }}>{L("Move all to another officer", "Hamisha zote kwa afisa mwingine")}</button>}</td></tr>; })}
        </tbody></table></div>
      </Card>
      {transfer && (
        <ReasonModal title={`${L("Move all businesses of", "Hamisha biashara zote za")} ${transfer.name}`} onClose={() => setTransfer(null)} onSubmit={(note) => act((d) => transferOfficer(d, user, transfer.id, toId, `${OFFICER_CHANGE_REASONS.find((r) => r.code === why)?.en}: ${note}`), L("Moved. The old officer no longer sees these businesses.", "Zimehamishwa. Afisa wa zamani haoni tena biashara hizi."))}>
          <Field label={L("New officer", "Afisa mpya")}><Select value={toId} onChange={setToId} placeholder={L("Choose", "Chagua")} options={officers.filter((o) => o.id !== transfer.id).map((o) => ({ value: o.id, label: o.name }))} /></Field>
          <Field label={L("Why", "Kwa nini")}><Select value={why} onChange={setWhy} options={OFFICER_CHANGE_REASONS.map((r) => ({ value: r.code, label: tl(r) }))} /></Field>
        </ReasonModal>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Officer: My day
export function OfficerDay() {
  const { state, user, go } = useStore();
  const t = today(state);
  const mine = businessesInScope(state, user);
  const due = dueList(state, mine, addDays(t, 1));
  // Route order: grouped by region, then nearest to the first stop (straight-line distance).
  const withGps = due.filter((x) => x.business.profile.gps);
  const route = [];
  const left = [...withGps];
  let cur = left.shift();
  while (cur) { route.push(cur); const p = cur.business.profile.gps; left.sort((a, b) => Math.hypot(a.business.profile.gps.lat - p.lat, a.business.profile.gps.lng - p.lng) - Math.hypot(b.business.profile.gps.lat - p.lat, b.business.profile.gps.lng - p.lng)); cur = left.shift(); }
  const ordered = [...route, ...due.filter((x) => !x.business.profile.gps)];
  const y = addDays(t, -1);
  const missed = mine.filter((b) => b.startDate <= y && !isClosed(state, b.id, y));
  const l1 = state.changeRequests.filter((c) => c.status === "pending" && canDecideChange(state, user, c));
  const mapUrl = (g) => `https://www.openstreetmap.org/?mlat=${g.lat}&mlon=${g.lng}#map=17/${g.lat}/${g.lng}`;
  return (
    <div className="stack">
      <Tiles>
        <Tile label={L("Visits today", "Ziara za leo")} value={ordered.length} onClick={() => go("off-rating")} />
        <Tile label={L("Missed yesterday's close", "Hawakufunga hesabu jana")} value={missed.length} tone={missed.length ? "warn" : "good"} onClick={() => go("off-close")} />
        <Tile label={L("Level 1 approvals", "Idhini za ngazi ya 1")} value={l1.length} tone={l1.length ? "warn" : "good"} onClick={() => go("approvals")} />
        <Tile label={L("My businesses", "Biashara zangu")} value={mine.length} onClick={() => go("off-businesses")} />
      </Tiles>
      <Card title={L("Today's visits in route order", "Ziara za leo kwa mpangilio wa njia")}>
        {!ordered.length && <Empty text={L("No visits due today.", "Hakuna ziara leo.")} />}
        <div className="list">
          {ordered.map((x, i) => (
            <div key={x.business.id} className="item" style={{ flexWrap: "wrap" }}>
              <span className="level-pill">{i + 1}</span>
              <div className="grow" style={{ minWidth: 180 }}><b>{x.business.profile.businessName}</b><div className="small muted">{x.business.profile.address || x.business.profile.region}{x.overdue ? ` · ${L("overdue", "imechelewa")}` : ""}</div></div>
              {x.business.profile.gps && <a className="btn small" href={mapUrl(x.business.profile.gps)} target="_blank" rel="noreferrer"><MapPin size={14} />{L("Map", "Ramani")}</a>}
              <button className="btn small primary" onClick={() => go("rating-check", { id: x.business.id })}>{L("Start check", "Anza ukaguzi")}</button>
            </div>
          ))}
        </div>
        <p className="chart-note">{L("Only businesses on the Verified plan or Premium Plus are visited each month.", "Biashara zilizo kwenye Mpango wa Uhakiki au Premium Plus pekee ndizo zinazotembelewa kila mwezi.")}</p>
      </Card>
      <Card title={L("Missed yesterday's close", "Hawakufunga hesabu jana")}>
        {!missed.length && <p className="small muted">{L("Everyone closed yesterday.", "Wote walifunga hesabu jana.")}</p>}
        <div className="list">{missed.slice(0, 20).map((b) => <div key={b.id} className="item"><div className="grow"><b>{b.profile.businessName}</b><div className="small muted">{b.profile.phone}</div></div><a className="btn small" href={`tel:${b.profile.phone}`}>{L("Call", "Piga simu")}</a></div>)}</div>
      </Card>
    </div>
  );
}

// ------------------------------------------------------------------ System Admin: System health
export function SystemHealth() {
  const { state, go } = useStore();
  const size = useMemo(() => JSON.stringify(state).length, [state]);
  let errors = [];
  try { errors = JSON.parse(localStorage.getItem("tijapass-v13-errors") || "[]"); } catch { errors = []; }
  const counts = [["businesses", L("Businesses", "Biashara")], ["entries", L("Entries", "Miamala")], ["closes", L("Daily closes", "Ufungaji wa siku")], ["ratings", L("Ratings", "Viwango")], ["loans", L("Loans", "Mikopo")], ["assessments", L("Passport views", "Mitazamo ya Pasipoti")], ["audit", L("Change history lines", "Mistari ya historia")]];
  const waiting = (state.pendingConfig || []).length + (state.pendingSwitches || []).length + state.users.filter((u) => u.status === "pending" || u.pendingRole).length;
  return (
    <div className="stack">
      <Tiles>
        <Tile label={L("Version", "Toleo")} value="13.0.0" note={L("web MVP, test data only", "toleo la wavuti, data za majaribio")} />
        <Tile label={L("Stored data", "Data iliyohifadhiwa")} value={`${(size / 1048576).toFixed(1)} MB`} note={size > 4 * 1048576 ? L("near the browser limit", "inakaribia kikomo cha kivinjari") : L("browser storage", "hifadhi ya kivinjari")} tone={size > 4 * 1048576 ? "warn" : ""} />
        <Tile label={L("AI reading", "AI kusoma")} value={state.settings.switches?.aiReader?.on === false ? L("Off", "Imezimwa") : aiStatus() === "ai" ? L("Connected", "Imeunganishwa") : L("Rules only", "Kanuni tu")} />
        <Tile label={L("Errors logged", "Hitilafu zilizorekodiwa")} value={errors.length} tone={errors.length ? "warn" : "good"} />
        <Tile label={L("Proposals waiting at Super user", "Mapendekezo yanasubiri kwa Msimamizi Mkuu")} value={waiting} onClick={() => go("switches")} />
      </Tiles>
      <div className="dash-grid">
        <Card title={L("Records held", "Kumbukumbu zilizopo")}><Bars rows={counts.map(([k, label]) => ({ key: k, label, value: (state[k] || []).length }))} labelWidth={150} /></Card>
        <Card title={L("Feature switches", "Swichi za huduma")}>
          {Object.entries(SWITCHES).map(([k, v]) => <div key={k} className="item"><div className="grow"><b>{tl(v)}</b><div className="small muted">{state.settings.switches?.[k]?.at ? `${fmtDateTime(state.settings.switches[k].at)} · ${state.settings.switches[k].by?.name}` : L("default", "chaguo la awali")}</div></div><Pill tone={state.settings.switches?.[k]?.on ? "green" : "grey"}>{state.settings.switches?.[k]?.on ? L("On", "Imewashwa") : L("Off", "Imezimwa")}</Pill></div>)}
          <button className="btn small mt" onClick={() => go("switches")}>{L("Propose a change", "Pendekeza badiliko")}</button>
        </Card>
      </div>
      <Card title={L("Recent errors", "Hitilafu za karibuni")}>
        {!errors.length ? <p className="small muted">{L("No errors recorded in this browser.", "Hakuna hitilafu zilizorekodiwa kwenye kivinjari hiki.")}</p> : <div className="list">{errors.slice(0, 20).map((e, i) => <div key={i} className="item"><AlertTriangle size={16} className="amber" /><div className="grow small"><b>{e.message}</b><div className="muted">{e.at} · {e.where}</div></div></div>)}</div>}
        {errors.length > 0 && <button className="btn small mt" onClick={() => { localStorage.removeItem("tijapass-v13-errors"); location.reload(); }}>{L("Clear the list", "Futa orodha")}</button>}
      </Card>
      <Card title={L("Before real data (live pilot)", "Kabla ya data halisi (majaribio halisi)")}>
        <ul className="small">
          <li>{L("Server API and PostgreSQL in place; this browser store is for testing only.", "API ya seva na PostgreSQL viwepo; hifadhi hii ya kivinjari ni ya majaribio tu.")}</li>
          <li>{L("Daily encrypted backups, with a restore tested every quarter.", "Nakala za kila siku zilizosimbwa, na urejeshaji kujaribiwa kila robo mwaka.")}</li>
          <li>{L("AI link: allowed origins, per-caller limits and signed tokens set on the server.", "Kiungo cha AI: tovuti zinazoruhusiwa, vikomo kwa kila mtumiaji na tokeni zilizosainiwa kwenye seva.")}</li>
          <li>{L("Independent penetration test before the pilot.", "Jaribio huru la usalama kabla ya majaribio.")}</li>
        </ul>
      </Card>
    </div>
  );
}

// ------------------------------------------------------------------ Feature switches (propose, approve, emergency off)
export function Switches() {
  const { state, user } = useStore();
  const act = useAction();
  const [modal, setModal] = useState(null);
  const [doc, setDoc] = useState("");
  const pending = state.pendingSwitches || [];
  return (
    <div className="stack">
      <p className="notice">{L("Statement upload and the wallet stay off for everyone until a Super user turns them on. System Admin proposes with the signed document; a different Super user approves. Anyone allowed can switch a feature off at once in an emergency.", "Kupakia taarifa ya akaunti na pochi vinabaki vimezimwa kwa wote hadi Msimamizi Mkuu aviwashe. Msimamizi wa Mfumo anapendekeza akiambatisha hati iliyosainiwa; Msimamizi Mkuu mwingine anaidhinisha. Anayeruhusiwa anaweza kuzima huduma papo hapo wakati wa dharura.")}</p>
      <div className="dash-grid">
        {Object.entries(SWITCHES).map(([k, v]) => {
          const cur = state.settings.switches?.[k];
          return (
            <Card key={k} title={tl(v)} actions={<Pill tone={cur?.on ? "green" : "grey"}>{cur?.on ? L("On", "Imewashwa") : L("Off", "Imezimwa")}</Pill>}>
              {cur?.at && <p className="small muted">{fmtDateTime(cur.at)} · {cur.by?.name}{cur.documentName ? ` · ${cur.documentName}` : ""}</p>}
              {k === "upload" && <p className="small">{L("Turn on only per provider, once an API or data-sharing agreement is signed. Statements then come from the provider, never as scanned or edited PDFs.", "Washa kwa kila mtoa huduma tu, baada ya makubaliano ya API au kushirikiana data kusainiwa. Taarifa zitatoka kwa mtoa huduma, si PDF zilizochanganuliwa au kuhaririwa.")}</p>}
              {k === "wallet" && <p className="small">{L("TijaPass is not a wallet or payment service. Turn on only after BOT's written go-ahead; until then fees go through a licensed payment partner.", "TijaPass si pochi wala huduma ya malipo. Washa baada ya ruhusa ya maandishi ya BOT tu; hadi hapo ada zinapita kwa mshirika wa malipo aliyesajiliwa.")}</p>}
              <div className="row mt">
                {can(user, "proposeConfig") && <button className="btn small" onClick={() => { setDoc(""); setModal({ type: "propose", key: k, on: !cur?.on }); }}>{cur?.on ? L("Propose switching off", "Pendekeza kuzima") : L("Propose switching on", "Pendekeza kuwasha")}</button>}
                {cur?.on && <button className="btn small danger" onClick={() => setModal({ type: "off", key: k })}><Power size={14} />{L("Emergency off", "Zima kwa dharura")}</button>}
              </div>
            </Card>
          );
        })}
      </div>
      <Card title={L("Waiting for approval", "Zinazosubiri idhini")}>
        {!pending.length && <p className="small muted">{L("Nothing waiting.", "Hakuna kinachosubiri.")}</p>}
        {pending.map((p) => (
          <div key={p.id} className="item" style={{ flexWrap: "wrap" }}>
            <div className="grow"><b>{tl(SWITCHES[p.key])}: {p.on ? L("on", "washa") : L("off", "zima")}</b><div className="small muted">{p.by?.name} · {fmtDateTime(p.at)} · {p.reason}{p.documentName ? ` · ${p.documentName}` : ""}</div></div>
            {can(user, "switches") && p.by?.id !== user.id && <><button className="btn small danger" onClick={() => setModal({ type: "decide", p, approve: false })}>{L("Decline", "Kataa")}</button><button className="btn small primary" onClick={() => setModal({ type: "decide", p, approve: true })}>{L("Approve", "Idhinisha")}</button></>}
          </div>
        ))}
      </Card>
      <Card title={L("Switch history", "Historia ya swichi")}>
        {!(state.switchHistory || []).length && <p className="small muted">{L("No changes yet.", "Bado hakuna mabadiliko.")}</p>}
        <div className="list">{(state.switchHistory || []).slice(0, 30).map((h, i) => <div key={i} className="item"><div className="grow small"><b>{tl(SWITCHES[h.key])}: {h.on ? L("on", "imewashwa") : L("off", "imezimwa")}</b><div className="muted">{fmtDateTime(h.at)} · {L("approved by", "imeidhinishwa na")} {h.by?.name} · {L("proposed by", "imependekezwa na")} {h.proposedBy?.name} · {h.reason}</div></div></div>)}</div>
      </Card>
      {modal?.type === "propose" && <ReasonModal title={`${tl(SWITCHES[modal.key])}: ${modal.on ? L("switch on", "washa") : L("switch off", "zima")}`} min={10} onClose={() => setModal(null)} onSubmit={(r) => act((d) => proposeSwitch(d, user, modal.key, modal.on, r, doc), L("Sent to a Super user", "Imetumwa kwa Msimamizi Mkuu"))}>
        {modal.on && ["upload", "wallet"].includes(modal.key) && <Field label={modal.key === "upload" ? L("Signed agreement (file name or reference)", "Makubaliano yaliyosainiwa (jina la faili au namba)") : L("BOT letter (reference)", "Barua ya BOT (namba)")}><Text value={doc} onChange={setDoc} /></Field>}
      </ReasonModal>}
      {modal?.type === "decide" && <ReasonModal title={modal.approve ? L("Approve switch change", "Idhinisha badiliko la swichi") : L("Decline switch change", "Kataa badiliko la swichi")} danger={!modal.approve} onClose={() => setModal(null)} onSubmit={(r) => act((d) => decideSwitch(d, user, modal.p.id, modal.approve, r), L("Done", "Imekamilika"))} />}
      {modal?.type === "off" && <ReasonModal title={`${L("Emergency off", "Zima kwa dharura")}: ${tl(SWITCHES[modal.key])}`} min={10} danger onClose={() => setModal(null)} onSubmit={(r) => act((d) => emergencyOff(d, user, modal.key, r), L("Switched off", "Imezimwa"))} />}
    </div>
  );
}

// ------------------------------------------------------------------ Partners and adverts
export function Partners() {
  const { state, user } = useStore();
  const act = useAction();
  const t = today(state);
  const counts = sponsorCounts(state);
  const tiers = state.packages.sponsorTiers.filter((x) => x.id !== "standard");
  const ceiling = sum(tiers, (x) => x.contribution * x.max);
  const [tierFor, setTierFor] = useState(null);
  const [tier, setTier] = useState("standard");
  const [contract, setContract] = useState("");
  const blank = { place: "home", sponsor: "", titleEn: "", titleSw: "", loan: false, apr: "", from: t, to: addDays(t, 30), monthlyFee: "", regions: [], sectors: [] };
  const [ad, setAd] = useState(blank);
  const [decide, setDecide] = useState(null);
  return (
    <div className="stack">
      <Tiles>
        {tiers.map((x) => <Tile key={x.id} label={tl(x)} value={`${counts[x.id]} / ${x.max}`} note={money(x.contribution)} />)}
        <Tile label={L("All seats together", "Nafasi zote kwa pamoja")} value={money(ceiling).replace("TZS ", "")} note={L("TZS ceiling, not the forecast", "TZS kikomo, si makadirio")} />
      </Tiles>
      <Card title={L("Founding partners", "Washirika waanzilishi")}>
        <p className="small muted mb">{L("Platinum: subscription and view fees waived in Years 1 to 3, logo on the business home screen, 2 co-branded SMS campaigns a year. Partner: subscription waived, views at the Enterprise rate less 50% in Year 1 and 25% in Years 2 and 3. Year 1 starts at go-live. The signed contract governs; no seat gives exclusivity.", "Platinum: ada ya kifurushi na ya mitazamo hazilipwi mwaka 1 hadi 3, nembo kwenye ukurasa wa mwanzo wa biashara, kampeni 2 za SMS kwa mwaka. Mshirika: ada ya kifurushi hailipwi, mitazamo kwa bei ya Enterprise ukitoa 50% mwaka wa 1 na 25% mwaka wa 2 na 3. Mwaka wa 1 unaanza huduma ikizinduliwa. Mkataba uliosainiwa ndio unaoongoza; hakuna nafasi yenye upekee.")}</p>
        <div className="list">
          {state.fis.filter((f) => f.status === "approved").map((f) => <div key={f.id} className="item"><div className="grow"><b>{f.name}</b><div className="small muted">{tl(state.packages.fi.find((p) => p.id === f.packageId))}{f.foundingContract ? ` · ${f.foundingContract.ref}` : ""}</div></div><Pill>{tl(tierOf(state, f))}</Pill>{can(user, "ads") && <button className="btn small" onClick={() => { setTier(tierOf(state, f)?.id || "standard"); setContract(f.foundingContract?.ref || ""); setTierFor(f); }}>{L("Change", "Badilisha")}</button>}</div>)}
        </div>
      </Card>
      <Card title={L("Adverts", "Matangazo")}>
        {!(state.adverts || []).length && <p className="small muted">{L("No adverts yet.", "Bado hakuna matangazo.")}</p>}
        <div className="table-wrap"><table className="t"><thead><tr><th>{L("Advert", "Tangazo")}</th><th>{L("Place", "Mahali")}</th><th>{L("Dates", "Tarehe")}</th><th className="num">{L("Views", "Mara lilivyoonekana")}</th><th className="num">{L("Taps", "Mibofyo")}</th><th>{L("Status", "Hali")}</th><th /></tr></thead><tbody>
          {(state.adverts || []).map((a) => <tr key={a.id}><td><b>{a.sponsor}</b><div className="tiny muted">{L(a.titleEn, a.titleSw)}{a.loan ? ` · ${a.apr}% ${L("a year", "kwa mwaka")}` : ""}</div></td><td className="small">{tl(AD_PLACES[a.place])}</td><td className="small">{fmtDate(a.from)} – {fmtDate(a.to)}</td><td className="num">{a.views}</td><td className="num">{a.taps}</td><td><Pill tone={a.status === "approved" ? "green" : a.status === "rejected" ? "red" : "orange"}>{a.status}</Pill></td><td>{a.status === "proposed" && can(user, "ads") && a.by?.id !== user.id && <button className="btn small" onClick={() => setDecide(a)}>{L("Decide", "Amua")}</button>}</td></tr>)}
        </tbody></table></div>
      </Card>
      <Card title={L("Propose an advert", "Pendekeza tangazo")}>
        <div className="form two">
          <Field label={L("Place", "Mahali")}><Select value={ad.place} onChange={(v) => setAd({ ...ad, place: v })} options={Object.entries(AD_PLACES).map(([k, v]) => ({ value: k, label: tl(v) }))} /></Field>
          <Field label={L("Advertiser", "Mtangazaji")}><Text value={ad.sponsor} onChange={(v) => setAd({ ...ad, sponsor: v })} /></Field>
          <Field label={L("Text in English", "Maandishi kwa Kiingereza")}><Text value={ad.titleEn} maxLength={80} onChange={(v) => setAd({ ...ad, titleEn: v })} /></Field>
          <Field label={L("Text in Kiswahili", "Maandishi kwa Kiswahili")}><Text value={ad.titleSw} maxLength={80} onChange={(v) => setAd({ ...ad, titleSw: v })} /></Field>
          <Field label={L("From", "Kuanzia")}><input className="input" type="date" value={ad.from} onChange={(e) => setAd({ ...ad, from: e.target.value })} /></Field>
          <Field label={L("To", "Hadi")}><input className="input" type="date" value={ad.to} onChange={(e) => setAd({ ...ad, to: e.target.value })} /></Field>
          <Field label={L("Monthly fee (TZS, 0 for founding partners)", "Ada ya mwezi (TZS, 0 kwa washirika waanzilishi)")}><AmountInput value={ad.monthlyFee} onChange={(v) => setAd({ ...ad, monthlyFee: v })} /></Field>
          <label className="check"><input type="checkbox" checked={ad.loan} onChange={(e) => setAd({ ...ad, loan: e.target.checked })} />{L("This is a loan advert", "Hili ni tangazo la mkopo")}</label>
          {ad.loan && <Field label={L("Yearly cost of credit (%)", "Gharama ya mkopo kwa mwaka (%)")}><Text value={ad.apr} onChange={(v) => setAd({ ...ad, apr: v.replace(/[^\d.]/g, "") })} inputMode="decimal" /></Field>}
          <Field label={L("Show only in regions (optional)", "Onyesha mikoa hii tu (si lazima)")}><Select value="" onChange={(v) => v && setAd({ ...ad, regions: [...new Set([...ad.regions, v])] })} placeholder={ad.regions.length ? ad.regions.join(", ") : L("All regions", "Mikoa yote")} options={REGIONS.map((r) => ({ value: r, label: r }))} /></Field>
          <Field label={L("Show only to sectors (optional)", "Onyesha sekta hizi tu (si lazima)")}><Select value="" onChange={(v) => v && setAd({ ...ad, sectors: [...new Set([...ad.sectors, v])] })} placeholder={ad.sectors.length ? ad.sectors.map((x) => tl(SECTORS.find((s) => s.id === x))).join(", ") : L("All sectors", "Sekta zote")} options={SECTORS.map((s) => ({ value: s.id, label: tl(s) }))} /></Field>
        </div>
        <p className="small muted mt">{L("Targeting uses region and sector only, never a business's records or rating. Each advert is marked \"Tangazo\" and shows at most once a day per owner.", "Kulenga kunatumia mkoa na sekta tu, kamwe si kumbukumbu wala kiwango cha biashara. Kila tangazo lina alama ya \"Tangazo\" na linaonekana mara moja tu kwa siku kwa kila mmiliki.")}</p>
        <button className="btn primary mt" onClick={() => act((d) => proposeAdvert(d, user, ad), L("Sent for a Super user's approval", "Imetumwa kwa Msimamizi Mkuu kuidhinisha")) && setAd(blank)}>{L("Propose", "Pendekeza")}</button>
      </Card>
      {tierFor && <ReasonModal title={`${L("Founding tier", "Ngazi ya mwanzilishi")}: ${tierFor.name}`} onClose={() => setTierFor(null)} onSubmit={(r) => act((d) => setFoundingTier(d, user, tierFor.id, tier, r, contract), L("Saved", "Imehifadhiwa"))}>
        <Field label={L("Tier", "Ngazi")}><Chips value={tier} onChange={setTier} options={state.packages.sponsorTiers.map((x) => ({ value: x.id, label: `${tl(x)}${x.id !== "standard" ? ` (${counts[x.id]}/${x.max})` : ""}` }))} /></Field>
        {tier !== "standard" && <Field label={L("Signed contract reference", "Namba ya mkataba uliosainiwa")}><Text value={contract} onChange={setContract} /></Field>}
      </ReasonModal>}
      {decide && <ReasonModal title={`${L("Advert", "Tangazo")}: ${decide.sponsor}`} onClose={() => setDecide(null)} onSubmit={(r) => act((d) => decideAdvert(d, user, decide.id, true, r), L("Approved", "Imeidhinishwa"))} okLabel={L("Approve", "Idhinisha")} />}
    </div>
  );
}
