/**
 * Design 27 — type system: pick ≤ 2 families from the shipped index, build the scale, @font-face with
 * metric-matched fallbacks, DTCG tokens, specimen and licences. Font bytes come only through fetchPinned.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fetchPinned, fetchLog, loadPins, PinError } from "./fetch-pinned.mjs";

const dataDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../data");
let index = null;
export function fontIndex() {
  return (index ||= JSON.parse(fs.readFileSync(path.join(dataDir, "font-index.json"), "utf8")));
}

export const BUDGET_BYTES = 120 * 1024; // T15
export const BLOCKLIST = /dyslexi|dyslexie|opendyslexic|sans forgetica/i; // T5
const STRICT = /^(finance|fintech|bank|banking|health|healthcare|medical|legal|law|gov|government|public|insurance)$/i; // T12

// Tone words -> persona tags used in the index (T11).
const TONE = {
  formal: "formal serious trust trusted classic editorial literary calm stable official institutional academic heritage",
  neutral: "neutral clean modern minimal simple plain clear quiet product saas utility functional",
  friendly: "friendly warm playful fun soft kind human approachable cheerful casual community",
  technical: "technical tech dev developer code precise data engineering tool scientific sharp",
  expressive: "bold loud expressive striking punchy energetic confident brutal poster rebellious",
  elegant: "elegant luxury refined premium graceful fashion beauty boutique sophisticated",
};

const FALLBACKS = {
  sans: { local: ["Arial", "Liberation Sans"], generic: "sans-serif", m: { upm: 2048, asc: 1854, desc: -434, gap: 67, xh: 1062, avgw: 904 } },
  serif: { local: ["Times New Roman", "Liberation Serif"], generic: "serif", m: { upm: 2048, asc: 1825, desc: -443, gap: 87, xh: 916, avgw: 821 } },
  mono: { local: ["Courier New", "Liberation Mono"], generic: "monospace", m: { upm: 2048, asc: 1705, desc: -615, gap: 0, xh: 866, avgw: 1229 } },
};
const fallbackFor = (cls) => FALLBACKS[cls === "serif" || cls === "mono" ? cls : "sans"];

export function personaFromTone(words = "") {
  const ws = String(Array.isArray(words) ? words.join(" ") : words).toLowerCase().split(/[^a-z]+/).filter(Boolean);
  return new Set(Object.keys(TONE).filter((t) => ws.some((w) => t === w || TONE[t].split(" ").includes(w))));
}

function rng(seed) {
  let a = crypto.createHash("sha256").update(String(seed)).digest().readUInt32LE(0);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const r3 = (n) => Math.round(n * 1000) / 1000;
const pct = (n) => `${(Math.round(n * 10000) / 100).toFixed(2)}%`;

const canBody = (f) => (f.class === "sans" || f.class === "serif") && f.weights.includes(400) && (f.weights.includes(600) || f.weights.includes(700));

function pick(cands, score, rand) {
  if (!cands.length) return null;
  const best = Math.max(...cands.map(score));
  const top = cands.filter((c) => score(c) === best);
  return top[Math.floor(rand() * top.length)];
}

function findFamily(name) {
  if (BLOCKLIST.test(name)) throw new Error(`${name} is a "dyslexia font"; Design 27 never ships one (T5). Offer the reading mode instead.`);
  const f = fontIndex().families.find((x) => x.family.toLowerCase() === String(name).trim().toLowerCase());
  if (!f) throw new Error(`${name} is not in the pinned font index (data/font-index.json), so it cannot be fetched safely.`);
  return f;
}

/** Manifest entries for a family: woff2 files covering the weights, or the logo TTF. */
function filesFor(family, format, weights) {
  const all = [...loadPins()].filter(([, p]) => p.family === family && p.format === format).map(([url, p]) => ({ url, ...p }));
  const covers = (p, w) => (p.weight.includes("..") ? (([a, b]) => w >= a && w <= b)(p.weight.split("..").map(Number)) : Number(p.weight) === w);
  return [...new Set(weights.map((w) => all.find((p) => covers(p, w)) || null))];
}

