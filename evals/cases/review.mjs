import fs from "node:fs";
import path from "node:path";

// The review loop: blind prompt, validated scores, keep-best (Review Focus 4), edit guard, cycles, honest receipt.
// Renders are stubbed so the case never needs Chrome; the CDP path is smoke-tested by hand at the gate.
export default async function ({ assert, tmp, run, cli, root }) {
  const lib = await import("../../scripts/lib/review.mjs");
  const stub = async ({ shotsDir, viewports }) => {
    fs.mkdirSync(shotsDir, { recursive: true });
    return viewports.map((vp) => {
      const file = path.join(shotsDir, `index-${vp.width}x${vp.height}.png`);
      fs.writeFileSync(file, "png");
      return { file, width: vp.width, height: vp.height };
    });
  };
  const noChrome = async () => { throw new Error("no Chrome found"); };
  const answer = (idea, extra = {}) => JSON.stringify({ idea, legibility: 4, finish: 4, aiTells: 1, worst: ["1440 hero: gap below the stats -> halve it", "390 nav: links wrap -> move them to a menu", "demo: label wraps -> shorten it"], ...extra });
  const proj = tmp("d27-eval-review-");
  const page = path.join(proj, "site", "index.html");
  const brief = { concept: { metaphor: "a lighthouse keeper's logbook", terms: ["beacon"] }, rationale: "We chose amber because the builder likes it." };
  const score = (file, body, flags = ["--fresh"]) => { fs.writeFileSync(path.join(proj, file), body); return run(cli, ["review", "--score", file, ...flags], { cwd: proj }); };
  const version = (html, deep = false, render = stub) => { fs.writeFileSync(page, html); return lib.createVersion({ cwd: proj, page: "site/index.html", deep, render }); };
  try {
    fs.mkdirSync(path.join(proj, "site"), { recursive: true });
    fs.mkdirSync(path.join(proj, ".design27"), { recursive: true });
    fs.writeFileSync(path.join(proj, ".design27", "brief.json"), JSON.stringify(brief));
    fs.writeFileSync(path.join(proj, "site", ".env"), "SECRET=1");

    // Blind prompt. Fail fixture: a prompt that leaks the brief. Pass fixture: the shipped prompt.
    const v1 = await version("<html><body>v1</body></html>", true);
    const prompt = fs.readFileSync(v1.promptFile, "utf8");
    const blind = (p) => !p.includes(brief.concept.metaphor) && !p.includes(brief.rationale) && !/brief\.json/.test(p)
      && ["idea", "legibility", "finish", "aiTells", "worst"].every((k) => p.includes(`"${k}"`)) && /1440x900/.test(p) && /390x844/.test(p) && /1440x2600/.test(p);
    const leaky = `${prompt}\nContext: ${brief.concept.metaphor}`;
    assert("Review: the reviewer prompt is blind (no brief, concept or rationale), names 3 shots and asks for the JSON shape; a leaky prompt is caught",
      blind(prompt) && !blind(leaky), `blind=${blind(prompt)} leakyCaught=${!blind(leaky)}`);

    assert("Review: the page folder is copied without dot files (.env stays out of .design27/review)",
      fs.existsSync(path.join(v1.dir, "page", "index.html")) && !fs.existsSync(path.join(v1.dir, "page", ".env")), fs.readdirSync(path.join(v1.dir, "page")).join(","));

    // Score validation. Fail fixture: out-of-range idea and 2 fixes. Pass fixture: a full answer.
    const bad = score("bad.json", answer(6, { worst: ["a", "b"] }));
    const afterBad = lib.readLog(proj).versions[0].score;
    const good = score("a1.json", "```json\n" + answer(3) + "\n```");
    const stored = lib.readLog(proj).versions[0].score;
    assert("Review --score: a bad answer exits 1 and stores nothing; a fenced good answer stores total = idea + legibility + finish - aiTells",
      bad.status === 1 && afterBad === null && good.status === 0 && stored?.total === 10 && fs.existsSync(path.join(v1.dir, "score.json")),
      `bad exit ${bad.status} ${bad.stderr.slice(0, 80)} | good exit ${good.status} total=${stored?.total}`);
    assert("Review --deep: after v1 of a 2-cycle run, next says fix and review again, not --best",
      /fix the 3 worst/.test(good.stdout) && !/--best/.test(good.stdout), good.stdout.split("\n").slice(-1)[0]);

    // Review Focus 4: v2 scores highest, v3 (the last cycle) scores lower; --best restores v2.
    const v2 = await version("<html><body>v2 best</body></html>");
    const s2 = score("a2.json", answer(5));
    const v3 = await version("<html><body>v3 worse</body></html>");
    const s3 = score("a3.json", answer(2));
    const best = run(cli, ["review", "--best"], { cwd: proj });
    assert("Review Focus 4: --best restores the highest-scoring version (v2 = 12) even though the last cycle (v3 = 9) scored lower",
      s2.status === 0 && s3.status === 0 && /--best/.test(s3.stdout) && best.status === 0 && fs.readFileSync(page, "utf8").includes("v2 best") && /v2=12\/15 \(i5 l4 f4 t1\) best/.test(best.stdout) && /~\d+\.\dk tokens/.test(best.stdout),
      `v2=${v2.entry.v} v3=${v3.entry.v} | best exit ${best.status} | page=${fs.readFileSync(page, "utf8")} | ${best.stdout.split("\n").find((l) => l.startsWith("checks")) || best.stderr.slice(0, 120)}`);

    const same = { score: { total: 12 } };
    const tieA = { v: 1, ...same }, tieB = { v: 2, ...same };
    assert("Review: a tie goes to the later version; unscored versions never win",
      lib.pickBest([tieA, tieB, { v: 3, score: null }]) === tieB && lib.pickBest([{ v: 1, score: null }]) === null);

    // Edit guard. Fail fixture: an unstored edit blocks --best. Pass fixture: --yes restores.
    const v4 = await version("<html><body>v4</body></html>");
    score("a4.json", answer(1));
    fs.writeFileSync(page, "<html><body>unsaved edit</body></html>");
    const guarded = run(cli, ["review", "--best"], { cwd: proj });
    const keptEdit = fs.readFileSync(page, "utf8").includes("unsaved edit");
    const forced = run(cli, ["review", "--best", "--yes"], { cwd: proj });
    assert("Review --best: an edit made after the last version is refused without --yes and kept; --yes restores the best (v4 run: v4)",
      guarded.status === 1 && keptEdit && /--yes/.test(guarded.stderr) && forced.status === 0 && fs.readFileSync(page, "utf8").includes("v4"),
      `v4=${v4.entry.v} guarded exit ${guarded.status} kept=${keptEdit} | forced exit ${forced.status}`);

    // Honest receipt. Fail fixtures: no --fresh, or no render. Pass fixture: fresh + rendered (Focus 4 run above).
    const unfresh = score("a4b.json", answer(2), ["--yes"]);
    await version("<html><body>v5</body></html>", false, noChrome);
    const noRender = score("a5.json", answer(4));
    assert("Review receipt: a score without --fresh, or a version with no render, says unverified; a fresh rendered run says verified",
      /\| unverified/.test(unfresh.stdout) && /\| unverified/.test(noRender.stdout) && /verified \(fresh reviewer\)/.test(s3.stdout),
      `unfresh=${/\| unverified/.test(unfresh.stdout)} noRender=${/\| unverified/.test(noRender.stdout)} fresh=${/verified \(fresh/.test(s3.stdout)}`);

    const doc = fs.readFileSync(path.join(root, "commands", "review.md"), "utf8");
    assert("Review doc: tells the agent to use a FRESH subagent, to mark review: unverified when it cannot, and documents --deep as 2 cycles",
      /FRESH subagent/.test(doc) && /review: unverified/.test(doc) && /--deep.{0,40}2 fix cycles/.test(doc));
  } finally {
    fs.rmSync(proj, { recursive: true, force: true });
  }
}
