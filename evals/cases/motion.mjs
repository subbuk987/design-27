import fs from "node:fs";
import path from "node:path";

const REFINE = ["polish", "bolder", "quieter", "simplify", "recolor", "typeset", "animate", "adapt", "harden"];

/** Minimal front matter reader for the commands/README.md contract (one key per line, [a, b] lists). */
function frontMatter(text) {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!m) return null;
  const out = {};
  for (const line of m[1].split("\n")) {
    const kv = /^([a-z]+):\s*(.*)$/.exec(line);
    if (!kv) continue;
    const v = kv[2].trim();
    out[kv[1]] = v.startsWith("[") && v.endsWith("]") ? v.slice(1, -1).split(",").map((s) => s.trim()).filter(Boolean) : v;
  }
  return out;
}

export default async function ({ assert, tmp, run, cli, root, safeJson }) {
  const { buildMotion, lintMotion, CHARACTERS } = await import("../../scripts/lib/motion.mjs");
  const fxm = (n) => path.join(root, "evals", "fixtures", "motion", n);

  // Generator: every character passes its own lint, keeps exit <= 0.85x enter, and ships a real reduced twin.
  const bad = [];
  for (const character of Object.keys(CHARACTERS)) {
    const { tokens, css } = buildMotion({ character });
    const lint = lintMotion(css);
    if (lint.length) bad.push(`${character}: ${lint.map((f) => f.rule).join(",")}`);
    for (const scope of [tokens.motion.duration, tokens.motion.reduced.duration]) {
      for (const [tier, d] of Object.entries(scope)) {
        const enter = d.enter.$value.value, exit = d.exit.$value.value;
        if (!(exit <= enter * 0.85) || enter % 50 || exit % 50 || exit < 50 || enter > 500) bad.push(`${character} ${tier} ${enter}/${exit}`);
      }
    }
    const reduce = /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/.exec(css)?.[1] || "";
    const durs = [...reduce.matchAll(/--d27-dur-[a-z-]+: (\d+)ms/g)].map((m) => Number(m[1]));
    if (!reduce || !/--d27-shift: 0px/.test(reduce) || !/--d27-scale-from: 1;/.test(reduce) || !durs.length || durs.some((d) => d > 150))
      bad.push(`${character}: reduced twin does not turn moves into fades <= 150ms`);
    if (/0?\.0+1m?s/.test(css)) bad.push(`${character}: 0.01ms hack`);
    if (!/no-preference[\s\S]*@supports \(\(animation-timeline: view\(\)\)/.test(css)) bad.push(`${character}: scroll reveal not gated`);
  }
  assert("Motion: calm/lively/snappy pass own lint, exit <= 0.85x enter, reduced twin = fades <= 150ms, no 0.01ms hack",
    bad.length === 0, bad.join(" | ") || "3 characters clean");

  // Lint fixtures: each rule has a failing fixture; one passing fixture is clean.
  const lintFile = (f) => {
    const r = run(cli, ["motion", "--lint", fxm(f), "--json"]);
    return { status: r.status, rules: new Set((safeJson(r.stdout)?.findings || []).map((x) => x.rule)) };
  };
  const pass = lintFile("pass.css");
  const cases = [
    ["no-reduce.css", "M1", 2],
    ["flash.css", "M3", 2],
    ["hack.css", "M13", 0],
    ["slow-exit.css", "M5", 0],
    ["slow-exit.css", "M6", 0],
    ["layout-keyframes.css", "M11", 0],
    ["layout-keyframes.css", "M4", 0],
  ].map(([f, rule, code]) => { const r = lintFile(f); return { f, rule, ok: r.rules.has(rule) && r.status === code }; });
  assert("Motion lint: pass fixture clean (exit 0); M1/M3 fail hard (exit 2); M4/M5/M6/M11/M13 flagged as defaults",
    pass.status === 0 && pass.rules.size === 0 && cases.every((c) => c.ok),
    `pass=${pass.status}/${[...pass.rules]} ${cases.filter((c) => !c.ok).map((c) => `${c.f}:${c.rule}`).join(" ")}`);

  // Command: writes tokens + css, no-op on rerun, refuses a different character without --yes.
  const dir = tmp("d27-eval-motion-");
  try {
    const first = run(cli, ["motion", "lively"], { cwd: dir });
    const again = run(cli, ["motion", "lively"], { cwd: dir });
    const other = run(cli, ["motion", "snappy"], { cwd: dir });
    const forced = run(cli, ["motion", "snappy", "--yes"], { cwd: dir });
    const usage = run(cli, ["motion", "wobbly"], { cwd: dir });
    const tok = safeJson(fs.readFileSync(path.join(dir, ".design27", "tokens", "motion.tokens.json"), "utf8"));
    const receipt = first.stdout.trim().split("\n").slice(-3);
    assert("Motion command: writes tokens + motion.css with a 3-line receipt, no-op rerun, --yes guard, usage exit 3",
      first.status === 0 && /^made: .*motion\.tokens\.json.*motion\.css/.test(receipt[0]) && /^next: /.test(receipt[2]) &&
        again.status === 0 && /unchanged/.test(again.stdout) &&
        other.status === 1 && /--yes/.test(other.stderr) && forced.status === 0 &&
        tok?.motion?.character?.$value === "snappy" && fs.existsSync(path.join(dir, ".design27", "motion.css")) && usage.status === 3,
      `first=${first.status} again=${again.status} other=${other.status} forced=${forced.status} usage=${usage.status} char=${tok?.motion?.character?.$value}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  // Command files: valid front matter, >= 5 aliases; Refine files keep identity and end by running check.
  const problems = [];
  for (const verb of ["motion", ...REFINE]) {
    const file = path.join(root, "commands", `${verb}.md`);
    if (!fs.existsSync(file)) { problems.push(`${verb}: missing`); continue; }
    const text = fs.readFileSync(file, "utf8");
    const fm = frontMatter(text);
    const family = verb === "motion" ? "make" : "refine";
    if (!fm) { problems.push(`${verb}: no front matter`); continue; }
    if (fm.verb !== verb || fm.family !== family || !fm.summary || !Array.isArray(fm.writes) || !fm.network) problems.push(`${verb}: bad fields`);
    if (!Array.isArray(fm.aliases) || new Set(fm.aliases).size < 5) problems.push(`${verb}: < 5 aliases`);
    if (family === "refine") {
      const steps = text.split("## Steps")[1]?.split("##")[0] || "";
      const lastStep = steps.trim().split("\n").filter((l) => /^\d+\./.test(l)).pop() || "";
      if (!/## Keep identity/.test(text) || !/Ask before you add/.test(text)) problems.push(`${verb}: no keep-identity rule`);
      if (!/\/design27 check/.test(lastStep)) problems.push(`${verb}: last step does not run check`);
      if (fm.network !== "none") problems.push(`${verb}: refine must not use the network`);
    }
  }
  assert("Command files: motion + 9 Refine verbs have valid front matter, >= 5 aliases, keep identity, end by running check",
    problems.length === 0, problems.join(" | ") || "10 files ok");
}
