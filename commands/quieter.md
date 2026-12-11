---
verb: quieter
family: refine
summary: Lower visual intensity and keep the hierarchy.
aliases: [calmer, tone down, softer, less loud, more subtle, dial back]
writes: [target]
network: none
---

# /design27 quieter

Bring the noise down. The order of importance must stay the same.

Analogy: lower the lights in a room. You can still find the door.

## Keep identity

Use only what the system owns: the colours, fonts, radii, spacing steps and motion in `.design27/tokens/`. Ask before you add a new colour, font or radius.

## Steps

1. Read the target and the tokens. List the three loudest things. Tell the user which files you will edit.
2. Keep the accent on the main action only. Move other accent uses to neutral roles.
3. Remove extra shadows, gradients, borders and badges that do not carry meaning.
4. Lower weights by one step where two weights compete. Keep one clear heading level per section.
5. Swap decorative motion for none, or for the `d27-tint` colour change. Keep feedback on actions.
6. Keep contrast: quiet means less, not lighter grey text.
7. Run `/design27 check <target>`. Fix every P0 and P1, then run it once more.

## Done when

- The hierarchy reads the same as before, with fewer loud elements.
- `check` shows no P0 or P1. No text pair drops below its contrast minimum.

End with the receipt: files edited, the check result, the next command.
