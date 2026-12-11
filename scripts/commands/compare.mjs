/**
 * Design 27 `compare a b`: two pages side by side as metric diffs (bytes, complexity, colours, typicality, check findings).
 * Static and offline; render metrics (CLS, contrast on screen) come from `check --full` on each page.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { formatReceipt } from "../lib/receipt.mjs";
import { auditRegions } from "../lib/skeleton.mjs";

export const meta = {
  verb: "compare",
  family: "show",
  summary: "Two pages side by side with metric diffs: bytes, complexity, colours, typicality, findings.",
  aliases: ["diff pages", "which is better", "compare pages", "a vs b", "side by side metrics"],
};

const CHECKER = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "d27-check.mjs");
const USAGE = "Usage: design27 compare <a.html> <b.html> [--category <word>] [--json]";

/** Offline metrics for one HTML file. */
export function pageMetrics(file, category) {
  const html = fs.readFileSync(file, "utf8");
  const cat = category || /data-d27-category="([a-z]+)"/.exec(html)?.[1] || "landing";
  const audit = auditRegions(html, cat);
  const colours = new Set((html.match(/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch|oklab)a?\([^)]*\)/gi) || []).map((c) => c.toLowerCase()));
  const r = spawnSync(process.execPath, [CHECKER, file, "--quick", "--json"], { encoding: "utf8" });
  let d = null;
  try { d = JSON.parse(r.stdout); } catch { /* checker missing or crashed: metrics stay null */ }
  return {
    bytes: Buffer.byteLength(html),
    gzipBytes: zlib.gzipSync(html).length,
    elements: (html.match(/<[a-zA-Z][\w-]*/g) || []).length,
    colourLiterals: colours.size,
    regions: `${audit.placed}/${audit.of}`,
    slotsLeft: (html.match(/<!-- d27:write /g) || []).length,
    hard: d?.hardFails ?? null,
    soft: d?.softWarns ?? null,
  };
}

export async function run(args) {
  if (args.includes("--help") || args.includes("-h")) { console.log(USAGE); return 0; }
  const ci = args.indexOf("--category");
  const category = ci === -1 ? undefined : args[ci + 1];
  const [a, b] = args.filter((x, i) => !x.startsWith("--") && !(ci !== -1 && i === ci + 1));
  if (!a || !b || !fs.existsSync(a) || !fs.existsSync(b)) { console.error(`compare needs two existing HTML files.\n${USAGE}`); return 3; }
  const ma = pageMetrics(a, category);
  const mb = pageMetrics(b, category);
  if (args.includes("--json")) { console.log(JSON.stringify({ a: { file: a, ...ma }, b: { file: b, ...mb } }, null, 2)); return 0; }
  const rows = Object.keys(ma).map((k) => {
    const delta = typeof ma[k] === "number" && typeof mb[k] === "number" ? (mb[k] - ma[k] > 0 ? `+${mb[k] - ma[k]}` : String(mb[k] - ma[k])) : "";
    return `${k.padEnd(15)} ${String(ma[k]).padStart(8)} ${String(mb[k]).padStart(8)} ${delta.padStart(8)}`;
  });
  console.log(`${"metric".padEnd(15)} ${"a".padStart(8)} ${"b".padStart(8)} ${"b - a".padStart(8)}\n${rows.join("\n")}`);
  console.log(formatReceipt({
    made: [],
    checks: ["static metrics", "quick check on both", "render metrics not run (use check --full)"],
    next: `/design27 check ${b} --full`,
  }));
  return 0;
}
