// Sample data and small SVG helpers shared by the three mockups.
// Static on purpose: the real app gets all of this from the API.

const TODAY = new Date(2026, 11, 7);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const REVENUE = [38200, 45500, 31800, 52400, 48900, 61200, 57300, 49800, 66400, 72100, 68500, 24300];
const WON = [3, 4, 2, 4, 3, 5, 4, 3, 5, 6, 5, 2];
const LOST = [2, 1, 3, 2, 2, 1, 3, 2, 1, 2, 3, 1];

const STAGES = [
  { key: "new", name: "New", prob: 10, color: "var(--sea)", text: "var(--sea-text)" },
  { key: "qualified", name: "Qualified", prob: 25, color: "var(--marigold)", text: "var(--marigold-text)" },
  { key: "proposal", name: "Proposal", prob: 50, color: "var(--coral)", text: "var(--coral-text)" },
  { key: "negotiation", name: "Negotiation", prob: 75, color: "var(--cerulean)", text: "#0D6E8F" },
  { key: "won", name: "Won", prob: 100, color: "var(--won)", text: "var(--sea-text)" },
  { key: "lost", name: "Lost", prob: 0, color: "var(--lost)", text: "var(--ink-muted)" },
];
const OPEN = ["new", "qualified", "proposal", "negotiation"];

const DEALS = [
  { name: "Fleet tracking pilot", org: "Northwind Logistics", contact: "Sam Okafor", stage: "new", value: 18000, close: "2027-01-30" },
  { name: "Patient portal", org: "Brightpath Health", contact: "Priya Raman", stage: "new", value: 42000, close: "2027-02-15" },
  { name: "Supplier onboarding", org: "Kestrel Foods", contact: "Ana Lima", stage: "new", value: 9500, close: "2027-01-20" },
  { name: "ERP integration", org: "Halden Manufacturing", contact: "Tom Becker", stage: "qualified", value: 64000, prob: 30, close: "2027-02-28" },
  { name: "Licence renewal", org: "Lumen Studios", contact: "Jo Park", stage: "qualified", value: 12800, close: "2026-12-18" },
  { name: "POS rollout", org: "Orchard Retail", contact: "Leah Grant", stage: "qualified", value: 27500, close: "2026-12-02" },
  { name: "Compliance reporting", org: "Meridian Bank", contact: "Omar Haddad", stage: "proposal", value: 85000, close: "2027-01-31" },
  { name: "Field service app", org: "Tidewater Energy", contact: "Marcus Lee", stage: "proposal", value: 38400, close: "2026-12-22" },
  { name: "Document workflow", org: "Copperline Legal", contact: "Dana Whitfield", stage: "proposal", value: 21000, close: "2026-11-28" },
  { name: "Annual contract", org: "Atlas Freight", contact: "Ruth Mensah", stage: "negotiation", value: 56000, close: "2026-12-19" },
  { name: "Staff training", org: "Greenfield Schools", contact: "Ivan Petrov", stage: "negotiation", value: 14200, close: "2026-12-04" },
  { name: "Booking engine", org: "Sable Hotels", contact: "Mei Chen", stage: "won", value: 47500, close: "2026-12-03" },
  { name: "Support plan", org: "Harbor Clinics", contact: "Nadia Rossi", stage: "won", value: 18900, close: "2026-12-01" },
  { name: "Analytics suite", org: "Pinecrest Media", contact: "Ben Carter", stage: "lost", value: 33000, close: "2026-11-26" },
];
for (const d of DEALS) {
  const stage = STAGES.find((s) => s.key === d.stage);
  d.prob ??= stage.prob;
  d.expected = Math.round((d.value * d.prob) / 100);
  d.open = OPEN.includes(d.stage);
  d.late = d.open && new Date(d.close) < TODAY;
}

// Value that reached each stage over the last 12 months (from stage-change history).
const FUNNEL = [
  { stage: "New", value: 1412000, deals: 96 },
  { stage: "Qualified", value: 1096000, deals: 74 },
  { stage: "Proposal", value: 884000, deals: 61 },
  { stage: "Negotiation", value: 742000, deals: 52 },
  { stage: "Won", value: 616400, deals: 46 },
];

const FOLLOW_UPS = [
  { what: "Call about the revised quote", about: "Document workflow", org: "Copperline Legal", due: "2 Dec", overdue: true, type: "call" },
  { what: "Send the training schedule", about: "Staff training", org: "Greenfield Schools", due: "4 Dec", overdue: true, type: "email" },
  { what: "Check in after the demo", about: "Priya Raman", org: "Brightpath Health", due: "5 Dec", overdue: true, type: "call" },
  { what: "Contract review call", about: "Annual contract", org: "Atlas Freight", due: "Tomorrow", type: "call" },
  { what: "Email pricing options", about: "Field service app", org: "Tidewater Energy", due: "10 Dec", type: "email" },
  { what: "Intro call with the new CFO", about: "Compliance reporting", org: "Meridian Bank", due: "14 Dec", type: "call" },
];

