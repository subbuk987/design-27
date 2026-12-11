// Cutfold theme: 5 tokens. The palette maps to them (scripts/lib/figure.mjs themeFromTokens).
export const TONES = ["ground", "paper", "shadow", "ink", "accent"];
export const LIGHT = { ground: "#d5d7dc", paper: "#fcfdff", shadow: "#7c8088", ink: "#1b1d22", accent: "#007d8d" };
export const DARK = { ground: "#313336", paper: "#212223", shadow: "#7c8088", ink: "#e5e8ee", accent: "#00c7df" };

const vars = (t) => TONES.map((k) => `--cf-${k}:${t[k]}`).join(";");

/** Theme tokens at zero specificity, so a page can override any of them. */
export const themeCss = (light = LIGHT, dark = DARK) =>
  `:where(.cf){${vars(light)}}` + (dark ? `@media (prefers-color-scheme:dark){:where(.cf){${vars(dark)}}}` : "");

/** Fills per tone (light values as fallbacks), the lift shadow, the focus ring and the hidden read-out. */
export const baseCss = () =>
  TONES.map((k) => `.cf .${k[0]}{fill:var(--cf-${k},${LIGHT[k]})}`).join("") +
  `.cf .cf-sh *{fill:var(--cf-shadow,${LIGHT.shadow})}` +
  // Paper-cut depth from CSS alone: a second, fainter step under the lift and a lit top edge on parts above it.
  // drop-shadow with no blur is one offset copy, so it stays cheap; lengths are user units, so it scales with the figure.
  `.cf .cf-sh{filter:drop-shadow(3px 3px 0 color-mix(in srgb,var(--cf-shadow,${LIGHT.shadow}) 45%,transparent))}` +
  `.cf .cf-sh~.p{filter:drop-shadow(0 -1.5px 0 color-mix(in srgb,var(--cf-paper,${LIGHT.paper}),var(--cf-ink,${LIGHT.ink}) 18%))}` +
  "@media (forced-colors:active){.cf *{filter:none!important}}" +
  ".cf{display:block;width:100%;height:auto;overflow:hidden}" +
  `.cf:focus-visible{outline:2px solid var(--cf-ink,${LIGHT.ink});outline-offset:2px}` +
  ".cf-live{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}";

/** Inline style for one element: the 5 tokens as custom properties. */
export const themeStyle = (t) => vars(t);
