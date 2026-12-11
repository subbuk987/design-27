import fs from "node:fs";
import { pathToFileURL } from "node:url";

// Tasks 11-13, owner b: 7 Cutfold figures (jar-shelf .. orrery; drawbridge retired after blind naming). The catalogue checks in figures.mjs also cover them.
export default async function ({ assert, fx }) {
  const lib = await import("../../scripts/lib/figure.mjs");
  const { renderSvg, create, setup } = await import("../../figures/core/engine.js");
  const { fakeDom } = await import(pathToFileURL(fx("figures/fake-dom.mjs")).href);
  const OWN = {
    "jar-shelf": "Product catalogue for a grocery pantry store",
    "pneumatic-tube": "Order fulfilment and parcel dispatch",
    "funnel-jars": "ETL ingest and batch import",
    prism: "Segmentation insight to classify categories",
    "wax-seal": "Notary signing to verify a contract",
    turnstile: "Venue ticketing and admission for members",
    orrery: "Orchestration of LLM agents and assistant",
  };
  // Tag balance is enough here: renderSvg only emits elements, attributes and no text nodes.
  const wellFormed = (svg) => {
    const stack = [];
    for (const [, close, tag, self] of svg.matchAll(/<(\/?)([a-zA-Z]+)\b[^>]*?(\/?)>/g)) {
      if (close) { if (stack.pop() !== tag) return false; } else if (!self) stack.push(tag);
    }
    return stack.length === 0 && /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(svg);
  };
  const root = (svg) => svg.slice(0, svg.indexOf(">"));

  for (const [name, brief] of Object.entries(OWN)) {
    const fig = lib.getFigure(name);
    if (!fig) { assert(`Cutfold ${name}: figure exists in the catalogue`, false, "missing"); continue; }
    const bytes = lib.brotliSize(fs.readFileSync(lib.figureFile(name), "utf8"));
    const { problems } = lib.validateFigure(fig, fs.readFileSync(lib.figureFile(name), "utf8"));
    assert(`Cutfold ${name}: <= 2.5 kB brotli and passes validateFigure`, bytes <= lib.BUDGET.figure && problems.length === 0,
      `${bytes} B ${problems.map((p) => p.rule).join(",")}`);

    const f = setup(fig), restSay = f.say(f.state(f.spec.rest));
    const info = renderSvg(fig), deco = renderSvg(fig, { mode: "decorative" });
    assert(`Cutfold ${name}: renderSvg is well-formed SVG; informative has role="img" + label with the read-out, decorative is aria-hidden`,
      wellFormed(info) && wellFormed(deco) && root(info).includes(`role="img" aria-label="${name.replace(/-/g, " ")}: ${restSay}"`) &&
        /aria-hidden="true"/.test(root(deco)) && !/role=/.test(root(deco)),
      root(info).slice(-80));

    const key = fig.verb === "pulse" ? "Enter" : "ArrowRight";
    const r = fakeDom({ reduce: true });
    const live = create(r.el, fig);
    const isvg = r.svg().attrs;
    r.key(key);
    const said = r.live().textContent, reduced = r.svg().innerHTML, queued = r.frames.length;
    assert(`Cutfold ${name}: keyboard (${key}) changes the read-out; the live figure is a focusable labelled group`,
      isvg.role === "group" && isvg.tabindex === "0" && !!isvg["aria-label"] && !!said && said !== restSay, `${restSay} -> ${said}`);

    const m = fakeDom();
    const moving = create(m.el, fig);
    m.key(key);
    m.flush();
    assert(`Cutfold ${name}: under reduced motion the change lands in one frame, equal to the settled animated frame`,
      queued === 0 && reduced === m.svg().innerHTML && live.value === moving.value, `queued=${queued} v=${live.value}/${moving.value}`);

    assert(`Cutfold ${name}: pickFigure matches it from brief words`, lib.pickFigure({ job: brief }) === name, `${brief} -> ${lib.pickFigure({ job: brief })}`);
  }
}
