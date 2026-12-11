/**
 * Design 27 variants gallery: N surface genomes on one skeleton, side by side, in a self-contained folder
 * (.design27/variants/) so the loopback server never needs anything outside it.
 */
import fs from "node:fs";
import path from "node:path";
import { designDir } from "./project.mjs";
import { writeFileSafe, serveDirectory } from "./safe-io.mjs";
import { buildSkeleton, collectParts } from "./skeleton.mjs";
import { getFigure, themeFromTokens } from "./figure.mjs";
import { renderSvg } from "../../figures/core/engine.js";

export const MARKER = "variants.json";
export const variantsDir = (cwd) => path.join(designDir(cwd), "variants");

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** Static SVG of a catalogue figure in the palette tokens; decorative when the A8 contrast gate fails (as `figure` does). */
export function figureSvg(name, tokens) {
  const figure = getFigure(name);
  if (!figure) return null;
  const theme = themeFromTokens(tokens);
  return renderSvg(figure, { mode: theme.ok ? "informative" : "decorative", palette: { light: theme.light, dark: theme.dark } }) + "\n";
}

/** figures[i] (optional) is the figure name of direction i; the caption leads with its concept. */
export function buildGallery(genomes, figures = []) {
  const concept = (name) => { const f = name && getFigure(name); return f ? `<span data-d27-figure="${esc(f.name)}">${esc(f.name)}: ${esc(f.concept)}</span><br>` : ""; };
  const cells = genomes.map((g, i) => `<figure>
  <figcaption><strong>${i + 1}</strong> ${concept(figures[i])}${Object.entries(g).map(([k, v]) => `${esc(k)}: ${esc(v)}`).join(" · ")}</figcaption>
  <iframe src="v${i + 1}/index.html" title="Variant ${i + 1}" loading="lazy" width="1280" height="900"></iframe>
</figure>`).join("\n");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark"><title>Design 27 variants</title>
<style>
:root { color-scheme: light dark; }
body { margin: 0; font-family: system-ui, sans-serif; }
header { padding: 1rem 1.5rem; }
main { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(24rem, 1fr); gap: 1rem; padding: 0 1.5rem 1.5rem; overflow-x: auto; }
figure { margin: 0; }
figcaption { font-size: 0.875rem; padding-block: 0.5rem; }
iframe { inline-size: 100%; block-size: 80vh; border: 1px solid GrayText; border-radius: 0.5rem; }
</style></head>
<body><header><h1>Variants</h1><p>Same skeleton, ${genomes.length} surface genomes${new Set(figures.filter(Boolean)).size > 1 ? ", each with its own figure" : ""}. Promote one with <code>design27 variants pick &lt;n&gt;</code>.</p></header>
<main>
${cells}
</main></body></html>
`;
}

/**
 * Copy the generated parts a page links to into `dest`, so the page works where it is served (the jailed servers never
 * serve dot-folders like .design27/). Symlinks and dotfiles are skipped. `write(file, buf)` defaults to a plain safe write.
 */
export function copyAssets(src, dest, figure, write = writeFileSafe) {
  fs.mkdirSync(dest, { recursive: true });
  const copy = (from, to) => {
    const st = fs.lstatSync(from, { throwIfNoEntry: false });
    if (!st || st.isSymbolicLink()) return;
    if (st.isDirectory()) {
      fs.mkdirSync(to, { recursive: true });
      for (const n of fs.readdirSync(from)) if (!n.startsWith(".")) copy(path.join(from, n), path.join(to, n));
    } else if (st.isFile()) write(to, fs.readFileSync(from));
  };
  if (!fs.existsSync(src)) return;
  for (const n of fs.readdirSync(src)) if (n.endsWith(".css")) copy(path.join(src, n), path.join(dest, n));
  for (const d of ["fonts", "logo", "icons"]) copy(path.join(src, d), path.join(dest, d));
  if (figure && /^[a-z0-9-]+$/.test(figure)) {
    fs.mkdirSync(path.join(dest, "figures"), { recursive: true });
    for (const d of [path.join(src, "figures"), path.join(src, "..", "figures")]) copy(path.join(d, `${figure}.svg`), path.join(dest, "figures", `${figure}.svg`));
  }
}

/**
 * Rebuild .design27/variants/ (Design 27's own scratch folder, replaced each run): assets/, v1..vN/index.html,
 * index.html (the gallery) and variants.json (the genomes and per-direction figures, read by `pick`).
 * figures[i] overrides `figure` for direction i; a figure the project did not generate is rendered from the catalogue.
 */
export function writeVariants(cwd, { brief, tokens, genomes, figure, figures, seed }) {
  const dir = variantsDir(cwd);
  fs.rmSync(dir, { recursive: true, force: true });
  const assets = path.join(dir, "assets");
  copyAssets(designDir(cwd), assets, figure);
  const names = genomes.map((_, i) => figures?.[i] || figure || null);
  if (figures) {
    for (const name of new Set(names.filter(Boolean))) {
      copyAssets(designDir(cwd), assets, name);
      const f = path.join(assets, "figures", `${name}.svg`);
      const svg = !fs.existsSync(f) && figureSvg(name, tokens);
      if (svg) writeFileSafe(f, svg);
    }
  }
  const files = [];
  genomes.forEach((genome, i) => {
    const vDir = path.join(dir, `v${i + 1}`);
    fs.mkdirSync(vDir, { recursive: true });
    const f = path.join(vDir, "index.html");
    writeFileSafe(f, buildSkeleton({ brief, tokens, genome, parts: collectParts(assets, vDir, names[i]) }));
    files.push(f);
  });
  writeFileSafe(path.join(dir, "index.html"), buildGallery(genomes, figures ? names : []));
  writeFileSafe(path.join(dir, MARKER), JSON.stringify({ seed, category: brief.category || null, name: brief.name || null, figure: figure || null, figures: figures ? names : null, genomes }, null, 2) + "\n");
  return { dir, files, gallery: path.join(dir, "index.html") };
}

export function readVariants(cwd) {
  try { return JSON.parse(fs.readFileSync(path.join(variantsDir(cwd), MARKER), "utf8")); } catch { return null; }
}

/** Serve only the gallery folder on loopback (jailed by serveDirectory). Refuses a folder that is not a gallery. */
export async function serveGallery(dir) {
  if (!fs.existsSync(path.join(dir, MARKER))) throw new Error(`${dir} is not a variants gallery (no ${MARKER}). Run design27 variants first.`);
  return serveDirectory(dir);
}
