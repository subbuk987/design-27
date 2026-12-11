---
verb: polish
family: refine
summary: Fix alignment, spacing, states and small inconsistencies in a target.
aliases: [tidy up, clean up, finishing pass, fix spacing, refine details, final pass]
writes: [target]
network: none
---

# /design27 polish

A finishing pass. Fix the small faults that make a page look unfinished. Do not change what the page is.

Analogy: polish is ironing a shirt. Same shirt, no new buttons, just no creases.

## Keep identity

Use only what the system owns: the colours, fonts, radii, spacing steps and motion in `.design27/tokens/`. Ask before you add a new colour, font or radius. Do not change the copy meaning, the layout idea or the brand.

## Steps

1. Read the target and `.design27/tokens/`. Tell the user which files you will edit.
2. Snap stray spacing to the nearest token step. Align edges that almost line up.
3. Give every interactive element all its states: hover, focus-visible, active, disabled, and loading where it fetches.
4. Make repeated parts match: same radius, same gap, same icon size and stroke.
5. Fix orphans and widows in headings (`text-wrap: balance`) and ragged short lines in body text.
6. Remove leftovers: dead classes, commented-out blocks, duplicate rules you touched.
7. Run `/design27 check <target>`. Fix every P0 and P1, then run it once more.

## Done when

- No value in the target is outside the token set unless the user asked for it.
- `check` shows no P0 or P1.

End with the receipt: files edited, the check result, the next command.
