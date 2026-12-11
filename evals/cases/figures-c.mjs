import fs from "node:fs";
import { pathToFileURL } from "node:url";

// Wave-2 Cutfold figures, owner C (Tasks 11-13). The catalogue checks in figures.mjs also cover these files.
const OWN = {
  "galton-board": "probability sampling",
  "piano-roll": "composer song",
  microscope: "biology lab",
  "flip-chart": "workshop classroom",
  "folding-map": "itinerary navigation",
  balloon: "vacation holiday",
  "fader-bank": "mixing studio",
  projector: "film cinema",
  breadboard: "electronics firmware",
};

// Well-formed markup: every open tag closes in order (the <style> body is skipped).
function wellFormed(svg) {
  const stack = [];
  for (const [, close, tag, self] of svg.replace(/<style>[\s\S]*?<\/style>/g, "").matchAll(/<(\/?)([a-zA-Z]+)\b[^>]*?(\/?)>/g)) {
    if (self) continue;
    if (!close) stack.push(tag);
    else if (stack.pop() !== tag) return false;
  }
  return stack.length === 0;
}

export default async function ({ assert, fx }) {
  const lib = await import("../../scripts/lib/figure.mjs");
  const { renderSvg, create, setup } = await import("../../figures/core/engine.js");
  const { fakeDom } = await import(pathToFileURL(fx("figures/fake-dom.mjs")).href);
  const names = Object.keys(OWN);
  const missing = names.filter((n) => !lib.getFigure(n));
  assert("Cutfold C: all 9 owner-C figures load from the catalogue", missing.length === 0, `missing: ${missing.join(", ")}`);
  if (missing.length) return;

  const sizes = names.map((n) => [n, lib.brotliSize(fs.readFileSync(lib.figureFile(n), "utf8"))]);
  assert("Cutfold C Size: each owner-C figure is <= 2.5 kB brotli", sizes.every(([, b]) => b > 0 && b <= lib.BUDGET.figure), sizes.map(([n, b]) => `${n} ${b}B`).join(", "));

  const badSvg = names.filter((n) => {
    const f = lib.getFigure(n), info = renderSvg(f), deco = renderSvg(f, { mode: "decorative" });
    const root = (s) => s.slice(0, s.indexOf(">"));
    return !(wellFormed(info) && wellFormed(deco) && info.startsWith('<svg xmlns="http://www.w3.org/2000/svg"') &&
      /role="img" aria-label="[^"]+"/.test(root(info)) && !/aria-hidden/.test(root(info)) &&
      /aria-hidden="true"/.test(root(deco)) && !/role=/.test(root(deco)) && !lib.validateFigure(f, fs.readFileSync(lib.figureFile(n), "utf8")).problems.length);
  });
  assert("Cutfold C A9: renderSvg gives well-formed SVG; informative has role + aria-label, decorative is aria-hidden", badSvg.length === 0, badSvg.join(", "));

  const key = (f) => (f.verb === "pulse" ? "Enter" : "ArrowUp");
  const steps = names.map((n) => {
    const f = lib.getFigure(n), { spec, state, say } = setup(f);
    const d = fakeDom(), live = create(d.el, f);
    d.key(key(f));
    d.flush();
    const before = say(state(spec.rest)), after = d.live().textContent;
    live.destroy();
    return { n, before, after, ok: !!after && after !== before };
  });
  assert("Cutfold C A10: one keyboard step (arrow, or Enter for pulse) changes the read-out in the live region",
    steps.every((s) => s.ok), steps.map((s) => `${s.n} ${s.before} -> ${s.after}`).join(" | "));

  const motion = names.map((n) => {
    const f = lib.getFigure(n);
    const r = fakeDom({ reduce: true }), still = create(r.el, f);
    r.key(key(f));
    const queued = r.frames.length, once = r.svg().innerHTML;
    r.flush(2);
    const after = r.svg().innerHTML;
    const m = fakeDom(), moving = create(m.el, f);
    m.key(key(f));
    m.flush();
    const settled = m.svg().innerHTML;
    still.destroy();
    moving.destroy();
    return { n, ok: queued === 0 && once === after && once === settled };
  });
  assert("Cutfold C A14: under reduced motion a key lands in one frame and equals the settled animated frame",
    motion.every((m) => m.ok), motion.filter((m) => !m.ok).map((m) => m.n).join(", "));

  const picks = names.map((n) => [n, lib.pickFigure({ job: OWN[n] })]);
  assert("Cutfold C pickFigure: brief words from each figure's domain choose that figure",
    picks.every(([n, p]) => n === p), picks.map(([n, p]) => `${n}->${p}`).join(", "));
}
