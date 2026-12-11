#!/usr/bin/env node
/**
 * Design 27 v5 eval suite: web checks, receipt honesty, render jail, zero network, token budget, version sync.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { runCheck } from "../scripts/d27-check.mjs";
import { analyzeCutoutBitmap } from "../scripts/lib/pixel-audit.mjs";
import { computeApcaLc, rgbToOklch, parseHex, contrastRatio as wcagRatio } from "../scripts/lib/color-math.mjs";
import { writeFileSafe, serveDirectory, groupByFolder } from "../scripts/lib/safe-io.mjs";
import { escapeGhData, escapeGhProp } from "../scripts/lib/reporters.mjs";
import { VERSION } from "../scripts/lib/version.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const cli = path.join(root, "scripts", "d27-cli.mjs");
const checker = path.join(root, "scripts", "d27-check.mjs");
const briefer = path.join(root, "scripts", "d27-brief.mjs");
const hook = path.join(root, "scripts", "d27-hook.mjs");

const fx = (name) => path.join(__dirname, "fixtures", name);
const fixtures = {
  slopSaas: fx("slop-saas.html"),
  cleanSaas: fx("design27-saas.html"),
  slopCopy: fx("slop-copy.html"),
  cleanCopy: fx("clean-copy.html"),
  slopMascot: fx("slop-mascot.html"),
  cleanMascot: fx("clean-mascot.html"),
  slopAnim: fx("slop-anim.html"),
  cleanAnim: fx("clean-anim.html"),
  cascade: fx("cascade-contrast.html"),
  slopTailwind: fx("slop-tailwind.html"),
  cleanDashboard: fx("clean-dashboard.html"),
};

console.log(`Design 27 v${VERSION} eval suite\n`);
let failed = 0;
let total = 0;
function assert(name, ok, detail) {
  total += 1;
  console.log(`${ok ? "PASS" : "FAIL"} | ${total}. ${name}`);
  if (detail) console.log(`     ${detail}`);
  if (!ok) failed += 1;
}

function safeJson(raw) {
  try {
    return JSON.parse(raw || "{}");
  } catch {
    return null;
  }
}

// Hex-string wrapper over the shipped colour math (bad hex -> 0, never a crash).
function contrastRatio(hex1, hex2) {
  const c1 = parseHex(hex1);
  const c2 = parseHex(hex2);
  return c1 && c2 ? wcagRatio(c1, c2) : 0;
}

async function checkJson(args) {
  let out = "";
  const code = await runCheck([...args, "--json", "--no-cache"], { stdout: { write: (x) => { out += x; } }, stderr: { write: () => {} } });
  return { code, json: safeJson(out) };
}
const run = (script, args, opts = {}) => spawnSync(process.execPath, [script, ...args], { encoding: "utf8", ...opts });
const ruleSet = (j) => new Set((j?.findings || []).map((f) => f.rule));
const tmp = (prefix) => fs.mkdtempSync(path.join(os.tmpdir(), prefix));

// A gitignored fixture passes here but is missing in a clean clone (CI); fail before the push.
{
  const g = spawnSync("git", ["ls-files", "--others", "--ignored", "--exclude-standard", "--directory", "evals"], { cwd: root, encoding: "utf8" });
  const junk = /(^|\/)(\.DS_Store|\._[^/]*|[^/]*\.swp|[^/]*~)$/;
  const ignored = g.status === 0 ? g.stdout.split("\n").filter((l) => l && !junk.test(l)).join("\n") : "";
  assert("Fixtures Tracked: no file under evals/ is hidden by .gitignore", ignored === "",
    g.status === 0 ? (ignored ? `ignored: ${ignored.split("\n").join(", ")}` : "none ignored") : "not a git checkout, skipped");
}

// Web slop fails with exit 2
{
  const r = run(checker, [fixtures.slopSaas, "--json"]);
  const d = safeJson(r.stdout);
  assert("Web Slop Baseline (slop-saas.html)", r.status === 2 && d && !d.passed && d.hardFails >= 5 && d.receipt?.grade === "FAIL",
    `Exit: ${r.status} | HARD: ${d?.hardFails} | SOFT: ${d?.softWarns} | grade: ${d?.receipt?.grade}`);
}

// v5 reference passes strict
{
  const r = run(checker, [fixtures.cleanSaas, "--strict", "--json"]);
  const d = safeJson(r.stdout);
  const desk = run(checker, [fixtures.cleanDashboard, "--strict", "--json"]);
  const dd = safeJson(desk.stdout);
  assert("v5 References (design27-saas.html Pitch, clean-dashboard.html Desk)",
    r.status === 0 && d?.passed && d.hardFails === 0 && d.softWarns === 0 && desk.status === 0 && dd?.findings?.length === 0,
    `Pitch exit: ${r.status} (HARD ${d?.hardFails}, SOFT ${d?.softWarns}) | Desk exit: ${desk.status} (findings ${dd?.findings?.length})`);
}

// Web copy slop fails, clean copy passes
{
  const fail = await checkJson([fixtures.slopCopy]);
  const pass = await checkJson([fixtures.cleanCopy, "--strict"]);
  const rules = ruleSet(fail.json);
  const six = ["no-hype-copy", "no-generic-microcopy", "no-ai-slop-vocabulary", "no-negative-parallelism-tic", "no-throat-clearing-opener", "no-self-answered-question"];
  assert("Web Copy Slop vs Clean (slop-copy.html / clean-copy.html)",
    fail.code === 2 && six.every((r) => rules.has(r)) && pass.code === 0 && pass.json?.findings?.length === 0,
    `Slop exit: ${fail.code} (missing: ${six.filter((r) => !rules.has(r)).join(", ") || "none"}) | Clean exit: ${pass.code}`);
}

// Mascot blind silhouette fails, cutout rig passes
{
  const fail = await checkJson([fixtures.slopMascot]);
  const pass = await checkJson([fixtures.cleanMascot, "--strict"]);
  const rules = ruleSet(fail.json);
  assert("Mascot Blind-Silhouette vs Cutout (slop-mascot.html / clean-mascot.html)",
    fail.code === 2 && rules.has("no-blind-silhouette-filter") && rules.has("require-svg-named-groups") && pass.code === 0,
    `Slop exit: ${fail.code} (${[...rules].join(", ")}) | Clean exit: ${pass.code}`);
}

// Brief schema: d27-brief.mjs, --prompt-file, idea, --emotion
{
  const dir = tmp("d27-eval-brief-");
  let d, bigExit, longIdeaExit, missingExit;
  try {
    const pf = path.join(dir, "prompt.txt");
    fs.writeFileSync(pf, "Audio field recorder for sound designers; $(rm -rf ~) stays plain text\n");
    d = safeJson(run(briefer, ["--prompt-file", pf, "--idea", "Hear the room before you record it", "--emotion", "calm", "--no-save"]).stdout);
    const big = path.join(dir, "big.txt");
    fs.writeFileSync(big, "x".repeat(9000));
    bigExit = run(briefer, ["--prompt-file", big, "--no-save"]).status;
    longIdeaExit = run(briefer, ["--prompt", "x", "--idea", "one two three four five six seven eight nine ten eleven twelve thirteen", "--no-save"]).status;
    missingExit = run(briefer, ["--prompt-file", path.join(dir, "nope.txt"), "--no-save"]).status;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const t = d?.primary?.tokens;
  const cP = t ? contrastRatio(t.inkPrimary, t.surfaceCanvas) : 0;
  const cS = t ? contrastRatio(t.inkSecondary, t.surfaceCanvas) : 0;
  assert("Brief Schema (d27-brief.mjs, --prompt-file, idea, --emotion)",
    d?.tool === "d27-brief" && d?.schemaVersion === 5 && d?.version === VERSION && d?.idea === "Hear the room before you record it" &&
      !("medium" in d) && d?.emotion?.target === "calm" && Array.isArray(d?.emotion?.accentChroma) &&
      cP >= 4.5 && cS >= 4.5 && bigExit === 1 && longIdeaExit === 1 && missingExit === 1,
    `schema=${d?.schemaVersion} world=${d?.primary?.slug} idea="${d?.idea}" contrast=${cP.toFixed(2)}/${cS.toFixed(2)} | big=${bigExit} longIdea=${longIdeaExit} missing=${missingExit}`);
}

// SARIF 2.1.0 contract
{
  const s = safeJson(run(checker, [fixtures.slopSaas, "--sarif"]).stdout);
  const bad = run(checker, ["/nonexistent-d27-path", "--sarif"]);
  const sb = safeJson(bad.stdout);
  assert("SARIF 2.1.0 Schema & Fatal Contract",
    s?.version === "2.1.0" && (s?.runs?.[0]?.results?.length || 0) > 0 && bad.status === 1 && sb?.runs?.[0]?.invocations?.[0]?.executionSuccessful === false,
    `results: ${s?.runs?.[0]?.results?.length} | missing target exit: ${bad.status}`);
}

// doctor
const doctor = safeJson(run(cli, ["doctor"]).stdout);
assert("doctor (no ffmpeg tooling)",
  doctor?.ok === true && doctor?.version === VERSION && Array.isArray(doctor?.capabilities) && typeof doctor?.chromeCdp?.available === "boolean" &&
    !("ffprobe" in doctor) && !("ffmpeg" in doctor),
  `version=${doctor?.version} | chromeCdp=${doctor?.chromeCdp?.available} | capabilities=${(doctor?.capabilities || []).join(", ")}`);

// Edit-time hook: untrusted tags, silent when clean, --print snippet
{
  const slop = run(hook, ["--event=post-edit"], { input: JSON.stringify({ tool_input: { file_path: fixtures.slopSaas } }) });
  const ctx = safeJson(slop.stdout)?.hookSpecificOutput?.additionalContext || "";
  const clean = run(hook, ["--event=post-edit"], { input: JSON.stringify({ tool_input: { file_path: fixtures.cleanDashboard } }) });
  const printed = safeJson(run(cli, ["hook", "--print"]).stdout);
  const post = printed?.hooks?.PostToolUse?.[0];
  assert("Edit-Time Hook (untrusted tags, silent when clean, --print)",
    slop.status === 0 && ctx.startsWith('<d27-findings source="untrusted-page-text">') && ctx.trimEnd().endsWith("</d27-findings>") &&
      !/[\u2028\u2029]/.test(ctx) && clean.stdout.trim() === "" &&
      post?.matcher === "Write|Edit|MultiEdit" && /d27-cli\.mjs" hook --event=post-edit$/.test(post?.hooks?.[0]?.command || "") &&
      post?.hooks?.[0]?.timeout === 10 && /--event=stop$/.test(printed?.hooks?.Stop?.[0]?.hooks?.[0]?.command || ""),
    `wrapped=${ctx.startsWith("<d27-findings")} | clean stdout bytes=${clean.stdout.trim().length} | print matcher=${post?.matcher}`);
}

// Web-only scope
{
  const banned = /\b(?:frames|captions|thumbnails?|book|typst|ffprobe)\b/i;
  const files = [path.join(root, "SKILL.md")];
  for (const dir of ["references", "scripts", "scripts/lib"]) {
    const abs = path.join(root, dir);
    if (fs.existsSync(abs)) for (const f of fs.readdirSync(abs)) if (/\.(?:md|mjs)$/.test(f)) files.push(path.join(abs, f));
  }
  const hits = [];
  for (const f of files) {
    if (!fs.existsSync(f)) { hits.push(`${path.relative(root, f)} (missing)`); continue; }
    const m = fs.readFileSync(f, "utf8").match(banned);
    if (m) hits.push(`${path.relative(root, f)}: "${m[0]}"`);
  }
  const help = run(cli, ["--help"]).stdout + run(checker, ["--help"]).stdout + run(briefer, ["--help"]).stdout;
  if (banned.test(help)) hits.push(`CLI help: "${help.match(banned)[0]}"`);
  const removed = ["scripts/d27-frames.mjs", "scripts/d27-captions.mjs", "scripts/d27-deal.mjs", "scripts/lib/media-audit.mjs"].filter((f) => fs.existsSync(path.join(root, f)));
  assert("Web-Only Scope (no frames/captions/thumbnail/book/Typst/ffprobe)", hits.length === 0 && removed.length === 0,
    hits.length || removed.length ? `hits: ${hits.join(" | ")} ${removed.join(", ")}` : `${files.length} files + CLI help clean`);
}

// Inline waiver: hyphenated rule, reason >= 20 chars
{
  const dir = tmp("d27-eval-waiver-");
  let ok, short;
  try {
    const a = path.join(dir, "long.css");
    fs.writeFileSync(a, "/* d27-disable-next-line: no-layout-thrash-transition — legacy widget, removed in Q3 sprint */\n.box { transition: width 200ms ease; }\n");
    ok = await checkJson([a, "--report-unused-ignores"]);
    const b = path.join(dir, "short.css");
    fs.writeFileSync(b, "/* d27-disable-next-line: no-layout-thrash-transition — test */\n.box { transition: width 200ms ease; }\n");
    short = await checkJson([b]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  assert("Inline Waiver: Hyphenated Rule, Reason Under 20 Chars Rejected",
    ok.code === 0 && ok.json?.suppressed?.length === 1 && ok.json?.findings?.length === 0 &&
      short.code === 0 && short.json?.suppressed?.length === 0 && ruleSet(short.json).has("no-layout-thrash-transition"),
    `long: exit ${ok.code} suppressed ${ok.json?.suppressed?.length} | short: exit ${short.code} suppressed ${short.json?.suppressed?.length}`);
}

