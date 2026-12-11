/**
 * Design 27 figures (Node side): the Cutfold catalogue, figure choice from a brief, the palette-to-theme
 * contrast gate (A8), the per-figure checks, and the contact sheet.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath, pathToFileURL } from "node:url";
import { renderSvg, setup } from "../../figures/core/engine.js";
import { VERBS } from "../../figures/core/verbs.js";
import { LIGHT, DARK, baseCss } from "../../figures/core/theme.js";
import { contrastRatio, parseHex } from "./color-math.mjs";

export const FIGURES_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "figures");
export const BUDGET = { core: 7 * 1024, figure: 2.5 * 1024, all: 60 * 1024 };
export const brotliSize = (text) => zlib.brotliCompressSync(Buffer.from(String(text))).length;

/** Every figure in figures/catalog/*.js, by name. A new file there is picked up with no registry edit. */
const CATALOG = new Map();
for (const f of fs.readdirSync(path.join(FIGURES_DIR, "catalog")).filter((n) => n.endsWith(".js")).sort()) {
  const file = path.join(FIGURES_DIR, "catalog", f);
  const figure = (await import(pathToFileURL(file).href)).default;
  CATALOG.set(figure?.name || f, { figure, file });
}
export const listFigures = () => [...CATALOG.values()].map((e) => e.figure);
export const getFigure = (name) => CATALOG.get(name)?.figure || null;
export const figureFile = (name) => CATALOG.get(name)?.file || null;

const words = (text) => (String(text).toLowerCase().match(/[a-z]+/g) || []).map((w) => (w.length > 3 ? w.replace(/s$/, "") : w));
const hash = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };

/** Best figure for a brief: most domain words shared with the brief's text fields; a stable hash breaks ties. */
export function pickFigure(brief = {}) {
  const text = Object.values(brief && typeof brief === "object" ? brief : {}).filter((v) => typeof v === "string").join(" ");
  const have = new Set(words(text));
  const scored = listFigures().map((f) => ({ name: f.name, score: words(f.domain).filter((w) => have.has(w)).length }));
  const top = Math.max(...scored.map((s) => s.score));
  const pool = scored.filter((s) => s.score === top);
  return pool[hash(text) % pool.length].name;
}

/**
 * The n best figures for a brief, best domain match first (rank 1 is pickFigure's choice). Each tie group starts at
 * hash(text) and wraps, so the order is stable per brief and the n names are always distinct.
 */
export function rankFigures(brief = {}, n = 3) {
  const text = Object.values(brief && typeof brief === "object" ? brief : {}).filter((v) => typeof v === "string").join(" ");
  const have = new Set(words(text));
  const groups = new Map();
  for (const f of listFigures()) {
    const score = words(f.domain).filter((w) => have.has(w)).length;
    groups.set(score, [...(groups.get(score) || []), f.name]);
  }
  const out = [];
  for (const score of [...groups.keys()].sort((a, b) => b - a)) {
    const pool = groups.get(score), start = hash(text) % pool.length;
    out.push(...pool.slice(start), ...pool.slice(0, start));
  }
  return out.slice(0, Math.max(0, n));
}

// Palette role behind each Cutfold tone (palette tokens: color.light.*, color.dark.*).
export const TONE_ROLES = { ground: "border", paper: "raised", shadow: "border-strong", ink: "text", accent: "accent" };
// A8: informative parts and the focus ring need >= 3:1 against what they sit on.
export const GATE_PAIRS = [["ink", "paper"], ["accent", "paper"], ["ink", "page"], ["shadow", "page"]];
const PAGE = { light: "#f4f7fb", dark: "#0e0f12" };
const isHex = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

/** Theme from palette tokens (or the defaults) plus the A8 gate. ok=false means: show the figure as decorative. */
export function themeFromTokens(tokens = {}) {
  const out = { light: { ...LIGHT }, dark: { ...DARK }, source: tokens?.color ? "palette" : "default", pairs: [] };
  for (const mode of ["light", "dark"]) {
    const g = tokens?.color?.[mode] || {};
    for (const [tone, role] of Object.entries(TONE_ROLES)) if (isHex(g[role]?.$value)) out[mode][tone] = g[role].$value;
    const t = { ...out[mode], page: isHex(g.bg?.$value) ? g.bg.$value : PAGE[mode] };
    for (const [a, b] of GATE_PAIRS) {
      const ratio = contrastRatio(parseHex(t[a]), parseHex(t[b]));
      out.pairs.push({ mode, pair: `${a}/${b}`, ratio: +ratio.toFixed(2), ok: ratio >= 3 });
    }
  }
  out.ok = out.pairs.every((p) => p.ok);
  return out;
}

const NO_WIREFRAME = /\bstroke\b|fill="none"|<(line|polyline|text|image|foreignObject|script)\b/i;
const SHAPES = /<(rect|circle|ellipse|path|polygon)\b/g;

/**
 * Check one figure module against the kit contract and the hard rules.
 * Returns { problems: [{ rule, message }], warnings, bytes }. source = the module's file text (for the size budget).
 */
