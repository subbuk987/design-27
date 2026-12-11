import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// Cutfold output is generated and validated, so the clip-art rule must accept it as is; hand-drawn SVG is still flagged.
export default async function ({ assert, tmp, checkJson, ruleSet, root }) {
  await staticFallback({ assert, root });
  const { renderSvg } = await import(pathToFileURL(path.join(root, "figures", "core", "engine.js")).href);
  const fig = (await import(pathToFileURL(path.join(root, "figures", "catalog", "balance-scale.js")).href)).default;
  const svg = renderSvg(fig, {});
  const dir = tmp("d27-eval-figasset-");
  try {
    const page = (s) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>f</title></head><body><main>${s}</main></body></html>`;
    fs.writeFileSync(path.join(dir, "ours.html"), page(svg));
    fs.writeFileSync(path.join(dir, "hand.html"), page(svg.replace(/\sdata-d27-figure="[^"]*"/, "")));
    const ours = ruleSet((await checkJson([path.join(dir, "ours.html"), "--full"])).json);
    const hand = ruleSet((await checkJson([path.join(dir, "hand.html"), "--full"])).json);
    const prims = (svg.match(/<(?:path|circle|ellipse|polygon|polyline|rect)\b/gi) || []).length;
    assert("Cutfold Output: raw renderSvg passes the clip-art rule; the same SVG without its figure marker is flagged",
      prims > 12 && !ours.has("no-freehand-svg-clipart") && hand.has("no-freehand-svg-clipart"),
      `primitives=${prims} ours=${ours.has("no-freehand-svg-clipart")} hand=${hand.has("no-freehand-svg-clipart")}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// The no-JS fallback inside the mount element gives way to the live figure (fake DOM, same one the figure tests use).
export async function staticFallback({ assert, root }) {
  const { fakeDom } = await import(pathToFileURL(path.join(root, "evals", "fixtures", "figures", "fake-dom.mjs")).href);
  const { create } = await import(pathToFileURL(path.join(root, "figures", "core", "engine.js")).href);
  const gauge = (await import(pathToFileURL(path.join(root, "figures", "catalog", "gauge.js")).href)).default;
  const d = fakeDom();
  const img = d.el.ownerDocument.createElement("img");
  img.setAttribute("data-cf-static", "");
  d.el.append(img);
  create(d.el, gauge);
  const doc = fs.readFileSync(path.join(root, "commands", "figure.md"), "utf8");
  const tags = d.el.children.map((k) => k.tag);
  assert("Figure Fallback: create() replaces the static <img data-cf-static>; figure.md tells agents to keep one",
    !tags.includes("img") && tags.includes("svg") && /<img data-cf-static[^>]+alt="[^"]+"/.test(doc), `children after mount: [${tags}]`);
}
