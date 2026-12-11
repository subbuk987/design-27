---
verb: harden
family: refine
summary: Make a target survive worst-case data, errors, empty and loading states, and other languages.
aliases: [edge cases, error states, empty states, loading states, i18n, worst case data]
writes: [target]
network: none
---

# /design27 harden

Test the target with bad days, not good days, and fix what breaks.

Analogy: hardening is a crash test. You hit the car on purpose so nobody gets hurt later.

## Keep identity

Use only what the system owns: the colours, fonts, radii, spacing steps and motion in `.design27/tokens/`. Ask before you add a new colour, font or radius.

## Steps

1. Read the target. Tell the user which files you will edit. List every place that shows data.
2. Try long text: a 40-character word, a name three times longer, a title in German. Nothing may overflow or overlap.
3. Try no data: give each list and table an empty state that says what to do next.
4. Try slow data: give each fetch a loading state that keeps the layout size (no jump).
5. Try failure: give each action an error message in plain words, next to the field, linked with `aria-describedby`.
6. Try right-to-left text: use logical properties (`margin-inline`, `inset-inline`) and `dir="auto"` on user text.
7. Try large numbers, dates and currency through `Intl` formatters, not string joins.
8. Run `/design27 check <target>`. Fix every P0 and P1, then run it once more.

## Done when

- Each data place has an empty, loading and error state, and long or RTL text does not break the layout.
- `check` shows no P0 or P1.

End with the receipt: files edited, the check result, the next command.
