# Cutfold figures

Cutfold is the figure kit of Design 27. The style is a paper cut-out seen from the front: solid fills, a hard offset "lift" shadow, no wireframe, no isometric line art.

Analogy: the kit is a box of cut paper shapes and a few hinges. A figure file is the recipe. It says which shapes to cut, where to glue them, and which hinge the user can move.

```mermaid
flowchart LR
  F["catalog/name.js<br/>build(kit, opts)"] --> S["spec<br/>rest, draw, readout"]
  K["core/primitives.js<br/>12 shapes"] --> F
  V["core/verbs.js<br/>8 verbs"] --> E
  S --> E["core/engine.js"]
  T["core/theme.js<br/>5 tokens"] --> E
  E --> R["renderSvg: static SVG"]
  E --> C["create(el): live figure"]
  C --> X["react/index.js: Cutfold"]
```

## Folders

| Path | What it holds |
|---|---|
| `core/primitives.js` | The 12 primitives and small helpers. |
| `core/verbs.js` | The 8 verbs: pointer and keyboard to a value `v` in [0, 1]. |
| `core/theme.js` | The 5 theme tokens and the base CSS. The CSS adds a second, fainter lift step and a lit top edge from the tokens; forced colours turn both off. |
| `core/engine.js` | `renderSvg`, `create`, `setup`. One shared animation loop. |
| `catalog/*.js` | One file per figure. No imports. |
| `react/index.js` | `Cutfold` React wrapper. React comes from the host project. |

## Add a figure

1. Pick the object from `.arena/research/notes/hairline.md` Part 5. Use the name, verb and concept there. Do not reuse a hairline object.
2. Create `figures/catalog/<name>.js`. The file name and `name` must match. Do not import anything: the kit comes in as `k`.
3. Write the default export in this shape:

```js
export default {
  name: "spirit-level",                 // kebab-case, unique
  domain: "devtools lint quality code", // words that pickFigure matches against the brief
  concept: "Tip: a bubble level on a plank ... variable = lint score of the codebase", // must contain "variable ="
  verb: "tip",                          // aim | level | pick | tip | route | scrub | reveal | pulse
  viewBox: "0 0 480 320",               // 3:2, or a square "0 0 N N"
  build(k, opts) {
    const still = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }); // parts that never move: build once
    return {
      rest: 0.5,                        // value at rest (Escape, blur, mouse leave)
      answer: 0.8,                      // value for the contact sheet "answer" frame (optional, default 1)
      draw: (s) => still + k.lift(k.slab(80, 150 + s.v * 20, 320, 24, { r: 6 })),
      readout: (s) => `${Math.round((s.v - 0.5) * 2 * 10) / 10}°`, // short text for the live region
    };
  },
};
```

4. Run `node scripts/d27-cli.mjs figure <name>` in a temp folder. Open the contact sheet `.design27/figures/<name>.html` and look at every frame.
5. Add your eval cases in `evals/cases/figures-<owner>.mjs`. The catalogue check in `evals/cases/figures.mjs` already validates every file in `catalog/`.

You do not edit a registry. `scripts/lib/figure.mjs` loads every file in `catalog/` on import.

## The state `s` that `draw` and `readout` get

| Field | Meaning |
|---|---|
| `s.v` | The shown value, 0 to 1. It eases toward the target, so `draw` is called for every frame. |
| `s.i` | The step index for `pick` and `route` (`round(v * (count - 1))`). |
| `s.pulse` | For `pulse`: 1 at the tap, then down to 0 in about 1.2 s. |
| `s.count` | For `pulse`: how many pulses so far. |

`draw` must be a pure function of `s`. It returns SVG markup (a string). Keep the parts that never move outside `draw`.

## Spec fields the verbs read

