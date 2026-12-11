import fs from "node:fs";
import path from "node:path";

// A pitch brief: each of the 3 directions gets its own figure (rankFigures), labelled by concept, and `pick` carries it.
export default async function ({ assert, tmp, run, cli, safeJson }) {
  const { rankFigures, getFigure, listFigures } = await import("../../scripts/lib/figure.mjs");
  const { writeVariants } = await import("../../scripts/lib/gallery.mjs");
  const { genesDiffer, pickGenomes } = await import("../../scripts/lib/skeleton.mjs");
  const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "");

  /** The property under test, read only from what is on disk. Returns "" when it holds, else the reason. */
  function why(proj) {
    const vdir = path.join(proj, ".design27", "variants");
    const saved = safeJson(read(path.join(vdir, "variants.json")) || "null");
    const figs = saved?.figures || [];
    if (figs.length !== 3 || new Set(figs).size !== 3) return `figures ${JSON.stringify(figs)}`;
    const gallery = read(path.join(vdir, "index.html"));
    for (const [i, name] of figs.entries()) {
      const page = read(path.join(vdir, `v${i + 1}`, "index.html"));
      if (!page.includes(`data-d27-figure="${name}"`)) return `v${i + 1} does not wire ${name}`;
      if (!/<svg[^>]*data-d27-figure/.test(read(path.join(vdir, "assets", "figures", `${name}.svg`)))) return `no svg for ${name}`;
      const concept = getFigure(name)?.concept.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
      if (!concept || !gallery.includes(concept)) return `gallery has no concept for ${name}`;
    }
    const g = saved.genomes;
    if (Math.min(genesDiffer(g[0], g[1]), genesDiffer(g[0], g[2]), genesDiffer(g[1], g[2])) < 2) return "genomes differ in < 2 genes";
    return "";
  }

  const bad = tmp("d27-eval-varfig-bad-");
  const good = tmp("d27-eval-varfig-good-");
  try {
    // Failing fixture: the old shape, one figure shared by all 3 directions.
    writeVariants(bad, { brief: { category: "saas" }, tokens: {}, genomes: pickGenomes({ seed: "f", count: 3 }), figure: "gauge", seed: "f" });
    const badWhy = why(bad);

    run(cli, ["palette", "--seed", "1"], { cwd: good });
    run(cli, ["brief", "--job", "track budgets", "--audience", "finance teams", "--category", "saas", "--tone", "calm"], { cwd: good });
    const v = run(cli, ["variants", "--seed", "vf"], { cwd: good });
    const goodWhy = why(good);
    const saved = safeJson(read(path.join(good, ".design27", "variants", "variants.json")) || "null");
    const brief = safeJson(read(path.join(good, ".design27", "brief.json")) || "null") || {};
    const ranked = rankFigures(brief, 3);
    const pick = run(cli, ["variants", "pick", "2", "--out", "picked.html"], { cwd: good });
    const picked = read(path.join(good, "picked.html"));
    const want = saved?.figures?.[1];
    const carried = !!want && picked.includes(`data-d27-figure="${want}"`) && fs.existsSync(path.join(good, "design27", "figures", `${want}.svg`));
    const all = listFigures().length, rankOk = all > 0 && new Set(rankFigures({}, all)).size === all && JSON.stringify(saved?.figures) === JSON.stringify(ranked);

    assert("Variants Figures: a pitch brief gets 3 different figures (rankFigures), labelled by concept; pick 2 carries its figure; shared-figure fixture fails",
      badWhy !== "" && v.status === 0 && goodWhy === "" && rankOk && pick.status === 0 && carried,
      `bad: ${badWhy || "PASSED (should fail)"} | good: ${goodWhy || "ok"} | ranked ${ranked.join(",")} saved ${saved?.figures?.join(",")} | pick ${pick.status} carried=${carried} ${v.stderr.slice(0, 100)}`);
  } finally {
    fs.rmSync(bad, { recursive: true, force: true });
    fs.rmSync(good, { recursive: true, force: true });
  }
}
