/**
 * Design 27 — logo generator: a geometric mark, a wordmark outlined from a TTF, lockups, favicons and a usage sheet.
 * Rules: research §2.4 L1-L11 (mark grammar L5-L7, small-size test L8, favicon set L9, SVG hygiene L10).
 */
import fs from "node:fs";
import path from "node:path";
import { parseTtf, FontError } from "./ttf.mjs";
import { encodePng, encodeIco } from "./png-encode.mjs";
import { parseHex, contrastRatio } from "./color-math.mjs";

export class GlyphError extends Error {
  constructor(name, missing, tried) {
    const list = missing.map((c) => `'${c}' U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}`).join(", ");
    const script = missing.some((c) => c.codePointAt(0) > 0x052f)
      ? " The wordmark outliner covers Latin, Greek and Cyrillic only; set this name as live text instead."
      : " Pass --font-file <a TTF that has them> or pick another family.";
    super(`No font covers every glyph of "${name}". Missing: ${list}. Tried: ${tried.join(", ") || "none"}.${script}`);
    this.name = "GlyphError";
    this.missing = missing;
  }
}

// ---------- seeded choice ----------
function rng(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- path building (unit space, then placed into the 100×100 mark box) ----------
const r2 = (v) => Math.round(v * 2) / 2;
const poly = (pts) => ({ pts: pts.map(([x, y]) => ["L", x, y]), curve: false });
function curvePath(start, segs) {
  return { pts: [["L", ...start], ...segs.map((s) => ["Q", ...s])], curve: true };
}
function circle(cx, cy, r) {
  const segs = [];
  for (let i = 0; i < 8; i++) {
    const a0 = (i * Math.PI) / 4, a1 = ((i + 1) * Math.PI) / 4, am = (a0 + a1) / 2, rc = r / Math.cos(Math.PI / 8);
    segs.push([cx + rc * Math.cos(am), cy + rc * Math.sin(am), cx + r * Math.cos(a1), cy + r * Math.sin(a1)]);
  }
  return curvePath([cx + r, cy], segs);
}
function roundedSquare(c, half, rad) {
  const a = c - half, b = c + half;
  return curvePath([a + rad, a], [
    [b - rad, a, b - rad, a], [b, a, b, a + rad], [b, b - rad, b, b - rad], [b, b, b - rad, b],
    [a + rad, b, a + rad, b], [a, b, a, b - rad], [a, a + rad, a, a + rad], [a, a, a + rad, a],
  ]);
}
function place(shape, { s, cx, cy, rot }) {
  const cos = Math.cos(rot), sin = Math.sin(rot);
  const T = (x, y) => [r2(cx + (x * cos - y * sin) * s), r2(cy + (x * sin + y * cos) * s)];
  return { curve: shape.curve, pts: shape.pts.map(([t, ...v]) => [t, ...v.flatMap((_, i) => (i % 2 ? [] : T(v[i], v[i + 1])))]) };
}
function toD(shapes, { s = 1, dx = 0, dy = 0 } = {}) {
  return shapes.map(({ pts }) => pts.map(([t, ...v], i) => `${i === 0 ? "M" : t}${v.map((n, j) => r2(j % 2 ? dy + n * s : dx + n * s)).join(" ")}`).join("") + "Z").join("");
}

// Containers live in the 100×100 box inside 10..90 (maskable-safe, LG7). `inner` = radius free for the cue.
const CONTAINERS = {
  circle: { soft: true, inner: 26, make: () => circle(50, 50, 40) },
  rounded: { soft: true, inner: 26, make: () => roundedSquare(50, 40, 12) },
  square: { soft: false, inner: 27, make: () => poly([[10, 10], [90, 10], [90, 90], [10, 90]]) },
  diamond: { soft: false, inner: 19, make: () => poly([[50, 8], [92, 50], [50, 92], [8, 50]]) },
};

// Cues in unit space (-1..1), symmetric about the vertical axis. Each entry is a list of primitives (holes in the container).
const CUES = {
  leaf: () => [curvePath([0, -1], [[0.95, 0, 0, 1], [-0.95, 0, 0, -1]])],
  drop: () => [curvePath([0, -1], [[0.85, 0.15, 0.62, 0.5], [0.4, 1, 0, 1], [-0.4, 1, -0.62, 0.5], [-0.85, 0.15, 0, -1]])],
  arc: () => [curvePath([-1, 0.4], [[-1, -0.9, 0, -0.9], [1, -0.9, 1, 0.4]])],
  chevrons: () => [
    poly([[-0.15, -0.85], [-1, 0], [-0.15, 0.85], [-0.15, 0.4], [-0.5, 0], [-0.15, -0.4]]),
    poly([[0.15, -0.85], [1, 0], [0.15, 0.85], [0.15, 0.4], [0.5, 0], [0.15, -0.4]]),
  ],
  bars: () => [poly([[-0.95, 0.9], [-0.45, 0.9], [-0.45, 0.1], [-0.95, 0.1]]), poly([[-0.25, 0.9], [0.25, 0.9], [0.25, -0.9], [-0.25, -0.9]]), poly([[0.45, 0.9], [0.95, 0.9], [0.95, 0.1], [0.45, 0.1]])],
  plus: () => [poly([[-0.32, -1], [0.32, -1], [0.32, -0.32], [1, -0.32], [1, 0.32], [0.32, 0.32], [0.32, 1], [-0.32, 1], [-0.32, 0.32], [-1, 0.32], [-1, -0.32], [-0.32, -0.32]])],
  peak: () => [poly([[0, -0.9], [1, 0.75], [-1, 0.75]])],
  dot: () => [circle(0, 0, 0.75)],
  slab: () => [poly([[-1, -0.35], [1, -0.35], [1, 0.35], [-1, 0.35]])],
};

// Category-cue pool (L6). Negative categories get abstract cues only.
const CATEGORY_CUES = [
  [/food|cafe|coffee|restaurant|garden|farm|nature|plant|eco|wellness|tea/, ["leaf", "drop", "arc"]],
  [/water|beauty|skin|spa|clean|drink/, ["drop", "leaf", "arc"]],
  [/dev|code|software|api|saas|tool|platform|data|ai/, ["chevrons", "slab", "bars"]],
  [/financ|bank|money|invest|analytic|account|pay|fintech/, ["bars", "peak", "slab"]],
  [/health|care|clinic|medic|pharma|dental/, ["plus", "drop", "arc"]],
  [/travel|outdoor|mountain|sport|logistic|ship|growth/, ["peak", "arc", "chevrons"]],
  [/energy|solar|light|education|school|learn|media|music/, ["arc", "peak", "dot"]],
];
const NEGATIVE = /debt|collection|pest|funeral|bail|repossess|claims|exterminat|bankrupt/;
const ABSTRACT = ["dot", "slab", "arc", "peak"];
const SOFT_WORDS = /soft|warm|calm|friendly|gentle|cozy|comfort|kind|playful|organic|round/;
const STRONG_WORDS = /strong|bold|solid|durable|technical|precise|sharp|serious|industrial|secure/;

export function cueFor(category = "") {
  const c = String(category).toLowerCase();
  if (NEGATIVE.test(c)) return { cues: ABSTRACT, descriptive: false };
  for (const [re, cues] of CATEGORY_CUES) if (re.test(c)) return { cues, descriptive: true };
  return { cues: ABSTRACT, descriptive: false };
}

/** Candidate marks in seed order. Each is { d, primitives, container, cue, curve, soft }. */
export function markCandidates({ style = "", category = "", seed = 1 }) {
  const rand = rng(`${seed}|${category}|${style}`);
  const words = String(style).toLowerCase();
  const soft = SOFT_WORDS.test(words) ? true : STRONG_WORDS.test(words) ? false : rand() < 0.5;
  const containers = Object.entries(CONTAINERS).filter(([, c]) => c.soft === soft).map(([k]) => k);
  const { cues, descriptive } = cueFor(category);
  const shuffle = (arr) => arr.map((v) => [rand(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
  const out = [];
  for (const cue of [...shuffle(cues), ...ABSTRACT.filter((c) => !cues.includes(c))]) {
    for (const container of shuffle(containers)) {
      const C = CONTAINERS[container];
      const rot = cue === "plus" && rand() < 0.33 ? Math.PI / 4 : 0; // a turned plus keeps both symmetry axes
      const parts = [C.make(), ...CUES[cue]().map((p) => place(p, { s: C.inner, cx: 50, cy: 50, rot }))];
      out.push({ d: toD(parts), primitives: parts.length, container, cue, curve: parts.some((p) => p.curve), soft, descriptive });
    }
  }
  return out;
}

// ---------- rasteriser (scanline, supersampled; nonzero or evenodd) ----------
function flatten(d) {
  const tok = d.match(/[MLQZ]|-?\d*\.?\d+(?:e-?\d+)?/g) || [];
  const polys = [];
  let cur = null, i = 0, x = 0, y = 0, cmd = "";
  const num = () => parseFloat(tok[i++]);
  while (i < tok.length) {
    if (/[MLQZ]/.test(tok[i])) cmd = tok[i++];
    if (cmd === "M") { x = num(); y = num(); cur = [[x, y]]; polys.push(cur); cmd = "L"; }
    else if (cmd === "L") { x = num(); y = num(); cur.push([x, y]); }
    else if (cmd === "Q") {
      const cx = num(), cy = num(), ex = num(), ey = num();
      for (let k = 1; k <= 8; k++) {
        const t = k / 8, u = 1 - t;
        cur.push([u * u * x + 2 * u * t * cx + t * t * ex, u * u * y + 2 * u * t * cy + t * t * ey]);
      }
      x = ex; y = ey;
    } else if (cmd === "Z") { cmd = ""; }
    else i++;
  }
  return polys;
}

/** Rasterise a path to an alpha array (0..1) of px×px over the square viewBox [x0, y0, size]. */
export function rasterize(d, [x0, y0, size], px, { fillRule = "nonzero", ss = 4 } = {}) {
  const edges = [];
  for (const p of flatten(d)) {
    for (let k = 0; k < p.length; k++) {
      const a = p[k], b = p[(k + 1) % p.length];
      if (a[1] !== b[1]) edges.push([(a[0] - x0) / size * px * ss, (a[1] - y0) / size * px * ss, (b[0] - x0) / size * px * ss, (b[1] - y0) / size * px * ss]);
    }
  }
  const W = px * ss, cov = new Float32Array(px * px);
  for (let row = 0; row < W; row++) {
    const sy = row + 0.5, xs = [];
    for (const [ax, ay, bx, by] of edges) {
      if ((sy >= ay && sy < by) || (sy >= by && sy < ay)) xs.push([ax + ((sy - ay) / (by - ay)) * (bx - ax), by > ay ? 1 : -1]);
    }
    xs.sort((m, n) => m[0] - n[0]);
    let wind = 0;
    for (let k = 0; k < xs.length - 1; k++) {
      wind = fillRule === "evenodd" ? wind ^ 1 : wind + xs[k][1];
      if (!wind) continue;
      const c0 = Math.max(0, Math.ceil(xs[k][0] - 0.5)), c1 = Math.min(W - 1, Math.floor(xs[k + 1][0] - 0.5));
      for (let c = c0; c <= c1; c++) cov[Math.floor(row / ss) * px + Math.floor(c / ss)] += 1 / (ss * ss);
    }
  }
  return cov;
}

function topology(alpha, px) {
  const on = (i) => alpha[i] >= 0.5;
  const seen = new Uint8Array(px * px);
  const comps = (want) => {
    const sizes = [];
    for (let s = 0; s < px * px; s++) {
      if (seen[s] || on(s) !== want) continue;
      let size = 0, border = false;
      const stack = [s];
      seen[s] = 1;
      while (stack.length) {
        const i = stack.pop(), x = i % px, y = (i / px) | 0;
        size++;
        if (x === 0 || y === 0 || x === px - 1 || y === px - 1) border = true;
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
          const j = ny * px + nx;
          if (nx >= 0 && ny >= 0 && nx < px && ny < px && !seen[j] && on(j) === want) { seen[j] = 1; stack.push(j); }
        }
      }
      sizes.push({ size, border });
    }
    return sizes;
  };
  const filled = comps(true);
  const holes = comps(false).filter((c) => !c.border);
  return { shapes: filled.length, holes: holes.length, smallest: Math.min(...filled.map((c) => c.size), ...holes.map((c) => c.size)) };
}

/**
 * L8 small-size test: at 16 and 32 px the mark keeps the same shapes and holes as a 128 px reference,
 * has ≤ 3 shapes at 16 px, and no shape or gap smaller than 1 px.
 */
export function smallSizeCheck(d, viewBox = [0, 0, 100], { fillRule = "evenodd" } = {}) {
  const ref = topology(rasterize(d, viewBox, 128, { fillRule }), 128);
  const problems = [];
  const at = {};
  for (const px of [16, 32]) {
    const t = topology(rasterize(d, viewBox, px, { fillRule }), px);
    at[px] = t;
    if (t.shapes !== ref.shapes || t.holes !== ref.holes) problems.push(`${px}px: ${t.shapes} shapes / ${t.holes} holes vs ${ref.shapes} / ${ref.holes} at full size (detail merges or vanishes)`);
    if (t.smallest < 1) problems.push(`${px}px: a shape or gap is under 1px`);
  }
  if (at[16].shapes > 3) problems.push(`16px: ${at[16].shapes} shapes (max 3)`);
  return { ok: problems.length === 0, problems, at, ref };
}

/** L10 SVG hygiene lint. Returns a list of problems (empty = clean). */
export function lintLogoSvg(svg) {
  const p = [];
  if (!/<svg\b[^>]*\bviewBox="/.test(svg)) p.push("no viewBox");
  if (!/<svg\b[^>]*\bxmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(svg)) p.push("no xmlns");
  if (!/<svg\b[^>]*\brole="img"/.test(svg)) p.push('no role="img"');
  if (!/<title\b[^>]*>[^<]+<\/title>/.test(svg)) p.push("no <title>");
  if (/<text\b/.test(svg)) p.push("live <text> (outline it to paths)");
  if (/<image\b|data:image\//.test(svg)) p.push("raster image inside");
  if (/<filter\b|\bfilter=/.test(svg)) p.push("filter used");
  if (/<script\b|\son[a-z]+=/i.test(svg)) p.push("script or event handler");
  for (const m of svg.matchAll(/scale\(\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s*\)/g)) if (Math.abs(m[1]) !== Math.abs(m[2])) p.push("non-uniform scale");
  for (const m of svg.matchAll(/\sd="([^"]*)"/g)) {
    const off = (m[1].match(/-?\d*\.?\d+/g) || []).find((n) => !Number.isInteger(Number(n) * 2));
    if (off) { p.push(`coordinate ${off} is off the 0.5 grid`); break; }
  }
  return p;
}

// ---------- wordmark ----------
// shortcut: manual kerning pairs (research L3 option b), not GPOS PairPos; upgrade to GPOS formats 1-2 if wordmarks look loose.
const KERN = { AV: -70, AW: -50, AY: -70, AT: -60, LT: -70, LV: -60, LY: -70, TA: -60, Ta: -70, Te: -70, To: -70, Tr: -40, Ty: -50, VA: -70, Va: -50, Ve: -50, Vo: -50, WA: -50, Wa: -40, We: -40, Wo: -40, YA: -70, Ya: -60, Ye: -60, Yo: -70, FA: -50, PA: -50, Fo: -30, Po: -30, rv: 0 };

/** Pick the first font that covers every glyph. fonts = [{ label, buf, licence }]. */
export function chooseFont(name, fonts) {
  const chars = [...name].filter((c) => !/\s/.test(c));
  const tried = [];
  let bestMissing = chars;
  for (const f of fonts) {
    let ttf;
    try { ttf = parseTtf(f.buf); } catch (err) {
      if (err instanceof FontError) { tried.push(`${f.label} (${err.message})`); continue; }
      throw err;
    }
    const missing = [...new Set(chars.filter((c) => !ttf.has(c.codePointAt(0))))];
    tried.push(f.label);
    if (!missing.length) return { ttf, font: f, fallback: tried.length > 1, tried };
    if (missing.length < bestMissing.length) bestMissing = missing;
  }
  throw new GlyphError(name, [...new Set(bestMissing)], tried);
}

/** Lay the name out as one outlined path. capPx = cap height in SVG units. */
export function layoutWordmark(ttf, name, capPx = 48) {
  const scale = capPx / ttf.capHeight;
  const caps = name === name.toUpperCase() && /[A-Z]/.test(name);
  const tracking = (caps ? 0.03 : -0.01) * ttf.unitsPerEm; // LG9: open caps a little, close big lowercase a little
  const chars = [...name];
  const baseline = r2(ttf.ascender * scale);
  let pen = 0, d = "";
  chars.forEach((ch, i) => {
    const cp = ch.codePointAt(0);
    if (/\s/.test(ch)) { pen += ttf.has(cp) ? ttf.advance(cp) : ttf.unitsPerEm * 0.25; return; }
    d += ttf.glyph(cp, { scale, dx: pen * scale, dy: baseline });
    pen += ttf.advance(cp) + (i < chars.length - 1 ? tracking + ((KERN[ch + chars[i + 1]] || 0) * ttf.unitsPerEm) / 1000 : 0);
  });
  return { d, width: Math.ceil(pen * scale), height: Math.ceil((ttf.ascender - ttf.descender) * scale), baseline, capPx };
}

// ---------- colours ----------
const hexOk = (v) => typeof v === "string" && parseHex(v) !== null;
function pickColours(colors = {}) {
  const accent = hexOk(colors.accent) ? colors.accent : "#1f4fd6";
  const ink = hexOk(colors.ink) ? colors.ink : "#16181d";
  const surface = hexOk(colors.surface) ? colors.surface : "#ffffff";
  // Dark-mode favicon: keep the accent if it reads on a dark tab strip, else switch to the light surface.
  const dark = contrastRatio(parseHex(accent), [32, 33, 36]) >= 3 ? accent : surface;
  return { accent, ink, surface, dark };
}

function rgbaFrom(alpha, px, fg, bg) {
  const [fr, fgc, fb] = parseHex(fg);
  const out = new Uint8Array(px * px * 4);
  const bgc = bg ? parseHex(bg) : null;
  for (let i = 0; i < px * px; i++) {
    const a = Math.min(1, alpha[i]);
    if (bgc) {
      out[i * 4] = Math.round(fr * a + bgc[0] * (1 - a));
      out[i * 4 + 1] = Math.round(fgc * a + bgc[1] * (1 - a));
      out[i * 4 + 2] = Math.round(fb * a + bgc[2] * (1 - a));
      out[i * 4 + 3] = 255;
    } else {
      out[i * 4] = fr; out[i * 4 + 1] = fgc; out[i * 4 + 2] = fb; out[i * 4 + 3] = Math.round(a * 255);
    }
  }
  return out;
}

/** Mark at `art` px inside a `px` canvas (padding keeps art in the safe zone). */
function markPng(d, px, art, fg, bg) {
  const pad = (px - art) / 2, s = 100 / art;
  return encodePng(rgbaFrom(rasterize(d, [-pad * s, -pad * s, px * s], px, { fillRule: "evenodd" }), px, fg, bg), px, px);
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const svgDoc = (w, h, title, body, style = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-labelledby="t"><title id="t">${esc(title)}</title>${style}${body}</svg>\n`;
const pathEl = (d, fill, rule) => `<path d="${d}" fill="${fill}"${rule ? ` fill-rule="${rule}"` : ""}/>`;

/**
 * Build every logo file. Fonts: `fonts` ([{ label, buf, licence }], tried in order) or else `fontFiles`, then `families` via resolveFont.
 * Returns { files: [{ name, data }], report, fetched }.
 */
export async function buildLogo({ name, style = "", category = "", seed = 1, offline = false, fonts, fontFiles, families, colors = {} }) {
  if (typeof name !== "string" || !name.trim()) throw new Error("Logo needs a brand name.");
  if ([...name].length > 40) throw new Error("Brand name is over 40 characters; shorten it for a wordmark.");
  name = name.trim();
  let fetched = [], used = [], notes = [], skipped = [];
  if (!fonts) ({ fonts, fetched, used, notes, skipped } = await loadLogoFont(name, { fontFiles, families, offline }));
  const { ttf, font, fallback, tried } = chooseFont(name, fonts);
  const col = pickColours(colors);

  // L5-L8: first candidate in seed order that passes the small-size test; simpler cues come later in the list.
  const rejected = [];
  let mark = null, small = null;
  for (const c of markCandidates({ style, category, seed })) {
    const check = smallSizeCheck(c.d);
    if (check.ok) { mark = c; small = check; break; }
    rejected.push(`${c.container}+${c.cue}: ${check.problems[0]}`);
  }
  if (!mark) throw new Error(`No mark passed the 16px test. ${rejected.slice(0, 3).join("; ")}`);

  const wm = layoutWordmark(ttf, name, 48);
  const capPx = wm.capPx, markH = r2(capPx * 1.25), gap = r2(capPx * 0.75), s = markH / 100;
  const markTop = r2(wm.baseline - capPx / 2 - markH / 2);
  const horizW = Math.ceil(markH + gap + wm.width), horizH = Math.max(wm.height, Math.ceil(markTop + markH));
  const hMark = toDShift(mark.d, s, 0, markTop), hWord = shift(wm.d, markH + gap, 0);
  const stackMarkH = capPx * 2, stackW = Math.max(wm.width, Math.ceil(stackMarkH)), stackGap = r2(capPx * 0.5);
  const sMark = toDShift(mark.d, stackMarkH / 100, r2((stackW - stackMarkH) / 2), 0);
  const sWord = shift(wm.d, r2((stackW - wm.width) / 2), r2(stackMarkH + stackGap));
  const stackH = Math.ceil(stackMarkH + stackGap + wm.height);

  const title = `${name} logo`;
  const horizontal = (m, w) => svgDoc(horizW, horizH, title, pathEl(hMark, m, "evenodd") + pathEl(hWord, w));
  const iconStyle = `<style>path{fill:${col.accent}}@media (prefers-color-scheme:dark){path{fill:${col.dark}}}</style>`;
  const svgs = {
    "mark.svg": svgDoc(100, 100, `${name} mark`, pathEl(mark.d, col.accent, "evenodd")),
    "mark-black.svg": svgDoc(100, 100, `${name} mark`, pathEl(mark.d, "#000000", "evenodd")),
    "mark-white.svg": svgDoc(100, 100, `${name} mark`, pathEl(mark.d, "#ffffff", "evenodd")),
    "wordmark.svg": svgDoc(wm.width, wm.height, name, pathEl(wm.d, col.ink)),
    "lockup-horizontal.svg": horizontal(col.accent, col.ink),
    "lockup-horizontal-black.svg": horizontal("#000000", "#000000"),
    "lockup-horizontal-white.svg": horizontal("#ffffff", "#ffffff"),
    "lockup-stacked.svg": svgDoc(stackW, stackH, title, pathEl(sMark, col.accent, "evenodd") + pathEl(sWord, col.ink)),
    "icon.svg": svgDoc(100, 100, `${name} icon`, `<path d="${mark.d}" fill-rule="evenodd"/>`, iconStyle),
  };
  const lint = Object.entries(svgs).flatMap(([f, svg]) => lintLogoSvg(svg).map((p) => `${f}: ${p}`));
  if (lint.length) throw new Error(`Logo SVG hygiene failed: ${lint.join("; ")}`);

  const pngs = {
    "apple-touch-icon.png": markPng(mark.d, 180, 140, col.accent, col.surface),
    "icon-192.png": markPng(mark.d, 192, 192, col.accent, null),
    "icon-512.png": markPng(mark.d, 512, 512, col.accent, null),
    "icon-maskable-512.png": markPng(mark.d, 512, 360, col.accent, col.surface),
  };
  const ico = encodeIco([markPng(mark.d, 16, 16, col.accent, null), markPng(mark.d, 32, 32, col.accent, null)]);

  const head = [
    '<link rel="icon" href="/favicon.ico" sizes="32x32">',
    '<link rel="icon" href="/icon.svg" type="image/svg+xml">',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
    '<link rel="manifest" href="/manifest.webmanifest">',
    "<style>/* L1: a logo link needs a visible focus ring (>= 3:1 against the header). */",
    `.logo-link:focus-visible{outline:2px solid ${col.ink};outline-offset:4px;border-radius:2px}</style>`,
  ].join("\n") + "\n";
  const manifest = JSON.stringify({ icons: [
    { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ] }, null, 2) + "\n";
  const usage = usageSheet({ name, col, clear: r2(markH / 2), font: font.label });
  const licence = `# Logo font\n\nThe wordmark outlines come from ${font.label}.\nLicence: ${font.licence || "see the font's licence file"}.\nKeep this note with the logo files.\n`;

  const files = [
    ...Object.entries(svgs).map(([n, data]) => ({ name: n, data })),
    ...Object.entries(pngs).map(([n, data]) => ({ name: n, data })),
    { name: "favicon.ico", data: ico },
    { name: "head.html", data: head },
    { name: "manifest.icons.json", data: manifest },
    { name: "usage.html", data: usage },
    { name: "LICENSES.md", data: licence },
  ];
  return {
    files, fetched, used,
    report: {
      font: font.label, fallback: fallback || skipped.length > 0, tried: [...skipped, ...tried], notes, mark: { container: mark.container, cue: mark.cue, primitives: mark.primitives, curve: mark.curve, soft: mark.soft, descriptive: mark.descriptive },
      smallSize: { shapes16: small.at[16].shapes, holes16: small.at[16].holes }, rejected: rejected.length, kerning: "manual pairs", colours: col,
    },
  };
}

function toDShift(d, s, dx, dy) {
  return d.replace(/-?\d*\.?\d+/g, (() => { let k = 0; return (n) => String(r2((k++ % 2 ? dy : dx) + Number(n) * s)); })());
}
const shift = (d, dx, dy) => toDShift(d, 1, dx, dy);

function usageSheet({ name, col, clear, font }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(name)} logo usage</title>
<style>
body{font:16px/1.5 system-ui,sans-serif;color:${col.ink};background:${col.surface};margin:0;padding:2rem;max-width:60rem}
.row{display:flex;gap:2rem;align-items:center;flex-wrap:wrap;margin:1rem 0 2rem}
.dark{background:${col.ink};padding:1.5rem}
.box{outline:1px dashed currentColor;padding:${clear}px}
</style></head><body>
<h1>${esc(name)} logo</h1>
<h2>Lockups</h2>
<div class="row"><img src="lockup-horizontal.svg" alt="${esc(name)} horizontal lockup" height="48"><img src="lockup-stacked.svg" alt="${esc(name)} stacked lockup" height="96"></div>
<h2>One colour</h2>
<div class="row"><img src="lockup-horizontal-black.svg" alt="${esc(name)} logo in black" height="40"><span class="dark"><img src="lockup-horizontal-white.svg" alt="${esc(name)} logo in white" height="40"></span></div>
<h2>Clear space and minimum size</h2>
<p>Keep clear space of half the mark height on every side (dashed box). Smallest sizes: mark 16px, horizontal lockup 24px tall.</p>
<div class="row"><span class="box"><img src="mark.svg" alt="${esc(name)} mark" height="64"></span><img src="mark.svg" alt="" height="16"><img src="lockup-horizontal.svg" alt="" height="24"></div>
<h2>Do not</h2>
<p>Do not stretch, recolour outside the palette, add effects, or retype the wordmark in another font (it is set in ${esc(font)} and outlined).</p>
</body></html>
`;
}

export { FontError };

/** Fallback faces with wide Latin, Greek and Cyrillic cover, tried after the project's own type tokens. */
export const FALLBACK_FAMILIES = ["Inter", "Noto Sans"];

/**
 * Load fonts one at a time until one covers the name, so a covering first choice costs one fetch.
 * fontFiles win over families. Returns { fonts: [the covering font], fetched, notes }.
 */
export async function loadLogoFont(name, { fontFiles = [], families = FALLBACK_FAMILIES, offline = false } = {}) {
  const tried = [], notes = [], fetched = [], used = [];
  let bestMissing = null;
  const attempt = (f) => {
    try { chooseFont(name, [f]); return true; } catch (err) {
      if (err instanceof GlyphError) { if (!bestMissing || err.missing.length < bestMissing.length) bestMissing = err.missing; tried.push(f.label); return false; }
      if (err instanceof FontError) { notes.push(`${f.label}: ${err.message}`); tried.push(f.label); return false; }
      throw err;
    }
  };
  for (const file of fontFiles) {
    const f = { label: path.basename(file), buf: fs.readFileSync(file), licence: "supplied with --font-file; check its licence" };
    if (attempt(f)) return { fonts: [f], fetched, used, notes, skipped: tried };
  }
  if (!fontFiles.length) {
    const { resolveFont } = await import("./type.mjs");
    for (const family of [...new Set(families)]) {
      let r;
      try { r = await resolveFont(family, { weight: 700, format: "ttf", offline }); } catch (err) { notes.push(`${family}: ${err.message}`); tried.push(family); continue; }
      if (r.fetched) fetched.push(r.url);
      const f = { label: family, buf: Buffer.isBuffer(r.bytes) ? r.bytes : fs.readFileSync(r.file), licence: r.licence };
      if (attempt(f)) { if (r.url) used.push(r.url); return { fonts: [f], fetched, used, notes, skipped: tried }; }
    }
  }
  if (bestMissing) throw new GlyphError(name, bestMissing, tried);
  throw new Error(`No logo font could be loaded. ${notes.join(" | ") || "No font given."}`);
}
