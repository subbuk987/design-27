import fs from "node:fs";
import path from "node:path";

// Visible placeholder copy is HARD; skeleton `d27:write` slots are SOFT; comments, code, attributes and plain prose stay clean.
export default async function ({ assert, checkJson, ruleSet, fx, tmp, run, cli }) {
  const hits = (j, rule, tier) => (j?.findings || []).filter((f) => f.rule === rule && f.tier === tier).length;
  const fail = await checkJson([fx("placeholders/fail.html"), "--quick"]);
  const pass = await checkJson([fx("placeholders/pass.html"), "--quick", "--strict"]);
  assert("Placeholders: 7 visible placeholders HARD + 1 unfilled slot SOFT (exit 2); near-miss page (comments, code, pre, attributes, prose) clean in --strict",
    fail.code === 2 && hits(fail.json, "no-visible-placeholder", "HARD") === 7 && hits(fail.json, "unfilled-slot", "SOFT") === 1 &&
      pass.code === 0 && pass.json?.findings?.length === 0,
    `fail exit ${fail.code} hard=${hits(fail.json, "no-visible-placeholder", "HARD")} slots=${hits(fail.json, "unfilled-slot", "SOFT")} | pass exit ${pass.code} [${[...ruleSet(pass.json)]}]`);

  const proj = tmp("d27-eval-slots-");
  try {
    const page = run(cli, ["page", "--name", "Acme", "--seed", "p1"], { cwd: proj });
    const out = path.join(proj, "index.html");
    const slots = fs.existsSync(out) ? (fs.readFileSync(out, "utf8").match(/<!-- d27:write /g) || []).length : -1;
    const r = await checkJson([out, "--quick"]);
    assert("Placeholders: the page skeleton runs through check (exit 0), one unfilled-slot SOFT per d27:write slot, no placeholder HARD",
      page.status === 0 && r.code === 0 && slots > 0 && hits(r.json, "unfilled-slot", "SOFT") === slots && !ruleSet(r.json).has("no-visible-placeholder"),
      `page exit ${page.status} | check exit ${r.code} | slots ${slots} findings ${hits(r.json, "unfilled-slot", "SOFT")} [${[...ruleSet(r.json)]}]`);
  } finally {
    fs.rmSync(proj, { recursive: true, force: true });
  }
}
