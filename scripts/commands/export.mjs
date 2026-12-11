/**
 * Design 27 `export`: DTCG tokens in .design27/tokens/ -> CSS variables, Tailwind v4, SCSS or Figma (Tokens Studio JSON).
 */
import path from "node:path";
import { designDir, writeProjectFile, ExistsError, projectPath } from "../lib/project.mjs";
import { formatReceipt } from "../lib/receipt.mjs";
import { exportTokens, FORMATS } from "../lib/export.mjs";

export const meta = {
  verb: "export",
  family: "system",
  summary: "Translate the project tokens to CSS variables, Tailwind v4, SCSS or a Figma (Tokens Studio) file.",
  aliases: ["export tokens", "tailwind", "css variables", "scss", "figma", "tokens studio", "dtcg"],
};

const FILES = { css: "tokens.css", tailwind: "tailwind.css", scss: "_tokens.scss", figma: "tokens.figma.json" };
const USAGE = `Usage: design27 export <${FORMATS.join("|")}> [--out <file>] [--yes]
  css       CSS custom properties; light/dark roles use light-dark() with a media-query fallback
  tailwind  the CSS above plus a Tailwind v4 @theme inline block
  scss      Sass variables; each light/dark role gets a -dark twin
  figma     Tokens Studio JSON (DTCG), light and dark as two modes
  --out     write here instead of .design27/export/<file>
  --yes     replace the file when it exists with other content`;

export async function run(args) {
  let format = null, out = null, yes = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--help" || a === "-h") { console.log(USAGE); return 0; }
    if (a === "--yes") yes = true;
    else if (a === "--out" || a.startsWith("--out=")) {
      out = a.includes("=") ? a.slice(6) : args[++i];
      if (!out) { console.error(`--out needs a file.\n${USAGE}`); return 3; }
    } else if (!a.startsWith("-") && !format) format = a.toLowerCase();
    else { console.error(`Unknown argument: ${a}.\n${USAGE}`); return 3; }
  }
  if (!FORMATS.includes(format)) { console.error(`Pick a format: ${FORMATS.join(", ")}.\n${USAGE}`); return 3; }

  const cwd = process.cwd();
  let text;
  try { text = exportTokens(cwd, format); } catch (err) { console.error(err.message); return 1; }
  const file = projectPath(out || path.join(designDir(cwd), "export", FILES[format]), cwd);
  const rel = path.relative(cwd, file);
  console.log(`Will write: ${rel}`);
  let status;
  try { status = writeProjectFile(file, text, { yes }); } catch (err) {
    if (err instanceof ExistsError) { console.error(new ExistsError(rel).message); return 1; }
    throw err;
  }
  const checks = [`${format} from .design27/tokens`];
  if (format === "figma") { JSON.parse(text); checks.push("JSON parse"); }
  const next = { css: "link it in your page, then /design27 check", tailwind: "add it after @import \"tailwindcss\", then /design27 check", scss: "@use it in your Sass, then /design27 check", figma: "import it with the Tokens Studio plugin in Figma" }[format];
  console.log(formatReceipt({ made: [`${rel}${status === "unchanged" ? " (unchanged)" : ""}`], checks, next }));
  return 0;
}
