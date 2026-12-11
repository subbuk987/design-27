#!/usr/bin/env node
/**
 * Design 27 maintainer script: builds data/font-index.json and data/manifest/fonts.json.
 * Needs the network (fonts.googleapis.com, fonts.gstatic.com). Never runs at user time.
 *
 *   node scripts/maint/build-font-manifest.mjs            rebuild both files
 *   node scripts/maint/build-font-manifest.mjs --metrics <file.ttf>   print metrics of a local font
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const HOSTS = new Set(["fonts.googleapis.com", "fonts.gstatic.com"]);
// css2 picks the format from the UA: a full desktop Chrome string gets woff2, no UA gets a static TTF.
const CHROME_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// Hand-picked families: [name, class, persona tags]. Class: sans | serif | display | mono | hand.
// Left out on purpose: Noto (too large), Ubuntu (UFL licence), "reading aid" faces (T5).
const FAMILIES = `
Inter|sans|neutral;Roboto|sans|neutral;Open Sans|sans|neutral friendly;Lato|sans|friendly;Montserrat|sans|neutral expressive
Poppins|sans|friendly;Source Sans 3|sans|neutral;Nunito|sans|friendly;Nunito Sans|sans|friendly;Raleway|sans|elegant
Work Sans|sans|neutral;DM Sans|sans|neutral;Manrope|sans|technical neutral;Outfit|sans|friendly;Plus Jakarta Sans|sans|neutral
Figtree|sans|friendly;Rubik|sans|friendly;Karla|sans|neutral;Mulish|sans|neutral;Barlow|sans|technical
IBM Plex Sans|sans|technical formal;Public Sans|sans|formal neutral;Red Hat Text|sans|neutral;Red Hat Display|sans|expressive;Sora|sans|technical
Urbanist|sans|neutral;Archivo|sans|neutral;Hanken Grotesk|sans|neutral;Schibsted Grotesk|sans|neutral formal;Onest|sans|neutral
Geologica|sans|technical;Albert Sans|sans|neutral;Be Vietnam Pro|sans|neutral;Instrument Sans|sans|neutral;Bricolage Grotesque|sans|expressive
Space Grotesk|sans|technical expressive;Familjen Grotesk|sans|expressive;Epilogue|sans|expressive;Inter Tight|sans|neutral;Libre Franklin|sans|formal
Fira Sans|sans|technical;PT Sans|sans|formal neutral;Cabin|sans|friendly;Quicksand|sans|friendly;Varela Round|sans|friendly
Josefin Sans|sans|elegant;Exo 2|sans|technical;Titillium Web|sans|technical;Oxygen|sans|neutral;Heebo|sans|neutral
Assistant|sans|neutral;Overpass|sans|technical;Encode Sans|sans|neutral;Atkinson Hyperlegible|sans|neutral formal;Commissioner|sans|neutral
Golos Text|sans|neutral;Wix Madefor Text|sans|neutral;Gantari|sans|friendly;Radio Canada|sans|friendly;Reddit Sans|sans|neutral
Afacad|sans|neutral;Anek Latin|sans|expressive;Kumbh Sans|sans|neutral;Jost|sans|neutral elegant;Chivo|sans|technical
Asap|sans|neutral;Signika|sans|friendly;Hind|sans|neutral;Mukta|sans|neutral;Geist|sans|technical neutral
Merriweather Sans|sans|formal;Spline Sans|sans|neutral;Questrial|sans|friendly;Didact Gothic|sans|friendly;Tenor Sans|sans|elegant
Merriweather|serif|formal;Lora|serif|formal friendly;Playfair Display|serif|elegant expressive;Source Serif 4|serif|formal;Libre Baskerville|serif|formal
EB Garamond|serif|elegant formal;Cormorant Garamond|serif|elegant;Crimson Pro|serif|formal;Crimson Text|serif|formal;PT Serif|serif|formal
Roboto Serif|serif|neutral formal;Roboto Slab|serif|technical;Zilla Slab|serif|friendly;Bitter|serif|formal;Arvo|serif|friendly
Spectral|serif|elegant;Fraunces|serif|expressive friendly;Newsreader|serif|formal;Literata|serif|formal;Libre Caslon Text|serif|formal
Cardo|serif|elegant;Alegreya|serif|formal friendly;Domine|serif|formal;Vollkorn|serif|formal;Gelasio|serif|formal
Petrona|serif|friendly;Young Serif|serif|expressive;Instrument Serif|serif|elegant;DM Serif Display|serif|elegant;DM Serif Text|serif|elegant
Bodoni Moda|serif|elegant;Prata|serif|elegant;Cormorant|serif|elegant;Libre Bodoni|serif|elegant;Brygada 1918|serif|formal
Besley|serif|formal expressive;Noticia Text|serif|formal;Faustina|serif|formal;Piazzolla|serif|formal;Gloock|serif|expressive
Rufina|serif|elegant;Aleo|serif|friendly;IBM Plex Serif|serif|formal technical;Josefin Slab|serif|elegant;Crete Round|serif|friendly
Abril Fatface|display|expressive;Bebas Neue|display|expressive technical;Oswald|display|technical expressive;Anton|display|expressive;Archivo Black|display|expressive
Syne|display|expressive;Unbounded|display|expressive;Righteous|display|friendly expressive;Alfa Slab One|display|expressive;Ultra|display|expressive
Big Shoulders Display|display|expressive technical;Dela Gothic One|display|expressive;Bungee|display|expressive;Shrikhand|display|friendly expressive;Fjalla One|display|expressive
Passion One|display|friendly expressive;Staatliches|display|expressive;Teko|display|technical;League Spartan|display|expressive neutral;Lilita One|display|friendly
Bowlby One|display|expressive;Tilt Warp|display|friendly;Krona One|display|expressive;Michroma|display|technical;Orbitron|display|technical
Poiret One|display|elegant;Italiana|display|elegant;Cinzel|display|elegant formal;Marcellus|display|elegant formal;Yeseva One|display|elegant
Rozha One|display|elegant expressive;Climate Crisis|display|expressive;Rammetto One|display|friendly;Audiowide|display|technical;Gruppo|display|elegant
JetBrains Mono|mono|technical;IBM Plex Mono|mono|technical;Fira Code|mono|technical;Source Code Pro|mono|technical;Roboto Mono|mono|technical
Space Mono|mono|technical expressive;DM Mono|mono|technical;Inconsolata|mono|technical;Red Hat Mono|mono|technical;Martian Mono|mono|technical expressive
Geist Mono|mono|technical;Azeret Mono|mono|technical;Courier Prime|mono|technical;Spline Sans Mono|mono|technical;Chivo Mono|mono|technical
Caveat|hand|friendly;Pacifico|hand|friendly expressive;Dancing Script|hand|elegant;Lobster|hand|expressive;Kalam|hand|friendly
Patrick Hand|hand|friendly;Shadows Into Light|hand|friendly;Satisfy|hand|elegant;Great Vibes|hand|elegant;Sacramento|hand|elegant
Permanent Marker|hand|expressive;Amatic SC|hand|friendly;Indie Flower|hand|friendly;Kaushan Script|hand|expressive;Yellowtail|hand|elegant
Courgette|hand|friendly;Architects Daughter|hand|friendly;Gochi Hand|hand|friendly;Homemade Apple|hand|elegant;Gloria Hallelujah|hand|friendly
`.trim().split(/[;\n]/).map((s) => s.trim().split("|")).filter((r) => r.length === 3);

async function get(url, ua) {
  const u = new URL(url);
  if (u.protocol !== "https:" || !HOSTS.has(u.hostname)) throw new Error(`host not allowed: ${u.hostname}`);
  const res = await fetch(url, { headers: ua ? { "user-agent": ua } : {}, redirect: "error" });
  if (!res.ok) return null;
  return Buffer.from(await res.arrayBuffer());
}

/** Read metrics, licence and copyright from an sfnt (TTF). Throws on bad input. */
export function sfntInfo(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const tables = {};
  const n = dv.getUint16(4);
  for (let i = 0; i < n; i++) {
    const o = 12 + i * 16;
    tables[buf.toString("latin1", o, o + 4)] = { off: dv.getUint32(o + 8), len: dv.getUint32(o + 12) };
  }
  const { head, hhea, name } = tables;
  const os2 = tables["OS/2"];
  if (!head || !hhea || !os2 || !name) throw new Error("missing head/hhea/OS/2/name");
  const names = {};
  const count = dv.getUint16(name.off + 2), strOff = name.off + dv.getUint16(name.off + 4);
  for (let i = 0; i < count; i++) {
    const r = name.off + 6 + i * 12;
    const [plat, , lang, id, len, off] = [0, 2, 4, 6, 8, 10].map((k) => dv.getUint16(r + k));
    if (plat !== 3 || lang !== 0x409 || names[id]) continue;
    const s = buf.subarray(strOff + off, strOff + off + len);
    let t = "";
    for (let j = 0; j + 1 < s.length; j += 2) t += String.fromCharCode(s.readUInt16BE(j));
    names[id] = t;
  }
  const os2v = dv.getUint16(os2.off);
  return {
    upm: dv.getUint16(head.off + 18),
    asc: dv.getInt16(hhea.off + 4), desc: dv.getInt16(hhea.off + 6), gap: dv.getInt16(hhea.off + 8),
    avgw: dv.getInt16(os2.off + 2),
    xh: os2v >= 2 ? dv.getInt16(os2.off + 86) : 0,
    copyright: names[0] || "", licenceText: `${names[13] || ""} ${names[14] || ""}`, designer: names[9] || "",
  };
}

