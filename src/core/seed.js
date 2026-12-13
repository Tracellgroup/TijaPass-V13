// Starting state for the web MVP: setup lists and test sign-in accounts only. No businesses, entries or ratings.
import { annualFromMonthly } from "./billing.js";

export const SCHEMA_VERSION = 13;

export const REGIONS = ["Arusha", "Dar es Salaam", "Dodoma", "Geita", "Iringa", "Kagera", "Katavi", "Kigoma", "Kilimanjaro", "Lindi", "Manyara", "Mara", "Mbeya", "Morogoro", "Mtwara", "Mwanza", "Njombe", "Pwani", "Rukwa", "Ruvuma", "Shinyanga", "Simiyu", "Singida", "Songwe", "Tabora", "Tanga", "Kaskazini Pemba", "Kusini Pemba", "Kaskazini Unguja", "Kusini Unguja", "Mjini Magharibi"];

// V13: sectors and business types come from the ISIC-based catalogue; types are filtered by sector.
export { SECTORS, BUSINESS_TYPES, SECTOR_CATALOGUE, typesFor, typeBelongs } from "./sectors.js";

export const DEFAULT_SETTINGS = {
  closeToleranceAbs: 1000,
  closeTolerancePct: 1,
  differenceFlagLevel: 10000,
  duplicateWindowMin: 10,
  unusualFactor: 5,
  unusualFloor: 100000,
  disputeDays: 7,
  ratingOverdueDays: 45,
  ratingMinGapDays: 25,
  idleMinutes: 15,
  firstCheckDays: 30,
  ratingFrequency: { excellent: 1, good: 1, okay: 1, poor: 1 },
  recheckRate: 0.1,
  recheckGapFlag: 15,
  visitDistanceFlagM: 500,
  minGroupSize: 10,
  minCellSize: 3,
  activeMinDays: 10,
  youthMaxAge: 35,
  qualifyScore: 70,
  cashBuffer: 0.8,
  scoreWeights: {
    first: { kyc: 20, coverage: 25, records: 25, months: 20, rating: 10, repayment: 0 },
    repeat: { kyc: 15, coverage: 20, records: 15, months: 10, rating: 5, repayment: 35 }
  },
  ratingAutoMin: 70,
  ratingReviewMin: 50,
  reviewFloor: 50000,
  // V13 switches: statement upload and the wallet are off until a Super user turns them on.
  switches: { upload: { on: false }, wallet: { on: false }, aiReader: { on: true }, banners: { on: true } },
  // V13 change-request levels (all limits are settings; System Admin proposes, a Super user approves).
  changeLimits: { l1Entry: 500000, l1Close: 50000, l1StockPct: 10, l1Stock: 1000000, l1OutsideLoan: 1000000, l2Max: 3000000, l3Any: 10000000, l3RatingPoints: 10, relativePct: 10, windowDays: 30, slaDays: { 1: 2, 2: 3, 3: 5 } },
  pilotCap: 100,
  pilotFreeVerified: false,
  goLiveDate: "",
  scoreVersion: "13.0",
  visitAllBusinesses: false,
  // Optional FI services kept for partner negotiation; off until agreed (PKG-06 as revised 27 Oct).
  fiFees: { disbursementOn: false, disbursementPct: 1.5, collectionOn: false, collectionPct: 2 },
  quarterlyDays: 90,
  support: { whatsapp: "+255 700 000 000", phone: "+255 700 000 000", hours: "Mon–Sat 08:00–18:00" },
  customFields: [],
  reportTiles: { k1: true, k2: true, k3: true, k4: true, k5: true, k6: true, k7: true, k8: true, k9: true, k10: true, extra: true }
};

const fiPkg = (id, en, sw, monthly, freeViews, perAssessment) => ({ id, en, sw, monthly, annual: annualFromMonthly(monthly), freeViews, perAssessment });

