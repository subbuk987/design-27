<div align="center">

# Design27

**Your coding agent designs like a studio. Then it proves the page.**

Design27 is a web design skill for Claude Code, Codex and Cursor. It gives each product a look of its own, makes every part as a real file, and checks the finished page in a real browser before it says "done".

![version v5.0.0](https://img.shields.io/badge/version-v5.0.0-1746D1) ![license MIT](https://img.shields.io/badge/license-MIT-065F46) [![ci](https://github.com/Subbuk987/design-27/actions/workflows/evals.yml/badge.svg)](https://github.com/Subbuk987/design-27/actions/workflows/evals.yml) ![zero dependencies](https://img.shields.io/badge/dependencies-0-065F46)

**[Live demo](https://subbuk987.github.io/design-27/showcase/nightjar/)** · **[Install](#install)** · **[One prompt, two builds](#one-prompt-same-model-one-difference)** · **[How the receipt works](#how-the-receipt-works)**

<img src="assets/showcase/nightjar-hero.gif" width="900" alt="Nightjar landing page built with Design27: a serif headline 'Every production bug is a sighting', a dusk scene with a nightjar and a moon, and a live sighting board. Release a bug adds a new row to the board.">

<sub>Nightjar is a made-up error monitor. Claude Sonnet 5.5 built this landing page and its dashboard from one prompt with Design27. Press "Release a bug": a moth crosses the scene, the bird snaps it, and a new sighting lands on the board.</sub>

</div>

## One prompt, same model, one difference

Two sessions of Claude Sonnet 5.5 got the same brief: an "amazing, modern" site for an error monitor, with art and animation. One run each, no hand edits. [Read the brief and the settings](docs/showcase/nightjar/PROMPT.md).

| No skill | With Design27 |
|---|---|
| ![No-skill Nightjar landing page: a dark purple night sky, a large white headline, a moon and a bird, with moths drifting over the body text](assets/showcase/no-skill-landing.jpg) | ![Design27 Nightjar landing page: warm paper, an ember serif headline, and a dusk scene with the live sighting board inside it](assets/showcase/design27-landing.jpg) |
| ![No-skill Nightjar dashboard: dark cards, a stacked bar chart and an issue list](assets/showcase/no-skill-dashboard.jpg) | ![Design27 Nightjar dashboard: the headline says checkout timeouts peaked after release 2.14.0, a chart with release markers, and a stack trace panel](assets/showcase/design27-dashboard.jpg) |
| `check`: **FAIL**, 7 and 11 HARD findings: body text under 16 px, low contrast, text hidden until script runs, text over moving art | `check`: **PASS**, 0 HARD and 0 SOFT, rendered at 390 and 1440 px |
| 5 min, $0.87 | 18 min, $3.32 |

The no-skill page looks fine at a glance. Read it on a phone or with low vision, and it fails. Design27 takes longer because it looks at its own renders and fixes what fails. The checker is Design27's own, so read its findings as plain accessibility facts, not as a score.

[Open the live Design27 build](https://subbuk987.github.io/design-27/showcase/nightjar/) and try it at any width.

## Why Design27

- **A look of its own, not the AI-purple template.** `brief` takes a concept from the product's own world (for Nightjar: a night watch that logs "sightings") and bans the category's default look.
- **Real parts, not a mood board.** A palette with WCAG-checked pairs in light and dark, self-hosted fonts, one icon set, a logo with favicons, motion tokens and a signature figure. All of them are files in your repo.
- **Art and motion when you ask.** Say "art", "illustration" or "animation" and the brief turns to `showpiece`: hero art with depth and one light, a story beat the visitor can trigger, and motion with a reduced-motion twin and a pause button.
- **Proof, not "looks good to me".** Up to 86 rules, an offline Chrome render at 390 and 1440 px, and a receipt. `FAIL` exits 2, so CI can block it. A skipped render is never a `PASS`.
- **Zero dependencies, no telemetry.** Node built-ins only. The few downloads are pinned and checked by SHA-256.

## Install

**Claude Code** (plugin):

```bash
/plugin marketplace add Subbuk987/design-27
/plugin install design-27@design-27
```

**Codex, Cursor or Claude Code** (Agent Skills CLI). Pin the tag, so you get the release you read:

```bash
npx skills add Subbuk987/design-27#v5.0.0 -g --agent codex
npx skills add Subbuk987/design-27#v5.0.0 -g --agent cursor
npx skills add Subbuk987/design-27#v5.0.0 -g --agent claude-code
```

**Any agent** (git clone into the skills folder):

```bash
git clone --branch v5.0.0 https://github.com/Subbuk987/design-27 ~/.claude/skills/design-27
```

Requirements: Node 18 or later. Chrome is optional; set `D27_CHROME=/path/to/chrome` to pick one. Run `d27 doctor` to see what works on your machine.

Check a built site in CI without the skill:

```bash
npx github:Subbuk987/design-27#v5.0.0 check site/ --full --sarif > d27.sarif
```

Optional edit-time hook: `node scripts/d27-cli.mjs hook --print` prints a settings snippet and writes nothing. Paste it into `.claude/settings.json` yourself.

## What it makes

It writes the six parts of a web design as real files: colours, type with self-hosted fonts, icons, a logo, motion and a signature figure. It wires them into a page. Then an offline checker tests the page and prints a receipt.

| Palette | Type | Icons |
|---|---|---|
| ![Palette sheet: accent and neutral scales in 11 steps, sequential, diverging and categorical chart sets](assets/toolkit/palette.png) | ![Type specimen: Figtree at seven scale steps from display to small](assets/toolkit/type.png) | ![Five icons on one grid and one stroke: home, search, menu, close, heart](assets/toolkit/icons.png) |
| `palette`: WCAG 62/62 pairs pass, light and dark | `type`: 1 family, 20 KB of fonts, SHA-256 pinned | `icons`: 5/5 sanitised, stroke 1.75 from body weight 400 |
| **Logo** | **Motion** | **Figure** |
| ![Rivermark logo: a round mark with two chevrons, horizontal and stacked lockups, one-colour versions](assets/toolkit/logo.png) | ![Motion tokens, calm: enter, exit and reduced-motion durations per tier, and three easing curves](assets/toolkit/motion.png) | ![Cutfold gauge figure: a paper-cut dial with a needle and a blue red-line arc](assets/toolkit/figure-gauge.png) |
| `logo`: glyphs 9/9, 16 px test, 18 files with favicons | `motion`: exit at most 0.85x enter, reduced twin | `figure`: 483 B brotli, contrast 8/8 pairs |

Every image above is real output from the commands on 2026-12-09, run in an empty folder for "Rivermark", a made-up product. The motion image draws the values in the generated `motion.tokens.json`. The icons are the offline test icons in Lucide's file layout, so the run needed no network.

## Try it in 30 seconds

No clone. Run this in an empty folder (Node 18 or later):

```bash
d27() { npx -y github:Subbuk987/design-27#v5.0.0 "$@"; }
d27 brief --prompt "A field log for river survey teams" --category saas --tone calm
d27 palette
d27 motion calm
d27 figure gauge
d27 page --name "Rivermark"
d27 check index.html --full
```

None of these commands use the network. You get `.design27/` with the tokens and the figure, an `index.html` skeleton with copy slots, and a receipt line. In a chat agent, say `/design27 page` (or `/d27 page`) instead. The verbs are the same.

![Rivermark page skeleton at 1440 px: the logo in the nav, a large name, one button, and the tape-reels figure in the hero](assets/toolkit/page-1440.png)

`page` wrote this skeleton. The section titles ("Proof", "Features") are slots. The agent writes the real copy into them, then runs `check` again.

## The 23 commands

| Family | Command | What it does |
|---|---|---|
| Make | `brief` | Asks for the job, audience, material, tone and category. |
| Make | `palette` | Colour scales and roles for light and dark. Its text pairs must pass WCAG contrast. |
| Make | `type` | Up to 2 font families on disk, a fluid scale and matched fallbacks. |
| Make | `icons` | One open icon set (Lucide, Tabler or Phosphor), cleaned and set to the body weight. |
| Make | `logo` | A geometric mark, the name outlined from a font, lockups and favicons. |
| Make | `motion` | Duration and easing tokens, CSS classes, and a reduced-motion twin for each. |
| Make | `figure` | One Cutfold figure that shows one value and moves with pointer or keyboard. |
| Make | `page` | A page skeleton for the category, with every part above wired in. Then a check. |
| Refine | `polish` | Fixes alignment, spacing, states and small slips. |
| Refine | `bolder` | Adds impact with what the design already owns. |
| Refine | `quieter` | Lowers intensity and keeps the hierarchy. |
| Refine | `simplify` | Removes parts and steps that do no work. |
| Refine | `recolor` | Adds or moves colour, with a reason for each change. |
| Refine | `typeset` | Fixes text hierarchy, line length, size and weight. |
| Refine | `animate` | Adds motion from the motion tokens. |
| Refine | `adapt` | Makes a target work at other sizes and inputs. |
| Refine | `harden` | Handles bad data, errors, empty and loading states, and other languages. |
| System | `extract` | Reads colours and font stacks from a local file, a screenshot or a localhost page. |
| System | `export` | Writes the tokens as CSS variables, Tailwind v4, SCSS or a Figma (Tokens Studio) file. |
| System | `doctor` | Checks Node, the Chrome render, the token files and stale exports. |
| Show | `variants` | Puts 3 surface options on one skeleton, side by side. `pick <n>` keeps one. |
| Show | `check` | Numbered findings with a fix for each, and a receipt with a grade. |
| Show | `compare` | Puts two pages side by side with metric differences. |

Make, System and Show commands are code in `scripts/`. Refine commands are instructions for the agent: it edits the target, then runs `check`. Run the CLI with no arguments to see a menu. Modifiers: `again` (new seed), `+ check`, `fix all` or `fix 1, 3`, `pick <n>`.

Each command says what it will write before it writes. It does not replace a file you changed unless you add `--yes`.

## How the receipt works

A receipt is like a till slip. It lists what you got and what was checked, so you do not have to trust the shop.

```mermaid
flowchart LR
  A[make command] --> B[files in .design27/]
  A --> R1["3-line receipt: made, checks, next (+ fetched)"]
  B --> P[page]
  P --> C[check]
  C --> S[static rules]
  C --> J[offline render at 390 and 1440 px]
  S --> R2{receipt grade}
  J --> R2
  R2 -->|FAIL| F[apply each Fix line]
  F --> C
  R2 -->|PASS-UNVERIFIED| U[say what did not run]
  R2 -->|PASS| D[hand over]
```

Every Make command ends with three lines. Real output of `palette` from the run above:

```text
made:   .design27/tokens/color.tokens.json, .design27/palette.css, .design27/swatches.html
checks: WCAG 62/62 pairs light+dark, CVD status gap, charts C14, 4 lightness shifts, review C23
next:   /design27 type
```

A fourth line, `fetched:`, lists each URL the command downloaded. It is absent when nothing was downloaded.

`check` ends with one line and a grade. Real output of `check index.html --full` on the Rivermark skeleton:

```text
Receipt: PASS | 1 file(s), 71 rules | HARD 0, SOFT 0, waived 0 | render: chrome-cdp 390x844 1440x900 1440x2600
```

- `PASS`: every rule ran and no HARD rule failed.
- `PASS-UNVERIFIED`: no HARD rule failed, but a part did not run. The receipt names it, for example `unverified: render`.
- `FAIL`: a HARD rule failed. The exit code is 2.

Without Chrome, the render does not run, and the best grade is `PASS-UNVERIFIED`. A skipped render is never a `PASS`. A `PASS` means these rules passed. It does not make a page "accessible" by itself. SOFT rules can be waived with `/* d27-allow: <rule> - <reason of 20+ characters> */`. HARD rules cannot. The rule list is in [`scripts/lib/rules-catalog.mjs`](scripts/lib/rules-catalog.mjs).

## The network rule

- `check` and the render never use the network. The render runs page JavaScript in a sandboxed Chrome with egress blocked, on `127.0.0.1` only.
- Only `type`, `icons` and `logo` can download. They fetch only files listed in `data/manifest/`, at exact versions, from `fonts.googleapis.com`, `fonts.gstatic.com` and `cdn.jsdelivr.net`.
- Each download must match its SHA-256 in the manifest. A mismatch stops the command. Your project's `.design27/assets.lock.json` records each file used.
- Downloads go to a cache (`$XDG_CACHE_HOME/design-27/assets`, else `~/.cache/design-27/assets`), named by hash.
- `--offline` turns any download into an error that names the missing file.
- Fetched SVGs pass a sanitiser: no script, no event handlers, no external references, no `foreignObject`.
- Zero runtime npm dependencies. Node built-ins only. No telemetry.

Read [SECURITY.md](SECURITY.md) for the threat model and how to report a bug.

## Figures

Cutfold is Design27's own figure style: a paper cut-out seen from the front, solid fills and a hard offset shadow. Each figure ships as plain ESM (`create(el, opts)`), a static SVG and a React wrapper. Under reduced motion, it lands in one frame. Run `d27 figure --list` for the catalogue.

| | | |
|---|---|---|
| ![Gauge: a dial with a needle and a red-line arc](assets/toolkit/figure-gauge.png) | ![Lighthouse: a tower whose beam turns toward a small ship](assets/toolkit/figure-lighthouse.png) | ![Tape reels: two reels joined by a tape, with a progress bar](assets/toolkit/figure-tape-reels.png) |
| `gauge`: load as a share of capacity | `lighthouse`: bearing of a watched service | `tape-reels`: position in an event stream |
| ![Balance scale: a beam with two pans and a sliding weight](assets/toolkit/figure-balance-scale.png) | ![Orrery: rings around a centre, with planets on arms](assets/toolkit/figure-orrery.png) | ![Prism: a beam enters a triangle and splits into bands](assets/toolkit/figure-prism.png) |
| `balance-scale`: budget left over or overspent | `orrery`: how many agents work in a run | `prism`: how many segments the data splits into |

## Licences of fetched files

- Design27 is MIT. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
- Fonts come from Google Fonts. Most pinned files are SIL Open Font License 1.1. Five families in the index are Apache 2.0 (Homemade Apple, Permanent Marker, Roboto Slab, Satisfy, Ultra). `type` writes `.design27/fonts/LICENSES.md` with the licence and source of each file it used.
- Icons: Lucide (`lucide-static@1.89.0`, ISC), Tabler (`@tabler/icons@3.56.0`, MIT), Phosphor (`@phosphor-icons/core@2.1.1`, MIT). `icons` writes `.design27/icons/LICENSES.md` with the package licence text.
- `logo` writes `.design27/logo/LICENSES.md` with the font it outlined. Read that font's licence for your use.

## Inspired by

- [pbakaus/impeccable](https://github.com/pbakaus/impeccable): the idea of command families for design work.
- [Nutlope/hallmark](https://github.com/Nutlope/hallmark): the idea of a floor that cannot be waived, and a dealt direction against same-looking pages.
- [lucasmarkes/hairline](https://github.com/lucasmarkes/hairline): the idea of interactive figures that show a product's own domain. Cutfold is a different style, with its own code and its own objects.
- [GoogleChrome/modern-web-guidance](https://github.com/GoogleChrome/modern-web-guidance): modern platform patterns.
- [emilkowalski/skills](https://github.com/emilkowalski/skills): ideas on motion craft.

No text or code is copied from these projects.

## Tests

```bash
node evals/run-eval.mjs
```

Release steps are in [.github/CONTRIBUTING.md](.github/CONTRIBUTING.md) and [docs/launch-checklist.md](docs/launch-checklist.md).
