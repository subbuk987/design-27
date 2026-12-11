---
verb: bolder
family: refine
summary: Raise impact using what the system already owns.
aliases: [more impact, louder, stronger, punchier, make it pop, more presence]
writes: [target]
network: none
---

# /design27 bolder

Make the target hit harder without adding new parts to the system.

Analogy: turn up the volume on the band you have. Do not hire a new band.

## Keep identity

Use only what the system owns: the colours, fonts, radii, spacing steps and motion in `.design27/tokens/`. Ask before you add a new colour, font or radius.

## Steps

1. Read the target and the tokens. Name the one thing the page must say first. Tell the user which files you will edit.
2. Raise contrast in scale: make the main heading a step or two larger on the type scale and the supporting text calmer.
3. Give the accent one strong job (the main action or the key number). Remove it from places where it only decorates.
4. Add space around the main idea so it has room. Cut weak competing elements near it.
5. Use a heavier weight the chosen font already ships. Do not fetch a new family.
6. If the page has a signature figure, make it larger in the hero, not more frequent.
7. Run `/design27 check <target>`. Contrast and target-size findings are P0. Fix them, then run it once more.

## Done when

- A reader can name the main message in one glance.
- `check` shows no P0 or P1. Contrast still passes for every text pair.

End with the receipt: files edited, the check result, the next command.
