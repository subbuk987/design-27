---
verb: logo
family: make
summary: Geometric mark, outlined wordmark, lockups and the full favicon set.
aliases: [logomark, wordmark, favicon, brand mark, logotype, app icon, make a logo]
writes: [.design27/logo/mark.svg, .design27/logo/mark-black.svg, .design27/logo/mark-white.svg, .design27/logo/wordmark.svg, .design27/logo/lockup-horizontal.svg, .design27/logo/lockup-horizontal-black.svg, .design27/logo/lockup-horizontal-white.svg, .design27/logo/lockup-stacked.svg, .design27/logo/icon.svg, .design27/logo/favicon.ico, .design27/logo/apple-touch-icon.png, .design27/logo/icon-192.png, .design27/logo/icon-512.png, .design27/logo/icon-maskable-512.png, .design27/logo/head.html, .design27/logo/manifest.icons.json, .design27/logo/usage.html, .design27/logo/LICENSES.md]
network: [fonts.googleapis.com, fonts.gstatic.com]
---

# /design27 logo

Make a logo set for the brand: a geometric mark, the name outlined from a real font, lockups, and every favicon file.

## Run

```
npx design27 logo "<brand name>" [--category <c>] [--style <words>] [--seed <n>] [--font-file <ttf>] [--offline] [--yes]
```

- Name, category and style come from the flags, else from `.design27/brief.json` (`category`, `tone`).
- Colours come from `.design27/tokens/` (accent, ink, surface). Run `/design27 palette` first for brand colours.
- The font comes from the type tokens (display or heading family), then Inter, then Noto Sans. `--font-file` uses your own TTF instead and never fetches.
- `--offline` makes any font fetch a hard error; the cache or `--font-file` must have the font.
- A different `--seed` gives a different mark. Same inputs give the same files.

## What it checks

- Every glyph of the name is in the font. If not, it tries the next font. If no font has them, it stops (exit 2) and names each missing glyph. It outlines Latin, Greek and Cyrillic only; set other scripts as live text.
- The mark: a container plus 1-3 cut-out primitives, one symmetry axis, one corner family. Category picks a descriptive cue; negative categories (debt, pest control) get an abstract cue. Soft style words give round shapes; strong words give angular shapes.
- Small-size test at 16 and 32 px: the same shapes and holes as full size, at most 3 shapes, no part under 1 px. A mark that fails is dropped for the next candidate.
- SVG hygiene: `viewBox`, `xmlns`, `role="img"` with `<title>`, paths only (no `<text>`, raster or filters), coordinates on a 0.5 grid, no stretch.
- Favicon set: `favicon.ico` (16 + 32), `icon.svg` with a dark-mode style, apple-touch 180 opaque with art at 140, 192 and 512 PNG, maskable 512 with art inside the safe zone.

## After it runs

1. Copy `head.html` tags into the page `<head>` and the icons to the site root.
2. Merge `manifest.icons.json` into the web manifest.
3. Wrap the logo link in `.logo-link` so it gets the focus ring.
4. Open `usage.html` to check the lockups, clear space and minimum sizes.

Do not claim the mark makes the brand more memorable or trusted. The rules are defaults from research, not proof of effect.

Ends with the 3-line receipt. Next: `/design27 page`.
