# Art: hero art and motion for a showpiece

Load this file when `brief.json.expression` is `showpiece`: the user asked for art, illustration, animation, play or "wow". The Hard Line does not change.

Analogy: the hero is a stage play. The art is the set and the light. The demo is the prop the actor holds. A prop on an empty stage is not a play.

## 1. Direct before you draw
Write 5 lines in `.design27/art-direction.md`:
1. **Subject:** one object or creature from `concept.metaphor`. For a character, use the two nouns in [mascot](mascot.md).
2. **Beat:** one verb that happens in the scene: the bird catches a bug, a red line on the board turns green.
3. **Planes:** back (sky, room, atmosphere), middle (the subject), front (the demo or a prop). The planes overlap.
4. **Light:** one source and its side. Every plane takes its tint from it. Shadows fall away from it.
5. **Colour:** palette roles only. The accent goes on the focal point. Back planes get less chroma and less contrast.

Swap test: recolour the scene for a competitor. If it still fits, change the subject or the beat.

## 2. Draw
- Inline SVG with a `viewBox`. One named `<g id>` per plane: `sky`, `far`, `subject`, `near`, `fx`. Add `data-art="hero"`.
- Build each form from big shapes first. Give each form 3 tones: base, shade on the side away from the light, a highlight on the side near it. Use outlines only as a deliberate style, never on every shape.
- Put detail only at the focal point (an eye, a hand, a screen). Keep the rest simple.
- The subject fills 40-60% of the art height. It may bleed off one edge. Leave no empty half.
- One texture at most: `feTurbulence` grain or a dot pattern, at 4-8% opacity, never behind text (`render-text-over-texture`).
- No text in the art: the headline stays HTML. Decorative art: `aria-hidden="true"`. Art with meaning: `role="img"` and a label.
- Budget: 24 kB or less for the hero SVG. No external files.

## 3. Compose with the demo
- Put the demo in the scene: on the front plane, held by the subject, or as the thing the light falls on. Never a lone card beside empty art.
- Size the demo frame to its tallest state. Give short states more rows or bigger type, so the panel has no empty part.
- 1440: the art spans 6-7 columns and may bleed off the right edge. The H1 stays clear of it.
- 390: the art goes below the main action. Crop to the subject with `preserveAspectRatio="xMidYMid slice"`. Keep it 60vh or less.

## 4. Motion score
| Layer | Motion | Limits |
|---|---|---|
| Entrance | Back to front: sky fades, subject rises 12-24 px, `fx` last | Stagger 60-90 ms, 1200 ms in total, plays once |
| Ambient | One loop: a blink, a breath, a float of 2-6 px | 3-8 s period; a pause button with `data-d27-pause` |
| Pointer | Planes shift 2, 6 and 12 px against the pointer | Only under `(pointer: fine)` |
| Scroll | One scroll-driven scene, for example the subject crosses a section | Inside `@supports (animation-timeline: view())`; the default is the end state |
| Beat | The story beat on click, hover or keys | Same result from the keyboard |

- Animate `transform` and `opacity` only. Use the motion tokens for durations and curves.
- Content is visible without script. Never hide text until an animation runs (`render-hidden-content`).
- Reduced motion: show the final frame. No loop, no parallax, no scroll scene. The beat still works without motion.
- A loop with no way to stop it fails `infinite-animation-needs-pause`.

## 5. Look, then judge
Run `check <page> --full`, then open the 1440 and 390 renders and look at them.
- **Squint:** the subject reads in 1 second.
- **Small view:** at 320 px wide, the hero still shows the subject and the H1.
- **Story:** a stranger can say the beat in one sentence.

Common failures: a small subject in a large empty space, every shape in one tone, outlines on everything, gradient blobs, stock icons used as art, art that covers the H1, motion with no beat.
