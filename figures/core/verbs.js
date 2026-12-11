// Cutfold verbs: how the pointer and the keyboard set a figure's value v in [0, 1].
// spec fields used: pivot [x, y], arc [a0, a1], span [from, to], axis 'x'|'y', reach, count, step, rest.
import { clamp } from "./primitives.js";

const along = (p, s, vb) => {
  const y = s.axis === "y", [a, b] = s.span || [0, y ? vb[3] : vb[2]];
  return y ? (b - p.y) / (b - a) : (p.x - a) / (b - a);
};
const aim = (p, s) => {
  const [cx, cy] = s.pivot, [a0, a1] = s.arc;
  return ((Math.atan2(p.x - cx, cy - p.y) * 180) / Math.PI - a0) / (a1 - a0);
};

export const VERBS = {
  aim: { does: "turns toward the pointer", point: aim },
  level: { does: "rises and falls with the pointer", point: (p, s, vb) => along(p, { axis: "y", ...s }, vb) },
  pick: { does: "picks the part under the pointer", point: along, discrete: true },
  tip: { does: "tips toward the pointer side", point: along },
  route: { does: "sends the signal to the stop under the pointer", point: along, discrete: true },
  scrub: { does: "scrubs along with the pointer", point: along },
  reveal: { does: "opens as the pointer comes near", point: (p, s) => 1 - Math.hypot(p.x - s.pivot[0], p.y - s.pivot[1]) / (s.reach || 200) },
  pulse: { does: "fires once on a tap", point: () => null, pulse: true },
};

export const KEYS = "Tab focuses. Arrows step. Home and End jump to the ends. Escape rests. Enter or Space fires a pulse.";

/** Snap v to the figure's steps (discrete verbs) and clamp it to [0, 1]. */
export function snap(verb, spec, v) {
  const k = VERBS[verb].discrete ? spec.count - 1 : 0;
  return k > 0 ? Math.round(clamp(v) * k) / k : clamp(v);
}

/** Keyboard: the new value, "pulse", or null when the key is not ours. */
export function keyTarget(verb, spec, v, key) {
  const d = VERBS[verb].discrete ? 1 / (spec.count - 1) : spec.step || 0.05;
  if (VERBS[verb].pulse && (key === "Enter" || key === " ")) return "pulse";
  if (key === "ArrowRight" || key === "ArrowUp") return snap(verb, spec, v + d);
  if (key === "ArrowLeft" || key === "ArrowDown") return snap(verb, spec, v - d);
  if (key === "Home") return 0;
  if (key === "End") return 1;
  if (key === "Escape") return spec.rest;
  return null;
}

/** Pointer at p (viewBox units): the new value, or null (pulse verbs ignore position). */
export function pointTarget(verb, spec, p, vb) {
  const v = VERBS[verb].point(p, spec, vb);
  return v == null ? null : snap(verb, spec, v);
}
