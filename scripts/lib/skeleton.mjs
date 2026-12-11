/**
 * Design 27 page skeleton: a category-typical layout (research N8, §3 "keep typical") with every generated part wired in,
 * plus the surface genome (§3 "make novel") that variants vary. Pure functions except collectParts, which reads .design27/.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { designDir } from "./project.mjs";

/** Core objects and the region each must sit in, per category (N8: >= 5 of 6 in place). */
export const CORE = {
  landing: { logo: "header-start", nav: "header", account: "header-end", cta: "header-end", "hero-cta": "hero", legal: "footer" },
  shop: { logo: "header-start", nav: "header", search: "header-end", account: "header-end", cart: "header-end", legal: "footer" },
  docs: { logo: "header-start", search: "header-end", cta: "header-end", nav: "sidebar", toc: "aside", legal: "footer" },
  portfolio: { logo: "header-start", nav: "header-end", cta: "header-end", "hero-cta": "hero", contact: "footer", legal: "footer" },
  app: { logo: "header-start", search: "header", account: "header-end", nav: "sidebar", action: "main-head", legal: "footer" },
  news: { logo: "header-start", nav: "header", search: "header-end", account: "header-end", lead: "main", legal: "footer" },
};

const ALIASES = {
  saas: "landing", product: "landing", startup: "landing", marketing: "landing", fintech: "landing", pitch: "landing",
  store: "shop", ecommerce: "shop", "e-commerce": "shop", retail: "shop", commerce: "shop",
  documentation: "docs", guide: "docs", reference: "docs", "developer-tools": "docs", devtools: "docs",
  studio: "portfolio", agency: "portfolio", personal: "portfolio", stage: "portfolio",
  dashboard: "app", desk: "app", tool: "app", admin: "app",
  blog: "news", editorial: "news", magazine: "news", journal: "news", media: "news",
};

/** Map a brief category to a skeleton key. Unknown words fall back to landing and say so. */
export function resolveCategory(category) {
  const word = String(category || "").toLowerCase().trim();
  if (Object.hasOwn(CORE, word)) return { key: word, fallback: false };
  if (Object.hasOwn(ALIASES, word)) return { key: ALIASES[word], fallback: false };
  return { key: "landing", fallback: Boolean(word) };
}

/** Surface genes. Each changes how the page looks, never where the core objects sit, and never a colour pair. */
export const GENES = {
  radius: [0, 4, 10, 18],
  ratio: [1.125, 1.2, 1.25, 1.333],
  density: ["compact", "regular", "airy"],
  hero: ["split", "centered", "offset"],
  heroFill: ["bg", "surface", "accent"],
  rule: [0, 1, 2],
};

export function genesDiffer(a, b) {
  return Object.keys(GENES).filter((k) => a?.[k] !== b?.[k]).length;
}

