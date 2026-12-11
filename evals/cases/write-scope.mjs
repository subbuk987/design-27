import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Commands write inside the project only: an --out path that escapes the current folder is refused.
export default async function ({ assert, tmp, run, cli, fx }) {
  const proj = tmp("d27-eval-scope-");
  const outside = path.join(os.tmpdir(), `d27-escape-${process.pid}.json`);
  fs.rmSync(outside, { force: true });
  fs.rmSync(path.join(os.tmpdir(), "escape.json"), { force: true });
  try {
    fs.copyFileSync(fx("design27-saas.html"), path.join(proj, "index.html"));
    const esc = run(cli, ["extract", "index.html", "--out", outside], { cwd: proj });
    const up = run(cli, ["extract", "index.html", "--out", "../escape.json"], { cwd: proj });
    const ok = run(cli, ["extract", "index.html", "--out", "tokens/out.json"], { cwd: proj });
    fs.symlinkSync(os.tmpdir(), path.join(proj, "link"));
    const viaLink = run(cli, ["extract", "index.html", "--out", "link/escape.json"], { cwd: proj });
    run(cli, ["palette", "--seed", "1"], { cwd: proj });
    const others = [["export", "css", "--out", outside], ["page", "--out", outside], ["variants"], ["variants", "pick", "1", "--out", outside], ["brief", "--job", "x", "--out", outside]].map((a) => run(cli, a, { cwd: proj }));
    const othersRefused = others.filter((_, i) => i !== 2).every((r) => r.status !== 0 && /outside the project/.test(r.stderr)) && !fs.existsSync(outside);
    assert("Write Scope: extract --out outside the project is refused (absolute, ../, symlinked folder; extract, export, page, variants, brief) with a clean message; inside is written",
      esc.status !== 0 && !fs.existsSync(outside) && up.status !== 0 && !fs.existsSync(path.join(path.dirname(proj), "escape.json")) &&
        ok.status === 0 && fs.existsSync(path.join(proj, "tokens", "out.json")) &&
        viaLink.status !== 0 && !fs.existsSync(path.join(os.tmpdir(), "escape.json")) && othersRefused && !/at \w+ \(/.test(esc.stderr),
      `refused=${othersRefused} outsideExists=${fs.existsSync(outside)} msgs=${others.map((r) => (/outside the project/.test(r.stderr) ? "y" : "n")).join("")} others=${others.map((r) => r.status).join(",")} link exit ${viaLink.status} | abs exit ${esc.status} | up exit ${up.status} | inside exit ${ok.status} ${ok.stderr.slice(0, 100)}`);
  } finally {
    fs.rmSync(proj, { recursive: true, force: true });
    fs.rmSync(outside, { force: true });
  }
}
