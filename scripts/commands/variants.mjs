/**
 * Design 27 `variants`: 3 (max 5) surface genomes on one skeleton, shown side by side. `variants pick <n>` promotes one
 * to the real page and records its genome. Never fetches; --serve uses the jailed loopback server.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { readTokens, projectPath, designDir, writeProjectFile } from "../lib/project.mjs";
import { formatReceipt } from "../lib/receipt.mjs";
import { pickGenomes, genesDiffer, resolveCategory } from "../lib/skeleton.mjs";
import { writeVariants, readVariants, serveGallery, variantsDir, figureSvg } from "../lib/gallery.mjs";
import { rankFigures } from "../lib/figure.mjs";
import { optional, loadBrief, figureFor, writePage } from "./page.mjs";

export const meta = {
  verb: "variants",
  family: "show",
  summary: "Three surface options on one skeleton, side by side; pick one to promote it.",
  aliases: ["options", "alternatives", "show me options", "a few versions", "side by side", "explore directions"],
};

const USAGE = `Usage: design27 variants [--count 3] [--seed <s>] [--category <word>] [--name "<brand>"] [--serve]
       design27 variants pick <n> [--out index.html] [--yes]
  Rebuilds .design27/variants/ (its own scratch folder). --serve opens it on 127.0.0.1 until Ctrl+C.`;

function flag(args, name) {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
}

export async function run(args) {
  if (args.includes("--help") || args.includes("-h")) { console.log(USAGE); return 0; }
  const cwd = process.cwd();
  const rel = (f) => path.relative(cwd, f);
  if (args[0] === "pick") return pick(cwd, args.slice(1));

  const count = Number(flag(args, "--count") ?? 3);
  if (!Number.isInteger(count) || count < 2 || count > 5) { console.error(`--count must be 2 to 5.\n${USAGE}`); return 3; }
  const brief = { ...(await loadBrief(cwd)) };
  if (flag(args, "--category")) brief.category = flag(args, "--category");
  if (flag(args, "--name")) brief.name = flag(args, "--name");
  const seed = flag(args, "--seed") ?? crypto.randomBytes(4).toString("hex");
  const history = await optional("../lib/history.mjs");
  const isNovel = (g) => !history?.genomeDistance || history.genomeDistance(cwd, g).ok;

  let genomes;
  try { genomes = pickGenomes({ seed, count, isNovel }); } catch (err) { console.error(err.message); return 1; }
  const figure = await figureFor(brief, cwd);
  const pitch = resolveCategory(brief.category).key === "landing";
  // A pitch gets one figure per direction; a figure the project generated stays first (round-4 wiring fix).
  const generated = fs.existsSync(path.join(designDir(cwd), "figures", `${figure}.svg`)) ? figure : null;
  const figures = pitch ? [...new Set([generated, ...rankFigures(brief, count)].filter(Boolean))].slice(0, count) : null;
  console.log(`Design 27 variants will rebuild: ${rel(variantsDir(cwd))}/ (gallery + ${count} pages)`);
  const { gallery } = writeVariants(cwd, { brief, tokens: readTokens(cwd), genomes, figure, figures, seed });
  let minDiff = Infinity;
  for (let i = 0; i < genomes.length; i++) for (let j = i + 1; j < genomes.length; j++) minDiff = Math.min(minDiff, genesDiffer(genomes[i], genomes[j]));

  const checks = [`${count} genomes, each pair differs in >= ${minDiff} genes`, `skeleton ${resolveCategory(brief.category).key}`];
  if (figures) checks.push(`figures ${figures.join(", ")} (${new Set(figures).size} distinct)`);
  checks.push(history?.genomeDistance ? "all differ from the last builds (A16)" : "history module missing: not compared");
  if (args.includes("--serve")) {
    const server = await serveGallery(variantsDir(cwd));
    console.log(`serving ${server.origin}/index.html`);
    console.log(formatReceipt({ made: [rel(gallery)], checks, next: "/design27 variants pick <n>  (Ctrl+C stops the server)" }));
    await new Promise((resolve) => { process.once("SIGINT", resolve); process.once("SIGTERM", resolve); });
    await server.close();
    return 0;
  }
  console.log(formatReceipt({ made: [rel(gallery)], checks, next: "open the gallery (or add --serve), then /design27 variants pick <n>" }));
  return 0;
}

async function pick(cwd, args) {
  const n = Number(args[0]);
  const saved = readVariants(cwd);
  if (!saved?.genomes?.length) { console.error("No variants yet. Run design27 variants first."); return 1; }
  if (!Number.isInteger(n) || n < 1 || n > saved.genomes.length) { console.error(`pick needs a number from 1 to ${saved.genomes.length}.\n${USAGE}`); return 3; }
  const brief = { ...(await loadBrief(cwd)) };
  if (saved.category) brief.category = saved.category;
  if (saved.name) brief.name = saved.name;
  const out = projectPath(flag(args, "--out") || "index.html", cwd);
  const figure = saved.figures?.[n - 1];
  const extraChecks = [`promoted variant ${n}`];
  if (figure && /^[a-z0-9-]+$/.test(figure)) {
    // writePage wires the newest .design27/figures/*.svg, so make the picked one the project's figure.
    const f = path.join(designDir(cwd), "figures", `${figure}.svg`);
    const svg = fs.existsSync(f) ? null : figureSvg(figure, readTokens(cwd));
    if (svg) writeProjectFile(f, svg);
    if (fs.existsSync(f)) fs.utimesSync(f, new Date(), new Date());
    extraChecks.push(`figure ${figure}`);
  }
  return writePage({ cwd, out, brief, genome: saved.genomes[n - 1], yes: args.includes("--yes"), extraChecks });
}
