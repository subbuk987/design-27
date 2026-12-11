---
verb: export
family: system
summary: Translate the project tokens to CSS variables, Tailwind v4, SCSS or a Figma (Tokens Studio) file.
aliases: [export tokens, tailwind, css variables, scss, figma, tokens studio, dtcg]
writes: [.design27/export/tokens.css, .design27/export/tailwind.css, .design27/export/_tokens.scss, .design27/export/tokens.figma.json]
network: none
---

# /design27 export

Translate the tokens in `.design27/tokens/` into the format the project uses. The tokens stay the source. The export is a copy.

Analogy: the tokens are the recipe. Export prints the same recipe in a different language. You change the recipe, then you print again.

```
.design27/tokens/*.tokens.json --export--> css | tailwind | scss | figma
```

## Formats

| Format | File | Notes |
|---|---|---|
| `css` | `tokens.css` | `--d27-<role>` variables. Light and dark use `light-dark()`, with a `prefers-color-scheme` fallback. `data-theme="light"` or `"dark"` forces a mode. |
| `tailwind` | `tailwind.css` | The CSS above plus a Tailwind v4 `@theme inline` block (`bg-bg`, `text-text`, `bg-accent`, `ease-enter` ...). |
| `scss` | `_tokens.scss` | `$d27-<name>` variables. Each light/dark role has a `-dark` twin. Use the CSS export for runtime theme switches. |
| `figma` | `tokens.figma.json` | Tokens Studio JSON in DTCG form: a `global` set plus `light` and `dark` sets as two modes. Import it with the Tokens Studio plugin. No Figma account or API. |

## Run

1. Find the project's styling: a Tailwind v4 CSS entry, Sass files, or plain CSS. Pick the format. If unsure, use `css`.
2. Tell the user the file it will write. Use `--out <file>` to write into the project's own folder.
3. Run `npx design27 export <format>`.
4. If the file exists with other content, the command stops. Ask the user before you add `--yes`. The file may hold hand edits.
5. Wire it in: link `tokens.css`, put `tailwind.css` after `@import "tailwindcss"`, or `@use` the Sass file.
6. Run `/design27 check`.

## Rules

- Never edit an exported file by hand. Change the tokens, then export again.
- Same tokens give the same file. A re-run prints `(unchanged)`.
- Tokens with no single CSS value (for example a typography group) are listed in a comment, not exported.
