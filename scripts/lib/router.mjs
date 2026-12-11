/**
 * Design 27 router: turns a user's words into one of the 23 verbs.
 * Built-in phrase map + the `aliases` in every commands/<verb>.md front matter.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const FAMILIES = ["make", "refine", "system", "show"];

// Built-in map so routing works even when a command file is thin. Old v5 move names stay as aliases.
const BUILTIN = [
  ["brief", "make", "Capture job, audience, material, tone and category.", ["intake", "start a project", "new project", "kick off", "kickoff", "creative brief", "project brief", "get started", "what is this for", "start fresh"]],
  ["palette", "make", "Colour system with passing contrast pairs, light and dark.", ["colors", "colours", "color scheme", "colour scheme", "color palette", "colour palette", "brand colors", "brand colours", "theme colors", "pick colors", "pick colours"]],
  ["type", "make", "Font pairing, type scale and self-hosted font files.", ["fonts", "font pairing", "pick fonts", "choose fonts", "choose a font", "pick a font", "type scale", "typeface", "font pair"]],
  ["icons", "make", "An icon set on one grid and one stroke.", ["icon", "icon set", "iconography", "pictograms", "glyphs", "symbols"]],
  ["logo", "make", "Wordmark, mark, lockups and favicon set.", ["wordmark", "brand mark", "favicon", "logotype", "lockup", "monogram", "app icon"]],
  ["motion", "make", "Motion tokens and recipes with reduced-motion twins.", ["motion tokens", "easing", "durations", "timing", "animation tokens", "motion system"]],
  ["figure", "make", "One signature figure: illustration, diagram or hero art.", ["illustration", "hero art", "diagram", "drawing", "artwork", "art piece", "graphic", "pattern", "visual"]],
  ["page", "make", "A full page from the brief and tokens, then a check.", ["landing page", "landing", "website", "web page", "homepage", "home page", "site", "build a page", "build the page", "make a page"]],
  ["polish", "refine", "Fix alignment, spacing, states and small slips.", ["tidy", "tidy up", "finish", "clean up", "refine", "final pass", "true", "align", "alignment", "spacing"]],
  ["bolder", "refine", "Raise impact with what the system already owns.", ["louder", "punchier", "stronger", "more contrast", "make it pop", "more impact", "lift", "too bland", "boring", "more presence"]],
  ["quieter", "refine", "Lower intensity, keep the hierarchy.", ["calmer", "softer", "tone down", "tone it down", "less loud", "too loud", "too busy", "hush", "subtle", "too much"]],
  ["simplify", "refine", "Remove parts and steps that do no work.", ["distill", "declutter", "strip", "minimal", "less busy", "fewer", "remove clutter", "cut down", "trim", "cleaner"]],
  ["recolor", "refine", "Add or shift colour with a purpose.", ["recolour", "colorize", "colourize", "more colour", "more color", "warmer", "cooler", "too grey", "too gray", "change the colors", "change the colours"]],
  ["typeset", "refine", "Fix text hierarchy, measure, size, weight and pairing.", ["typography", "retype", "readability", "readable", "hard to read", "text hierarchy", "line length", "fix the fonts", "headings"]],
  ["animate", "refine", "Add purposeful motion from the motion tokens.", ["animation", "animations", "transitions", "micro-interactions", "microinteractions", "add motion", "hover effects", "make it move"]],
  ["adapt", "refine", "Make it work at other sizes, inputs and contexts.", ["responsive", "mobile", "tablet", "touch", "small screens", "breakpoints", "phone"]],
  ["harden", "refine", "Survive worst-case data, errors, empty states and i18n.", ["stress", "edge cases", "break it", "worst case", "empty state", "empty states", "error states", "loading states", "i18n", "mend", "robust"]],
  ["extract", "system", "Pull tokens and repeated patterns from a site, code or screenshot.", ["pull tokens", "scrape tokens", "reverse engineer", "audit tokens", "read the tokens", "from screenshot", "harvest", "grab the colors"]],
  ["export", "system", "Write tokens as CSS, Tailwind, SCSS or Figma.", ["tailwind", "css variables", "scss", "figma", "dtcg", "design tokens", "export tokens", "tokens out"]],
  ["doctor", "system", "Check setup and drift; fix the mechanical parts.", ["setup", "health", "diagnose", "is it installed", "chrome", "drift", "environment", "broken setup"]],
  ["variants", "show", "Three options side by side; pick one.", ["options", "alternatives", "directions", "show me options", "a few versions", "versions", "explore", "pick"]],
  ["check", "show", "Numbered findings with fixes and a receipt.", ["review", "audit", "critique", "lint", "verify", "test the page", "score", "grade", "read", "fix all", "receipt", "is it good"]],
  ["compare", "show", "Side by side with metric diffs.", ["diff", "before and after", "versus", "vs", "side by side", "which is better", "a vs b"]],
];

/** Minimal front matter reader: `key: value` and `key: [a, b]` lines between the first two `---`. */
export function parseFrontMatter(text) {
  const m = String(text).match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const out = {};
  if (!m) return out;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-z][a-z0-9_-]*):\s*(.*?)\s*(?:#.*)?$/i);
    if (!kv) continue;
    const v = kv[2];
    out[kv[1]] = v.startsWith("[") && v.endsWith("]")
      ? v.slice(1, -1).split(",").map((s) => s.trim().replace(/^["']|["']$/g, "")).filter(Boolean)
      : v.replace(/^["']|["']$/g, "");
  }
  return out;
}

/** Every command: the built-in 23 merged with commands/*.md front matter (aliases add, summary/family from the file win). */
export function listCommands(root = ROOT) {
  const map = new Map(BUILTIN.map(([verb, family, summary, aliases]) => [verb, { verb, family, summary, aliases: [...aliases] }]));
  const dir = path.join(root, "commands");
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".md") && f !== "README.md") : [];
  for (const f of files) {
    let fm;
    try { fm = parseFrontMatter(fs.readFileSync(path.join(dir, f), "utf8")); } catch { continue; }
    const verb = typeof fm.verb === "string" && /^[a-z][a-z-]{0,31}$/.test(fm.verb) ? fm.verb : null;
    if (!verb) continue;
    const cur = map.get(verb) || { verb, family: "", summary: "", aliases: [] };
    if (FAMILIES.includes(fm.family)) cur.family = fm.family;
    if (typeof fm.summary === "string" && fm.summary) cur.summary = fm.summary;
    if (Array.isArray(fm.aliases)) for (const a of fm.aliases) if (!cur.aliases.includes(a.toLowerCase())) cur.aliases.push(a.toLowerCase());
    map.set(verb, cur);
  }
  return [...map.values()].filter((c) => FAMILIES.includes(c.family));
}

const norm = (s) => ` ${String(s).toLowerCase().replace(/[^a-z0-9+]+/g, " ").trim()} `;

export function editDistance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}

/**
 * Route free words to a verb. confidence: 1 verb first, 0.7 verb named later, 0.6-0.95 alias phrase (longer or leading wins),
 * 0.4 typo within edit distance 2, 0 nothing. suggestions always has 1-3 verbs, never empty.
 */
export function routeWords(text, root = ROOT) {
  const commands = listCommands(root);
  const t = norm(text);
  const words = t.trim().split(" ").filter(Boolean);
  const scores = new Map();
  const bump = (verb, s) => { if (s > (scores.get(verb) || 0)) scores.set(verb, s); };
  for (const c of commands) {
    if (words[0] === c.verb) bump(c.verb, 1);
    else if (t.includes(` ${c.verb} `)) bump(c.verb, 0.7);
    for (const a of c.aliases) {
      const p = norm(a);
      // A phrase that opens the request names the intent ("review my landing page" is check, not page).
      if (p.trim() && t.includes(p)) bump(c.verb, Math.min(0.95, 0.6 + p.trim().length / 100 + (t.startsWith(p) ? 0.2 : 0)));
    }
    for (const w of words) {
      if (w.length < 4) continue;
      for (const cand of [c.verb, ...c.aliases.filter((a) => !a.includes(" "))]) {
        if (cand.length >= 4 && editDistance(w, cand) <= 2) bump(c.verb, 0.4);
      }
    }
  }
  // `type` makes tokens; `type <file>` edits a target, so it is typeset.
  if (words[0] === "type" && /\.(?:html?|css|jsx?|tsx?|vue|svelte|astro)\b|\//.test(String(text))) scores.set("typeset", 1.01);
  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  const fallback = ["brief", "page", "check"];
  const suggestions = [...new Set([...ranked.map(([v]) => v), ...fallback])].slice(0, 3);
  if (!ranked.length) return { verb: null, confidence: 0, suggestions };
  return { verb: ranked[0][0], confidence: Math.min(1, Number(ranked[0][1].toFixed(2))), suggestions };
}
