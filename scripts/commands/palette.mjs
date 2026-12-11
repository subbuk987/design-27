/**
 * Design 27 `palette`: colour roles, scales and chart sets as DTCG tokens + CSS + a swatch sheet. Never fetches.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { designDir, writeProjectFile, ExistsError } from "../lib/project.mjs";
import { formatReceipt } from "../lib/receipt.mjs";
import { buildPalette, renderSwatches } from "../lib/palette.mjs";

export const meta = {
  verb: "palette",
  family: "make",
  summary: "Colour system: OKLCH scales, light and dark roles that pass WCAG contrast, chart sets.",
  aliases: ["colors", "colours", "color scheme", "colour palette", "theme colors", "brand colours"],
};

const USAGE = `Usage: design27 palette [--mood "<words>"] [--anchor <#hex>] [--category <word>] [--locale <code>] [--aaa] [--seed <s>] [--yes] [--json]
  --mood      mood words (calm, energetic, friendly...): they set chroma and lightness, not hue
  --anchor    brand hex; its hue is kept, lightness moves only as far as contrast needs
  --category  brief category (fintech, bakery, news...): biases the seed hue
  --aaa       body text 7:1, large text 4.5:1
  --seed      same seed + same inputs = same palette
  --yes       replace existing palette files
Defaults come from .design27/brief.json (category, tone, locale) when present.`;

const VALUE_FLAGS = new Set(["--mood", "--anchor", "--category", "--locale", "--seed"]);
const BOOL_FLAGS = new Set(["--aaa", "--yes", "--json", "--offline", "--help", "-h"]);

function parse(args) {
  const o = {};
  for (let i = 0; i < args.length; i++) {
    const [flag, eq] = args[i].split(/=(.*)/s);
    if (VALUE_FLAGS.has(flag)) {
      const v = eq ?? args[++i];
      if (v == null || v === "") throw new Error(`${flag} needs a value.`);
      o[flag.slice(2)] = v;
    } else if (BOOL_FLAGS.has(flag)) o[flag.replace(/^-+/, "")] = true;
    else throw new Error(`Unknown argument: ${args[i]}.`);
  }
  return o;
}

function readBrief(cwd) {
  try {
    const b = JSON.parse(fs.readFileSync(path.join(designDir(cwd), "brief.json"), "utf8"));
    return b && typeof b === "object" ? b : {};
  } catch {
    return {};
  }
}

export async function run(args) {
  let o;
  try { o = parse(args); } catch (err) { console.error(`${err.message}\n${USAGE}`); return 3; }
  if (o.help || o.h) { console.log(USAGE); return 0; }
  const cwd = process.cwd();
  const brief = readBrief(cwd);
  const str = (v) => (typeof v === "string" ? v : "");
  const opts = {
    mood: o.mood ?? (str(brief.tone) || str(brief.emotion?.target)),
    anchor: o.anchor ?? null,
    category: o.category ?? str(brief.category),
    locale: o.locale ?? str(brief.locale),
    aaa: !!o.aaa,
    seed: o.seed ?? crypto.randomBytes(4).toString("hex"),
  };

  let built;
  try { built = buildPalette(opts); } catch (err) { console.error(err.message); return 3; }
  const { tokens, css, report } = built;
  const dir = designDir(cwd);
  const files = [
    [path.join(dir, "tokens", "color.tokens.json"), JSON.stringify(tokens, null, 2) + "\n"],
    [path.join(dir, "palette.css"), css],
    [path.join(dir, "swatches.html"), renderSwatches(tokens, report)],
  ];
  const rel = (f) => path.relative(cwd, f);
  const log = o.json ? () => {} : (s) => console.log(s);

  if (report.failures.length) {
    if (o.json) console.log(JSON.stringify({ ok: false, report }, null, 2));
    else console.error(`Palette gate failed, nothing written:\n${report.failures.map((f) => `  [${f.rules.join(",")}] ${f.detail}`).join("\n")}`);
    return 2;
  }

  log(`Will write: ${files.map(([f]) => rel(f)).join(", ")}`);
  // Refuse before writing anything, so a refusal never leaves a half-updated palette.
  for (const [f, data] of files) {
    if (!o.yes && fs.existsSync(f) && !fs.readFileSync(f).equals(Buffer.from(data))) {
      console.error(new ExistsError(rel(f)).message);
      return 1;
    }
  }
  const status = files.map(([f, data]) => `${rel(f)}${writeProjectFile(f, data, { yes: !!o.yes }) === "unchanged" ? " (unchanged)" : ""}`);

  const passed = report.pairs.filter((p) => p.pass).length;
  for (const s of report.shifts) log(`shifted ${s.mode} ${s.role} ${s.from} -> ${s.to} at fixed hue: ${s.why}`);
  for (const w of report.warnings) log(`review ${w.rule}: ${w.detail}`);
  log(`seed ${report.seed} (re-run with --seed ${report.seed} for the same palette)`);
  if (o.json) {
    console.log(JSON.stringify({ ok: true, files: files.map(([f]) => rel(f)), report }, null, 2));
    return 0;
  }
  const checks = [`WCAG ${passed}/${report.pairs.length} pairs light+dark${opts.aaa ? " (AAA)" : ""}`, "CVD status gap", "charts C14"];
  if (report.shifts.length) checks.push(`${report.shifts.length} lightness shifts`);
  if (report.warnings.length) checks.push(`review ${[...new Set(report.warnings.map((w) => w.rule))].join("/")}`);
  console.log(formatReceipt({ made: status, checks, next: "/design27 type" }));
  return 0;
}
