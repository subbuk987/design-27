---
verb: icons
family: make
summary: One open icon family (Lucide, Tabler or Phosphor), pinned, sanitised and tuned to the brand's type weight.
aliases: [icon set, iconography, glyphs, svg icons, pictograms, symbols]
writes: [.design27/icons/*.svg, .design27/icons/sprite.svg, .design27/icons/index.js, .design27/icons/icons.css, .design27/icons/contact.html, .design27/icons/LICENSES.md, .design27/icons/icons.json, .design27/assets.lock.json]
network: cdn.jsdelivr.net
---

# /design27 icons

Make the icon set for the project. Design 27 takes one open family at an exact version, cleans every file, and restyles it to match the body text.

Analogy: the icons come from a trusted shop with a sealed label (the SHA-256). We check the seal, wash each item, and then cut it to the brand's size.

## Run

1. Pick the nouns the page needs (for example `home search menu close user mail`). Run `npx design27 icons --help` for the full noun list.
2. Pick one family: `lucide` (default), `tabler` or `phosphor`. Use one family per project. Never mix two.
3. Tell the user it will write `.design27/icons/` and `.design27/assets.lock.json`, and fetch from `cdn.jsdelivr.net`.
4. Run `npx design27 icons <noun...> --set <family>`. Add `--offline` when the network is not allowed.
5. If the files exist with other content, ask the user before you add `--yes`.
6. Link `icons.css`. Use the sprite (`<use href="#d27-home"/>`), the SVG files, or `Icon` from `index.js` in React.
7. Run `npx design27 icons --audit <page.html>` after the page has icons, then `/design27 check`.

## Options

| Flag | Effect |
|---|---|
| `--weight <n>` | Body font weight. It sets the stroke. Default: the type tokens, else 400. |
| `--size <px>` | Icon size. Default 24. Below 16 px is for information only. |
| `--radius 0..3` | Corner radius family. `0` gives sharp caps and joins. |
| `--style solid` | Filled icons at rest. The receipt names this override. |
| `--from <dir>` | Read SVGs from a local copy of the package. The sanitiser still runs. |
| `--offline` | Never fetch. A missing file is a hard error that names the file. |

## Rules it keeps

- Every file passes the sanitiser: only shape elements and geometry attributes stay. No script, event handler, link, `<use>`, `foreignObject`, style or `url()` reaches the project. DOCTYPE, CDATA and files over 8 KB are refused.
- Every icon has a non-zero `viewBox`; a file without one is refused.
- One stroke width per set, on the root. The stroke follows the body weight: 300 is 1.5, 400 is 1.75, 500 is 2, 600 is 2.25, 700 is 2.5. Dark mode uses 0.25 less. At small sizes the stroke grows so the line stays at least 1.5 px.
- Phosphor has no live stroke. Design 27 picks the light, regular or bold folder from the body weight.
- Paint is `currentColor` only, so icons take the text colour.
- Outline at rest. `<noun>-filled.svg` is only for state (selected, active, `aria-current`).
- Icon-only buttons and links are only for search, home, print, close and menu, each with `aria-label`. Every other icon needs visible text beside it. The audit flags the rest.
- Icon buttons reach 24 px, and 44 px on touch screens (`.d27-icon-btn`).

## Licences

`LICENSES.md` holds the licence file of the package as fetched. Lucide is ISC (with MIT for the icons that come from Feather). Tabler and Phosphor are MIT. Keep the file with the icons.

## Receipt

The command ends with three lines: files made, checks run, next command. A fourth line lists every file fetched from the network.
