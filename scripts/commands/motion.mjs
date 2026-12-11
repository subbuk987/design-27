/**
 * Design 27 — `design27 motion [calm|lively|snappy] [--yes]` writes motion tokens + motion.css;
 * `design27 motion --lint <file.css> [--json]` checks a motion stylesheet.
 */
import fs from "node:fs";
import path from "node:path";
import { buildMotion, lintMotion, CHARACTERS } from "../lib/motion.mjs";
import { designDir, writeProjectFile, writeTokens, ExistsError } from "../lib/project.mjs";
import { formatReceipt } from "../lib/receipt.mjs";

export const meta = {
  verb: "motion",
  family: "make",
  summary: "Motion tokens and named CSS recipes with a reduced-motion twin.",
  aliases: ["motion tokens", "animation tokens", "easing", "durations", "motion system", "transition timing"],
};

const USAGE = "Usage: design27 motion [calm|lively|snappy] [--yes]   |   design27 motion --lint <file.css> [--json]";

export async function run(args) {
  const yes = args.includes("--yes");
  const lintAt = args.indexOf("--lint");
  if (lintAt !== -1) return lint(args[lintAt + 1], args.includes("--json"));

  const charAt = args.indexOf("--character");
  const positional = args.filter((a, i) => !a.startsWith("--") && (charAt === -1 || i !== charAt + 1));
  const character = charAt !== -1 ? args[charAt + 1] : positional[0] || "calm";
  if (!Object.hasOwn(CHARACTERS, character || "")) {
    console.error(`Unknown motion character: ${character}. Pick one of: ${Object.keys(CHARACTERS).join(", ")}.\n${USAGE}`);
    return 3;
  }

  const { tokens, css } = buildMotion({ character });
  const findings = lintMotion(css);
  if (findings.length) {
    // Never write output that breaks its own rules.
    console.error(`Design 27 motion: generated CSS failed its own lint:\n${findings.map((f) => `  ${f.rule} ${f.message}`).join("\n")}`);
    return 1;
  }

  const cwd = process.cwd();
  const dir = designDir(cwd);
  const tokenFile = path.join(dir, "tokens", "motion.tokens.json");
  const cssFile = path.join(dir, "motion.css");
  const rel = (f) => path.relative(cwd, f);
  console.log(`Design 27 motion (${character}) will write: ${rel(tokenFile)}, ${rel(cssFile)}`);

  let results;
  try {
    results = [writeTokens(cwd, "motion", tokens, { yes }), writeProjectFile(cssFile, css, { yes })];
  } catch (err) {
    if (err instanceof ExistsError) { console.error(err.message); return 1; }
    throw err;
  }

  const made = [tokenFile, cssFile].map((f, i) => `${rel(f)}${results[i] === "unchanged" ? " (unchanged)" : ""}`);
  const note = positional[0] || charAt !== -1 ? "" : " (default calm; pass lively or snappy)";
  console.log(formatReceipt({
    made,
    checks: [`motion lint 0 findings${note}`, "exit <= 0.85x enter", "reduced-motion twin present"],
    next: "/design27 animate <target>  (link .design27/motion.css, then use the d27-* classes)",
  }));
  return 0;
}

function lint(file, json) {
  if (!file || !fs.existsSync(file)) {
    console.error(`design27 motion --lint needs a CSS file.\n${USAGE}`);
    return 3;
  }
  const findings = lintMotion(fs.readFileSync(file, "utf8"));
  const hard = findings.filter((f) => f.tier === "hard").length;
  if (json) console.log(JSON.stringify({ file, findings }, null, 2));
  else {
    for (const f of findings) console.log(`${f.tier === "hard" ? "FAIL" : "WARN"} ${f.rule} ${f.message}`);
    console.log(formatReceipt({
      made: [],
      checks: [`motion lint ${findings.length} findings (${hard} hard)`],
      next: hard ? "Fix the FAIL lines, then re-run the lint" : "/design27 check <page>",
    }));
  }
  return hard ? 2 : 0;
}