function licenceId(text) {
  if (/open font licen[sc]e|openfontlicense|scripts\.sil\.org\/ofl|\bOFL\b/i.test(text)) return "OFL-1.1";
  if (/apache\.org\/licenses|apache license/i.test(text)) return "Apache-2.0";
  if (/ubuntu font|\bufl\b/i.test(text)) return "UFL-1.0";
  return "";
}

const css2 = (fam, axis) => `https://fonts.googleapis.com/css2?family=${fam.replace(/ /g, "+")}${axis}`;

function faces(css) {
  const out = [];
  const re = /(?:\/\*\s*([\w-]+)\s*\*\/\s*)?@font-face\s*{([^}]*)}/g;
  for (let m; (m = re.exec(css));) {
    const body = m[2];
    out.push({
      subset: m[1] || "", url: (body.match(/url\(([^)]+)\)/) || [])[1],
      weight: (body.match(/font-weight:\s*([\d ]+);/) || [])[1]?.trim().replace(" ", ".."),
      range: (body.match(/unicode-range:\s*([^;]+);/) || [])[1]?.trim() || "",
    });
  }
  return out;
}

const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");

export async function buildFamily([family, cls, tags]) {
  // Try the smallest useful shape first: one variable file for 400..700, then statics.
  const tries = [[":wght@400..700", true], [":wght@400;600;700", false], [":wght@400;700", false], ["", false]];
  for (const [axis, variable] of tries) {
    const css = await get(css2(family, axis), CHROME_UA);
    if (!css) continue;
    const text = css.toString("utf8");
    if (!/format\('woff2'\)/.test(text)) throw new Error(`${family}: no woff2 in css2 answer`);
    const all = faces(text);
    const latin = all.filter((f) => f.subset === "latin" || (all.length === 1 && !f.subset));
    if (!latin.length) return null;
    const files = [];
    for (const f of latin) {
      const b = await get(f.url);
      if (!b || b.readUInt32BE(0) !== 0x774f4632) throw new Error(`${family}: bad woff2 ${f.url}`);
      files.push({ url: f.url, sha256: sha(b), bytes: b.length, family, format: "woff2", weight: f.weight || "400", range: f.range });
    }
    const weights = variable ? [400, 500, 600, 700] : latin.map((f) => Number(f.weight || 400));
    const ttfWeight = variable ? 700 : Math.max(...weights);
    const tcss = await get(css2(family, ttfWeight === 400 && !variable && weights.length === 1 ? "" : `:wght@${ttfWeight}`));
    const turl = tcss && (tcss.toString("utf8").match(/url\(([^)]+\.ttf)\)/) || [])[1];
    if (!turl) return null;
    const tb = await get(turl);
    if (!tb || tb.readUInt32BE(0) !== 0x00010000) throw new Error("no TrueType outline file"); // CFF-flavoured files are useless for logo outlines
    const info = sfntInfo(tb);
    const licence = licenceId(info.licenceText);
    if (!licence || licence === "UFL-1.0") throw new Error(`licence not usable: ${info.licenceText.trim() || "unknown"}`);
    files.push({ url: turl, sha256: sha(tb), bytes: tb.length, family, format: "ttf", weight: String(ttfWeight) });
    for (const f of files) f.licence = licence;
    const ranges = new Set(files.map((f) => f.range).filter(Boolean));
    return {
      entry: {
        family, class: cls, persona: tags.split(" "), variable, weights,
        metrics: { upm: info.upm, asc: info.asc, desc: info.desc, gap: info.gap, xh: info.xh, avgw: info.avgw },
        licence, copyright: info.copyright.slice(0, 200), designer: info.designer.slice(0, 80),
        woff2Bytes: files.filter((f) => f.format === "woff2").reduce((s, f) => s + f.bytes, 0),
        range: [...ranges][0] || "",
      },
      files: files.map(({ range, ...f }) => f),
    };
  }
  return null;
}

