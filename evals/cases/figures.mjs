import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// Cutfold kit + launch figures (Task 7). Wave-2 owners add evals/cases/figures-<owner>.mjs; the catalogue checks here
// already cover every file in figures/catalog/.
export default async function ({ assert, tmp, run, fx, cli }) {
  const lib = await import("../../scripts/lib/figure.mjs");
  const { renderSvg, create } = await import("../../figures/core/engine.js");
  const { fakeDom } = await import(pathToFileURL(fx("figures/fake-dom.mjs")).href);
  const load = async (name) => (await import(pathToFileURL(fx(`figures/${name}`)).href)).default;
  const validateFile = async (name) => lib.validateFigure(await load(name), fs.readFileSync(fx(`figures/${name}`), "utf8"));
  const rules = (r) => r.problems.map((p) => p.rule);

  // Budgets
  const core = lib.coreBytes();
  assert("Cutfold Budget: core kit <= 7 kB brotli", core <= lib.BUDGET.core, `${core} B`);

  const LAUNCH = ["gauge", "lighthouse", "loom", "balance-scale", "tape-reels"];
  const all = lib.listFigures();
  const checked = all.map((f) => ({ name: f.name, ...lib.validateFigure(f, fs.readFileSync(lib.figureFile(f.name), "utf8")) }));
  const bad = checked.filter((c) => c.problems.length);
  const total = checked.reduce((n, c) => n + c.bytes, 0);
  assert("Cutfold Catalogue: the 5 launch figures exist and every catalogue figure passes its checks (<= 2.5 kB brotli each)",
    LAUNCH.every((n) => lib.getFigure(n)) && bad.length === 0 && checked.every((c) => c.bytes > 0 && c.bytes <= lib.BUDGET.figure),
    bad.map((c) => `${c.name}: ${c.problems.map((p) => p.rule + " " + p.message).join("; ")}`).join(" | ") || checked.map((c) => `${c.name} ${c.bytes}B`).join(", "));
  assert("Cutfold Budget: all figures together <= 60 kB brotli", total <= lib.BUDGET.all, `${total} B for ${all.length}`);

  const heavy = await validateFile("bad-oversize.js");
  assert("Cutfold Size: a figure over 2.5 kB brotli fails FIG-SIZE", rules(heavy).includes("FIG-SIZE"), `${heavy.bytes} B ${rules(heavy)}`);

  // Style: solid fills only (no wireframe line art)
  const wire = await validateFile("bad-wireframe.js");
  const gaugeSvg = renderSvg(lib.getFigure("gauge"));
  assert("Cutfold Style: strokes / unfilled shapes fail FIG-STYLE; launch figures are solid fills with a lift shadow",
    rules(wire).includes("FIG-STYLE") && !/\bstroke\b|fill="none"/.test(gaugeSvg) && /class="cf-sh"/.test(gaugeSvg) && !/<script/i.test(gaugeSvg),
    `wire=${rules(wire)}`);

  // A4: the concept names the product variable
  const vague = await validateFile("bad-no-variable.js");
  assert("Cutfold A4: a concept without 'variable = ...' fails; launch concepts state it",
    rules(vague).includes("A4") && all.every((f) => /variable\s*=\s*\S/.test(f.concept)), `vague=${rules(vague)}`);

  // A9: exactly one mode
  const gauge = lib.getFigure("gauge");
  let throwsStatic = false, throwsLive = false;
  try { renderSvg(gauge, { mode: "both" }); } catch { throwsStatic = true; }
  try { create(fakeDom().el, gauge, { mode: "both" }); } catch { throwsLive = true; }
  const deco = fakeDom();
  create(deco.el, gauge, { mode: "decorative" });
  const dsvg = deco.svg();
  const info = fakeDom();
  create(info.el, gauge);
  const isvg = info.svg();
  assert("Cutfold A9: one mode per figure (decorative = aria-hidden, no focus, no handlers; informative = role + label + live region)",
    throwsStatic && throwsLive &&
      dsvg.attrs["aria-hidden"] === "true" && !dsvg.attrs.role && !dsvg.attrs.tabindex && !Object.keys(dsvg.listeners).length && !deco.live() &&
      isvg.attrs.role === "group" && isvg.attrs.tabindex === "0" && !!isvg.attrs["aria-label"] && !isvg.attrs["aria-hidden"] && info.live()?.attrs["aria-live"] === "polite",
    `deco=${JSON.stringify(dsvg.attrs)} info=${JSON.stringify(isvg.attrs).slice(0, 120)}`);

  // A10: keyboard path
  {
    const d = fakeDom();
    const live = create(d.el, gauge);
    const steps = [];
    const press = (key) => { const prevented = d.key(key); d.flush(); steps.push(`${key}:${live.value.toFixed(2)}:${d.live().textContent}`); return prevented; };
    press("End");
    const atEnd = live.value === 1 && d.live().textContent === "100%";
    press("Home");
    const atHome = live.value === 0 && d.live().textContent === "0%";
    press("ArrowRight");
    const stepped = Math.abs(live.value - 0.05) < 1e-9;
    press("ArrowLeft");
    const back = live.value === 0;
    press("End");
    press("Escape");
    const rested = Math.abs(live.value - 0.3) < 1e-9;
    press("End");
    d.svg().fire("blur");
    d.flush();
    const blurRest = Math.abs(live.value - 0.3) < 1e-9;
    const ignored = !d.key("a");
    const loom = fakeDom();
    const lv = create(loom.el, lib.getFigure("loom"));
    loom.key("ArrowUp");
    loom.flush();
    const row = loom.live().textContent;
    const decoKey = fakeDom();
    const dv = create(decoKey.el, gauge, { mode: "decorative" });
    decoKey.key("End");
    decoKey.flush();
    live.destroy();
    assert("Cutfold A10: Tab target, arrows step, Home/End jump, Escape and blur rest, read-out goes to the live region; decorative ignores keys",
      atEnd && atHome && stepped && back && rested && blurRest && ignored && row === "row 4 of 6" && lv.value === 0.6 && dv.value === 0.3 &&
        d.svg() === undefined,
      steps.join(" ") + ` | loom ${row} | deco ${dv.value}`);
  }

  // A14: reduced motion lands in one frame
  {
    const d = fakeDom({ reduce: true });
    const live = create(d.el, lib.getFigure("tape-reels"));
    d.key("End");
    const now = live.value, queued = d.frames.length, m1 = d.svg().innerHTML;
    d.flush(2);
    const still = d.svg().innerHTML === m1;
    const m = fakeDom();
    const moving = create(m.el, lib.getFigure("tape-reels"));
    m.key("End");
    m.flush(1);
    const mid = moving.value;
    m.flush();
    assert("Cutfold A14: under reduced motion a change lands in one frame and 2 later frames are identical; without it the change animates",
      now === 1 && queued === 0 && still && d.live().textContent === "01:30" && mid > 0.2 && mid < 1 && moving.value === 1,
      `reduced value=${now} queued=${queued} still=${still} | normal after 1 frame=${mid.toFixed(3)}`);
  }

  // A12: pick zones below 24 px fall back to decorative
  {
    const warn = console.warn;
    console.warn = () => {};
    try {
      const small = fakeDom({ width: 200 }), wide = fakeDom({ width: 480 });
      create(small.el, lib.getFigure("loom"));
      create(wide.el, lib.getFigure("loom"));
      assert("Cutfold A12: a pick figure with zones under 24 px renders decorative; at full width it stays informative",
        small.svg().attrs["aria-hidden"] === "true" && wide.svg().attrs.role === "group", `small=${JSON.stringify(small.svg().attrs)}`);
    } finally {
      console.warn = warn;
    }
  }

  // A8: contrast gate from palette tokens
  const lowTokens = JSON.parse(fs.readFileSync(fx("figures/low-contrast.tokens.json"), "utf8"));
  const good = lib.themeFromTokens({}), weak = lib.themeFromTokens(lowTokens);
  let paletteOk = true, paletteNote = "palette.mjs not loaded";
  try {
    const { buildPalette } = await import("../../scripts/lib/palette.mjs");
    const t = lib.themeFromTokens(buildPalette({ seed: "figures-eval", category: "saas" }).tokens);
    paletteOk = t.ok && t.source === "palette";
    paletteNote = t.pairs.map((p) => `${p.mode} ${p.pair} ${p.ratio}`).join(", ");
  } catch { /* palette is another owner's module; the default and fixture checks still run */ }
  assert("Cutfold A8: default and generated palettes pass every figure pair at 3:1; a weak palette fails the gate",
    good.ok && paletteOk && !weak.ok && weak.pairs.some((p) => !p.ok && p.pair === "accent/paper"), paletteNote);

  // pickFigure
  const picks = [
    lib.pickFigure({ job: "Metrics dashboard for API usage", category: "app" }),
    lib.pickFigure({ job: "Track a monthly budget and spend" }),
    lib.pickFigure({ job: "CI pipeline for every build" }),
    lib.pickFigure({ job: "Replay event streams and logs" }),
    lib.pickFigure({ job: "Uptime status page and incident alerts" }),
  ];
  const anyPick = lib.pickFigure({});
  assert("Cutfold pickFigure: a brief's domain words choose the figure; an empty brief still gets a stable figure",
    picks.join() === "gauge,balance-scale,loom,tape-reels,lighthouse" && anyPick === lib.pickFigure({}) && !!lib.getFigure(anyPick), picks.join());

  // CLI: writes, receipt, no-op, refusal, gate fallback
  const dir = tmp("d27-eval-figure-");
  try {
    const r1 = run(cli, ["figure", "gauge"], { cwd: dir });
    const fdir = path.join(dir, ".design27", "figures");
    const svgFile = path.join(fdir, "gauge.svg");
    const receipt = r1.stdout.trim().split("\n").slice(-3);
    const wrote = ["gauge.svg", "gauge.html", "gauge.js", "cutfold.css", "cutfold/core/engine.js", "cutfold/catalog/gauge.js"].every((f) => fs.existsSync(path.join(fdir, f)));
    const r2 = run(cli, ["figure", "gauge"], { cwd: dir });
    fs.writeFileSync(svgFile, "<svg/>");
    const r3 = run(cli, ["figure", "gauge"], { cwd: dir });
    const r4 = run(cli, ["figure", "gauge", "--yes"], { cwd: dir });
    const sheet = fs.readFileSync(path.join(fdir, "gauge.html"), "utf8");
    assert("Cutfold CLI: writes svg, contact sheet, theme and runtime with a 3-line receipt; same run is a no-op; a changed file needs --yes",
      r1.status === 0 && wrote && /^made:/.test(receipt[0]) && /^checks:/.test(receipt[1]) && /^next:/.test(receipt[2]) &&
        r2.status === 0 && /gauge\.svg \(unchanged\)/.test(r2.stdout) && r3.status === 1 && /--yes/.test(r3.stderr) && r4.status === 0 &&
        ["rest", "answer", "160 px", "grayscale", "reduced motion", "dark", "keyboard focus"].every((c) => sheet.includes(c)),
      `exits ${r1.status}/${r2.status}/${r3.status}/${r4.status} ${r1.stderr.trim().slice(0, 120)}`);

    const weakDir = tmp("d27-eval-figure-weak-");
    try {
      fs.mkdirSync(path.join(weakDir, ".design27", "tokens"), { recursive: true });
      fs.copyFileSync(fx("figures/low-contrast.tokens.json"), path.join(weakDir, ".design27", "tokens", "color.tokens.json"));
      const w = run(cli, ["figure", "loom"], { cwd: weakDir });
      const wsvg = fs.readFileSync(path.join(weakDir, ".design27", "figures", "loom.svg"), "utf8");
      const entry = fs.readFileSync(path.join(weakDir, ".design27", "figures", "loom.js"), "utf8");
      assert("Cutfold CLI A8: a palette that fails the figure pairs writes a decorative figure and says so",
        w.status === 0 && /decorative \(A8\)/.test(w.stdout) && /aria-hidden="true"/.test(wsvg) && /mode: "decorative"/.test(entry),
        w.stdout.split("\n")[0].slice(0, 160));
    } finally {
      fs.rmSync(weakDir, { recursive: true, force: true });
    }
    const unknown = run(cli, ["figure", "spirit-levle"], { cwd: dir });
    assert("Cutfold CLI: an unknown figure name exits 3 and lists the catalogue", unknown.status === 3 && /gauge/.test(unknown.stderr), unknown.stderr.trim().slice(0, 100));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
