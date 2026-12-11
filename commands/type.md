---
verb: type
family: make
summary: Type system with up to 2 self-hosted font families, a fluid scale, metric-matched fallbacks and tokens.
aliases: [fonts, typography, typeface, font pairing, type scale, pick fonts, font system]
writes: [.design27/type.css, .design27/fonts/*.woff2, .design27/fonts/LICENSES.md, .design27/tokens/type.tokens.json, .design27/type-specimen.html, .design27/type-head.html, .design27/assets.lock.json]
network: [fonts.gstatic.com]
---

# /design27 type

Make the type system: a display face and a body face, a type scale, and the font files on disk.

Run:

```
npx design27 type [tone words] [--category <c>] [--keep "<Display>,<Body>"] [--seed <s>] [--offline] [--yes]
```

- Tone and category come from `.design27/brief.json` when you do not give them.
- `--keep` uses your own choice from the pinned index. One name means one family for both roles.
- `--seed` makes the pick and the scale repeatable. A new seed gives a new pair.
- `--offline` uses the cache only. A missing file is an error that names the file.

## What it does

1. Picks at most 2 families from `data/font-index.json` by persona (formal, neutral, friendly, technical, expressive, elegant). The body face is always an upright sans or serif. Finance, health, legal and government builds get no script or mono display face.
2. Fetches each latin WOFF2 file once from `fonts.gstatic.com`. Every file must match the SHA-256 in `data/manifest/fonts.json`. A mismatch stops the command.
3. Writes `@font-face` rules with `font-display: swap` and `unicode-range`, plus a local fallback face (`size-adjust`, ascent, descent and line-gap overrides) so the swap moves text less.
4. Writes a scale: body at 1rem or more, fluid `clamp()` steps with rem terms, max at most 2.5 times min.
5. Adds a reading mode: `<html data-reading="on">` gives a larger plain system face with wider letter and word spacing. Never offer a "dyslexia font"; the command refuses them.

## Hard gates (the command exits 2 and writes nothing)

- Body line-height 1.5 or more (unitless). Text measure 80ch or less.
- Font sizes in rem. Every `clamp()` has a rem term in min and preferred values. No viewport-only sizes.
- No blocklisted "dyslexia fonts".

Defaults the receipt names when you override them: 2 families, 120 KB of fonts, 2 preload tags.

## Rules for the agent

Ranges and the font list live in `references/craft.md`, section 1.

- Do not use a training-default face (Inter, Roboto, Space Grotesk, IBM Plex, Instrument Sans, Geist, DM Sans and the rest of the list) as the display face by default. When the pick lands on one, run `type` again with a new `--seed`, or `--keep` a face that fits the world. To keep it on purpose, tune its weight and tracking and say why in the receipt.
- Hero: H1 3x or more the sub-copy size, line-height 1.0-1.15, tracking -0.01em to -0.06em. 3 families at most on the page, mono included.
- Desk: set data text at 13-14px with `tabular-nums`. `body` stays at 16px.
- Do not set a long H1 (over 6 words) in a monospace display face. Mono letters are wide and even, so a long line reads as a heavy block. Use the display or body face. Keep mono for ids, numbers and short labels.
- Leave clear space between the H1 and the lead paragraph: 0.5em or more, for example `h1 + p { margin-block-start: 0.5em; }`.

## After it runs

- Put the contents of `.design27/type-head.html` in `<head>` and fix the paths for your server.
- Open `.design27/type-specimen.html` to see the scale and the fallback overlay.
- Keep `fonts/LICENSES.md` next to the font files.
- Next: `/design27 icons` (the icon stroke follows the body weight).

Say only what the files show. Do not claim that a face is more readable, that serif or sans reads faster, or that `font-display: swap` removes layout shift.
