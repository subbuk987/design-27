/**
 * Design 27 `page`: a category-typical skeleton with the generated tokens, fonts, icons, logo and one figure wired in,
 * a surface genome that differs from the last 5 builds (A16), then an automatic quick check. Never fetches.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { designDir, readTokens, writeProjectFile, ExistsError, projectPath } from "../lib/project.mjs";
import { formatReceipt } from "../lib/receipt.mjs";
import { buildSkeleton, collectParts, pickGenomes, auditRegions, resolveCategory } from "../lib/skeleton.mjs";
import { copyAssets } from "../lib/gallery.mjs";

export const meta = {
  verb: "page",
  family: "make",
  summary: "A full page skeleton from the brief and tokens, every generated part wired in, then a check.",
  aliases: ["landing page", "build a page", "make a page", "homepage", "web page", "site page"],
};

const HERE = path.dirname(fileURLToPath(import.meta.url));
const USAGE = `Usage: design27 page [--out index.html] [--category <word>] [--name "<brand>"] [--seed <s>] [--stack next|vite|astro] [--yes] [--no-check]
  Writes one static HTML skeleton. The agent then writes the copy into each <!-- d27:write --> slot.`;

/** Load a neighbour module, or null when its owner has not shipped it yet. */
export async function optional(rel) {
  try { return await import(pathToFileURL(path.join(HERE, rel)).href); } catch { return null; }
}

export async function loadBrief(cwd) {
  const mod = await optional("brief.mjs");
  try {
    if (mod?.readBrief) return mod.readBrief(cwd) || {};
    return JSON.parse(fs.readFileSync(path.join(designDir(cwd), "brief.json"), "utf8")) || {};
  } catch {
    return {};
  }
}

/** The figure the project generated (newest .design27/figures/<name>.svg) wins; else pick one from the brief. */
export async function figureFor(brief, cwd = process.cwd()) {
  const dir = path.join(designDir(cwd), "figures");
  const made = fs.existsSync(dir) ? fs.readdirSync(dir).filter((n) => /^[a-z0-9-]+\.svg$/.test(n))
    .sort((a, b) => fs.statSync(path.join(dir, b)).mtimeMs - fs.statSync(path.join(dir, a)).mtimeMs)[0] : null;
  if (made) return made.slice(0, -4);
  const fig = await optional("../lib/figure.mjs");
  try { return fig?.pickFigure ? String(fig.pickFigure(brief) || "") : ""; } catch { return ""; }
}

/** Build, write, check. Shared by `page` and `variants pick`. Returns an exit code. */
export async function writePage({ cwd, out, brief, genome, yes, check = true, stack, extraChecks = [] }) {
  const tokens = readTokens(cwd);
  const figure = await figureFor(brief, cwd);
  const assets = path.join(path.dirname(out), "design27");
  const rel = (f) => path.relative(cwd, f) || f;
  console.log(`Design 27 page will write: ${rel(out)} and copies of the generated parts in ${rel(assets)}/`);

  let result;
  try {
    copyAssets(designDir(cwd), assets, figure, (f, buf) => writeProjectFile(f, buf, { yes }));
    result = writeProjectFile(out, buildSkeleton({ brief, tokens, genome, parts: collectParts(assets, path.dirname(out), figure) }), { yes });
  } catch (err) {
    if (err instanceof ExistsError) { console.error(err.message); return 1; }
    throw err;
  }
  const html = fs.readFileSync(out, "utf8");
  const audit = auditRegions(html, brief.category);
  const parts = collectParts(assets, path.dirname(out), figure);
  const history = await optional("../lib/history.mjs");
  if (history?.recordGenome) history.recordGenome(cwd, genome);

  const checks = [`regions ${audit.placed}/${audit.of} (N8)`, ...extraChecks];
  let code = 0;
  if (check) {
    const r = spawnSync(process.execPath, [path.join(HERE, "..", "d27-check.mjs"), out, "--quick", "--json"], { encoding: "utf8", cwd });
    let d = null;
    try { d = JSON.parse(r.stdout); } catch { /* reported below */ }
    checks.push(d ? `check ${d.receipt?.grade} (${d.hardFails} hard, ${d.softWarns} soft)` : "check did not run");
    if (r.status === 2) code = 2;
  }
  const missing = [
    !parts.css.some((h) => h.endsWith("palette.css")) && "palette",
    !parts.css.some((h) => h.endsWith("type.css")) && "type",
    !parts.logo && "logo",
    !Object.keys(parts.icons).length && "icons",
    !parts.figure && "figure",
  ].filter(Boolean);
  if (missing.length) checks.push(`not wired yet: ${missing.join(", ")}`);
  const slots = (html.match(/<!-- d27:write /g) || []).length;
  const stackNote = stack ? `; for ${stack}, move the head links into the root layout and keep the regions as they are` : "";
  console.log(formatReceipt({
    made: [`${rel(out)}${result === "unchanged" ? " (unchanged)" : ""}`, `${rel(assets)}/`],
    checks,
    next: `write the ${slots} d27:write slots${stackNote}, then /design27 check ${rel(out)}`,
  }));
  return code;
}

function parse(args) {
  const o = {};
  const VALUE = new Set(["--out", "--category", "--name", "--seed", "--stack"]);
  for (let i = 0; i < args.length; i++) {
    const [flag, eq] = args[i].split(/=(.*)/s);
    if (VALUE.has(flag)) {
      const v = eq ?? args[++i];
      if (!v) throw new Error(`${flag} needs a value.`);
      o[flag.slice(2)] = v;
    } else if (["--yes", "--no-check", "--help", "-h"].includes(flag)) o[flag.replace(/^-+/, "")] = true;
    else throw new Error(`Unknown argument: ${args[i]}.`);
  }
  if (o.stack && !["next", "vite", "astro"].includes(o.stack)) throw new Error("--stack must be next, vite or astro.");
  return o;
}

export async function run(args) {
  let o;
  try { o = parse(args); } catch (err) { console.error(`${err.message}\n${USAGE}`); return 3; }
  if (o.help || o.h) { console.log(USAGE); return 0; }
  const cwd = process.cwd();
  const brief = { ...(await loadBrief(cwd)) };
  if (o.category) brief.category = o.category;
  if (o.name) brief.name = o.name;
  const cat = resolveCategory(brief.category);
  const history = await optional("../lib/history.mjs");
  const isNovel = (g) => !history?.genomeDistance || history.genomeDistance(cwd, g).ok;
  let genome;
  try {
    [genome] = pickGenomes({ seed: o.seed ?? crypto.randomBytes(4).toString("hex"), count: 1, isNovel });
  } catch (err) { console.error(err.message); return 1; }
  const extra = [history?.genomeDistance ? `genome differs from last builds (A16)` : "history module missing: genome not compared"];
  if (cat.fallback) extra.push(`category "${brief.category}" unknown: used landing`);
  return writePage({ cwd, out: projectPath(o.out || "index.html", cwd), brief, genome, yes: !!o.yes, check: !o["no-check"], stack: o.stack, extraChecks: extra });
}
