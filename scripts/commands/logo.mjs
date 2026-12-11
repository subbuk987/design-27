/**
 * Design 27 — `logo`: mark, outlined wordmark, lockups, favicon set and usage sheet under .design27/logo/.
 */
import fs from "node:fs";
import path from "node:path";
import { designDir, writeProjectFile, readTokens } from "../lib/project.mjs";
import { formatReceipt } from "../lib/receipt.mjs";
import { buildLogo, GlyphError, FALLBACK_FAMILIES } from "../lib/logo.mjs";
import { recordLock } from "../lib/fetch-pinned.mjs";

export const meta = {
  verb: "logo",
  family: "make",
  summary: "Geometric mark, outlined wordmark, lockups and the full favicon set.",
  aliases: ["logomark", "wordmark", "favicon", "brand mark", "logotype", "app icon"],
};

const USAGE = `Usage: design27 logo "<brand name>" [--category <c>] [--style <words>] [--seed <n>] [--font-file <ttf>]... [--offline] [--yes]`;

function parseArgs(args) {
  const o = { words: [], fontFiles: [] };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const val = () => {
      const v = args[++i];
      if (v === undefined || v.startsWith("--")) throw new Error(`${a} needs a value.`);
      return v;
    };
    if (a === "--yes" || a === "-y") o.yes = true;
    else if (a === "--offline") o.offline = true;
    else if (a === "--json") o.json = true;
    else if (a === "--help" || a === "-h") o.help = true;
    else if (a === "--name") o.name = val();
    else if (a === "--category") o.category = val();
    else if (a === "--style") o.style = val();
    else if (a === "--seed") o.seed = val();
    else if (a === "--font-file") o.fontFiles.push(path.resolve(val()));
    else if (a.startsWith("--")) throw new Error(`Unknown option ${a}.`);
    else o.words.push(a);
  }
  o.name ??= o.words.join(" ");
  return o;
}

/** First token whose key matches `re` and whose $value passes `ok`, depth-first. */
function findToken(obj, re, ok) {
  if (!obj || typeof obj !== "object") return null;
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === "object" && "$value" in v && re.test(k) && ok(v.$value)) return v.$value;
  }
  for (const v of Object.values(obj)) {
    const hit = v && typeof v === "object" && !("$value" in v) ? findToken(v, re, ok) : null;
    if (hit) return hit;
  }
  return null;
}

function readBrief(cwd) {
  try { return JSON.parse(fs.readFileSync(path.join(designDir(cwd), "brief.json"), "utf8")); } catch { return {}; }
}

export async function run(args) {
  let o;
  try { o = parseArgs(args); } catch (err) { console.error(`${err.message}\n${USAGE}`); return 3; }
  if (o.help) { console.log(USAGE); return 0; }
  const cwd = process.cwd();
  const brief = readBrief(cwd);
  const name = (o.name || brief.name || brief.brand || "").trim();
  if (!name) { console.error(`Give the brand name.\n${USAGE}`); return 3; }

  let tokens = {};
  try { tokens = readTokens(cwd); } catch (err) { console.error(`Could not read .design27/tokens: ${err.message}`); return 1; }
  const isHex = (v) => typeof v === "string" && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v);
  const colors = {
    accent: findToken(tokens, /^(accent|brand|primary)$/i, isHex),
    ink: findToken(tokens, /^(ink|text|fg|foreground|on-surface)$/i, isHex),
    surface: findToken(tokens, /^(surface|bg|background|canvas|paper)$/i, isHex),
  };
  const fam = (v) => (Array.isArray(v) ? v[0] : typeof v === "string" ? v.split(",")[0] : null)?.replace(/["']/g, "").trim();
  const tokenFamily = fam(findToken(tokens, /^(display|heading|brand|logo|body)$/i, (v) => typeof v === "string" || Array.isArray(v)));
  const families = [tokenFamily, ...FALLBACK_FAMILIES].filter(Boolean);

  const outDir = path.join(designDir(cwd), "logo");
  const rel = path.relative(cwd, outDir) || outDir;
  let built;
  try {
    built = await buildLogo({
      name, style: o.style ?? brief.tone ?? "", category: o.category ?? brief.category ?? "",
      seed: o.seed ?? name, offline: !!o.offline, fontFiles: o.fontFiles, families, colors,
    });
  } catch (err) {
    console.error(err instanceof GlyphError ? `Logo stopped: ${err.message}` : `Logo failed: ${err.message}`);
    return err instanceof GlyphError ? 2 : 1;
  }

  const { files, report, fetched, used = [] } = built;
  console.log(`Will write ${files.length} files to ${rel}/: ${files.map((f) => f.name).join(", ")}`);
  const clash = files.filter((f) => {
    const p = path.join(outDir, f.name);
    return fs.existsSync(p) && !fs.readFileSync(p).equals(Buffer.isBuffer(f.data) ? f.data : Buffer.from(f.data));
  });
  if (clash.length && !o.yes) {
    console.error(`${clash.length} file(s) in ${rel}/ already exist with different content (${clash.map((f) => f.name).join(", ")}). Re-run with --yes to replace them.`);
    return 1;
  }
  let written = 0;
  for (const f of files) if (writeProjectFile(path.join(outDir, f.name), f.data, { yes: !!o.yes }) === "written") written++;
  if (used.length) recordLock(designDir(), used);

  if (o.json) console.log(JSON.stringify(report));
  if (report.fallback) console.log(`Font: ${report.font} (fallback; skipped ${report.tried.slice(0, -1).join(", ")}).`);
  const m = report.mark;
  console.log(formatReceipt({
    made: [`${rel}/ (${written} written, ${files.length - written} unchanged)`],
    checks: [
      `glyphs ${[...name].filter((c) => !/\s/.test(c)).length}/${[...name].filter((c) => !/\s/.test(c)).length} in ${report.font}`,
      `16px test ${report.smallSize.shapes16} shape/${report.smallSize.holes16} hole`,
      `SVG hygiene ${files.filter((f) => f.name.endsWith(".svg")).length} clean`,
      `mark ${m.container}+${m.cue} (${m.primitives} primitives${m.descriptive ? ", category cue" : ", abstract"})`,
      `kerning: ${report.kerning}`,
    ],
    next: "/design27 page",
    fetched,
  }));
  return 0;
}