async function main() {
  const i = process.argv.indexOf("--metrics");
  if (i > 0) {
    const { copyright, licenceText, ...m } = sfntInfo(fs.readFileSync(process.argv[i + 1]));
    console.log(JSON.stringify(m));
    return;
  }
  const families = [], files = [], skipped = [];
  const queue = [...FAMILIES];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let row; (row = queue.shift());) {
      try {
        const r = await buildFamily(row);
        if (r) { families.push(r.entry); files.push(...r.files); } else skipped.push(row[0]);
      } catch (err) { skipped.push(`${row[0]} (${err.message})`); }
    }
  }));
  families.sort((a, b) => a.family.localeCompare(b.family));
  files.sort((a, b) => a.url.localeCompare(b.url));
  // The latin range is the same for nearly every family; store it once and only list the exceptions.
  const counts = {};
  for (const f of families) counts[f.range] = (counts[f.range] || 0) + 1;
  const latinRange = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  for (const f of families) if (f.range === latinRange) delete f.range;
  const built = new Date().toISOString().slice(0, 10);
  fs.mkdirSync(path.join(root, "data/manifest"), { recursive: true });
  fs.writeFileSync(path.join(root, "data/font-index.json"), JSON.stringify({ version: 1, built, source: "fonts.googleapis.com css2", latinRange, families }) + "\n");
  fs.writeFileSync(path.join(root, "data/manifest/fonts.json"), JSON.stringify({ version: 1, built, files: Object.fromEntries(files.map(({ url, ...f }) => [url, f])) }) + "\n");
  console.log(`families: ${families.length}, files: ${files.length}, skipped: ${skipped.length}`);
  if (skipped.length) console.log(`skipped: ${skipped.join(", ")}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
