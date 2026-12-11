# Mascot: a static brand mascot

Load this file only when the brief asks for a brand mascot. This file covers a static SVG mark. For a character in showpiece hero art and its motion, also load [art](art.md).

## 1. Concept: two nouns

Do not add generic animal parts (cat ears, fox tails, rosy cheeks) to a product that is not an animal. Fuse two nouns instead:
- **Noun A:** the object the product lives in, for example a padlock, a ferry hull, a seed jar.
- **Noun B:** a living cue that makes it a character, for example a keyhole eye, a gauge-needle pupil, a sprout brow.

Write the two nouns down before you draw. Then ask: would this shape still fit a competitor in another field? If yes, change the nouns.

## 2. Anatomy

- Build from 3-5 simple shapes: circles, rounded rectangles, one triangle.
- Give 70% of the area to one calm main mass. Give 30% to one off-centre hook that shows which way it faces.
- Tilt the main mass 3-6 degrees, so it does not stand like a stiff T.
- Make the outer stroke 1.5x the inner strokes.
- For warm targets, make the head 40% or more of the height and the eyes large. For trust targets, make the head smaller and the eyes higher.

## 3. Cutout silhouette

The mark must read at 64, 32 and 16 px. Eyes and the signature glyph must stay as holes, not vanish into a blob (`mascot-16px-cutout-collapse`).
- Never use `filter: brightness(0)` for a silhouette. It turns the eyes black too (`no-blind-silhouette-filter`).
- Drive every fill from tokens. In the silhouette, set the body to the ink and set `--m-cut` to the tile background.

```css
.m-fill { fill: var(--m-fill, #2f6f5e); }
.m-cut { fill: var(--m-cut, #f4efe4); }
.sil { --m-fill: var(--sil-ink); --m-cut: var(--sil-bg); }
```

- Over a photo or texture, use an SVG `<mask>`: white for the body, black for the eyes and glyph.
- In a 400-unit viewBox, keep eyes 36 units wide or more, and strokes and gaps 25 units or more. That is about 1px at 16px.

## 4. Layers

Name the parts with `<g id>` layers. Use 4 or more, for example `#shadow`, `#body`, `#face`, `#eyes`, `#signal` (`require-svg-named-groups`). Put `data-d27-mascot` on the root `<svg>` and set an explicit `viewBox`.

## 5. Colour

Use 3-4 token colours:
1. `--m-fill`: the body, from the material of Noun A.
2. `--m-shade`: 12-18% darker, for the underside.
3. `--m-screen`: the face plate, 3:1 or more against the body.
4. `--m-cut`: the eyes and glyph, 7:1 or more against the face plate.

Take the colours from the brief world. Do not use the generic charcoal + orange default.

## 6. Web export

- Export clean SVG: no editor metadata, no embedded bitmaps, no external links.
- Give the inline SVG `role="img"` and an `aria-label`, or `aria-hidden="true"` when text beside it names it.
- Make a favicon from the silhouette: `<link rel="icon" href="/mascot-16.svg" type="image/svg+xml">`.
- Draw a separate 16px version if the large one blurs. Snap 1px strokes to .5 coordinates.
- Check the mark at 64, 32 and 16 px on a light tile and a dark tile.
