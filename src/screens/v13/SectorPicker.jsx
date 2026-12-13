// V13 sector and business type: sector first, then only that sector's types; a search box finds a type by any word
// in either language ("boda", "saluni"); "Other, describe" asks for a few words; licensed activities ask for the
// licence number (recorded, not treated as licensed until the officer has seen it).
import { useState } from "react";
import { SECTORS, isOtherType, needsLicence, searchTypes, typesFor } from "../../core/sectors.js";
import { L, tl } from "../../lib/i18n.js";
import { Field, Select, Text } from "../../ui/components.jsx";

export function SectorPicker({ sector, type, other = "", licence = "", onChange }) {
  const [q, setQ] = useState("");
  const hits = searchTypes(q);
  return (
    <>
      <Field label={L("Find your business (any word)", "Tafuta biashara yako (neno lolote)")} hint={L("e.g. boda, saluni, mama lishe, duka", "mf. boda, saluni, mama lishe, duka")}>
        <Text value={q} maxLength={30} onChange={setQ} />
      </Field>
      {hits.length > 0 && (
        <div className="chips" style={{ gridColumn: "1 / -1" }}>
          {hits.map((h) => <button type="button" key={h.id} className={`chip ${type === h.id ? "on" : ""}`} onClick={() => { onChange({ sector: h.sector, businessType: h.id }); setQ(""); }}>{tl(h)} · <span className="muted">{tl(SECTORS.find((s) => s.id === h.sector))}</span></button>)}
        </div>
      )}
      <Field label={L("Sector *", "Sekta *")}><Select value={sector} onChange={(v) => onChange({ sector: v, businessType: "" })} placeholder={L("Choose", "Chagua")} options={SECTORS.map((x) => ({ value: x.id, label: tl(x) }))} /></Field>
      <Field label={L("Business type *", "Aina ya biashara *")} hint={sector ? null : L("Choose the sector first", "Chagua sekta kwanza")}><Select value={type} disabled={!sector} onChange={(v) => onChange({ businessType: v })} placeholder={L("Choose", "Chagua")} options={typesFor(sector).map((x) => ({ value: x.id, label: tl(x) }))} /></Field>
      {isOtherType(type) && <Field label={L("Describe the business in a few words *", "Eleza biashara kwa maneno machache *")}><Text value={other} maxLength={40} onChange={(v) => onChange({ typeOther: v })} /></Field>}
      {needsLicence(type) && <Field label={L("Licence number (this activity needs a licence)", "Namba ya leseni (shughuli hii inahitaji leseni)")} hint={L("Your officer will see the licence at the first visit", "Afisa wako ataona leseni kwenye ziara ya kwanza")}><Text value={licence} maxLength={40} onChange={(v) => onChange({ licenceNo: v })} /></Field>}
    </>
  );
}
