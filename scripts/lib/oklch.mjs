/**
 * Design 27 — OKLCH helpers for the palette generator: gamut mapping, CVD simulation, CIEDE2000.
 * Base conversions and WCAG contrast live in color-math.mjs and are re-exported here.
 */
import { parseHex, rgbToHex, rgbToOklch, oklchToRgb, maxChroma, contrastRatio, computeApcaLc } from "./color-math.mjs";

export { parseHex, rgbToHex, rgbToOklch, oklchToRgb, maxChroma, contrastRatio, computeApcaLc };

const round = (v, d) => Number(v.toFixed(d));

/** C2: map OKLCH into sRGB by lowering chroma at fixed L and H. Returns the 8-bit colour that every check uses. */
export function gamutMap({ L, C, H }) {
  const l = Math.min(1, Math.max(0, L));
  const c = Math.max(0, Math.min(C, maxChroma(l, H)));
  const rgb = oklchToRgb({ L: l, C: c, H }).map((v) => Math.max(0, Math.min(255, Math.round(v))));
  return { L: l, C: c, H, rgb, hex: rgbToHex(rgb) };
}

/** CSS oklch() text for the final 8-bit colour, so the CSS value and the checked sRGB value agree (C3). */
export function oklchCss(rgb) {
  const { L, C, H } = rgbToOklch(rgb);
  return `oklch(${round(L, 4)} ${round(C, 4)} ${C < 1e-4 ? 0 : round(H, 2)})`;
}

const lin = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const enc = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.max(v, 0) ** (1 / 2.4) - 0.055);

// Machado, Oliveira & Fernandes 2009, severity 1.0, applied to linear RGB.
const CVD = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
export const CVD_KINDS = Object.keys(CVD);

/** Simulate a colour-vision deficiency on an sRGB [r,g,b] 0-255 colour. */
export function simulateCvd(rgb, kind) {
  const m = CVD[kind];
  if (!m) throw new Error(`Unknown CVD kind: ${kind}`);
  const v = rgb.map(lin);
  return m.map((row) => Math.max(0, Math.min(255, enc(Math.min(1, Math.max(0, row[0] * v[0] + row[1] * v[1] + row[2] * v[2]))))));
}

function rgbToLab(rgb) {
  const [r, g, b] = rgb.map(lin);
  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

/** CIEDE2000 colour difference between two sRGB colours (kL = kC = kH = 1). */
export function deltaE2000(rgb1, rgb2) {
  const [L1, a1, b1] = rgbToLab(rgb1);
  const [L2, a2, b2] = rgbToLab(rgb2);
  const rad = Math.PI / 180;
  const Cbar = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cbar ** 7 / (Cbar ** 7 + 25 ** 7)));
  const ap1 = (1 + G) * a1, ap2 = (1 + G) * a2;
  const C1 = Math.hypot(ap1, b1), C2 = Math.hypot(ap2, b2);
  const hue = (b, a) => { if (a === 0 && b === 0) return 0; const h = Math.atan2(b, a) / rad; return h < 0 ? h + 360 : h; };
  const h1 = hue(b1, ap1), h2 = hue(b2, ap2);
  const dL = L2 - L1, dC = C2 - C1;
  let dh = 0;
  if (C1 * C2 !== 0) { dh = h2 - h1; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360; }
  const dH = 2 * Math.sqrt(C1 * C2) * Math.sin((dh / 2) * rad);
  const Lb = (L1 + L2) / 2, Cb = (C1 + C2) / 2;
  let hb = h1 + h2;
  if (C1 * C2 !== 0) { hb = Math.abs(h1 - h2) <= 180 ? hb / 2 : (hb < 360 ? (hb + 360) / 2 : (hb - 360) / 2); }
  const T = 1 - 0.17 * Math.cos((hb - 30) * rad) + 0.24 * Math.cos(2 * hb * rad) + 0.32 * Math.cos((3 * hb + 6) * rad) - 0.2 * Math.cos((4 * hb - 63) * rad);
  const dTheta = 30 * Math.exp(-(((hb - 275) / 25) ** 2));
  const Rc = 2 * Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (Lb - 50) ** 2) / Math.sqrt(20 + (Lb - 50) ** 2);
  const Sc = 1 + 0.045 * Cb, Sh = 1 + 0.015 * Cb * T;
  const Rt = -Math.sin(2 * dTheta * rad) * Rc;
  return Math.sqrt((dL / Sl) ** 2 + (dC / Sc) ** 2 + (dH / Sh) ** 2 + Rt * (dC / Sc) * (dH / Sh));
}
