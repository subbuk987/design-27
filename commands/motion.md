---
verb: motion
family: make
summary: Motion tokens and named CSS recipes with a reduced-motion twin.
aliases: [motion tokens, animation tokens, easing, durations, motion system, transition timing]
writes: [.design27/tokens/motion.tokens.json, .design27/motion.css]
network: none
---

# /design27 motion

Make the motion system for the project: duration tiers, easing curves, springs and ready CSS recipes. Every value has a reduced-motion twin.

Analogy: the tokens are a metronome for the interface. Every part keeps the same beat, and the reduced twin plays the same song quietly.

## Run

1. Pick a character from the brief tone: `calm` (slow and soft), `lively` (bigger moves), `snappy` (short and tight). If no tone fits, use `calm` and say so.
2. Tell the user it will write `.design27/tokens/motion.tokens.json` and `.design27/motion.css`.
3. Run `npx design27 motion <character>`. If the files exist with other content, ask before you add `--yes`.
4. Link `motion.css` in the page and use the classes. Do not copy raw numbers into components.

## What you get

| Class | Use |
|---|---|
| `d27-tint` | Colour and state changes. Stays on under reduced motion. |
| `d27-press` | Press feedback on buttons and tappable cards. |
| `d27-enter`, `d27-exit` | One-shot enter and exit for menus, toasts, cards. |
| `d27-enter-surface` | Enter for sheets, drawers and large panels. |
| `d27-overlay` | Dialog and popover open/close, with `@starting-style` and `allow-discrete`. |
| `d27-reveal` | Scroll reveal. Decoration only: no fallback, off under reduced motion. |

## Rules the generator keeps

- Durations sit on a 50 ms grid. Feedback 50-150 ms, components 150-300 ms, surfaces 250-500 ms (M4, M8).
- Exit is at most 0.85x enter (M5). Enter decelerates, exit accelerates, on-screen moves use the standard curve (M6).
- Under `prefers-reduced-motion: reduce`, moves become fades of 150 ms or less; colour changes stay (M1, M13).
- Keyframes move only `transform` and `opacity` (M11). No stagger by default (M10). Everything is interruptible (M9).
- No near-zero duration hack (`0.01ms`). No loop flashes more than 3 times a second (M3).
- Autoplay motion longer than 5 s needs a visible pause button that works from the keyboard (M2). The recipes ship no autoplay loops.

## Lint existing CSS

Run `npx design27 motion --lint <file.css>` (add `--json` for findings). Exit 2 means a hard rule failed (M1 or M3). Other findings are defaults; name any you keep in the receipt.

End with the 3-line receipt the command prints. Next: `/design27 animate <target>`.
