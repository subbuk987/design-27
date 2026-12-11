import fs from "node:fs";
import path from "node:path";

// Task 10: research §6 static lints, DTCG token gate, --d27-* aliases, advisory first-impression numbers, §5.8 grading pass.
export default async function ({ assert, checkJson, run, tmp, fx, root, canRender, ruleSet, safeJson, checker }) {
  const v6 = (n) => fx(path.join("v6", n));
  const tierOf = (json, rule) => (json?.findings || []).find((f) => f.rule === rule)?.tier;

  const lints = [
    ["vw-only-font-size", "fail-vw-only-font-size.html", "HARD"],
    ["no-outline-none", "fail-outline-none.css", "HARD"],
    ["no-px-font-size", "fail-px-font-size.css", "SOFT"],
    ["font-clamp-ratio", "fail-font-clamp-ratio.html", "SOFT"],
    ["no-lazy-lcp-image", "fail-lazy-lcp-image.html", "SOFT"],
    ["max-two-fetchpriority-high", "fail-fetchpriority-high.html", "SOFT"],
    ["srcset-needs-sizes", "fail-srcset-sizes.html", "SOFT"],
    ["img-needs-dimensions", "fail-img-dimensions.html", "SOFT"],
    ["color-scheme-on-root", "fail-color-scheme-body.css", "SOFT"],
    ["no-role-dialog-on-dialog", "fail-role-dialog.html", "SOFT"],
  ];
  const pass = await checkJson([v6("pass-all.html"), "--strict"]);
  const passQuick = await checkJson([v6("pass-all.html"), "--strict", "--quick"]);
  assert("v6 Lints: near-miss page (rem clamp 2.3x, 2 high-priority images, sizes, aspect-ratio, :focus-visible, color-scheme on :root, print px) is clean in --strict",
    pass.code === 0 && pass.json?.findings?.length === 0 && passQuick.code === 0 && passQuick.json?.findings?.length === 0,
    `full exit ${pass.code} [${[...ruleSet(pass.json)]}] | quick exit ${passQuick.code} [${[...ruleSet(passQuick.json)]}]`);
  for (const [rule, file, tier] of lints) {
    const r = await checkJson([v6(file)]);
    const got = tierOf(r.json, rule);
    assert(`v6 Lint ${rule} (${tier}): failing fixture flagged, exit ${tier === "HARD" ? 2 : 0}`,
      got === tier && r.code === (tier === "HARD" ? 2 : 0) && !ruleSet(pass.json).has(rule),
      `${file}: exit ${r.code}, rules [${[...ruleSet(r.json)]}]`);
  }

  // DTCG tokens from .design27/tokens (cwd-based, like the default brief).
  const inDir = (d) => safeJson(run(checker, ["index.html", "--json", "--no-cache", "--strict"], { cwd: v6(d) }).stdout);
  const dp = inDir("dtcg-pass"), df = inDir("dtcg-fail");
  const dfHits = (df?.findings || []).filter((f) => f.rule === "wcag-contrast-fail" && f.tier === "HARD" && /DTCG color\.light\.muted on color\.light\.(bg|surface|raised)/.test(f.message));
  assert("DTCG Gate: .design27/tokens pairs checked (alias, srgb object, light+dark); failing muted pair is HARD",
    dp?.passed === true && dp?.findings?.length === 0 && df?.passed === false && dfHits.length === 3,
    `pass findings ${dp?.findings?.length} | fail hits ${dfHits.length}: ${dfHits[0]?.message || JSON.stringify(df?.findings?.map((f) => f.rule))}`);

  const dir = tmp("d27-eval-v6-");
  try {
    fs.mkdirSync(path.join(dir, ".design27", "tokens"), { recursive: true });
    fs.writeFileSync(path.join(dir, ".design27", "tokens", "color.tokens.json"), "{ not json");
    fs.writeFileSync(path.join(dir, "index.html"), fs.readFileSync(v6("dtcg-pass/index.html")));
    const bad = safeJson(run(checker, ["index.html", "--json", "--no-cache"], { cwd: dir }).stdout);
    assert("DTCG Gate: unreadable tokens file is reported (SOFT dtcg-tokens-invalid), never a crash",
      bad?.passed === true && tierOf(bad, "dtcg-tokens-invalid") === "SOFT", JSON.stringify(bad?.findings?.map((f) => f.rule)));

    const v5 = path.join(dir, "v5.html");
    fs.writeFileSync(v5, '<!doctype html><html lang="en"><head><style>:root{--surface-canvas:#ffffff;--ink-primary:#aaaaaa}</style></head><body><p>Tide table.</p></body></html>');
    const old = await checkJson([v5]);
    const alias = await checkJson([v6("fail-d27-alias-contrast.html")]);
    const msg = (j) => (j?.findings || []).find((f) => f.rule === "wcag-contrast-fail")?.message || "";
    assert("Token Contract: v5 4-token names still gate, and palette --d27-text/--d27-bg names gate too",
      old.code === 2 && /--ink-primary .* on --surface-canvas/.test(msg(old.json)) && alias.code === 2 && /--d27-text .* on --d27-bg/.test(msg(alias.json)),
      `v5: ${msg(old.json)} | d27: ${msg(alias.json)}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  const { colourfulness } = await import("../../scripts/lib/color-math.mjs");
  const px = (n, rgb) => Uint8Array.from({ length: n * 4 }, (_, i) => (i % 4 === 3 ? 255 : rgb[(Math.floor(i / 4) % rgb.length)][i % 4]));
  const grey = colourfulness(px(100, [[120, 120, 120], [240, 240, 240]]));
  const loud = colourfulness(px(100, [[255, 0, 0], [0, 0, 255], [0, 200, 0]]));
  assert("Colourfulness (Hasler-Susstrunk M): greyscale is 0, saturated mix is high", grey === 0 && loud > 80, `grey=${grey} loud=${loud.toFixed(1)}`);

  if (canRender) {
    const full = safeJson(run(checker, [v6("pass-all.html"), "--full", "--json", "--no-cache"]).stdout);
    const fi = full?.renderAudit?.firstImpression || [];
    assert("Render: advisory first-impression numbers (bytes/px, colourfulness) at 1440x900, never a gate",
      fi.length === 1 && fi[0].viewport === "1440x900" && fi[0].bytesPerPixel > 0 && fi[0].advisory === true && full?.hardFails === 0 && full?.renderAudit?.snapshotsDir === null,
      JSON.stringify(fi));
  } else {
    assert("Render first-impression numbers (skipped: no headless Chrome)", true);
  }

  const doc = fs.readFileSync(path.join(root, "docs", "research", "pillars-research.md"), "utf8");
  const grade = (id) => doc.match(new RegExp(`^\\| ${id} \\|.*\\| ([^|]+) \\|[^|]*\\|$`, "m"))?.[1]?.trim() || "";
  assert("Grading Pass (spec 5.8): single-study and dark-first rules are B; rater/field rules advisory; judgement rules are prompts",
    /### 1\.1 Grading pass/.test(doc) && /^B/.test(grade("C12")) && /^B/.test(grade("C13")) && /advisory/.test(grade("N2")) && /advisory/.test(grade("A7")) &&
      /review prompt/.test(grade("A4")) && /heuristic/.test(grade("A16")),
    `C12=${grade("C12")} | C13=${grade("C13")} | N2=${grade("N2")} | A4=${grade("A4")} | A16=${grade("A16")}`);
}
