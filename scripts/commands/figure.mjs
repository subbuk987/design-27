/**
 * Design 27 — `design27 figure [name] [--mode informative|decorative] [--yes]` writes one Cutfold figure:
 * a static SVG, a contact sheet, the theme CSS and a copy of the runtime so the page can mount it live.
 * `design27 figure --list` prints the catalogue. `design27 figure --kind demo [--yes]` writes the demo hero instead:
 * an interactive product panel with 3 states and a sample-data label, for the hero of a Pitch page.
 */
import fs from "node:fs";
import path from "node:path";
import { designDir, readTokens, writeProjectFile, ExistsError } from "../lib/project.mjs";
import { formatReceipt } from "../lib/receipt.mjs";
import { listFigures, getFigure, figureFile, pickFigure, themeFromTokens, validateFigure, contactSheet, FIGURES_DIR, BUDGET } from "../lib/figure.mjs";
import { renderSvg } from "../../figures/core/engine.js";
import { baseCss, themeCss } from "../../figures/core/theme.js";
import { buildDemo, demoPage, validateDemo } from "../lib/demo-hero.mjs";

export const meta = {
  verb: "figure",
  family: "make",
  summary: "One signature figure: illustration, diagram or hero art.",
  aliases: ["illustration", "hero art", "diagram", "drawing", "artwork", "art piece", "graphic", "pattern", "visual", "product demo", "hero demo"],
};

const USAGE = "Usage: design27 figure [name] [--mode informative|decorative] [--yes]   |   design27 figure --kind demo [--yes]   |   design27 figure --list";
const CORE = ["engine.js", "primitives.js", "verbs.js", "theme.js"];

function readBriefJson(cwd) {
  try { return JSON.parse(fs.readFileSync(path.join(designDir(cwd), "brief.json"), "utf8")); } catch { return null; }
}

export async function run(args) {
  if (args.includes("--list")) {
    for (const f of listFigures()) console.log(`${f.name.padEnd(14)} ${f.verb.padEnd(7)} ${f.concept}`);
    console.log(formatReceipt({ made: [], checks: [`${listFigures().length} figures in the catalogue`], next: "/design27 figure <name>" }));
    return 0;
  }
  const yes = args.includes("--yes");
  const kindAt = args.indexOf("--kind");
  if (kindAt !== -1) {
    const kind = args[kindAt + 1];
    if (kind === "demo") return runDemo(process.cwd(), yes);
    if (kind !== "cutfold") { console.error(`--kind must be demo or cutfold.\n${USAGE}`); return 3; }
  }
  const modeAt = args.indexOf("--mode");
  const asked = modeAt === -1 ? "informative" : args[modeAt + 1];
  if (asked !== "informative" && asked !== "decorative") { console.error(`--mode must be informative or decorative.\n${USAGE}`); return 3; }
  const name = args.find((a, i) => !a.startsWith("--") && (modeAt === -1 || i !== modeAt + 1) && (kindAt === -1 || i !== kindAt + 1));
  const cwd = process.cwd();
  const brief = readBriefJson(cwd);
  const pick = name || pickFigure(brief || {});
  const figure = getFigure(pick);
  if (!figure) { console.error(`No figure named "${String(pick).slice(0, 40)}". Pick one of: ${listFigures().map((f) => f.name).join(", ")}.\n${USAGE}`); return 3; }

  const source = fs.readFileSync(figureFile(pick), "utf8");
  const { problems, warnings, bytes } = validateFigure(figure, source);
  if (problems.length) {
    // Never write a figure that breaks its own rules.
    console.error(`Design 27 figure ${pick} failed its checks:\n${problems.map((p) => `  ${p.rule} ${p.message}`).join("\n")}`);
    return 1;
  }

  let tokens;
  try { tokens = readTokens(cwd); } catch (err) { console.error(`Could not read .design27/tokens: ${err.message}`); return 1; }
  const theme = themeFromTokens(tokens);
  // A8: when an informative part cannot reach 3:1, the figure is shown as decoration, and we say so.
  const mode = asked === "informative" && !theme.ok ? "decorative" : asked;
  const failed = theme.pairs.filter((p) => !p.ok);
  if (mode !== asked) console.log(`Contrast gate failed (${failed.map((p) => `${p.mode} ${p.pair} ${p.ratio}:1`).join(", ")}), so ${pick} is decorative (A8). Fix the palette and re-run for an informative figure.`);

  const dir = path.join(designDir(cwd), "figures");
  const palette = { light: theme.light, dark: theme.dark };
  const files = [
    [`${pick}.svg`, renderSvg(figure, { mode, palette }) + "\n"],
    [`${pick}.html`, contactSheet(figure, theme, mode)],
    ["cutfold.css", themeCss(theme.light, theme.dark) + "\n" + baseCss() + "\n"],
    ...CORE.map((f) => [`cutfold/core/${f}`, fs.readFileSync(path.join(FIGURES_DIR, "core", f), "utf8")]),
    [`cutfold/catalog/${pick}.js`, source],
    [`${pick}.js`, `import { create as mount } from "./cutfold/core/engine.js";\nimport figure from "./cutfold/catalog/${pick}.js";\n\n` +
      `export const create = (el, opts = {}) => mount(el, figure, { mode: ${JSON.stringify(mode)}, ...opts });\nexport default figure;\n`],
  ].map(([rel, data]) => [path.join(dir, rel), data]);
  const rel = (f) => path.relative(cwd, f);
  console.log(`Design 27 figure ${pick}${name ? "" : brief ? " (picked from the brief)" : " (no brief: picked by hash)"} will write: ${rel(dir)}/ ${files.map(([f]) => path.relative(dir, f)).join(", ")}`);

  let results;
  try {
    results = files.map(([f, data]) => writeProjectFile(f, data, { yes }));
  } catch (err) {
    if (err instanceof ExistsError) { console.error(err.message); return 1; }
    throw err;
  }

  const shown = files.slice(0, 3).map(([f], i) => `${rel(f)}${results[i] === "unchanged" ? " (unchanged)" : ""}`);
  console.log(formatReceipt({
    made: [...shown, `${rel(path.join(dir, `${pick}.js`))} + cutfold/ runtime`],
    checks: [
      `A8 contrast ${theme.pairs.length - failed.length}/${theme.pairs.length} pairs >= 3:1 (${theme.source} theme)`,
      `A9 one mode: ${mode}`,
      `size ${bytes} B brotli <= ${BUDGET.figure}`,
      "Cutfold solid fills, no strokes",
      ...warnings.map((w) => `${w.rule} ${w.message}`),
    ],
    next: `/design27 page  (or mount it: import { create } from "./.design27/figures/${pick}.js")`,
  }));
  return 0;
}

