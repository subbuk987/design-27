/**
 * Design 27 `extract`: colours and font stacks from a local CSS/HTML/PNG file or a loopback page, as DTCG tokens.
 */
import path from "node:path";
import { designDir, writeProjectFile, ExistsError, projectPath } from "../lib/project.mjs";
import { formatReceipt } from "../lib/receipt.mjs";
import { extractTokens } from "../lib/extract.mjs";

export const meta = {
  verb: "extract",
  family: "system",
  summary: "Pull colours and font stacks from a local file, a screenshot or a localhost page into DTCG tokens.",
  aliases: ["pull tokens", "grab the colors", "from screenshot", "reverse engineer", "tokens from site", "harvest"],
};

const USAGE = `Usage: design27 extract <file.css|file.html|file.png|http://localhost:PORT/...> [--render] [--out <file>] [--yes] [--json]
  Reads local files and loopback pages only; any other URL is refused (no network).
  --render  also screenshot a local HTML file in the jailed Chrome render and add its pixel colours
  --out     write here instead of .design27/extracted.tokens.json
  --json    print the tokens instead of writing a file`;

export async function run(args) {
  let target = null, out = null, yes = false, json = false, render = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--help" || a === "-h") { console.log(USAGE); return 0; }
    if (a === "--yes") yes = true;
    else if (a === "--json") json = true;
    else if (a === "--render") render = true;
    else if (a === "--out" || a.startsWith("--out=")) {
      out = a.includes("=") ? a.slice(6) : args[++i];
      if (!out) { console.error(`--out needs a file.\n${USAGE}`); return 3; }
    } else if (!a.startsWith("-") && !target) target = a;
    else { console.error(`Unknown argument: ${a}.\n${USAGE}`); return 3; }
  }
  if (!target) { console.error(USAGE); return 3; }

  let tokens;
  try { tokens = await extractTokens(target, { render }); } catch (err) { console.error(err.message); return 1; }
  if (json) { console.log(JSON.stringify(tokens, null, 2)); return 0; }

  const cwd = process.cwd();
  const file = projectPath(out || path.join(designDir(cwd), "extracted.tokens.json"), cwd);
  const rel = path.relative(cwd, file);
  console.log(`Will write: ${rel}`);
  let status;
  try { status = writeProjectFile(file, JSON.stringify(tokens, null, 2) + "\n", { yes }); } catch (err) {
    if (err instanceof ExistsError) { console.error(new ExistsError(rel).message); return 1; }
    throw err;
  }
  const c = tokens.color;
  const n = (o) => Object.keys(o || {}).length;
  for (const note of c.$extensions.design27.notes) console.log(`note: ${note}`);
  const checks = [`roles light ${n(c.light)}/15, dark ${n(c.dark)}/15`, `${n(c.vars) + n(c.found)} unassigned colours`, `${n(tokens.font) - (tokens.font ? 1 : 0)} font stacks`];
  const accent = c.light?.accent?.$value || c.found?.["1"]?.$value;
  const next = accent ? `/design27 palette --anchor ${accent}` : "/design27 palette";
  console.log(formatReceipt({ made: [`${rel}${status === "unchanged" ? " (unchanged)" : ""}`], checks, next }));
  return 0;
}
