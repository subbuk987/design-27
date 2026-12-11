/**
 * Design 27 `review`: store a version of a page, render 3 viewports, write a blind reviewer prompt (`review <page>`),
 * ingest the reviewer's JSON (`--score`), and restore the best-scoring version (`--best`). Never fetches.
 */
import fs from "node:fs";
import path from "node:path";
import { formatReceipt } from "../lib/receipt.mjs";
import { createVersion, parseScoreText, readLog, recordScore, restoreBest, reviewLine, runState } from "../lib/review.mjs";

export const meta = {
  verb: "review",
  family: "show",
  summary: "Fresh-eyes review loop: 3 renders, a blind reviewer's scores, keep the best version.",
  aliases: ["fresh eyes", "second opinion", "score the page", "keep the best", "rate the design", "blind review"],
};

const USAGE = `Usage: design27 review <page.html> [--deep]     store version v<n>, render 1440x900, 390x844, 1440x2600, write the reviewer prompt
       design27 review --score <answer.json> [--fresh] [--yes]   store the reviewer's scores on the latest version
       design27 review --best [--yes]                restore the highest-scoring version over the page (ties: the latest)
  --deep runs 2 fix cycles (3 versions) instead of 1 (2 versions). --fresh says a fresh subagent wrote the answer.`;

/** Render with the checker's CDP module; its snapshots are viewport shots named <base>-<w>x<h>.png. */
async function cdpRender({ htmlFile, shotsDir, viewports }) {
  const { auditHtmlWithCdp, findChromeBinary } = await import("../lib/chrome-cdp.mjs");
  if (!findChromeBinary()) throw new Error("no Chrome found (run design27 doctor)");
  const results = await auditHtmlWithCdp({ htmlFiles: [htmlFile], viewports, snapshotsDir: shotsDir });
  return results.filter((r) => r.snapshotPath && fs.existsSync(r.snapshotPath))
    .map((r) => ({ file: r.snapshotPath, width: r.viewport.width, height: r.viewport.height }));
}

const fail = (errors) => { console.error(`Design 27 review: ${errors.join("; ")}`); return 1; };

export async function run(args, { render = cdpRender, cwd = process.cwd() } = {}) {
  if (args.includes("--help") || args.includes("-h")) { console.log(USAGE); return 0; }
  const yes = args.includes("--yes");

  if (args.includes("--score")) {
    const file = args[args.indexOf("--score") + 1];
    if (!file || file.startsWith("--")) { console.error(USAGE); return 3; }
    let text;
    try { text = fs.readFileSync(path.resolve(cwd, file), "utf8"); } catch { return fail([`cannot read ${file}`]); }
    const res = recordScore({ cwd, answer: parseScoreText(text), fresh: args.includes("--fresh"), yes });
    if (!res.ok) return fail(res.errors);
    const { entry, log } = res;
    const { done } = runState(log.versions, entry);
    console.log(`v${entry.v}: ${entry.score.total}/15. Worst:\n${entry.score.worst.map((w, i) => `  ${i + 1}. ${w}`).join("\n")}`);
    console.log(formatReceipt({
      made: [`.design27/review/v${entry.v}/score.json`],
      checks: [reviewLine(log.versions, entry.page)],
      next: done ? "/design27 review --best" : `fix the 3 worst, then /design27 review ${entry.page}`,
    }));
    return 0;
  }

  if (args.includes("--best")) {
    const res = restoreBest({ cwd, yes });
    if (!res.ok) return fail(res.errors);
    console.log(res.written.length ? `Restored v${res.best.v} (${res.best.score.total}/15) over ${res.best.folder}.` : `v${res.best.v} (${res.best.score.total}/15) is already the page; nothing to restore.`);
    console.log(formatReceipt({
      made: res.written,
      checks: [reviewLine(res.log.versions, res.best.page)],
      next: `/design27 check ${res.best.page}`,
    }));
    return 0;
  }

  const page = args.find((a) => !a.startsWith("--"));
  if (!page) { console.error(USAGE); return 3; }
  console.log(`Writing .design27/review/v${readLog(cwd).versions.reduce((n, e) => Math.max(n, e.v), 0) + 1}/: a copy of ${path.dirname(page)}/, 3 screenshots and reviewer-prompt.md.`);
  let res;
  try {
    res = await createVersion({ cwd, page, deep: args.includes("--deep"), render });
  } catch (err) {
    if (err?.name === "ScopeError" || err?.name === "ExistsError") throw err;
    return fail([err.message]);
  }
  const { entry } = res;
  const vrel = `.design27/review/v${entry.v}`;
  if (entry.renderError) console.log(`Render did not run (${entry.renderError}). The review is unverified.`);
  console.log(formatReceipt({
    made: [`${vrel}/page/ (${entry.files} files)`, ...entry.shots, `${vrel}/reviewer-prompt.md`],
    checks: [reviewLine(readLog(cwd).versions, entry.page)],
    next: `give ${vrel}/reviewer-prompt.md to a FRESH subagent, save its JSON, then /design27 review --score <answer.json> --fresh`,
  }));
  return 0;
}
