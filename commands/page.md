---
verb: page
family: make
summary: A full page skeleton from the brief and tokens, every generated part wired in, then a check.
aliases: [landing page, build a page, make a page, homepage, web page, site page]
writes: [index.html, design27/]
network: none
---

# /design27 page

Write one static HTML page for the brief. The skeleton stays typical for the category. The surface changes per build.

Analogy: every supermarket puts the tills at the exit and the fruit near the door. Shoppers find things fast. The paint and the signs make each store feel new.

```
brief.json (category, job, name)     .design27/ (palette.css, type.css, motion.css, logo/, icons/, figures/)
        |                                    |
        v                                    v
  category skeleton (N8 regions)  +  parts wired in  +  surface genome (differs from last 5 builds, A16)
        |
        v
  index.html  -->  quick check  -->  receipt
```

## Run

```
npx design27 page [--out index.html] [--category <word>] [--name "<brand>"] [--seed <s>] [--stack next|vite|astro] [--yes] [--no-check]
```

1. Run `brief` (with its concept step), `palette`, `type`, `icons`, `logo` and `figure` first. On Pitch, run `figure --kind demo` for the hero. The page links each part that exists.
2. Tell the user which file the command will write. Then run it.
3. Read the receipt. It names each part that is not wired yet.
4. Fill every `<!-- d27:write name: hint -->` slot, then remove the comment. Never ship placeholder text such as "[Quote: to come]" or "Placeholder: photo" (`no-visible-placeholder` H). When material is missing, write honest plain copy from the brief, or delete the section.
5. Write the creative layout inside the regions. Do not move a `data-d27-object` out of its region.
6. Run `/design27 check <page>`, then `/design27 review <page>`.

Rules for type, colour, AI tells and modern CSS: `references/craft.md`.

## Pitch flow (landing, launch, pricing)

```
brief + concept --> parts --> 3 directions --> score, log, pick --> figure --kind demo --> page --> fill every slot --> check --> review (keep best)
```

1. Read `brief.json.concept`: the metaphor, the terms and the carry map. Name 3 directions inside that world. Each one dresses the demo hero differently (see `references/pages.md`, Signature concept).
2. **Hero gate (HARD):** a visitor can say what the product does from the 1440 x 900 shot alone. A direction that fails the gate is out, whatever it scores.
3. Score each direction 1-5 on 4 points:
   - **World:** the idea comes from the product's own world.
   - **Object:** the demo hero is one memorable object in the first viewport.
   - **Typical:** the structure stays typical for the category.
   - **Plain:** the headline says what the product does in plain words.
4. Pick the top total. Log the scores and the colour strategy in one line, for example `rubric: A world4 object5 typical4 plain3 = 16 | B ... | pick A | colour: tinted field - ledger paper`.
5. Run `figure --kind demo` for the pick, then `page`. Fill every slot with the carry map's words: the H1, 3 or more section heads, the CTA and the demo labels (`concept-carry`). Run `check`, then `review`.

In autonomous runs, do every step yourself. Do not stop to ask.

## Categories and regions (keep typical)

| Category | Core objects and regions |
|---|---|
| landing (saas, product) | logo header-start, nav header, log in + CTA header-end, hero CTA, legal footer |
| shop | logo header-start, nav header, search + account + cart header-end, legal footer |
| docs | logo header-start, search + CTA header-end, nav sidebar, on-this-page aside, legal footer |
| portfolio | logo header-start, nav + contact CTA header-end, hero CTA, contact + legal footer |
| app (dashboard) | logo header-start, search header, account header-end, nav sidebar, primary action main-head, legal footer |
| news (blog) | logo header-start, nav header, search + account header-end, lead story main, legal footer |

An unknown category uses landing. The receipt says so. At least 5 of 6 objects must stay in place (N8).

## Surface genome (make novel)

Genes: `radius`, `ratio` (type scale), `density`, `hero` (split, centered, offset), `heroFill` (bg, surface, accent), `rule` (border weight). No gene changes a colour pair, so the palette contrast gate still holds. The page stores its genome in `<!-- d27:genome -->` and in `.design27/history.json`.

## Rules for the agent

- The Pitch hero is the demo: a working slice of the product in the world's tokens, with a visible "Sample data" label. Put it beside or under the H1, never between the H1 and the CTA (A17).
- Figures go to secondary slots: section breaks, empty states, 404s and docs. A figure is decorative by default (`alt=""`). Make it informative only with `role="img"` and an `aria-label` (A9).
- Count the AI tells (`references/craft.md`). 3 or more on the page fails.
- Every CTA gets a verb and an object. Replace the default label.
- `--stack next|vite|astro` adds a note only. Move the head links into the root layout. Keep the regions.
- Next: `/design27 check <page>`, or `/design27 variants` to see 3 surfaces first.
