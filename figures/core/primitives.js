// Cutfold primitives: each returns SVG markup with solid fills only. Tones: ground, paper, shadow, ink, accent.
// Angles are degrees clockwise from 12 o'clock.
const n = (x) => +(+x).toFixed(1);
const c = (tone = "paper") => ` class="${tone[0]}"`;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const pt = (cx, cy, r, a) => [n(cx + r * Math.sin((a * Math.PI) / 180)), n(cy - r * Math.cos((a * Math.PI) / 180))];
export const group = (markup, transform = "") => (transform ? `<g transform="${transform}">${markup}</g>` : markup);
export const rot = (a, cx, cy) => `rotate(${n(a)} ${n(cx)} ${n(cy)})`;
export const move = (x, y) => `translate(${n(x)} ${n(y)})`;

export const slab = (x, y, w, h, { r = 0, tone } = {}) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${r ? ` rx="${n(r)}"` : ""}${c(tone)}/>`;
export const disc = (cx, cy, r, tone) => `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}"${c(tone)}/>`;
const loop = (cx, cy, r) => `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`;
export const ring = (cx, cy, r, w, tone) => `<path fill-rule="evenodd" d="${loop(cx, cy, r)}${loop(cx, cy, r - w)}"${c(tone)}/>`;
export const capsule = (x1, y1, x2, y2, w, tone) => {
  const len = Math.hypot(x2 - x1, y2 - y1), a = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return `<rect x="${n(-w / 2)}" y="${n(-w / 2)}" width="${n(len + w)}" height="${n(w)}" rx="${n(w / 2)}" transform="translate(${n(x1)} ${n(y1)}) rotate(${n(a)})"${c(tone)}/>`;
};
export const cord = (x1, y1, x2, y2, w = 6, tone = "ink") => capsule(x1, y1, x2, y2, w, tone);
const big = (a0, a1) => (Math.abs(a1 - a0) > 180 ? 1 : 0);
export const wedge = (cx, cy, r, a0, a1, tone) =>
  `<path d="M${n(cx)} ${n(cy)}L${pt(cx, cy, r, a0)}A${n(r)} ${n(r)} 0 ${big(a0, a1)} 1 ${pt(cx, cy, r, a1)}Z"${c(tone)}/>`;
export const arc = (cx, cy, r, w, a0, a1, tone) =>
  `<path d="M${pt(cx, cy, r, a0)}A${n(r)} ${n(r)} 0 ${big(a0, a1)} 1 ${pt(cx, cy, r, a1)}L${pt(cx, cy, r - w, a1)}A${n(r - w)} ${n(r - w)} 0 ${big(a0, a1)} 0 ${pt(cx, cy, r - w, a0)}Z"${c(tone)}/>`;
// Radial bars from r outward by h: n bars spread over [a0, a1] (both ends included).
export const rule = (cx, cy, r, h, count, a0, a1, w = 6, tone = "ink") => {
  let out = "";
  for (let i = 0; i < count; i++) {
    const a = count > 1 ? lerp(a0, a1, i / (count - 1)) : a0;
    out += `<rect x="${n(-w / 2)}" y="${n(-r - h)}" width="${n(w)}" height="${n(h)}" transform="translate(${n(cx)} ${n(cy)}) rotate(${n(a)})"${c(tone)}/>`;
  }
  return out;
};
// Evenly spaced bars round a full circle: gear teeth, reel spokes.
export const teeth = (cx, cy, r, h, count, w, tone, a0 = 0) => rule(cx, cy, r, h, count, a0, a0 + 360 - 360 / count, w, tone);
export const grid = (x, y, cols, rows, cw, ch, gap, tone, on = () => true) => {
  let out = "";
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (on(i, j)) out += slab(x + i * (cw + gap), y + j * (ch + gap), cw, ch, { tone });
  return out;
};
export const fold = (points, tone) => `<polygon points="${points.map(([x, y]) => `${n(x)},${n(y)}`).join(" ")}"${c(tone)}/>`;
// The Cutfold lift: a hard, unblurred copy of the part offset down-right in the shadow tone.
export const lift = (markup, d = 6) => `<g class="cf-sh" transform="translate(${d} ${d})">${markup}</g>${markup}`;
