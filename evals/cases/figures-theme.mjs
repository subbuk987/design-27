import fs from "node:fs";

// Cutfold theme depth (round 5): a layered lift and a lit top edge from CSS alone, token-driven, off under forced colours.
const depth = (css) => {
  const sh = /\.cf \.cf-sh\{filter:drop-shadow\(([\d.]+)px ([\d.]+)px 0 [^}]*var\(--cf-shadow/.exec(css);
  const hi = /\.cf \.cf-sh~\.p\{filter:drop-shadow\(0 -[\d.]+px 0 [^}]*var\(--cf-paper[^}]*var\(--cf-ink/.test(css);
  const forced = /@media \(forced-colors:active\)\{[^}]*filter:none/.test(css);
  const cheap = !/url\(|blur\(|feTurbulence|drop-shadow\([^)]*px [^)]*px [1-9]/.test(css);
  return { ok: !!sh && +sh[1] > 0 && +sh[2] > 0 && hi && forced && cheap, sh: !!sh, hi, forced, cheap };
};

export default async function ({ assert, fx }) {
  const { baseCss } = await import("../../figures/core/theme.js");
  const flat = depth(fs.readFileSync(fx("figures/theme-flat.css"), "utf8"));
  const layered = depth(fs.readFileSync(fx("figures/theme-layered.css"), "utf8"));
  const live = depth(baseCss());
  assert("Cutfold Theme depth: a one-step flat lift fails; baseCss has a 2-step unblurred lift, a token-driven top edge, and drops both under forced-colors",
    !flat.ok && layered.ok && live.ok, JSON.stringify({ flat, layered, live }));
}
