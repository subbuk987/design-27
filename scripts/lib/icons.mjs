/**
 * Design 27 — icon tuner. Takes one pinned open icon set (Lucide, Tabler or Phosphor), sanitises every file,
 * and restyles it to the brand: stroke from body weight, corner radius family, currentColor only.
 * Rules: research §2.3 (I3, I5–I13).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sanitizeSvg, serializeSvg } from "./svg-sanitize.mjs";

const MANIFEST = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "data", "manifest", "icons.json");

/** Icons that may stand alone (with aria-label); everything else needs a visible text label (I5). */
export const UNIVERSAL = Object.freeze(["search", "home", "print", "close", "menu"]);
const ALIASES = { x: "close", house: "home", "magnifying-glass": "search", printer: "print", hamburger: "menu", "menu-2": "menu", bars: "menu" };

export class IconError extends Error {
  constructor(msg) { super(msg); this.name = "IconError"; }
}

let manifestCache;
export function iconManifest() {
  manifestCache ??= JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
  return manifestCache;
}

/** I8 stroke from body weight on the 24 grid, then I10 keeps the rendered line >= 1.5 px at other sizes, I12 range 1.25–2.5. */
export function strokeFor(bodyWeight = 400, size = 24) {
  const w = Math.min(700, Math.max(300, Math.round(bodyWeight / 100) * 100));
  const base = 1.5 + ((w - 300) / 100) * 0.25;
  const lo = (1.5 * 24) / size, hi = (Math.max(2, base) * 24) / size;
  const stroke = +Math.min(2.5, Math.max(1.25, Math.min(hi, Math.max(lo, base)))).toFixed(2);
  const notes = [];
  if (stroke !== base) notes.push(`I10: stroke ${stroke} (not ${base}) so the line renders ${(stroke * size / 24).toFixed(2)} px at ${size} px`);
  return { stroke, dark: +Math.max(1.25, stroke - 0.25).toFixed(2), base, notes };
}

const phosphorWeight = (w) => (w <= 300 ? "light" : w <= 500 ? "regular" : "bold");

function viewBoxOk(v) {
  const n = String(v ?? "").trim().split(/[\s,]+/).map(Number);
  return n.length === 4 && n.every(Number.isFinite) && n[2] > 0 && n[3] > 0;
}

function tune(tree, { stroked, filled, size, stroke, radius }) {
  const viewBox = tree.attrs.viewBox;
  const paint = (node) => {
    for (const k of ["fill", "stroke"]) {
      const v = node.attrs[k];
      if (v !== undefined && v !== "none" && v !== "currentColor") node.attrs[k] = "currentColor";
    }
    if (stroked) delete node.attrs["stroke-width"]; // one stroke width per set, set on the root (I6)
    if (node.name === "rect" && stroked) {
      const small = Math.min(+node.attrs.width || 0, +node.attrs.height || 0) < 8;
      delete node.attrs.ry;
      if (radius === 0) delete node.attrs.rx;
      else node.attrs.rx = String(small ? Math.min(radius, 1) : radius); // I7
    }
    node.children.forEach(paint);
  };
  tree.children.forEach(paint);
  const round = radius > 0;
  tree.attrs = stroked && !filled
    ? { viewBox, width: String(size), height: String(size), fill: "none", stroke: "currentColor", "stroke-width": String(stroke),
        "stroke-linecap": round ? "round" : "square", "stroke-linejoin": round ? "round" : "miter" }
    : { viewBox, width: String(size), height: String(size), fill: "currentColor" };
  return tree;
}

const inner = (svg) => svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "").replace(/^<svg[^>]*\/>$/, "");
const attrString = (attrs, skip = []) => Object.entries(attrs).filter(([k]) => !skip.includes(k)).map(([k, v]) => ` ${k}="${v}"`).join("");
const camel = (k) => k.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

/**
 * Build one icon family for the project.
 * load(url, rel) → Buffer|string is the byte source (default: fetchPinned with the manifest hash).
 * Returns { files: { relPath: content }, sprite, index, report } (report.used = every pinned URL read).
 */
