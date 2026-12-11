// Cutfold engine: one figure module -> static SVG (renderSvg) or a live, keyboard-ready figure (create).
import * as kit from "./primitives.js";
import { VERBS, keyTarget, pointTarget, snap } from "./verbs.js";
import { LIGHT, DARK, baseCss, themeCss, themeStyle } from "./theme.js";

export const MODES = ["decorative", "informative"];
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
const title = (fig) => fig.name.replace(/-/g, " ");

/** Build a figure once: its spec (rest, draw, readout, ...) plus helpers to paint and read value v. */
export function setup(figure, opts = {}) {
  if (!MODES.includes(opts.mode ?? "informative")) throw new Error(`Cutfold: mode must be one of ${MODES.join(", ")}`);
  if (!VERBS[figure.verb]) throw new Error(`Cutfold: unknown verb "${figure.verb}"`);
  const spec = figure.build(kit, opts);
  const state = (v, pulse = 0, count = 0) => ({ v, i: Math.round(v * ((spec.count || 1) - 1)), pulse, count });
  return { spec, vb: figure.viewBox.split(/[\s,]+/).map(Number), state, paint: (s) => spec.draw(s), say: (s) => spec.readout(s) };
}

/**
 * Static SVG at one value. opts: mode, value, label, palette {light, dark} for the embedded <style>,
 * theme (5 tones) as inline custom properties, bare (no <style>, for pages that load baseCss once).
 */
export function renderSvg(figure, opts = {}) {
  const f = setup(figure, opts);
  const s = f.state(snap(figure.verb, f.spec, opts.value ?? f.spec.rest));
  const a11y = (opts.mode ?? "informative") === "decorative"
    ? 'aria-hidden="true" focusable="false"'
    : `role="img" aria-label="${esc(opts.label || `${title(figure)}: ${f.say(s)}`)}"`;
  const pal = opts.palette || {};
  const style = opts.bare ? "" : `<style>${themeCss(pal.light || LIGHT, pal.dark === undefined ? DARK : pal.dark)}${baseCss()}</style>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${figure.viewBox}" class="cf" data-d27-figure="${esc(figure.name)}" ${a11y}${
    opts.theme ? ` style="${themeStyle(opts.theme)}"` : ""}>${style}${f.paint(s)}</svg>`;
}

// One shared rAF loop for every figure on the page; it stops when all figures settle.
const loop = new Set();
let raf = 0, last = 0;
function tick(t) {
  const dt = last && t > last ? Math.min(64, t - last) : 16;
  last = t;
  for (const step of loop) if (!step(dt)) loop.delete(step);
  raf = loop.size ? requestAnimationFrame(tick) : (last = 0);
}
const wake = (step) => { loop.add(step); if (!raf) raf = requestAnimationFrame(tick); };

/** Mount a live figure in el. opts: mode, value, label, theme. Returns { update(opts), destroy(), value }. */
export function create(el, figure, opts = {}) {
  const doc = el.ownerDocument, win = doc.defaultView || globalThis;
  let o, f, svg, live, ac, io, v, target, pulse = 0, count = 0, seen = true, said = "";
  const still = () => !!win.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const paint = () => { svg.innerHTML = f.paint(f.state(v, pulse, count)); };
  const announce = () => {
    const text = f.say(f.state(v, pulse, count));
    if (live && text !== said) live.textContent = said = text;
  };
  const step = (dt) => {
    if (!seen) return false;
    v = Math.abs(target - v) < 0.002 ? target : v + (target - v) * (1 - Math.exp(-dt / 90));
    pulse = Math.max(0, pulse - dt / 1200);
    paint();
    if (v !== target || pulse) return true;
    announce();
    return false;
  };
  const go = (t) => {
    if (t === "pulse") { count++; pulse = 1; } else target = snap(figure.verb, f.spec, t);
    if (still()) { v = target; pulse = 0; paint(); announce(); } else wake(step);
  };

  function init() {
    o = { mode: "informative", ...opts };
    f = setup(figure, o);
    const { spec, vb } = f, verb = VERBS[figure.verb];
    if (o.mode === "informative" && verb.discrete) {
      const [a, b] = spec.span || [0, vb[spec.axis === "y" ? 3 : 2]];
      const px = ((b - a) * el.getBoundingClientRect().width) / vb[2] / spec.count;
      if (px && px < 24) {
        o.mode = "decorative";
        console.warn(`Cutfold ${figure.name}: pick zones are ${px.toFixed(0)} px, under 24 px (A12); shown as decorative.`);
      }
    }
    v = target = snap(figure.verb, spec, o.value ?? spec.rest);
    if (!doc.getElementById("cf-base")) {
      const st = doc.createElement("style");
      st.id = "cf-base";
      st.textContent = baseCss();
      doc.head.append(st);
    }
    svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", figure.viewBox);
    svg.setAttribute("class", "cf");
    if (o.theme) svg.setAttribute("style", themeStyle(o.theme));
    for (const n of el.querySelectorAll?.(":scope > [data-cf-static]") || []) n.remove(); // the no-JS fallback gives way to the live figure
    el.append(svg);
    paint();
    if (o.mode === "decorative") {
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("focusable", "false");
      return;
    }
    svg.setAttribute("role", "group");
    svg.setAttribute("tabindex", "0");
    svg.setAttribute("aria-label", o.label || `${title(figure)}: ${verb.does}. Arrow keys step, Home and End jump, Escape rests.`);
    live = doc.createElement("span");
    live.setAttribute("class", "cf-live");
    live.setAttribute("aria-live", "polite");
    el.append(live);
    said = f.say(f.state(v));
    ac = new AbortController();
    const on = (type, fn) => svg.addEventListener(type, fn, { signal: ac.signal });
    const at = (e) => {
      const r = svg.getBoundingClientRect();
      return pointTarget(figure.verb, spec, { x: vb[0] + ((e.clientX - r.left) / r.width) * vb[2], y: vb[1] + ((e.clientY - r.top) / r.height) * vb[3] }, vb);
    };
    on("keydown", (e) => {
      const t = keyTarget(figure.verb, spec, target, e.key);
      if (t === null) return;
      e.preventDefault();
      go(t);
    });
    on("pointermove", (e) => { if (e.pointerType === "mouse" && at(e) !== null) go(at(e)); });
    // A21: a tap picks and holds; tapping elsewhere blurs the figure, which rests it.
    on("pointerdown", (e) => { const t = verb.pulse ? "pulse" : at(e); if (t !== null) go(t); });
    on("pointerleave", (e) => { if (e.pointerType === "mouse") go(spec.rest); });
    on("blur", () => go(spec.rest));
    if (win.IntersectionObserver) {
      io = new win.IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && (v !== target || pulse)) wake(step); });
      io.observe(svg);
    }
  }

  function destroy() {
    ac?.abort();
    io?.disconnect();
    loop.delete(step);
    svg?.remove();
    live?.remove();
    svg = live = ac = io = null;
  }

  init();
  return {
    update(next = {}) { const keep = v; destroy(); opts = { ...opts, value: keep, ...next }; init(); },
    destroy,
    get value() { return v; },
  };
}
