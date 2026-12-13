// V13 infographic kit: tiles with a trend line, horizontal bars, a funnel, a ring meter, a line chart and a gauge.
// One rule everywhere: grey for data, one blue accent for what the title is about, green and red only for good and bad.
// Every chart states its period, and an exact table sits under it for printing and export.
import { money } from "../core/util.js";

export const C = { accent: "#1f6fd1", grey: "#c4c8bc", soft: "#e8edf3", ink: "#1d2b3d", muted: "#5f6f86", good: "#0c7a52", bad: "#c62828", warn: "#b07800", ref: "#8a94a3" };
const fmt = (v, unit) => (v == null ? "—" : unit === "%" ? `${Math.round(v * 1000) / 10}%` : unit === "TZS" ? money(v) : Number(v).toLocaleString("en-US"));

// A tile: label, the figure, the change since last period and a small trend line.
export function Tile({ label, value, note, tone = "", trend, onClick, children }) {
  const pts = (trend || []).filter((x) => x != null);
  const max = Math.max(...pts, 1), min = Math.min(...pts, 0);
  const path = pts.length > 1 ? pts.map((v, i) => `${(i / (pts.length - 1)) * 100},${22 - ((v - min) / (max - min || 1)) * 20}`).join(" ") : "";
  const Tag = onClick ? "button" : "div";
  return (
    <Tag className={`tile ${onClick ? "click" : ""}`} onClick={onClick}>
      <span className="tile-label">{label}</span>
      <b className="tile-value">{value}</b>
      {note && <span className={`tile-note ${tone}`}>{note}</span>}
      {path && <svg className="tile-spark" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><polyline points={path} fill="none" stroke={C.accent} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" /></svg>}
      {children}
    </Tag>
  );
}
export const Tiles = ({ children }) => <div className="tiles">{children}</div>;

// Horizontal bars. rows: [{ key, label, value, accent?, faded?, note? }]
export function Bars({ rows, unit, max, accentKey, labelWidth = 130 }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value || 0));
  return (
    <div className="hbars" role="list">
      {rows.map((r) => (
        <div className="bar-row" role="listitem" key={r.key} style={{ gridTemplateColumns: `${labelWidth}px 1fr` }}>
          <span className="bar-label">{r.label}</span>
          <span className="bar-track">
            <span className="bar-fill" style={{ width: `${r.value == null ? 0 : Math.max(1.5, (r.value / top) * 100)}%`, background: r.color || (r.key === accentKey || r.accent ? C.accent : C.grey), opacity: r.faded ? 0.55 : r.opacity ?? 1 }} />
            <span className="bar-value">{r.value == null ? (r.hiddenText || "—") : fmt(r.value, unit)}{r.note ? <span className="muted"> · {r.note}</span> : null}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

// Paired bars (users vs loans) with an optional target mark.
export function Paired({ rows, aLabel, bLabel, target }) {
  return (
    <div className="stack" style={{ gap: 10 }}>
      {rows.map((r) => (
        <div key={r.key} className="paired">
          <span className="bar-label">{r.label}</span>
          <div className="paired-bars">
            {[["a", r.a, C.grey], ["b", r.b, C.accent]].map(([k, v, c]) => (
              <span key={k} className="bar-track"><span className="bar-fill" style={{ width: `${Math.max(1.5, (v || 0) * 100)}%`, background: c }} /><span className="bar-value">{v == null ? "—" : `${Math.round(v * 1000) / 10}%`}</span></span>
            ))}
            {target && r.key === target.key && <span className="target-mark" style={{ left: `${target.value * 100}%` }} title={target.label} />}
          </div>
        </div>
      ))}
      <div className="legend"><span><i style={{ background: C.grey }} />{aLabel}</span><span><i style={{ background: C.accent }} />{bLabel}</span>{target && <span><i className="dash" />{target.label}</span>}</div>
    </div>
  );
}

// Ring meter (for "62 of 100 free views used").
export function Ring({ value, total, label, sub, size = 92 }) {
  const r = size / 2 - 8, c = 2 * Math.PI * r, share = Math.min(1, total ? value / total : 0);
  const color = share >= 1 ? C.bad : share >= 0.8 ? C.warn : C.accent;
  return (
    <div className="ring">
      <svg width={size} height={size} role="img" aria-label={`${value} of ${total}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={C.soft} strokeWidth="9" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="9" strokeDasharray={`${share * c} ${c}`} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize="18" fontWeight="700" fill={C.ink}>{value}</text>
      </svg>
      <div><b>{label}</b><div className="small muted">{sub}</div></div>
    </div>
  );
}

// Line chart over a few periods, with an optional limit line. points: [{ label, value }]
export function LineChart({ points, unit, limit, limitLabel, height = 150 }) {
  const W = 320, H = height, pad = 26;
  const vals = points.map((p) => p.value).filter((v) => v != null);
  const top = Math.max(limit ?? 0, ...vals, unit === "%" ? 0.05 : 1) * 1.15;
  const x = (i) => pad + (i / Math.max(1, points.length - 1)) * (W - pad * 2);
  const y = (v) => H - pad - (v / top) * (H - pad * 1.6);
  const line = points.map((p, i) => (p.value == null ? null : `${x(i)},${y(p.value)}`)).filter(Boolean).join(" ");
  const last = [...points].reverse().find((p) => p.value != null);
  const li = points.lastIndexOf(last);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="linechart" role="img">
      <line x1={pad} x2={W - pad} y1={H - pad} y2={H - pad} stroke={C.soft} />
      {limit != null && <><line x1={pad} x2={W - pad} y1={y(limit)} y2={y(limit)} stroke={C.ref} strokeDasharray="4 3" /><text x={W - pad} y={y(limit) - 4} textAnchor="end" fontSize="10" fill={C.muted}>{limitLabel}</text></>}
      <polyline points={line} fill="none" stroke={C.accent} strokeWidth="2.2" strokeLinejoin="round" />
      {points.map((p, i) => p.value != null && <circle key={i} cx={x(i)} cy={y(p.value)} r="3" fill={C.accent}><title>{`${p.label}: ${fmt(p.value, unit)}`}</title></circle>)}
      {last && <text x={x(li)} y={y(last.value) - 8} textAnchor="middle" fontSize="11" fill={C.ink}>{fmt(last.value, unit)}</text>}
      {points.map((p, i) => <text key={`l${i}`} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill={C.muted}>{p.label}</text>)}
    </svg>
  );
}

// Semicircle gauge for a score with its pass mark.
export function Gauge({ value, pass, max = 100, label, sub }) {
  const cx = 110, cy = 100, R = 78;
  const pt = (f, r) => { const a = Math.PI * (1 - f); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
  const f = Math.max(0, Math.min(1, value / max));
  const [vx, vy] = pt(f, R);
  const [ix, iy] = pt(pass / max, R - 13), [ox, oy] = pt(pass / max, R + 13), [lx, ly] = pt(pass / max, R + 24);
  return (
    <svg viewBox="0 0 220 140" className="gauge" role="img" aria-label={`${label} ${value}`}>
      <path d={`M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy}`} fill="none" stroke={C.soft} strokeWidth="14" />
      {f > 0 && <path d={`M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${vx} ${vy}`} fill="none" stroke={C.accent} strokeWidth="14" />}
      <line x1={ix} y1={iy} x2={ox} y2={oy} stroke={C.ink} strokeWidth="2" />
      <text x={lx} y={ly} textAnchor="middle" fontSize="10" fill={C.muted}>{pass}</text>
      <text x={cx} y={cy - 8} textAnchor="middle" fontSize="30" fontWeight="700" fill={C.ink}>{value}</text>
      <text x={cx} y={cy + 12} textAnchor="middle" fontSize="11" fill={C.muted}>{sub}</text>
      <text x={cx} y={cy + 32} textAnchor="middle" fontSize="12" fontWeight="700" fill={value >= pass ? C.good : C.bad}>{label}</text>
    </svg>
  );
}

// Stacked share bar (supported vs owner's word).
export function ShareBar({ parts }) {
  return (
    <div className="sharebar">{parts.map((p) => <span key={p.key} style={{ width: `${Math.max(0, p.share * 100)}%`, background: p.color }} title={`${p.label}: ${Math.round(p.share * 100)}%`} />)}</div>
  );
}

// Grouped columns for a few months (sales grey, profit blue).
export function Columns({ rows, aKey, bKey, aLabel, bLabel, height = 140 }) {
  const top = Math.max(1, ...rows.flatMap((r) => [r[aKey] || 0, Math.abs(r[bKey] || 0)]));
  const W = 320, H = height, base = H - 22, w = (W - 20) / rows.length;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="linechart" role="img">
        <line x1="6" x2={W - 6} y1={base} y2={base} stroke={C.soft} />
        {rows.map((r, i) => {
          const a = ((r[aKey] || 0) / top) * (base - 14), b = (Math.max(0, r[bKey] || 0) / top) * (base - 14);
          const x0 = 10 + i * w + w * 0.15;
          return (
            <g key={r.label}>
              <rect x={x0} y={base - a} width={w * 0.32} height={a} rx="2" fill={C.grey}><title>{`${r.label}: ${money(r[aKey])}`}</title></rect>
              <rect x={x0 + w * 0.36} y={base - b} width={w * 0.32} height={b} rx="2" fill={(r[bKey] || 0) < 0 ? C.bad : C.accent}><title>{`${r.label}: ${money(r[bKey])}`}</title></rect>
              <text x={x0 + w * 0.34} y={H - 6} textAnchor="middle" fontSize="10" fill={C.muted}>{r.label}</text>
            </g>
          );
        })}
      </svg>
      <div className="legend"><span><i style={{ background: C.grey }} />{aLabel}</span><span><i style={{ background: C.accent }} />{bLabel}</span></div>
    </div>
  );
}
