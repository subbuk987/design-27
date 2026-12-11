/**
 * Design 27 — palette generator: OKLCH scales, fixed colour roles for light and dark, chart sets, and the colour gate.
 * Rule IDs (C*, W*) refer to docs/research/pillars-research.md §2.1 and §2.8.
 */
import { parseCssColor } from "./color-math.mjs";
import { gamutMap, oklchCss, contrastRatio, computeApcaLc, simulateCvd, CVD_KINDS, deltaE2000, rgbToOklch, parseHex } from "./oklch.mjs";

// Seed library from the 19 v5 worlds: accent hue/chroma, neutral-tint hue/chroma, domain words (C19 category bias).
const SEEDS = [
  ["academy-film-leader", 30, 0.18, 115, 0.015, "film cinema video movie studio festival camera editing"],
  ["anodized-instrument", 258, 0.17, 248, 0.009, "hardware audio instrument sensor device precision measurement drone"],
  ["cast-formwork", 264, 0.2, 99, 0.008, "architecture construction infrastructure concrete civic urban building city"],
  ["vellum-monograph", 28, 0.14, 89, 0.014, "bookshop publishing history archive library academic research essay"],
  ["phosphor-oscilloscope", 151, 0.18, 163, 0.011, "devtools terminal cli monitoring signal electronics observability security"],
  ["swiss-editorial", 264, 0.2, 264, 0.004, "design system agency typography museum consulting report documentation"],
  ["industrial-monolith", 33, 0.19, 95, 0.011, "manifesto streetwear sport athletic campaign protest launch bold"],
  ["tactile-workshop", 38, 0.17, 82, 0.013, "craft maker furniture woodworking tools bakery coffee food"],
  ["risograph-zine", 204, 0.1, 89, 0.02, "zine indie music community education nonprofit comics newsletter"],
  ["railway-enamel", 153, 0.1, 92, 0.017, "transit travel logistics timetable rail train heritage hotel"],
  ["darkroom-silver", 62, 0.15, 264, 0.004, "photography film lab portfolio night wine whisky luxury"],
  ["botanical-herbarium", 61, 0.11, 133, 0.012, "garden plant wellness health nature agriculture seed tea"],
  ["blueprint-cyanotype", 250, 0.16, 250, 0.02, "engineering robotics aerospace cad manufacturing patent science lab"],
  ["editorial-broadsheet", 26, 0.13, 118, 0.005, "news journalism magazine politics finance opinion media newspaper"],
  ["ceramic-studio", 264, 0.2, 79, 0.018, "ceramics pottery interior home homeware beauty boutique spa"],
  ["midnight-telemetry", 233, 0.14, 264, 0.014, "fintech analytics dashboard saas ai cloud crypto trading"],
  ["riso-flamingo", 350, 0.2, 359, 0.02, "kids children education music event festival playful candy"],
  ["transit-signal-yellow", 261, 0.15, 92, 0.012, "transport delivery safety wayfinding parking taxi airport sports"],
  ["gallery-wall", 18, 0.12, 89, 0.007, "photography photo art gallery estate travel fashion hotel"],
].map(([slug, h, c, nh, nc, words]) => ({ slug, h, c, nh, nc, domains: words.split(" ") }));

// C17/C18: mood sets chroma and lightness, never hue. Ranges are [min, max] OKLCH C.
const MOODS = {
  calm: { words: "calm quiet serene soft gentle minimal focused trust relaxed peaceful", accent: [0.07, 0.12], neutral: [0.004, 0.012], status: 0.12 },
  energetic: { words: "energetic bold vivid loud playful urgent lively punchy bright awe", accent: [0.16, 0.24], neutral: [0.006, 0.02], status: 0.16 },
  friendly: { words: "friendly pleasant warm inviting welcoming cheerful", accent: [0.11, 0.16], neutral: [0.006, 0.018], status: 0.14 },
  default: { words: "", accent: [0.1, 0.19], neutral: [0.004, 0.02], status: 0.14 },
};

