---
verb: typeset
family: refine
summary: Fix text hierarchy, measure, size, weight and pairing in a target.
aliases: [fix typography, text hierarchy, type pass, line length, readability pass, fix headings]
writes: [target]
network: none
---

# /design27 typeset

Make the text easy to read and easy to scan.

Analogy: typesetting is arranging a shelf. Big books at the back, small ones in front, and every label faces out.

## Keep identity

Use only the families and the scale in `.design27/tokens/` (`font.*`). Ask before you add a family or a weight. To change the pairing, run `/design27 type`.

## Steps

1. Read the target and the type tokens. Tell the user which files you will edit.
2. Put every font size on the type scale. Use `rem`, not `px`, for text.
3. Keep body measure near 45-75 characters (`max-width` in `ch`).
4. Set line height by role: tighter for large headings, looser for body.
5. Make heading levels follow the document order. One `h1` per page.
6. Use `text-wrap: balance` on headings and `pretty` on short paragraphs, not on `*`.
7. Check that the text still works with user text spacing and at 200% zoom.
8. Run `/design27 check <target>`. Fix every P0 and P1, then run it once more.

## Done when

- All sizes come from the scale, and the hierarchy is clear at a glance.
- `check` shows no P0 or P1.

End with the receipt: files edited, the check result, the next command.
