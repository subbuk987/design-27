import fs from "node:fs";

// The demo hero's state switches must be >= 24x24 CSS px targets (WCAG 2.5.8), not 13x13 native radios.
export default async function ({ assert, tmp, run, cli, canRender, safeJson }) {
  if (!canRender) return assert("Demo targets (skipped: no headless Chrome)", true);
  const proj = tmp("d27-eval-demotarget-");
  try {
    run(cli, ["brief", "--surface", "pitch", "--category", "saas", "--job", "watch river levels", "--metaphor", "A river gauge for every service", "--terms", "gauge,crest,levee"], { cwd: proj });
    run(cli, ["palette", "--seed", "1"], { cwd: proj });
    run(cli, ["figure", "--kind", "demo"], { cwd: proj });
    run(cli, ["page", "--name", "Gaugely"], { cwd: proj });
    const r = run(cli, ["check", "index.html", "--full", "--json", "--no-cache"], { cwd: proj });
    const small = (safeJson(r.stdout)?.findings || []).filter((f) => f.rule === "render-target-size");
    assert("Demo Hero: state switches are >= 24px targets at 390 and 1440 (no render-target-size on the demo)",
      fs.existsSync(`${proj}/index.html`) && small.length === 0, small.map((f) => f.message).join(" | ").slice(0, 200) || "none");
  } finally {
    fs.rmSync(proj, { recursive: true, force: true });
  }
}
