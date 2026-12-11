---
verb: adapt
family: refine
summary: Make a target work at other sizes, inputs and contexts.
aliases: [responsive, make responsive, mobile layout, small screens, touch friendly, breakpoints]
writes: [target]
network: none
---

# /design27 adapt

Make the same page work on a phone, a wide screen, a keyboard, a touch screen and at high zoom.

Analogy: adapting is like water in different glasses. Same water, the shape follows the glass.

## Keep identity

Use only what the system owns: the colours, fonts, radii, spacing steps and motion in `.design27/tokens/`. Ask before you add a new colour, font or radius. Keep the section order unless the user agrees.

## Steps

1. Read the target. Tell the user which files you will edit and which sizes you will test (for example 360, 768, 1280, 1920 px wide).
2. Start from the smallest screen. Use fluid grids, `minmax()`, and container queries for components.
3. Make touch targets at least 24 by 24 CSS px; aim for 44 for main actions.
4. Clamp fluid type so the max is no more than 2.5x the min. Do not size text in `vw` alone.
5. Give images `width`, `height`, `srcset` and `sizes`. Keep the hero image eager.
6. Check that nothing hides on hover only. Every hover action also works with focus and tap.
7. Check reflow at 320 px wide and 200% zoom with no sideways scroll.
8. Run `/design27 check <target>`. Fix every P0 and P1, then run it once more.

## Done when

- The page works at each tested size, with keyboard and with touch.
- `check` shows no P0 or P1.

End with the receipt: files edited, the check result, the next command.
