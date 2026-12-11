/**
 * Design 27 `brief`: the v5 world deal (scripts/d27-brief.mjs) plus job, audience, material, tone and category.
 * With none of the new flags, every argument goes to d27-brief.mjs unchanged, so v5 calls keep working.
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { designDir, writeProjectFile, ExistsError, projectPath } from "../lib/project.mjs";
import { formatReceipt } from "../lib/receipt.mjs";
import { rollWorld, buildConcept, carryMap, conceptPrompt, conceptReceipt, defaultSeed, parseMetaphor, parseTerms, recentRolls, recordRoll } from "../lib/concept.mjs";
import { writeFileSafe } from "../lib/safe-io.mjs";

const LEGACY = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "d27-brief.mjs");

export const meta = {
  verb: "brief",
  family: "make",
  summary: "Capture job, audience, material, tone and category in one short intake.",
  aliases: ["intake", "start a project", "new project", "kickoff", "creative brief"],
};

export const BRIEF_FIELDS = ["job", "audience", "material", "tone", "category"];
const SURFACE_CATEGORY = { pitch: "landing", desk: "app", guide: "docs", stage: "portfolio" };
const EMOTIONS = new Set(["calm", "focused", "trust", "inviting", "playful", "awe", "energetic", "urgent"]);
const MAX_FIELD = 200;
export const EXPRESSIONS = ["restrained", "showpiece"];
// Words that ask for art and motion beyond the restrained default.
const SHOWPIECE_RE = /\b(?:art|artwork|artful|illustrat\w*|animat\w*|playful|whimsical|creativ\w*|wow|showpiece|delight\w*|cinematic|immersive|expressive)\b/i;

/** "showpiece" when the user asks for art or motion (or says so with --expression), else "restrained". */
export function expressionOf(text, flag = null) {
  if (flag) return flag;
  return SHOWPIECE_RE.test(String(text || "")) ? "showpiece" : "restrained";
}

/** Read a brief (a file, or <cwd>/.design27/brief.json). A v5 brief gets the new fields filled from what it has. */
export function readBrief(target = process.cwd()) {
  const file = String(target).endsWith(".json") ? path.resolve(target) : path.join(designDir(target), "brief.json");
  if (!fs.existsSync(file)) return null;
  const b = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!b || typeof b !== "object" || Array.isArray(b)) throw new Error(`${file} is not a JSON object`);
  const str = (v) => (typeof v === "string" ? v : "");
  return {
    ...b,
    job: str(b.job) || str(b.idea),
    audience: str(b.audience),
    material: str(b.material),
    tone: str(b.tone) || str(b.emotion?.target),
    category: str(b.category) || SURFACE_CATEGORY[b.surfaceMode] || "landing",
    expression: EXPRESSIONS.includes(b.expression) ? b.expression : "restrained",
  };
}

const USAGE = `Design 27 brief: deal a world and record the intake
Usage: d27 brief [--job "<what the page must do>"] [--audience "<who>"] [--material "<real assets you have>"]
                 [--tone <word>] [--category <saas|shop|docs|portfolio|...>] [--seed <s>]
                 [--metaphor "<one sentence>"] [--terms "<a>, <b>, <c>"] [--expression restrained|showpiece] [--yes]
                 [v5 flags: --prompt-file <path> --surface pitch|desk|guide|stage --emotion <target> --idea --campaign --no-save]
  Writes .design27/brief.json (or --out <file>). Refuses to replace a different file without --yes.
  With intake flags, also runs the concept step: excludes the category default and its opposite, rolls a world
  (seeded, offline, avoids the last 5 rolls in .design27/history.json) and writes brief.json.concept.
  --metaphor/--terms alone update the concept of the existing brief without a new roll.
  --expression: showpiece adds hero art and choreographed motion (references/art.md). Without it, the brief
  text decides: art, illustration, animation, playful, creative or wow mean showpiece.
  With none of --job/--audience/--material/--tone/--category, runs the v5 brief exactly as before.`;

const clean = (v) => String(v).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").trim();

