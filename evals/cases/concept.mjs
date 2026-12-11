import fs from "node:fs";
import path from "node:path";

// Concept step (plan row 1.1): exclude the category default and its opposite, 7 candidates over >= 3 families,
// a seeded offline roll that avoids the last 5, and brief.json.concept with a metaphor and a carry map.
export default async function ({ assert, tmp, run, cli, root }) {
  const lib = await import("../../scripts/lib/concept.mjs");
  const { WORLDS, CATEGORY_LOOKS, rollWorld, buildConcept, conceptReceipt, parseTerms, parseMetaphor, recentRolls, recordRoll } = lib;

  // 1. The world table mirrors d27-brief's 19 DIRECTIONS (slugs and surfaces), so the roll never names a world the deal lacks.
  const src = fs.readFileSync(path.join(root, "scripts", "d27-brief.mjs"), "utf8");
  const dealt = [...src.matchAll(/slug: "([a-z0-9-]+)",[\s\S]*?compatibleSurfaces: \[([^\]]*)\]/g)].map((m) => `${m[1]}:${m[2].replace(/[\s"]/g, "")}`).sort();
  const ours = WORLDS.map((w) => `${w.slug}:${w.surfaces.join(",")}`).sort();
  assert("Concept: the world table matches the 19 worlds and surfaces in d27-brief.mjs",
    dealt.length === 19 && JSON.stringify(dealt) === JSON.stringify(ours), `dealt ${dealt.length}, ours ${ours.length}, diff ${ours.filter((x) => !dealt.includes(x)).join(" ")}`);

  // 2. Every category x surface: 7 candidates, >= 3 families, none excluded. Failing fixture: a list of 7 print worlds has 1 family.
  const bad = [];
  for (const category of Object.keys(CATEGORY_LOOKS)) for (const surface of ["pitch", "desk", "guide", "stage"]) {
    const r = rollWorld({ category, surface, seed: `${category}-${surface}` });
    const ex = new Set(r.roll.excludedWorlds);
    const fam = new Set(r.roll.candidates.map((c) => c.family)).size;
    if (r.roll.candidates.length !== 7 || fam < 3 || r.roll.candidates.some((c) => ex.has(c.slug)) || ex.has(r.roll.pick)) bad.push(`${category}/${surface}: ${r.roll.candidates.length} cands, ${fam} families`);
  }
  const printOnly = WORLDS.filter((w) => w.family === "print").slice(0, 7);
  assert("Concept: every category and surface deals 7 candidates over >= 3 material families with the default and opposite excluded; an all-print list fails the family rule",
    bad.length === 0 && new Set(printOnly.map((w) => w.family)).size < 3, bad.slice(0, 3).join(" | ") || "36 rolls ok");

  // 3. Review focus 1: a roll that lands on the default category look is re-rolled, and the receipt names the excluded default.
  const devText = "error tracking for backend developers";
  const onDefault = rollWorld({ category: "saas", text: devText, primary: "phosphor-oscilloscope", seed: "rf1" });
  const offDefault = rollWorld({ category: "saas", text: devText, primary: "railway-enamel", seed: "rf1" });
  const rec = conceptReceipt(buildConcept(onDefault));
  assert("Concept Review Focus 1: a roll on the category default (phosphor for a devtool) is re-rolled and the receipt names the excluded default; a roll off the default stands",
    onDefault.key === "devtool" && onDefault.roll.pick !== "phosphor-oscilloscope" && !CATEGORY_LOOKS.devtool.default.worlds.includes(onDefault.roll.pick) &&
      onDefault.roll.rerolls[0]?.world === "phosphor-oscilloscope" && onDefault.roll.rerolls[0]?.reason === "default" &&
      /excluded default "Terminal devtool hero"/.test(rec) && /re-rolled phosphor-oscilloscope \(default\)/.test(rec) &&
      offDefault.roll.pick === "railway-enamel" && offDefault.roll.rerolls.length === 0,
    `pick ${onDefault.roll.pick} rerolls ${JSON.stringify(onDefault.roll.rerolls)} | ${rec}`);

  // 4. Seeded and history-aware: same seed, same roll; the last 5 picks are avoided; the opposite is re-rolled too.
  const a = rollWorld({ category: "shop", seed: "s1" }), b = rollWorld({ category: "shop", seed: "s1" });
  const recent = ["swiss-editorial", "railway-enamel", "darkroom-silver", "cast-formwork", "tactile-workshop"];
  const avoid = rollWorld({ category: "saas", primary: "railway-enamel", seed: "s2", recent });
  const opp = rollWorld({ category: "saas", primary: "vellum-monograph", seed: "s3" });
  assert("Concept: the roll is seeded (same seed, same roll), skips the last 5 picks, and re-rolls the category opposite",
    JSON.stringify(a) === JSON.stringify(b) && !recent.includes(avoid.roll.pick) && avoid.roll.rerolls[0]?.reason === "recent" &&
      opp.roll.pick !== "vellum-monograph" && opp.roll.rerolls[0]?.reason === "opposite",
    `avoid ${avoid.roll.pick} ${JSON.stringify(avoid.roll.rerolls[0])} opp ${opp.roll.pick}`);

  // 5. Agent fields: one sentence, 3-6 short terms. Failing: two sentences, 2 terms, 7 terms, a term with markup.
  const throws = (fn) => { try { fn(); return false; } catch { return true; } };
  assert("Concept: --metaphor must be one sentence and --terms 3 to 6 short terms; valid input passes",
    throws(() => parseMetaphor("One. Two.")) && throws(() => parseMetaphor("x".repeat(201))) && throws(() => parseTerms("a, b")) &&
      throws(() => parseTerms("a,b,c,d,e,f,g")) && throws(() => parseTerms("pager, <b>slip</b>, stack")) &&
      parseMetaphor("The tracker is a pager slip.") === "The tracker is a pager slip." && parseTerms("pager, slip, Pager, stack").length === 3,
    "validation");

  const dir = tmp("d27-eval-concept-");
  try {
    // 6. History: rolls append to .design27/history.json.concepts and keep the build genome log.
    fs.mkdirSync(path.join(dir, ".design27"), { recursive: true });
    fs.writeFileSync(path.join(dir, ".design27", "history.json"), JSON.stringify({ builds: [{ at: "x", genome: { hero: "demo" } }] }));
    for (const pick of ["cast-formwork", "gallery-wall", "railway-enamel", "swiss-editorial", "ceramic-studio", "riso-flamingo"]) recordRoll(dir, { seed: "h", category: "saas", pick });
    const hist = JSON.parse(fs.readFileSync(path.join(dir, ".design27", "history.json"), "utf8"));
    assert("Concept: history.json keeps the builds log, appends rolls, and recentRolls returns the last 5",
      hist.builds?.length === 1 && hist.concepts.length === 6 && JSON.stringify(recentRolls(dir)) === JSON.stringify(["gallery-wall", "railway-enamel", "swiss-editorial", "ceramic-studio", "riso-flamingo"]),
      JSON.stringify(recentRolls(dir)));
    fs.rmSync(path.join(dir, ".design27"), { recursive: true, force: true });

    // 7. CLI: a devtool brief whose deal lands on the default is re-dealt; brief.json carries the full concept and the matching world.
    const job = ["brief", "--job", "Error tracking that keeps stack traces on your server", "--audience", "backend developers", "--category", "saas", "--seed", "eval1"];
    const r1 = run(cli, job, { cwd: dir });
    const file = path.join(dir, ".design27", "brief.json");
    const br = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
    const c = br?.concept;
    assert("Concept CLI: brief writes concept { metaphor, terms, carry, excluded, roll }, the world is the rolled pick, the receipt names the excluded default",
      r1.status === 0 && typeof c?.metaphor === "string" && c.terms?.length >= 3 && c.terms.length <= 6 && c.carry?.h1 && c.carry.sections?.length >= 3 &&
        typeof c.carry.cta === "string" && Array.isArray(c.carry.demoLabels) && c.excluded?.default && c.excluded?.opposite &&
        c.roll?.seed === "eval1" && c.roll.candidates.length === 7 && br.primary?.slug === c.roll.pick && !c.roll.excludedWorlds.includes(br.primary.slug) &&
        br.rootCss?.includes(br.primary.tokens.surfaceCanvas) && /excluded default "Terminal devtool hero"/.test(r1.stdout) &&
        fs.existsSync(path.join(dir, ".design27", "concept-prompt.md")),
      `exit ${r1.status} world ${br?.primary?.slug} pick ${c?.roll?.pick} ${r1.stderr.slice(0, 120)}`);

    // 8. A second roll in the same project avoids the first pick; --metaphor/--terms alone update the concept and keep the roll.
    const r2 = run(cli, [...job, "--yes"], { cwd: dir });
    const br2 = JSON.parse(fs.readFileSync(file, "utf8"));
    const up = run(cli, ["brief", "--metaphor", "The tracker is a pager slip that prints the failing line.", "--terms", "pager, slip, line"], { cwd: dir });
    const br3 = JSON.parse(fs.readFileSync(file, "utf8"));
    const badUp = run(cli, ["brief", "--metaphor", "One. Two."], { cwd: dir });
    assert("Concept CLI: a re-run avoids the last pick; an agent update sets metaphor, terms and carry and keeps the roll; a two-sentence metaphor exits 3",
      r2.status === 0 && br2.concept.roll.pick !== c?.roll?.pick && up.status === 0 && br3.concept.source === "agent" &&
        br3.concept.carry.h1 === "pager" && br3.concept.carry.sections.join() === "slip,line,pager" && JSON.stringify(br3.concept.roll) === JSON.stringify(br2.concept.roll) &&
        br3.primary.slug === br2.primary.slug && badUp.status === 3,
      `r2 ${r2.status} ${br2.concept.roll.pick} vs ${c?.roll?.pick} | up ${up.status} ${up.stderr.slice(0, 80)} | bad ${badUp.status}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