| Verb | Pointer does | Spec fields |
|---|---|---|
| `aim` | Turns toward the pointer around `pivot`. | `pivot: [x, y]`, `arc: [a0, a1]` (degrees clockwise from 12 o'clock) |
| `level` | Pointer height sets `v` (top is 1). | `span: [y0, y1]` (optional) |
| `pick` | Picks the step under the pointer. | `count` (2 or more), `axis: "x"\|"y"`, `span` |
| `tip` | Pointer x sets `v`. | `span: [x0, x1]` (optional) |
| `route` | Sends the signal to the stop under the pointer. | `count`, `axis`, `span` |
| `scrub` | Pointer x sets `v`. | `span` (optional) |
| `reveal` | Opens as the pointer comes near `pivot`. | `pivot`, `reach` (default 200) |
| `pulse` | A tap, Enter or Space fires once. | none |

Keyboard, the same for every verb: Tab focuses, arrows step (`step`, default 0.05, or one step for `pick` and `route`), Home and End jump to 0 and 1, Escape rests. Blur also rests.

## Primitives (`k.*`)

All shapes are solid fills. `tone` is one of `ground`, `paper` (default), `shadow`, `ink`, `accent`. Angles are degrees clockwise from 12 o'clock.

| Primitive | Signature |
|---|---|
| slab | `slab(x, y, w, h, { r, tone })`: a rectangle, `r` rounds the corners |
| disc | `disc(cx, cy, r, tone)` |
| ring | `ring(cx, cy, r, width, tone)`: a filled band, not a stroke |
| capsule | `capsule(x1, y1, x2, y2, width, tone)`: a bar with round ends |
| wedge | `wedge(cx, cy, r, a0, a1, tone)`: a pie slice |
| arc | `arc(cx, cy, r, width, a0, a1, tone)`: a thick curved band |
| cord | `cord(x1, y1, x2, y2, width = 6, tone = "ink")`: a thin capsule for strings and tape |
| teeth | `teeth(cx, cy, r, h, count, width, tone, a0)`: bars round a full circle (gear teeth, spokes) |
| grid | `grid(x, y, cols, rows, cw, ch, gap, tone, on(i, j))`: a field of small slabs |
| rule | `rule(cx, cy, r, h, count, a0, a1, width, tone)`: tick marks along an arc |
| fold | `fold([[x, y], ...], tone)`: any cut polygon |
| lift | `lift(markup, depth = 6)`: the Cutfold shadow, a hard copy offset down-right |

Helpers: `group(markup, transform)`, `rot(a, cx, cy)`, `move(x, y)`, `pt(cx, cy, r, a) → [x, y]`, `lerp(a, b, t)`, `clamp(v, min, max)`.

## Rules every figure must pass

`validateFigure` in `scripts/lib/figure.mjs` checks these. The `figure` command refuses a figure that fails one.

| Rule | Check |
|---|---|
| FIG-SHAPE | The export has the shape above, and `build` returns `rest`, `draw`, `readout` (and `count` for `pick`/`route`). |
| FIG-SIZE | The file is 2.5 kB brotli or less. The core is 7 kB or less; all figures together 60 kB or less. |
| FIG-STYLE | No `stroke`, no `fill="none"`, no `<line>`, `<text>`, `<image>`, `<foreignObject>` or `<script>`. |
| A4 | The concept contains `variable = ...`. |
| A9 | The decorative render is `aria-hidden` with no role; the informative render has a role and a label. |
| A19 (advice) | 40 visible parts or fewer per frame (heuristic). |

Design rules to follow by eye (the contact sheet shows them):

- Scene = ground + actor + up to 2 props + one signal. Use `accent` for the signal only.
- The object must read in grayscale at 160 px. Shape carries identity; colour is only the accent (A20).
- Parts are 8 viewBox units or more on the short side. `cord` is the only thin part.
- Put `lift` on the paper parts that stand up from the ground. Do not lift ink or accent parts that sit on top.
- No autoplay. The engine has no ambient loop, so figures never need a pause control.

## Use from a page

`renderSvg(figure, { mode, value, label, palette, theme, bare })` returns a static SVG string. `create(el, figure, { mode, value, label, theme })` mounts a live figure and returns `{ update(opts), destroy(), value }`. The `figure` command writes `.design27/figures/<name>.js`, which exports `create(el, opts)` with the figure bound in.