const ACTIVITY = [
  { type: "call", text: "Agreed payment terms, legal to review", about: "Annual contract", org: "Atlas Freight", when: "2 hours ago" },
  { type: "stage", text: "Moved from Proposal to Negotiation", about: "Annual contract", org: "Atlas Freight", when: "3 hours ago" },
  { type: "email", text: "Sent the revised scope", about: "Marcus Lee", org: "Tidewater Energy", when: "Yesterday" },
  { type: "note", text: "Budget confirmed for Q1", about: "Licence renewal", org: "Lumen Studios", when: "Yesterday" },
  { type: "stage", text: "Moved from Negotiation to Won", about: "Booking engine", org: "Sable Hotels", when: "3 Dec" },
  { type: "call", text: "Demo went well, wants a pilot", about: "Priya Raman", org: "Brightpath Health", when: "3 Dec" },
];

// ---------- formatting ----------
const money = (v) => "US$" + Math.round(v).toLocaleString("en-US");
const moneyShort = (v) =>
  v >= 1e6 ? "US$" + (v / 1e6).toFixed(2).replace(/\.?0+$/, "") + "M"
  : v >= 1e3 ? "US$" + (v / 1e3).toFixed(1).replace(/\.0$/, "") + "k"
  : "US$" + v;
const day = (iso) => {
  const d = new Date(iso);
  const s = d.getDate() + " " + MONTHS[d.getMonth()];
  return d.getFullYear() !== TODAY.getFullYear() ? s + " " + d.getFullYear() : s;
};
const initials = (name) => name.split(" ").map((p) => p[0]).join("").slice(0, 2);
const stageOf = (key) => STAGES.find((s) => s.key === key);
const dealsIn = (key) => DEALS.filter((d) => d.stage === key);
const sum = (list, f) => list.reduce((a, d) => a + f(d), 0);
const openDeals = DEALS.filter((d) => d.open);
const TOTALS = {
  openValue: sum(openDeals, (d) => d.value),
  openExpected: sum(openDeals, (d) => d.expected),
  openCount: openDeals.length,
  yearWon: sum(REVENUE, (v) => v),
};

// ---------- icons (Lucide-style strokes, inlined so the mockups work offline) ----------
const ICON_PATHS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  orgs: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/><path d="M16 9h2a2 2 0 0 1 2 2v10"/><path d="M8 7h4M8 11h4M8 15h4M3 21h18"/>',
  contacts: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M17 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"/>',
  deals: '<path d="M3 7h18v13H3z"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  pipeline: '<rect x="3" y="3" width="5" height="18" rx="1.5"/><rect x="10" y="3" width="5" height="12" rx="1.5"/><rect x="17" y="3" width="4" height="8" rx="1.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  call: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  stage: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
};
const icon = (name, cls = "icon") =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS[name]}</svg>`;

// ---------- charts ----------
function niceMax(v) {
  const step = Math.pow(10, Math.floor(Math.log10(v)));
  return Math.ceil(v / step) * step;
}

function lineChart({ values, labels, w = 640, h = 240, color = "#06D6A0", stroke = "#04A57B", id = "g", grid = true }) {
  const pad = { l: 64, r: 16, t: 12, b: 28 };
  const max = niceMax(Math.max(...values) * 1.1);
  const x = (i) => pad.l + (i * (w - pad.l - pad.r)) / (values.length - 1);
  const y = (v) => pad.t + (h - pad.t - pad.b) * (1 - v / max);
  // smooth curve through the points (Catmull-Rom to Bezier)
  const all = values.map((v, i) => [x(i), y(v)]);
  // the current month is still running, so it gets a dashed segment instead of looking like a drop
  const pts = all.slice(0, -1);
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  const area = `${d} L${x(values.length - 2)},${h - pad.b} L${x(0)},${h - pad.b} Z`;
  let out = `<svg viewBox="0 0 ${w} ${h}" width="100%" style="display:block">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${color}" stop-opacity="0.28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/>
    </linearGradient></defs>`;
  if (grid) {
    for (let i = 0; i <= 4; i++) {
      const v = (max * i) / 4, yy = y(v);
      out += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${yy}" y2="${yy}" stroke="rgba(7,59,76,0.08)"/>
        <text x="${pad.l - 10}" y="${yy + 4}" text-anchor="end" font-family="JetBrains Mono" font-size="11" fill="rgba(7,59,76,0.55)">${moneyShort(v)}</text>`;
    }
  }
  labels.forEach((l, i) => {
    out += `<text x="${x(i)}" y="${h - 8}" text-anchor="middle" font-size="11" font-family="Instrument Sans" fill="rgba(7,59,76,0.55)">${l}</text>`;
  });
  out += `<path d="${area}" fill="url(#${id})"/><path d="${d}" fill="none" stroke="${stroke}" stroke-width="2.5"/>`;
  const prev = pts[pts.length - 1], last = all[all.length - 1];
  out += `<line x1="${prev[0]}" y1="${prev[1]}" x2="${last[0]}" y2="${last[1]}" stroke="${stroke}" stroke-width="2" stroke-dasharray="4 4"/>
    <circle cx="${last[0]}" cy="${last[1]}" r="4.5" fill="#fff" stroke="${stroke}" stroke-width="2"/>
    <text x="${last[0] - 8}" y="${last[1] + 20}" text-anchor="end" font-size="11" font-family="Instrument Sans" fill="rgba(7,59,76,0.6)">${labels[labels.length - 1]} so far</text>`;
  // a hover tooltip, frozen on October to show what hovering looks like
  const hi = 9, hp = all[hi];
  out += `<line x1="${hp[0]}" x2="${hp[0]}" y1="${pad.t}" y2="${h - pad.b}" stroke="rgba(7,59,76,0.25)" stroke-dasharray="3 3"/>
    <circle cx="${hp[0]}" cy="${hp[1]}" r="5" fill="${stroke}" stroke="#fff" stroke-width="2"/>
    <g transform="translate(${hp[0] - 152},${Math.max(hp[1] - 20, pad.t)})">
      <rect width="140" height="40" rx="8" fill="#073B4C"/>
      <text x="12" y="16" font-size="11" font-family="Instrument Sans" fill="#CDD8DB">October 2026</text>
      <text x="12" y="31" font-size="12" font-family="JetBrains Mono" font-weight="600" fill="#fff">${money(values[hi])}</text>
    </g>`;
  return out + "</svg>";
}

