/**
 * Design 27 — `type`: ≤ 2 self-hosted font families, a fluid scale, metric-matched fallbacks and DTCG tokens.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { designDir, writeProjectFile, ExistsError } from "../lib/project.mjs";
import { formatReceipt } from "../lib/receipt.mjs";
import { buildType, lintType, resolveFont, BUDGET_BYTES } from "../lib/type.mjs";
import { fetchLog, recordLock, OfflineError, PinError } from "../lib/fetch-pinned.mjs";

export const meta = {
  verb: "type",
  family: "make",
  summary: "Type system: up to 2 self-hosted font families, a fluid scale, metric-matched fallbacks and tokens.",
  aliases: ["fonts", "typography", "typeface", "font pairing", "type scale", "pick fonts"],
};

const USAGE = `Usage: design27 type [tone words...] [--tone <words>] [--category <c>] [--keep "<Display>,<Body>"] [--seed <s>] [--offline] [--yes]
  Picks fonts from the pinned index (data/font-index.json), fetches them once from fonts.gstatic.com (SHA-256 checked),
  and writes .design27/type.css, fonts/, tokens/type.tokens.json, type-specimen.html, type-head.html, fonts/LICENSES.md.
  --offline uses only the cache (~/.cache/design-27/assets) and fails if a file is missing.`;

function parse(args) {
  const o = { tone: [], keep: [], offline: false, yes: false };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const val = () => { if (i + 1 >= args.length) throw new Error(`${a} needs a value`); return args[++i]; };
    if (a === "--help" || a === "-h") o.help = true;
    else if (a === "--offline") o.offline = true;
    else if (a === "--yes" || a === "-y") o.yes = true;
    else if (a === "--tone") o.tone.push(val());
    else if (a === "--category") o.category = val();
    else if (a === "--seed") o.seed = val();
    else if (a === "--keep") o.keep.push(...val().split(",").map((s) => s.trim()).filter(Boolean));
    else if (a.startsWith("-")) throw new Error(`unknown flag ${a}`);
    else o.tone.push(a);
  }
  return o;
}

function readBriefSafe(cwd) {
  try { return JSON.parse(fs.readFileSync(path.join(designDir(cwd), "brief.json"), "utf8")); } catch { return {}; }
}

export async function run(args) {
  let o;
  try { o = parse(args); } catch (err) { console.error(`${err.message}\n${USAGE}`); return 3; }
  if (o.help) { console.log(USAGE); return 0; }
  const cwd = process.cwd();
  const dir = designDir(cwd);
  const brief = readBriefSafe(cwd);
  const tone = o.tone.length ? o.tone.join(" ") : String(brief.tone || "");
  const category = o.category || String(brief.category || "");
  const seed = o.seed || crypto.randomBytes(4).toString("hex");

  let t;
  try { t = buildType({ tone, category, keep: o.keep, seed }); } catch (err) { console.error(`type: ${err.message}`); return 1; }
  const failed = lintType(t.css).filter((f) => !f.ok);
  if (failed.length) {
    for (const f of failed) console.error(`type: hard gate ${f.rule} failed: ${f.detail}`);
    return 2;
  }

  const outs = ["type.css", "type-head.html", "type-specimen.html", "fonts/LICENSES.md", "tokens/type.tokens.json", ...t.files.map((f) => f.path)];
  console.log(`type: ${t.report.display} + ${t.report.body} (seed ${seed}). Will write in ${path.relative(cwd, dir) || "."}/: ${outs.join(", ")}`);

  const fonts = [];
  try {
    for (const f of t.files) {
      const w = f.weight.includes("..") ? Number(f.weight.split("..")[0]) : Number(f.weight);
      fonts.push({ ...f, data: (await resolveFont(f.family, { weight: w, format: "woff2", offline: o.offline })).bytes });
    }
  } catch (err) {
    if (err instanceof OfflineError) console.error(`type: missing asset ${err.url}\n${err.message}`);
    else if (err instanceof PinError) console.error(`type: refused ${err.url || "font"}: ${err.message}`);
    else console.error(`type: ${err.message}`);
    return 1;
  }
  const bytes = fonts.reduce((s, f) => s + f.data.length, 0);
  const notes = [...t.report.notes];
  if (bytes > BUDGET_BYTES) notes.push(`override: fonts ${Math.round(bytes / 1024)} KB > 120 KB budget (T15), kept by --keep`);

  const writes = [
    ...fonts.map((f) => [path.join(dir, f.path), f.data]),
    [path.join(dir, "type.css"), t.css],
    [path.join(dir, "type-head.html"), t.head],
    [path.join(dir, "type-specimen.html"), t.specimen],
    [path.join(dir, "fonts", "LICENSES.md"), t.licenses],
    [path.join(dir, "tokens", "type.tokens.json"), JSON.stringify(t.tokens, null, 2) + "\n"],
  ];
  // Check every target first, so a refusal never leaves half a type system behind.
  const clash = writes.find(([file, data]) => !o.yes && fs.existsSync(file) && !fs.readFileSync(file).equals(Buffer.from(data)));
  if (clash) { console.error(`type: ${new ExistsError(clash[0]).message}`); return 1; }
  const results = writes.map(([file, data]) => writeProjectFile(file, data, o));
  recordLock(dir, fonts.map((f) => f.url));
  for (const n of notes) console.log(`note: ${n}`);
  const written = results.filter((r) => r === "written").length;
  console.log(formatReceipt({
    made: [`.design27/type.css, fonts/ (${fonts.length} woff2, ${Math.round(bytes / 1024)} KB), tokens/type.tokens.json, type-specimen.html, type-head.html (${written} written)`],
    checks: ["T1 body leading/measure", "T3 rem + clamp", "W5 fluid ≤ 2.5×", "T5 blocklist", `${t.report.families}/2 families`, `fonts ${Math.round(bytes / 1024)}/120 KB`, "SHA-256 pinned"],
    next: "/design27 icons",
    fetched: fetchLog.filter((u) => fonts.some((f) => f.url === u)),
  }));
  return 0;
}
