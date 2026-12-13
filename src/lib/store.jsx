// App state: one object kept in browser storage under "tijapass-v13" (web MVP only). V12 data is migrated once.
// The native build replaces this with the server API; the domain actions stay the same.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_PACKAGES, SCHEMA_VERSION, initialState } from "../core/seed.js";
import { syncProfile } from "../core/people.js";
import { migrateSector } from "../core/sectors.js";
import { today } from "../core/util.js";
import { getLang, setLang as setLangGlobal } from "./i18n.js";

const KEY = "tijapass-v13";
const OLD_KEY = "tijapass-v12";
const SESSION = "tijapass-v13-session";
const Ctx = createContext(null);

// V13: browsers keep only about 5 MB per site. The 60-business BOT pack is about 5.7 MB as plain text, so large
// states are saved gzip-compressed (native CompressionStream, about 20 times smaller). Small states stay plain.
const GZ = "gz1:";
const PLAIN_MAX = 3000000;
const toB64 = (bytes) => { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = (b64) => { const s = atob(b64); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; };
async function gzip(text) {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
  return toB64(new Uint8Array(await new Response(stream).arrayBuffer()));
}
async function gunzip(b64) {
  const stream = new Blob([fromB64(b64)]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).text();
}
const canGzip = typeof CompressionStream !== "undefined";
let saveSeq = 0;
// Returns a promise; rejects when storage is full even after compression.
async function persist(state) {
  const seq = ++saveSeq;
  const json = JSON.stringify(state);
  if (json.length < PLAIN_MAX || !canGzip) { localStorage.setItem(KEY, json); return; }
  const packed = GZ + (await gzip(json));
  if (seq === saveSeq) localStorage.setItem(KEY, packed);
}
async function loadPacked(raw) {
  const s = JSON.parse(await gunzip(raw.slice(GZ.length)));
  return s && (s.version === SCHEMA_VERSION || s.version === 10) ? migrate(s) : initialState(today(null));
}

function load() {
  try {
    const raw = localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY);
    if (raw && raw.startsWith(GZ)) return { packed: raw };
    if (raw) {
      const s = JSON.parse(raw);
      if (s && (s.version === SCHEMA_VERSION || s.version === 10)) return migrate(s);
    }
  } catch {
    /* storage unavailable or corrupt: start fresh */
  }
  return initialState(today(null));
}

// Older saved data gets any settings added since it was saved (keeps testers' data across updates).
function migrate(s) {
  const base = initialState(today(null)).settings;
  s.settings = { ...base, ...s.settings };
  if (!s.settings.scoreWeights?.first) s.settings.scoreWeights = base.scoreWeights;
  if (!s.settings.fiFees) s.settings.fiFees = base.fiFees;
  for (const b of s.businesses || []) {
    if (b.baseline && !b.baseline.original) b.baseline.original = { ...b.baseline };
    if (b.profile && !Array.isArray(b.profile.owners)) b.profile = syncProfile(b.profile);
    if (!b.kyc) b.kyc = { status: b.testData ? "verified" : "pending" };
  }
  // 29 Oct: PINs became 4 digits. Loaded test businesses get the test PIN; anyone else is asked to reset theirs.
  for (const u of s.users || []) if (u.role === "business" && u.testData && String(u.pin).length !== 4) u.pin = "2468";
  // 11 Nov: each business package says who it is for; its benefits come from the rules (PACKAGE_FEATURES).
  for (const p of s.packages?.business || []) {
    const def = DEFAULT_PACKAGES.business.find((x) => x.id === p.id);
    if (def && !p.forEn) { p.forEn = def.forEn; p.forSw = def.forSw; }
    delete p.featuresEn;
    delete p.featuresSw;
  }
  if (!s.users.some((u) => u.id === "U-SUPER2")) s.users.push({ id: "U-SUPER2", role: "super", name: "Super user 2", login: "super2@tijapass.test", active: true, test: true });
  // V13 (from V12, schema 10): ISIC sectors, FSP packages with monthly free views, founding tiers, switches off,
  // new lists. Ambiguous old sectors are kept and marked for the officer to confirm; nothing is recoded silently.
  if (s.version === 10) {
    for (const b of s.businesses || []) if (b.profile) b.profile = migrateSector(b.profile);
    s.packages.fi = structuredClone(DEFAULT_PACKAGES.fi);
    s.packages.sponsorTiers = structuredClone(DEFAULT_PACKAGES.sponsorTiers);
    for (const f of s.fis || []) { if (f.sponsorTier === "vip") f.sponsorTier = "platinum"; if (!s.packages.fi.some((p) => p.id === f.packageId)) f.packageId = "starter"; }
    for (const p of s.packages.business) { const def = DEFAULT_PACKAGES.business.find((x) => x.id === p.id); if (def) { p.en = def.en; p.sw = def.sw; p.forEn = def.forEn; p.forSw = def.forSw; } }
    s.settings.switches = structuredClone(base.switches);
    for (const k of ["adverts", "consentLog", "pendingSwitches", "switchHistory", "offlineQueue"]) s[k] = s[k] || [];
    s.version = SCHEMA_VERSION;
  }
  if (!s.users.some((u) => u.id === "U-FIA")) s.users.push({ id: "U-FIA", role: "fi", name: "Amani Microfinance (test, loan officer)", login: "fsp-a@tijapass.test", orgId: "FI-TA", active: true, test: true });
  return s;
}