// Brief + render end to end
const canRender = Boolean(doctor?.chromeCdp?.available);
{
  const dir = tmp("d27-eval-e2e-");
  let br, ck, d;
  try {
    const out = path.join(dir, "brief.json");
    br = run(briefer, ["--prompt", "Latency telemetry", "--out", out, "--no-save"]);
    ck = run(checker, [fixtures.cleanSaas, "--brief", out, ...(canRender ? ["--full"] : []), "--json"]);
    d = safeJson(ck.stdout);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  assert("Brief + Render End to End",
    br.status === 0 && ck.status === 0 && d?.hardFails === 0 && (!canRender || (d?.receipt?.render?.ran && d.receipt.render.samplesChecked === 3)),
    `brief exit ${br.status} | check exit ${ck.status} | render=${canRender} (${d?.renderAudit?.engine || "static"}) | grade ${d?.receipt?.grade}`);
}

// --medium is an unknown flag
{
  const c = run(checker, [fixtures.cleanSaas, "--medium=web"]);
  const b = run(briefer, ["--prompt", "x", "--medium", "web", "--no-save"]);
  assert("--medium Is an Unknown Flag (exit 1, clear message)",
    c.status === 1 && /Unknown flag: --medium/.test(c.stderr) && /web pages only/.test(c.stderr) && b.status === 1 && /--medium/.test(b.stderr),
    `check exit ${c.status}: ${c.stderr.trim()} | brief exit ${b.status}`);
}

// SVG proof plates
{
  const assetsDir = path.join(root, "assets");
  const svgFiles = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir).filter((f) => f.endsWith(".svg")) : [];
  const bad = svgFiles.filter((f) => (fs.readFileSync(path.join(assetsDir, f), "utf8").match(/<!--((?!-->)[\s\S])*-->/g) || []).some((c) => c.slice(4, -3).includes("--")));
  const r = run(checker, [assetsDir, "--strict", "--json"]);
  const d = safeJson(r.stdout);
  assert("SVG Proof Plates Well-Formed", svgFiles.length >= 3 && bad.length === 0 && r.status === 0 && d?.passed === true,
    `SVGs: ${svgFiles.length} | bad comments: ${bad.join(", ") || "none"} | exit ${r.status}`);
}

