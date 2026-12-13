// V13 sector catalogue (review: Registration). 13 sectors on the ISIC standard, so BOT and NBS can compare
// TijaPass figures with national data. The owner picks the sector first; the type list then shows only that
// sector's types. Codes are stored, not words, so wording can change without breaking reports.
const t = (id, en, sw, licence = false) => ({ id, en, sw, licence });
export const SECTOR_CATALOGUE = [
  { id: "agri", isic: "A", en: "Agriculture, livestock and fishing", sw: "Kilimo, mifugo na uvuvi", types: [
    t("agri.crops", "Crop farming", "Kilimo cha mazao"), t("agri.veg", "Fruit and vegetable growing", "Kilimo cha matunda na mboga"), t("agri.poultry", "Poultry", "Ufugaji wa kuku"),
    t("agri.livestock", "Dairy and livestock", "Ufugaji wa ng'ombe, mbuzi, nguruwe"), t("agri.fish", "Fishing and fish trading", "Uvuvi na biashara ya samaki"), t("agri.bees", "Beekeeping", "Ufugaji nyuki"),
    t("agri.buying", "Crop buying and aggregation", "Ununuzi wa mazao")] },
  { id: "mfg", isic: "C", en: "Manufacturing and processing", sw: "Uzalishaji na usindikaji", types: [
    t("mfg.milling", "Grain milling", "Kusaga nafaka"), t("mfg.food", "Food and drinks processing", "Usindikaji wa vyakula na vinywaji"), t("mfg.bakery", "Bakery", "Uokaji mikate na keki"),
    t("mfg.furniture", "Carpentry and furniture", "Useremala na samani"), t("mfg.welding", "Welding and metal work", "Uchomeleaji na vyuma"), t("mfg.garments", "Garment making", "Ushonaji wa nguo"),
    t("mfg.soap", "Soap and cosmetics making", "Sabuni na vipodozi"), t("mfg.crafts", "Handicrafts", "Kazi za mikono"), t("mfg.bricks", "Bricks and blocks", "Matofali"), t("mfg.leather", "Leather and shoes", "Ngozi na viatu")] },
  { id: "energy", isic: "D, E", en: "Energy and utilities", sw: "Nishati na huduma za msingi", types: [
    t("energy.solar", "Solar sales and installation", "Sola"), t("energy.gas", "Cooking gas", "Gesi ya kupikia"), t("energy.charcoal", "Charcoal and firewood", "Mkaa na kuni"),
    t("energy.fuel", "Fuel retail", "Mafuta ya petroli na taa", true), t("energy.water", "Water selling", "Uuzaji wa maji"), t("energy.waste", "Waste collection and recycling", "Ukusanyaji taka na urejelezaji")] },
  { id: "construction", isic: "F", en: "Construction", sw: "Ujenzi", types: [
    t("cons.contractor", "Building contractor", "Mkandarasi wa ujenzi", true), t("cons.masonry", "Masonry", "Fundi uashi"), t("cons.plumbing", "Plumbing", "Fundi bomba"),
    t("cons.electrical", "Electrical installation", "Fundi umeme"), t("cons.painting", "Painting and finishing", "Upakaji rangi"), t("cons.aluminium", "Aluminium and glass", "Aluminiamu na vioo"),
    t("cons.quarry", "Sand, aggregate and quarry", "Mchanga, kokoto na machimbo", true)] },
  { id: "retail", isic: "G", en: "Retail and trade", sw: "Biashara ya rejareja na jumla", types: [
    t("retail.shop", "General shop or kiosk", "Duka la rejareja au kibanda"), t("retail.produce", "Market stall, fruit and vegetables", "Genge la matunda na mboga"), t("retail.wholesale", "Wholesale and distribution", "Jumla na usambazaji"),
    t("retail.clothes", "Clothes and shoes, new or used", "Nguo na viatu, mpya au mitumba"), t("retail.hardware", "Hardware and building materials", "Vifaa vya ujenzi"), t("retail.butchery", "Butchery", "Bucha"),
    t("retail.cosmetics", "Cosmetics shop", "Duka la vipodozi"), t("retail.stationery", "Stationery", "Vifaa vya shule na ofisi"), t("retail.spares", "Spare parts", "Vipuri"), t("retail.vending", "Street vending", "Machinga")] },
  { id: "transport", isic: "H", en: "Transport and logistics", sw: "Usafirishaji", types: [
    t("trans.boda", "Boda boda", "Bodaboda"), t("trans.bajaji", "Bajaji", "Bajaji"), t("trans.taxi", "Taxi or ride-hailing", "Teksi"), t("trans.daladala", "Daladala", "Daladala", true),
    t("trans.goods", "Goods transport", "Usafirishaji mizigo"), t("trans.courier", "Delivery and courier", "Usafirishaji vifurushi"), t("trans.cart", "Handcart", "Mkokoteni")] },
  { id: "hospitality", isic: "I", en: "Tourism and hospitality", sw: "Utalii, malazi na chakula", types: [
    t("hosp.food", "Restaurant or mama/baba lishe", "Mgahawa au mama/baba lishe"), t("hosp.street", "Street food", "Vyakula vya mtaani"), t("hosp.bar", "Bar and drinks", "Baa na vinywaji", true),
    t("hosp.guest", "Guest house or lodge", "Nyumba ya wageni"), t("hosp.catering", "Catering and events", "Upishi na sherehe"), t("hosp.tour", "Tour guide or travel agent", "Utalii na safari", true)] },
  { id: "ict", isic: "J", en: "Telecommunications and IT", sw: "Mawasiliano na TEHAMA", types: [
    t("ict.phones", "Phones and accessories", "Simu na vifaa vyake"), t("ict.airtime", "Airtime and data", "Vocha na vifurushi vya intaneti"), t("ict.repair", "Phone and computer repair", "Matengenezo ya simu na kompyuta"),
    t("ict.printing", "Printing, internet and photocopy", "Uchapishaji, intaneti na kunakili"), t("ict.software", "Software and IT services", "Huduma za TEHAMA")] },
  { id: "finance", isic: "K", en: "Finance and insurance", sw: "Fedha na bima", types: [
    t("fin.mobile", "Mobile money agent", "Wakala wa pesa kwa simu"), t("fin.bank", "Bank agent", "Wakala wa benki"), t("fin.insurance", "Insurance agent", "Wakala wa bima", true), t("fin.bills", "Bill payment agent", "Wakala wa malipo ya bili")] },
  { id: "realestate", isic: "L", en: "Real estate", sw: "Majengo na ardhi", types: [
    t("re.rooms", "Renting rooms or houses", "Kupangisha vyumba au nyumba"), t("re.frames", "Renting shop frames", "Kupangisha fremu"), t("re.broker", "Property broker", "Dalali wa nyumba na viwanja"), t("re.manage", "Property management", "Usimamizi wa majengo")] },
  { id: "health", isic: "Q", en: "Health care", sw: "Afya", types: [
    t("health.pharmacy", "Pharmacy or drug shop", "Duka la dawa", true), t("health.clinic", "Clinic or dispensary", "Zahanati", true), t("health.lab", "Laboratory", "Maabara", true),
    t("health.traditional", "Licensed traditional medicine", "Tiba asili", true), t("health.optical", "Optical and dental", "Macho na meno", true)] },
  { id: "personal", isic: "S", en: "Personal and repair services", sw: "Huduma binafsi na matengenezo", types: [
    t("pers.salon", "Salon and barber", "Saluni na kinyozi"), t("pers.tailor", "Tailoring and repairs", "Ushonaji na marekebisho"), t("pers.laundry", "Laundry", "Udobi"),
    t("pers.garage", "Motor and motorcycle garage", "Gereji"), t("pers.shoes", "Shoe repair", "Fundi viatu"), t("pers.carwash", "Car wash", "Uoshaji magari"),
    t("pers.events", "Events: decor, sound, photos", "Mapambo, muziki na picha"), t("pers.cleaning", "Cleaning", "Usafi")] },
  { id: "education", isic: "P", en: "Education and training", sw: "Elimu na mafunzo", types: [
    t("edu.daycare", "Day care and nursery", "Malezi ya watoto", true), t("edu.tuition", "Tuition centre", "Masomo ya ziada"), t("edu.vocational", "Vocational training", "Mafunzo ya ufundi", true), t("edu.driving", "Driving school", "Shule ya udereva", true)] }
];
for (const s of SECTOR_CATALOGUE) s.types.push(t(`${s.id}.other`, "Other, describe", "Nyingine, eleza"));

