---
verb: animate
family: refine
summary: Add purposeful motion to a target from the motion tokens.
aliases: [add animation, add motion, micro-interactions, motion pass, make it move, animate ui]
writes: [target]
network: none
---

# /design27 animate

Add motion that explains a change: where something came from, where it went, what you pressed.

Analogy: good motion is a turn signal. It tells people what happens next. It is not a disco light.

## Keep identity

Use only `.design27/motion.css` and the motion tokens. If they do not exist, run `/design27 motion` first. Ask before you add a new colour, font, radius, duration or curve. Do not write raw durations or curves in the target.

## Steps

1. Read the target and `.design27/motion.css`. Tell the user which files you will edit.
2. For each candidate, name the change the motion explains. No reason, no motion.
3. Use the recipes: `d27-press` for actions, `d27-tint` for state colour, `d27-enter`/`d27-exit` for things that appear, `d27-overlay` for dialogs and popovers, `d27-reveal` for at most one decorative scroll effect. A showpiece brief (`brief.json.expression`) follows the motion score in `references/art.md` instead.
4. Skip motion on actions people repeat many times. Keep it under 150 ms there, or remove it.
5. Restrained briefs: no stagger, no parallax. Never lock input while something moves.
6. Any loop that runs longer than 5 s next to content needs a visible pause button that works from the keyboard. Mark it `data-d27-pause` (`infinite-animation-needs-pause`).
7. Run `npx design27 motion --lint .design27/motion.css` if you edited it. Then run `/design27 check <target>`. Fix every P0 and P1, then run it once more.

## Done when

- Every animation has a one-line reason, and all of them stop or soften under reduced motion.
- `check` shows no P0 or P1.

End with the receipt: files edited, the check result, the next command.
