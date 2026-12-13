// Menus per user and admin tier (MENU-01), in the agreed order. Alerts sit behind the bell, not in the menu.
import {
  Activity, BadgeCheck, BarChart3, Building2, ClipboardCheck, ClipboardList, CreditCard, FileBarChart, FileSearch, Filter,
  HandCoins, Download, HelpCircle, Home, Inbox, Landmark, LayoutDashboard, ListChecks, MessageSquare, Package, PenLine,
  ScrollText, Settings, Database, ShieldCheck, ShoppingCart, SlidersHorizontal, Store, Tags, Truck, UserCircle, Users, Wallet, BookOpen,
  Sun, ToggleRight, Megaphone, LineChart
} from "lucide-react";

const m = (id, en, sw, icon) => ({ id, en, sw, icon });

// V13 menus (review: Roles, menus and separation of duties). Each role has its own menu; none inherits another's.
// "FSP" replaces "FI"; Record is "Ingiza taarifa", Finance is "Mikopo"; the ledger screens are "Accounting".
const HELP = m("help", "Help", "Msaada", HelpCircle);
const INBOX = m("messages", "Inbox", "Ujumbe", MessageSquare);

const OFFICER = [
  m("off-day", "My day", "Leo yangu", Sun),
  m("off-businesses", "My businesses", "Biashara zangu", Building2),
  m("verify", "To verify", "Za kuhakiki", ShieldCheck),
  m("off-rating", "Monthly records check", "Ukaguzi wa mwezi", ClipboardCheck),
  m("approvals", "Approvals", "Idhini", Inbox),
  m("off-close", "Daily-close follow-up", "Ufuatiliaji wa kufunga siku", ListChecks),
  m("off-activity", "Activity and statements", "Shughuli na taarifa", FileSearch),
  m("off-changes", "Recommend a change", "Pendekeza mabadiliko", PenLine),
  INBOX
];

const DATA_ADMIN = [
  m("ops", "Operations dashboard", "Dashibodi ya uendeshaji", LayoutDashboard),
  m("approvals", "Approvals", "Idhini", Inbox),
  m("verify", "To verify and identity", "Uhakiki", ShieldCheck),
  m("off-businesses", "Businesses and officers", "Biashara na maafisa", Building2),
  m("rating-review", "Records Rating review", "Mapitio ya viwango", BadgeCheck),
  m("ledger", "Accounting", "Uhasibu", BookOpen),
  m("admin-loans", "Loans and repayments", "Mikopo na marejesho", HandCoins),
  m("off-close", "Daily-close follow-up", "Ufuatiliaji wa kufunga siku", ListChecks),
  m("off-activity", "Activity and statements", "Shughuli na taarifa", FileSearch),
  m("admin-queries", "Complaints and queries", "Malalamiko na maswali", MessageSquare),
  INBOX
];

// System Admin: IT only. No approvals queue and no business records; every change goes to a Super user.
const SYSTEM_ADMIN = [
  m("sys-health", "System health", "Hali ya mfumo", Activity),
  m("users", "Users and roles", "Watumiaji", Users),
  m("settings", "Settings and switches", "Mipangilio", Settings),
  m("admin-packages", "Packages and prices", "Vifurushi na bei", Tags),
  m("report-design", "Templates and reports", "Violezo", FileBarChart),
  m("fields", "Form fields", "Sehemu za fomu", SlidersHorizontal),
  m("audit", "Change history", "Historia ya mabadiliko", ScrollText)
];

const SUPER = [
  m("super-home", "Dashboard", "Dashibodi", LayoutDashboard),
  m("approvals", "Approvals (Level 3)", "Idhini (ngazi ya 3)", Inbox),
  m("switches", "Feature switches", "Swichi za huduma", ToggleRight),
  m("admin-packages", "Packages and prices", "Vifurushi na bei", Tags),
  m("partners", "Partners and adverts", "Washirika na matangazo", Megaphone),
  m("kpi", "KPI dashboard", "Viashiria", BarChart3),
  m("off-businesses", "Businesses (read only)", "Biashara", Building2),
  m("ledger", "Accounting", "Uhasibu", BookOpen),
  m("users", "Users and roles", "Watumiaji", Users),
  m("settings", "Settings", "Mipangilio", Settings),
  m("audit", "Change history", "Historia ya mabadiliko", ScrollText),
  m("test-data", "Test data (pilot only)", "Data ya majaribio", Database)
];

