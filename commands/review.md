---
verb: review
family: show
summary: Fresh-eyes review loop: 3 renders, a blind reviewer's scores, keep the best version.
aliases: [fresh eyes, second opinion, score the page, keep the best, rate the design, blind review]
writes: [.design27/review/log.json, .design27/review/v<n>/page/, .design27/review/v<n>/shots/, .design27/review/v<n>/reviewer-prompt.md, .design27/review/v<n>/score.json, <page folder> (only with --best)]
network: none
---

# /design27 review

Show the page to a reviewer who did not build it. Store each version with its scores. Keep the best version, even when a later fix scored lower.

Analogy: a baker gives a cake to a taster who did not see the recipe. The baker writes down each score. If the second cake tastes worse, the baker sells the first one.

```
review <page> --> v1: copy + 3 shots + reviewer-prompt.md --> FRESH subagent --> answer.json
                                                                                  |
review --score answer.json --fresh  <---------------------------------------------+
   |
   +--> fix the 3 worst --> review <page> --> v2 --> score   (--deep: once more, v3)
                                                       |
review --best  <---------------------------------------+  restores the top total over the page
```

## Run one cycle (the default)

1. Tell the user that the command writes `.design27/review/v<n>/`.
2. Run `npx design27 review <page.html>`. It copies the page folder (no dot files, no `node_modules`) to `v<n>/page/`. It renders 1440x900, 390x844 and a 1440x2600 tall shot to `v<n>/shots/`. It writes `v<n>/reviewer-prompt.md`.
3. Start a FRESH subagent. Give it only `v<n>/reviewer-prompt.md` and the shots. Do not give it the brief, the concept, your notes or this conversation.
4. Do not read the reviewer prompt yourself, and do not edit it. The builder must not tune the page to the prompt.
5. Save the subagent's answer to a file, for example `.design27/review/answer.json`.
6. Run `npx design27 review --score .design27/review/answer.json --fresh`.
7. Fix the 3 problems in `worst`. Fix nothing else.
8. Run `npx design27 review <page.html>` again, then steps 3 to 6 for the new version.
9. Run `npx design27 review --best`. It restores the version of this run with the highest total over the page. A tie goes to the later version.
10. Run `/design27 check <page.html>`.

## Rules

- **Fresh reviewer only.** The reviewer must be a new subagent that never saw the builder's reasoning. If your harness cannot start one, omit `--fresh`. The receipt then says `review: unverified`. Tell the user that.
- **Do not self-score.** Never write the answer JSON yourself.
- **No render, no verified review.** If Chrome is missing, the shots line is empty and the receipt says `unverified`.
- **`--deep`** runs 2 fix cycles (v1, v2, v3) instead of 1 (v1, v2). Use it only when the user asks. It doubles the review cost.
- **`--best` protects edits.** It refuses when the page folder changed after the last stored version. Store the edits with `review <page>`, or ask the user before you add `--yes`.
- `--best` overwrites the files that the best version holds. It does not delete other files.

## The answer the reviewer returns

```json
{"idea": 4, "legibility": 3, "finish": 4, "aiTells": 1, "worst": ["<where>: <problem> -> <fix>", "...", "..."]}
```

- `idea`, `legibility`, `finish`: whole numbers from 1 to 5.
- `aiTells`: the count of default machine-made marks, 0 or more.
- `worst`: exactly 3 concrete fixes.
- Total = idea + legibility + finish - aiTells. The command refuses an answer with a bad field and stores nothing.

## Read the receipt

```
checks: review: v1=11/15 (i4 l4 f4 t1) best, v2=9/15 (i2 l4 f4 t1) | round 2/2 (1 fix cycle) | ~8.9k tokens this run (approx) | verified (fresh reviewer)
```

- Each version shows its total and the 4 numbers. `best` marks the version that `--best` restores.
- The token cost is an estimate: prompt text, 3 screenshots and the answer, for each version. Report it to the user.
- Quote the receipt line exactly. Never call a review verified when the receipt says `unverified`.