// The session lives in sessionStorage, so it ends when the browser or tab is closed (V11), and an idle
// timer signs the user out after the minutes set by System Admin (default 15) on a shared phone.
function readSession() {
  try {
    return sessionStorage.getItem(SESSION) || null;
  } catch {
    return null;
  }
}

function parseHash() {
  const h = (typeof location !== "undefined" ? location.hash : "").replace(/^#\/?/, "");
  const [path, q] = h.split("?");
  const params = Object.fromEntries(new URLSearchParams(q || ""));
  return { route: path || "", params };
}

export function StoreProvider({ children }) {
  const [state, setState] = useState(() => { const s = load(); return s.packed ? initialState(today(null)) : s; });
  const [ready, setReady] = useState(() => { try { return !String(localStorage.getItem(KEY) || "").startsWith(GZ); } catch { return true; } });
  const readyRef = useRef(ready);
  const stateRef = useRef(state);
  // A compressed save is opened once at start; nothing is saved until it has been read back.
  useEffect(() => {
    if (ready) return;
    loadPacked(localStorage.getItem(KEY))
      .then((s) => { stateRef.current = s; setState(s); })
      .catch(() => setToast({ text: "Saved test data could not be read. Starting fresh.", bad: true }))
      .finally(() => { readyRef.current = true; setReady(true); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [userId, setUserId] = useState(readSession);
  const [lang, setLangState] = useState(getLang());
  const [toast, setToast] = useState(null);
  const [loc, setLoc] = useState(parseHash);

  // Persist (debounced).
  useEffect(() => {
    stateRef.current = state;
    if (!readyRef.current) return undefined;
    const t = setTimeout(() => {
      persist(state).catch(() => setToast({ text: "Browser storage is full. Reset test data in Settings.", bad: true }));
    }, 150);
    return () => clearTimeout(t);
  }, [state]);

  // Never lose the last change when the page is closed or reloaded within the save delay.
  useEffect(() => {
    const flush = () => {
      if (!readyRef.current) return;
      persist(stateRef.current).catch(() => { /* ignore */ });
    };
    const onHide = () => document.visibilityState === "hidden" && flush();
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);

  useEffect(() => {
    const on = () => setLoc(parseHash());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), toast.bad ? 5000 : 3000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Run a domain action on a copy of the state. Throws on error (callers show the message).
  const update = useCallback((fn) => {
    const draft = structuredClone(stateRef.current);
    const result = fn(draft);
    stateRef.current = draft;
    setState(draft);
    return result;
  }, []);

  const user = useMemo(() => state.users.find((u) => u.id === userId && u.active !== false) || null, [state.users, userId]);

  const signIn = useCallback((id) => {
    try {
      sessionStorage.setItem(SESSION, id);
    } catch {
      /* ignore */
    }
    setUserId(id);
    update((d) => {
      const u = d.users.find((x) => x.id === id);
      if (u) {
        u.previousSignIn = u.lastSignIn || null;
        u.lastSignIn = new Date(Date.now() + (d.clock?.offsetMs || 0)).toISOString();
        // V13: each user keeps their own language; businesses start in Kiswahili, FSPs, BOT and staff in English.
        setLangGlobal(u.lang || (u.role === "business" || u.role === "officer" ? "sw" : "en"));
        setLangState(getLang());
      }
    });
    location.hash = "#/";
  }, [update]);

  const signOut = useCallback(() => {
    try {
      sessionStorage.removeItem(SESSION);
    } catch {
      /* ignore */
    }
    setUserId(null);
    location.hash = "#/";
  }, []);

  const setLang = useCallback((l) => {
    setLangGlobal(l);
    setLangState(getLang());
    const id = readSession();
    if (id) update((d) => { const u = d.users.find((x) => x.id === id); if (u) u.lang = getLang(); });
  }, [update]);

  const go = useCallback((route, params = {}) => {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== "")).toString();
    location.hash = `#/${route}${q ? `?${q}` : ""}`;
    window.scrollTo({ top: 0 });
  }, []);

  const notify = useCallback((text, bad = false) => setToast({ text, bad }), []);

  // Idle sign-out (29 Oct): any tap, key or scroll counts as activity.
  const lastActive = useRef(Date.now());
  useEffect(() => {
    if (!userId) return undefined;
    lastActive.current = Date.now();
    const touch = () => { lastActive.current = Date.now(); };
    const evs = ["pointerdown", "keydown", "scroll", "touchstart"];
    for (const e of evs) window.addEventListener(e, touch, { passive: true });
    const timer = setInterval(() => {
      const mins = stateRef.current.settings?.idleMinutes ?? 15;
      if (mins > 0 && Date.now() - lastActive.current > mins * 60000) {
        try { sessionStorage.removeItem(SESSION); } catch { /* ignore */ }
        setUserId(null);
        location.hash = "#/";
        setToast({ text: "Signed out after a period without use. / Umetolewa baada ya muda bila kutumia.", bad: true });
      }
    }, 20000);
    return () => { for (const e of evs) window.removeEventListener(e, touch); clearInterval(timer); };
  }, [userId]);

  const resetAll = useCallback(() => {
    const fresh = initialState(today(null));
    stateRef.current = fresh;
    setState(fresh);
  }, []);

  const value = { state, update, user, signIn, signOut, lang, setLang, toast, notify, route: loc.route, params: loc.params, go, resetAll };
  // Messages from every action (saved, refused and why) show here on every screen, signed in or not.
  return (
    <Ctx.Provider value={value}>
      {ready ? children : <div className="center-load"><p className="muted">Opening saved data… / Inafungua data iliyohifadhiwa…</p></div>}
      {toast && <div className={`toast ${toast.bad ? "bad" : ""}`} role={toast.bad ? "alert" : "status"} aria-live="polite">{toast.text}</div>}
    </Ctx.Provider>
  );
}

export const useStore = () => useContext(Ctx);

// Run an action and show its error in plain words instead of crashing.
export function useAction() {
  const { update, notify } = useStore();
  return useCallback(
    (fn, okText) => {
      try {
        const r = update(fn);
        if (okText) notify(okText);
        return r ?? true;
      } catch (e) {
        notify(e.message || String(e), true);
        return false;
      }
    },
    [update, notify]
  );
}
