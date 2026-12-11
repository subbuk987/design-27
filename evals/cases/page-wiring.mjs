import fs from "node:fs";
import path from "node:path";

// `page` must wire the figure the project generated, even when the brief's words would pick a different one.
export default async function ({ assert, tmp, run, cli }) {
  const proj = tmp("d27-eval-wire-");
  try {
    const fig = run(cli, ["figure", "seismograph"], { cwd: proj });
    run(cli, ["brief", "--job", "track budgets", "--audience", "finance teams", "--category", "saas", "--tone", "calm"], { cwd: proj });
    const page = run(cli, ["page", "--name", "Ledgerly"], { cwd: proj });
    const html = fs.existsSync(path.join(proj, "index.html")) ? fs.readFileSync(path.join(proj, "index.html"), "utf8") : "";
    const notWired = (page.stdout.match(/not wired yet: ([^\n,;]*(?:, [^\n,;]*)*)/) || [, ""])[1];
    assert("Page Wiring: page uses the figure the project generated (seismograph), not a re-pick from the brief",
      fig.status === 0 && page.status === 0 && /seismograph/.test(html) && !/figure/.test(notWired),
      `figure exit ${fig.status} | page exit ${page.status} | wired=${/seismograph/.test(html)} | not wired: ${notWired || "none"}`);
  } finally {
    fs.rmSync(proj, { recursive: true, force: true });
  }
}
