import fs from "node:fs";
import path from "node:path";

export default async function ({ assert, tmp, run, cli, root, fx, checkJson }) {
  const { routeWords, listCommands, parseFrontMatter, FAMILIES } = await import("../../scripts/lib/router.mjs");
  const { recordGenome, genomeDistance, readHistory } = await import("../../scripts/lib/history.mjs");
  const { readBrief } = await import("../../scripts/commands/brief.mjs");
  const { statePicks } = await import("../../scripts/commands/menu.mjs");
  const { writeTokens } = await import("../../scripts/lib/project.mjs");

  // Router: 18 of 20 everyday phrasings reach the right verb (research R1).
  const phrasings = [
    ["give me a colour palette for a tea shop", "palette"], ["which fonts should we use", "type"],
    ["I want a wordmark for Kova", "logo"], ["icons for upload, share and delete", "icons"],
    ["set up easing and durations", "motion"], ["a hero illustration of a loom", "figure"],
    ["build the landing page", "page"], ["start a new project for a bakery", "brief"],
    ["make it pop", "bolder"], ["the dashboard is too loud", "quieter"],
    ["strip the footer down to essentials", "simplify"], ["the cards are too grey", "recolor"],
    ["headings and line length feel off", "typeset"], ["add micro-interactions to the buttons", "animate"],
    ["it breaks on mobile", "adapt"], ["what happens with empty states", "harden"],
    ["final pass on spacing", "polish"], ["export tokens for tailwind", "export"],
    ["show me a few versions of the hero", "variants"], ["audit this page", "check"],
  ];
  const misses = phrasings.filter(([p, v]) => routeWords(p).verb !== v).map(([p, v]) => `${p} -> ${routeWords(p).verb} (want ${v})`);
  assert("Router: >= 18 of 20 phrasings route to the right verb", phrasings.length - misses.length >= 18,
    `${phrasings.length - misses.length}/20${misses.length ? ` | ${misses.join(" | ")}` : ""}`);

  const junk = routeWords("qqqq zzzz");
  const typo = routeWords("paletet");
  const typeFile = routeWords("type src/pricing.html");
  assert("Router: unmatched words get 1-3 suggestions, a typo finds its verb, `type <file>` is typeset",
    junk.verb === null && junk.suggestions.length >= 1 && junk.suggestions.length <= 3 && typo.suggestions.includes("palette") && typeFile.verb === "typeset",
    `junk=${JSON.stringify(junk)} typo=${typo.suggestions} typeFile=${typeFile.verb}`);

  // Menu: no arguments -> <= 3 state picks then the 4 families; it never runs or writes anything.
  const dir = tmp("d27-eval-router-");
  try {
    const menu = run(cli, [], { cwd: dir });
    const famLines = ["Make", "Refine", "System", "Show"].filter((f) => new RegExp(`^${f}\\s+\\S`, "m").test(menu.stdout));
    const picks = (menu.stdout.match(/^ {2}\d {2}\S/gm) || []).length;
    assert("Menu: no-arg CLI lists 4 families and <= 3 picks, brief first in an empty project, writes nothing",
      menu.status === 0 && famLines.length === 4 && picks >= 1 && picks <= 3 && /^ {2}1 {2}brief/m.test(menu.stdout) && !fs.existsSync(path.join(dir, ".design27")),
      `exit ${menu.status} families=${famLines.length} picks=${picks}`);

    // brief: new fields + v5 contract; refuses a different brief without --yes; v5 flags pass through.
    const b1 = run(cli, ["brief", "--job", "Sell field recorders", "--audience", "sound designers", "--material", "3 product shots", "--tone", "calm", "--category", "saas", "--no-save"], { cwd: dir });
    const file = path.join(dir, ".design27", "brief.json");
    const written = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
    const b2 = run(cli, ["brief", "--job", "Something else", "--no-save"], { cwd: dir });
    const b3 = run(cli, ["brief", "--job", "Something else", "--no-save", "--yes"], { cwd: dir });
    const badCat = run(cli, ["brief", "--category", "Not A Slug!", "--no-save"], { cwd: dir });
    const legacy = run(cli, ["brief", "--prompt", "Kova field recorder", "--no-save"], { cwd: dir });
    let legacyJson = null;
    try { legacyJson = JSON.parse(legacy.stdout); } catch { /* reported below */ }
    assert("Brief: writes job/audience/material/tone/category on the v5 contract, ends with a receipt",
      b1.status === 0 && written?.job === "Sell field recorders" && written?.audience === "sound designers" && written?.material === "3 product shots" &&
        written?.tone === "calm" && written?.category === "saas" && written?.schemaVersion === 5 && typeof written?.primary?.slug === "string" &&
        /^made: /m.test(b1.stdout) && /^next: /m.test(b1.stdout) && /will write/.test(b1.stdout),
      `exit ${b1.status} fields=${written && [written.job, written.category, written.tone].join("/")}`);
    assert("Brief: different brief refused without --yes, replaced with --yes, bad category exit 3, v5 flags still print the v5 contract",
      b2.status === 1 && /--yes/.test(b2.stderr) && b3.status === 0 && badCat.status === 3 && legacyJson?.tool === "d27-brief" && !("category" in (legacyJson || {})),
      `refuse=${b2.status} yes=${b3.status} badCat=${badCat.status} legacy=${legacyJson?.tool}`);

    const old = readBrief(fx("router/v5-brief.json"));
    const fresh = readBrief(dir);
    const ck = await checkJson([fx("design27-saas.html"), "--brief", file]);
    assert("Brief: an old v5 brief.json still loads with the new fields filled; the checker accepts a new brief",
      old?.primary?.slug && old.tone === "inviting" && old.category === "landing" && typeof old.job === "string" && fresh?.job === "Something else" &&
        ck.json && typeof ck.json === "object" && ck.code !== 1,
      `old=${old?.tone}/${old?.category} fresh=${fresh?.job} check exit ${ck.code}`);

    // History: keep 5; a build must differ from each of the last 5 in >= 2 genes (A16).
    const g = { hue: 210, chroma: "mid", neutral: "warm", display: "Fraunces", ratio: 1.25, icon: "lucide-2", figure: "loom", motion: "calm" };
    for (let i = 0; i < 6; i++) recordGenome(dir, { ...g, hue: 200 + i * 30 });
    const kept = readHistory(dir).length;
    const same = genomeDistance(dir, { ...g, hue: 350 });
    const one = genomeDistance(dir, { ...g, hue: 17 });
    const two = genomeDistance(dir, { ...g, hue: 17, display: "Literata" });
    assert("History: keeps the last 5; a repeat or 1-gene change fails, a 2-gene change passes",
      kept === 5 && same.genesDiffering === 0 && !same.ok && one.genesDiffering === 1 && !one.ok && two.genesDiffering === 2 && two.ok && two.lastN === 5,
      `kept=${kept} same=${same.genesDiffering} one=${one.genesDiffering} two=${two.genesDiffering}/${two.ok}`);

    fs.copyFileSync(fx("router/broken-history.json"), path.join(dir, ".design27", "history.json"));
    let broken;
    try { broken = genomeDistance(dir, g); } catch (err) { broken = { err: err.message }; }
    assert("History: a broken history.json reads as empty, never a crash", broken.lastN === 0 && broken.ok === true, JSON.stringify(broken));

    writeTokens(dir, "color", { color: { accent: { $type: "color", $value: "#1746d1" } } }, {});
    const later = statePicks(dir).map((p) => p.verb);
    assert("Menu: picks follow project state (brief and colour present -> no brief or palette pick)",
      later.length >= 1 && later.length <= 3 && !later.includes("brief") && !later.includes("palette"), later.join(","));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  // SKILL.md: <= 7 KB, every one of the 24 verbs on exactly one line.
  const skill = fs.readFileSync(path.join(root, "SKILL.md"), "utf8");
  const verbs = listCommands().map((c) => c.verb);
  const lineCount = (v) => (skill.match(new RegExp(`^- \`${v}\`:`, "gm")) || []).length;
  const badVerbs = verbs.filter((v) => lineCount(v) !== 1);
  assert("SKILL.md: <= 7 KB and lists all 24 verbs, one line each",
    Buffer.byteLength(skill) <= 7168 && verbs.length === 24 && badVerbs.length === 0,
    `${Buffer.byteLength(skill)} B, ${verbs.length} verbs${badVerbs.length ? `, bad: ${badVerbs.join(",")}` : ""}`);

  // Token budget: SKILL.md + the command file + any reference it links, bytes / 4, for page, polish, check.
  const budget = {};
  for (const v of ["page", "polish", "check"]) {
    const cmd = path.join(root, "commands", `${v}.md`);
    if (!fs.existsSync(cmd)) { budget[v] = "missing"; continue; }
    const text = fs.readFileSync(cmd, "utf8");
    const refs = [...new Set([...text.matchAll(/references\/[a-z-]+\.md/g)].map((m) => m[0]))].filter((r) => fs.existsSync(path.join(root, r)));
    budget[v] = Math.ceil((Buffer.byteLength(skill) + Buffer.byteLength(text) + refs.reduce((n, r) => n + fs.statSync(path.join(root, r)).size, 0)) / 4);
  }
  assert("Token budget: page, polish and check each load <= 8k tokens", Object.values(budget).every((n) => typeof n === "number" && n <= 8000), JSON.stringify(budget));

  // Command files: the front matter contract every owner writes against (commands/README.md).
  const problems = [];
  for (const f of fs.readdirSync(path.join(root, "commands")).filter((n) => n.endsWith(".md") && n !== "README.md")) {
    const fm = parseFrontMatter(fs.readFileSync(path.join(root, "commands", f), "utf8"));
    if (fm.verb !== f.slice(0, -3)) problems.push(`${f}: verb ${fm.verb}`);
    if (!FAMILIES.includes(fm.family)) problems.push(`${f}: family ${fm.family}`);
    if (!Array.isArray(fm.aliases) || fm.aliases.length < 5) problems.push(`${f}: ${fm.aliases?.length ?? 0} aliases`);
    if (!fm.network) problems.push(`${f}: no network field`);
  }
  assert("Command files: verb, family, >= 5 aliases and network in every commands/*.md", problems.length === 0, problems.join(" | ") || "all valid");
}
