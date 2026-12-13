// Routes and access checks (ROLE-03): every screen states who may open it; anything else returns the user to their home.
const VerifyQueue = lazy(() => import("./screens/admin/VerifyQueue.jsx"));
import { Suspense, lazy, useEffect } from "react";
import { myOrg } from "./lib/access.js";
import { L, tl } from "./lib/i18n.js";
import { useStore } from "./lib/store.jsx";
import { Shell } from "./ui/Shell.jsx";
import { MENUS, homeFor, routeAllowedFor } from "./ui/menus.js";
import { hasFeature } from "./core/billing.js";
import { today as todayOf } from "./core/util.js";
import SignIn from "./screens/SignIn.jsx";
import Home, { Activity, RatingScreen, Reports } from "./screens/business/Home.jsx";
import Record from "./screens/business/Record.jsx";
import Close from "./screens/business/Close.jsx";
import Finance from "./screens/business/Finance.jsx";
import Profile from "./screens/business/Profile.jsx";
import { BusinessSuppliers, Help, Messages, OrgProfile, Packages, PendingApproval, Wallet } from "./screens/shared.jsx";
const Officer = () => import("./screens/admin/Officer.jsx");
const BusinessRoute = lazy(() => Officer().then((m) => ({ default: m.BusinessRoute })));
const OffActivity = lazy(() => Officer().then((m) => ({ default: m.OffActivity })));
const OffChanges = lazy(() => Officer().then((m) => ({ default: m.OffChanges })));
const OffClose = lazy(() => Officer().then((m) => ({ default: m.OffClose })));
const OfficerHome = lazy(() => Officer().then((m) => ({ default: m.OfficerHome })));
const RC = () => import("./screens/admin/RatingCheck.jsx");
const RatingCheck = lazy(() => RC().then((m) => ({ default: m.RatingCheck })));
const RatingDue = lazy(() => RC().then((m) => ({ default: m.RatingDue })));
import { AdminLoans, Approvals, Ledger, Queries, RatingReview, approvalCounts } from "./screens/admin/DataAdmin.jsx";
const SAx = () => import("./screens/admin/SystemAdmin.jsx");
const [AdminPackages, Audit, Fields, ReportDesign, Settings, TestData, Users] = ["AdminPackages", "Audit", "Fields", "ReportDesign", "Settings", "TestData", "Users"].map((n) => lazy(() => SAx().then((m) => ({ default: m[n] }))));
const FIx = () => import("./screens/fi/Fi.jsx");
const [Billing, Directory, FiBusiness, FiHome, FiLoan, FiLoans, FiSuppliers, Products] = ["Billing", "Directory", "FiBusiness", "FiHome", "FiLoan", "FiLoans", "FiSuppliers", "Products"].map((n) => lazy(() => FIx().then((m) => ({ default: m[n] }))));
const SUx = () => import("./screens/supplier/Supplier.jsx");
const [SupHome, SupOrders, SupProducts, SupQuotes] = ["SupHome", "SupOrders", "SupProducts", "SupQuotes"].map((n) => lazy(() => SUx().then((m) => ({ default: m[n] }))));
const Kpi = lazy(() => import("./screens/reports/Kpi.jsx"));
const DBx = () => import("./screens/v13/Dashboards.jsx");
const [OfficerDay, OpsDashboard, Partners, SuperHome, Switches, SystemHealth] = ["OfficerDay", "OpsDashboard", "Partners", "SuperHome", "Switches", "SystemHealth"].map((n) => lazy(() => DBx().then((m) => ({ default: m[n] }))));
const FiPortfolio = lazy(() => import("./screens/v13/FspScreens.jsx").then((m) => ({ default: m.FiPortfolio })));
import { setAiEnabled } from "./lib/ai.js";

const B = ["business"];
// V13: System Admin opens no business records; the Super user reads them but does not change them.
const OFF = ["officer", "dataAdmin", "super"];
const DA = ["dataAdmin", "super"];
const APPROVERS = ["officer", "dataAdmin", "super"];
const SA = ["systemAdmin", "super"];
const FI = ["fi"];
const SUP = ["supplier"];
const ALL = ["business", "fi", "supplier", "officer", "dataAdmin", "systemAdmin", "super", "reports"];
const t = (en, sw) => ({ en, sw });