/** Fetch one pinned font file. Resolves { file, bytes, licence, url, sha256, fetched }. */
export async function resolveFont(family, { weight = 400, format = "woff2", offline = false, cacheDir } = {}) {
  const f = findFamily(family);
  let [p] = filesFor(f.family, format, [weight]);
  if (!p && format === "ttf") [p] = filesFor(f.family, "ttf", [700, 600, 400]).filter(Boolean); // one TTF per family
  if (!p) throw new PinError(`${f.family} has no pinned ${format} file for weight ${weight}`, "");
  const before = fetchLog.length;
  const bytes = await fetchPinned(p.url, { offline, ...(cacheDir ? { cacheDir } : {}) });
  const magic = bytes.length >= 4 ? bytes.readUInt32BE(0) : 0;
  if (format === "woff2" ? magic !== 0x774f4632 : magic !== 0x00010000) throw new PinError(`${p.url} is not a ${format} file`, p.url);
  const ext = format === "woff2" ? "woff2" : "ttf";
  return { file: `${slug(f.family)}-${p.weight.replace("..", "-")}.${ext}`, bytes, licence: p.licence, url: p.url, sha256: p.sha256, fetched: fetchLog.length > before };
}

/** Choose display + body families. keep = [display, body] or [one family for both]. */
export function chooseFamilies({ tone = "", category = "", keep = [], seed = "d27" } = {}) {
  const rand = rng(`type:${seed}`);
  const want = personaFromTone(tone);
  const strict = STRICT.test(String(category).trim());
  const notes = [];
  if (keep.length) {
    const fams = keep.slice(0, 2).map(findFamily);
    const body = fams[fams.length - 1];
    if (!canBody(body)) throw new Error(`${body.family} cannot be the body face: body needs an upright sans or serif with 400 and 600/700 (T9).`);
    return { display: fams[0], body, notes: keep.length > 2 ? ["kept only the first 2 families (T13)"] : notes };
  }
  const fams = fontIndex().families.filter((f) => !BLOCKLIST.test(f.family));
  const bodyWant = new Set([...want].filter((t) => t !== "expressive" && t !== "elegant"));
  if (strict) bodyWant.add("formal");
  if (!bodyWant.size) bodyWant.add("neutral");
  const overlap = (f, set) => f.persona.filter((t) => set.has(t)).length;
  const body = pick(fams.filter(canBody), (f) => overlap(f, bodyWant) * 2 + (f.variable ? 1 : 0), rand);
  const displayWant = want.size ? want : bodyWant;
  const display = pick(
    fams.filter((f) => f !== body && body.woff2Bytes + f.woff2Bytes <= BUDGET_BYTES && !(strict && (f.class === "hand" || f.class === "mono"))
      && (f.class !== "mono" || displayWant.has("technical")) && (f.class !== "hand" || displayWant.has("friendly") || displayWant.has("elegant"))),
    (f) => overlap(f, displayWant) * 2 + (f.class !== body.class ? 1 : 0),
    rand,
  ) || body;
  if (display === body) notes.push("one family for display and body (budget or index limit)");
  return { display, body, notes };
}