export async function buildIcons({ nouns, style = "line", size = 24, bodyWeight = 400, radius = 2, set = "lucide", offline = false, cacheDir, load } = {}) {
  const m = iconManifest();
  const s = m.sets[set];
  if (!s) throw new IconError(`Unknown icon set "${set}". Use one of: ${Object.keys(m.sets).join(", ")} (one family per build, I12).`);
  if (!["line", "solid"].includes(style)) throw new IconError(`Unknown style "${style}". Use line or solid.`);
  if (![0, 1, 2, 3].includes(radius)) throw new IconError(`Radius ${radius} is outside the icon radius family {0,1,2,3} (I7).`);
  if (!Number.isInteger(size) || size < 8 || size > 512) throw new IconError(`Size ${size} must be a whole number of px from 8 to 512.`);
  const list = [...new Set((nouns?.length ? nouns : ["home", "search", "menu", "close"]).map((n) => ALIASES[n] ?? n))];
  const unknown = list.filter((n) => !s.nouns[n]);
  if (unknown.length) throw new IconError(`No pinned icon for: ${unknown.join(", ")}. Known nouns: ${Object.keys(s.nouns).join(", ")}.`);

  if (!load) {
    const { fetchPinned } = await import("./fetch-pinned.mjs");
    load = (url) => fetchPinned(url, { offline, cacheDir });
  }
  const used = [];
  const get = async (rel) => {
    const url = `${s.base}/${rel}`;
    const buf = await load(url, rel);
    used.push(url);
    return buf;
  };

  const stroked = s.kind === "stroke";
  const st = strokeFor(bodyWeight, size);
  const notes = stroked ? [...st.notes] : [];
  if (size < 16) notes.push(`I10 override: ${size} px is below 16 px; no simplified variant is made, use it for information only`);
  if (style === "solid") notes.push("I11 override: filled icons at rest (outline at rest is the default)");
  const restVariant = style === "solid" ? "filled" : stroked ? "line" : phosphorWeight(bodyWeight);

  const files = {}, symbols = [], body = {}, removed = {};
  const add = async (noun, variant, name, filled) => {
    const rel = s.nouns[noun][variant];
    const { tree, removed: gone } = sanitizeSvg(String(await get(rel)));
    if (!viewBoxOk(tree.attrs.viewBox)) throw new IconError(`${rel}: missing or zero viewBox (I3). The file is refused.`);
    if (gone.some((g) => g !== "comment" && g !== "text" && g !== "attr:class")) removed[name] = gone;
    const svg = serializeSvg(tune(tree, { stroked, filled, size, stroke: st.stroke, radius }));
    files[`icons/${name}.svg`] = svg.replace("<svg ", `<svg class="d27-icon" aria-hidden="true" focusable="false" `) + "\n";
    symbols.push(`<symbol id="d27-${name}"${attrString(tree.attrs, ["width", "height"])}>${inner(svg)}</symbol>`);
    body[name] = { attrs: Object.fromEntries(Object.entries(tree.attrs).filter(([k]) => k !== "width" && k !== "height").map(([k, v]) => [camel(k), v])), body: inner(svg) };
  };
  for (const noun of list) {
    if (!s.nouns[noun][restVariant]) throw new IconError(`${set} has no ${restVariant} variant of "${noun}".`);
    await add(noun, restVariant, noun, restVariant === "filled");
    if (style === "line" && s.nouns[noun].filled) await add(noun, "filled", `${noun}-filled`, true); // state only (I11)
  }

  const sprite = `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="display:none">\n${symbols.join("\n")}\n</svg>\n`;
  const head = `// Generated by Design 27 icons: ${set} (${s.pkg}@${s.version}, ${s.licence}). Outline at rest; *-filled only for state.`;
  const index = `${head}
// Icon-only use is fine for ${UNIVERSAL.join(", ")} with a label prop; every other icon needs visible text beside it.
import { createElement } from "react";

const ICONS = ${JSON.stringify(body, null, 1)};

export const iconNames = Object.keys(ICONS);

export function Icon({ name, size = ${size}, label, ...rest }) {
  const icon = ICONS[name];
  if (!icon) throw new Error(\`Unknown icon: \${name}\`);
  return createElement("svg", {
    xmlns: "http://www.w3.org/2000/svg", ...icon.attrs, width: size, height: size, className: "d27-icon", focusable: "false",
    role: label ? "img" : undefined, "aria-label": label || undefined, "aria-hidden": label ? undefined : true,
    dangerouslySetInnerHTML: { __html: icon.body }, ...rest,
  });
}
`;
  const css = `/* Design 27 icons: ${set}. Sizes follow text (I9); targets reach 24 px, 44 px on touch (I2). */
.d27-icon { width: 1.25em; height: 1.25em; vertical-align: -0.2em; flex: none; }
button .d27-icon, nav .d27-icon { width: 1lh; height: 1lh; }
.d27-icon-btn { display: inline-grid; place-items: center; min-width: 24px; min-height: 24px; }
@media (pointer: coarse) { .d27-icon-btn { min-width: 44px; min-height: 44px; } }
${stroked ? `@media (prefers-color-scheme: dark) { .d27-icon { stroke-width: ${st.dark}; } }\n` : ""}`;
  const licence = String(await get(s.license));
  const licenses = `# Icon licences\n\nSet: ${s.pkg}@${s.version} (${s.licence}), fetched from ${s.base}.\nThe text below is the package LICENSE file as fetched.\n\n\`\`\`\n${licence.trim()}\n\`\`\`\n`;
  const needLabel = list.filter((n) => !UNIVERSAL.includes(n));
  const cells = list.map((n) => `<figure>${files[`icons/${n}.svg`].trim()}<figcaption>${n}<small>${UNIVERSAL.includes(n) ? "icon-only ok + aria-label" : "needs visible label"}</small></figcaption></figure>`).join("\n");
  const contact = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Icons: ${set}</title>
<style>
:root { color-scheme: light dark; font: 1rem/1.5 system-ui, sans-serif; }
body { margin: 2rem; } main { display: grid; grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr)); gap: 1rem; }
figure { margin: 0; padding: 1rem; border: 1px solid color-mix(in oklab, currentColor 20%, transparent); border-radius: 8px; text-align: center; }
figure svg { width: ${size}px; height: ${size}px; } figcaption { display: grid; margin-top: .5rem; } small { opacity: .75; }
</style>
<h1>${s.pkg}@${s.version}${stroked ? `, stroke ${st.stroke} (dark ${st.dark})` : `, ${restVariant} weight`}</h1>
<main>
${cells}
</main>
</html>
`;
  const record = { set, pkg: s.pkg, version: s.version, style, size, bodyWeight, radius, stroke: stroked ? st.stroke : null, variant: restVariant, nouns: list };
  Object.assign(files, {
    "icons/sprite.svg": sprite, "icons/index.js": index, "icons/icons.css": css, "icons/contact.html": contact,
    "icons/LICENSES.md": licenses,
  });
  record.files = Object.keys(files).sort();
  files["icons/icons.json"] = JSON.stringify(record, null, 2) + "\n";
  record.files.push("icons/icons.json");
  return { files, sprite, index, report: { ...record, strokeDark: stroked ? st.dark : null, notes, removed, needLabel, used } };
}

/**
 * I5 label audit for HTML: icon-only buttons and links. Universal icons need aria-label; others need visible text.
 * Returns [{ line, noun, issue }].
 */
export function auditIconLabels(html) {
  const out = [];
  const re = /<(button|a)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi;
  for (let m; (m = re.exec(html)); ) {
    const [, , attrs, content] = m;
    if (!/<(svg|img|use)\b/i.test(content)) continue;
    const visible = content
      .replace(/<svg\b[\s\S]*?<\/svg>/gi, "")
      .replace(/<(span|div)\b[^>]*class="[^"]*(sr-only|visually-hidden)[^"]*"[^>]*>[\s\S]*?<\/\1>/gi, "")
      .replace(/<[^>]+>/g, "").replace(/&nbsp;|\s+/g, "").trim();
    if (visible) continue;
    const hint = /href="#d27-([\w-]+)"/.exec(content)?.[1] ?? /data-icon="([\w-]+)"/.exec(m[0])?.[1] ??
      /src="[^"]*?([\w-]+)\.svg"/.exec(content)?.[1] ?? null;
    const noun = hint ? (ALIASES[hint.replace(/-filled$/, "")] ?? hint.replace(/-filled$/, "")) : null;
    const line = html.slice(0, m.index).split("\n").length;
    const named = /\baria-label(ledby)?\s*=\s*"[^"]*\S[^"]*"/i.test(attrs);
    if (noun && UNIVERSAL.includes(noun)) {
      if (!named) out.push({ line, noun, issue: `I5: icon-only "${noun}" needs aria-label` });
    } else {
      out.push({ line, noun: noun ?? "unknown", issue: `I5: icon-only "${noun ?? "unknown"}" needs a visible text label (icon-only is only for ${UNIVERSAL.join(", ")})` });
    }
  }
  return out;
}