/** `figure --kind demo`: the hero demo in .design27/demo/, named from brief.concept and dressed by palette.css + type.css. */
function runDemo(cwd, yes) {
  const brief = readBriefJson(cwd) || {};
  const demo = buildDemo({ brief });
  const problems = validateDemo(demo);
  if (problems.length) {
    console.error(`Design 27 demo hero failed its checks:\n${problems.map((p) => `  ${p.rule} ${p.message}`).join("\n")}`);
    return 1;
  }
  let tokens;
  try { tokens = readTokens(cwd); } catch (err) { console.error(`Could not read .design27/tokens: ${err.message}`); return 1; }
  const root = designDir(cwd);
  const dir = path.join(root, "demo");
  const cssLinks = ["palette.css", "type.css"].filter((n) => fs.existsSync(path.join(root, n))).map((n) => `../${n}`);
  const files = [
    ["fragment.html", demo.html + "\n"],
    ["demo.css", demo.css],
    ["demo.js", demo.js],
    ["demo.html", demoPage(demo, { cssLinks, title: `${brief.name || "Design 27"} demo hero` })],
  ].map(([n, data]) => [path.join(dir, n), data]);
  const rel = (f) => path.relative(cwd, f);
  console.log(`Design 27 figure demo will write: ${rel(dir)}/ ${files.map(([f]) => path.basename(f)).join(", ")}`);
  let results;
  try {
    results = files.map(([f, data]) => writeProjectFile(f, data, { yes }));
  } catch (err) {
    if (err instanceof ExistsError) { console.error(err.message); return 1; }
    throw err;
  }
  const concept = brief.concept && typeof brief.concept === "object";
  const slots = (demo.html.match(/<!-- d27:write /g) || []).length;
  console.log(formatReceipt({
    made: files.map(([f], i) => `${rel(f)}${results[i] === "unchanged" ? " (unchanged)" : ""}`),
    checks: [
      `3 states: ${demo.labels.join(" / ")}${concept && brief.concept.carry?.demoLabels?.length ? " (from concept.carry.demoLabels)" : " (default labels: no concept in the brief)"}`,
      "visible Sample data label, radio switch (Tab + arrows), reduced motion, reserved 16:10 frame, offline",
      `tokens: ${["color", "font"].filter((k) => tokens[k]).join(", ") || "none yet (system colours until palette and type run)"}`,
      `${slots} d27:write slots for the product's own content`,
    ],
    next: "/design27 page  (a Pitch page puts the demo in the hero and any Cutfold figure in a section break)",
  }));
  return 0;
}