/** Build the type system. Pure: no network, no writes. `files` lists the font files the command must fetch. */
export function buildType({ tone = "", category = "", keep = [], seed = "d27" } = {}) {
  const { display, body, notes } = chooseFamilies({ tone, category, keep, seed });
  const rand = rng(`scale:${seed}`);
  const ratio = [1.125, 1.2, 1.25, 1.333][Math.floor(rand() * 4)]; // a variety variable, not a readability claim
  const base = [1, 1.0625, 1.125][Math.floor(rand() * 3)]; // T7: body ≥ 1rem
  const leading = [1.5, 1.55, 1.6][Math.floor(rand() * 3)]; // T1
  const measure = [60, 65, 70][Math.floor(rand() * 3)]; // T8 default band
  const strongW = body.weights.includes(600) ? 600 : 700;
  const displayW = display.weights.includes(700) ? 700 : Math.max(...display.weights);

  const need = new Map(); // url -> { family, weight, path }
  const faces = [];
  for (const [fam, weights] of [[body, [400, strongW]], [display, [displayW]]]) {
    for (const p of filesFor(fam.family, "woff2", weights)) {
      if (!p || need.has(p.url)) continue;
      const file = `fonts/${slug(fam.family)}-${p.weight.replace("..", "-")}.woff2`;
      need.set(p.url, { family: fam.family, weight: p.weight, path: file, bytes: p.bytes, licence: p.licence, url: p.url });
      faces.push(`@font-face {\n  font-family: "${fam.family}";\n  font-style: normal;\n  font-weight: ${p.weight.replace("..", " ")};\n  font-display: swap;\n  src: url("${file}") format("woff2");\n  unicode-range: ${fam.range || fontIndex().latinRange};\n}`);
    }
  }
  if (need.size === 0) throw new Error("no pinned woff2 files for the chosen families");

  // T18: a local face resized so its x-height (mono: advance) matches the web font, so the swap moves text less.
  const fb = (fam) => {
    const L = fallbackFor(fam.class), m = fam.metrics;
    const sa = fam.class !== "mono" && m.xh > 0 ? (m.xh / m.upm) / (L.m.xh / L.m.upm) : (m.avgw / m.upm) / (L.m.avgw / L.m.upm);
    return `@font-face {\n  font-family: "${fam.family} Fallback";\n  src: ${L.local.map((n) => `local("${n}")`).join(", ")};\n  size-adjust: ${pct(sa)};\n  ascent-override: ${pct(m.asc / m.upm / sa)};\n  descent-override: ${pct(Math.abs(m.desc) / m.upm / sa)};\n  line-gap-override: ${pct(m.gap / m.upm / sa)};\n}`;
  };
  const stack = (fam) => [`"${fam.family}"`, `"${fam.family} Fallback"`, fallbackFor(fam.class).generic].join(", ");
  const fams = [...new Set([display, body])];

  // Steps -1..5. From step 2 up the size is fluid between 20rem and 80rem viewports, max ≤ 2.5× min (W5).
  const steps = ["sm", "base", "md", "lg", "xl", "2xl", "display"];
  const size = {}, sizeTokens = {};
  steps.forEach((name, i) => {
    const max = r3(base * ratio ** (i - 1));
    if (i < 3) { size[name] = `${max}rem`; sizeTokens[name] = { $type: "dimension", $value: { value: max, unit: "rem" } }; return; }
    const min = r3(Math.max(base * ratio, max * 0.72));
    const slope = (max - min) / 60;
    const fluid = `clamp(${min}rem, ${r3(min - 20 * slope)}rem + ${r3(slope * 100)}vw, ${max}rem)`;
    size[name] = fluid;
    sizeTokens[name] = { $type: "dimension", $value: { value: max, unit: "rem" }, $extensions: { "design27.fluid": fluid } };
  });
  const paragraph = `${leading}em`; // WCAG 1.4.8: paragraph gap (one blank line) ≥ 1.5× the line gap

  const css = `/* Design 27 type. Display: ${display.family} (${display.licence}). Body: ${body.family} (${body.licence}). Seed ${seed}, ratio ${ratio}. */
${faces.join("\n")}
${fams.map(fb).join("\n")}
:root {
  --font-display: ${stack(display)};
  --font-body: ${stack(body)};
  --font-mono: ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace;
  --font-weight-body: 400;
  --font-weight-strong: ${strongW};
  --font-weight-display: ${displayW};
${steps.map((s) => `  --text-${s}: ${size[s]};`).join("\n")}
  --leading-body: ${leading};
  --leading-heading: 1.15;
  --measure: ${measure}ch;
  --space-paragraph: ${paragraph};
  --tracking-display: -0.015em;
  --tracking-caps: 0.06em;
}
body { font-family: var(--font-body); font-size: var(--text-base); font-weight: var(--font-weight-body); line-height: var(--leading-body); }
h1, h2, h3, h4 { font-family: var(--font-display); font-weight: var(--font-weight-display); line-height: var(--leading-heading); text-wrap: balance; }
h1 { font-size: var(--text-display); letter-spacing: var(--tracking-display); }
h2 { font-size: var(--text-2xl); letter-spacing: var(--tracking-display); }
h3 { font-size: var(--text-xl); }
h4 { font-size: var(--text-lg); }
p, li, dd, blockquote { max-inline-size: var(--measure); text-wrap: pretty; }
p { margin-block: 0 var(--space-paragraph); }
small, .text-sm { font-size: var(--text-sm); letter-spacing: 0.01em; }
.caps { text-transform: uppercase; letter-spacing: var(--tracking-caps); }
strong, b { font-weight: var(--font-weight-strong); }
code, kbd, pre, samp { font-family: var(--font-mono); }
/* Opt-in reading mode (T5, T21): larger, wider-spaced, plain system face. Turn on with <html data-reading="on">. */
:root[data-reading="on"] { --font-body: system-ui, ${fallbackFor(body.class).generic}; --text-base: max(1.125rem, ${base}rem); }
:root[data-reading="on"] body { letter-spacing: 0.06em; word-spacing: 0.16em; line-height: 1.6; }
`;

  const files = [...need.values()];
  const preload = files.filter((f) => f.weight === "400" || f.weight.includes("..") || f.family === display.family).slice(0, 2); // T17
  const head = preload.map((f) => `<link rel="preload" href="${f.path}" as="font" type="font/woff2" crossorigin>`).join("\n")
    + `\n<link rel="stylesheet" href="type.css">\n<!-- Paths are relative to .design27/; adjust them to where you serve the files. -->\n`;

  const tokens = {
    font: {
      family: {
        display: { $type: "fontFamily", $value: [display.family, `${display.family} Fallback`, fallbackFor(display.class).generic] },
        body: { $type: "fontFamily", $value: [body.family, `${body.family} Fallback`, fallbackFor(body.class).generic] },
        mono: { $type: "fontFamily", $value: ["ui-monospace", "Menlo", "Consolas", "monospace"] },
      },
      weight: {
        body: { $type: "fontWeight", $value: 400 },
        strong: { $type: "fontWeight", $value: strongW },
        display: { $type: "fontWeight", $value: displayW },
      },
      size: sizeTokens,
      lineHeight: { body: { $type: "number", $value: leading }, heading: { $type: "number", $value: 1.15 } },
      $extensions: { design27: { seed: String(seed), ratio, measure: `${measure}ch`, paragraph, trackingDisplay: "-0.015em", trackingCaps: "0.06em", readingMode: 'html[data-reading="on"]' } },
    },
  };

  const info = (fam) => `## ${fam.family}\n\n- Licence: ${fam.licence}\n- ${fam.copyright || "Copyright: see the font's name table."}\n- Source: ${files.filter((f) => f.family === fam.family).map((f) => f.url).join(", ")}\n- Served by Google Fonts and pinned by SHA-256 in Design 27's data/manifest/fonts.json. Keep this file next to the fonts.\n`;
  const licenses = `# Font licences\n\n${fams.map(info).join("\n")}`;

  const sample = "Sphinx of black quartz, judge my vow.";
  const specimen = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Type specimen</title><link rel="stylesheet" href="type.css">
<style>body{margin:2rem auto;padding:0 1rem;max-inline-size:60rem}.row{display:grid;grid-template-columns:6rem 1fr;gap:1rem;align-items:baseline;border-top:1px solid #8884;padding:.75rem 0}.k{font:0.875rem/1.4 system-ui,sans-serif;opacity:.7}</style>
</head><body>
<h1>${display.family} and ${body.family}</h1>
<p>Ratio ${ratio}, base ${base}rem, body line-height ${leading}, measure ${measure}ch, seed ${seed}.</p>
${steps.slice().reverse().map((s) => `<div class="row"><span class="k">${s}</span><span style="font-size:var(--text-${s});font-family:var(--font-${s === "base" || s === "sm" ? "body" : "display"})">${sample}</span></div>`).join("\n")}
<h2>Web font over its fallback</h2>
${fams.map((f) => `<div class="row"><span class="k">${f.family}</span><span style="position:relative;font-size:2rem"><span style="font-family:'${f.family}'">${sample}</span><span aria-hidden="true" style="position:absolute;inset:0;font-family:'${f.family} Fallback';opacity:.35">${sample}</span></span></div>`).join("\n")}
<p>${sample} Body text sits at the base size with the body line-height and the measure above, so this paragraph shows the real reading shape.</p>
</body></html>
`;

  return {
    tokens, css, files, head, licenses, specimen,
    report: { display: display.family, body: body.family, families: fams.length, ratio, base, leading, measure, seed: String(seed), fontBytes: files.reduce((s, f) => s + f.bytes, 0), notes },
  };
}

/** Hard gates on generated or user type CSS (grade A, measurable offline): T1, T3, W5, T5. */
export function lintType(css) {
  const findings = [];
  const add = (rule, ok, detail) => findings.push({ rule, ok, detail });
  const decls = (prop) => [...css.matchAll(new RegExp(`(?:^|[;{\\s])${prop}\\s*:\\s*([^;}]+)`, "gi"))].map((m) => m[1].trim());
  const varVal = (name) => (css.match(new RegExp(`--${name}\\s*:\\s*([^;]+);`)) || [])[1]?.trim();

  const bodyRule = (css.match(/(?:^|})\s*body\s*{([^}]*)}/) || [])[1] || "";
  let lh = (bodyRule.match(/line-height\s*:\s*([^;]+)/) || [])[1]?.trim();
  if (lh && /^var\(--([\w-]+)\)$/.test(lh)) lh = varVal(lh.match(/^var\(--([\w-]+)\)$/)[1]);
  add("T1", lh != null && /^\d*\.?\d+$/.test(lh) && Number(lh) >= 1.5, `body line-height ${lh ?? "missing"} (unitless, ≥ 1.5)`);
  const measures = [...decls("max-inline-size"), ...decls("max-width"), ...(varVal("measure") ? [varVal("measure")] : [])].filter((v) => /ch\b/.test(v));
  const wide = measures.filter((v) => parseFloat(v) > 80);
  add("T1", measures.length > 0 && wide.length === 0, `text measure ${measures.join(", ") || "missing"} (≤ 80ch)`);

  const sizes = [...decls("font-size"), ...[...css.matchAll(/--text-[\w-]+\s*:\s*([^;]+);/g)].map((m) => m[1].trim())];
  const px = sizes.filter((v) => /\d(px|pt)\b/.test(v));
  add("T3", px.length === 0, px.length ? `fixed font sizes: ${px.join(", ")}` : "font sizes in rem/em");
  const clamps = sizes.flatMap((v) => [...v.matchAll(/clamp\(([^,]+),([^,]+),([^)]+(?:\([^)]*\))?[^)]*)\)/g)]);
  const noRem = clamps.filter((c) => !/rem/.test(c[1]) || !/rem/.test(c[2]));
  add("T3", noRem.length === 0, noRem.length ? `clamp() without a rem term in min/preferred: ${noRem.map((c) => c[0]).join(", ")}` : `${clamps.length} clamp() with rem terms`);
  const vwOnly = sizes.filter((v) => /^-?[\d.]+v(w|h|min|max)$/.test(v));
  const ratioBad = clamps.filter((c) => /rem/.test(c[1]) && /rem/.test(c[3]) && parseFloat(c[3]) > 2.5 * parseFloat(c[1]));
  add("W5", vwOnly.length === 0 && ratioBad.length === 0,
    [vwOnly.length && `viewport-only font sizes: ${vwOnly.join(", ")}`, ratioBad.length && `clamp max > 2.5× min: ${ratioBad.map((c) => c[0]).join(", ")}`].filter(Boolean).join("; ") || "fluid sizes bounded");

  const families = [...decls("font-family"), ...[...css.matchAll(/--font-[\w-]+\s*:\s*([^;]+);/g)].map((m) => m[1])];
  const bad = families.filter((v) => BLOCKLIST.test(v));
  add("T5", bad.length === 0, bad.length ? `"dyslexia font" in use: ${bad.join(", ")}` : "no blocklisted faces");
  return findings;
}
