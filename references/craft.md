# Craft: type, colour, AI tells, modern CSS

`page`, `type` and `check` load this file. The numbers are ranges measured on about 10 strong 2026 sites. They are defaults, not laws. To override one, give the reason and name it in the receipt.

## 1. Type

**Training defaults.** Models pick these faces first, so a display line in them reads as "not chosen". By default, do not use them as the display face: Inter, Inter Tight, Roboto, Arial, `system-ui`, Space Grotesk, IBM Plex (Sans, Serif, Mono), Instrument Sans, Geist, DM Sans, Poppins, Montserrat.
- This is a default, not a ban. They stay fine as body, UI or mono faces.
- Keep one as display only when the brand already owns it or the world needs it. Then tune it: a weight off 400/700 (for example 300, 510, 650) and the tracking below. Say why in the receipt.
- When `type` lands on one for the display role, run it again with a new `--seed`, or `--keep` a display face that fits the world.

**Hero ranges** (1440 wide):

| Measure | Range |
|---|---|
| H1 size : sub-copy size | 3x or more (strong sites: 3.5-5x) |
| H1 line-height | 1.0-1.15 (unitless) |
| H1 tracking | -0.01em to -0.06em at 48px and up; tighter as the size grows. Body tracking stays 0. |
| Families on the page | 3 at most: display + text + mono |
| Sub-copy | muted ink that still passes 4.5:1, 470-680px wide |

**Data UI (Desk).** Set tables, lists, filters and panels at 13-14px (`0.8125rem`-`0.875rem`) so a row stays on 1 line. `body` stays at 16px (`body-font-floor` H). Labels stay at 12px or more. Every number that changes or lines up uses `font-variant-numeric: tabular-nums`.

## 2. Colour

**Strategy before colours.** Pick one strategy, then run `palette`. Log it in one line: `colour: <strategy> - <reason from the world>`.

| Strategy | What it means | Fits |
|---|---|---|
| One accent | Neutral field; one accent for actions, focus and the selected item | Desk, Guide |
| Tinted field | Canvas and greys take the world's hue; one sharp accent | Most Pitch pages |
| Two inks | Two world colours share the work, for example ink and stamp red; states only besides | Editorial, print worlds |
| Flood | The world colour fills whole bands; ink sits on it at full opacity | Stage, launches |

**World-named tokens.** Name the raw colours after the world's material, then point the role tokens at them: `--ledger-paper`, `--stamp-red`, `--graphite`; `--surface-canvas: var(--ledger-paper)`. Never name them `--purple` or `--primary-500`.

**Light canvas.** Dark is the training default for dev tools. A light canvas (paper, bone, porcelain, chalk) is a real option. Let the world's material decide: paper worlds go light, phosphor worlds go dark. With no reason for dark, try light first.

## 3. The AI-tell cluster rule

Each tell alone can be fine. Count them on one page. **3 or more fails.** The `review` reviewer returns this count; count them yourself before `check`. Remove tells until 2 or fewer stay, starting with the cheapest.

1. A training-default display face at stock weight and tracking.
2. A purple, violet-to-cyan or blue-to-pink gradient, or blurred colour blobs.
3. Every section is a centred, full-width stack.
4. A grid of same-radius tiles that each hold only an icon, a title and one line.
5. A product mock in floating or tilted browser chrome over a glow.
6. A tracked-caps eyebrow over most headings.
7. "NEW", "BETA", "AI" pills or a "live" dot with no real state behind them.
8. Mono on nav, buttons or section labels (mono is for code, ids and numbers).
9. A coloured or italic-serif accent word inside a sans headline, more than once.
10. A border or card around every block, or coloured side stripes on cards.
11. Emoji as icons.
12. Number words where a numeral fits, or a noun-stack category headline.
13. A dark navy or charcoal ground with a faint grid and one neon accent.
14. A stock headline any rival could print ("Build faster", "The future of X").

## 4. Modern CSS policy

| Status (Baseline) | Rule | Examples |
|---|---|---|
| Widely | Use freely | OKLCH, `color-mix()`, `light-dark()`, `text-wrap: balance`, `:has()`, nesting, `@layer`, container queries, subgrid, `<dialog>` |
| Newly | Only inside `@supports`, over a default that works | same-document view transitions, scroll-driven animations, popover, `@starting-style`, `@property`, anchor positioning, `field-sizing` |
| Limited | Polish only; never carries content or navigation | cross-document view transitions, `text-wrap: pretty`, `interpolate-size`, customizable `<select>` |

**Cheap premium set.** Add these first:
- `text-wrap: balance` on h1-h3.
- Fallback faces with `size-adjust` (`type` writes them), so the font swap moves little.
- A short `@starting-style` fade on dialogs and popovers.
- A scroll-driven edge fade on sideways scrollers.
- One view transition on the demo hero's state change. Move focus to the new state; a view transition does not.

Write `transition-behavior: allow-discrete` as its own line, not inside the `transition` shorthand. Put `animation-timeline` after the `animation` shorthand. Give `content-visibility: auto` a `contain-intrinsic-size`. Keep every `view-transition-name` unique. Put `color-scheme` on `:root` (`color-scheme-on-root`). Under reduced motion, skip view transitions and scroll animations.

## 5. Selects

Keep the native `<select>`; do not build a JS listbox. Style it as progressive enhancement. Browsers without support show the OS select. The fine-pointer gate keeps the native picker on phones.

```css
@supports (appearance: base-select) {
  @media (pointer: fine) {
    select, ::picker(select) { appearance: base-select; }
    select { border: 1px solid var(--rule, currentColor); border-radius: var(--radius, 4px); padding: 0.5em 0.75em; }
    ::picker(select) { border: 1px solid var(--rule, currentColor); background: var(--surface-canvas); }
  }
}
```