function rng(seed) {
  let s = crypto.createHash("sha256").update(String(seed)).digest().readUInt32LE(0);
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * `count` genomes that differ from each other in >= 2 genes and pass `isNovel` (the history check, A16).
 * Same seed + same history = same genomes.
 */
export function pickGenomes({ seed = "d27", count = 1, isNovel = () => true } = {}) {
  const rand = rng(seed);
  const out = [];
  for (let tries = 0; out.length < count && tries < 2000; tries++) {
    const g = Object.fromEntries(Object.entries(GENES).map(([k, opts]) => [k, opts[Math.floor(rand() * opts.length)]]));
    if (out.every((o) => genesDiffer(o, g) >= 2) && isNovel(g)) out.push(g);
  }
  if (out.length < count) throw new Error(`Could not find ${count} genomes that differ by 2 genes from each other and the last builds.`);
  return out;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const slot = (name, hint) => `<!-- d27:write ${name}: ${hint} -->`;

function genomeCss(g) {
  const space = { compact: 0.75, regular: 1, airy: 1.375 }[g.density] ?? 1;
  // Fluid heading: max/min <= 1.6, well inside the W5 cap of 2.5x; never vw alone.
  const fluid = (n) => {
    const max = +(g.ratio ** n).toFixed(3);
    const min = Math.max(1, +(max / 1.6).toFixed(3));
    return `clamp(${min}rem, ${min}rem + ${((max - min) * 1.2).toFixed(2)}vw, ${max}rem)`;
  };
  return `:root { --g-radius: ${g.radius / 16}rem; --g-space: ${space}rem; --g-rule: ${g.rule}px; --g-h1: ${fluid(6)}; --g-h2: ${fluid(3)}; --g-h3: ${fluid(2)}; }`;
}

const BASE_CSS = `
*, *::before, *::after { box-sizing: border-box; }
body { margin: 0; background: var(--d27-bg, Canvas); color: var(--d27-text, CanvasText); font-family: var(--font-body, system-ui, sans-serif); line-height: 1.5; }
h1, h2, h3 { font-family: var(--font-display, var(--font-body, system-ui, sans-serif)); line-height: 1.15; margin: 0 0 calc(var(--g-space) * 0.75); text-wrap: balance; }
h1 { font-size: var(--g-h1); } h2 { font-size: var(--g-h2); } h3 { font-size: var(--g-h3); }
p { max-inline-size: 65ch; margin: 0 0 var(--g-space); }
a { color: var(--d27-link, LinkText); }
a:focus-visible, button:focus-visible, input:focus-visible { outline: 2px solid var(--d27-focus, Highlight); outline-offset: 2px; }
img, svg { max-inline-size: 100%; block-size: auto; }
.vh { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.d27-skip { position: absolute; inset-inline-start: 0.5rem; inset-block-start: -5rem; min-block-size: 44px; padding: 0.625rem 1rem; background: var(--d27-surface, Canvas); color: var(--d27-text, CanvasText); z-index: 10; }
.d27-skip:focus { inset-block-start: 0.5rem; }
.d27-wrap { max-inline-size: 76rem; margin-inline: auto; padding-inline: calc(var(--g-space) * 1.5); }
[data-d27-region="header"] { border-block-end: var(--g-rule) solid var(--d27-border, GrayText); }
[data-d27-region="header"] > .d27-wrap { display: flex; flex-wrap: wrap; align-items: center; gap: var(--g-space); min-block-size: 4rem; }
[data-d27-region="header-start"] { margin-inline-end: auto; display: flex; align-items: center; gap: var(--g-space); }
[data-d27-region="header-end"] { display: flex; align-items: center; gap: var(--g-space); }
nav ul { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: var(--g-space); }
.d27-logo { display: inline-flex; align-items: center; gap: 0.5rem; font-weight: 700; color: inherit; text-decoration: none; min-block-size: 24px; }
.d27-cta { display: inline-flex; align-items: center; min-block-size: 44px; padding-inline: calc(var(--g-space) * 1.25); border-radius: var(--g-radius); background: var(--d27-accent, ButtonFace); color: var(--d27-on-accent, ButtonText); font-weight: 600; text-decoration: none; }
.d27-icon-link { display: inline-flex; align-items: center; gap: 0.375rem; min-block-size: 24px; color: inherit; }
.d27-icon-link svg, [role="search"] svg { inline-size: 1.25rem; block-size: 1.25rem; }
[role="search"] { display: flex; align-items: center; gap: 0.25rem; }
[role="search"] input { min-block-size: 44px; padding-inline: 0.75rem; border: 1px solid var(--d27-border-strong, GrayText); border-radius: var(--g-radius); font: inherit; background: var(--d27-surface, Field); color: inherit; }
[role="search"] button { min-block-size: 44px; min-inline-size: 44px; border: 0; border-radius: var(--g-radius); background: transparent; color: inherit; }
section { padding-block: calc(var(--g-space) * 4); }
.d27-hero { padding-block: calc(var(--g-space) * 5); }
[data-hero-fill="surface"] .d27-hero { background: var(--d27-surface, Canvas); }
[data-hero-fill="accent"] .d27-hero { background: var(--d27-accent, Canvas); color: var(--d27-on-accent, CanvasText); }
[data-hero-fill="accent"] .d27-hero .d27-cta { background: var(--d27-on-accent, ButtonText); color: var(--d27-accent, ButtonFace); }
.d27-hero > .d27-wrap { display: grid; gap: calc(var(--g-space) * 2); align-items: center; }
[data-hero="split"] .d27-hero > .d27-wrap { grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); }
[data-hero="centered"] .d27-hero > .d27-wrap { justify-items: center; text-align: center; }
[data-hero="offset"] .d27-hero > .d27-wrap { grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr)); }
[data-hero="offset"] .d27-hero figure { order: -1; }
figure { margin: 0; }
.d27-break { display: grid; justify-items: center; padding-block: calc(var(--g-space) * 2); }
.d27-break figure { max-inline-size: 20rem; }
.d27-grid { display: grid; gap: calc(var(--g-space) * 1.5); grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); }
.d27-card { padding: calc(var(--g-space) * 1.25); border: var(--g-rule) solid var(--d27-border, GrayText); border-radius: var(--g-radius); background: var(--d27-surface, Canvas); }
.d27-shell { display: grid; gap: calc(var(--g-space) * 2); grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), max-content)) 1fr; padding-block: calc(var(--g-space) * 2); }
[data-d27-region="footer"] { border-block-start: var(--g-rule) solid var(--d27-border, GrayText); padding-block: calc(var(--g-space) * 2); color: var(--d27-muted, GrayText); }
[data-d27-region="footer"] a { color: inherit; }
`;

function icon(parts, name) {
  const svg = parts.icons?.[name];
  return svg ? svg.replace(/^<svg\b/, '<svg aria-hidden="true" focusable="false"') : "";
}

function logo(parts, brand) {
  const img = parts.logo
    ? `<img src="${esc(parts.logo.src)}" alt="${esc(brand)}" width="${parts.logo.width}" height="${parts.logo.height}">`
    : `${slot("logo", "run /design27 logo, then re-run page")}<span>${esc(brand)}</span>`;
  return `<a href="/" class="d27-logo" data-d27-object="logo" aria-label="${esc(brand)} home">${img}</a>`;
}

const nav = (obj, label, items) =>
  `<nav data-d27-object="${obj}" aria-label="${label}"><ul>${items.map(([t, h]) => `<li><a href="${h}">${t}</a></li>`).join("")}</ul></nav>`;
const search = (parts) =>
  `<form role="search" data-d27-object="search" action="/search"><label class="vh" for="d27-q">Search</label><input id="d27-q" type="search" name="q" placeholder="Search"><button type="submit" aria-label="Search">${icon(parts, "search") || "Go"}</button></form>`;
const iconLink = (parts, obj, href, label, ic) => `<a class="d27-icon-link" data-d27-object="${obj}" href="${href}">${icon(parts, ic)}<span>${label}</span></a>`;
const cta = (obj, label, href = "#start") => `<a class="d27-cta" data-d27-object="${obj}" href="${href}">${slot(`${obj}-label`, "verb + object")}${esc(label)}</a>`;
const legal = () => nav("legal", "Legal", [["Privacy", "/privacy"], ["Terms", "/terms"], ["Contact", "/contact"]]);

function header(parts, brand, center, end) {
  return `<header data-d27-region="header"><div class="d27-wrap">
  <div data-d27-region="header-start">${logo(parts, brand)}</div>
  ${center}
  <div data-d27-region="header-end">${end}</div>
</div></header>`;
}

function figure(parts, below = false) {
  if (!parts.figure) return `<figure data-d27-object="figure">${slot("figure", "run /design27 figure, then re-run page")}</figure>`;
  const { src, name } = parts.figure;
  // Decorative by default (A9): the hero copy carries the meaning; switch to informative with role="img" + aria-label.
  return `<figure data-d27-object="figure" data-d27-figure="${esc(name)}"><img src="${esc(src)}" alt="" width="480" height="320"${below ? "" : ' fetchpriority="high"'}></figure>`;
}

// Pitch heroes are the product demo; a Cutfold figure moves to a section break below the fold.
const demo = (parts) => parts.demo?.html || `<div class="d27-demo" data-d27-object="demo">${slot("demo", "run /design27 figure --kind demo, then re-run page")}</div>`;
const sectionBreak = (parts) => (parts.figure ? `<div class="d27-wrap d27-break" data-d27-region="section-break">${figure(parts, true)}</div>\n` : "");

function hero(parts, brand, brief, ctaObj = "hero-cta", art = figure(parts)) {
  return `<section data-d27-region="hero" class="d27-hero" aria-labelledby="d27-h1"><div class="d27-wrap">
  <div>
    <h1 id="d27-h1">${esc(brand)}</h1>
    <p>${slot("lede", `one or two sentences for: ${esc(brief.job || "the page's job")}`)}</p>
    ${cta(ctaObj, `Try ${brand}`)}
  </div>
  ${art}
</div></section>`;
}

const cards = (id, title, n, hint) => `<section id="${id}" aria-labelledby="${id}-h"><div class="d27-wrap">
  <h2 id="${id}-h">${title}</h2>
  <div class="d27-grid">${Array.from({ length: n }, (_, i) => `<article class="d27-card"><h3>${title} ${i + 1}</h3><p>${slot(`${id}-${i + 1}`, hint)}</p></article>`).join("")}</div>
</div></section>`;

const footer = (brand, extra = "") => `<footer data-d27-region="footer"><div class="d27-wrap">${extra}${legal()}<p>&copy; ${esc(brand)}</p></div></footer>`;

const BODY = {
  landing: (p, b, brief) => `${header(p, b, nav("nav", "Main", [["Features", "#features"], ["Pricing", "#pricing"], ["FAQ", "#faq"]]), `${iconLink(p, "account", "/login", "Log in", "user")}${cta("cta", `Try ${b}`)}`)}
<main id="main">
${hero(p, b, brief, "hero-cta", demo(p))}
${cards("proof", "Proof", 3, "a real customer, number or quote (A18)")}
${sectionBreak(p)}${cards("features", "Features", 3, "one benefit in the user's words")}
${cards("pricing", "Pricing", 3, "plan name, price, what is included")}
${cards("faq", "FAQ", 4, "a real question and a short answer")}
</main>
${footer(b)}`,
  shop: (p, b, brief) => `${header(p, b, nav("nav", "Main", [["New", "/new"], ["Shop all", "/shop"], ["About", "/about"]]), `${search(p)}${iconLink(p, "account", "/account", "Account", "user")}${iconLink(p, "cart", "/cart", "Cart", "cart")}`)}
<main id="main">
${hero(p, b, brief, "hero-cta")}
${cards("categories", "Categories", 4, "a category name and one product photo")}
${cards("products", "Products", 8, "product name, price, photo with width and height")}
${cards("promise", "Delivery and returns", 3, "a concrete promise")}
</main>
${footer(b)}`,
  docs: (p, b) => `${header(p, b, "", `${search(p)}${cta("cta", "Read the quickstart", "/start")}`)}
<div class="d27-wrap d27-shell">
  <aside data-d27-region="sidebar">${nav("nav", "Docs", [["Introduction", "#intro"], ["Install", "#install"], ["Guides", "#guides"], ["Reference", "#reference"]])}</aside>
  <main id="main"><article>
    <h1>${esc(b)} docs</h1>
    <p>${slot("intro", "what this is and who it is for, in two sentences")}</p>
    <h2 id="install">Install</h2><p>${slot("install", "the one command or step to start")}</p>
    <h2 id="guides">Guides</h2><p>${slot("guides", "task-named guides")}</p>
  </article></main>
  <aside data-d27-region="aside">${nav("toc", "On this page", [["Install", "#install"], ["Guides", "#guides"]])}</aside>
</div>
${footer(b)}`,
  portfolio: (p, b, brief) => `${header(p, b, "", `${nav("nav", "Main", [["Work", "#work"], ["About", "#about"]])}${cta("cta", "Contact", "#contact")}`)}
<main id="main">
${hero(p, b, brief)}
${cards("work", "Work", 4, "project name, role, one result, a real image")}
<section id="about" aria-labelledby="about-h"><div class="d27-wrap"><h2 id="about-h">About</h2><p>${slot("about", "who, where, what you do best")}</p></div></section>
</main>
${footer(b, `<p id="contact" data-d27-object="contact"><a href="mailto:hello@example.com">hello@example.com</a></p>`)}`,
  app: (p, b) => `${header(p, b, search(p), iconLink(p, "account", "/account", "Account", "user"))}
<div class="d27-wrap d27-shell">
  <aside data-d27-region="sidebar">${nav("nav", "App", [["Overview", "/"], ["Reports", "/reports"], ["Settings", "/settings"]])}</aside>
  <main id="main">
    <div data-d27-region="main-head"><h1>Overview</h1>${cta("action", "New item", "/new")}</div>
    ${cards("stats", "Metric", 3, "label, value, change and period")}
    <section aria-labelledby="table-h"><h2 id="table-h">Recent</h2>${slot("table", "a <table> with a caption, real column names and an empty state")}</section>
  </main>
</div>
${footer(b)}`,
  news: (p, b) => `${header(p, b, nav("nav", "Sections", [["World", "/world"], ["Business", "/business"], ["Culture", "/culture"]]), `${search(p)}${iconLink(p, "account", "/account", "Sign in", "user")}`)}
<main id="main" class="d27-wrap">
  <article data-d27-object="lead" class="d27-hero"><h1>${esc(b)}</h1><p>${slot("lead", "the lead story: headline, standfirst, byline, date")}</p>${figure(p)}</article>
  ${cards("stories", "Story", 6, "headline, one-line standfirst, section, date")}
</main>
${footer(b)}`,
};

/**
 * The page skeleton. brief: { category, job, name? }; tokens: readTokens() output (used to report what is wired);
 * genome: one of pickGenomes(); parts: collectParts() output (css hrefs, logo, icons, figure).
 */
export function buildSkeleton({ brief = {}, tokens = {}, genome, parts = {} } = {}) {
  const g = genome || pickGenomes({ seed: "default" })[0];
  const { key } = resolveCategory(brief.category);
  const brand = String(brief.name || brief.brand || "Brand").slice(0, 80);
  const links = (parts.css || []).map((h) => `<link rel="stylesheet" href="${esc(h)}">`).join("\n");
  const icon = parts.favicon ? `<link rel="icon" href="${esc(parts.favicon)}" type="image/svg+xml">` : "";
  const missing = ["color", "font", "motion"].filter((k) => !tokens[k]);
  const withDemo = key === "landing" && parts.demo;
  return `<!doctype html>
<html lang="${esc(brief.locale || "en")}" data-d27-category="${key}" data-hero="${g.hero}" data-hero-fill="${g.heroFill}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${esc(brand)}</title>
${slot("meta", "a one-line description <meta name=\"description\">")}
${links}
${icon}
<style>
${genomeCss(g)}${BASE_CSS}${withDemo ? parts.demo.css : ""}</style>
<!-- d27:genome ${JSON.stringify(g)} -->${missing.length ? `\n<!-- d27:missing tokens: ${missing.join(", ")} -->` : ""}
</head>
<body>
<a class="d27-skip" href="#main">Skip to content</a>
${BODY[key](parts, brand, brief)}
${withDemo ? `<script>\n${parts.demo.js}</script>\n` : ""}</body>
</html>
`;
}

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const SEMANTIC_REGION = { header: "header", footer: "footer", main: "main", aside: "aside" };

/**
 * N8 audit: which core objects (data-d27-object) sit inside their expected region (data-d27-region, or a
 * header/footer/main/aside ancestor). ok when >= 5 of 6 are in place.
 * shortcut: a tag scanner, not a full HTML parser (a ">" inside an attribute value breaks it); fine for our own output.
 */
export function auditRegions(html, category) {
  const { key } = resolveCategory(category);
  const want = CORE[key];
  const src = String(html).replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "");
  const stack = [];
  const seen = {};
  for (const [, close, rawTag, attrs, selfClose] of src.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>/g)) {
    const tag = rawTag.toLowerCase();
    if (close) {
      const i = stack.map((e) => e.tag).lastIndexOf(tag);
      if (i !== -1) stack.length = i;
      continue;
    }
    const region = /\bdata-d27-region="([^"]+)"/.exec(attrs)?.[1] ?? SEMANTIC_REGION[tag] ?? null;
    const obj = /\bdata-d27-object="([^"]+)"/.exec(attrs)?.[1];
    if (obj && !(obj in seen)) seen[obj] = [...stack.map((e) => e.region), region].filter(Boolean);
    if (!VOID.has(tag) && !selfClose) stack.push({ tag, region });
  }
  const placed = Object.keys(want).filter((o) => seen[o]?.includes(want[o]));
  const misplaced = Object.keys(want).filter((o) => !placed.includes(o)).map((o) => ({ object: o, expected: want[o], found: seen[o] || null }));
  return { category: key, placed: placed.length, of: Object.keys(want).length, misplaced, ok: placed.length >= 5 };
}

