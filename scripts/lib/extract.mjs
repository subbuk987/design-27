/**
 * Design 27 — `extract`: read colours (and font stacks) from a local CSS/HTML/PNG file or a loopback page, as DTCG.
 * Never touches the network: http(s) targets must be loopback, and linked stylesheets must stay on the same origin/folder.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseCssColor, rgbToHex } from "./color-math.mjs";
import { deltaE2000 } from "./oklch.mjs";
import { decodePng } from "./png-decode.mjs";
import { MAX_FILE_BYTES } from "./safe-io.mjs";

export const ROLES = ["bg", "surface", "raised", "text", "muted", "border", "border-strong", "accent", "on-accent", "link", "focus", "success", "warning", "danger", "info"];
// Common names for the same role, including the v5 4-token contract (surface-canvas, ink-primary, accent-focal ...).
const SYNONYMS = {
  background: "bg", "surface-canvas": "bg", canvas: "bg", page: "bg", "bg-page": "bg",
  card: "raised", "surface-raised": "raised", elevated: "raised", popover: "raised",
  foreground: "text", fg: "text", ink: "text", "ink-primary": "text", "text-primary": "text", body: "text",
  "ink-secondary": "muted", "text-muted": "muted", "muted-foreground": "muted", "text-secondary": "muted", secondary: "muted",
  "border-default": "border", divider: "border", line: "border", rule: "border",
  primary: "accent", brand: "accent", "accent-focal": "accent",
  "accent-ink": "on-accent", "primary-foreground": "on-accent", "on-primary": "on-accent", "accent-foreground": "on-accent",
  "link-color": "link", ring: "focus", "focus-ring": "focus", outline: "focus",
  error: "danger", destructive: "danger", ok: "success", positive: "success", caution: "warning", notice: "info",
};
const PREFIX = /^(?:d27|ds|app|theme|color|colour|clr|c)-/;
const DARK_CTX = /prefers-color-scheme:\s*dark|\[data-(?:theme|mode|color-scheme)=["']?dark|\.dark\b|\.theme-dark\b/i;
// High-contrast and print overrides are not the brand palette.
const SKIP_CTX = /forced-colors|prefers-contrast|\bprint\b/i;
const COLOR_LITERAL = /#[0-9a-f]{3,8}\b|\b(?:rgba?|oklch)\([^)]*\)/gi;

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);
const MAX_STYLESHEETS = 20;

/** Map a custom property name to a colour role, or null. */
export function roleOf(prop) {
  let n = prop.replace(/^--/, "").toLowerCase();
  for (let i = 0; i < 2 && PREFIX.test(n); i++) n = n.replace(PREFIX, "");
  return ROLES.includes(n) ? n : SYNONYMS[n] || null;
}