export const SECTORS = SECTOR_CATALOGUE.map(({ types, ...s }) => s);
export const BUSINESS_TYPES = SECTOR_CATALOGUE.flatMap((s) => s.types.map((x) => ({ ...x, sector: s.id })));
export const typesFor = (sectorId) => SECTOR_CATALOGUE.find((s) => s.id === sectorId)?.types || [];
export const typeBelongs = (sectorId, typeId) => typesFor(sectorId).some((x) => x.id === typeId);
export const needsLicence = (typeId) => Boolean(BUSINESS_TYPES.find((x) => x.id === typeId)?.licence);
export const isOtherType = (typeId) => String(typeId || "").endsWith(".other");

// Search across both languages ("boda", "saluni").
export function searchTypes(q) {
  const s = String(q || "").trim().toLowerCase();
  if (s.length < 2) return [];
  return BUSINESS_TYPES.filter((x) => `${x.en} ${x.sw}`.toLowerCase().includes(s)).slice(0, 12);
}

// V12 sector ids map to a V13 sector and type. Anything that cannot be mapped with confidence is kept, marked for
// the officer to confirm at the next visit; nothing is recoded silently.
const LEGACY = {
  retail: ["retail", "retail.shop", false], food: ["hospitality", "hosp.food", false], produce: ["retail", "retail.produce", false], agri: ["agri", "agri.veg", true],
  livestock: ["agri", "agri.poultry", true], fishing: ["agri", "agri.fish", false], tailoring: ["personal", "pers.tailor", true], beauty: ["personal", "pers.salon", false],
  transport: ["transport", "trans.boda", true], hardware: ["retail", "retail.hardware", false], repairs: ["personal", "pers.garage", true], phones: ["ict", "ict.repair", true],
  hospitality: ["hospitality", "hosp.guest", true], processing: ["mfg", "mfg.food", true], services: ["personal", "personal.other", true]
};
export function migrateSector(profile) {
  if (!profile || SECTORS.some((s) => s.id === profile.sector) && typeBelongs(profile.sector, profile.businessType)) return profile;
  const m = LEGACY[profile.sector];
  if (!m) return { ...profile, sectorReview: true, legacySector: profile.sector, legacyType: profile.businessType };
  return { ...profile, sector: m[0], businessType: m[1], legacySector: profile.sector, legacyType: profile.businessType, sectorReview: m[2] };
}