export const SURFACES = ["bg", "surface", "raised"];
export const STATUS = ["success", "warning", "danger", "info"];
export const ROLES = [...SURFACES, "text", "muted", "border", "border-strong", "accent", "on-accent", "link", "focus", ...STATUS];
const NEUTRAL_ROLES = ["bg", "surface", "raised", "text", "muted", "border", "border-strong"];
const STATUS_HUE = { success: 150, warning: 75, danger: 27, info: 250 };
// Light / dark start L per role (C22: dark base 0.13-0.22, +0.04 per raised level, accents 0.70-0.85, text 0.90-0.95).
const START_L = {
  light: { text: 0.23, muted: 0.47, border: 0.88, "border-strong": 0.6, link: 0.5, focus: 0.55, accent: 0.55, success: 0.6, warning: 0.66, danger: 0.52, info: 0.55 },
  dark: { text: 0.93, muted: 0.76, border: 0.32, "border-strong": 0.6, link: 0.8, focus: 0.78, accent: 0.76, success: 0.78, warning: 0.84, danger: 0.68, info: 0.74 },
};
const STATUS_MARK = { success: ["✓", "Success: "], warning: ["!", "Warning: "], danger: ["✕", "Error: "], info: ["i", "Note: "] };
const CVD_PAIRS = [["success", "danger"], ["warning", "danger"]];

/** Every pair the gate checks (C4, C5, C6, C7, C11). AAA raises text to 7:1 and large text to 4.5:1. */
export function requiredPairs(aaa = false) {
  const text = aaa ? 7 : 4.5, large = aaa ? 4.5 : 3;
  const tx = aaa ? ["C4", "C6", "C7"] : ["C4", "C7"];
  const out = [];
  for (const bg of SURFACES) {
    for (const fg of ["text", "muted", "link"]) out.push({ fg, bg, kind: "text", min: text, rules: tx });
    out.push({ fg: "accent", bg, kind: "large", min: large, rules: [...tx, "C11"] });
    for (const fg of ["border-strong", "focus", ...STATUS]) out.push({ fg, bg, kind: "ui", min: 3, rules: ["C5", "C7"] });
  }
  out.push({ fg: "on-accent", bg: "accent", kind: "text", min: text, rules: [...tx, "C11"] });
  return out;
}