export const MENUS = {
  business: [
    m("home", "Home", "Nyumbani", Home),
    m("record", "Record", "Ingiza taarifa", PenLine),
    m("activity", "My activity", "Shughuli zangu", Activity),
    m("finance", "Loans", "Mikopo", HandCoins),
    m("reports", "Reports", "Ripoti", BarChart3),
    m("suppliers", "Suppliers", "Wasambazaji", Store),
    INBOX,
    m("wallet", "Wallet", "Pochi", Wallet),
    m("packages", "Packages", "Vifurushi", Package),
    HELP,
    m("profile", "Profile", "Wasifu", UserCircle)
  ],
  fi: [
    m("fi-home", "Dashboard", "Dashibodi", LayoutDashboard),
    m("fi-directory", "Business directory", "Orodha ya biashara", Building2),
    m("fi-loans", "Loan requests", "Maombi ya mikopo", HandCoins),
    m("fi-portfolio", "Portfolio and repayments", "Mikopo inayodaiwa na marejesho", LineChart),
    m("fi-products", "Products and pricing", "Aina za mikopo na bei", Landmark),
    m("fi-suppliers", "Suppliers", "Wasambazaji", Store),
    INBOX,
    m("wallet", "Wallet", "Pochi", Wallet),
    m("fi-billing", "Package and billing", "Kifurushi na bili", CreditCard),
    HELP,
    m("org-profile", "Profile", "Wasifu", UserCircle)
  ],
  supplier: [
    m("sup-home", "Dashboard", "Dashibodi", LayoutDashboard),
    m("sup-products", "Products and prices", "Bidhaa na bei", ShoppingCart),
    m("sup-quotes", "Quote requests and quotes", "Maombi ya kotesheni na kotesheni", ClipboardList),
    m("sup-orders", "Orders, invoices and delivery", "Oda, ankara na kufikisha mzigo", Truck),
    INBOX,
    m("wallet", "Wallet", "Pochi", Wallet),
    HELP,
    m("org-profile", "Profile", "Wasifu", UserCircle)
  ],
  officer: [...OFFICER, HELP],
  dataAdmin: [...DATA_ADMIN, HELP],
  systemAdmin: [...SYSTEM_ADMIN, HELP],
  super: [...SUPER, HELP],
  // BOT and other report users: one overview, then the themes, in a fixed order.
  reports: [
    m("kpi", "Overview", "Muhtasari", LayoutDashboard),
    m("kpi-reach", "Reach and inclusion", "Wanaofikiwa", Users),
    m("kpi-credit", "Credit and financing gap", "Mikopo na pengo", HandCoins),
    m("kpi-portfolio", "Portfolio quality", "Ubora wa mikopo", LineChart),
    m("kpi-wy", "Women and youth", "Wanawake na vijana", BadgeCheck),
    m("kpi-quality", "Data quality", "Ubora wa data", ShieldCheck),
    m("kpi-sandbox", "Sandbox reports", "Ripoti za Sandbox", FileBarChart),
    m("kpi-export", "Export", "Pakua", Download)
  ]
};

export const homeFor = (role) => MENUS[role]?.[0]?.id || "help";

export const ShieldIcon = ShieldCheck;

// Staff sign-ins (Premium, 11 Nov): recording, activity, the daily close and help; reports only if the owner allows.
export const MEMBER_ROUTES = ["home", "record", "activity", "close", "help"];
// The wallet stays hidden for every role while its switch is off (V13).
export const menuFor = (user, state) => {
  const walletOn = Boolean(state?.settings?.switches?.wallet?.on);
  const list = (MENUS[user?.role] || []).filter((x) => x.id !== "wallet" || walletOn);
  if (!user?.member) return list;
  return list.filter((x) => MEMBER_ROUTES.includes(x.id) || (x.id === "reports" && user.reports));
};
export const routeAllowedFor = (user, route) => !user?.member || MEMBER_ROUTES.includes(route) || (route === "reports" && user.reports);