export async function run(args) {
  if (args.includes("--help") || args.includes("-h")) {
    console.log(USAGE);
    return 0;
  }
  const isNew = (a) => BRIEF_FIELDS.includes(a.split("=")[0].slice(2));
  const isConcept = (a) => /^--(metaphor|terms)(=|$)/.test(a);
  const isExpression = (a) => /^--expression(=|$)/.test(a);
  if (!args.some(isNew) && !args.some(isExpression) && args.some(isConcept)) return updateConcept(args);
  if (!args.some(isNew) && !args.some(isExpression)) {
    return spawnSync(process.execPath, [LEGACY, ...args], { stdio: "inherit" }).status ?? 1;
  }

  const fields = {};
  let out = null, yes = false, seed = null, metaphor = null, terms = null, expression = null;
  const legacy = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const [flag, eqVal] = a.includes("=") ? [a.slice(0, a.indexOf("=")), a.slice(a.indexOf("=") + 1)] : [a, null];
    const takeValue = () => (eqVal !== null ? eqVal : args[++i]);
    if (flag === "--yes") yes = true;
    else if (flag === "--json") continue;
    else if (flag === "--out") out = takeValue();
    else if (flag === "--seed") seed = clean(takeValue() ?? "");
    else if (flag === "--metaphor") metaphor = takeValue();
    else if (flag === "--terms") terms = takeValue();
    else if (flag === "--expression") expression = String(takeValue() ?? "").toLowerCase();
    else if (isNew(a)) {
      const v = takeValue();
      if (v === undefined) { console.error(`${flag} needs a value.`); return 3; }
      fields[flag.slice(2)] = clean(v);
    } else legacy.push(a);
  }
  for (const [k, v] of Object.entries(fields)) {
    if (v.length > MAX_FIELD) { console.error(`--${k} must be ${MAX_FIELD} characters or fewer.`); return 3; }
  }
  if (fields.category !== undefined) {
    fields.category = fields.category.toLowerCase().replace(/\s+/g, "-");
    if (!/^[a-z][a-z0-9-]{0,31}$/.test(fields.category)) { console.error("--category must be one short word, e.g. saas, shop, docs."); return 3; }
  }
  try {
    if (metaphor !== null) metaphor = parseMetaphor(metaphor);
    if (terms !== null) terms = parseTerms(terms);
  } catch (err) { console.error(err.message); return 3; }
  if (expression !== null && !EXPRESSIONS.includes(expression)) { console.error(`--expression must be one of: ${EXPRESSIONS.join(", ")}.`); return 3; }
  if (seed !== null && !/^[\w.-]{1,64}$/.test(seed)) { console.error("--seed must be 1 to 64 letters, digits, '.', '_' or '-'."); return 3; }
  const hasPrompt = legacy.some((a) => /^--prompt(?:-file)?(?:=|$)/.test(a));
  if (!hasPrompt) legacy.push("--prompt", [fields.job, fields.audience, fields.material, fields.category].filter(Boolean).join(" ") || "default-brief");
  const tone = (fields.tone || "").toLowerCase();
  if (EMOTIONS.has(tone) && !legacy.some((a) => a.startsWith("--emotion"))) legacy.push("--emotion", tone);

  const res = spawnSync(process.execPath, [LEGACY, ...legacy], { encoding: "utf8", stdio: ["inherit", "pipe", "inherit"] });
  if (res.status !== 0) return res.status ?? 1;
  let contract;
  try { contract = JSON.parse(res.stdout); } catch { console.error("The v5 brief printed no JSON."); return 1; }

  // Concept step. A campaign page keeps the first page's world and concept.
  const campaignFile = legacy.find((a, i) => legacy[i - 1] === "--campaign") || legacy.find((a) => a.startsWith("--campaign="))?.slice(11);
  let campaignConcept = null;
  if (campaignFile) try { campaignConcept = JSON.parse(fs.readFileSync(path.resolve(campaignFile), "utf8")).concept || null; } catch { /* d27-brief already validated it */ }
  const category = fields.category || SURFACE_CATEGORY[contract.surfaceMode] || "landing";
  const text = [fields.job, fields.audience, fields.material].filter(Boolean).join(" ");
  const noSave = legacy.includes("--no-save");
  const rolled = rollWorld({
    category, text, surface: contract.surfaceMode, primary: contract.primary?.slug, alternate: contract.alternate?.slug,
    subject: Array.isArray(contract.domainMatch) ? contract.domainMatch : [],
    seed: seed || defaultSeed(`${category}|${text}|${contract.surfaceMode}`), recent: noSave || campaignFile ? [] : recentRolls(),
    forcePick: campaignFile ? contract.primary?.slug : null,
  });
  const concept = campaignConcept || buildConcept(rolled, { metaphor, terms });
  if (!campaignFile && (rolled.roll.pick !== contract.primary?.slug || (rolled.roll.alternate && rolled.roll.alternate !== contract.alternate?.slug))) {
    const swapped = reDeal(legacy, contract, rolled.roll);
    if (!swapped) return 1;
    Object.assign(contract, swapped);
  }

  const brief = {
    ...contract,
    job: fields.job || contract.idea || "",
    audience: fields.audience || "",
    material: fields.material || "",
    tone: fields.tone || contract.emotion?.target || "",
    category,
    expression: expressionOf([fields.job, fields.audience, fields.material, fields.tone, promptOf(legacy)].join(" "), expression),
    concept,
  };
  const file = projectPath(out || path.join(designDir(process.cwd()), "brief.json"));
  const rel = path.relative(process.cwd(), file) || file;
  console.log(`brief: will write ${rel}`);
  let state;
  try {
    state = writeProjectFile(file, JSON.stringify(brief, null, 2) + "\n", { yes });
  } catch (err) {
    if (err instanceof ExistsError) { console.error(err.message); return 1; }
    throw err;
  }
  if (!campaignConcept) {
    if (!noSave) try { recordRoll(process.cwd(), { seed: concept.roll.seed, category, pick: concept.roll.pick }); } catch { /* read-only sandbox: the roll still stands */ }
    // The prompt file is Design 27's own scratch file for the agent, so it is replaced without --yes.
    writeFileSafe(path.join(path.dirname(file), "concept-prompt.md"), conceptPrompt(concept, brief));
  }
  console.log(`excluded default: ${concept.excluded.default}`);
  console.log(`excluded opposite: ${concept.excluded.opposite}`);
  console.log(`metaphor (${concept.source}): ${concept.metaphor}`);
  console.log(`world: ${brief.primary?.slug} (alternate ${brief.alternate?.slug}) | category: ${brief.category} | tone: ${brief.tone} | surface: ${brief.surfaceMode} | expression: ${brief.expression}`);
  if (brief.expression === "showpiece") console.log("showpiece: load references/art.md before figure, page and animate");
  console.log(formatReceipt({
    made: [`${rel} (${state})`],
    checks: [`world contrast floor ${contract.verifiedContrast?.floorMet ? "met" : "not met"}`, conceptReceipt(concept)],
    next: concept.source === "draft" ? `finish ${path.join(path.relative(process.cwd(), path.dirname(file)) || ".", "concept-prompt.md")}, then /design27 palette` : "/design27 palette",
  }));
  return 0;
}