export const DEFAULT_PACKAGES = {
  business: [
    // Benefits per package are fixed in core/billing.js (PACKAGE_FEATURES); System Admin sets prices and the "choose this if" line.
    { id: "basic", en: "Basic", sw: "Msingi (bure)", price: 0, period: "free", forEn: "You want to keep simple records and build your credit passport", forSw: "Unataka kuweka kumbukumbu rahisi na kujenga pasipoti yako ya mkopo" },
    { id: "day", en: "Day pass", sw: "Kifurushi cha siku", price: 500, period: "day", forEn: "You need a statement for a bank, TRA or a tender today", forSw: "Unahitaji taarifa kwa benki, TRA au zabuni leo" },
    { id: "week", en: "Weekly", sw: "Kifurushi cha wiki", price: 1500, period: "week", forEn: "You are catching up on old bank or mobile money statements", forSw: "Unafidia taarifa za zamani za benki au pesa ya simu" },
    { id: "month", en: "Verified plan", sw: "Mpango wa Uhakiki", price: 5000, period: "month", forEn: "You want a lender to trust your records: an officer visits every month and your Passport is verified", forSw: "Unataka taasisi ya fedha iamini kumbukumbu zako: afisa anakutembelea kila mwezi na Pasipoti yako inahakikiwa" },
    { id: "premium", en: "Premium Plus", sw: "Premium Plus", price: 10000, period: "month", forEn: "You want the verified plan plus analysis, the full money coach and staff who record", forSw: "Unataka mpango wa uhakiki pamoja na uchambuzi, mshauri kamili wa biashara na wafanyakazi wanaoingiza taarifa" }
  ],
  // V13 FSP packages (13 Dec 2026): free Passport views per month, then a price per further view.
  fi: [
    fiPkg("starter", "Starter", "Starter", 500000, 50, 3000),
    fiPkg("growth", "Growth", "Growth", 1000000, 100, 2500),
    fiPkg("professional", "Professional", "Professional", 2000000, 200, 2000),
    fiPkg("enterprise", "Enterprise", "Enterprise", 5000000, 500, 1000)
  ],
  // Founding partners from the Business Plan (26 Nov 2026). Signed contracts govern; no seat gives exclusivity.
  sponsorTiers: [
    { id: "platinum", en: "Founding Platinum Partner", sw: "Mshirika Mwanzilishi wa Platinum", contribution: 250000000, max: 4, viewDiscountY1: 100, viewDiscountY23: 100, homeLogo: true, smsCampaigns: 2 },
    { id: "partner", en: "Founding Partner", sw: "Mshirika Mwanzilishi", contribution: 125000000, max: 10, viewDiscountY1: 50, viewDiscountY23: 25, homeLogo: false, smsCampaigns: 1 },
    { id: "standard", en: "Standard FSP", sw: "Taasisi ya fedha (kawaida)", contribution: 0, max: 999 }
  ]
};

// Test sign-in accounts (web MVP only). Businesses are created only by their own sign-up (29 Oct).
export const TEST_USERS = [
  { id: "U-OFF1", role: "officer", name: "Neema Officer", login: "officer1@tijapass.test" },
  { id: "U-OFF2", role: "officer", name: "Paul Officer", login: "officer2@tijapass.test" },
  { id: "U-DATA", role: "dataAdmin", name: "Data Admin", login: "dataadmin@tijapass.test" },
  { id: "U-SYS", role: "systemAdmin", name: "System Admin", login: "sysadmin@tijapass.test" },
  { id: "U-SUPER", role: "super", name: "Super user", login: "super@tijapass.test" },
  { id: "U-SUPER2", role: "super", name: "Super user 2", login: "super2@tijapass.test" },
  { id: "U-FI1", role: "fi", name: "Test Bank (loan officer)", login: "fi@tijapass.test", orgId: "FI-1" },
  { id: "U-FIA", role: "fi", name: "Amani Microfinance (test, loan officer)", login: "fsp-a@tijapass.test", orgId: "FI-TA" },
  { id: "U-SUP1", role: "supplier", name: "Test Supplies (sales)", login: "supplier@tijapass.test", orgId: "SUP-1" },
  { id: "U-BOT", role: "reports", name: "BOT reports viewer", login: "bot@tijapass.test", orgName: "Bank of Tanzania" }
];

export function initialState(todayISO) {
  return {
    version: SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    clock: { offsetMs: 0 },
    settings: structuredClone(DEFAULT_SETTINGS),
    packages: structuredClone(DEFAULT_PACKAGES),
    users: TEST_USERS.map((u) => ({ ...u, active: true, test: true })),
    fis: [
      {
        id: "FI-1", name: "Test Bank Ltd", licence: "TEST-LIC-001", region: "Dar es Salaam", address: "Test address, Dar es Salaam", phone: "+255 700 000 001", email: "fi@tijapass.test",
        status: "approved", packageId: "starter", billing: "monthly", sponsorTier: "standard", joinedAt: todayISO, walletBalance: 50000000,
        products: [
          { id: "P-1", name: "Biashara Working Capital", type: "working_capital", annualRate: 24, feePct: 2, feeFixed: 0, min: 100000, max: 3000000, frequencies: ["daily", "weekly", "monthly"], maxInstalments: 12, active: true },
          { id: "P-2", name: "Asset Finance", type: "asset", annualRate: 22, feePct: 1.5, feeFixed: 10000, min: 300000, max: 8000000, frequencies: ["weekly", "monthly"], maxInstalments: 24, active: true }
        ]
      }
    ],
    suppliers: [
      {
        id: "SUP-1", name: "Test Supplies Ltd", licence: "TEST-SUP-001", region: "Dar es Salaam", address: "Kariakoo, Dar es Salaam", phone: "+255 700 000 002", email: "supplier@tijapass.test", status: "approved", walletBalance: 0,
        products: [
          { id: "SP-1", name: "Display fridge 300L", price: 1450000, unit: "piece" },
          { id: "SP-2", name: "Sewing machine (industrial)", price: 950000, unit: "piece" },
          { id: "SP-3", name: "Maize flour 25kg bag", price: 42000, unit: "bag" }
        ]
      }
    ],
    businesses: [],
    entries: [],
    closes: [],
    ratings: [],
    changeRequests: [],
    externalLoans: [],
    loans: [],
    quoteRequests: [],
    messages: [],
    notifications: [],
    queries: [],
    assessments: [],
    payments: [],
    subscriptions: [],
    quarterly: [],
    imports: [],
    adverts: [],
    consentLog: [],
    pendingSwitches: [],
    switchHistory: [],
    offlineQueue: [],
    audit: []
  };
}
