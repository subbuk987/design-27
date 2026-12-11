# Design 27 commands

Each verb has two files:

- `commands/<verb>.md`: what the agent reads when the user runs `/design27 <verb>`. Load only this file for the task.
- `scripts/commands/<verb>.mjs`: the code behind `npx design27 <verb>` (Refine verbs have no code; they edit the target, then run `check`).

## Front matter contract (`commands/<verb>.md`)

```yaml
---
verb: palette                  # lowercase, a-z and -, unique
family: make                   # make | refine | system | show
summary: Colour system with roles and passing contrast pairs, light and dark.
aliases: [colors, colours, color scheme, theme colours, brand colours]   # at least 5
writes: [.design27/tokens/color.tokens.json, .design27/palette.css]      # files the command may create
network: none                  # none, or the hosts it may fetch from
---
```

## Code contract (`scripts/commands/<verb>.mjs`)

```js
export const meta = { verb: "palette", family: "make", summary: "...", aliases: ["colors"] };
export async function run(args) { /* ... */ return 0; } // exit code: 0 ok, 1 error, 2 gate failed, 3 usage
```

Rules for every command:

1. Say what it will write before writing.
2. Write through `writeProjectFile` / `writeTokens` (`scripts/lib/project.mjs`); never overwrite a user file without `--yes`.
3. End with `formatReceipt` (`scripts/lib/receipt.mjs`): made, checks, next, and a fetched line if anything was downloaded.
4. Tests live in `evals/cases/<area>.mjs`; only the gate runs them.
