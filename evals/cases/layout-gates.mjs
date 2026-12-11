import path from "node:path";

// Wave A6 (plan 2026-12-09-design27-phase1.md): render layout gates, headline lists, Desk insight H1, concept-carry.
export default async function ({ assert, checkJson, fx, canRender, ruleSet }) {
  const lg = (n) => fx(path.join("layout-gates", n));
  const rulesFor = (json, name) => new Set((json?.findings || []).filter((f) => f.file.split(path.sep).join("/").endsWith(name)).map((f) => f.rule));

  // Pure pixel helpers (no Chrome needed).
  const { busyFraction, longestBlankBand } = await import("../../scripts/lib/chrome-cdp.mjs");
  const w = 40, h = 80, flat = new Uint8Array(w * h * 4).fill(220);
  const ruled = flat.slice();
  for (let y = 10; y < h; y += 16) ruled.fill(90, y * w * 4, (y + 1) * w * 4);
  const gapped = flat.slice();
  for (let y = 0; y < 10; y++) for (let x = 0; x < w; x += 2) gapped.fill(0, (y * w + x) * 4, (y * w + x) * 4 + 3);
  for (let y = 70; y < h; y++) for (let x = 0; x < w; x += 2) gapped.fill(0, (y * w + x) * 4, (y * w + x) * 4 + 3);
  const box = { x: 0, y: 0, w, h };
  assert("Layout Gates: busyFraction is 0 on a flat fill and > 3% on ruled lines; longestBlankBand ignores a short page's empty tail",
    busyFraction(flat, w, h, box) === 0 && busyFraction(ruled, w, h, box) > 0.03 &&
      longestBlankBand(gapped, w, h, h).height === 60 && longestBlankBand(flat, w, h, 0).height === 0,
    `flat ${busyFraction(flat, w, h, box)} ruled ${busyFraction(ruled, w, h, box).toFixed(3)} band ${JSON.stringify(longestBlankBand(gapped, w, h, h))}`);

  // Static headline rules.
  const pitch = lg("brief-pitch.json"), desk = lg("brief-desk.json");
  const stock = await checkJson([lg("fail-stock-headline.html"), "--quick"]);
  const echo = await checkJson([lg("fail-brief-echo.html"), "--brief", pitch]);
  const deskFail = await checkJson([lg("fail-desk-h1.html"), "--brief", desk]);
  const deskPass = await checkJson([lg("pass-headline.html"), "--brief", desk]);
  const pitchPass = await checkJson([lg("pass-headline.html"), "--brief", pitch]);
  assert("Layout Gates: stock dev-tool H1 is HARD no-stock-headline; a finding H1 is clean",
    stock.code === 2 && ruleSet(stock.json).has("no-stock-headline") && !ruleSet(deskPass.json).has("no-stock-headline"),
    `exit ${stock.code} [${[...ruleSet(stock.json)]}]`);
  assert("Layout Gates: H1 copied from the brief idea is HARD no-brief-echo-headline; a restated H1 is clean",
    ruleSet(echo.json).has("no-brief-echo-headline") && !ruleSet(pitchPass.json).has("no-brief-echo-headline"), `[${[...ruleSet(echo.json)]}]`);
  const deskTier = (deskFail.json?.findings || []).find((f) => f.rule === "desk-insight-h1")?.tier;
  assert("Layout Gates: Desk H1 that is a noun label is SOFT desk-insight-h1; an H1 with a finding is clean",
    deskTier === "SOFT" && deskFail.code === 0 && !ruleSet(deskPass.json).has("desk-insight-h1"), `tier ${deskTier} exit ${deskFail.code}`);

  // Review focus 2: concept terms only in the H1 fail concept-carry (HARD on Pitch).
  const carryFail = await checkJson([lg("fail-concept-carry.html"), "--brief", pitch]);
  const carryPass = await checkJson([lg("pass-concept-carry.html"), "--brief", pitch]);
  const carryDesk = await checkJson([lg("fail-concept-carry.html"), "--brief", desk]);
  const carryTier = (carryFail.json?.findings || []).find((f) => f.rule === "concept-carry")?.tier;
  assert("Review Focus 2: metaphor terms only in the H1 fail concept-carry (HARD on Pitch); terms in 3+ sections pass; no concept = no check",
    carryTier === "HARD" && carryFail.code === 2 && !ruleSet(carryPass.json).has("concept-carry") && !ruleSet(carryDesk.json).has("concept-carry"),
    `tier ${carryTier} exit ${carryFail.code} | pass [${[...ruleSet(carryPass.json)]}]`);

  if (!canRender) {
    assert("Layout Gates render rules (skipped: no headless Chrome)", true);
    return;
  }
  // One --full run over the folder: one Chrome session for every render fixture and both R5 pages.
  const all = await checkJson([fx("layout-gates"), "--full"]);
  const render = [
    ["render-header-rows", "fail-header-rows.html"],
    ["render-text-over-texture", "fail-text-over-texture.html"],
    ["render-tall-void", "fail-tall-void.html"],
    ["render-tall-void", "fail-blank-band.html"],
    ["render-row-wall", "fail-row-wall.html"],
    ["render-hidden-content", "fail-hidden-default.html"],
  ];
  const pass = rulesFor(all.json, "pass-layout.html");
  for (const [rule, file] of render) {
    const got = rulesFor(all.json, file);
    const tier = (all.json?.findings || []).find((f) => f.rule === rule && f.file.endsWith(file))?.tier;
    assert(`Layout Gate ${rule}: ${file} flagged HARD; near-miss pass-layout.html (1-row header, text on a flat panel over rules, 6 rows, hover-only hint) is clean`,
      got.has(rule) && tier === "HARD" && !pass.has(rule), `${file}: [${[...got]}] | pass: [${[...pass]}]`);
  }
  // Review focus 3: the blind R5 pages (test data only).
  const d27 = rulesFor(all.json, "r5-design27/index.html"), imp = rulesFor(all.json, "r5-impeccable/index.html");
  assert("Review Focus 3: Design27 R5 page fails header-rows, text-over-texture and row-wall",
    ["render-header-rows", "render-text-over-texture", "render-row-wall"].every((r) => d27.has(r)), `[${[...d27]}]`);
  assert("Review Focus 3: impeccable R5 page passes text-over-texture and row-wall",
    all.json?.renderAudit?.ran === true && d27.size > 0 && !imp.has("render-text-over-texture") && !imp.has("render-row-wall"), `[${[...imp]}]`);
}
