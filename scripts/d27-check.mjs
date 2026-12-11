#!/usr/bin/env node
/**
 * Design 27 web checker: zero dependencies, zero network. Ends every run with a receipt.
 * Usage: node scripts/d27-check.mjs <file-or-dir> [flags]
 * Flags: --quick | --full  --brief <file> --snapshots <dir> --json --sarif --github --strict
 *        --report-unused-ignores --list-rules --doctor --no-inline-ignores --no-cache --unsafe-no-sandbox
 * Exit codes: 0 = PASS or PASS-UNVERIFIED, 1 = usage or IO error, 2 = FAIL
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSarif, escapeGhData, escapeGhProp } from "./lib/reporters.mjs";
import { parseIgnores, matchIgnore, getUnusedIgnores } from "./lib/ignores.mjs";
import { LINE_RULES, ALL_RULES } from "./lib/rules-catalog.mjs";
import { contrastRatio, computeApcaLc, suggestContrastingHex, parseCssColor, parseHex, relativeChroma, rgbToOklch, colourfulness } from "./lib/color-math.mjs";
import { designDir, readTokens } from "./lib/project.mjs";
import { auditCopy } from "./lib/prose-audit.mjs";
import {
  resolveRepoCacheDir,
  computeRulesetHash,
  computeFileHash,
  shouldBypassCache,
  buildCacheKey,
  readCacheEntry,
  writeCacheEntry,
} from "./lib/cache.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
import { VERSION } from "./lib/version.mjs";
const MAX_FILE_BYTES = 512 * 1024;
const MAX_DIR_DEPTH = 16;
const EXTENSIONS = new Set([".html", ".htm", ".css", ".scss", ".jsx", ".tsx", ".vue", ".svelte", ".svg", ".js", ".ts"]);
const CODE_EXTENSIONS = new Set([".html", ".htm", ".css", ".scss", ".jsx", ".tsx", ".vue", ".svelte", ".js", ".ts"]);
const IGNORE_DIRS = new Set(["node_modules", ".git", "dist", "build", ".next", ".design27"]);
const KNOWN_FLAGS = [
  "--brief", "--quick", "--full", "--snapshots", "--json", "--sarif", "--github", "--strict",
  "--report-unused-ignores", "--list-rules", "--doctor", "--no-inline-ignores",
  "--no-cache", "--unsafe-no-sandbox", "--help", "-h",
];
const HUMAN_FINDING_CAP = 25;
const GENERIC_LABELS = new Set(["submit", "learn more", "get started", "click here", "read more", "click", "more"]);
const PICTO_RE = /(?![\u00a9\u00ae\u2122\u2194-\u21aa])\p{Extended_Pictographic}/u;

const STRIP_D27_COMMENT_RE = /\/\*[^*]*(?:\*(?!\/)[^*]*)*\bd27-(?:disable|allow|ignore)(?:-(?:next-line|line))?\b[\s\S]*?\*\/|<!--[\s\S]*?\bd27-(?:disable|allow|ignore)(?:-(?:next-line|line))?\b[\s\S]*?-->|\/\/[^\r\n]*\bd27-(?:disable|allow|ignore)(?:-(?:next-line|line))?\b[^\r\n]*/gi;

let cachedRulesetHash = null;
function getRulesetHash() {
  if (!cachedRulesetHash) {
    cachedRulesetHash = computeRulesetHash([
      __filename,
      path.join(__dirname, "lib", "rules-catalog.mjs"),
      path.join(__dirname, "lib", "ignores.mjs"),
      path.join(__dirname, "lib", "prose-audit.mjs"),
      path.join(__dirname, "lib", "color-math.mjs"),
    ]);
  }
  return cachedRulesetHash;
}

const FRAMEWORK_PAGES = new Set(["404.html", "_not-found.html", "500.html"]);
const SYSTEM_STACK_NAMES = new Set(["system-ui", "-apple-system", "blinkmacsystemfont", "segoe ui", "roboto", "helvetica neue", "noto sans", "arial", "sans-serif", "ui-sans-serif"]);

