---
verb: check
family: show
summary: Numbered findings with fixes for a page or folder; hard gates block, defaults warn.
aliases: [audit, review my page, lint the page, is this good, quality check, test the design]
writes: []
network: none
---

# /design27 check

Check a page or a folder. The checker never uses the network.

Analogy: a car inspection. Brakes and lights must pass, or the car stays off the road. A worn seat is only a note.

```
page / folder --> static rules (quick) --> jailed offline render at 390 / 1440 px (full) --> findings --> receipt
```

## Run

```
npx design27 check <file-or-dir> [--quick | --full] [--strict] [--json]
```

1. Use `--quick` after each edit. Use `--full` before you hand over the page.
2. Number the findings in the order the checker prints them. Show each with its fix.
3. The user says `fix all` or `fix 1, 3`. Fix only those. Then run `check` again.

## Grades

- `PASS`: every rule ran and no HARD rule failed.
- `PASS-UNVERIFIED`: no HARD fail, but a part did not run (for example the render). Say which part.
- `FAIL`: a HARD rule failed. Exit code 2. Fix it before you continue.

## What the full check adds

- Layout gates from the render: header rows at 390, text over a busy background, voids and stretched heroes on tall screens, long walls of same-shape rows, content hidden by default, stock headlines, and an insight H1 on Desk.
- `concept-carry` (with `--brief`): the brief's concept terms must reach 3 or more sections, not only the H1. HARD on Pitch.
- Modern-CSS lints for the known misuse patterns (`references/craft.md`, section 4).

The checker does not judge taste. Before you hand over, count the AI tells in `references/craft.md` yourself. 3 or more on one page is a fail: fix them, then run `check` again.

## Tiers

HARD means grade A, no heuristic number, and measurable offline. SOFT findings are defaults. Keep a default or override it with a reason, and name each override in the receipt. Rater, field-data and reference-site rules are advisory only.

## Rules for the agent

- Never call a page "accessible" or "WCAG compliant" from this check alone. Say what ran.
- Do not hide a finding with an ignore comment unless the user gives a reason.
- Next: `/design27 review <page>` for a fresh look, or the Refine verb that fits the findings, for example `/design27 polish <page>`.