/** Custom and normal declarations with their block context (selectors and at-rules joined). */
export function cssDecls(css) {
  const src = String(css).replace(/\/\*[\s\S]*?\*\//g, "");
  const out = [], stack = [];
  let buf = "";
  const decl = (s) => {
    const m = /^\s*(--[\w-]+|[a-z-]+)\s*:\s*([\s\S]+?)\s*(?:!important)?\s*$/i.exec(s);
    if (m && stack.length) out.push({ prop: m[1].toLowerCase(), value: m[2], ctx: stack.join(" ") });
  };
  for (const ch of src) {
    if (ch === "{") { stack.push(buf.trim()); buf = ""; }
    else if (ch === "}") { decl(buf); buf = ""; stack.pop(); }
    else if (ch === ";") { decl(buf); buf = ""; }
    else buf += ch;
  }
  return out;
}

const toHex = (v) => { const rgb = parseCssColor(v); return rgb ? rgbToHex(rgb) : null; };

/** Split light-dark(a, b) at its top-level comma. */
function lightDark(value) {
  const m = /^light-dark\(([\s\S]*)\)$/i.exec(value.trim());
  if (!m) return null;
  let depth = 0;
  for (let i = 0; i < m[1].length; i++) {
    const ch = m[1][i];
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (ch === "," && !depth) return [m[1].slice(0, i).trim(), m[1].slice(i + 1).trim()];
  }
  return null;
}

/** Colour and font tokens from CSS text. */
export function tokensFromCss(css, source) {
  const decls = cssDecls(css);
  const vars = { light: new Map(), dark: new Map() };
  for (const d of decls) {
    if (!d.prop.startsWith("--") || SKIP_CTX.test(d.ctx)) continue;
    const ld = lightDark(d.value);
    if (ld) { vars.light.set(d.prop, ld[0]); vars.dark.set(d.prop, ld[1]); }
    else vars[DARK_CTX.test(d.ctx) ? "dark" : "light"].set(d.prop, d.value);
  }
  const resolve = (mode, value, depth = 0) => {
    const ref = /^var\(\s*(--[\w-]+)\s*(?:,\s*([\s\S]+))?\)$/.exec(value.trim());
    if (!ref || depth > 8) return value;
    const next = vars[mode].get(ref[1]) ?? vars.light.get(ref[1]) ?? ref[2];
    return next == null ? value : resolve(mode, next, depth + 1);
  };

  const color = { light: {}, dark: {}, vars: {}, found: {} };
  const used = new Set();
  for (const mode of ["light", "dark"]) {
    for (const [prop, raw] of vars[mode]) {
      const hex = toHex(resolve(mode, raw));
      if (!hex) continue;
      used.add(hex);
      const role = roleOf(prop);
      if (role) color[mode][role] = { $value: hex, $description: `from ${prop}` };
      else if (mode === "light") color.vars[prop.slice(2).replace(/[^a-z0-9_-]/g, "-")] = { $value: hex };
    }
  }
  // Literal colours outside custom properties, most used first.
  const counts = new Map();
  for (const d of decls) {
    if (d.prop.startsWith("--")) continue;
    for (const lit of d.value.match(COLOR_LITERAL) || []) {
      const hex = toHex(lit);
      if (hex && !used.has(hex)) counts.set(hex, (counts.get(hex) || 0) + 1);
    }
  }
  [...counts].sort((a, b) => b[1] - a[1]).slice(0, 12)
    .forEach(([hex, n], i) => { color.found[String(i + 1)] = { $value: hex, $description: `used ${n} time${n > 1 ? "s" : ""} in ${source}` }; });

  const fonts = [...new Set(decls.filter((d) => d.prop === "font-family" || /^--(?:d27-)?font/.test(d.prop))
    .map((d) => d.value.trim()).filter((v) => v && !/^var\(/.test(v) && !/^(inherit|initial|unset)$/i.test(v)))].slice(0, 6);
  const font = {};
  fonts.forEach((v, i) => { font[String(i + 1)] = { $value: v.split(",").map((s) => s.trim().replace(/^["']|["']$/g, "")).filter(Boolean) }; });
  return { color, font };
}

/** Most-used colours in an RGBA image, merged when closer than dE2000 8. */
export function paletteFromRgba(rgba, max = 8) {
  const buckets = new Map();
  const total = rgba.length / 4;
  const stride = Math.max(1, Math.floor(total / 1_000_000)); // sample big screenshots
  let seen = 0;
  for (let p = 0; p < total; p += stride) {
    const o = p * 4;
    if (rgba[o + 3] < 128) continue;
    seen++;
    const key = ((rgba[o] >> 3) << 10) | ((rgba[o + 1] >> 3) << 5) | (rgba[o + 2] >> 3);
    const b = buckets.get(key) || buckets.set(key, { n: 0, r: 0, g: 0, b: 0 }).get(key);
    b.n++; b.r += rgba[o]; b.g += rgba[o + 1]; b.b += rgba[o + 2];
  }
  const picked = [];
  for (const b of [...buckets.values()].sort((x, y) => y.n - x.n)) {
    const rgb = [b.r / b.n, b.g / b.n, b.b / b.n].map(Math.round);
    const near = picked.find((q) => deltaE2000(q.rgb, rgb) < 8);
    if (near) near.n += b.n;
    else if (picked.length < max * 3) picked.push({ rgb, n: b.n });
  }
  return picked.sort((a, b) => b.n - a.n).slice(0, max)
    .map((q) => ({ hex: rgbToHex(q.rgb), share: seen ? q.n / seen : 0 }));
}

function tokensFromPng(buf, source) {
  const { width, height, rgba } = decodePng(buf);
  const found = {};
  paletteFromRgba(rgba).forEach((c, i) => {
    found[String(i + 1)] = { $value: c.hex, $description: `${(c.share * 100).toFixed(1)}% of pixels in ${source} (${width}x${height})` };
  });
  return { color: { found }, font: {} };
}

function readCapped(file) {
  const st = fs.statSync(file);
  if (!st.isFile()) throw new Error(`${file} is not a file.`);
  if (st.size > MAX_FILE_BYTES) throw new Error(`${file} is ${st.size} bytes; the cap is ${MAX_FILE_BYTES}.`);
  return fs.readFileSync(file);
}

/** CSS text from an HTML page: <style> blocks, style="" attributes, colour attributes, and linked stylesheets via `load`. */
async function cssFromHtml(html, load) {
  const parts = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]);
  for (const m of html.matchAll(/\sstyle\s*=\s*("([^"]*)"|'([^']*)')/gi)) parts.push(`[style]{${m[2] ?? m[3]}}`);
  for (const m of html.matchAll(/\s(fill|stroke|color|bgcolor|stop-color)\s*=\s*["']([^"']+)["']/gi)) parts.push(`[attr]{color:${m[2]}}`);
  const hrefs = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0])
    .filter((tag) => /\brel\s*=\s*["']?stylesheet/i.test(tag))
    .map((tag) => /\bhref\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]).filter(Boolean).slice(0, MAX_STYLESHEETS);
  const skipped = [];
  for (const href of hrefs) {
    try { parts.push(await load(href)); } catch (err) { skipped.push(`${href} (${err.message})`); }
  }
  return { css: parts.join("\n"), skipped };
}

/** Throws unless the URL is http(s) on a loopback host. Exported for tests. */
export function assertLoopback(url) {
  let u;
  try { u = new URL(url); } catch { throw new Error(`Bad URL: ${url}`); }
  if (!/^https?:$/.test(u.protocol)) throw new Error(`Refused ${u.protocol} URL: extract reads local files and loopback http(s) pages only.`);
  const host = u.hostname.toLowerCase();
  if (!LOOPBACK.has(host) && !/^127\.\d+\.\d+\.\d+$/.test(host)) {
    throw new Error(`Refused ${u.origin}: extract never uses the network. Save the page or run it on localhost, then extract that.`);
  }
  return u;
}

async function fetchLoopback(url) {
  const u = assertLoopback(url);
  if (u.hostname === "localhost") u.hostname = "127.0.0.1"; // never trust a hosts-file mapping for "localhost"
  let res;
  try {
    res = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(8000) });
  } catch (err) {
    throw new Error(`Could not load ${url}: ${err.cause?.code || err.message}. Is the local server running?`);
  }
  if (res.status >= 300 && res.status < 400) throw new Error(`Refused redirect from ${url} (status ${res.status}).`);
  if (!res.ok) throw new Error(`${url} answered ${res.status}.`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_FILE_BYTES) throw new Error(`${url} is over the ${MAX_FILE_BYTES}-byte cap.`);
  return { buf, type: res.headers.get("content-type") || "", url: u };
}

function merge(into, add) {
  for (const k of ["light", "dark", "vars", "found"]) Object.assign((into.color[k] ||= {}), add.color[k] || {});
  Object.assign(into.font, add.font || {});
}

/** Screenshot a local HTML file in the jailed Chrome render and return its PNG, or null when Chrome is missing. */
async function renderShot(file) {
  const { auditHtmlWithCdp, findChromeBinary } = await import("./chrome-cdp.mjs");
  if (!findChromeBinary()) return null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "d27-extract-"));
  try {
    const [r] = await auditHtmlWithCdp({ htmlFiles: [file], viewports: [{ width: 1440, height: 900 }], snapshotsDir: dir });
    return r?.snapshotPath ? fs.readFileSync(r.snapshotPath) : null;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Extract DTCG tokens from a local .css/.scss/.html/.png file or a loopback http(s) page.
 * opts.render: also screenshot a local HTML file in the jailed render and add its pixel colours.
 * Returns DTCG: { color: { light, dark, vars, found }, font } (empty groups removed); notes go in color.$extensions.design27.notes.
 */
export async function extractTokens(target, { render = false } = {}) {
  if (typeof target !== "string" || !target) throw new Error("extract needs a file path or a loopback URL.");
  const out = { color: { light: {}, dark: {}, vars: {}, found: {} }, font: {} };
  const notes = [];
  let source;

  if (/^[a-z][a-z0-9+.-]+:/i.test(target) && !/^[a-z]:[\\/]/i.test(target)) {
    const page = await fetchLoopback(target);
    source = page.url.href;
    if (page.buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) merge(out, tokensFromPng(page.buf, source));
    else if (/css/.test(page.type) || /\.css$/i.test(page.url.pathname)) merge(out, tokensFromCss(page.buf.toString("utf8"), source));
    else {
      const { css, skipped } = await cssFromHtml(page.buf.toString("utf8"), async (href) => {
        const u = new URL(href, page.url);
        if (u.origin !== page.url.origin) throw new Error("other origin, skipped");
        return (await fetchLoopback(u.href)).buf.toString("utf8");
      });
      merge(out, tokensFromCss(css, source));
      if (skipped.length) notes.push(`skipped stylesheets: ${skipped.join(", ")}`);
    }
  } else {
    const file = path.resolve(target);
    if (!fs.existsSync(file)) throw new Error(`No such file: ${target}`);
    const buf = readCapped(file);
    source = path.basename(file);
    const ext = path.extname(file).toLowerCase();
    if (ext === ".png" || buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) merge(out, tokensFromPng(buf, source));
    else if (ext === ".css" || ext === ".scss") merge(out, tokensFromCss(buf.toString("utf8"), source));
    else if (ext === ".html" || ext === ".htm") {
      const folder = path.dirname(file);
      const { css, skipped } = await cssFromHtml(buf.toString("utf8"), async (href) => {
        if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(href)) throw new Error("not a local file, skipped");
        // A root-relative href means the page folder, as the jailed render serves it.
        const p = path.resolve(folder, decodeURIComponent(href.split(/[?#]/)[0]).replace(/^\/+/, ""));
        // Same jail rule as the render: a page may only pull files from its own folder.
        if (path.relative(folder, p).startsWith("..")) throw new Error("outside the page folder, skipped");
        return readCapped(p).toString("utf8");
      });
      merge(out, tokensFromCss(css, source));
      if (skipped.length) notes.push(`skipped stylesheets: ${skipped.join(", ")}`);
      if (render) {
        let shot = null;
        try { shot = await renderShot(file); } catch (err) { notes.push(`render skipped: ${err.message}`); }
        if (shot) {
          const px = tokensFromPng(shot, `${source} render`);
          for (const [k, v] of Object.entries(px.color.found)) out.color.found[`render-${k}`] = v;
        } else if (!notes.some((n) => n.startsWith("render skipped"))) notes.push("render skipped: Chrome not found (run doctor)");
      }
    } else throw new Error(`Unsupported file type ${ext || "(none)"}: use .css, .scss, .html or .png.`);
  }

  for (const k of Object.keys(out.color)) if (!Object.keys(out.color[k]).length) delete out.color[k];
  const tokens = {
    color: {
      $type: "color",
      $description: `Extracted by design27 extract from ${source}. light/dark hold recognised roles; vars and found are unassigned colours.`,
      $extensions: { design27: { generator: "design27 extract", source, notes } },
      ...out.color,
    },
  };
  if (Object.keys(out.font).length) tokens.font = { $type: "fontFamily", ...out.font };
  return tokens;
}
