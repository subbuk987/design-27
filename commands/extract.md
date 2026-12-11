---
verb: extract
family: system
summary: Pull colours and font stacks from a local file, a screenshot or a localhost page into DTCG tokens.
aliases: [pull tokens, grab the colors, from screenshot, reverse engineer, tokens from site, harvest]
writes: [.design27/extracted.tokens.json]
network: none
---

# /design27 extract

Read the colours and font stacks that a design already uses. Write them as DTCG tokens. Do not change the user's files.

Analogy: extract is a paint-shop scanner. You hold a chip of the old wall to it and it tells you the mix. It does not paint anything.

## Inputs

| Target | What it reads |
|---|---|
| `.css`, `.scss` | Custom properties (light, dark media, `light-dark()`, `var()` chains), colour literals, `font-family`. |
| `.html` | `<style>`, `style=""`, colour attributes, and linked sheets in the page's own folder. |
| `.png` | The most-used colours by area (screenshots). Add `--render` on an HTML file to screenshot it in the jailed render. |
| `http://localhost:PORT/...` | A loopback page and its same-origin stylesheets. |

Any other URL is refused. Extract never uses the network. Ask the user to save the page or run it on localhost.

## Run

1. Tell the user it will write `.design27/extracted.tokens.json`.
2. Run `npx design27 extract <target>`. Use `--json` to read the result without a file.
3. If the file exists with other content, ask before you add `--yes`.
4. Read the result:
   - `color.light` and `color.dark`: recognised roles (`bg`, `text`, `accent` ...). Old names such as `--surface-canvas` and `--ink-primary` map to roles.
   - `color.vars`: other colour variables. `color.found`: colour literals, most used first.
   - `font`: font stacks.
5. For a screenshot, read type, spacing and layout with your own vision. The decoder gives colours only.
6. Build a passing system from it. Run the `next` line from the receipt (`/design27 palette --anchor <accent>`).

## Do not

- Do not copy extracted pairs into the project as they are. They did not pass the contrast gate. `palette` keeps the hue and fixes the lightness.
- Do not claim the extracted set is complete. Colours set from scripts or images inside the page are not read.
