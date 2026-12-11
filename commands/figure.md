---
verb: figure
family: make
summary: One signature figure: illustration, diagram or hero art.
aliases: [illustration, hero art, diagram, drawing, artwork, art piece, graphic, pattern, visual, product demo, hero demo]
writes: [.design27/figures/<name>.svg, .design27/figures/<name>.html, .design27/figures/<name>.js, .design27/figures/cutfold.css, .design27/figures/cutfold/, .design27/demo/]
network: none
---

# /design27 figure

Make one signature figure for the page in the Cutfold style: a paper cut-out seen from the front, solid fills, and a hard offset shadow. The figure shows one real value of the product, and the user can move it with the pointer or the keyboard.

Analogy: a Cutfold figure is a pop-up card. The card has one tab, and when you pull the tab, the picture shows one fact about the product.

Two kinds:

- `--kind demo`: the hero of a Pitch (landing) page. It is a small working copy of the product's own screen.
- Cutfold (the default): art for a section break, an empty state, a 404 page or docs.

## Demo hero (`--kind demo`)

Analogy: the demo is a shop window. The visitor sees the product work before they walk in, and a card in the window says "sample".

```
brief.json.concept ──> figure --kind demo ──> .design27/demo/ ──> page ──> hero of index.html
  demoLabels (3)          3 states, slots       fragment.html         (Cutfold figure
  terms, metaphor         Sample data label     demo.css, demo.js      moves to a
                                                demo.html (preview)    section break)
```

1. Run `/design27 brief` first, so that `brief.json.concept` exists. The 3 state names come from `concept.carry.demoLabels`. Without them, the names are Idle, Alert and Resolved.
2. Tell the user it will write the files in `.design27/demo/`.
3. Run `npx design27 figure --kind demo`. If the files exist with other content, ask before you add `--yes`.
4. Run `npx design27 page`. On a Pitch page, the skeleton puts the demo in the hero. It moves any Cutfold figure to a section break below the proof.
5. Write the demo slots in the page (`demo-frame` and one per state). Use the product's own nouns and the concept terms. Use sample numbers that a real user of the product would see.
6. Keep the "Sample data" label visible. Do not remove it.
7. Size the frame's `aspect-ratio` to the tallest state. Give short states more rows or bigger type, so no state leaves an empty part of the panel.
8. Showpiece brief (`brief.json.expression` is `showpiece`): draw hero art and put the demo inside the scene. Follow `references/art.md`. Cutfold figures still go to section breaks.

The command checks these rules before it writes (`validateDemo` in `scripts/lib/demo-hero.mjs`):

| Rule | What it needs |
|---|---|
| `demo-sample-label` | Visible text "Sample data" in the panel. |
| `demo-three-states` | 3 states, and one radio switch for each state. |
| `demo-keyboard` | Native radios in a `fieldset` with a `legend`, each inside a `label`. No negative or positive `tabindex`. Tab goes to the group, arrows change the state. |
| `demo-reduced-motion` | A `prefers-reduced-motion: reduce` rule when the demo has a transition. |
| `demo-reserved-ratio` | An `aspect-ratio` on `.d27-demo-frame`. All states sit in one grid cell, so a state change does not move the page. |
| `demo-offline` | No network URL, `import`, `fetch` or `@import`. |

The states switch with CSS `:has()`, so the panel works without JavaScript. The small script adds `data-state` on the panel and a polite read-out of the new state. Style a state with `.d27-demo[data-state="<name>"]`. Colours and fonts come from `palette.css` and `type.css`.

## Run

1. Pick the figure. Use the name the user gives. If there is no name, run without one: the command picks from the brief (`.design27/brief.json`). Run `npx design27 figure --list` to see the catalogue.
2. Pick the mode. Use `informative` when the figure shows a value the user must understand. Use `decorative` when it is only art. Each figure has one mode only.
3. Tell the user it will write the files in `.design27/figures/`.
4. Run `npx design27 figure <name> [--mode informative|decorative]`. If a file exists with other content, ask before you add `--yes`.
5. Read the receipt. If it says the figure became decorative (A8), tell the user. Fix the palette, then run again.

## Put it on the page

On a Pitch page, the hero holds the demo, so put the Cutfold figure in the section break that `page` makes, or in an empty state, a 404 page or docs. On other pages, put the figure in the first viewport, beside or behind the H1. Do not put it between the H1 and the main button. Do not put it in a right rail or inside body text (A2, A3, A17).

```html
<link rel="stylesheet" href=".design27/figures/cutfold.css">
<div id="hero-figure" style="aspect-ratio: 3 / 2; position: relative">
  <img data-cf-static src=".design27/figures/gauge.svg" alt="Gauge: load as a share of capacity" width="480" height="320">
</div>
<script type="module">
  import { create } from "./.design27/figures/gauge.js";
  create(document.getElementById("hero-figure"));
</script>
```

- Keep the static `<img data-cf-static>` inside the mount element: visitors without JavaScript (or before the module loads) still see the figure, and `create()` replaces it.
- For a page with no script, use `<name>.svg` inline or as `<img alt="...">`.
- For React, use `Cutfold` from `figures/react/index.js` with `figure` and the same options.
- Write the read-out value in the page copy too when the figure is decorative.

## What you get

| File | Use |
|---|---|
| `<name>.svg` | Static figure at rest, with the palette theme inside. |
| `<name>.html` | Contact sheet: rest, answer, 160 px, grayscale, reduced motion, light, dark, keyboard focus. |
| `<name>.js` | `create(el, opts)` for the live figure. Returns `{ update(opts), destroy() }`. |
| `cutfold.css` | The 5 theme tokens from the palette, light and dark. |
| `cutfold/` | The runtime copy (engine and the figure). No network, no dependencies. |

## Rules the command keeps

- Solid fills only. No strokes, no line art, no text or images in the figure.
- The concept states "variable = X of the product" (A4).
- Informative parts have 3:1 contrast or more on light and dark. If not, the figure is decorative and the receipt says so (A8).
- One mode: decorative is `aria-hidden` with no focus; informative is `role="group"` with a label and a polite live read-out (A9).
- Keyboard: Tab focuses, arrows step, Home and End jump, Escape and blur rest (A10). A tap picks and holds (A11, A21).
- Pick zones are 24 px or more, or the figure becomes decorative (A12). Focus ring is 2 px with a 2 px offset (A13).
- Under reduced motion, a change lands in one frame (A14). No figure plays on its own, so no pause control is needed (A15, M2).
- Budgets: core 7 kB brotli or less, each figure 2.5 kB or less.