export const ROUTES = {
  home: { C: Home, roles: B }, record: { C: Record, roles: B }, close: { C: Close, roles: B, title: t("Close my day", "Funga siku yangu") }, activity: { C: Activity, roles: B },
  reports: { C: Reports, roles: B }, finance: { C: Finance, roles: B }, suppliers: { C: BusinessSuppliers, roles: B }, packages: { C: Packages, roles: B }, profile: { C: Profile, roles: B },
  rating: { C: RatingScreen, roles: B, title: t("Records Rating", "Kiwango cha Kumbukumbu") },
  wallet: { C: Wallet, roles: [...B, ...FI, ...SUP] }, messages: { C: Messages, roles: [...B, ...FI, ...SUP, ...OFF] }, help: { C: Help, roles: ALL.filter((r) => r !== "reports") },
  "fi-home": { C: FiHome, roles: FI }, "fi-directory": { C: Directory, roles: FI }, "fi-business": { C: FiBusiness, roles: FI, title: t("Business file", "Faili la biashara") }, "fi-loans": { C: FiLoans, roles: FI },
  "fi-loan": { C: FiLoan, roles: FI, title: t("Loan request", "Ombi la mkopo") }, "fi-products": { C: Products, roles: FI }, "fi-suppliers": { C: FiSuppliers, roles: FI }, "fi-billing": { C: Billing, roles: FI }, "org-profile": { C: OrgProfile, roles: [...FI, ...SUP] },
  "sup-home": { C: SupHome, roles: SUP }, "sup-products": { C: SupProducts, roles: SUP }, "sup-quotes": { C: SupQuotes, roles: SUP }, "sup-orders": { C: SupOrders, roles: SUP },
  "off-day": { C: OfficerDay, roles: ["officer"] }, ops: { C: OpsDashboard, roles: ["dataAdmin"] }, "sys-health": { C: SystemHealth, roles: SA }, "super-home": { C: SuperHome, roles: ["super"] },
  switches: { C: Switches, roles: SA }, partners: { C: Partners, roles: SA }, "fi-portfolio": { C: FiPortfolio, roles: FI },
  "off-businesses": { C: OfficerHome, roles: OFF }, verify: { C: VerifyQueue, roles: ["officer", "dataAdmin"] }, "off-rating": { C: RatingDue, roles: ["officer"] }, "off-activity": { C: OffActivity, roles: OFF },
  "off-close": { C: OffClose, roles: OFF }, "off-changes": { C: OffChanges, roles: ["officer"] }, business: { C: BusinessRoute, roles: OFF, title: t("Business file", "Faili la biashara") },
  "rating-check": { C: RatingCheck, roles: ["officer"], title: t("Monthly records check", "Ukaguzi wa kumbukumbu wa mwezi") },
  approvals: { C: Approvals, roles: APPROVERS }, ledger: { C: Ledger, roles: DA }, "rating-review": { C: RatingReview, roles: ["dataAdmin"] }, "admin-queries": { C: Queries, roles: DA }, "admin-loans": { C: AdminLoans, roles: DA },
  users: { C: Users, roles: SA }, "admin-packages": { C: AdminPackages, roles: SA }, settings: { C: Settings, roles: SA }, fields: { C: Fields, roles: SA }, "report-design": { C: ReportDesign, roles: SA }, audit: { C: Audit, roles: SA },
  kpi: { C: Kpi, roles: ["reports", "super"] }, "test-data": { C: TestData, roles: ["super"] },
  ...Object.fromEntries(["kpi-reach", "kpi-credit", "kpi-portfolio", "kpi-wy", "kpi-quality", "kpi-sandbox", "kpi-export"].map((id) => [id, { C: () => <Kpi focus={id} />, roles: ["reports", "super"] }]))
};

export default function App() {
  const { state, user, route, params, go } = useStore();
  setAiEnabled(state.settings?.switches?.aiReader?.on !== false);
  const home = user ? homeFor(user.role) : "";
  const r = ROUTES[route];
  const allowed = user && r && r.roles.includes(user.role) && routeAllowedFor(user, route);
  useEffect(() => {
    if (user && route && !allowed) go(home);
  }, [user, route, allowed, home, go]);
  if (!user) return <SignIn />;
  // Staff sign-ins pause when the business's Premium ends (11 Nov); nothing is deleted.
  if (user.member && !hasFeature(state, state.businesses.find((b) => b.id === user.businessId), "team", todayOf(state))) return <StaffPaused />;
  const org = myOrg(state, user);
  if ((user.role === "fi" || user.role === "supplier") && org?.status !== "approved") return <PendingApproval />;
  const id = allowed ? route : home;
  const R = ROUTES[id];
  const item = (MENUS[user.role] || []).find((m) => m.id === id);
  const title = item ? tl(item) : R?.title ? tl(R.title) : L("TijaPass", "TijaPass");
  const counts = {};
  if (["officer", "dataAdmin", "super"].includes(user.role)) counts.approvals = approvalCounts(state, user).total || 0;
  if (user.role === "business") counts.finance = state.loans.filter((l) => l.businessId === user.businessId && l.status === "offered").length;
  if (user.role === "fi") counts["fi-loans"] = state.loans.filter((l) => l.fiId === user.orgId && ["requested", "accepted"].includes(l.status)).length;
  if (user.role === "supplier") counts["sup-quotes"] = state.quoteRequests.filter((q) => q.supplierId === user.orgId && q.status === "requested").length;
  const C = R.C;
  return (
    <Shell title={title} counts={counts}>
      <Suspense fallback={<p className="muted">{L("Loading…", "Inapakia…")}</p>}><C key={id + JSON.stringify(params)} /></Suspense>
    </Shell>
  );
}

function StaffPaused() {
  const { signOut } = useStore();
  return (
    <div className="signin-wrap"><div className="signin-main"><div className="card stack">
      <h1>{L("Staff sign-in paused", "Kuingia kwa mfanyakazi kumesitishwa")}</h1>
      <p>{L("The business's Premium package has ended, so staff sign-ins are paused. All records are safe. Ask the owner to renew Premium.", "Kifurushi cha Premium cha biashara kimeisha, hivyo kuingia kwa wafanyakazi kumesitishwa. Kumbukumbu zote ziko salama. Mwombe mmiliki ahuishe Premium.")}</p>
      <button className="btn primary" onClick={signOut}>{L("Sign out", "Toka")}</button>
    </div></div></div>
  );
}