/** The brief text from --prompt or --prompt-file. Call it only after d27-brief has accepted the file and its size. */
function promptOf(legacy) {
  const at = (f) => { const i = legacy.findIndex((a) => a === f || a.startsWith(`${f}=`)); return i === -1 ? null : legacy[i].includes("=") ? legacy[i].slice(f.length + 1) : legacy[i + 1]; };
  const file = at("--prompt-file");
  if (file && file !== "-") try { return fs.readFileSync(file, "utf8").slice(0, 8192); } catch { return ""; }
  return at("--prompt") || "";
}

/** Re-run the v5 deal with the rolled world forced through --campaign, so tokens and contrast match the pick. */
function reDeal(legacy, contract, roll) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "d27-concept-"));
  try {
    const camp = path.join(dir, "campaign.json");
    fs.writeFileSync(camp, JSON.stringify({ primary: { slug: roll.pick }, alternate: { slug: roll.alternate || contract.alternate?.slug }, emotion: contract.emotion, bannedCliche: contract.bannedCliche }));
    const args = [...legacy.filter((a) => a !== "--no-save"), "--campaign", camp, "--no-save"];
    const res = spawnSync(process.execPath, [LEGACY, ...args], { encoding: "utf8", stdio: ["inherit", "pipe", "inherit"] });
    const c = res.status === 0 ? JSON.parse(res.stdout) : null;
    if (!c) { console.error("The concept roll could not re-deal the world."); return null; }
    const { primary, alternate, rootCss, themeCss, verifiedContrast, emotion, bannedDefaults } = c;
    return { primary, alternate, rootCss, themeCss, verifiedContrast, emotion, bannedDefaults };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** `brief --metaphor .. --terms ..` on an existing brief: replace the agent fields, keep the roll. */
function updateConcept(args) {
  let out = null, metaphor = null, terms = null;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const [flag, eqVal] = a.includes("=") ? [a.slice(0, a.indexOf("=")), a.slice(a.indexOf("=") + 1)] : [a, null];
    const v = () => (eqVal !== null ? eqVal : args[++i]);
    if (flag === "--metaphor") metaphor = v();
    else if (flag === "--terms") terms = v();
    else if (flag === "--out") out = v();
    else if (flag !== "--yes" && flag !== "--no-save") { console.error(`${flag} cannot be combined with a concept update. Run brief with intake flags for a new roll.`); return 3; }
  }
  let file;
  try {
    file = projectPath(out || path.join(designDir(process.cwd()), "brief.json"));
    if (metaphor !== null) metaphor = parseMetaphor(metaphor);
    if (terms !== null) terms = parseTerms(terms);
  } catch (err) { console.error(err.message); return err.name === "ScopeError" ? 1 : 3; }
  const brief = fs.existsSync(file) ? readBrief(file) : null;
  if (!brief?.concept?.roll) { console.error(`${path.relative(process.cwd(), file) || file} has no concept yet. Run brief with --job/--category first.`); return 1; }
  const concept = { ...brief.concept };
  if (metaphor !== null) concept.metaphor = metaphor;
  if (terms !== null) { concept.terms = terms; concept.carry = carryMap(terms); }
  concept.source = metaphor !== null || concept.source === "agent" ? "agent" : concept.source;
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  const rel = path.relative(process.cwd(), file) || file;
  console.log(`brief: will update the concept in ${rel}`);
  // The user asked for this concept change, and only the concept field moves, so no --yes is needed.
  const state = writeProjectFile(file, JSON.stringify({ ...raw, concept }, null, 2) + "\n", { yes: true });
  console.log(`metaphor (${concept.source}): ${concept.metaphor}`);
  console.log(formatReceipt({ made: [`${rel} (${state})`], checks: [conceptReceipt(concept)], next: "/design27 palette" }));
  return 0;
}
