---
verb: variants
family: show
summary: Three surface options on one skeleton, side by side; pick one to promote it.
aliases: [options, alternatives, show me options, a few versions, side by side, explore directions]
writes: [.design27/variants/]
network: none
---

# /design27 variants

Show 3 (at most 5) surface genomes on the same skeleton, side by side. Then promote one.

Analogy: a paint shop paints three sample cards for the same room. The room stays the same. You choose the card.

```
brief + tokens --> 3 genomes (each pair differs in >= 2 genes, each differs from the last 5 builds)
                  + pitch brief: 3 different figures (best domain match first), in the palette
                        |
                        v
  .design27/variants/ (assets/, v1/, v2/, v3/, index.html gallery, variants.json)
                        |
         pick <n> ------+------> index.html (the page) + genome recorded in history.json
```

## Run

```
npx design27 variants [--count 3] [--seed <s>] [--category <word>] [--name "<brand>"] [--serve]
npx design27 variants pick <n> [--out index.html] [--yes]
```

1. Tell the user that the command rebuilds `.design27/variants/`. This folder is Design 27's scratch space.
2. Run the command. Open `.design27/variants/index.html`, or use `--serve`.
3. `--serve` opens the gallery on `127.0.0.1` only. It serves the gallery folder and nothing outside it. Press Ctrl+C to stop it.
4. Ask the user for a number. Run `variants pick <n>`.
5. `pick` writes the page like `page` does. It refuses to replace a different file without `--yes`.
6. For a pitch (landing) brief, each direction has its own figure. A figure the project generated stays in direction 1. The gallery labels each direction with its figure concept. `pick` makes that figure the project figure (`.design27/figures/`) and wires it into the page.

## Rules for the agent

- Do not describe a variant as more trusted, calm or sales-ready. Name the genes and the figure that differ.
- Next: write the slots in the promoted page, then `/design27 check <page>`.
