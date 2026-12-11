import fs from "node:fs";
import path from "node:path";

export default async function ({ assert, tmp, run, cli, fx, root, safeJson }) {
  const { buildPalette, verifyPalette, requiredPairs, STATUS } = await import("../../scripts/lib/palette.mjs");
  const { oklchCss, parseHex, contrastRatio, deltaE2000, simulateCvd, CVD_KINDS, rgbToOklch } = await import("../../scripts/lib/oklch.mjs");

  // 1. Contrast on generated palettes: every required pair, light and dark, never rounded.
  const cases = [{ seed: 1 }, { seed: 2 }, { seed: "q", mood: "calm", category: "fintech" }, { seed: 9, mood: "energetic" },
    { seed: 3, aaa: true }, { seed: 4, anchor: "#0b56b8" }, { seed: 5, anchor: "#000000" }, { seed: 6, anchor: "#ffffff" }];
  const bad = [];
  for (const c of cases) {
    const { tokens, report } = buildPalette(c);
    if (report.failures.length) bad.push(`${JSON.stringify(c)}: ${report.failures[0].detail}`);
    for (const mode of ["light", "dark"]) for (const p of requiredPairs(!!c.aaa)) {
      const r = contrastRatio(parseHex(tokens.color[mode][p.fg].$value), parseHex(tokens.color[mode][p.bg].$value));
      if (!(r >= p.min)) bad.push(`${JSON.stringify(c)} ${mode} ${p.fg}/${p.bg} ${r.toFixed(3)} < ${p.min}`);
    }
  }
  assert("Palette C4/C5/C7: every text pair >= 4.5:1, large >= 3:1, UI >= 3:1 on every surface, light and dark",
    bad.length === 0 && requiredPairs().length === 31, bad.slice(0, 3).join(" | ") || `${cases.length} palettes x 62 pairs`);

  // 2. Review Focus 5: #FFFF00 cannot pass on a light surface; L shifts at fixed hue until every pair passes.
  const y = buildPalette({ anchor: "#FFFF00", seed: "rf5" });
  const shift = y.report.shifts.find((s) => s.mode === "light" && s.role === "accent");
  const yH = rgbToOklch(parseHex(y.tokens.color.light.accent.$value)).H, srcH = rgbToOklch([255, 255, 0]).H;
  assert("Palette Review Focus 5: #FFFF00 accent shifts L at fixed hue, reports the shift, every pair passes",
    !!shift && shift.from === "#ffff00" && shift.dL < 0 && Math.abs(yH - srcH) < 3 && y.report.failures.length === 0 &&
      verifyPalette({ tokens: y.tokens, css: y.css }).ok,
    `shift=${JSON.stringify(shift)} hue ${srcH.toFixed(1)}->${yH.toFixed(1)}`);

  const dir = tmp("d27-eval-palette-");
  try {
    const r1 = run(cli, ["palette", "--anchor", "#FFFF00", "--seed", "rf5", "--json"], { cwd: dir });
    const j = safeJson(r1.stdout);
    const tokFile = path.join(dir, ".design27", "tokens", "color.tokens.json");
    const cssFile = path.join(dir, ".design27", "palette.css");
    const written = fs.existsSync(tokFile) ? verifyPalette({ tokens: JSON.parse(fs.readFileSync(tokFile, "utf8")), css: fs.readFileSync(cssFile, "utf8") }) : { ok: false };
    assert("Palette CLI: --anchor #FFFF00 writes tokens, css and swatches that re-verify, and reports the shift",
      r1.status === 0 && j?.ok === true && written.ok && j.report.shifts.some((s) => s.role === "accent" && s.from === "#ffff00") &&
        fs.existsSync(path.join(dir, ".design27", "swatches.html")),
      `exit=${r1.status} ok=${j?.ok} written=${written.ok} ${r1.stderr.slice(0, 120)}`);

    const before = fs.readFileSync(tokFile, "utf8");
    const r2 = run(cli, ["palette", "--seed", "other"], { cwd: dir });
    const r3 = run(cli, ["palette", "--anchor", "#FFFF00", "--seed", "rf5"], { cwd: dir });
    assert("Palette CLI: different palette refuses without --yes (nothing touched); same palette is a no-op with a 3-line receipt",
      r2.status === 1 && /--yes/.test(r2.stderr) && fs.readFileSync(tokFile, "utf8") === before &&
        r3.status === 0 && /unchanged/.test(r3.stdout) && /^made: .*\nchecks: .*\nnext: .*$/m.test(r3.stdout.trim().split("\n").slice(-3).join("\n")),
      `r2=${r2.status} r3=${r3.status} ${r2.stderr.trim().slice(0, 100)}`);

    const sw = fs.readFileSync(path.join(dir, ".design27", "swatches.html"), "utf8");
    const css = fs.readFileSync(cssFile, "utf8");
    assert("Palette outputs: swatches have no script and label APCA advisory (C9); CSS has oklch, light-dark, color-scheme on :root, forced-colors (W3/W4)",
      !/<script|\son\w+=/i.test(sw) && /APCA Lc \(advisory\)/.test(sw) && /:root \{ color-scheme: light dark; \}/.test(css) &&
        /light-dark\(oklch\(/.test(css) && /@media \(forced-colors: active\)/.test(css) && /text-decoration-line: underline/.test(css),
      `script=${/<script/i.test(sw)} light-dark=${/light-dark\(/.test(css)}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  // 3. C21 (B, tested): status pairs keep OKLCH dL >= 0.15 after protan/deutan/tritan simulation.
  const gaps = [];
  for (const c of cases) {
    const { tokens } = buildPalette(c);
    for (const mode of ["light", "dark"]) for (const [a, b] of [["success", "danger"], ["warning", "danger"]]) for (const k of CVD_KINDS) {
      const L = (role) => rgbToOklch(simulateCvd(parseHex(tokens.color[mode][role].$value), k)).L;
      gaps.push(Math.abs(L(a) - L(b)));
    }
  }
  assert("Palette C21: CVD-simulated status pairs keep dL >= 0.15", Math.min(...gaps) >= 0.15, `min dL ${Math.min(...gaps).toFixed(3)}`);

  // 4. Novelty: two seeds give different accents (CIEDE2000 > 20); CIEDE2000 sanity.
  const a1 = parseHex(buildPalette({ seed: 1 }).tokens.color.light.accent.$value);
  const a2 = parseHex(buildPalette({ seed: 2 }).tokens.color.light.accent.$value);
  const dE = deltaE2000(a1, a2);
  assert("Palette novelty: seeds 1 and 2 give accents with CIEDE2000 > 20; same inputs give the same palette",
    dE > 20 && Math.abs(deltaE2000([0, 0, 0], [255, 255, 255]) - 100) < 0.5 && deltaE2000(a1, a1) === 0 &&
      JSON.stringify(buildPalette({ seed: 1 }).tokens) === JSON.stringify(buildPalette({ seed: 1 }).tokens),
    `dE=${dE.toFixed(1)}`);

  // 5. Hard gate fixtures: the shipped good palette passes; one mutation per hard rule fails with that rule.
  const good = JSON.parse(fs.readFileSync(fx("palette/good.tokens.json"), "utf8"));
  const goodCss = fs.readFileSync(fx("palette/good.css"), "utf8");
  const g0 = verifyPalette({ tokens: good, css: goodCss });
  assert("Palette gate: good fixture passes C3-C7, C10, C11, C14", g0.ok && g0.pairs.length === 62, JSON.stringify(g0.failures[0] || {}));

  const clone = () => JSON.parse(JSON.stringify(good));
  const setHex = (tok, hex) => { tok.$value = hex; tok.$extensions.design27.oklch = oklchCss(parseHex(hex)); };
  const aaaGood = buildPalette({ seed: "fixture-good", category: "bakery", aaa: true });
  const mutations = {
    C3: (t) => { t.color.light.text.$extensions.design27.oklch = "oklch(0.7 0.1 30)"; },
    C4: (t) => { setHex(t.color.light.muted, "#9a9a9a"); },
    C5: (t) => { setHex(t.color.dark.focus, "#2a2a2a"); },
    C6: (t) => { t.color.$extensions.design27.aaa = true; },
    C7: (t) => { delete t.color.dark.raised; },
    C10: null,
    C11: (t) => { setHex(t.color["light"]["on-accent"], t.color.light.accent.$value); },
    C14: (t) => { const s = t.color.chart.sequential; [s[3], s[4]] = [s[4], s[3]]; },
  };
  const results = [];
  for (const [rule, mutate] of Object.entries(mutations)) {
    const t = clone();
    if (mutate) mutate(t);
    const css = rule === "C10" ? goodCss.replace(/\[data-status="danger"\]::before[^\n]*\n/, "") : goodCss;
    const v = verifyPalette({ tokens: t, css });
    results.push([rule, !v.ok && v.failures.some((f) => f.rules.includes(rule))]);
  }
  const extra = [
    ["C3 non-hex", !verifyPalette({ tokens: (() => { const t = clone(); t.color.light.bg.$value = "rgb(0 0 0)"; return t; })(), css: goodCss }).ok],
    ["C11 tinted neutral", verifyPalette({ tokens: (() => { const t = clone(); setHex(t.color.light.surface, "#ffd0d0"); return t; })(), css: goodCss }).failures.some((f) => f.rules.includes("C11"))],
    ["C14 diverging", verifyPalette({ tokens: (() => { const t = clone(); setHex(t.color.chart.diverging[4], "#ff8080"); return t; })(), css: goodCss }).failures.some((f) => f.rules.includes("C14"))],
    ["C6 AAA build passes", aaaGood.report.failures.length === 0 && verifyPalette({ tokens: aaaGood.tokens, css: aaaGood.css }).ok],
    ["C10 every status marked", STATUS.every((s) => new RegExp(`data-status="${s}"`).test(goodCss))],
  ];
  const missed = [...results, ...extra].filter(([, ok]) => !ok).map(([r]) => r);
  assert("Palette gate: each hard rule (C3, C4, C5, C6, C7, C10, C11, C14) fails its broken fixture and passes the good one",
    missed.length === 0, missed.length ? `not caught: ${missed.join(", ")}` : `${results.length + extra.length} fixtures`);

  // 6. Command doc contract.
  const md = fs.readFileSync(path.join(root, "commands", "palette.md"), "utf8");
  const aliases = /^aliases:\s*\[(.*)\]$/m.exec(md)?.[1].split(",").map((s) => s.trim()).filter(Boolean) || [];
  assert("Palette command doc: front matter verb, family make, >= 5 aliases, network none",
    /^---\nverb: palette\n/.test(md) && /^family: make$/m.test(md) && aliases.length >= 5 && /^network: none$/m.test(md), `aliases=${aliases.length}`);
}