const ICON_NAMES = { search: ["search"], user: ["user", "user-circle", "account"], cart: ["shopping-cart", "cart", "shopping-bag"] };
const UNSAFE_SVG = /<script|<foreignObject|\son[a-z]+\s*=|javascript:/i;

function svgSize(file, height) {
  const vb = /viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(fs.readFileSync(file, "utf8"));
  const ratio = vb && Number(vb[2]) > 0 ? Number(vb[1]) / Number(vb[2]) : 4;
  return { width: Math.round(height * ratio), height };
}

/**
 * Find the generated parts in `srcDir` (a .design27 folder) and return links relative to `fromDir` (where the page lives).
 * Missing parts are simply absent; the page shows a d27:write slot for each.
 */
export function collectParts(srcDir, fromDir, figureName) {
  const rel = (f) => path.relative(fromDir, f).split(path.sep).join("/");
  const has = (f) => fs.existsSync(f) && fs.statSync(f).isFile();
  const parts = { css: [], icons: {} };
  if (!fs.existsSync(srcDir)) return parts;
  for (const name of ["palette.css", "type.css", "motion.css", ...fs.readdirSync(srcDir).filter((n) => n.endsWith(".css")).sort()]) {
    const f = path.join(srcDir, name);
    if (has(f) && !parts.css.includes(rel(f))) parts.css.push(rel(f));
  }
  const logo = ["lockup-horizontal.svg", "wordmark.svg", "mark.svg"].map((n) => path.join(srcDir, "logo", n)).find(has);
  if (logo) parts.logo = { src: rel(logo), ...svgSize(logo, 32) };
  if (has(path.join(srcDir, "logo", "icon.svg"))) parts.favicon = rel(path.join(srcDir, "logo", "icon.svg"));
  for (const [key, names] of Object.entries(ICON_NAMES)) {
    const f = names.map((n) => path.join(srcDir, "icons", `${n}.svg`)).find(has);
    const svg = f && fs.readFileSync(f, "utf8").trim();
    // Icons were sanitised when fetched; this second look keeps anything executable out of the page anyway.
    if (svg && svg.startsWith("<svg") && svg.length < 20000 && !UNSAFE_SVG.test(svg)) parts.icons[key] = svg;
  }
  if (figureName && /^[a-z0-9-]+$/.test(figureName)) {
    const f = [path.join(srcDir, "figures"), path.join(srcDir, "..", "figures")].map((d) => path.join(d, `${figureName}.svg`)).find(has);
    if (f) parts.figure = { name: figureName, src: rel(f) };
  }
  // shortcut: page and variants copy no demo/ into their assets, so fall back to the project's .design27/demo in cwd.
  const demoDir = [path.join(srcDir, "demo"), path.join(designDir(), "demo")].find((d) => has(path.join(d, "fragment.html")));
  if (demoDir) {
    const [html, css, js] = ["fragment.html", "demo.css", "demo.js"].map((n) => (has(path.join(demoDir, n)) ? fs.readFileSync(path.join(demoDir, n), "utf8") : ""));
    // Our own generated files, inlined so the page has no extra request; a size cap keeps a runaway edit out.
    if (html.length + css.length + js.length < 60000 && !/<\/(?:style|script)/i.test(css + js)) parts.demo = { html: html.trim(), css, js };
  }
  return parts;
}