export function validateFigure(figure, source = "") {
  const problems = [], warnings = [];
  const fail = (rule, message) => problems.push({ rule, message });
  if (!figure || typeof figure !== "object") return { problems: [{ rule: "FIG-SHAPE", message: "no default export" }], warnings, bytes: 0 };
  if (!/^[a-z][a-z0-9-]*$/.test(figure.name || "")) fail("FIG-SHAPE", "name must be lowercase kebab-case");
  for (const k of ["domain", "concept"]) if (typeof figure[k] !== "string" || !figure[k].trim()) fail("FIG-SHAPE", `${k} must be a non-empty string`);
  if (!VERBS[figure.verb]) fail("FIG-SHAPE", `verb must be one of ${Object.keys(VERBS).join(", ")}`);
  const vb = String(figure.viewBox || "").split(/\s+/).map(Number);
  if (!(vb[0] === 0 && vb[1] === 0 && ((vb[2] === 480 && vb[3] === 320) || (vb[2] > 0 && vb[2] === vb[3])))) fail("FIG-SHAPE", 'viewBox must be "0 0 480 320" (3:2) or square');
  if (typeof figure.build !== "function") fail("FIG-SHAPE", "build(kit, opts) must be a function");
  if (!/variable\s*=\s*\S/.test(figure.concept || "")) fail("A4", 'concept must say "variable = <what it shows about the product>"');
  const bytes = source ? brotliSize(source) : 0;
  if (bytes > BUDGET.figure) fail("FIG-SIZE", `${bytes} B brotli, over the ${BUDGET.figure} B budget`);
  if (problems.some((p) => p.rule === "FIG-SHAPE")) return { problems, warnings, bytes };

  try {
    const { spec, state, paint } = setup(figure);
    if (!(spec.rest >= 0 && spec.rest <= 1) || typeof spec.draw !== "function" || typeof spec.readout !== "function")
      fail("FIG-SHAPE", "build() must return { rest (0..1), draw(s), readout(s) }");
    else if (VERBS[figure.verb].discrete && !(spec.count >= 2)) fail("FIG-SHAPE", `${figure.verb} needs count >= 2`);
    else {
      for (const v of [0, spec.rest, 1]) {
        const markup = paint(state(v));
        if (NO_WIREFRAME.test(markup)) { fail("FIG-STYLE", `markup at v=${v} uses strokes, unfilled shapes, text or images; Cutfold is solid fills only`); break; }
        const parts = (markup.replace(/<g class="cf-sh"[^>]*>.*?<\/g>/g, "").match(SHAPES) || []).length;
        if (parts > 40) { warnings.push({ rule: "A19", message: `${parts} parts at v=${v}; the default cap is 40 (heuristic)` }); break; }
      }
      const deco = renderSvg(figure, { mode: "decorative", bare: true }), info = renderSvg(figure, { bare: true });
      const root = (svg) => svg.slice(0, svg.indexOf(">"));
      if (!/aria-hidden="true"/.test(root(deco)) || /role=|tabindex/.test(root(deco))) fail("A9", "decorative render must be aria-hidden with no role or focus");
      if (!/role="img" aria-label="[^"]+"/.test(root(info)) || /aria-hidden/.test(root(info))) fail("A9", "informative render must have a role and an aria-label");
    }
  } catch (err) {
    fail("FIG-SHAPE", `build or draw threw: ${err.message}`);
  }
  return { problems, warnings, bytes };
}

/** Brotli bytes of the shared core (figures/core/*.js). */
export function coreBytes() {
  const dir = path.join(FIGURES_DIR, "core");
  return brotliSize(fs.readdirSync(dir).filter((f) => f.endsWith(".js")).sort().map((f) => fs.readFileSync(path.join(dir, f), "utf8")).join("\n"));
}

const escHtml = (s) => String(s).replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);

/** One HTML page: rest, answer, 160 px, grayscale, reduced motion, light, dark, keyboard focus. */
export function contactSheet(figure, theme = themeFromTokens(), mode = "informative") {
  const { spec } = setup(figure);
  const answer = spec.answer ?? 1;
  const cell = (label, svgOpts, box = "") => `<figure style="${box}"><div class="frame">${renderSvg(figure, { mode, bare: true, theme: theme.light, ...svgOpts })}</div><figcaption>${escHtml(label)}</figcaption></figure>`;
  const cells = [
    cell("rest", {}),
    cell("answer", { value: answer }),
    cell("160 px", {}, "width:160px"),
    cell("grayscale", { value: answer }, "filter:grayscale(1)"),
    cell("reduced motion (lands in one frame)", { value: answer }),
    cell("light", { value: answer }),
    cell("dark", { value: answer, theme: theme.dark }, `background:${PAGE.dark};color:#e5e8ee`),
    cell("keyboard focus", { value: answer }, `outline:2px solid ${theme.light.ink};outline-offset:2px`),
  ];
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(figure.name)} contact sheet</title>
<style>${baseCss()}body{font:14px/1.4 system-ui,sans-serif;margin:24px;background:${PAGE.light};color:#1b1d22}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px;align-items:start}figure{margin:0;padding:8px;border-radius:8px}figcaption{margin-top:4px}</style>
<h1>${escHtml(figure.name)}</h1><p>${escHtml(figure.concept)}</p><p>Verb: ${escHtml(figure.verb)}. Mode: ${escHtml(mode)}. Contrast gate: ${theme.ok ? "pass" : "fail"} (${theme.pairs.map((p) => `${p.mode} ${p.pair} ${p.ratio}`).join(", ")}).</p>
<main>${cells.join("")}</main></html>
`;
}
