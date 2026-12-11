---
verb: palette
family: make
summary: Colour system with OKLCH scales, light and dark roles that pass WCAG contrast, and chart sets.
aliases: [colors, colours, color scheme, colour palette, theme colors, brand colours]
writes: [.design27/tokens/color.tokens.json, .design27/palette.css, .design27/swatches.html]
network: none
---

# /design27 palette

Make the colour system for the project. The command writes real files. It does not guess.

Analogy: the palette is a paint shop that mixes each tin, then tests it under the inspector's light before it leaves the shop.

```
mood / anchor / category + seed
        |
        v
  OKLCH scales (11 steps, fixed hue)
        |
        v
  roles, light and dark  --->  WCAG gate on sRGB values  --fail-->  move L at fixed hue
        |                                                              |
        v                                        <---------------------+
  CVD check, chart sets
        |
        v
  color.tokens.json + palette.css + swatches.html + receipt
```

## Run

```
npx design27 palette [--mood "<words>"] [--anchor <#hex>] [--category <word>] [--locale <code>] [--aaa] [--seed <s>] [--yes] [--json]
```

1. Read `.design27/brief.json` if it exists. The command uses its `category`, `tone` and `locale` as defaults.
2. Use `--anchor` when the brand has a colour. The command keeps its hue.
3. Use `--mood` for a new brand. Mood words set chroma and lightness. They do not set hue.
4. Use `--aaa` for long reading or a Guide surface. Body text then needs 7:1.
5. Tell the user which files the command will write. Then run it.
6. Read the receipt. Report each lightness shift and each `review` line to the user.

## What the files hold

- `tokens/color.tokens.json`: DTCG tokens. Groups: `scale.accent`, `scale.neutral`, `light.*`, `dark.*`, `chart.sequential`, `chart.diverging`, `chart.categorical`. Each `$value` is the sRGB hex that the gate measured. `$extensions.design27.oklch` is the same colour in OKLCH.
- `palette.css`: `--d27-*` custom properties. Roles use `light-dark()` with `color-scheme: light dark` on `:root`. A hex fallback serves old browsers. `data-theme="light|dark"` on `<html>` forces a mode.
- `swatches.html`: every checked pair with its WCAG ratio. The APCA column is advisory only.

Roles: `bg`, `surface`, `raised`, `text`, `muted`, `border` (decorative), `border-strong` (control edges), `accent`, `on-accent`, `link`, `focus`, `success`, `warning`, `danger`, `info`.

## Hard gate (exit 2, nothing written)

- Contrast is measured on the final sRGB value, and the CSS OKLCH value must be the same colour (C3).
- `text`, `muted`, `link` on `bg`, `surface`, `raised`: 4.5:1. Accent as large text: 3:1 (C4, C7).
- `border-strong`, `focus` and status marks on every surface: 3:1 (C5).
- `--aaa`: text 7:1, large text 4.5:1 (C6).
- Status colours always come with a mark. Put `data-status="success|warning|danger|info"` on the element. The CSS adds a symbol that screen readers read as a word (C10).
- Accent fill 3:1 on every surface, its label 4.5:1. Neutral roles stay near grey (C11).
- Sequential chart colours change lightness one way and span 0.5. Diverging sets have a light grey midpoint and mirrored steps (C14).

A colour that cannot pass as given, for example a `#FFFF00` accent on a light page, moves in lightness at the same hue. The receipt reports the move.

## Defaults the receipt names (you can override)

- Dark mode is rebuilt from the scales, never inverted. Dark base L 0.17, raised surfaces +0.04 L.
- Status pairs keep a lightness gap of 0.15 after colour-blindness simulation.
- The categorical chart set is reviewed for close pairs. Add labels or patterns when the receipt flags it.
- For `zh`, `ja` and `ko` locales, review red and green meaning and white-heavy surfaces.

## Rules for the agent

- Use the `--d27-*` variables. Do not write raw colour values in the page.
- Underline links in body text. The CSS does this by default.
- For hover tints, use `color-mix(in oklab, var(--d27-accent), black 10%)`. Then check the label contrast again.
- Never say that a colour causes trust, calm or sales. Never call the output "WCAG 3 compliant".
- Next: `/design27 type`.
