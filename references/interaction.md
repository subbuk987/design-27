# Interaction and UI motion

Load this file for controls, overlays, state changes and scroll effects. Motion must explain cause and effect or confirm an action. Otherwise, leave it out.

## 1. Frequency gate

Ask how often the user triggers the action.

| How often | Examples | Duration | Rule |
|---|---|---|---|
| Many times a day, or from the keyboard | Command palette, arrow keys in a list, tab switch, typing | 0 ms | Do not animate. Motion here feels like lag. |
| Direct feedback | Hover, press, toggle, checkbox | 120-200 ms | Ease out. Never block a second click. |
| Overlays | Popover, menu, tooltip, toast | 150-250 ms | Under 300 ms. Exit 25-30% faster than the entrance. |
| Sheets, drawers, modals | Side sheet, bottom sheet, dialog | 250-400 ms | The only UI motion that may pass 300 ms. |
| One proof moment | A first-load chart sweep on a Pitch page | 1.2-2.4 s, once | Stop it on any input. Skip it under reduced motion. |

## 2. Easing tokens

Declare the tokens in `:root`. Use only these names in the UI.

```css
:root {
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-out-soft: cubic-bezier(0.25, 1, 0.5, 1);
  --ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);
  --ease-exit: cubic-bezier(0.4, 0, 1, 1);
  --dur-fast: 140ms;
  --dur-overlay: 200ms;
  --dur-sheet: 320ms;
}
```

- Enter with `--ease-out`. Never use `ease-in` on an entrance; it feels broken at the start (`no-ease-in-ui-entrance`).
- Use `--ease-exit` only on exits.
- Use one easing family per product.

## 3. Origin and scale

- Never enter from `scale(0)` (`no-scale-zero-entrance`). Start at `scale(0.95)` with `opacity: 0`.
- Set `transform-origin` to the trigger side. A menu under a top-right button grows from `top right`.
- Centred modals grow from the centre.

## 4. Prefer transitions

Use CSS transitions for UI state. A transition can reverse in the middle; a keyframe animation jumps. Use `@starting-style` for the entrance of an element that just appeared.

```css
.menu {
  transform-origin: var(--origin, top right);
  transition: opacity var(--dur-overlay) var(--ease-out),
    transform var(--dur-overlay) var(--ease-out),
    display var(--dur-overlay) allow-discrete;
}
@starting-style {
  .menu:popover-open { opacity: 0; transform: translateY(-4px) scale(0.95); }
}
```

- Animate only `transform`, `opacity` and `clip-path`. Never animate width, height, top, left, margin or padding (`no-layout-thrash-transition`).
- Never write `transition: all` (`no-transition-all`).
- Do not set `will-change` for good. Add it during a drag and remove it after (`no-permanent-will-change`).

## 5. View Transitions

Use View Transitions for tab pills, layout toggles and route changes. Check for support first. Skip it under reduced motion.

```js
function swap(update) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !document.startViewTransition) return update();
  document.startViewTransition(update);
}
```

Give the shared element a unique `view-transition-name`. Keep the group duration at about 240 ms.

## 6. Hover

Gate hover effects. Touch screens have no real hover, and a sticky hover state confuses users.

```css
@media (hover: hover) and (pointer: fine) {
  .card:hover { transform: translateY(-2px); }
}
```

Never hide a needed action behind hover only. Show it on `:focus-visible` too.

## 7. Stagger and scroll

- Cap the total stagger of a list at 350 ms. Use about 40 ms per item, and stop adding delay after item 8.
- Put scroll-linked effects inside `@supports (animation-timeline: view())` and `@media (prefers-reduced-motion: no-preference)`.
- Content starts visible. Without support, nothing stays at `opacity: 0`.
- Never take over native scroll speed.

## 8. Reduced motion

Reduced motion means fewer and shorter animations. It does not mean zero (`require-reduced-motion`).
- Replace slides, zooms and parallax with a 150 ms fade or an instant swap.
- Keep feedback: focus rings, progress, checked states and error states.
- Stop auto-play and looping motion.

```css
@media (prefers-reduced-motion: reduce) {
  .menu, .sheet { transition-property: opacity; transition-duration: 150ms; }
  .scroll-fx { animation: none; }
}
```

## 9. Timing quick list

- Tooltip: 150 ms in. A second tooltip in the same group shows at 0 ms.
- Toast: 200 ms in, 150 ms out.
- Press: move down 1-2px or scale to 0.97, at about 100 ms.
- Overshoot springs: never on `opacity`. Opacity cannot go past 1.