function groupedBars({ a, b, labels, w = 640, h = 240, colorA = "#06D6A0", colorB = "rgba(7,59,76,0.28)" }) {
  const pad = { l: 32, r: 8, t: 12, b: 28 };
  const max = Math.max(...a, ...b) + 1;
  const slot = (w - pad.l - pad.r) / labels.length;
  const bw = Math.min(14, slot / 3);
  const y = (v) => pad.t + (h - pad.t - pad.b) * (1 - v / max);
  let out = `<svg viewBox="0 0 ${w} ${h}" width="100%" style="display:block">`;
  for (let i = 0; i <= max; i += 2) {
    out += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(i)}" y2="${y(i)}" stroke="rgba(7,59,76,0.08)"/>
      <text x="${pad.l - 10}" y="${y(i) + 4}" text-anchor="end" font-family="JetBrains Mono" font-size="11" fill="rgba(7,59,76,0.55)">${i}</text>`;
  }
  const bar = (x, v, c) => {
    const top = y(v), base = h - pad.b, r = 4;
    return `<path d="M${x},${base} V${top + r} q0,-${r} ${r},-${r} h${bw - 2 * r} q${r},0 ${r},${r} V${base} Z" fill="${c}"/>`;
  };
  labels.forEach((l, i) => {
    const cx = pad.l + slot * i + slot / 2;
    out += bar(cx - bw - 1.5, a[i], colorA) + bar(cx + 1.5, b[i], colorB);
    out += `<text x="${cx}" y="${h - 8}" text-anchor="middle" font-size="11" font-family="Instrument Sans" fill="rgba(7,59,76,0.55)">${l}</text>`;
  });
  return out + "</svg>";
}

function donut({ parts, size = 200, thickness = 26, center = "" }) {
  const r = (size - thickness) / 2, c = 2 * Math.PI * r, total = sum(parts, (p) => p.value);
  let offset = 0, out = `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">`;
  for (const p of parts) {
    const len = (p.value / total) * c;
    out += `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" style="stroke:${p.color}" stroke-width="${thickness}"
      stroke-dasharray="${Math.max(len - 3, 0)} ${c}" stroke-dashoffset="${-offset}" transform="rotate(-90 ${size / 2} ${size / 2})"/>`;
    offset += len;
  }
  return out + center + "</svg>";
}

function sparkline(values, { w = 120, h = 32, stroke = "#04A57B" } = {}) {
  const max = Math.max(...values), min = Math.min(...values);
  const pts = values.map((v, i) => `${(i * w) / (values.length - 1)},${h - 3 - ((v - min) / (max - min)) * (h - 6)}`);
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><polyline points="${pts.join(" ")}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

// ---------- screen switching (#dashboard / #pipeline) ----------
function route() {
  const screen = location.hash.replace("#", "") || "dashboard";
  document.querySelectorAll("[data-screen]").forEach((el) => el.classList.toggle("on", el.dataset.screen === screen));
  document.querySelectorAll("[data-nav]").forEach((el) => el.classList.toggle("active", el.dataset.nav === screen));
}
addEventListener("hashchange", route);
addEventListener("DOMContentLoaded", route);
