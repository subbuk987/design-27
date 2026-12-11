/**
 * Design 27 `icons`: one pinned open icon family, sanitised and tuned to the brand, written to .design27/icons/.
 */
import fs from "node:fs";
import path from "node:path";
import { buildIcons, auditIconLabels, iconManifest } from "../lib/icons.mjs";
import { designDir, writeProjectFile, readTokens, ExistsError } from "../lib/project.mjs";
import { formatReceipt } from "../lib/receipt.mjs";

export const meta = {
  verb: "icons",
  family: "make",
  summary: "One open icon family (Lucide, Tabler or Phosphor), sanitised and tuned to the brand's type weight.",
  aliases: ["icon set", "iconography", "glyphs", "svg icons", "pictograms", "symbols"],
};

const HELP = `Usage: design27 icons [noun...] [options]
  --set lucide|tabler|phosphor   icon family (default lucide; one family per project)
  --style line|solid             outline at rest (default) or filled at rest
  --size <px>                    icon size, default 24
  --weight <100-900>             body font weight; sets the stroke (default: type tokens, else 400)
  --radius 0|1|2|3               corner radius family (0 = sharp caps and joins)
  --from <dir>                   read SVGs from a local copy of the package instead of the network
  --offline                      never fetch; use only cached files
  --audit <file.html>            only check icon-only buttons and links for labels (I5)
  --yes                          replace existing files in .design27/icons/
Nouns: ${Object.keys(iconManifest().sets.lucide.nouns).join(", ")}`;

function parse(args) {
  const o = { nouns: [] };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const val = () => { const v = args[++i]; if (v === undefined) throw new Error(`${a} needs a value`); return v; };
    if (a === "--yes" || a === "-y") o.yes = true;
    else if (a === "--offline") o.offline = true;
    else if (a === "--help" || a === "-h") o.help = true;
    else if (a === "--set") o.set = val();
    else if (a === "--style") o.style = val();
    else if (a === "--size") o.size = Number(val());
    else if (a === "--weight") o.bodyWeight = Number(val());
    else if (a === "--radius") o.radius = Number(val());
    else if (a === "--from") o.from = path.resolve(val());
    else if (a === "--audit") o.audit = path.resolve(val());
    else if (a.startsWith("-")) throw new Error(`Unknown option ${a}`);
    else o.nouns.push(...a.split(",").filter(Boolean));
  }
  return o;
}

function bodyWeightFromTokens(cwd) {
  try {
    const t = readTokens(cwd);
    const v = t?.font?.weight?.body?.$value ?? t?.fontWeight?.body?.$value ?? t?.typography?.body?.$value?.fontWeight;
    return Number.isFinite(+v) ? +v : undefined;
  } catch { return undefined; }
}

export async function run(args) {
  let o;
  try { o = parse(args); } catch (err) { console.error(`${err.message}\n\n${HELP}`); return 3; }
  if (o.help) { console.log(HELP); return 0; }
  const cwd = process.cwd();

  if (o.audit) {
    const found = auditIconLabels(fs.readFileSync(o.audit, "utf8"));
    for (const f of found) console.log(`${path.relative(cwd, o.audit)}:${f.line}  ${f.issue}`);
    console.log(formatReceipt({ made: [], checks: [`icon labels (I5): ${found.length} flagged`], next: found.length ? "add visible labels, then /design27 check" : "/design27 check" }));
    return found.length ? 2 : 0;
  }

  const dir = designDir(cwd);
  const recordFile = path.join(dir, "icons", "icons.json");
  const prev = fs.existsSync(recordFile) ? JSON.parse(fs.readFileSync(recordFile, "utf8")) : null;
  const set = o.set ?? prev?.set ?? "lucide";
  if (prev && prev.set !== set && !o.yes) {
    console.error(`I12: one icon family per build. This project already uses ${prev.set}. Re-run with --yes to replace it with ${set}.`);
    return 1;
  }
  const bodyWeight = o.bodyWeight ?? bodyWeightFromTokens(cwd) ?? 400;
  const load = o.from ? (url, rel) => {
    const file = path.resolve(o.from, rel);
    if (!file.startsWith(o.from + path.sep)) throw new Error(`${rel} is outside ${o.from}`);
    return fs.readFileSync(file);
  } : undefined;

  let out;
  try {
    out = await buildIcons({ nouns: o.nouns, style: o.style, size: o.size ?? 24, bodyWeight, radius: o.radius ?? 2, set, offline: o.offline, load });
  } catch (err) {
    console.error(`icons: ${err.message}`);
    return 1;
  }

  const targets = Object.entries(out.files).map(([rel, data]) => [path.join(dir, rel), data]);
  console.log(`Will write ${targets.length} files to ${path.relative(cwd, path.join(dir, "icons")) || "."}/: ${Object.keys(out.files).map((r) => path.basename(r)).join(", ")}`);
  const blocked = targets.filter(([f, d]) => !o.yes && fs.existsSync(f) && !fs.readFileSync(f).equals(Buffer.from(d))).map(([f]) => path.relative(cwd, f));
  if (blocked.length) {
    console.error(`${blocked.length} file(s) already exist with different content: ${blocked.join(", ")}. Re-run with --yes to replace them.`);
    return 1;
  }
  let written = 0;
  try {
    for (const [f, d] of targets) if (writeProjectFile(f, d, { yes: o.yes }) === "written") written++;
  } catch (err) {
    if (err instanceof ExistsError) { console.error(err.message); return 1; }
    throw err;
  }
  // A family switch (--yes) removes the old family's files so two sets never mix (I12).
  if (prev && o.yes) {
    const keep = new Set(Object.keys(out.files));
    for (const rel of prev.files ?? []) {
      if (!keep.has(rel) && /^icons\/[\w.-]+$/.test(rel)) fs.rmSync(path.join(dir, rel), { force: true });
    }
  }

  const r = out.report;
  let fetched = [];
  if (!o.from) {
    const { fetchLog, recordLock } = await import("../lib/fetch-pinned.mjs");
    recordLock(dir, r.used);
    fetched = fetchLog.filter((u) => r.used.includes(u));
  }
  const icons = Object.keys(out.files).filter((k) => k.endsWith(".svg") && !k.endsWith("sprite.svg")).length;
  for (const n of r.notes) console.log(`note: ${n}`);
  if (r.needLabel.length) console.log(`label: give ${r.needLabel.join(", ")} visible text beside the icon (I5)`);
  const removedCount = Object.values(r.removed).reduce((a, b) => a + b.length, 0);
  console.log(formatReceipt({
    made: [`${path.relative(cwd, path.join(dir, "icons"))}/ (${icons} svg, sprite, index.js, icons.css, contact.html, LICENSES.md; ${written} written)`],
    checks: [`sanitised ${icons}/${icons} (${removedCount} unsafe items removed)`, `viewBox ok ${icons}/${icons}`,
      r.stroke ? `stroke ${r.stroke} from body ${bodyWeight} (dark ${r.strokeDark})` : `${r.variant} weight from body ${bodyWeight}`,
      "currentColor only", `one family: ${r.set}`, ...r.notes.filter((n) => /override/.test(n)).map((n) => n.split(":")[0])],
    next: "/design27 logo",
    fetched,
  }));
  return 0;
}
