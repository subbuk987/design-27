---
verb: recolor
family: refine
summary: Add or shift colour in a target, with a purpose for each change.
aliases: [recolour, change colours, shift colours, colour pass, new accent, swap accent]
writes: [target]
network: none
---

# /design27 recolor

Change where colour goes, or shift the palette, and give each change a reason.

Analogy: recolouring is moving the highlighter. Mark what matters, not every line.

## Keep identity

Use only the roles in `.design27/tokens/` (`color.*`), and the fonts, radii and spacing the system owns. Ask before you add a new hue, font or radius. If the user agrees to a new hue, run `/design27 palette` to make it, so contrast pairs are rebuilt. Never hand-type a new hex value into the target.

## Steps

1. Read the target and the colour tokens. Tell the user which files you will edit.
2. Write the purpose of each colour change in one line (for example "accent marks the one main action").
3. Map every colour in the target to a role token. Replace raw values with the role.
4. Check both light and dark, if the palette has both.
5. Do not use colour as the only signal. Pair status colours with an icon or text.
6. Run `/design27 check <target>`. Contrast findings are P0. Fix them, then run it once more.

## Done when

- The target uses role tokens only.
- Every text and UI pair passes its contrast minimum in each scheme.

End with the receipt: files edited, the check result, the next command.