// Same-origin stylesheets only, and only inside the served folder: no network, no path escape.
function readLinkedCss(html, file, servedRoot) {
  let css = "";
  for (const m of html.matchAll(/<link\b[^>]*\brel\s*=\s*["']?stylesheet[^>]*>/gi)) {
    const href = m[0].match(/\bhref\s*=\s*["']([^"'?#]+)/i)?.[1];
    if (!href || /^[a-z][a-z0-9+.-]*:|^\/\//i.test(href)) continue;
    const abs = href.startsWith("/") ? path.join(servedRoot, href) : path.resolve(path.dirname(file), href);
    if (abs !== servedRoot && !abs.startsWith(servedRoot + path.sep)) continue;
    try {
      const st = fs.lstatSync(abs);
      if (st.isFile() && !st.isSymbolicLink() && st.size <= MAX_FILE_BYTES) css += `\n${fs.readFileSync(abs, "utf8")}`;
    } catch {
      // missing stylesheet: the render audit reports broken assets
    }
  }
  return css;
}

function checkerGamingHit(content, ext) {
  const code = [".html", ".htm"].includes(ext)
    ? [...content.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join("\n")
    : content;
  const re = /\b(?:Element|Document|HTMLElement|Node)\.prototype\.(?:querySelectorAll|querySelector|getBoundingClientRect|getClientRects)\s*=(?!=)|\b(?:window\.)?getComputedStyle\s*=(?!=)|defineProperty\s*\([^)]{0,160}["'](?:scrollWidth|clientWidth|offsetWidth|scrollHeight)["']|navigator\.webdriver|HeadlessChrome/;
  const m = code.match(re);
  if (!m) return null;
  const at = content.indexOf(m[0]);
  return Object.assign([m[0]], { index: at < 0 ? 0 : at });
}

// Class strings in markup: class/className attributes plus string literals inside cn()/clsx()/cva()/twMerge() calls.
function classGroups(content) {
  const groups = [];
  const attrRe = /(?:\bclass|\bclassName|:class)\s*=\s*(?:"([^"]{0,2000})"|'([^']{0,2000})'|\{\s*["'`]([^"'`]{0,2000})["'`]\s*\})/g;
  for (const m of content.matchAll(attrRe)) groups.push({ text: m[1] ?? m[2] ?? m[3], index: m.index });
  for (const m of content.matchAll(/\b(?:cn|clsx|cva|twMerge|classNames)\s*\(/g)) {
    let depth = 1, i = m.index + m[0].length;
    while (i < content.length && depth > 0 && i - m.index < 4000) {
      if (content[i] === "(") depth += 1;
      else if (content[i] === ")") depth -= 1;
      i += 1;
    }
    const strs = [...content.slice(m.index, i).matchAll(/"([^"\n]*)"|'([^'\n]*)'|`([^`]*)`/g)].map((x) => x[1] ?? x[2] ?? x[3]);
    groups.push({ text: strs.join(" "), index: m.index });
  }
  return groups;
}

function classRuleFindings(content, rel) {
  const out = [];
  const hit = { "no-overflow-x-hidden": null, "no-100vw": null, "require-focus-visible": null };
  for (const g of classGroups(content)) {
    const tokens = g.text.split(/\s+/).filter(Boolean);
    const base = (t) => t.slice(t.lastIndexOf(":") + 1).replace(/^!/, "");
    if (hit["no-overflow-x-hidden"] === null && tokens.some((t) => base(t) === "overflow-x-hidden")) hit["no-overflow-x-hidden"] = g.index;
    if (hit["no-100vw"] === null && tokens.some((t) => /^(?:min-|max-)?w-screen$/.test(base(t)))) hit["no-100vw"] = g.index;
    const killsOutline = tokens.some((t) => base(t) === "outline-none" && !/(?:^|:)focus-visible:/.test(t));
    const showsFocus = tokens.some((t) => /(?:^|:)focus(?:-visible)?:(?:ring(?!-0\b)|outline(?!-none\b|-0\b|-hidden\b))/.test(t));
    if (hit["require-focus-visible"] === null && killsOutline && !showsFocus) hit["require-focus-visible"] = g.index;
  }
  const text = {
    "no-overflow-x-hidden": ["HARD", "`overflow-x-hidden` class breaks `position: sticky` descendants.", "Replace `overflow-x-hidden` with `overflow-x-clip`."],
    "no-100vw": ["HARD", "`w-screen` is `100vw`: it includes the scrollbar width and causes horizontal overflow.", "Use `w-full` (`width: 100%`) instead of `w-screen`."],
    "require-focus-visible": ["HARD", "`outline-none` removes the focus ring with no `focus-visible:ring-*` / `focus-visible:outline-*` replacement in the same class list.", "Add `focus-visible:outline-2 focus-visible:outline-offset-2` (or `focus-visible:ring-2`) next to `outline-none`."],
  };
  for (const [rule, at] of Object.entries(hit)) {
    if (at === null) continue;
    const [tier, message, fix] = text[rule];
    out.push({ file: rel, line: lineNumberAt(content, at), tier, rule, message, fix });
  }
  return out;
}

const STARTER_MARKS = [
  [/utm_source=create-next-app/, "create-next-app UTM link"],
  [/Get started by editing/, "Next.js starter copy"],
  [/To get started, edit the page\.[jt]sx? file/, "Next.js starter copy"],
  [/<title>\s*Create Next App\s*<\/title>|\btitle\s*:\s*["'`]Create Next App["'`]/, "metadata title \"Create Next App\""],
  [/save to test HMR|Click on the Vite and \w+ logos to learn more/, "Vite starter copy"],
  [/To get started, open the\s*(?:<code>)?\s*src\/pages/, "Astro starter copy"],
];
function starterFinding(content, rel) {
  const marks = [];
  let at = -1;
  for (const [re, label] of STARTER_MARKS) {
    const m = re.exec(content);
    if (m) { marks.push(label); if (at < 0) at = m.index; }
  }
  if (/["'(]\/next\.svg["')]/.test(content) && /["'(]\/vercel\.svg["')]/.test(content)) {
    marks.push("/next.svg + /vercel.svg");
    if (at < 0) at = content.indexOf("/next.svg");
  }
  if (!marks.length) return null;
  return {
    file: rel, line: lineNumberAt(content, at), tier: "HARD", rule: "framework-starter-unchanged",
    message: `Framework starter page left in place (${[...new Set(marks)].join(", ")}).`,
    fix: "Replace the starter page, its title metadata and its logo assets with the real product page.",
  };
}

const PLACEHOLDER_CI_RE = /\[[^\]]{0,80}?\b(?:to come|tbd|placeholder|insert\b[^\]]{1,40})\b[^\]]{0,80}\]|\blorem ipsum\b|\b(?:your|insert) (?:text|copy|headline|title|content|tagline|description|logo|image) here\b/i;
const PLACEHOLDER_CS_RE = /\b(?:TODO|TBD|FIXME)\b/;
const PLACEHOLDER_NODE_RE = /^\W*placeholder(?:\s+(?:text|copy|image|content|section|here))?\W*$/i;

// Visible copy only: head, style, script, code, pre and comments are blanked (offsets kept); attribute values sit inside tags, so text nodes never see them.
function placeholderFindings(content, rel) {
  const out = [];
  const masked = content
    .replace(/<(head|style|script|code|pre)\b[\s\S]*?<\/\1>/gi, (b) => b.replace(/[^\r\n]/g, " "))
    .replace(/<!--[\s\S]*?-->/g, (b) => b.replace(/[^\r\n]/g, " "));
  for (const node of masked.matchAll(/>([^<]+)</g)) {
    const text = node[1];
    const m = PLACEHOLDER_CI_RE.exec(text) || PLACEHOLDER_CS_RE.exec(text) || (PLACEHOLDER_NODE_RE.test(text) ? { index: text.search(/\S/), 0: text.trim() } : null);
    if (!m) continue;
    out.push({
      file: rel, line: lineNumberAt(content, node.index + 1 + m.index), tier: "HARD", rule: "no-visible-placeholder",
      message: `Visible placeholder text in the page: "${m[0].replace(/\s+/g, " ").slice(0, 60)}".`,
      fix: "Write real copy from the brief, or remove the section.",
    });
  }
  for (const s of content.matchAll(/<!--\s*d27:write\s+([^:\s>]+)/g)) {
    out.push({
      file: rel, line: lineNumberAt(content, s.index), tier: "SOFT", rule: "unfilled-slot",
      message: `\`<!-- d27:write ${s[1]} -->\` slot is still in the page.`,
      fix: "Write the slot's copy from the brief and delete the slot comment, or remove the section.",
    });
  }
  return out;
}

// Our own list of convergent dev-tool H1 lines (judge rounds R4/R5). Each pattern is a phrase shape, not a word ban.
const STOCK_HEADLINE_RES = [
  /\b(?:ship|build|deploy|move|code) (?:\w+ )?(?:faster|better|smarter)\b/,
  /\bstays? (?:on|in) your (?:own )?(?:server|servers|infrastructure|infra|machine|machines|cloud|network|hardware)\b/,
  /^(?:the )?(?:modern|smarter|better|simple|simplest|fastest|easiest) (?:way|platform|toolkit|tool) (?:to|for)\b/,
  /\b(?:made|built) (?:simple|easy|for (?:developers|teams|builders|modern))\b/,
  /\b(?:everything|all) you need\b|\ball in one place\b/,
  /\bthe future of\b/,
  /^meet \w+/,
  /\bfor (?:modern|ambitious|growing|fast-moving) teams\b/,
  /\bwithout the (?:hassle|headache|complexity|bloat)\b/,
  /^(?:\w+ ){0,3}(?:simplified|reimagined|done right)\.?$/,
];
const textOf = (s) => s.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/gi, " ").replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/gi, " ").replace(/&amp;/gi, "&").replace(/&[#\w]+;/g, " ");
const wordsOf = (s) => (String(s).toLowerCase().match(/[\p{L}\p{N}']+/gu) || []);

/** Stock headline, brief-echo headline and the Desk insight-H1 check, on the first <h1>. */
function headlineFindings(content, rel, brief) {
  const out = [];
  const m = blankComments(content).match(/<h1\b[^>]*>([\s\S]{0,600}?)<\/h1>/i);
  if (!m) return out;
  const words = wordsOf(textOf(m[1]));
  const h1 = words.join(" ");
  if (!h1) return out;
  const line = lineNumberAt(content, m.index);
  const stock = STOCK_HEADLINE_RES.find((re) => re.test(h1));
  if (stock) out.push({ file: rel, line, tier: "HARD", rule: "no-stock-headline", message: `H1 "${h1.slice(0, 80)}" is a stock dev-tool headline shape.`, fix: "Write an H1 only this product can say: name its concept or its sharpest finding." });
  const idea = wordsOf([brief?.idea, brief?.prompt].filter((x) => typeof x === "string").join(" . "));
  if (words.length >= 4 && idea.length) {
    const grams = new Set();
    for (let i = 0; i + 5 <= idea.length; i++) grams.add(idea.slice(i, i + 5).join(" "));
    const echo = ` ${idea.join(" ")} `.includes(` ${h1} `) || words.some((_, i) => i + 5 <= words.length && grams.has(words.slice(i, i + 5).join(" ")));
    if (echo) out.push({ file: rel, line, tier: "HARD", rule: "no-brief-echo-headline", message: `H1 "${h1.slice(0, 80)}" repeats the brief's wording.`, fix: "Restate the idea in the product's world (the concept metaphor), not the words of the request." });
  }
  if (brief?.surfaceMode === "desk" && words.length <= 3 && !/\d/.test(h1)) {
    out.push({ file: rel, line, tier: "SOFT", rule: "desk-insight-h1", message: `Desk H1 "${h1.slice(0, 60)}" is a noun label with no finding.`, fix: "Lead with what the data says now (`3 checks failed since 09:00`), and move the label to the nav or an eyebrow." });
  }
  return out;
}

/** concept-carry: the brief's metaphor terms must reach 3+ page sections (HARD on Pitch). Sections split at <section>, <header>, <footer> and <h2>. */
function conceptCarryFinding(content, rel, brief) {
  const terms = brief?.concept?.terms;
  if (!terms?.length) return null;
  const body = blankComments(content).replace(/^[\s\S]*?<body\b[^>]*>/i, "");
  const chunks = body.split(/(?=<(?:section|header|footer|h2)\b)/i).map((c) => ` ${wordsOf(textOf(c)).join(" ")} `);
  const termWords = terms.map((t) => wordsOf(t).join(" ")).filter(Boolean);
  const hits = chunks.filter((c) => termWords.some((t) => c.includes(` ${t} `) || c.includes(` ${t}s `))).length;
  if (hits >= 3) return null;
  return {
    file: rel, line: 1, tier: brief.surfaceMode && brief.surfaceMode !== "pitch" ? "SOFT" : "HARD", rule: "concept-carry",
    message: `Concept terms (${termWords.slice(0, 5).join(", ")}) appear in ${hits} section(s); the carry map needs 3 or more.`,
    fix: "Carry the metaphor past the H1: use its terms in 3+ section heads, the CTA and the demo labels (brief.json concept.carry).",
  };
}

function heroAndGridFindings(html, content, rel) {
  const out = [];
  const h1 = html.search(/<h1\b/i);
  if (h1 >= 0) {
    const open = Math.max(html.lastIndexOf("<section", h1), html.lastIndexOf("<header", h1), h1 - 800, 0);
    const pre = html.slice(open, h1);
    const h1Close = html.indexOf("</h1>", h1);
    const h1Html = html.slice(h1, h1Close < 0 ? h1 + 400 : h1Close);
    const region = html.slice(open, h1 + 2500);
    const signals = [
      /\bclass\s*=\s*["'][^"']*\b(?:badge|pill|eyebrow|chip|kicker|tag)\b/i.test(pre) || /<(span|div|p|small|a)\b[^>]*>[^<]{1,60}<\/\1>\s*$/i.test(pre) ? "pill before h1" : null,
      /<span\b[^>]*\b(?:class|style)\s*=/i.test(h1Html) || /bg-clip-text|background-clip\s*:\s*text|text-transparent/i.test(h1Html) ? "accent span in h1" : null,
      /<\/(?:a|button)>\s*<(?:a|button)\b/i.test(region.slice(h1 - open)) ? "two adjacent CTAs" : null,
      (region.match(/\bclass\s*=\s*["'][^"']*\bdot\b/gi) || []).length >= 3 || /<(?:code|pre|kbd)\b[^>]*>\s*(?:\$\s*)?(?:npm|npx|pnpm|yarn|bun|curl)\b/i.test(region) ? "window chrome or command chip" : null,
    ].filter(Boolean);
    if (signals.length >= 3) {
      out.push({
        file: rel, line: lineNumberAt(content, Math.max(0, content.indexOf("<h1"))), tier: "HARD", rule: "no-stock-devtool-hero",
        message: `Hero is the stock dev-tool template (${signals.join(", ")}).`,
        fix: "Keep at most 2 of these moves; lead with the product's own proof instead of a badge, gradient word, twin CTAs and a command chip.",
      });
    }
  }
  // shortcut: counts matching cards file-wide, not true siblings; upgrade to a DOM walk if it misfires.
  const cards = html.match(/<(?:article|div|li)\b[^>]*>\s*(?:<svg\b[\s\S]{0,3000}?<\/svg>|<(?:i|span|img|div)\b[^>]*\bicon\b[^>]*>(?:\s*<\/(?:i|span|div)>)?)\s*<h3\b[^>]*>[\s\S]{0,200}?<\/h3>\s*<p\b/gi) || [];
  if (cards.length >= 3) {
    out.push({
      file: rel, line: lineNumberAt(content, Math.max(0, content.indexOf(cards[2]))), tier: "SOFT", rule: "no-icon-card-grid",
      message: `${cards.length} cards repeat icon + h3 + p (the stock feature grid).`,
      fix: "Show one feature as a working proof, or set the features as a numbered list or a table.",
    });
  }
  if (h1 >= 0) {
    const pre = html.slice(Math.max(0, h1 - 600), h1);
    const lastTag = pre.match(/<(span|div|p|small|a)\b([^>]*)>([^<]{1,60})<\/\1>\s*$/i);
    const eyebrow = lastTag && (/\b(?:badge|pill|eyebrow|chip|kicker|tag|rounded-full|uppercase|tracking-)/i.test(lastTag[2]) || /letter-spacing|text-transform\s*:\s*uppercase/i.test(lastTag[2]) || /^[A-Z0-9\s/·•\-—:]{3,60}$/.test(lastTag[3].trim()));
    const h1Close = html.indexOf("</h1>", h1);
    const h1Html = html.slice(h1, h1Close < 0 ? h1 + 400 : h1Close);
    const secondLine = /<br\b|<span\b[^>]*\b(?:class|className)\s*=\s*["'][^"']*\bblock\b/i.test(h1Html) && /<span\b[^>]*(?:\bstyle\s*=\s*["'][^"']*color|\b(?:class|className)\s*=\s*["'][^"']*\b(?:text-(?!center|left|right|balance|pretty|\d?xl|lg|sm|base)[a-z]+|accent|gradient|highlight|muted))/i.test(h1Html);
    const after = html.slice(h1, h1 + 6000);
    const mock = /\b(?:class|className)\s*=\s*["'][^"']*\b(?:mock(?:up)?|screenshot|browser|app-frame|app-window|window|device|product-shot|dashboard-preview|preview)\b/i.test(after) || /<img\b[^>]*\b(?:src|alt)\s*=\s*["'][^"']*(?:screenshot|dashboard|product|app-preview)/i.test(after);
    const grid = cards.length >= 3 || (/\bgrid-cols-3\b|repeat\(\s*3\s*,/.test(html) && (html.match(/<h3\b/gi) || []).length >= 3);
    if (eyebrow && secondLine && mock && grid) {
      out.push({
        file: rel, line: lineNumberAt(content, Math.max(0, content.indexOf("<h1"))), tier: "SOFT", rule: "convergent-landing-template",
        message: "Page is the convergent landing template: eyebrow pill over the h1, a recoloured second headline line, a product mock, and a 3-column icon-card grid.",
        fix: "Break the template: open with the product's own proof, set the headline in one voice, and replace the card grid with one worked example or a table.",
      });
    }
  }
  const vhCss = /(?:\.hero|header|\bsection)[^{}]{0,80}\{[^}]*\b(?:min-)?height\s*:\s*100[dsl]?vh/i.exec(html);
  const vhClass = /<(?:section|header)\b[^>]*\bclass\s*=\s*["'][^"']*\b(?:min-)?h-(?:screen|dvh|svh|\[100[dsl]?vh\])/i.exec(html);
  const vh = vhCss || vhClass;
  if (vh) {
    out.push({
      file: rel, line: lineNumberAt(content, Math.max(0, content.indexOf(vh[0]))), tier: "SOFT", rule: "no-vh-locked-hero",
      message: "Hero height is locked to the viewport (100vh/dvh/svh).",
      fix: "Size the hero by its content and show the next section's top edge above the fold.",
    });
  }
  return out;
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function levenshtein(a, b) {
  const m = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) m[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return m[a.length][b.length];
}

function suggestFlag(bad) {
  let best = null;
  let dist = 99;
  for (const f of KNOWN_FLAGS) {
    const d = levenshtein(bad, f);
    if (d < dist) { dist = d; best = f; }
  }
  return dist <= 3 ? `Did you mean ${best}?` : "Run with --help to see valid flags.";
}

let lineStartsFor = null;
let lineStarts = [];
function lineNumberAt(content, index) {
  if (index <= 0) return 1;
  if (content !== lineStartsFor) {
    lineStartsFor = content;
    lineStarts = [];
    for (let i = content.indexOf("\n"); i !== -1; i = content.indexOf("\n", i + 1)) lineStarts.push(i);
  }
  let lo = 0, hi = lineStarts.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (lineStarts[mid] < index) lo = mid + 1; else hi = mid; }
  return lo + 1;
}

function parseDurationMs(str) {
  const matches = [...str.matchAll(/(\d+(?:\.\d+)?)\s*(ms|s)\b/gi)];
  if (matches.length === 0) return null;
  let maxMs = 0;
  for (const m of matches) {
    const val = parseFloat(m[1]);
    const unit = m[2].toLowerCase();
    const ms = unit === "s" ? val * 1000 : val;
    if (ms > maxMs) maxMs = ms;
  }
  return maxMs;
}

// Linear <svg>...</svg> scan; a lazy [\s\S]*? regex is quadratic on a hostile page of unclosed "<svg " tags.
function findSvgBlocks(content) {
  const out = [];
  const lower = content.toLowerCase();
  let from = 0;
  while (out.length < 256) {
    const start = lower.indexOf("<svg", from);
    if (start === -1) break;
    const end = lower.indexOf("</svg>", start);
    if (end === -1) break;
    const block = [content.slice(start, end + 6)];
    block.index = start;
    out.push(block);
    from = end + 6;
  }
  return out;
}

function extractTagBlock(html, startIdx) {
  const openRe = /<([a-zA-Z0-9-]+)\b[^<>]*>/y;
  openRe.lastIndex = startIdx;
  const openMatch = openRe.exec(html);
  if (!openMatch) return "";
  const tag = openMatch[1].toLowerCase();
  const voidTags = new Set(["img", "br", "hr", "input", "meta", "link"]);
  if (voidTags.has(tag)) return openMatch[0];
  let depth = 0;
  const tagRe = new RegExp(`<(\\/?)${tag}\\b[^<>]*>`, "gi");
  tagRe.lastIndex = startIdx;
  let m;
  while ((m = tagRe.exec(html)) !== null) {
    if (m[1] === "/") {
      depth -= 1;
      if (depth <= 0) return html.slice(startIdx, m.index + m[0].length);
    } else if (!m[0].endsWith("/>")) {
      depth += 1;
    }
  }
  return html.slice(startIdx);
}

const EXIT_STATE_RE = /\b(?:exit\w*|leav\w*|out|clos\w*|dismiss\w*|hid\w*)\b/i;

// Blank text nodes outside <style>/<script>, keeping tags, attributes and line breaks (linear indexOf scan).
function maskHtmlText(html) {
  const lower = html.toLowerCase();
  const blank = (s) => s.replace(/>([^<]+)</g, (m, t) => ">" + t.replace(/[^\r\n]/g, " ") + "<");
  let out = "";
  let pos = 0;
  while (pos < html.length) {
    const s1 = lower.indexOf("<style", pos);
    const s2 = lower.indexOf("<script", pos);
    const start = s1 === -1 ? s2 : s2 === -1 ? s1 : Math.min(s1, s2);
    if (start === -1) { out += blank(html.slice(pos)); break; }
    const close = lower.indexOf(start === s1 ? "</style>" : "</script>", start);
    const end = close === -1 ? html.length : close + (start === s1 ? 8 : 9);
    out += blank(html.slice(pos, start)) + html.slice(start, end);
    pos = end;
  }
  return out;
}

// [start, end] offsets of every `@media print { ... }` block (brace-depth scan).
function mediaPrintRanges(css) {
  const ranges = [];
  const re = /@media\s+print\b[^{]{0,200}\{/gi;
  let m;
  while ((m = re.exec(css)) !== null && ranges.length < 64) {
    let depth = 1, i = m.index + m[0].length;
    while (i < css.length && depth > 0) {
      if (css[i] === "{") depth += 1;
      else if (css[i] === "}") depth -= 1;
      i += 1;
    }
    ranges.push([m.index, i]);
    re.lastIndex = i;
  }
  return ranges;
}

function stripCommentsForAnalysis(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
}

function hasActiveCutoutArchitecture(content) {
  const clean = stripCommentsForAnalysis(content);
  const maskIds = [...clean.matchAll(/<mask\b[^<>]*\bid\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);
  const hasUsedMask = maskIds.some((id) => new RegExp(`mask\\s*=\\s*["']url\\(#${escapeRegExp(id)}\\)["']`, "i").test(clean));
  const hasActiveCutVar =
    /--(?:m-cut|sil-bg)\s*:/i.test(clean) &&
    /var\(\s*--(?:m-cut|sil-bg)\b/i.test(clean);
  return hasUsedMask || hasActiveCutVar;
}

const COLOR_LITERAL_RE = /^(#[0-9a-f]{3,8}\b|oklch\([^)]{1,80}\)|rgba?\([^)]{1,80}\)|white|black)$/i;
const THEME_SELECTOR_RE = /^\s*(?::root|html|body|\[data-theme[^\]]*\]|(?::root|html)\[data-theme[^\]]*\])\s*$/i;

/**
 * Custom properties from :root / html / body / [data-theme] blocks, plus color + background pairs per block.
 * resolve() follows var() chains to depth 8 and stops on cycles.
 */
function buildCascade(src) {
  // In HTML only <style> bodies are CSS: blank the rest (newlines kept) so offsets still map to lines.
  const css = /<style\b/i.test(src)
    ? src.replace(/<style\b[^>]*>([\s\S]*?)<\/style>|[^\r\n]/gi, (m, body) => (body !== undefined ? m.replace(/^<style\b[^>]*>|<\/style>$/gi, (t) => " ".repeat(t.length)) : " "))
    : src;
  const props = new Map();
  const pairs = [];
  const blockRe = /(?<=^|[{}])([^{}]{1,400})\{([^{}]{0,8000})\}/g;
  let m, guard = 0;
  while ((m = blockRe.exec(css)) !== null && guard++ < 20000) {
    const selector = m[1].trim();
    const body = m[2];
    const local = new Map();
    for (const d of body.matchAll(/--([\w-]{1,64})\s*:\s*([^;]{1,200})/g)) local.set(d[1].toLowerCase(), d[2].trim());
    if (selector.split(",").some((sel) => THEME_SELECTOR_RE.test(sel))) for (const [k, v] of local) props.set(k, v);
    const color = body.match(/(?:^|[;\s])color\s*:\s*([^;!]{1,200})/i)?.[1]?.trim();
    const background = body.match(/(?:^|[;\s])background(?:-color)?\s*:\s*([^;!]{1,200})/i)?.[1]?.trim();
    if (color && background && pairs.length < 500) pairs.push({ selector: selector.slice(0, 60), color, background, index: m.index, local });
  }
  function resolve(value, depth = 0, seen = new Set(), name = null) {
    if (typeof value !== "string" || depth > 8) return null;
    const v = value.trim();
    const ref = v.match(/^var\(\s*--([\w-]{1,64})\s*(?:,\s*(.+))?\)$/i);
    if (ref) {
      const key = ref[1].toLowerCase();
      if (seen.has(key)) return null;
      seen.add(key);
      const next = props.get(key);
      if (next !== undefined) return resolve(next, depth + 1, seen, key);
      return ref[2] ? resolve(ref[2], depth + 1, seen, name) : null;
    }
    if (!COLOR_LITERAL_RE.test(v)) return null;
    const rgb = parseCssColor(v.toLowerCase() === "white" ? "#ffffff" : v.toLowerCase() === "black" ? "#000000" : v);
    return rgb ? { rgb, raw: v, name } : null;
  }
  return {
    props,
    pairs,
    resolve: (value) => resolve(value),
  };
}

// Text of an element up to its closing tag (bounded, linear indexOf; never a lazy cross-document regex).
function elementText(html, lower, openEnd, tag, max = 400) {
  const close = lower.slice(openEnd, openEnd + max).indexOf(`</${tag}`);
  const end = close === -1 ? Math.min(html.length, openEnd + max) : openEnd + close;
  return html.slice(openEnd, end).replace(/<[^<>]*>/g, " ").replace(/&nbsp;|&#160;/gi, " ").replace(/\s+/g, " ").trim();
}

// Gradient stops in the AI-purple band: OKLCH hue 260-330 with chroma > 0.12.
function purpleStops(gradientArgs, cascade) {
  let n = 0;
  for (const c of gradientArgs.matchAll(/#[0-9a-f]{3,8}\b|oklch\([^)]{1,80}\)|rgba?\([^)]{1,80}\)|var\(--[\w-]{1,64}\)/gi)) {
    const rgb = c[0].startsWith("var(") ? cascade.resolve(c[0])?.rgb : parseCssColor(c[0]);
    if (!rgb) continue;
    const o = rgbToOklch(rgb);
    if (o.C > 0.12 && o.H >= 260 && o.H <= 330) n += 1;
  }
  return n;
}

// Length-preserving: comments and (in HTML) everything outside <style> become spaces, so offsets still map to lines.
const blankComments = (s) => s.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, " "));
function styleBlocksOnly(html) {
  const lower = html.toLowerCase();
  const blank = (s) => s.replace(/[^\n]/g, " ");
  let out = "", pos = 0;
  for (;;) {
    const s = lower.indexOf("<style", pos);
    const open = s < 0 ? -1 : lower.indexOf(">", s);
    if (open < 0) break;
    const close = lower.indexOf("</style>", open);
    const end = close < 0 ? html.length : close;
    out += blank(html.slice(pos, open + 1)) + html.slice(open + 1, end);
    pos = end;
  }
  return out + blank(html.slice(pos));
}

const FOCUS_VISIBLE_RE = /:focus-visible[^{]{0,200}\{[^}]{0,400}(?:outline(?:-color|-style|-width)?\s*:(?!\s*(?:none|0)\b)|box-shadow\s*:(?!\s*none\b))/i;

/** Research §6 static lints (T3, W3, W5, W6, W8, W15, W16). Tiers follow the §1.1 grading pass; see rules-catalog.mjs. */
// shortcut: HTML, CSS and SCSS only; .jsx/.tsx markup is not linted here yet.
function platformLints(content, ext, rel, linkedCss, focusFlagged) {
  const out = [];
  const isHtml = ext === ".html" || ext === ".htm";
  const clean = blankComments(content);
  const decls = isHtml ? maskHtmlText(clean) : clean;
  const css = isHtml ? styleBlocksOnly(clean) : clean;
  const print = mediaPrintRanges(decls);
  const add = (rule, tier, at, message, fix) => out.push({ file: rel, line: lineNumberAt(content, at), tier, rule, message, fix });
  const firsts = {};
  const hit = (rule, at, detail) => { (firsts[rule] ||= { at, n: 0, detail }).n += 1; };

  for (const m of decls.matchAll(/\bfont-size\s*:\s*([^;{}"'<>]{1,200})/gi)) {
    if (print.some(([a, b]) => m.index > a && m.index < b)) continue;
    const v = m[1].trim();
    if (/var\(/i.test(v)) continue;
    const vp = /\d(?:[sld]?v(?:w|h|i|b|min|max))\b/i.test(v);
    const other = /\d(?:rem|em|px|%|ch|ex|lh|rlh|pt|cap|ic)\b|\d%/i.test(v);
    if (vp && !other) hit("vw-only-font-size", m.index, v);
    if (/(?:^|[\s(,+*/-])(?:\d*\.)?\d+px\b/i.test(v) && !/^0px$/i.test(v)) hit("no-px-font-size", m.index, v);
    const c = v.match(/^clamp\(\s*((?:\d*\.)?\d+)(rem|em|px)\s*,.*,\s*((?:\d*\.)?\d+)(rem|em|px)\s*\)$/i);
    // shortcut: em counts as rem (16px); upgrade if a page nests em sizes.
    const rem = (n, u) => (u.toLowerCase() === "px" ? Number(n) / 16 : Number(n));
    if (c && rem(c[1], c[2]) > 0 && rem(c[3], c[4]) / rem(c[1], c[2]) > 2.5) hit("font-clamp-ratio", m.index, `${v} (${(rem(c[3], c[4]) / rem(c[1], c[2])).toFixed(2)}x)`);
  }

  // shortcut: a .css file only sees itself, so a :focus-visible rule in another stylesheet is missed; upgrade to a project-wide CSS index if that misfires.
  const hasFocusVisible = FOCUS_VISIBLE_RE.test(css + linkedCss);
  const vtNames = {};
  for (const m of css.matchAll(/([^{}]{1,400})\{([^{}]{0,8000})\}/g)) {
    const selector = m[1].trim(), body = m[2];
    if (selector.split(",").some((s) => /^body$/i.test(s.trim())) && /(?:^|[;\s])color-scheme\s*:/i.test(body)) hit("color-scheme-on-root", m.index, selector);
    // Modern-CSS agent failures (research: modern_web_features.md, MWG failure modes).
    if (/(?:^|[;\s])transition\s*:[^;]*\ballow-discrete\b/i.test(body)) hit("allow-discrete-in-shorthand", m.index, selector.slice(0, 60));
    const tl = body.search(/(?:^|[;\s])animation-(?:timeline|range)\s*:/i);
    if (tl >= 0 && /(?:^|[;\s])animation\s*:/i.test(body.slice(tl + 1))) hit("animation-timeline-before-shorthand", m.index, selector.slice(0, 60));
    if (/(?:^|[;\s])content-visibility\s*:\s*auto\b/i.test(body) && !/(?:^|[;\s])contain-intrinsic-(?:size|block-size|inline-size|height|width)\s*:/i.test(body)) hit("content-visibility-needs-intrinsic-size", m.index, selector.slice(0, 60));
    for (const v of body.matchAll(/(?:^|[;\s])view-transition-name\s*:\s*([\w-]+)/gi)) (vtNames[v[1].toLowerCase()] ||= new Set()).add(selector);
    if (!/(?:^|[;\s])outline(?:-style)?\s*:\s*(?:none|0)\b|(?:^|[;\s])outline-width\s*:\s*0\b/i.test(body)) continue;
    const replacedHere = /:focus/i.test(selector) && /(?:^|[;\s])box-shadow\s*:(?!\s*none\b)|(?:^|[;\s])outline(?:-color|-style|-width)?\s*:(?!\s*(?:none|0)\b)/i.test(body);
    if (!replacedHere && !hasFocusVisible && !focusFlagged) hit("no-outline-none", m.index, selector.slice(0, 60));
  }

  if (isHtml) {
    const imgs = [...decls.matchAll(/<img\b[^<>]*>/gi)];
    const lazy = /\bloading\s*=\s*["']?lazy\b/i;
    const first = imgs[0];
    if (first && lazy.test(first[0])) hit("no-lazy-lcp-image", first.index, "first <img>");
    for (const i of imgs.slice(1)) if (lazy.test(i[0]) && /\bfetchpriority\s*=\s*["']?high\b/i.test(i[0])) hit("no-lazy-lcp-image", i.index, "fetchpriority=high + lazy");
    for (const i of imgs) {
      if (!(/\swidth\s*=/i.test(i[0]) && /\sheight\s*=/i.test(i[0])) && !/\bstyle\s*=\s*["'][^"']*aspect-ratio/i.test(i[0])) hit("img-needs-dimensions", i.index);
    }
    for (const t of decls.matchAll(/<(?:img|source)\b[^<>]*>/gi)) {
      const set = t[0].match(/\bsrcset\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      if (set && /\d\s*w\b/.test(set[1] ?? set[2]) && !/\ssizes\s*=/i.test(t[0])) hit("srcset-needs-sizes", t.index);
    }
    const high = [...decls.matchAll(/<[a-z][\w-]*\b[^<>]*\bfetchpriority\s*=\s*["']?high\b[^<>]*>/gi)];
    if (high.length > 2) { firsts["max-two-fetchpriority-high"] = { at: high[2].index, n: high.length }; }
    for (const d of decls.matchAll(/<dialog\b[^<>]*\brole\s*=\s*["']?dialog\b[^<>]*>/gi)) hit("no-role-dialog-on-dialog", d.index);
  }

  if (isHtml) for (const v of decls.matchAll(/\bstyle\s*=\s*["'][^"']*view-transition-name\s*:\s*([\w-]+)/gi)) (vtNames[v[1].toLowerCase()] ||= new Set()).add(`@${v.index}`);
  for (const [name, sels] of Object.entries(vtNames)) {
    // shortcut: two selectors that never match at the same time still count; waive with a reason if a state machine guarantees it.
    if (sels.size > 1 && !/^(?:none|auto|match-element)$/.test(name)) hit("duplicate-view-transition-name", Math.max(0, content.indexOf(name)), `${name} on ${sels.size} selectors`);
  }

  for (const [rule, { at, n, detail }] of Object.entries(firsts)) {
    const r = ALL_RULES.find((x) => x.id === rule);
    const count = n > 1 ? ` (${n} in this file)` : "";
    add(rule, r.tier, at, `${r.message}${detail ? ` Found: \`${String(detail).slice(0, 80)}\`.` : ""}${count}`, r.fix);
  }
  return out;
}

// DTCG colour tokens (`design27 palette` output) get the same WCAG 2.x gate as the 4-token :root contract.
const DTCG_PAIRS = [
  ...["bg", "surface", "raised"].flatMap((bg) => [
    ...["text", "muted", "link"].map((fg) => [fg, bg, 4.5, "text"]),
    ["accent", bg, 3, "large text / CTA fill"],
    ...["border-strong", "focus"].map((fg) => [fg, bg, 3, "UI"]),
  ]),
  ["on-accent", "accent", 4.5, "text"],
];
function dtcgTokenFindings(cwd) {
  const dir = path.join(designDir(cwd), "tokens");
  if (!fs.existsSync(dir)) return [];
  const rel = path.relative(cwd, path.join(dir, "color.tokens.json"));
  let tokens;
  try {
    tokens = readTokens(cwd);
  } catch (err) {
    return [{ file: path.relative(cwd, dir), line: 1, tier: "SOFT", rule: "dtcg-tokens-invalid", message: `Tokens unreadable: ${String(err?.message || err).slice(0, 160)}.`, fix: "Fix the JSON, or run `design27 palette --yes` to rewrite the colour tokens." }];
  }
  const color = tokens?.color;
  if (!color || typeof color !== "object") return [];
  // A DTCG value is a CSS string, a {hex} / {colorSpace: "srgb", components} object, or a "{group.token}" alias.
  const rgbOf = (t, depth = 0) => {
    const v = t && typeof t === "object" ? t.$value : undefined;
    if (typeof v === "string") {
      const ref = v.match(/^\{([\w.-]{1,200})\}$/);
      if (ref) return depth < 8 ? rgbOf(ref[1].split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), tokens), depth + 1) : null;
      return parseCssColor(v);
    }
    if (v && typeof v === "object") {
      if (typeof v.hex === "string") return parseHex(v.hex);
      if (v.colorSpace === "srgb" && Array.isArray(v.components) && v.components.length >= 3 && v.components.every((x) => typeof x === "number")) return v.components.slice(0, 3).map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255));
    }
    return null;
  };
  const out = [];
  const modes = ["light", "dark"].filter((m) => color[m] && typeof color[m] === "object");
  for (const mode of modes.length ? modes : [null]) {
    const group = mode ? color[mode] : color;
    for (const [fgName, bgName, min, kind] of DTCG_PAIRS) {
      const fg = rgbOf(group[fgName]), bg = rgbOf(group[bgName]);
      if (!fg || !bg) continue;
      const ratio = contrastRatio(fg, bg); // never rounded: 4.499 fails 4.5
      if (ratio >= min) continue;
      const at = mode ? `color.${mode}` : "color";
      const suggested = suggestContrastingHex(fg, bg, min, 0);
      out.push({
        file: rel, line: 1, tier: "HARD", rule: "wcag-contrast-fail",
        message: `DTCG ${at}.${fgName} on ${at}.${bgName} is ${ratio.toFixed(3)}:1 (< ${min}:1, ${kind}).`,
        suggestedColor: suggested,
        fix: suggested ? `Change ${at}.${fgName} to ${suggested}, or run \`design27 palette --yes\` to rebuild the pairs.` : `No ${fgName} lightness passes: change ${at}.${bgName}.`,
      });
    }
  }
  return out;
}

/** Advisory N2 / N10 numbers from the 1440x900 first-viewport screenshot. Never a gate: the thresholds need reference sites. */
async function firstImpression(res) {
  const buf = fs.readFileSync(res.snapshotPath);
  const { width, height } = res.viewport;
  let m = null;
  try {
    const { decodePng } = await import("./lib/png-decode.mjs");
    const img = decodePng(buf);
    m = Number(colourfulness(img.rgba).toFixed(1));
  } catch {
    // decoder missing or the PNG did not decode: report bytes per pixel only
  }
  return { file: path.relative(process.cwd(), res.file), viewport: `${width}x${height}`, bytesPerPixel: Number((buf.length / (width * height)).toFixed(4)), colourfulness: m, advisory: true };
}

export async function runCheck(rawArgs = [], io = { stdout: process.stdout, stderr: process.stderr }) {
  const writeOut = (text) => {
    const out = text.endsWith("\n") ? text : `${text}\n`;
    io.stdout.write(out);
  };
  const writeErr = (text) => {
    const out = text.endsWith("\n") ? text : `${text}\n`;
    io.stderr.write(out);
  };

  const ddIdx = rawArgs.indexOf("--");
  const flagArgs = ddIdx === -1 ? rawArgs : rawArgs.slice(0, ddIdx);
  const positionalAfterDd = ddIdx === -1 ? [] : rawArgs.slice(ddIdx + 1);

  const VALUE_FLAGS = new Set(["--brief", "--snapshots"]);
  const consumedValueIndices = new Set();
  const flagValues = new Map();
  for (let i = 0; i < flagArgs.length; i++) {
    const a = flagArgs[i];
    if (!a.startsWith("-")) continue;
    const eqIdx = a.indexOf("=");
    if (eqIdx !== -1) {
      const base = a.slice(0, eqIdx);
      if (VALUE_FLAGS.has(base)) flagValues.set(base, a.slice(eqIdx + 1));
    } else if (VALUE_FLAGS.has(a) && i + 1 < flagArgs.length) {
      const next = flagArgs[i + 1];
      if (!next.startsWith("-") || /^-\d+(?:\.\d+)?$/.test(next)) {
        flagValues.set(a, next);
        consumedValueIndices.add(i + 1);
        i++;
      }
    }
  }
  const getFlagValue = (flag) => (flagValues.has(flag) ? flagValues.get(flag) : null);

  const jsonMode = flagArgs.includes("--json");
  const sarifMode = flagArgs.includes("--sarif");
  const githubMode = flagArgs.includes("--github");
  const strictMode = flagArgs.includes("--strict");
  const quickMode = flagArgs.includes("--quick");
  const renderMode = flagArgs.includes("--full");
  const doctorMode = flagArgs.includes("--doctor");
  const listRulesMode = flagArgs.includes("--list-rules");
  const reportUnused = flagArgs.includes("--report-unused-ignores");
  const noInlineIgnores = flagArgs.includes("--no-inline-ignores");
  const noCache = flagArgs.includes("--no-cache");
  const unsafeNoSandbox = flagArgs.includes("--unsafe-no-sandbox");

  const tierArg = quickMode ? "quick" : "full";
  const defaultBrief = path.join(process.cwd(), ".design27", "brief.json");
  const briefPath = getFlagValue("--brief") || (!quickMode && fs.existsSync(defaultBrief) ? defaultBrief : null);
  const snapshotsDir = getFlagValue("--snapshots");

  for (let i = 0; i < flagArgs.length; i++) {
    if (consumedValueIndices.has(i)) continue;
    const a = flagArgs[i];
    if (a.startsWith("-")) {
      const base = a.split("=")[0];
      if (!KNOWN_FLAGS.includes(base)) {
        const hint = base === "--medium" ? "Design27 v5 checks web pages only; --medium was removed." : suggestFlag(base);
        const err = { ok: false, error: { code: "unknown_flag", message: `Unknown flag: ${base}`, hint } };
        writeErr(jsonMode ? JSON.stringify(err, null, 2) : `${err.error.message}. ${err.error.hint}`);
        return 1;
      }
    }
  }

  if (flagArgs.includes("--help") || flagArgs.includes("-h")) {
    writeOut(
      `Design 27 Check v${VERSION}\n` +
      `Usage: node scripts/d27-check.mjs <file-or-dir> [--quick | --full] [--brief brief.json]\n` +
      `       [--snapshots dir] [--json|--sarif|--github] [--strict] [--report-unused-ignores]\n` +
      `       [--list-rules] [--doctor] [--no-inline-ignores] [--no-cache] [--unsafe-no-sandbox]\n` +
      `  --quick  quick rules only (static, each edit)\n` +
      `  --full   all rules plus a jailed offline render at 390px, 1440px and 1440x2600 with a scroll-walk\n` +
      `Grades: PASS, PASS-UNVERIFIED (something did not run), FAIL (a HARD rule failed; exit 2).`
    );
    return 0;
  }

  if (listRulesMode) {
    if (jsonMode) {
      writeOut(JSON.stringify(ALL_RULES.map(({ id, tier, speed, message }) => ({ id, tier, speed, message })), null, 2));
    } else {
      writeOut(ALL_RULES.map((r) => `${r.id.padEnd(30)} [${r.tier.padEnd(4)}] (${r.speed}) ${r.message}`).join("\n"));
    }
    return 0;
  }

  if (doctorMode) {
    const { findChromeBinary } = await import("./lib/chrome-cdp.mjs");
    const chromeBinary = findChromeBinary();
    const capabilities = ["static", "brief", "sarif", "github-annotations"];
    if (chromeBinary) capabilities.push("render", "snapshots");
    writeOut(JSON.stringify({
      ok: true,
      version: VERSION,
      node: { version: process.version, ok: true },
      chromeCdp: { available: Boolean(chromeBinary), binary: chromeBinary },
      capabilities,
    }, null, 2));
    return 0;
  }

  const targetArg =
    positionalAfterDd[0] ||
    flagArgs.find((a, i) => !a.startsWith("-") && !consumedValueIndices.has(i));

  if (!targetArg) {
    const err = { ok: false, error: { code: "missing_target", message: "No target file or directory provided.", hint: "Pass a file or directory path, or use --doctor / --list-rules." } };
    if (sarifMode) writeOut(JSON.stringify(buildSarif({ version: VERSION, rules: ALL_RULES, findings: [], executionSuccessful: false }), null, 2));
    else writeErr(jsonMode ? JSON.stringify(err, null, 2) : `${err.error.message} ${err.error.hint}`);
    return 1;
  }

  const targetPath = path.resolve(targetArg);
  if (!fs.existsSync(targetPath)) {
    if (sarifMode) writeOut(JSON.stringify(buildSarif({ version: VERSION, rules: ALL_RULES, findings: [], executionSuccessful: false }), null, 2));
    else writeErr(`Target not found: ${targetPath}`);
    return 1;
  }

  let activeBrief = null;
  let briefHash = "";
  if (briefPath) {
    const resolvedBrief = path.resolve(briefPath);
    if (!fs.existsSync(resolvedBrief)) {
      writeErr(`Brief file not found: ${resolvedBrief}`);
      return 1;
    }
    try {
      activeBrief = JSON.parse(fs.readFileSync(resolvedBrief, "utf8"));
      briefHash = computeFileHash(resolvedBrief);
      if (!activeBrief || typeof activeBrief !== "object" || Array.isArray(activeBrief)) throw new Error("brief must be a JSON object");
      // brief.json may be attacker-controlled: coerce every field the checker reads to the expected shape.
      if (!Array.isArray(activeBrief.assertions)) activeBrief.assertions = [];
      if (activeBrief.bannedDefaults && !Array.isArray(activeBrief.bannedDefaults.fonts)) activeBrief.bannedDefaults.fonts = [];
      const terms = activeBrief.concept?.terms;
      activeBrief.concept = { terms: Array.isArray(terms) ? terms.filter((t) => typeof t === "string" && t.trim()).slice(0, 20).map((t) => t.slice(0, 60)) : [] };
      if (typeof activeBrief.surfaceMode !== "string") activeBrief.surfaceMode = undefined;
    } catch (err) {
      writeErr(`Invalid JSON in brief ${resolvedBrief}: ${err.message}`);
      return 1;
    }
  }


  function collectFiles(entry, depth = 0) {
    if (depth > MAX_DIR_DEPTH) return [];
    const lstat = fs.lstatSync(entry);
    if (lstat.isSymbolicLink() && depth > 0) return [];
    if (lstat.isFile()) return lstat.size > MAX_FILE_BYTES ? [] : [entry];
    if (!lstat.isDirectory()) return [];
    const out = [];
    for (const dirent of fs.readdirSync(entry, { withFileTypes: true })) {
      if (dirent.isSymbolicLink() || IGNORE_DIRS.has(dirent.name)) continue;
      const full = path.join(entry, dirent.name);
      if (dirent.isDirectory()) {
        out.push(...collectFiles(full, depth + 1));
      } else if (dirent.isFile()) {
        const ext = path.extname(dirent.name).toLowerCase();
        if (EXTENSIONS.has(ext) && fs.statSync(full).size <= MAX_FILE_BYTES) out.push(full);
      }
    }
    return out;
  }

  const findings = [];
  const suppressed = [];
  const files = collectFiles(targetPath);
  findings.push(...dtcgTokenFindings(process.cwd()));
  const servedRoot = fs.statSync(targetPath).isDirectory() ? path.resolve(targetPath) : path.dirname(path.resolve(targetPath));
  const cacheDir = noCache ? null : resolveRepoCacheDir(process.cwd());
  const rulesetHash = cacheDir ? getRulesetHash() : "";
  let cacheHits = 0;
  let cacheMisses = 0;

  for (const file of files) {
    const rel = path.relative(process.cwd(), file);
    const ext = path.extname(file).toLowerCase();

    const bypass = !cacheDir || shouldBypassCache({ render: renderMode, noCache, relPath: rel });
    let cacheKey = null;
    if (!bypass) {
      const st = fs.statSync(file);
      cacheKey = buildCacheKey({
        relPath: rel,
        size: st.size,
        mtimeMs: st.mtimeMs,
        rulesetHash,
        effectiveMedium: "web",
        tierArg,
        noInlineIgnores,
        reportUnused,
        briefHash,
      });
      const cached = readCacheEntry(cacheDir, cacheKey);
      if (cached && Array.isArray(cached.findings) && Array.isArray(cached.suppressed)) {
        findings.push(...cached.findings);
        suppressed.push(...cached.suppressed);
        cacheHits += 1;
        continue;
      }
      cacheMisses += 1;
    }

    const fileFindings = [];
    const fileSuppressed = [];
    const recordFinding = (finding, directives) => {
      if (!noInlineIgnores && directives) {
        const matched = matchIgnore(directives, finding.rule, finding.line, finding.tier);
        if (matched?.hardRefused) {
          fileFindings.push(finding, {
            file: finding.file, line: matched.line, tier: "SOFT", rule: "waiver-on-hard",
            message: `Waiver for HARD rule \`${finding.rule}\` silences nothing; HARD rules cannot be waived.`,
            fix: "Fix the HARD finding and delete the waiver comment.",
          });
          return;
        }
        if (matched) {
          fileSuppressed.push({ file: finding.file, line: finding.line, rule: finding.rule, reason: matched.reason || "inline-ignore" });
          return;
        }
      }
      fileFindings.push(finding);
    };

    const content = fs.readFileSync(file, "utf8");
    const linkedCss = [".html", ".htm"].includes(ext) ? readLinkedCss(content, file, servedRoot) : "";
    const directives = noInlineIgnores ? [] : parseIgnores(content);
    const lines = content.split(/\r?\n/);
    const isCodeFile = CODE_EXTENSIONS.has(ext) || ext === ".svg";
    const hasCutoutArch = hasActiveCutoutArchitecture(content);
    // Mascot rules apply to any page that declares a mascot SVG.
    const isMascotPage = /\bdata-(?:d27-)?mascot\b|<svg\b[^<>]{0,300}\b(?:id|class)\s*=\s*["'][^"']{0,80}mascot/i.test(content);
    // CSS/JS rules must not fire on prose that merely mentions `transition: all`: blank HTML text nodes for them.
    const codeLines = [".html", ".htm"].includes(ext) ? maskHtmlText(content).split(/\r?\n/) : lines;

    if (isCodeFile) {
      const starter = ext === ".svg" ? null : starterFinding(content, rel);
      if (starter) recordFinding(starter, directives);
      const gaming = checkerGamingHit(content, ext);
      if (gaming) {
        recordFinding({
          file: rel, line: lineNumberAt(content, gaming.index), tier: "HARD", rule: "checker-gaming",
          message: `Page code tampers with what the checker reads (\`${gaming[0].slice(0, 60)}\`).`,
          fix: "Delete code that patches DOM measurement APIs or sniffs headless browsers.",
        }, directives);
      }
      lines.forEach((line, idx) => {
        if (line.length > 4000) return;
        const lineNum = idx + 1;
        const lineForRules = (codeLines[idx] ?? line).replace(STRIP_D27_COMMENT_RE, "");
        const markupLine = line.replace(STRIP_D27_COMMENT_RE, "");
        for (const rule of LINE_RULES) {
          if (quickMode && rule.speed !== "quick") continue;
          if (!rule.regex) continue;
          if (rule.regex.test(rule.markup ? markupLine : lineForRules)) {
            recordFinding({ file: rel, line: lineNum, tier: rule.tier, rule: rule.id, message: rule.message, fix: rule.fix }, directives);
          }
        }

        if (!/^\s*(?:\/\/|\/\*|\*|<!--)/.test(lineForRules)) {
          if (/\bscale(?:3d|X|Y)?\s*\(\s*0(?:\s*,\s*0(?:\s*,\s*0)?)?\s*\)/i.test(lineForRules) && !EXIT_STATE_RE.test(lineForRules)) {
            recordFinding({
              file: rel, line: lineNum, tier: "SOFT", rule: "no-scale-zero-entrance",
              message: "UI animation uses `scale(0)` which looks artificial and disconnected from trigger geometry.",
              fix: "Animate from `scale(0.95)` to `scale(1)` anchored to the trigger `transform-origin`.",
            }, directives);
          }

          if (/\bease-in(?!-out)\b/i.test(lineForRules) && !EXIT_STATE_RE.test(lineForRules)) {
            const durMs = parseDurationMs(lineForRules);
            if (durMs !== null && durMs > 220) {
              recordFinding({
                file: rel, line: lineNum, tier: "SOFT", rule: "no-ease-in-ui-entrance",
                message: `UI transition/animation (${durMs}ms) uses \`ease-in\` on entrance (> 220ms feels sluggish).`,
                fix: "Use `cubic-bezier(0.16, 1, 0.3, 1)` or `ease-out` under 300ms; reserve `ease-in` for exits.",
              }, directives);
            }
          }
        }

        if (/\bfilter\s*:[^;\n]*\bbrightness\(\s*0(?:\.0+)?\s*\)/i.test(lineForRules) && !hasCutoutArch) {
          recordFinding({
            file: rel, line: lineNum,
            tier: isMascotPage ? "HARD" : "SOFT",
            rule: "no-blind-silhouette-filter",
            message: "`filter: brightness(0)` silhouettes flatten interior features into a solid blob without an active `<mask>` or `var(--m-cut)`/`var(--sil-bg)`.",
            fix: "Invert interior features with `--m-fill` / `--m-cut` CSS custom properties or an active `<mask>` cutout.",
          }, directives);
        }
      });

      const ruleBlockRe = /(?<=^|[{}])([^{}]+)\{([^{}]+)\}/g;
      const printRanges = mediaPrintRanges(content);
      let m;
      while ((m = ruleBlockRe.exec(content)) !== null) {
        const selector = m[1];
        const body = m[2];
        const lineNum = lineNumberAt(content, m.index);
        const inPrint = printRanges.some(([a, b]) => m.index > a && m.index < b);

        if (!inPrint && /(?:^|[\s,])body(?:\s|$|,)/i.test(selector) && /\bfont-size\s*:\s*(?:[0-9]|1[0-5])(?:\.\d+)?px\b/i.test(body)) {
          recordFinding({
            file: rel, line: lineNum, tier: "HARD", rule: "body-font-floor",
            message: "Body copy is below the 16px floor (static CSS).",
            fix: "Set `body { font-size: clamp(1rem, 0.25vw + 0.95rem, 1.125rem); }` (`>= 16px`).",
          }, directives);
        }

        if (!quickMode) {
          if (!EXIT_STATE_RE.test(selector) &&
              /\b(?:transition|animation)-timing-function\s*:\s*ease-in(?!-out)\b/i.test(body)) {
            const durMs = parseDurationMs(body);
            if (durMs !== null && durMs > 220) {
              const alreadyFlagged = fileFindings.some((f) => f.file === rel && f.line === lineNum && f.rule === "no-ease-in-ui-entrance");
              if (!alreadyFlagged) {
                recordFinding({
                  file: rel, line: lineNum, tier: "SOFT", rule: "no-ease-in-ui-entrance",
                  message: `CSS block \`${selector.trim().slice(0, 40)}\` uses \`ease-in\` with ${durMs}ms duration (> 220ms).`,
                  fix: "Switch entrance timing to `cubic-bezier(0.16, 1, 0.3, 1)` or `ease-out`.",
                }, directives);
              }
            }
          }
        }
      }
    }

    if (isCodeFile) {
      const codeText = codeLines.join("\n").replace(STRIP_D27_COMMENT_RE, "");
      const gradCascade = buildCascade(stripCommentsForAnalysis(content));
      const gradRe = /\b(?:repeating-)?(?:linear|radial|conic)-gradient\(/gi;
      let g, gCount = 0;
      while ((g = gradRe.exec(codeText)) !== null && gCount++ < 200) {
        let depth = 1, i = g.index + g[0].length;
        while (i < codeText.length && depth > 0 && i - g.index < 1000) {
          if (codeText[i] === "(") depth += 1;
          else if (codeText[i] === ")") depth -= 1;
          i += 1;
        }
        if (purpleStops(codeText.slice(g.index + g[0].length, i), gradCascade) >= 2) {
          recordFinding({
            file: rel, line: lineNumberAt(codeText, g.index), tier: "SOFT", rule: "no-purple-slop-gradient",
            message: "Gradient has 2+ stops in the AI-purple band (OKLCH hue 260-330, chroma > 0.12).",
            fix: "Use the brief world's palette: one accent from `:root` tokens, or a flat surface.",
          }, directives);
        }
      }
    }

    if ([".html", ".htm", ".jsx", ".tsx", ".vue", ".svelte"].includes(ext)) {
      for (const f of classRuleFindings(content.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, " ")), rel)) recordFinding(f, directives);
      const markup = stripCommentsForAnalysis(content);
      const lower = markup.toLowerCase();
      const openRe = /<(button|a|h[1-3]|li|[a-z][\w-]*)\b([^<>]{0,512})>/gi;
      let o, seen = 0;
      let emojiHit = false;
      while ((o = openRe.exec(markup)) !== null && seen++ < 20000) {
        const tag = o[1].toLowerCase();
        const attrs = o[2];
        const isIconish = /\bclass(?:Name)?\s*=\s*["'][^"']*icon/i.test(attrs);
        const isControl = tag === "button" || tag === "a" || /^h[1-3]$/.test(tag);
        if (!isControl && tag !== "li" && !isIconish) continue;
        const text = elementText(markup, lower, o.index + o[0].length, tag);
        if (!emojiHit && (tag === "li" ? PICTO_RE.test(text.slice(0, 2)) : PICTO_RE.test(isIconish && !isControl ? text.slice(0, 8) : text))) {
          emojiHit = true;
          recordFinding({
            file: rel, line: lineNumberAt(markup, o.index), tier: "SOFT", rule: "no-emoji-ui-icon",
            message: `Emoji used as a UI icon inside <${tag}>.`,
            fix: "Remove the emoji or use one monoline SVG icon set (16-18px, 1.5px stroke, `currentColor`).",
          }, directives);
        }
        if (tag === "button" || tag === "a") {
          const label = text.replace(/[\s\u2192\u203a\u00bb>!.]+$/u, "").toLowerCase();
          if (GENERIC_LABELS.has(label)) {
            recordFinding({
              file: rel, line: lineNumberAt(markup, o.index), tier: "SOFT", rule: "no-generic-microcopy",
              message: `Control label "${text.slice(0, 40)}" is generic.`,
              fix: "Name the verb and the object: `Reserve a unit`, `Read the pricing`, `Send order`.",
            }, directives);
          }
        }
      }
      for (const inp of markup.matchAll(/<input\b[^<>]{0,512}\btype\s*=\s*["']?(?:submit|button)["']?[^<>]{0,512}>/gi)) {
        const val = inp[0].match(/\bvalue\s*=\s*["']([^"']{0,80})["']/i)?.[1]?.trim().toLowerCase();
        if (val && GENERIC_LABELS.has(val)) {
          recordFinding({
            file: rel, line: lineNumberAt(markup, inp.index), tier: "SOFT", rule: "no-generic-microcopy",
            message: `Control label "${val}" is generic.`,
            fix: "Name the verb and the object: `Reserve a unit`, `Read the pricing`, `Send order`.",
          }, directives);
        }
      }
    }

    if ([".html", ".htm", ".css", ".scss", ".svg"].includes(ext)) {
      if ([".html", ".htm", ".css", ".scss"].includes(ext)) {
        if (!quickMode) {
          // Comments stripped first: `/* TODO: prefers-reduced-motion */` is not a fallback.
          const codeOnly = stripCommentsForAnalysis(content);
          const hasAnimation = /@keyframes\b|\banimation\s*:/.test(codeOnly);
          const hasReducedMotion = /prefers-reduced-motion/.test(codeOnly + linkedCss);
          if (hasAnimation && !hasReducedMotion) {
            recordFinding({
              file: rel, line: 1, tier: "HARD", rule: "require-reduced-motion",
              message: "CSS animation/keyframes declared without a `prefers-reduced-motion: reduce` fallback.",
              fix: "Add `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; } }`.",
            }, directives);
          }

          // WCAG 2.2.2: a loop that never ends needs a stop for people who never set reduced motion.
          const loopsForever = /\banimation(?:-iteration-count)?\s*:[^;{}]*\binfinite\b/i.test(codeOnly);
          const canPause = /animation-play-state\s*:\s*paused/i.test(codeOnly + linkedCss) || /\bdata-d27-pause\b/i.test(content);
          if (loopsForever && !canPause) {
            recordFinding({
              file: rel, line: 1, tier: "SOFT", rule: "infinite-animation-needs-pause",
              message: "A CSS animation loops forever (`infinite`) and the page has no way to pause it (WCAG 2.2.2).",
              fix: "Add a pause button that sets `animation-play-state: paused` (mark it `data-d27-pause`), or stop the loop after 5 s. A loading spinner may waive this.",
            }, directives);
          }

          const hasInteractive = /<(?:button|a|input|select)\b/i.test(content);
          const hasFocusVisible = /:focus-visible[^{]{0,200}\{[^}]{0,400}(?:outline(?:-color|-style|-width)?\s*:(?!\s*(?:none|0)\b)|box-shadow\s*:(?!\s*none\b))/i.test(codeOnly + linkedCss);
          const removesFocus = /:focus(?!-within)[^{]{0,200}\{[^}]{0,400}outline(?:-style|-width)?\s*:\s*(?:none|0)\b/i.test(codeOnly);
          if (hasInteractive && removesFocus && !hasFocusVisible) {
            recordFinding({
              file: rel, line: 1, tier: "HARD", rule: "require-focus-visible",
              message: "Focus outline removed (`:focus { outline: none }`) with no visible `:focus-visible` replacement.",
              fix: "Keep `:focus-visible { outline: 2px solid var(--accent-focal, currentColor); outline-offset: 2px; }`.",
            }, directives);
          } else if (hasInteractive && /<style\b/i.test(content) && !hasFocusVisible) {
            recordFinding({
              file: rel, line: 1, tier: "HARD", rule: "require-focus-visible",
              message: "Interactive elements styled without an explicit `:focus-visible` indicator.",
              fix: "Add `:focus-visible { outline: 2px solid var(--accent-focal, currentColor); outline-offset: 2px; }`.",
            }, directives);
          }
        }

        // Tokens may be hex, oklch(), rgb() or a var() chain under any custom property name.
        const cascade = buildCascade(stripCommentsForAnalysis(content));
        const tokenValue = (name) => cascade.resolve(`var(--${name})`)?.raw;
        // The v5 4-token contract, or the `design27 palette` names (--d27-bg / --d27-text / --d27-muted).
        const pick = (...names) => { for (const n of names) { const v = tokenValue(n); if (v) return [v, `--${n}`]; } return [undefined, `--${names[0]}`]; };
        const [canvasHex, canvasName] = pick("surface-canvas", "d27-bg");
        const [inkPrimaryHex, inkPrimaryName] = pick("ink-primary", "d27-text");
        const [inkSecondaryHex, inkSecondaryName] = pick("ink-secondary", "d27-muted");
        const unsolvable = `no ink lightness passes on this canvas: change ${canvasName}`;
        const primaryMinRatio = activeBrief?.surfaceMode === "guide" ? 7.0 : 4.5;
        if (canvasHex && inkPrimaryHex) {
          const bg = parseCssColor(canvasHex), fg = parseCssColor(inkPrimaryHex);
          if (bg && fg) {
            const ratio = contrastRatio(fg, bg);
            const apcaLc = computeApcaLc(fg, bg);
            if (ratio < primaryMinRatio) {
              const suggested = suggestContrastingHex(fg, bg, primaryMinRatio, 75);
              recordFinding({
                file: rel, line: 1, tier: "HARD", rule: "wcag-contrast-fail",
                message: `${inkPrimaryName} (${inkPrimaryHex}) on ${canvasName} (${canvasHex}) has ratio ${ratio.toFixed(2)}:1 (< ${primaryMinRatio.toFixed(1)}:1 floor, APCA Lc=${apcaLc}).`,
                suggestedColor: suggested,
                fix: suggested ? `Change ${inkPrimaryName} from ${inkPrimaryHex} to ${suggested}.` : unsolvable,
              }, directives);
            } else if (Math.abs(apcaLc) < 75) {
              const suggested = suggestContrastingHex(fg, bg, primaryMinRatio, 75);
              recordFinding({
                file: rel, line: 1, tier: "SOFT", rule: "apca-contrast-fail",
                message: `${inkPrimaryName} (${inkPrimaryHex}) on ${canvasName} (${canvasHex}) fails APCA body floor (Lc=${apcaLc}, |Lc| < 75).`,
                suggestedColor: suggested,
                fix: suggested ? `Increase perceptual contrast by updating ${inkPrimaryName} toward ${suggested}.` : unsolvable,
              }, directives);
            }
          }
        }
        if (canvasHex && inkSecondaryHex) {
          const bg = parseCssColor(canvasHex), fg = parseCssColor(inkSecondaryHex);
          if (bg && fg) {
            const ratio = contrastRatio(fg, bg);
            const apcaLc = computeApcaLc(fg, bg);
            if (ratio < 4.5) {
              const suggested = suggestContrastingHex(fg, bg, 4.5, 75);
              recordFinding({
                file: rel, line: 1, tier: "HARD", rule: "wcag-contrast-fail",
                message: `${inkSecondaryName} (${inkSecondaryHex}) on ${canvasName} (${canvasHex}) has ratio ${ratio.toFixed(2)}:1 (< 4.5:1 floor, APCA Lc=${apcaLc}).`,
                suggestedColor: suggested,
                fix: suggested ? `Change ${inkSecondaryName} from ${inkSecondaryHex} to ${suggested}.` : unsolvable,
              }, directives);
            } else if (Math.abs(apcaLc) < 75) {
              // APCA: Lc 75 is the minimum for body-size text; secondary ink carries 14-16px meta and small labels.
              const suggested = suggestContrastingHex(fg, bg, 4.5, 75);
              recordFinding({
                file: rel, line: 1, tier: "SOFT", rule: "apca-contrast-fail",
                message: `${inkSecondaryName} (${inkSecondaryHex}) on ${canvasName} (${canvasHex}) fails APCA body-text floor (Lc=${apcaLc}, |Lc| < 75).`,
                suggestedColor: suggested,
                fix: suggested ? `Increase perceptual contrast by updating ${inkSecondaryName} toward ${suggested}.` : unsolvable,
              }, directives);
            }
          }
        }
        const reportedPairs = new Set([`${inkPrimaryHex}|${canvasHex}`, `${inkSecondaryHex}|${canvasHex}`]);
        for (const pair of cascade.pairs) {
          const fg = cascade.resolve(pair.color), bg = cascade.resolve(pair.background);
          if (!fg?.rgb || !bg?.rgb || reportedPairs.has(`${fg.raw}|${bg.raw}`)) continue;
          reportedPairs.add(`${fg.raw}|${bg.raw}`);
          const ratio = contrastRatio(fg.rgb, bg.rgb);
          if (ratio >= 4.5) continue;
          const suggested = suggestContrastingHex(fg.rgb, bg.rgb, 4.5, 60);
          const fgName = fg.name ? `--${fg.name}` : "color";
          recordFinding({
            file: rel, line: lineNumberAt(content, pair.index), tier: "HARD", rule: "wcag-contrast-fail",
            message: `\`${pair.selector}\` text ${fg.raw} on ${bg.raw} has ratio ${ratio.toFixed(2)}:1 (< 4.5:1).`,
            suggestedColor: suggested,
            fix: suggested ? `Change ${fgName} from ${fg.raw} to ${suggested}.` : `no text lightness passes on this background: change ${bg.name ? `--${bg.name}` : "the background"}`,
          }, directives);
        }
      }

      if ([".html", ".htm"].includes(ext)) {
        const eyebrowRe = /<(span|div|p|small|strong|em)\b([^<>]{0,512})>([^<]{1,140})<\/\1>\s*<h[1-6]\b/gi;
        const eyebrowMatches = [];
        const genericEyebrowLines = [];
        const codeOnlyHtml = stripCommentsForAnalysis(content);
        const imgNoAlt = codeOnlyHtml.match(/<img\b(?![^<>]*\balt\s*=)[^<>]*>/i);
        if (imgNoAlt) {
          recordFinding({
            file: rel, line: lineNumberAt(content, content.indexOf(imgNoAlt[0])), tier: "HARD", rule: "require-img-alt",
            message: "`<img>` without an `alt` attribute (WCAG 1.1.1).",
            fix: "Add descriptive `alt`, or `alt=\"\"` for decorative images.",
          }, directives);
        }
        if (/<html\b(?![^<>]*\blang\s*=)[^<>]*>/i.test(codeOnlyHtml)) {
          recordFinding({
            file: rel, line: 1, tier: "HARD", rule: "require-html-lang",
            message: "`<html>` without a `lang` attribute (WCAG 3.1.1).",
            fix: "Add `<html lang=\"en\">` (or the page language).",
          }, directives);
        }
        if (!quickMode) {
          const rootTok = (name) => parseCssColor(content.match(new RegExp(`--${name}\\s*:\\s*(#[0-9a-f]{3,6}\\b|oklch\\([^)]{1,80}\\)|rgba?\\([^)]{1,80}\\))`, "i"))?.[1]);
          const canvasRgb = rootTok("surface-canvas") || rootTok("bg") || rootTok("background");
          const accentRgb = rootTok("accent-focal") || rootTok("accent");
          const darkOrange = canvasRgb && accentRgb && rgbToOklch(canvasRgb).L < 0.2 &&
            (() => { const a = rgbToOklch(accentRgb); return a.C > 0.15 && a.H >= 25 && a.H <= 60; })();
          const defaultDisplay = codeOnlyHtml.match(/font-family\s*:\s*["']?(Geist|Inter(?: Tight)?)\b/i)?.[1];
          const dealt = [activeBrief?.primary, activeBrief?.alternate].some((w) => w?.fonts?.display && defaultDisplay && w.fonts.display.toLowerCase() === defaultDisplay.toLowerCase());
          if ((darkOrange || defaultDisplay) && !dealt) {
            recordFinding({
              file: rel, line: 1, tier: "SOFT", rule: "convergence-signature",
              message: `AI-default convergence signature: ${[darkOrange && "near-black canvas + orange accent", defaultDisplay && `\`${defaultDisplay}\` type`].filter(Boolean).join(" and ")}.`,
              fix: "Run `d27 brief --prompt-file brief.txt` for a world, or waive with a reason on record.",
            }, directives);
          }
        }
        let em;
        while ((em = eyebrowRe.exec(content)) !== null) {
          const attrs = em[2];
          const innerText = em[3].replace(/<[^<>]+>/g, "").trim();
          const hasEyebrowClass = /\bclass\s*=\s*["'][^"']*(?:eyebrow|kicker|overline|meta|section-tag|badge|tag|cap|label)[^"']*["']/i.test(attrs);
          const hasUppercaseStyle = /text-transform\s*:\s*uppercase|\buppercase\b/i.test(attrs);
          const isAllCapsShort = /^[A-Z0-9\s/·•\-—:]{2,45}$/.test(innerText) && /[A-Z]{2,}/.test(innerText);
          if (hasEyebrowClass || hasUppercaseStyle || isAllCapsShort) {
            eyebrowMatches.push(lineNumberAt(content, em.index));
            if (/^(?:features|what it does|how it works)$/i.test(innerText)) genericEyebrowLines.push(lineNumberAt(content, em.index));
          }
        }
        for (const f of heroAndGridFindings(codeOnlyHtml, content, rel)) recordFinding(f, directives);
        const genericEyebrow = genericEyebrowLines[0];
        if (eyebrowMatches.length >= 4 || genericEyebrow) {
          recordFinding({
            file: rel, line: eyebrowMatches.length >= 4 ? eyebrowMatches[3] : genericEyebrow, tier: "SOFT", rule: "no-eyebrow-spam",
            message: `Found ${eyebrowMatches.length} tracked-uppercase eyebrow/meta tags stamped before headings.`,
            fix: "Limit section eyebrows to 1-2 structural landmarks; vary section openings without mechanical kickers.",
          }, directives);
        }
      }

      if (!quickMode) {
        const svgMatches = findSvgBlocks(content);
        for (const sm of svgMatches) {
          const svg = sm[0];
          const svgLine = lineNumberAt(content, sm.index);
          const namedGroups = (svg.match(/<g\b[^<>]*\bid\s*=\s*["'][^"']+["']/gi) || []).length;
          if (
            !/data-asset\s*=\s*["']verified["']/i.test(svg) &&
            !/data-d27-allow/i.test(svg) &&
            !/\bdata-mascot\b/i.test(svg) &&
            !/\bdata-d27-figure\s*=/i.test(svg) && // Cutfold output: generated and checked by validateFigure
            namedGroups < 3
          ) {
            const primitives = (svg.match(/<(?:path|circle|ellipse|polygon|polyline|rect)\b/gi) || []).length;
            if (primitives > 12) {
              recordFinding({
                file: rel, line: svgLine, tier: "SOFT", rule: "no-freehand-svg-clipart",
                message: `Inline <svg> has ${primitives} primitives without >= 3 named <g id> groups or \`data-asset="verified"\`.`,
                fix: "Organize mascot anatomy into named `<g id=\"...\">` groups, simplify diagram primitives, or mark `data-asset=\"verified\"`.",
              }, directives);
            }
          }
        }

        if (isMascotPage && svgMatches.length > 0) {
          const primarySvgMatch =
            svgMatches.find((m) => /\bdata-(?:d27-)?mascot\b|\b(?:id|class)\s*=\s*["'][^"']{0,80}mascot/i.test(m[0])) ||
            svgMatches.reduce((best, cur) => (cur[0].length > best[0].length ? cur : best), svgMatches[0]);
          const primarySvg = primarySvgMatch[0];
          const primaryLine = lineNumberAt(content, primarySvgMatch.index);

          if (!/\bviewBox\s*=\s*["'][^"']+["']/i.test(primarySvg)) {
            recordFinding({
              file: rel, line: primaryLine,
              tier: isMascotPage ? "HARD" : "SOFT",
              rule: "require-svg-named-groups",
              message: "Primary mascot <svg> is missing a `viewBox` attribute (breaks responsive & 16px silhouette scaling).",
              fix: 'Add `viewBox="0 0 400 400"` to the primary mascot `<svg>`.',
            }, directives);
          }

          const groupOpenRe = /<g\b[^<>]*\bid\s*=\s*["']([^"']+)["'][^<>]*>/gi;
          const semanticGroups = new Set();
          let gm;
          let groupsSeen = 0;
          while ((gm = groupOpenRe.exec(primarySvg)) !== null && groupsSeen++ < 64) {
            const gid = gm[1].trim();
            if (/^(?:g|group|layer|untitled)\d*$/i.test(gid)) continue;
            const block = extractTagBlock(primarySvg, gm.index);
            if (/<(?:path|circle|ellipse|polygon|polyline|rect|line|text|use)\b/i.test(block)) {
              semanticGroups.add(gid.toLowerCase());
            }
          }
          const stockParts = [...semanticGroups].filter((g) => /^(?:ears?|cheeks?|blush)$/.test(g));
          if (stockParts.length) {
            recordFinding({
              file: rel, line: primaryLine, tier: "SOFT", rule: "no-generic-mascot-features",
              message: `Mascot uses stock cute-animal parts (${stockParts.map((g) => "#" + g).join(", ")}).`,
              fix: "Derive anatomy from the 2-noun domain metaphor (references/mascot.md) unless the brief names an animal.",
            }, directives);
          }
          if (semanticGroups.size < 4) {
            recordFinding({
              file: rel,
              line: primaryLine,
              tier: isMascotPage ? "HARD" : "SOFT",
              rule: "require-svg-named-groups",
              message: `Primary mascot <svg> has ${semanticGroups.size} non-empty semantic <g id="..."> group(s) (minimum 4 required).`,
              fix: "Split mascot anatomy into >= 4 non-empty semantic `<g id=\"...\">` groups (e.g. `#chassis`, `#eyes`, `#mouth`, `#badge`).",
            }, directives);
          }
        }
      }

      const isFrameworkPage = FRAMEWORK_PAGES.has(path.basename(file).toLowerCase());
      if (!quickMode && activeBrief && [".html", ".htm", ".css", ".scss"].includes(ext)) {
        const worlds = [activeBrief.primary, activeBrief.alternate].filter((w) => w && typeof w === "object" && w.tokens);
        const rootBody = content.match(/:root\s*\{([^}]*)\}/)?.[1];
        if (worlds.length && rootBody) {
          const tok = (name) => parseCssColor(rootBody.match(new RegExp(`--${name}\\s*:\\s*(#[0-9a-f]{3,6}\\b|oklch\\([^)]{1,80}\\)|rgba?\\([^)]{1,80}\\))`, "i"))?.[1]);
          const lab = (rgb) => { const o = rgbToOklch(rgb); const h = (o.H * Math.PI) / 180; return [o.L, o.C * Math.cos(h), o.C * Math.sin(h)]; };
          // OKLab distance 0.04 ~ a clearly visible step: tolerates emotion tuning and rounding, not a new palette.
          const near = (a, hex) => { const b = parseCssColor(hex); if (!a || !b) return false; const [x, y] = [lab(a), lab(b)]; return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 0.04; };
          const canvas = tok("surface-canvas"), accent = tok("accent-focal");
          const usesWorld = worlds.some((w) => near(canvas, w.tokens.surfaceCanvas) && near(accent, w.tokens.accentFocal));
          const display = worlds.map((w) => w.fonts?.display).filter((f) => typeof f === "string" && f.length < 64);
          const usesFont = display.some((f) => new RegExp(`font-family\\s*:[^;]{0,200}${escapeRegExp(f)}`, "i").test(content));
          if ((canvas || accent) && (!usesWorld || (display.length && !usesFont))) {
            recordFinding({
              file: rel, line: lineNumberAt(content, content.indexOf(":root")), tier: "SOFT", rule: "brief-world-drift",
              message: `Output drifted from the dealt world (${worlds.map((w) => w.slug).join(" / ")}): ${[!usesWorld && "canvas/accent tokens differ", display.length && !usesFont && `display face is not ${display.join(" or ")}`].filter(Boolean).join("; ")}.`,
              fix: "Use the dealt world's `surfaceCanvas`, `accentFocal` and display face, or log the override: `/* d27-allow: brief-world-drift — reason */`.",
            }, directives);
          }
        }
        if (!isFrameworkPage && /<style\b/i.test(content) && !/:root\s*\{/.test(content + linkedCss)) {
          recordFinding({
            file: rel, line: 1, tier: "HARD", rule: "brief-require-tokens",
            message: `Active brief (${activeBrief.primary?.slug}) requires semantic \`:root\` tokens.`,
            fix: "Declare `--surface-canvas`, `--ink-primary`, `--ink-secondary`, and `--accent-focal` inside `:root { ... }` (paste the brief `rootCss`).",
          }, directives);
        }
        // Only the first family is a choice; the rest of a list is fallback (system-ui expansions included).
        const firstFamilies = new Set([...content.matchAll(/font-family\s*:\s*([^;}{]{1,512})/gi)].map((m) => m[1].split(",")[0].trim().replace(/^["']|["']$/g, "").toLowerCase()));
        for (const bannedFont of activeBrief.bannedDefaults?.fonts || []) {
          if (typeof bannedFont !== "string" || bannedFont.length === 0 || bannedFont.length > 128) continue;
          if (firstFamilies.has(bannedFont.toLowerCase()) && !SYSTEM_STACK_NAMES.has(bannedFont.toLowerCase())) {
            recordFinding({
              file: rel, line: 1, tier: "HARD", rule: "brief-banned-default-used",
              message: `Built CSS uses banned default font \`${bannedFont}\` from active brief.`,
              fix: `Swap \`${bannedFont}\` for dealt brief typography (${activeBrief.primary?.fonts?.body || "stage 3 token"}).`,
            }, directives);
          }
        }
        if (activeBrief.bannedCliche?.id === "no-beige-cosplay" && /#F7F6F2/i.test(content) && /#C9350D/i.test(content)) {
          recordFinding({
            file: rel, line: 1, tier: "SOFT", rule: "brief-banned-cliche",
            message: "Output tripped dealt banned cliché (`no-beige-cosplay`).",
            fix: `Recalibrate palette to match dealt direction: ${activeBrief.primary?.surfaceWorld}.`,
          }, directives);
        }
        if (activeBrief.bannedCliche?.id === "no-devtools-teal" && /#090B10/i.test(content) && /#2DD4BF/i.test(content)) {
          recordFinding({
            file: rel, line: 1, tier: "SOFT", rule: "brief-banned-cliche",
            message: "Output tripped dealt banned cliché (`no-devtools-teal`).",
            fix: `Recalibrate palette to match dealt direction: ${activeBrief.primary?.surfaceWorld}.`,
          }, directives);
        }
      }
    }

    if ([".html", ".htm", ".css", ".scss"].includes(ext)) {
      const focusFlagged = fileFindings.some((f) => f.rule === "require-focus-visible");
      for (const f of platformLints(content, ext, rel, linkedCss, focusFlagged)) recordFinding(f, directives);
    }

    if ([".html", ".htm"].includes(ext)) {
      auditCopy({ content, rel, directives, recordFinding });
      for (const f of placeholderFindings(content, rel)) recordFinding(f, directives);
      for (const f of headlineFindings(content, rel, activeBrief)) recordFinding(f, directives);
      const carry = FRAMEWORK_PAGES.has(path.basename(file).toLowerCase()) ? null : conceptCarryFinding(content, rel, activeBrief);
      if (carry) recordFinding(carry, directives);
    }

    if (reportUnused && !noInlineIgnores) {
      fileFindings.push(...getUnusedIgnores(directives, rel));
    }

    findings.push(...fileFindings);
    suppressed.push(...fileSuppressed);
    if (!bypass && cacheKey) {
      writeCacheEntry(cacheDir, cacheKey, { findings: fileFindings, suppressed: fileSuppressed });
    }
  }

  function recordDomAuditResult({ file, viewport, runtimeErrors, failedAssets, audit }) {
    const rel = path.relative(process.cwd(), file);
    const vpLabel = `${viewport.width}x${viewport.height}`;
    if (audit.jsShell) {
      findings.push({ file: rel, line: 1, tier: "HARD", rule: "render-js-shell", message: `Blank JS shell at ${vpLabel}: scripts load but the page paints < 40 characters and no media.`, fix: "Export static HTML (SSG/prerender) or fix the client bundle so the root mounts real content." });
    } else if (!audit.visibleText) {
      findings.push({ file: rel, line: 1, tier: "HARD", rule: "render-blank-page", message: `No visible text or image at ${vpLabel}.`, fix: "Render visible content on first paint; do not hide it behind script or opacity: 0." });
    }
    if (audit.overflowX) {
      findings.push({ file: rel, line: 1, tier: "HARD", rule: "render-no-overflow-x", message: `Rendered horizontal overflow at ${vpLabel}.`, fix: "Audit grid tracks (`minmax(0, 1fr)`), `overflow-x: clip`, and media widths." });
    }
    if (audit.bodyFontPx < 16) {
      findings.push({ file: rel, line: 1, tier: "HARD", rule: "body-font-floor", message: `Computed body font-size is ${audit.bodyFontPx}px (< 16px) at ${vpLabel}.`, fix: "Set `body { font-size: clamp(1rem, 0.25vw + 0.95rem, 1.125rem); }` (`>= 16px`)." });
    }
    for (const af of FRAMEWORK_PAGES.has(path.basename(file).toLowerCase()) ? [] : audit.assertionFails || []) {
      findings.push({ file: rel, line: 1, tier: "HARD", rule: af.rule, message: `${af.msg} (${vpLabel})`, fix: "Satisfy the brief assertion." });
    }
    if (audit.mascotCutout && audit.mascotCutout.collapsed) {
      const c = audit.mascotCutout;
      findings.push({
        file: rel, line: 1, tier: "HARD", rule: "mascot-16px-cutout-collapse",
        message: `Mascot 16x16 cutout collapsed (interiorCutoutPixels=${c.interiorCutoutPixels}, inkCoverage=${Math.round(c.inkCoverage * 100)}%) at ${vpLabel}.`,
        fix: "Enlarge --m-cut interior eyes (>= 36u) and cutout strokes/gaps (>= 25u) in viewBox 0 0 400 400.",
      });
    }
    if (audit.unnamedControls?.length) {
      findings.push({ file: rel, line: 1, tier: "HARD", rule: "render-unnamed-control", message: `Controls without an accessible name at ${vpLabel}: ${audit.unnamedControls.join(", ")}.`, fix: "Add visible text, `aria-label`, or an associated `<label>`." });
    }
    if (audit.targetTooSmall?.length) {
      findings.push({ file: rel, line: 1, tier: "SOFT", rule: "render-target-size", message: `Pointer targets < 24x24px at ${vpLabel}: ${audit.targetTooSmall.join(", ")}.`, fix: "Raise hit areas to >= 24x24px (44x44 for primary touch targets)." });
    }
    const v5 = [
      ["hiddenContent", "HARD", "render-hidden-content", "Content is still hidden 1.5 s after load or after the scroll-walk", "Make the reveal progressive: visible by default, animate only when JS is on and reduced motion is off."],
      ["deadSpace", "SOFT", "render-dead-space", "Bands with no painted content", "Fill the band with the next proof, or cut its height to fit its content."],
      ["smallText", "HARD", "render-min-text-390", "Text below 11px", "Raise every text node (SVG text included) to 11px or more at 390px."],
      ["wordCollapse", "HARD", "render-word-collapse", "Text breaks to 1-2 characters per line", "Give the text block a min-width (for example `min-width: 12ch`) or stack the layout at 390px."],
      ["spill", "HARD", "render-element-spill", "Elements pass the viewport edge or are clipped", "Constrain the element (`max-width: 100%`, `minmax(0, 1fr)`, `overflow-wrap: anywhere`) instead of clipping it."],
      ["headerRows", "HARD", "render-header-rows", "Header too tall for 390px", "Keep the 390px header to one row: logo plus one primary action, and move the other links into a menu button or the footer."],
      ["textOverTexture", "HARD", "render-text-over-texture", "Text over a busy background", "Put a flat surface behind the text block, or stop the texture at the text column (`mask-image`, an inset panel)."],
      ["tallVoid", "HARD", "render-tall-void", "Stretched hero or blank band", "Size the hero by its content (no `min-height: 100vh` stretch), and close blank bands so the next section shows."],
      ["rowWall", "HARD", "render-row-wall", "Wall of identical rows", "Group or summarise the rows (counts, a highlighted row, a divider with a label), or show 4-6 and put the rest behind a toggle."],
    ];
    if (audit.pixelError) findings.push({ file: rel, line: 1, tier: "SOFT", rule: "render-unavailable", message: `Pixel gates did not run at ${vpLabel} (${audit.pixelError}).`, fix: "Run `check --full` again; if it repeats, report the page." });
    for (const [key, tier, rule, label, fix] of v5) {
      // Page-controlled descriptors: clip before they reach reports.
      if (audit[key]?.length) findings.push({ file: rel, line: 1, tier, rule, message: `${label} at ${vpLabel}: ${audit[key].join(", ")}`.slice(0, 400), fix });
    }
    // Page-controlled URLs: clipped like runtime errors.
    if (failedAssets?.length) findings.push({ file: rel, line: 1, tier: "HARD", rule: "render-asset-failed", message: `Same-origin script/stylesheet failed at ${vpLabel}: ${failedAssets.slice(0, 5).join(", ")}`.slice(0, 400), fix: "Fix the asset path or base path so every script and stylesheet returns 200." });
    for (const re of runtimeErrors || []) {
      // Page-controlled text: clip it before it reaches reports, CI annotations and the agent's context.
      findings.push({ file: rel, line: 1, tier: "HARD", rule: "runtime-error", message: String(re).slice(0, 300), fix: "Fix the broken script or the missing asset." });
    }
  }

  const renderAudit = {
    requested: renderMode,
    ran: false,
    engine: null,
    reason: renderMode ? null : "not_requested",
    viewportsChecked: [],
    samplesChecked: 0,
    snapshotsDir: snapshotsDir || null,
    firstImpression: [],
  };

  if (renderMode) {
    const htmlFiles = files.filter((f) => /\.(?:html|htm)$/i.test(f));
    if (htmlFiles.length === 0) {
      renderAudit.reason = "no_html_files";
    } else {
      const viewports = [{ width: 390, height: 844 }, { width: 1440, height: 900 }, { width: 1440, height: 2600 }];
      const assertions = activeBrief?.assertions || [];
      const { auditHtmlWithCdp } = await import("./lib/chrome-cdp.mjs");

      if (!renderAudit.ran) {
        // First-impression numbers need a screenshot: use a temp folder when the user did not ask for snapshots.
        const shotDir = snapshotsDir || fs.mkdtempSync(path.join(os.tmpdir(), "d27-first-impression-"));
        try {
          const cdpResults = await auditHtmlWithCdp({ htmlFiles, viewports, assertions, snapshotsDir: shotDir, unsafeNoSandbox });
          for (const res of cdpResults) {
            if (res.viewport.width === 1440 && res.viewport.height === 900 && res.snapshotPath) renderAudit.firstImpression.push(await firstImpression(res));
            recordDomAuditResult(res);
            renderAudit.viewportsChecked.push(`${res.viewport.width}x${res.viewport.height}`);
            renderAudit.samplesChecked += 1;
          }
          renderAudit.ran = true;
          renderAudit.engine = "chrome-cdp";
          renderAudit.reason = null;
        } catch (err) {
          renderAudit.ran = false;
          renderAudit.engine = null;
          renderAudit.reason = String(err?.message || "render_unavailable").slice(0, 300);
          findings.push({
            file: targetArg, line: 1, tier: "SOFT", rule: "render-unavailable",
            message: `The render did not run (${renderAudit.reason}). Grade is PASS-UNVERIFIED at best.`,
            fix: "Install Google Chrome or Chromium, then run `check --full` again.",
          });
        } finally {
          if (!snapshotsDir) fs.rmSync(shotDir, { recursive: true, force: true });
        }
      }
    }
  }

  const hardFails = findings.filter((f) => f.tier === "HARD");
  const softWarns = findings.filter((f) => f.tier === "SOFT");
  const failed = strictMode ? findings.length > 0 : hardFails.length > 0;
  const unverified = [];
  if (!renderMode) unverified.push("render");
  else if (!renderAudit.ran || renderAudit.samplesChecked === 0) unverified.push(`render (${renderAudit.reason || "no samples"})`);
  const receipt = {
    grade: failed ? "FAIL" : unverified.length ? "PASS-UNVERIFIED" : "PASS",
    files: files.length,
    rulesRun: ALL_RULES.filter((r) => (quickMode ? r.speed === "quick" : renderAudit.ran || !/^(?:render-|assert-|runtime-error|mascot-16px)/.test(r.id))).length,
    hard: hardFails.length,
    soft: softWarns.length,
    waived: suppressed.length,
    render: {
      ran: renderAudit.ran,
      engine: renderAudit.engine,
      viewports: [...new Set(renderAudit.viewportsChecked)],
      samplesChecked: renderAudit.samplesChecked,
      reason: renderAudit.reason,
    },
    unverified,
  };
  const receiptLine = `Receipt: ${receipt.grade} | ${receipt.files} file(s), ${receipt.rulesRun} rules | HARD ${receipt.hard}, SOFT ${receipt.soft}, waived ${receipt.waived} | render: ${receipt.render.ran ? `${receipt.render.engine} ${receipt.render.viewports.join(" ")}` : `not run (${receipt.render.reason})`}${unverified.length ? ` | unverified: ${unverified.join(", ")}` : ""}`;

  if (sarifMode) {
    writeOut(JSON.stringify(buildSarif({ version: VERSION, rules: ALL_RULES, findings, executionSuccessful: true }), null, 2));
  } else if (githubMode) {
    for (const f of findings) {
      const level = f.tier === "HARD" ? "error" : "warning";
      writeOut(`::${level} file=${escapeGhProp(f.file)},line=${Number(f.line) || 1},title=${escapeGhProp(f.rule)}::${escapeGhData(`${f.message} Fix: ${f.fix}`)}`);
    }
    writeOut(`::notice title=Design27 receipt::${escapeGhData(receiptLine)}`);
  } else if (jsonMode) {
    writeOut(
      JSON.stringify(
        {
          tool: "d27-check",
          version: VERSION,
          ok: !failed,
          strict: strictMode,
          filesScanned: files.length,
          briefVerified: activeBrief ? activeBrief.primary?.slug : null,
          meta: { cacheHits, cacheMisses },
          renderAudit,
          counts: { hard: hardFails.length, soft: softWarns.length, waived: suppressed.length },
          hardFails: hardFails.length,
          softWarns: softWarns.length,
          passed: !failed,
          receipt,
          findings,
          suppressed,
        },
        null,
        2
      )
    );
  } else {
    const shown = [...hardFails, ...softWarns].slice(0, HUMAN_FINDING_CAP);
    const linesOut = shown.map((f) => `${f.tier} ${f.file}:${f.line} ${f.rule}: ${f.message} Fix: ${f.fix}`);
    if (findings.length > shown.length) linesOut.push(`... ${findings.length - shown.length} more (use --json for all)`);
    for (const fi of renderAudit.firstImpression) {
      linesOut.push(`Advisory (N2, N10; not a gate): ${fi.file} ${fi.viewport} PNG ${fi.bytesPerPixel} bytes/px, colourfulness M ${fi.colourfulness ?? "n/a"}`);
    }
    linesOut.push(receiptLine);
    writeOut(linesOut.join("\n"));
  }

  return failed ? 2 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = await runCheck(process.argv.slice(2));
}
