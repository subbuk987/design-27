import fs from "node:fs";
import { pathToFileURL } from "node:url";

// Wave-2 Cutfold figures, owner "a": size, static SVG + aria, keyboard read-out, reduced motion.
const NAMES = ["spirit-level", "gear-train", "seismograph", "abacus", "receipt-printer", "pill-organiser", "bellows", "thermometer"];

// Well-formed markup: every open tag closes in order, one <svg> root.
function wellFormed(svg) {
  const stack = [];
  for (const [, close, tag, self] of svg.matchAll(/<(\/?)([a-zA-Z][\w:-]*)[^>]*?(\/?)>/g)) {
    if (self) continue;
    if (!close) stack.push(tag);
    else if (stack.pop() !== tag) return false;
  }
  return stack.length === 0 && /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"[^>]*>[\s\S]*<\/svg>$/.test(svg);
}

export default async function ({ assert, fx }) {
  const lib = await import("../../scripts/lib/figure.mjs");
  const { renderSvg, create, setup } = await import("../../figures/core/engine.js");
  const { fakeDom } = await import(pathToFileURL(fx("figures/fake-dom.mjs")).href);

  for (const name of NAMES) {
    const fig = lib.getFigure(name);
    if (!fig) { assert(`Cutfold ${name}: figure exists in the catalogue`, false, "missing"); continue; }
    const bytes = lib.brotliSize(fs.readFileSync(lib.figureFile(name), "utf8"));
    const problems = lib.validateFigure(fig, fs.readFileSync(lib.figureFile(name), "utf8")).problems;

    const info = renderSvg(fig), deco = renderSvg(fig, { mode: "decorative" });
    const root = (svg) => svg.slice(0, svg.indexOf(">"));
    const svgOk = wellFormed(info) && wellFormed(deco) &&
      /role="img" aria-label="[^"]+"/.test(root(info)) && !/aria-hidden/.test(root(info)) &&
      /aria-hidden="true"/.test(root(deco)) && !/role=|tabindex/.test(root(deco));

    const f = setup(fig);
    const before = f.say(f.state(f.spec.rest));
    const key = fig.verb === "pulse" ? "Enter" : "ArrowUp";
    const d = fakeDom();
    const live = create(d.el, fig);
    d.key(key);
    d.flush();
    const after = d.live().textContent, settled = d.svg().innerHTML;
    live.destroy();

    const r = fakeDom({ reduce: true });
    const still = create(r.el, fig);
    r.key(key);
    const queued = r.frames.length, once = r.svg().innerHTML;
    r.flush(2);
    const steady = r.svg().innerHTML === once;
    still.destroy();

    assert(`Cutfold ${name}: <= 2.5 kB brotli, valid SVG with aria (informative role+label, decorative hidden), ${key} changes the read-out, reduced motion lands on the settled frame`,
      bytes > 0 && bytes <= lib.BUDGET.figure && problems.length === 0 && svgOk && after && after !== before &&
        queued === 0 && steady && once === settled,
      `${bytes} B, problems=${problems.map((p) => p.rule).join(",") || "none"}, svg=${svgOk}, read-out "${before}" -> "${after}", reduced=${queued === 0 && steady && once === settled}`);
  }
}
