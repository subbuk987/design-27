import path from "node:path";

// Row 1.7 modern-CSS lints (research: modern_web_features.md failure modes). color-scheme on body is the existing color-scheme-on-root rule.
export default async function ({ assert, checkJson, fx, ruleSet }) {
  const lg = (n) => fx(path.join("layout-gates", n));
  const lints = [
    ["allow-discrete-in-shorthand", lg("fail-allow-discrete.css"), "HARD"],
    ["animation-timeline-before-shorthand", lg("fail-animation-timeline.css"), "HARD"],
    ["content-visibility-needs-intrinsic-size", lg("fail-content-visibility.css"), "SOFT"],
    ["duplicate-view-transition-name", lg("fail-duplicate-vt-name.html"), "HARD"],
    ["color-scheme-on-root", fx(path.join("v6", "fail-color-scheme-body.css")), "SOFT"],
  ];
  const pass = await checkJson([lg("pass-modern.css"), "--strict", "--quick"]);
  assert("Modern CSS: near-miss sheet (separate transition-behavior, timeline after shorthand in @supports, intrinsic size, unique names, color-scheme on :root) is clean in --strict",
    pass.code === 0 && pass.json?.findings?.length === 0, `exit ${pass.code} [${[...ruleSet(pass.json)]}]`);
  for (const [rule, file, tier] of lints) {
    const r = await checkJson([file, "--quick"]);
    const got = (r.json?.findings || []).find((f) => f.rule === rule)?.tier;
    assert(`Modern CSS lint ${rule} (${tier}): failing fixture flagged, exit ${tier === "HARD" ? 2 : 0}`,
      got === tier && r.code === (tier === "HARD" ? 2 : 0) && !ruleSet(pass.json).has(rule), `${path.basename(file)}: exit ${r.code} [${[...ruleSet(r.json)]}]`);
  }
}