function makeRng(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r3 = (v) => Number(v.toFixed(3));
const words = (s) => String(s || "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const between = (rng, [a, b]) => a + (b - a) * rng();
const okl = (rgb) => rgbToOklch(rgb);

export function moodOf(text) {
  const w = new Set(words(text));
  for (const [k, m] of Object.entries(MOODS)) if (m.words.split(" ").some((x) => w.has(x))) return k;
  return "default";
}

/** Smallest lightness move at fixed hue (chroma capped by gamut) that makes ok(rgb) true. */
function fit(H, C, L0, ok) {
  for (let i = 0; i <= 500; i++) {
    for (const L of i ? [L0 - i * 0.002, L0 + i * 0.002] : [L0]) {
      if (L < 0 || L > 1) continue;
      const g = gamutMap({ L, C, H });
      if (ok(g.rgb)) return g;
    }
  }
  return null;
}

function buildMode(mode, k, aaa, shifts, problems) {
  const dark = mode === "dark";
  const S = START_L[mode];
  const text = aaa ? 7 : 4.5, large = aaa ? 4.5 : 3;
  const r = {};
  const n = (L, C = k.nc) => gamutMap({ L, C, H: k.nh });
  r.bg = n(dark ? 0.17 : 0.975);
  r.surface = n(dark ? 0.21 : 0.952);
  r.raised = n(dark ? 0.25 : 0.995, k.nc / 2);
  const onAll = (min) => (rgb) => SURFACES.every((s) => contrastRatio(rgb, r[s].rgb) >= min);
  const place = (role, H, C, L0, ok, why) => {
    const g = fit(H, C, L0, ok);
    if (!g) { problems.push(`${mode} ${role}: no lightness at hue ${Math.round(H)} passes ${why}`); r[role] = gamutMap({ L: L0, C, H }); return; }
    if (Math.abs(g.L - L0) > 0.0005) shifts.push({ mode, role, from: gamutMap({ L: L0, C, H }).hex, to: g.hex, dL: r3(g.L - L0), why });
    r[role] = g;
  };
  place("text", k.nh, k.nc * 1.5, S.text, onAll(text), `${text}:1 on every surface`);
  place("muted", k.nh, k.nc * 1.5, S.muted, onAll(text), `${text}:1 on every surface`);
  r.border = n(S.border); // decorative divider only; control edges use border-strong
  place("border-strong", k.nh, k.nc * 1.5, S["border-strong"], onAll(3), "3:1 UI boundary");
  const ac = dark ? k.ac * 0.85 : k.ac;
  const labels = [n(0.995, k.nc / 2), n(0.2, k.nc * 1.5)];
  const label = (rgb) => labels.map((g) => ({ g, ratio: contrastRatio(g.rgb, rgb) })).sort((a, b) => b.ratio - a.ratio)[0];
  const accentL0 = k.al == null ? S.accent : dark ? Math.min(0.85, Math.max(0.7, k.al)) : k.al;
  place("accent", k.ah, ac, accentL0, (rgb) => onAll(large)(rgb) && label(rgb).ratio >= text, `${large}:1 fill on every surface and a ${text}:1 label`);
  r["on-accent"] = label(r.accent.rgb).g;
  place("link", k.ah, ac, S.link, onAll(text), `${text}:1 link text`);
  place("focus", k.ah, ac, S.focus, onAll(3), "3:1 focus ring");
  for (const s of STATUS) place(s, STATUS_HUE[s], k.sc, S[s], onAll(3), "3:1 status mark");
  // C21: status pairs stay apart in lightness after CVD simulation. Light: darken danger. Dark: lighten the other.
  for (const [a, b] of CVD_PAIRS) {
    const gap = () => Math.min(...CVD_KINDS.map((kind) => Math.abs(okl(simulateCvd(r[a].rgb, kind)).L - okl(simulateCvd(r[b].rgb, kind)).L)));
    const mover = dark ? a : b, from = r[mover].hex, fromL = r[mover].L;
    let L = r[mover].L, tries = 0;
    while (gap() < 0.15 && tries++ < 40) {
      L += dark ? 0.01 : -0.01;
      const g = gamutMap({ L, C: k.sc, H: STATUS_HUE[mover] });
      if (!onAll(3)(g.rgb)) break;
      r[mover] = g;
    }
    if (r[mover].hex !== from) shifts.push({ mode, role: mover, from, to: r[mover].hex, dL: r3(r[mover].L - fromL), why: `C21 ${a}/${b} lightness gap after CVD simulation` });
  }
  return r;
}

function charts(k) {
  const seq = [], div = [], cat = [];
  for (let i = 0; i < 7; i++) seq.push(gamutMap({ L: 0.95 - (i * 0.65) / 6, C: k.ac * (0.25 + (0.75 * i) / 6), H: k.ah }));
  const dl = [0.42, 0.62, 0.8], dc = [0.13, 0.1, 0.06], h2 = (k.ah + 180) % 360;
  for (let i = 0; i < 3; i++) div.push(gamutMap({ L: dl[i], C: dc[i], H: k.ah }));
  div.push(gamutMap({ L: 0.95, C: 0.01, H: k.nh }));
  for (let i = 2; i >= 0; i--) div.push(gamutMap({ L: dl[i], C: dc[i], H: h2 }));
  for (let i = 0; i < 6; i++) cat.push(gamutMap({ L: [0.55, 0.7, 0.625][i % 3], C: 0.14, H: (k.ah + i * 60) % 360 }));
  return { sequential: seq, diverging: div, categorical: cat };
}

function scale(H, C, peakFlat) {
  const out = {};
  [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].forEach((step, i) => {
    const t = i / 10;
    out[step] = gamutMap({ L: 0.98 - t * 0.82, C: peakFlat ? C : C * (0.3 + 0.7 * Math.sin(Math.PI * t)), H });
  });
  return out;
}

const tok = (g, $description) => ({ $value: g.hex, ...($description ? { $description } : {}), $extensions: { design27: { oklch: oklchCss(g.rgb) } } });
const group = (obj, desc = {}) => Object.fromEntries(Object.entries(obj).map(([k, g]) => [k, tok(g, desc[k])]));
const STATUS_DESC = Object.fromEntries(STATUS.map((s) => [s, "Status mark. Always pair with an icon or a text label (C10); palette.css adds one via [data-status]."]));

/**
 * Build a palette. Same inputs + seed give the same output.
 * @returns {{ tokens: object, css: string, report: object }} report.failures lists hard-gate failures (empty = safe to write).
 */
export function buildPalette({ mood = "", anchor = null, category = "", locale = "", aaa = false, seed = "design27" } = {}) {
  const rng = makeRng(seed);
  const moodKey = moodOf(mood);
  const M = MOODS[moodKey];
  const k = { sc: M.status, nc: between(rng, M.neutral) };
  let world = "anchor";
  if (anchor != null) {
    const rgb = parseHex(String(anchor));
    if (!rgb) throw new Error(`Bad --anchor "${anchor}": use a hex colour like #1746d1.`);
    const o = okl(rgb);
    Object.assign(k, { ah: o.H, ac: o.C, al: o.L, nh: o.H }, o.C < 0.02 ? { nc: 0 } : {}); // R1.5: no tint from a powerless hue
  } else {
    const cw = new Set(words(category));
    const matches = SEEDS.filter((s) => s.domains.some((d) => cw.has(d)));
    const pool = matches.length ? matches : SEEDS;
    const s = pool[Math.floor(rng() * pool.length)];
    world = s.slug;
    const ah = (s.h + (rng() * 2 - 1) * 25 + 360) % 360; // C19: stay near the category's seed hue
    Object.assign(k, { ah, ac: between(rng, M.accent), al: null, nh: s.nc >= 0.005 ? s.nh : ah });
  }
  const shifts = [], problems = [];
  const light = buildMode("light", k, aaa, shifts, problems);
  const dark = buildMode("dark", k, aaa, shifts, problems);
  const chart = charts(k);

  const tokens = {
    color: {
      $type: "color",
      $description: "Design 27 palette. Values are sRGB hex; $extensions.design27.oklch is the same colour in OKLCH.",
      $extensions: { design27: { generator: "design27 palette", seed: String(seed), aaa: !!aaa, mood: moodKey, world } },
      scale: { accent: group(scale(k.ah, k.ac)), neutral: group(scale(k.nh, k.nc, true)) },
      light: group(light, STATUS_DESC),
      dark: group(dark, STATUS_DESC),
      chart: Object.fromEntries(Object.entries(chart).map(([name, arr]) => [name, group(Object.fromEntries(arr.map((c, i) => [i + 1, c])))])),
    },
  };
  const css = renderCss(tokens);
  const verdict = verifyPalette({ tokens, css });
  const warnings = adviseB(tokens, locale);
  const report = {
    seed: String(seed), mood: moodKey, world, anchor: anchor ?? null, category: category || null, aaa: !!aaa,
    pairs: verdict.pairs, failures: [...problems.map((detail) => ({ rules: ["C4"], detail })), ...verdict.failures], shifts, warnings,
  };
  return { tokens, css, report };
}

const hexOf = (t) => (t && typeof t.$value === "string" && /^#[0-9a-f]{6}$/i.test(t.$value) ? parseHex(t.$value) : null);
function* leaves(node, at = []) {
  if (!node || typeof node !== "object") return;
  if ("$value" in node) { yield [at.join("."), node]; return; }
  for (const [k, v] of Object.entries(node)) if (!k.startsWith("$")) yield* leaves(v, [...at, k]);
}

/** Hard colour gate on a written palette: C3, C4, C5, C6, C7, C10, C11, C14. */
export function verifyPalette({ tokens, css = "" }) {
  const g = tokens?.color;
  const aaa = !!g?.$extensions?.design27?.aaa;
  const failures = [], pairs = [];
  const fail = (rules, detail) => failures.push({ rules, detail });
  if (!g || typeof g !== "object") return { ok: false, failures: [{ rules: ["C7"], detail: "no color group" }], pairs };
  for (const [name, t] of leaves(g)) {
    const rgb = hexOf(t);
    if (!rgb) { fail(["C3"], `${name}: $value must be an sRGB #rrggbb so contrast is measured on the final colour`); continue; }
    const o = t.$extensions?.design27?.oklch;
    const back = o ? parseCssColor(o) : null;
    if (o && (!back || back.some((v, i) => Math.abs(Math.round(v) - rgb[i]) > 1))) fail(["C3"], `${name}: CSS value ${o} is not the checked colour ${t.$value}`);
  }
  for (const mode of ["light", "dark"]) {
    for (const role of ROLES) if (!hexOf(g[mode]?.[role])) fail(["C7"], `${mode}.${role} is missing, so its pairs cannot be checked`);
    for (const p of requiredPairs(aaa)) {
      const fg = hexOf(g[mode]?.[p.fg]), bg = hexOf(g[mode]?.[p.bg]);
      if (!fg || !bg) continue;
      const ratio = contrastRatio(fg, bg); // never rounded: 4.499 fails 4.5
      const row = { mode, fg: p.fg, bg: p.bg, kind: p.kind, min: p.min, ratio, apca: computeApcaLc(fg, bg), pass: ratio >= p.min, rules: p.rules };
      pairs.push(row);
      if (!row.pass) fail(p.rules, `${mode}: ${p.fg} on ${p.bg} is ${ratio.toFixed(3)}:1, needs ${p.min}:1 (${p.kind})`);
    }
    for (const role of NEUTRAL_ROLES) {
      const rgb = hexOf(g[mode]?.[role]);
      if (rgb && okl(rgb).C > 0.04) fail(["C11"], `${mode}.${role} chroma ${okl(rgb).C.toFixed(3)} > 0.04: colour is reserved for the accent`);
    }
  }
  for (const s of STATUS) {
    const re = new RegExp(`\\[data-status="${s}"\\]::before\\s*\\{[^}]*content:\\s*"[^"]+"`);
    if (!re.test(css)) fail(["C10"], `palette.css has no text or icon mark for status "${s}" (colour alone)`);
  }
  const Ls = (grp) => Object.values(grp || {}).map(hexOf).filter(Boolean).map((rgb) => okl(rgb));
  const seq = Ls(g.chart?.sequential);
  if (g.chart?.sequential) {
    const d = seq.slice(1).map((o, i) => o.L - seq[i].L);
    const mono = d.length && (d.every((x) => x > 0) || d.every((x) => x < 0));
    const span = seq.length ? Math.abs(seq[seq.length - 1].L - seq[0].L) : 0;
    if (!mono || span < 0.5) fail(["C14"], `chart.sequential must change L strictly one way and span >= 0.5 (span ${span.toFixed(3)}, monotonic ${!!mono})`);
  }
  const div = Ls(g.chart?.diverging);
  if (g.chart?.diverging) {
    const mid = div[(div.length - 1) / 2];
    const mirrored = div.every((o, i) => Math.abs(o.L - div[div.length - 1 - i].L) <= 0.02);
    if (div.length % 2 === 0 || !mid || mid.L < 0.9 || mid.C > 0.02 || !mirrored) fail(["C14"], "chart.diverging needs an odd count, a light neutral midpoint (L >= 0.9, C <= 0.02) and mirrored L steps");
  }
  return { ok: failures.length === 0, failures, pairs };
}

/** B-grade defaults: reported, never a hard failure (C12, C20, C21, C23, C24). */
function adviseB(tokens, locale) {
  const g = tokens.color, out = [];
  for (const mode of ["light", "dark"]) {
    for (const s of SURFACES) {
      const o = okl(hexOf(g[mode][s]));
      if (o.H >= 70 && o.H <= 115 && o.L >= 0.35 && o.L <= 0.6 && o.C > 0.05) out.push({ rule: "C12", detail: `${mode}.${s} is a large dark-yellow/olive surface` });
    }
    for (const [a, b] of CVD_PAIRS) {
      const gap = Math.min(...CVD_KINDS.map((kind) => Math.abs(okl(simulateCvd(hexOf(g[mode][a]), kind)).L - okl(simulateCvd(hexOf(g[mode][b]), kind)).L)));
      if (gap < 0.15) out.push({ rule: "C21", detail: `${mode} ${a}/${b} lightness gap ${gap.toFixed(3)} < 0.15 after CVD simulation` });
    }
  }
  const cat = Object.values(g.chart.categorical).map(hexOf);
  let min = Infinity;
  for (const kind of [null, ...CVD_KINDS]) {
    const c = kind ? cat.map((x) => simulateCvd(x, kind)) : cat;
    for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) min = Math.min(min, deltaE2000(c[i], c[j]));
  }
  if (min < 10) out.push({ rule: "C23", detail: `chart.categorical closest pair dE2000 ${min.toFixed(1)} < 10 after CVD simulation (heuristic): add labels or patterns` });
  if (/^(zh|ja|ko)\b/i.test(String(locale || ""))) out.push({ rule: "C20", detail: `locale ${locale}: review red/green finance meaning (success/danger) and white-heavy surfaces` });
  return out;
}

const cssVars = (obj, pick) => Object.entries(obj).map(([k, t]) => `  --d27-${k}: ${pick(t, k)};`).join("\n");
const ok = (t) => t.$extensions.design27.oklch;

function renderCss(tokens) {
  const g = tokens.color, L = g.light, D = g.dark;
  const scales = Object.entries(g.scale).flatMap(([name, s]) => Object.entries(s).map(([step, t]) => [`${name}-${step}`, t]));
  const chart = Object.entries(g.chart).flatMap(([name, s]) => Object.entries(s).map(([i, t]) => [`chart-${name}-${i}`, t]));
  const flat = Object.fromEntries([...scales, ...chart]);
  const marks = STATUS.map((s) => `[data-status="${s}"]::before { content: "${STATUS_MARK[s][0]} "; content: "${STATUS_MARK[s][0]} " / "${STATUS_MARK[s][1]}"; color: var(--d27-${s}); }`).join("\n");
  return `/* Design 27 palette, seed ${g.$extensions.design27.seed.replace(/\*\//g, "")}. Generated from .design27/tokens/color.tokens.json; every pair was checked on the sRGB values. */
/* Runtime tints: color-mix(in oklab, var(--d27-accent), black 10%). Do not shift only L at runtime; mix neutrals in oklab. */
:root { color-scheme: light dark; }
:root[data-theme="light"] { color-scheme: light; }
:root[data-theme="dark"] { color-scheme: dark; }

/* sRGB fallback for browsers without light-dark() or oklch() */
:root {
${cssVars(L, (t) => t.$value)}
${cssVars(flat, (t) => t.$value)}
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
${cssVars(D, (t) => t.$value).replace(/^/gm, "  ")}
  }
}
:root[data-theme="dark"] {
${cssVars(D, (t) => t.$value)}
}

@supports (color: light-dark(#000, #fff)) and (color: oklch(0 0 0)) {
  :root, :root[data-theme="dark"] {
${cssVars(L, (t, k) => `light-dark(${ok(t)}, ${ok(D[k])})`).replace(/^/gm, "  ")}
${cssVars(flat, ok).replace(/^/gm, "  ")}
  }
}

:where(a) { color: var(--d27-link); text-decoration-line: underline; }
:where(:focus-visible) { outline: 2px solid var(--d27-focus); outline-offset: 2px; }

/* Status never relies on colour alone: each mark adds a symbol, read aloud as a word. */
${marks}

@media (forced-colors: active) {
  :root { --d27-link: LinkText; --d27-focus: Highlight; --d27-border-strong: CanvasText; --d27-accent: ButtonText; --d27-on-accent: ButtonFace; }
  [data-status]::before { color: CanvasText; }
}
`;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Swatch sheet: every checked pair with its WCAG ratio, plus APCA as an advisory column (C9). No scripts. */
export function renderSwatches(tokens, report) {
  const g = tokens.color;
  const rows = report.pairs.map((p) => {
    const fg = g[p.mode][p.fg].$value, bg = g[p.mode][p.bg].$value;
    return `<tr><td>${p.mode}</td><td style="background:${bg};color:${fg};padding:.4em 1em;font-weight:600">Aa ${esc(p.fg)}</td><td>${esc(p.bg)}</td><td>${p.kind}</td><td>${p.ratio.toFixed(2)}:1</td><td>${p.min}:1</td><td>${p.pass ? "pass" : "FAIL"}</td><td>${p.apca}</td></tr>`;
  }).join("\n");
  const strip = (name, grp) => `<p>${esc(name)}</p><div style="display:flex">${Object.entries(grp).map(([k, t]) => `<div title="${esc(k)} ${t.$value}" style="flex:1;height:2.5rem;background:${t.$value}"></div>`).join("")}</div>`;
  const list = (items, f) => (items.length ? `<ul>${items.map((x) => `<li>${esc(f(x))}</li>`).join("")}</ul>` : "<p>None.</p>");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><title>Design 27 palette swatches</title>
<style>body{font:16px/1.5 system-ui,sans-serif;margin:2rem;max-width:72rem}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #8884;padding:.3em .6em;text-align:left}</style></head>
<body><h1>Palette swatches</h1>
<p>Seed ${esc(report.seed)}, mood ${esc(report.mood)}, seed world ${esc(report.world)}${report.aaa ? ", AAA" : ""}. Ratios are WCAG 2.2 on the final sRGB values. APCA Lc is advisory only.</p>
<h2>Scales</h2>${Object.entries(g.scale).map(([k, v]) => strip(k, v)).join("")}
<h2>Charts</h2>${Object.entries(g.chart).map(([k, v]) => strip(k, v)).join("")}
<h2>Pairs</h2>
<table><thead><tr><th>Mode</th><th>Text / mark</th><th>On</th><th>Kind</th><th>WCAG</th><th>Needs</th><th>Result</th><th>APCA Lc (advisory)</th></tr></thead><tbody>
${rows}
</tbody></table>
<h2>Lightness shifts</h2>${list(report.shifts, (s) => `${s.mode} ${s.role}: ${s.from} to ${s.to} (${s.why})`)}
<h2>Review notes</h2>${list(report.warnings, (w) => `${w.rule}: ${w.detail}`)}
</body></html>
`;
}
