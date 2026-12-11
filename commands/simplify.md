---
verb: simplify
family: refine
summary: Remove elements and steps that do no work.
aliases: [declutter, strip down, less clutter, minimise, remove clutter, fewer steps]
writes: [target]
network: none
---

# /design27 simplify

Take things away until each part left has a job.

Analogy: pack for a trip. If you will not use it, it stays home.

## Keep identity

Use only what the system owns: the colours, fonts, radii, spacing steps and motion in `.design27/tokens/`. Ask before you add a new colour, font or radius. Ask before you delete user content or a feature.

## Steps

1. Read the target. For each section, write its job in five words. Tell the user which files you will edit.
2. Merge sections with the same job. Remove sections with no job, after you list them for the user.
3. Cut repeated calls to action to one per screen height, plus one at the end.
4. Shorten forms: remove optional fields nobody needs, combine steps that ask for related data.
5. Remove wrapper elements that only add a border or padding.
6. Keep everything the user needs to finish the task: labels, errors, help text, legal text.
7. Run `/design27 check <target>`. Fix every P0 and P1, then run it once more.

## Done when

- Every remaining section has a one-line job.
- `check` shows no P0 or P1, and no task step is lost.

End with the receipt: files edited, the check result, the next command.
