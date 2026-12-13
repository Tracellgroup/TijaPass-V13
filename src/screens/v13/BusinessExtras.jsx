// V13 business features: money coach card, affordability check, home banner, founding partner strip, offline queue.
import { Lightbulb, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import { hasFeature } from "../../core/billing.js";
import { affordCheck, coach } from "../../core/coach.js";
import { money, today } from "../../core/util.js";
import { addEntry, advertFor, recordAdView } from "../../lib/actions.js";
import { L, getLang, tl } from "../../lib/i18n.js";
import { useStore } from "../../lib/store.jsx";
import { AmountInput, Card, Chips, Field, Text, fmtDate } from "../../ui/components.jsx";

export function CoachCard({ business }) {
  const { state, go } = useStore();
  const t = today(state);
  const c = coach(state, business, t);
  const full = hasFeature(state, business, "coach", t);
  const up = c.change != null && c.change >= 0;
  return (
    <Card title={<span><Lightbulb size={18} style={{ verticalAlign: -3 }} /> {L("Your money coach", "Mshauri wako wa biashara")}</span>}>
      <p>{L(`Profit this week: ${money(c.thisWeek.profit)}`, `Faida wiki hii: ${money(c.thisWeek.profit)}`)}{c.change != null && <span className={up ? "green" : "red"}> · {up ? "▲" : "▼"} {Math.abs(Math.round(c.change * 100))}% {L("on last week", "ukilinganisha na wiki iliyopita")}</span>}</p>
      {c.home > 0 && <p className="small mt">{L(`Money taken for home this week: ${money(c.home)}.`, `Pesa uliyochukua kwa matumizi ya nyumbani wiki hii: ${money(c.home)}.`)}</p>}
      {c.best.length > 0 && <p className="small">{L("Selling well", "Vinauzika vizuri")}: {c.best.join(", ")}</p>}
      {c.shortfall > 0 ? (
        <p className="notice warn mt"><b>{L("Get ready", "Jiandae")}</b>{L(`${money(c.dueTotal)} is due in the next ${c.daysTo} days (${c.dues.map((d) => `${tl(d.what)} ${fmtDate(d.date)}`).join(", ")}). Set aside about ${money(c.setAside)} a day.`, `${money(c.dueTotal)} zinatakiwa ndani ya siku ${c.daysTo} (${c.dues.map((d) => `${tl(d.what)} ${fmtDate(d.date)}`).join(", ")}). Weka kando takriban ${money(c.setAside)} kila siku.`)}</p>
      ) : c.dues.length ? <p className="small muted mt">{L(`Coming up: ${c.dues.map((d) => `${tl(d.what)} ${money(d.amount)} on ${fmtDate(d.date)}`).join("; ")}. Your money covers it.`, `Yanayokuja: ${c.dues.map((d) => `${tl(d.what)} ${money(d.amount)} tarehe ${fmtDate(d.date)}`).join("; ")}. Pesa yako inatosha.`)}</p> : null}
      {full ? <SavingsGoal business={business} /> : <p className="small muted mt">{L("The full coach (savings goals, weekly advice, shortfall alerts by SMS) comes with Premium Plus.", "Mshauri kamili (malengo ya akiba, ushauri wa kila wiki, tahadhari za upungufu kwa SMS) unakuja na Premium Plus.")} <button className="btn small ghost" onClick={() => go("packages")}>{L("See packages", "Angalia vifurushi")}</button></p>}
    </Card>
  );
}

function SavingsGoal({ business }) {
  const { update } = useStore();
  const g = business.goal;
  const [name, setName] = useState(g?.name || "");
  const [target, setTarget] = useState(g?.target || "");
  const [saved, setSaved] = useState(g?.saved || "");
  const share = g?.target ? Math.min(1, (g.saved || 0) / g.target) : 0;
  return (
    <div className="mt">
      {g ? <><p className="small"><b>{g.name}</b>: {money(g.saved || 0)} / {money(g.target)}</p><div className="sharebar"><span style={{ width: `${share * 100}%`, background: "#1f6fd1" }} /></div></> : <p className="small muted">{L("Set a savings goal, such as a fridge or next term's school fees.", "Weka lengo la akiba, kama friji au ada ya muhula ujao.")}</p>}
      <div className="form two mt">
        <Field label={L("Goal", "Lengo")}><Text value={name} maxLength={40} onChange={setName} /></Field>
        <Field label={L("Amount needed", "Kiasi kinachohitajika")}><AmountInput value={target} onChange={setTarget} /></Field>
        <Field label={L("Saved so far", "Kilichowekwa hadi sasa")}><AmountInput value={saved} onChange={setSaved} /></Field>
      </div>
      <button className="btn small mt" disabled={name.trim().length < 2 || !(Number(target) > 0)} onClick={() => update((d) => { const b = d.businesses.find((x) => x.id === business.id); b.goal = { name: name.trim(), target: Number(target), saved: Number(saved) || 0 }; })}>{L("Save goal", "Hifadhi lengo")}</button>
    </div>
  );
}

export function AffordabilityCheck({ business }) {
  const { state } = useStore();
  const t = today(state);
  const [amount, setAmount] = useState("");
  const [months, setMonths] = useState("6");
  const [rate, setRate] = useState("24");
  const [freq, setFreq] = useState("monthly");
  const r = Number(amount) > 0 ? affordCheck(state, business, t, { amount: Number(amount), months: Number(months) || 1, annualRate: Number(rate) || 0, frequency: freq }) : null;
  const color = { green: "good", amber: "warn", red: "bad" };
  return (
    <Card title={L("Can I repay? (affordability check)", "Je, naweza kulipa? (kipimo cha uwezo)")}>
      <p className="small muted mb">{L("Try a loan before you ask for it. The same rule lenders use: the lower of your profit and your cash from the business over 90 days, after the loans you already pay.", "Jaribu mkopo kabla ya kuuomba. Ni kanuni ileile wanayotumia wakopeshaji: kidogo kati ya faida yako na pesa inayobaki kutoka biashara kwa siku 90, baada ya mikopo unayolipa tayari.")}</p>
      <div className="form two">
        <Field label={L("Amount (TZS)", "Kiasi (TZS)")}><AmountInput value={amount} onChange={setAmount} /></Field>
        <Field label={L("Months", "Miezi")}><Text value={months} maxLength={2} onChange={(v) => setMonths(v.replace(/\D/g, ""))} inputMode="numeric" /></Field>
        <Field label={L("Interest (% a year)", "Riba (% kwa mwaka)")}><Text value={rate} maxLength={5} onChange={(v) => setRate(v.replace(/[^\d.]/g, ""))} inputMode="decimal" /></Field>
        <Field label={L("Pay every", "Lipa kila")}><Chips value={freq} onChange={setFreq} options={[{ value: "weekly", label: L("Week", "Wiki") }, { value: "monthly", label: L("Month", "Mwezi") }]} /></Field>
      </div>
      {r && (
        <div className={`notice ${color[r.light]} mt`}>
          <b>{r.light === "green" ? L("This fits your cash flow", "Hii inaendana na mzunguko wa pesa zako") : r.light === "amber" ? L("Tight: it uses almost all your room", "Inabana: inatumia karibu nafasi yako yote") : L("Too heavy for now", "Ni nzito kwa sasa")}</b>
          {L(`Instalment ${money(r.instalment)} each ${freq === "weekly" ? "week" : "month"} · total to repay ${money(r.totalRepay)} · cost of the loan ${money(r.cost)} (about ${r.yearlyPct}% a year). Room in your cash flow: ${money(r.capacity)} a month.`, `Rejesho ${money(r.instalment)} kila ${freq === "weekly" ? "wiki" : "mwezi"} · jumla ya kurejesha ${money(r.totalRepay)} · gharama ya mkopo ${money(r.cost)} (takriban ${r.yearlyPct}% kwa mwaka). Nafasi kwenye mzunguko wa pesa zako: ${money(r.capacity)} kwa mwezi.`)}
          <div className="tiny mt">{L("This explains; it never stops you from asking. Only the lender decides.", "Hii inaeleza tu; haikuzuii kuomba. Uamuzi ni wa mkopeshaji.")}</div>
        </div>
      )}
    </Card>
  );
}

// Banner on the business home: one advert at a time, marked "Tangazo", counted once a day per owner.
export function HomeBanner({ business }) {
  const { state, user, update } = useStore();
  const t = today(state);
  const on = state.settings?.switches?.banners?.on !== false;
  const ad = on ? advertFor(state, business, "home", t) : null;
  useEffect(() => { if (ad) update((d) => recordAdView(d, user, ad.id)); }, [ad?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const platinum = state.fis.filter((f) => f.status === "approved" && (f.sponsorTier === "platinum" || f.sponsorTier === "vip"));
  if (!ad && !platinum.length) return null;
  return (
    <div className="stack" style={{ gap: 8 }}>
      {ad && <div className="banner-ad" onClick={() => update((d) => recordAdView(d, user, ad.id, true))} role="button" tabIndex={0}><span className="tag">{L("Advert", "Tangazo")}</span><div className="grow"><b>{ad.sponsor}</b><div className="small">{getLang() === "sw" ? ad.titleSw : ad.titleEn}{ad.loan ? ` · ${L(`cost of credit about ${ad.apr}% a year`, `gharama ya mkopo takriban ${ad.apr}% kwa mwaka`)}` : ""}</div></div></div>}
      {platinum.length > 0 && <p className="tiny muted">{L("Founding partners", "Washirika waanzilishi")}: {platinum.map((f) => f.name).join(" · ")}</p>}
    </div>
  );
}

// Offline recording (web MVP stand-in for the native app's encrypted queue): entries made with no network wait on
// this phone with their own id, date and time, and send in order when the network returns. A repeat is kept once.
const QKEY = "tijapass-v13-offline";
export const offlineQueue = () => { try { return JSON.parse(localStorage.getItem(QKEY) || "[]"); } catch { return []; } };
export const queueEntry = (userId, entry) => { const q = offlineQueue(); q.push({ userId, entry, at: new Date().toISOString() }); localStorage.setItem(QKEY, JSON.stringify(q)); };
export function OfflineBar() {
  const { user, update, notify } = useStore();
  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  const [n, setN] = useState(offlineQueue().filter((x) => x.userId === user?.id).length);
  useEffect(() => {
    const flush = () => {
      const q = offlineQueue();
      const mine = q.filter((x) => x.userId === user?.id);
      if (!mine.length) return;
      let sent = 0;
      update((d) => { for (const x of mine) { try { addEntry(d, user, x.entry); sent += 1; } catch { /* stays visible as refused in Activity via notice */ } } });
      localStorage.setItem(QKEY, JSON.stringify(q.filter((x) => x.userId !== user?.id)));
      setN(0);
      if (sent) notify(L(`${sent} entries sent from this phone`, `Miamala ${sent} imetumwa kutoka simu hii`));
    };
    const on = () => { setOnline(true); flush(); };
    const off = () => setOnline(false);
    const tick = setInterval(() => setN(offlineQueue().filter((x) => x.userId === user?.id).length), 2000);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    if (navigator.onLine) flush();
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); clearInterval(tick); };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (online && !n) return null;
  return <div className="offline-bar"><WifiOff size={15} style={{ verticalAlign: -2 }} /> {online ? L(`${n} entries waiting to send`, `Miamala ${n} inasubiri kutumwa`) : L(`No network. Keep recording: ${n} entries saved on this phone will send when you are back online.`, `Hakuna mtandao. Endelea kuingiza: miamala ${n} imehifadhiwa kwenye simu hii na itatumwa mtandao ukirudi.`)}</div>;
}