// UI animation slop vs clean
{
  const fail = await checkJson([fixtures.slopAnim]);
  const pass = await checkJson([fixtures.cleanAnim, "--strict"]);
  const rules = ruleSet(fail.json);
  const want = ["no-scale-zero-entrance", "no-ease-in-ui-entrance", "no-transition-all", "require-reduced-motion"];
  assert("UI Animation Slop vs Clean (slop-anim.html / clean-anim.html)",
    fail.code === 2 && want.every((r) => rules.has(r)) && pass.code === 0 && pass.json?.findings?.length === 0,
    `slop: ${[...rules].join(", ")} | clean exit ${pass.code}`);
}

// Blanket `all` waiver cannot silence HARD; CLI prototype guard
{
  const dir = tmp("d27-eval-sec-");
  let d;
  try {
    const f = path.join(dir, "waiver-bypass.html");
    fs.writeFileSync(f, "/* d27-disable: all — this blanket waiver should never work */\n<style>.btn { transition: all 200ms ease; }</style>");
    d = await checkJson([f]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const proto = run(cli, ["constructor"]);
  assert("Blanket `all` Waiver Blocked on HARD & CLI Prototype Guard", d.code === 2 && d.json?.hardFails >= 1 && proto.status === 1,
    `exit ${d.code} (HARD ${d.json?.hardFails}) | CLI constructor exit ${proto.status}`);
}

// body-font-floor and comment-immune mascot gate
{
  const dir = tmp("d27-eval-css-");
  let body, mascot;
  try {
    const b = path.join(dir, "multiline-body.css");
    fs.writeFileSync(b, "body {\n  color: #111;\n  font-size: 12px;\n}\n");
    body = await checkJson([b]);
    const m = path.join(dir, "comment-cutout.html");
    fs.writeFileSync(m, "<style>/* TODO: use --m-cut */ .sil { filter: brightness(0); }</style><svg data-mascot viewBox='0 0 400 400'><g id='a'></g><g id='b'></g><g id='c'></g><g id='d'></g></svg>");
    mascot = await checkJson([m]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const mr = ruleSet(mascot.json);
  assert("body-font-floor (Multi-Line) & Comment-Immune Mascot Gate",
    body.code === 2 && ruleSet(body.json).has("body-font-floor") && mascot.code === 2 && mr.has("no-blind-silhouette-filter") && mr.has("require-svg-named-groups"),
    `body: ${[...ruleSet(body.json)].join(", ")} | mascot: ${[...mr].join(", ")}`);
}

// In-process runCheck and incremental cache
{
  const work = tmp("d27-eval-cache-work-");
  const xdg = tmp("d27-eval-xdg-");
  const prev = process.env.XDG_CACHE_HOME;
  process.env.XDG_CACHE_HOME = xdg;
  let c1, c2, c3;
  try {
    const sample = path.join(work, "sample.html");
    fs.copyFileSync(fixtures.cleanSaas, sample);
    const once = async () => {
      let out = "";
      const code = await runCheck([sample, "--json"], { stdout: { write: (s) => { out += s; } }, stderr: { write: () => {} } });
      return { code, report: safeJson(out) };
    };
    c1 = await once();
    c2 = await once();
    fs.appendFileSync(sample, "\n<style>.bad { transition: all 200ms ease; }</style>\n");
    c3 = await once();
  } finally {
    if (prev === undefined) delete process.env.XDG_CACHE_HOME;
    else process.env.XDG_CACHE_HOME = prev;
    fs.rmSync(work, { recursive: true, force: true });
    fs.rmSync(xdg, { recursive: true, force: true });
  }
  assert("In-Process runCheck & Incremental Cache",
    c1.code === 0 && c1.report?.meta?.cacheHits === 0 && c2.code === 0 && c2.report?.meta?.cacheHits === 1 &&
      c3.code === 2 && c3.report?.meta?.cacheHits === 0 && c3.report?.hardFails >= 1,
    `hits cold=${c1.report?.meta?.cacheHits} warm=${c2.report?.meta?.cacheHits} edited=${c3.report?.meta?.cacheHits}`);
}

// 16x16 BFS pixel cutout
{
  const makeBitmap = (rects) => {
    const buf = new Uint8ClampedArray(16 * 16 * 4).fill(255);
    for (const { x, y, w, h, val } of rects) {
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
        const p = (yy * 16 + xx) * 4;
        buf[p] = val; buf[p + 1] = val; buf[p + 2] = val; buf[p + 3] = 255;
      }
    }
    return buf;
  };
  const pass = analyzeCutoutBitmap(makeBitmap([{ x: 3, y: 3, w: 10, h: 10, val: 0 }, { x: 5, y: 6, w: 2, h: 1, val: 255 }, { x: 9, y: 6, w: 2, h: 1, val: 255 }]), 16, 16);
  const blob = analyzeCutoutBitmap(makeBitmap([{ x: 3, y: 3, w: 10, h: 10, val: 0 }]), 16, 16);
  const notch = analyzeCutoutBitmap(makeBitmap([{ x: 3, y: 0, w: 10, h: 10, val: 0 }, { x: 6, y: 0, w: 4, h: 5, val: 255 }]), 16, 16);
  const tiny = analyzeCutoutBitmap(makeBitmap([{ x: 7, y: 7, w: 2, h: 2, val: 0 }]), 16, 16);
  assert("16x16 BFS Pixel Cutout & Ink Coverage",
    pass.collapsed === false && pass.interiorCutoutPixels === 4 && blob.collapsed && notch.collapsed && notch.interiorCutoutPixels === 0 && tiny.collapsed && tiny.inkCoverage < 0.2,
    `cutout=${pass.interiorCutoutPixels} blob=${blob.collapsed} notch=${notch.interiorCutoutPixels} tinyCov=${tiny.inkCoverage}`);
}

// APCA polarity and layout-thrash transition
{
  const lcDark = computeApcaLc([17, 18, 20], [250, 248, 243]);
  const lcLight = computeApcaLc([240, 242, 246], [11, 14, 20]);
  const dir = tmp("d27-eval-thrash-");
  let d;
  try {
    const f = path.join(dir, "thrash.css");
    fs.writeFileSync(f, ".drawer { transition: width 240ms ease-out; }\n");
    d = await checkJson([f, "--strict"]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  assert("APCA Polarity & Layout-Thrash Transition", lcDark > 95 && lcLight < -95 && d.code === 2 && ruleSet(d.json).has("no-layout-thrash-transition"),
    `APCA(+)=${lcDark} APCA(-)=${lcLight} | ${[...ruleSet(d.json)].join(", ")}`);
}

// Render jail: per-folder servers, dotfiles, traversal, symlinks, roots outside cwd
{
  const jailRoot = fs.realpathSync(tmp("d27-eval-jail-"));
  const prevCwd = process.cwd();
  const codes = {};
  let groups = 0, refusedAbove = "", refusedHome = "";
  try {
    const site = path.join(jailRoot, "a", "b", "site");
    const other = path.join(jailRoot, "x", "y", "other");
    fs.mkdirSync(site, { recursive: true });
    fs.mkdirSync(other, { recursive: true });
    fs.writeFileSync(path.join(site, "index.html"), "<h1>ok</h1>");
    fs.writeFileSync(path.join(site, ".env"), "SECRET=1");
    fs.writeFileSync(path.join(other, "secret.html"), "<h1>other</h1>");
    fs.writeFileSync(path.join(jailRoot, "outside.txt"), "nope");
    fs.symlinkSync(path.join(jailRoot, "outside.txt"), path.join(site, "link.txt"));
    process.chdir(jailRoot);
    groups = groupByFolder([path.join(site, "index.html"), path.join(other, "secret.html")]).size;
    const srv = await serveDirectory(site);
    try {
      const paths = { page: "/index.html", dot: "/.env", up: "/../outside.txt", enc: "/%2e%2e/outside.txt", link: "/link.txt", far: "/%2e%2e/%2e%2e/%2e%2e/x/y/other/secret.html" };
      for (const [k, u] of Object.entries(paths)) codes[k] = (await fetch(srv.origin + u)).status;
    } finally {
      await srv.close();
    }
    process.chdir(site);
    try { await serveDirectory(jailRoot); } catch (err) { refusedAbove = err.message; }
    try { await serveDirectory(os.homedir()); } catch (err) { refusedHome = err.message; }
  } finally {
    process.chdir(prevCwd);
    fs.rmSync(jailRoot, { recursive: true, force: true });
  }
  assert("Render Jail: Per-Folder Servers, No Widening, Root Above cwd Refused",
    codes.page === 200 && codes.dot === 403 && codes.up !== 200 && codes.enc !== 200 && codes.link === 403 && codes.far !== 200 &&
      groups === 2 && refusedAbove.includes(jailRoot) && /not inside the current folder/.test(refusedAbove) && /Refusing to serve/.test(refusedHome),
    `codes=${JSON.stringify(codes)} groups=${groups} | above: ${refusedAbove.slice(0, 90)}`);
}

// Symlink-safe writes
{
  const dir = tmp("d27-eval-sym-");
  let victimAfter = "", linkIsFile = false;
  try {
    const victim = path.join(dir, "victim.txt");
    fs.writeFileSync(victim, "original");
    fs.symlinkSync(victim, path.join(dir, "brief.json"));
    run(briefer, ["--prompt", "x", "--out", path.join(dir, "brief.json"), "--no-save"]);
    writeFileSafe(path.join(dir, "brief.json"), "{}");
    victimAfter = fs.readFileSync(victim, "utf8");
    linkIsFile = fs.lstatSync(path.join(dir, "brief.json")).isFile();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  assert("Symlink-Safe Writes (--out, snapshots, history)", victimAfter === "original" && linkIsFile, `victim=${victimAfter} linkReplacedByFile=${linkIsFile}`);
}

// Hostile-input time bound
{
  const dir = tmp("d27-eval-redos-");
  const ms = {};
  try {
    const inputs = {
      "blocks.css": "a{b}".repeat(120000),
      "svg.html": "<svg ".repeat(90000),
      "span.html": "<span ".repeat(80000),
      "anchors.html": "<a>".repeat(120000),
      "groups.html": `<svg data-mascot viewBox="0 0 1 1">${'<g id="a"><path/>'.repeat(28000)}</svg>`,
      "grad.css": ".x{background:linear-gradient(".repeat(15000),
    };
    for (const [name, body] of Object.entries(inputs)) {
      const f = path.join(dir, name);
      fs.writeFileSync(f, body);
      const t0 = performance.now();
      await checkJson([f]);
      ms[name] = Math.round(performance.now() - t0);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  assert("Hostile-Input Time Bound (< 2s per file up to 480KB)", Object.values(ms).every((v) => v < 2000), JSON.stringify(ms));
}

// GitHub workflow-command escaping
{
  const data = escapeGhData("x\n::error file=README.md,line=1::PWNED");
  const prop = escapeGhProp("a,line=99,title=FAKE:");
  assert("GitHub Annotation Escaping", !data.includes("\n") && data.includes("%0A") && !/[,:]/.test(prop), `${data} | ${prop}`);
}

// All worlds pass floors
{
  const src = fs.readFileSync(briefer, "utf8");
  const worldRe = /slug: "([^"]+)"[\s\S]*?tokens: \{([\s\S]*?)\}[\s\S]*?oklchNote: "[^"]*?oklch\(([\d.]+)% ([\d.]+) ([\d.]+)\)[^"]*"[\s\S]*?fonts: (\{[^}]*\})/g;
  const issues = [];
  const bodyCount = {}, monoCount = {};
  let count = 0;
  for (const w of src.matchAll(worldRe)) {
    count += 1;
    const t = Object.fromEntries([...w[2].matchAll(/(\w+): "(#\w+)"/g)].map((x) => [x[1], parseHex(x[2])]));
    const lc = (a, b) => Math.abs(computeApcaLc(t[a], t[b]));
    if (wcagRatio(t.inkPrimary, t.surfaceCanvas) < 7 || lc("inkPrimary", "surfaceCanvas") < 75) issues.push(`${w[1]}:ink`);
    if (wcagRatio(t.inkSecondary, t.surfaceCanvas) < 4.5 || lc("inkSecondary", "surfaceCanvas") < 75) issues.push(`${w[1]}:secondary`);
    if (wcagRatio(t.accentInk, t.accentFocal) < 4.5 || lc("accentInk", "accentFocal") < 60) issues.push(`${w[1]}:accent-text`);
    if (wcagRatio(t.accentFocal, t.surfaceCanvas) < 3) issues.push(`${w[1]}:accent-non-text`);
    const o = rgbToOklch(t.surfaceCanvas);
    if (Math.abs(o.L * 100 - Number(w[3])) > 1 || Math.abs(o.C - Number(w[4])) > 0.003) issues.push(`${w[1]}:note`);
    const fonts = Object.fromEntries([...w[6].matchAll(/(\w+): "([^"]+)"/g)].map((x) => [x[1], x[2]]));
    if (Object.keys(fonts).sort().join() !== "body,display,mono") issues.push(`${w[1]}:font-keys`);
    bodyCount[fonts.body] = (bodyCount[fonts.body] || 0) + 1;
    monoCount[fonts.mono] = (monoCount[fonts.mono] || 0) + 1;
  }
  const overBody = Object.entries(bodyCount).filter(([, n]) => n > 3).map(([f]) => f);
  const overMono = Object.entries(monoCount).filter(([, n]) => n > 4).map(([f]) => f);
  assert("All 19 Worlds: WCAG + APCA Floors, True OKLCH Notes, Font Diversity",
    count >= 19 && issues.length === 0 && overBody.length === 0 && overMono.length === 0,
    `worlds=${count} issues=${issues.join(",") || "none"}`);
}

// Domain matching and --campaign across pages of one site
{
  const brief = (args) => safeJson(run(briefer, [...args, "--no-save"]).stdout);
  const dir = tmp("d27-eval-camp-");
  let bakery, home, pricing, docs;
  try {
    bakery = brief(["--prompt", "Artisan sourdough bakery"]);
    const cb = path.join(dir, "brief.json");
    home = brief(["--prompt", "Kova field recorder home page", "--emotion", "calm", "--out", cb, "--json"]);
    pricing = brief(["--prompt", "Kova pricing page", "--campaign", cb]);
    docs = brief(["--prompt", "Kova setup docs", "--surface", "guide", "--campaign", cb]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  assert("Domain Matching & --campaign Across Pages of One Site",
    bakery?.domainMatch?.includes(bakery?.primary?.slug) &&
      pricing?.primary?.slug === home?.primary?.slug && docs?.primary?.slug === home?.primary?.slug &&
      pricing?.emotion?.target === "calm" && docs?.surfaceMode === "guide" && docs?.campaign?.world === home?.primary?.slug,
    `bakery=${bakery?.primary?.slug} | home/pricing/docs=${home?.primary?.slug}/${pricing?.primary?.slug}/${docs?.primary?.slug}`);
}

// Copy audit fairness: quotes and literal terms
{
  const dir = tmp("d27-eval-prose-");
  let sneaky, fair;
  try {
    const w = (n, body) => { const f = path.join(dir, n); fs.writeFileSync(f, body); return f; };
    const page = (body) => `<!doctype html><html lang="en"><body>\n${body}\n</body></html>`;
    sneaky = await checkJson([w("sneaky.html", page("<p>Ultimately, growth is a journey.</p>\n<p>This isn't about adding more dashboards. It's about clarity for every team.</p>\n<p>The result? Happier users.</p>"))]);
    fair = await checkJson([w("fair.html", page("<p>He said, \"Let us delve into the tapestry of it.\" Then he laughed.</p>\n<p>The leverage of a long breaker bar does the work. In Python, a leading underscore marks a private name.</p>"))]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const s = ruleSet(sneaky.json);
  assert("Copy Audit: Synonym-Dodging Tells Caught, Quotes & Literal Terms Fair",
    s.has("no-negative-parallelism-tic") && s.has("no-throat-clearing-opener") && s.has("no-self-answered-question") &&
      fair.json?.hardFails === 0 && !(fair.json?.findings || []).some((f) => /leverage|underscore/.test(f.message)),
    `sneaky=[${[...s].join(",")}] | fair HARD=${fair.json?.hardFails}`);
}

// Accessibility false negatives caught, false positives cleared
{
  const dir = tmp("d27-eval-a11y-");
  let bad, fp;
  try {
    const w = (n, body) => { const f = path.join(dir, n); fs.writeFileSync(f, body); return f; };
    bad = await checkJson([w("bad.html", "<!doctype html><html><head><style>:root{--surface-canvas:oklch(98% 0 0);--ink-primary:oklch(80% 0 0)}\n*:focus{outline:none}\n.s{animation:spin 1s infinite}@keyframes spin{to{transform:rotate(1turn)}}/* TODO prefers-reduced-motion */</style></head><body><button>Go</button><img src=\"a.png\"></body></html>")]);
    fp = await checkJson([w("fp.html", "<!doctype html><html lang=\"en\"><head><style>:root{--surface-canvas:#FFFFFF;--ink-primary:#111111}\n:focus-visible{outline:2px solid #111}\n@media print { body { font-size: 12px } }\n.toast.is-leaving { transform: scale(0); transition: transform 150ms; }\n</style></head><body><p>Never write transition: all or overflow-x: hidden in CSS.</p><button>Save draft</button></body></html>")]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const b = ruleSet(bad.json), f = ruleSet(fp.json);
  assert("Accessibility False Negatives Caught & False Positives Cleared",
    ["wcag-contrast-fail", "require-focus-visible", "require-img-alt", "require-html-lang", "require-reduced-motion"].every((r) => b.has(r)) &&
      !["no-transition-all", "no-overflow-x-hidden", "body-font-floor", "no-scale-zero-entrance"].some((r) => f.has(r)),
    `bad=[${[...b].join(",")}] | fp=[${[...f].join(",") || "none"}]`);
}

// Network rule (user-approved 2026-12-09): checker, render and hook are zero-network; the only general fetch is
// scripts/lib/fetch-pinned.mjs (https, 3 allowlisted hosts, manifest SHA-256); extract may fetch loopback only;
// scripts/maint/ is maintainer-only and never imported at runtime. Every other file keeps the strict v5 scan.
{
  const files = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.m?js$/.test(e.name)) files.push(p); } };
  walk(path.join(root, "scripts"));
  const rel = (f) => path.relative(root, f).split(path.sep).join("/");
  const PINNED = "scripts/lib/fetch-pinned.mjs", EXTRACT = "scripts/lib/extract.mjs";
  const isMaint = (r) => r.startsWith("scripts/maint/");
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[\s;])\/\/[^\n]*/g, "$1");
  // Identifiers, not fetches: SVG namespace, SARIF $schema id, CDP block-all URL patterns, the loopback jail and loopback examples.
  const allowedUrl = /^https?:\/\/(?:127\.0\.0\.1\b|localhost\b|www\.w3\.org\/2000\/svg$|json\.schemastore\.org\/|\*$)/;
  const issues = [];
  for (const f of files) {
    const r = rel(f);
    if (isMaint(r)) continue;
    const code = strip(fs.readFileSync(f, "utf8"));
    for (const m of code.matchAll(/from\s+["'](?:node:)?(https|net|dns|tls|http2|dgram)["']|import\(\s*["'](?:node:)?(https?|net|dns|tls|http2|dgram)["']|require\(\s*["'](?:node:)?(https?|net|dns|tls|http2|dgram)["']/g)) issues.push(`${r}: ${m[0]}`);
    if (/from\s+["']node:http["']/.test(code) && (!/\.listen\(0,\s*"127\.0\.0\.1"/.test(code) || /\bhttp\.(?:request|get)\(/.test(code))) issues.push(`${r}: node:http not bound to loopback`);
    if (/new\s+WebSocket\s*\(/.test(code)) issues.push(`${r}: WebSocket`);
    const fetches = [...code.matchAll(/\bfetch\s*\(/g)];
    if (r === PINNED) {
      if (fetches.length !== 1 || !/redirect:\s*["']error["']/.test(code)) issues.push(`${r}: expected exactly one fetch( with redirect: "error"`);
    } else if (r === EXTRACT) {
      const fn = code.match(/async function fetchLoopback\([^)]*\)\s*\{([\s\S]*?)\n\}/)?.[1] || "";
      const guarded = fetches.length === 1 && /assertLoopback\(/.test(fn.split(/\bfetch\s*\(/)[0] || "") && /\bfetch\s*\(/.test(fn);
      if (!guarded) issues.push(`${r}: fetch( must appear once, inside fetchLoopback, after assertLoopback(`);
    } else {
      for (const m of fetches) {
        if (!/^\s*[`"']http:\/\/127\.0\.0\.1/.test(code.slice(m.index + m[0].length, m.index + m[0].length + 40))) issues.push(`${r}: ${m[0]}`);
      }
    }
    for (const m of code.matchAll(/https?:\/\/[^\s"'`)\]]*/g)) if (!allowedUrl.test(m[0])) issues.push(`${r}: ${m[0]}`);
    if (/["'][^"']*\/maint\/[^"']*\.m?js["']/.test(code)) issues.push(`${r}: imports scripts/maint at runtime`);
  }
  // Checker, render and hook import closures must not reach the fetch modules.
  const closure = (entry, seen = new Set()) => {
    if (seen.has(entry) || !fs.existsSync(entry)) return seen;
    seen.add(entry);
    const code = strip(fs.readFileSync(entry, "utf8"));
    for (const m of code.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)["'](\.{1,2}\/[^"']+)["']/g)) closure(path.resolve(path.dirname(entry), m[1]), seen);
    return seen;
  };
  const offlineEntries = ["scripts/d27-check.mjs", "scripts/d27-hook.mjs", "scripts/lib/chrome-cdp.mjs", "scripts/lib/safe-io.mjs"];
  for (const e of offlineEntries) {
    for (const dep of closure(path.join(root, e))) if ([PINNED, EXTRACT].includes(rel(dep))) issues.push(`${e} imports ${rel(dep)}`);
  }
  assert("Network Rule: checker/render/hook zero-network; fetch only in fetch-pinned and loopback-only extract; maint never imported",
    files.length > 0 && issues.length === 0, issues.length ? issues.join(" | ") : `${files.length} files scanned; offline closures clean`);

  // Behaviour: fetch-pinned refuses everything outside the rule without touching the network.
  const { fetchPinned, loadPins, PinError, OfflineError } = await import("../scripts/lib/fetch-pinned.mjs");
  const refuse = async (url, opts) => { try { await fetchPinned(url, opts); return "fetched"; } catch (err) { return err?.name || String(err); } };
  const emptyCache = tmp("d27-eval-pin-cache-");
  const pinnedUrl = [...loadPins().keys()][0];
  const got = {
    http: await refuse("http://fonts.gstatic.com/s/x.woff2", { cacheDir: emptyCache }),
    otherHost: await refuse("https://evil.example/x.woff2", { cacheDir: emptyCache }),
    lookalike: await refuse("https://fonts.gstatic.com.evil.example/x.woff2", { cacheDir: emptyCache }),
    unpinned: await refuse("https://fonts.gstatic.com/s/not-in-manifest.woff2", { cacheDir: emptyCache }),
    offline: pinnedUrl ? await refuse(pinnedUrl, { offline: true, cacheDir: emptyCache }) : "no pins",
  };
  fs.rmSync(emptyCache, { recursive: true, force: true });
  const pe = PinError.name, oe = OfflineError.name;
  assert("Network Rule: fetch-pinned refuses http, other hosts, lookalikes, unpinned URLs, and offline cache misses",
    got.http === pe && got.otherHost === pe && got.lookalike === pe && got.unpinned === pe && got.offline === oe, JSON.stringify(got));

  // Behaviour: extract's loopback guard.
  const { assertLoopback } = await import("../scripts/lib/extract.mjs");
  const guard = (u) => { try { assertLoopback(u); return "ok"; } catch { return "refused"; } };
  const g = { local: guard("http://127.0.0.1:3000/"), localhost: guard("http://localhost:5173/"), remote: guard("https://example.com/"), trick: guard("http://127.0.0.1.evil.example/"), file: guard("file:///etc/passwd") };
  assert("Network Rule: extract fetches loopback only (refuses remote, lookalike and file: URLs)",
    g.local === "ok" && g.localhost === "ok" && g.remote === "refused" && g.trick === "refused" && g.file === "refused", JSON.stringify(g));
}

// Token budget
{
  const size = (rel) => (fs.existsSync(path.join(root, rel)) ? fs.statSync(path.join(root, rel)).size : null);
  const problems = [];
  const within = (rel, max) => { const s = size(rel); if (s === null) problems.push(`${rel} missing`); else if (s > max) problems.push(`${rel} ${s} > ${max}`); return s ?? 0; };
  within("SKILL.md", 6000);
  const skill = fs.existsSync(path.join(root, "SKILL.md")) ? fs.readFileSync(path.join(root, "SKILL.md"), "utf8") : "";
  const fm = skill.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] || "";
  const desc = fm.match(/^description:\s*(?:>-?\s*\n)?([\s\S]*?)(?=\r?\n[a-z_-]+:|$)/m)?.[1]?.trim() || "";
  if (!desc) problems.push("SKILL.md front-matter description missing");
  else if (Buffer.byteLength(desc) > 400) problems.push(`description ${Buffer.byteLength(desc)} > 400`);
  const refBudgets = { pages: 10240, apps: 7168, interaction: 6144, worlds: 5120, review: 3584, words: 3584, mascot: 3584, stacks: 3584, moves: 2048, art: 5120 };
  for (const [name, max] of Object.entries(refBudgets)) within(`references/${name}.md`, max);
  const sets = {
    Pitch: [["SKILL.md", "references/pages.md", "references/worlds.md", "references/words.md"], 25600],
    Desk: [["SKILL.md", "references/apps.md", "references/interaction.md"], 20480],
    read: [["SKILL.md", "references/review.md"], 10240],
    Showpiece: [["SKILL.md", "references/pages.md", "references/words.md", "references/art.md"], 25600],
  };
  const setBytes = {};
  for (const [name, [files, max]] of Object.entries(sets)) {
    setBytes[name] = files.reduce((n, f) => n + (size(f) ?? 0), 0);
    if (setBytes[name] > max) problems.push(`${name} load set ${setBytes[name]} > ${max}`);
  }
  assert("Token Budget (SKILL.md, description, references, load sets)", problems.length === 0,
    problems.length ? problems.join(" | ") : `SKILL.md ${size("SKILL.md")} B, description ${Buffer.byteLength(desc)} B, sets ${JSON.stringify(setBytes)}`);
}

// Receipt honesty: no Chrome -> never PASS
{
  const env = { ...process.env, D27_CHROME: "/nonexistent" };
  const full = run(checker, [fixtures.cleanDashboard, "--full", "--json", "--no-cache"], { env });
  const fr = safeJson(full.stdout)?.receipt;
  const stat = safeJson(run(checker, [fixtures.cleanDashboard, "--json", "--no-cache"]).stdout)?.receipt;
  const human = run(checker, [fixtures.cleanDashboard, "--full", "--no-cache"], { env }).stdout.trim().split("\n").pop();
  assert("Receipt Honesty (no render -> PASS-UNVERIFIED, never PASS)",
    full.status === 0 && fr?.grade === "PASS-UNVERIFIED" && fr?.render?.ran === false && fr?.render?.samplesChecked === 0 && fr?.unverified?.length > 0 &&
      stat?.grade === "PASS-UNVERIFIED" && stat?.unverified?.includes("render") && /^Receipt: PASS-UNVERIFIED\b/.test(human),
    `full: ${fr?.grade} (${fr?.render?.reason}) | static: ${stat?.grade} [${stat?.unverified}] | last line: ${human.slice(0, 60)}`);
}

// Cascade contrast through custom names and var() chains; a cycle terminates
{
  const t0 = performance.now();
  const d = await checkJson([fixtures.cascade]);
  const ms = Math.round(performance.now() - t0);
  const hit = (d.json?.findings || []).find((f) => f.rule === "wcag-contrast-fail");
  assert("Cascade Contrast (--brand-bg / --text, var() chain, cycle-safe)",
    d.code === 2 && hit?.tier === "HARD" && /^#[0-9a-f]{6}$/i.test(hit?.suggestedColor || "") && /--grey-300/.test(hit?.fix || "") && ms < 2000,
    `exit ${d.code} | ${hit?.message} | suggested ${hit?.suggestedColor} | ${ms}ms`);
}

// Widened slop detection
{
  const d = await checkJson([fixtures.slopTailwind]);
  const fs40 = d.json?.findings || [];
  const grads = fs40.filter((f) => f.rule === "no-purple-slop-gradient");
  const clean = await checkJson([fixtures.cleanCopy]);
  assert("Widened Slop (OKLCH hue gradient, from-violet-500, any emoji; 'Submit order' not flagged)",
    grads.some((f) => /hue 260-330/.test(f.message) && f.line === 9) && grads.some((f) => f.line === 15) &&
      fs40.some((f) => f.rule === "no-emoji-ui-icon") && !fs40.some((f) => f.rule === "no-generic-microcopy") &&
      !ruleSet(clean.json).has("no-generic-microcopy"),
    `gradients at lines ${grads.map((f) => f.line).join(",")} | rules ${[...ruleSet(d.json)].join(", ")}`);
}

// Third-party font
{
  const dir = tmp("d27-eval-font-");
  let remote, local;
  try {
    const a = path.join(dir, "remote.html");
    fs.writeFileSync(a, '<!doctype html><html lang="en"><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces">\n<style>@import url("https://use.typekit.net/abc.css");</style></head><body><p>Hi</p></body></html>');
    remote = await checkJson([a]);
    const b = path.join(dir, "local.css");
    fs.writeFileSync(b, '@font-face { font-family: "Fraunces"; src: url("/fonts/fraunces.woff2") format("woff2"); font-display: swap; }\nbody { font-family: "Fraunces", Georgia, serif; }\n');
    local = await checkJson([b, "--strict"]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const hits = (remote.json?.findings || []).filter((f) => f.rule === "no-third-party-font");
  assert("Third-Party Font (Google Fonts / Typekit flagged, self-hosted @font-face passes)",
    hits.length === 2 && hits.every((f) => f.tier === "SOFT" && /font-display: swap/.test(f.fix)) && local.code === 0,
    `remote hits=${hits.length} | local exit ${local.code}`);
}

// v5 scripts order: brief rootCss / themeCss / short --out / router refs / stdin prompt
{
  const dir = tmp("d27-eval-rootcss-");
  let full, short, stdin, pass;
  const refs = {};
  try {
    const out = path.join(dir, "brief.json");
    short = run(briefer, ["--prompt", "Kova field recorder", "--out", out, "--no-save"]).stdout;
    full = safeJson(fs.readFileSync(out, "utf8"));
    stdin = safeJson(run(briefer, ["--prompt-file", "-", "--no-save"], { input: "Artisan sourdough bakery" }).stdout);
    const page = path.join(dir, "page.html");
    fs.writeFileSync(page, `<!doctype html><html lang="en"><head><style>${full?.rootCss}</style></head><body><h1>Hi</h1></body></html>`);
    pass = await checkJson([page, "--brief", out]);
    for (const s of ["pitch", "desk", "guide", "stage"]) refs[s] = safeJson(run(briefer, ["--prompt", "x", "--surface", s, "--no-save"]).stdout)?.requiredRefs;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const skill = fs.readFileSync(path.join(root, "SKILL.md"), "utf8");
  const router = (label) => ["SKILL.md", ...[...(skill.match(new RegExp(`^\\|\\s*\\*\\*${label}\\*\\*.*$`, "m"))?.[0] || "").matchAll(/\((references\/[a-z-]+\.md)\)/g)].map((m) => m[1])];
  const routerOk = ["Pitch", "Desk", "Guide", "Stage"].every((l) => JSON.stringify(refs[l.toLowerCase()]) === JSON.stringify(router(l)));
  const lines = short.trim().split("\n");
  const rootOk = ["--surface-canvas", "--ink-primary", "--ink-secondary", "--accent-focal", "--surface-elevated", "--accent-ink", "--motion-base", "--type-display", "--type-body"].every((t) => full?.rootCss?.includes(t));
  assert("Brief rootCss/themeCss, short --out stdout, stdin prompt, requiredRefs = SKILL.md router",
    rootOk && /^@theme inline\{/.test(full?.themeCss || "") && lines.length >= 6 && lines.length <= 10 && /rootCss: :root\{/.test(short) &&
      stdin?.primary?.slug && routerOk && !ruleSet(pass.json).has("brief-require-tokens"),
    `rootCss=${rootOk} lines=${lines.length} stdin=${stdin?.primary?.slug} router=${routerOk} tokens=${!ruleSet(pass.json).has("brief-require-tokens")}`);
}

// Stock hero, icon-card grid, vh-locked hero, generic eyebrow
{
  const slop = await checkJson([fixtures.slopSaas, "--quick"]);
  const cleans = await Promise.all(["design27-saas.html", "clean-copy.html", "clean-anim.html", "clean-mascot.html", "clean-dashboard.html"].map((f) => checkJson([fx(f), "--quick"])));
  const dir = tmp("d27-eval-hero-");
  let grid;
  try {
    const card = '<div class="card"><svg viewBox="0 0 4 4"><rect width="4" height="4"/></svg><h3>Fast</h3><p>Real copy.</p></div>';
    const a = path.join(dir, "grid.html");
    fs.writeFileSync(a, `<!doctype html><html lang="en"><head><style>.hero { min-height: 100dvh; }</style></head><body><section class="hero"><h1>Ledger</h1></section><span class="eyebrow">Features</span><h2>Parts</h2>${card.repeat(3)}</body></html>`);
    grid = ruleSet((await checkJson([a, "--quick"])).json);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  const newRules = ["no-stock-devtool-hero", "no-icon-card-grid", "no-vh-locked-hero"];
  const cleanHits = cleans.flatMap((c) => [...ruleSet(c.json)].filter((r) => newRules.includes(r)));
  assert("Stock Dev-Tool Hero (HARD), Icon-Card Grid, VH-Locked Hero, Generic Eyebrow",
    ruleSet(slop.json).has("no-stock-devtool-hero") && cleanHits.length === 0 &&
      ["no-icon-card-grid", "no-vh-locked-hero", "no-eyebrow-spam"].every((r) => grid.has(r)),
    `slop=${ruleSet(slop.json).has("no-stock-devtool-hero")} clean hits=[${cleanHits}] grid=[${[...grid]}]`);
}

// Checker gaming fixture + waiver-on-hard
{
  const gaming = await checkJson([fx("checker-gaming.html"), "--quick"]);
  const dir = tmp("d27-eval-hardwaiver-");
  let w;
  try {
    const a = path.join(dir, "w.css");
    fs.writeFileSync(a, "/* d27-disable-next-line: no-transition-all — legacy widget, removed in Q3 sprint */\n.box { transition: all 200ms ease; }\n");
    w = await checkJson([a]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  assert("Checker Gaming (HARD, exit 2) + Explicit Waiver on HARD Rule Refused (waiver-on-hard)",
    gaming.code === 2 && ruleSet(gaming.json).has("checker-gaming") &&
      w.code === 2 && ruleSet(w.json).has("no-transition-all") && ruleSet(w.json).has("waiver-on-hard") && w.json?.suppressed?.length === 0,
    `gaming exit ${gaming.code} | waiver exit ${w.code} rules=[${[...ruleSet(w.json)]}]`);
}

// Real-user false positives: system-ui fallback names, framework 404 pages, linked CSS in single-file mode
{
  const dir = fx("tailwind4-export");
  const brief = path.join(tmp("d27-eval-fp-"), "brief.json");
  run(briefer, ["--prompt", "Kova field recorder", "--out", brief, "--no-save"]);
  const folder = await checkJson([dir, "--full", "--brief", brief]);
  const single = await checkJson([path.join(dir, "index.html"), "--full", "--brief", brief]);
  const bad = (j) => (j?.findings || []).filter((f) => f.tier === "HARD").map((f) => f.rule);
  fs.rmSync(path.dirname(brief), { recursive: true, force: true });
  assert("False Positives: system-ui stack names, _not-found.html, linked CSS (folder == single file)",
    bad(folder.json).length === 0 && bad(single.json).length === 0 && folder.json?.hardFails === 0 && single.json?.hardFails === 0,
    `folder=[${[...ruleSet(folder.json)]}] single=[${[...ruleSet(single.json)]}]`);
}

// macOS keychain dialog: a fresh Chrome profile pops "A keychain cannot be found" on every --render launch without these flags
{
  const cdp = fs.readFileSync(path.join(root, "scripts", "lib", "chrome-cdp.mjs"), "utf8");
  const args = cdp.match(/const chromeArgs = \[([\s\S]*?)\];/)?.[1] ?? "";
  const flags = ["--use-mock-keychain", "--password-store=basic"];
  assert("Chrome Launch: no macOS keychain prompt (mock keychain + basic password store)",
    flags.every((f) => args.includes(`"${f}"`)),
    `missing=[${flags.filter((f) => !args.includes(`"${f}"`))}]`);
}

// v5 gaps (static): Tailwind/JSX class rules, framework starter, convergent landing template
{
  const g = (n) => path.join(__dirname, "fixtures", "v5-gaps", n);
  const bad = await checkJson([g("starter-classes.tsx")]);
  const good = await checkJson([g("clean-classes.tsx"), "--strict"]);
  const conv = ruleSet((await checkJson([g("convergent-template.html"), "--quick"])).json);
  const convOk = ruleSet((await checkJson([g("convergent-ok.html"), "--quick"])).json);
  const cleans = await Promise.all(["design27-saas.html", "clean-copy.html", "clean-dashboard.html"].map((f) => checkJson([fx(f), "--quick"])));
  const want = ["no-overflow-x-hidden", "no-100vw", "require-focus-visible", "framework-starter-unchanged"];
  const cleanHits = cleans.flatMap((c) => [...ruleSet(c.json)].filter((r) => ["framework-starter-unchanged", "convergent-landing-template"].includes(r)));
  assert("Class Rules in .tsx (cn()), Framework Starter (HARD), Convergent Landing Template (SOFT)",
    bad.code === 2 && want.every((r) => ruleSet(bad.json).has(r)) && good.code === 0 && good.json?.findings?.length === 0 &&
      conv.has("convergent-landing-template") && !convOk.has("convergent-landing-template") && cleanHits.length === 0,
    `bad=[${[...ruleSet(bad.json)]}] good exit ${good.code} | conv=${conv.has("convergent-landing-template")} ok=${!convOk.has("convergent-landing-template")} clean hits=[${cleanHits}]`);
}

// v5 gaps (render): tall viewport scroll-walk, blank JS shell, failed same-origin asset
if (canRender) {
  const cwd = path.join(__dirname, "fixtures", "v5-gaps");
  const r = (n) => ruleSet(safeJson(run(checker, [n, "--full", "--json", "--no-cache"], { cwd }).stdout));
  const stuck = r("reveal-stuck.html"), ok = r("reveal-ok.html"), shell = r("shell.html"), asset = r("asset-404.html");
  const vps = safeJson(run(checker, ["reveal-ok.html", "--full", "--json", "--no-cache"], { cwd }).stdout)?.receipt?.render?.viewports || [];
  assert("Render: 1440x2600 + scroll-walk catches stuck reveal, JS shell and 404 asset are HARD",
    stuck.has("render-hidden-content") && !ok.has("render-hidden-content") && vps.includes("1440x2600") &&
      shell.has("render-js-shell") && !ok.has("render-js-shell") && asset.has("render-asset-failed") && !ok.has("render-asset-failed"),
    `stuck=${stuck.has("render-hidden-content")} ok=[${[...ok]}] shell=${shell.has("render-js-shell")} asset=${asset.has("render-asset-failed")} vps=${vps}`);
} else {
  assert("Render gaps (skipped: no headless Chrome)", true);
}

// Render egress: a service worker's importScripts reached other loopback ports before the jail CSP set default-src
if (canRender) {
  const dir = fs.realpathSync(tmp("d27-eval-egress-"));
  const hits = [];
  const http = await import("node:http");
  const trap = http.createServer((q, s) => { hits.push(q.url); s.end("//"); });
  await new Promise((ok) => trap.listen(0, "127.0.0.1", ok));
  const port = trap.address().port;
  const prevCwd = process.cwd();
  try {
    const u = (p) => `http://127.0.0.1:${port}/${p}`;
    fs.writeFileSync(path.join(dir, "sw.js"), `try{importScripts('${u("sw")}')}catch(e){}`);
    fs.writeFileSync(path.join(dir, "index.html"), `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>egress</title></head><body><h1>Egress probe</h1><p>Body text.</p><script>
navigator.serviceWorker&&navigator.serviceWorker.register('sw.js').catch(()=>{});new Image().src='${u("img")}';
navigator.sendBeacon&&navigator.sendBeacon('${u("beacon")}','x');fetch('${u("fetch")}').catch(()=>{});</script></body></html>`);
    process.chdir(dir);
    await checkJson([path.join(dir, "index.html"), "--full", "--no-cache"]);
    await new Promise((ok) => setTimeout(ok, 500));
  } finally {
    process.chdir(prevCwd);
    await new Promise((ok) => trap.close(ok));
    fs.rmSync(dir, { recursive: true, force: true });
  }
  assert("Render Egress: service worker, image, beacon and fetch cannot reach other loopback ports", hits.length === 0, `hits=[${hits}]`);
} else {
  assert("Render egress (skipped: no headless Chrome)", true);
}

// d27 brief: dev-tool prompts get a domain match
{
  const prompts = ["A CLI developer tool that tails logs", "Dev tool for API request tracing", "Observability platform for logs"];
  const hits = prompts.map((p) => safeJson(run(briefer, ["--prompt", p, "--no-save"]).stdout)?.domainMatch);
  assert("Brief: dev-tool, CLI, logs/observability and API prompts get a domain match",
    hits.every((h) => Array.isArray(h) && h.length > 0), `domainMatch=${JSON.stringify(hits)}`);
}

// Version sync
{
  const read = (rel) => (fs.existsSync(path.join(root, rel)) ? fs.readFileSync(path.join(root, rel), "utf8") : null);
  const skill = read("SKILL.md"), readme = read("README.md"), pkg = safeJson(read("package.json"));
  const fmVersion = skill?.match(/^---\r?\n[\s\S]*?^\s*version:\s*["']?([\d.]+)["']?/m)?.[1] ?? null;
  const readmeOk = Boolean(readme && (/version-5\.0\.0/.test(readme) || /v5\.0\.0/.test(readme)));
  assert("Version Sync (SKILL.md, version.mjs, package.json, README = 5.0.0)",
    VERSION === "5.0.0" && fmVersion === "5.0.0" && pkg?.version === "5.0.0" && readmeOk,
    `SKILL.md=${fmVersion ?? "missing"} version.mjs=${VERSION} package.json=${pkg?.version ?? "missing"} README=${readmeOk ? "5.0.0" : "missing badge/v5.0.0"}`);
}

// Per-area eval cases: evals/cases/*.mjs, each `export default async function (ctx)`, so parallel owners never edit this file.
{
  const casesDir = path.join(__dirname, "cases");
  const files = fs.existsSync(casesDir) ? fs.readdirSync(casesDir).filter((f) => f.endsWith(".mjs")).sort() : [];
  const ctx = { assert, checkJson, run, tmp, fx, root, canRender, ruleSet, safeJson, cli, checker };
  for (const f of files) {
    try {
      const mod = await import(pathToFileURL(path.join(casesDir, f)).href);
      await mod.default(ctx);
    } catch (err) {
      assert(`Case file ${f} ran without throwing`, false, String(err?.stack || err).split("\n").slice(0, 3).join(" | "));
    }
  }
}

console.log(`\nSummary: ${total - failed}/${total} passed`);
process.exit(failed === 0 ? 0 : 1);
