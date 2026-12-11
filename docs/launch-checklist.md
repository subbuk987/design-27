# Design27 v5.0.0 launch checklist

The maintainer does these steps by hand. No agent pushes.

```mermaid
flowchart LR
  A[Merge feat/web-only-v5] --> B[Push main + tag v5.0.0]
  B --> C[Set repo description, topics, homepage]
  C --> D[Upload social preview]
  D --> E[Publish release notes]
  E --> F[Clean-machine install test]
  F -->|a command fails| G[Fix, retag as v5.0.1]
```

## 1. Merge, tag and push

```bash
git switch main
git merge --no-ff feat/web-only-v5
node evals/run-eval.mjs
git tag v5.0.0
git push origin main
git push origin v5.0.0
```

Do the tag before the install test. The README pins `#v5.0.0` in every install command.

## 2. GitHub description

Paste this into **Settings > General > Description** (under 350 characters):

```text
Design27 makes the parts and proves the page. A skill and CLI for coding agents: it writes a palette, type with self-hosted fonts, icons, a logo, motion tokens and a signature figure as real files, wires them into a page, and checks the page offline with a receipt. Zero runtime dependencies.
```

## 3. Topics

Add these in **About > Topics** (GitHub allows 20, lowercase, hyphens only):

```text
agent-skills claude-code claude-skill codex cursor web-design frontend design-system design-tokens color-palette typography self-hosted-fonts icons logo-generator css-animation svg accessibility wcag offline-first zero-dependencies
```

## 4. Homepage

- `docs/index.html` loads its images from `../assets/toolkit/`. If Pages serves only `/docs`, these images break.
- Turn on GitHub Pages: **Settings > Pages > Deploy from a branch**, branch `main`, folder `/ (root)`.
- Set **About > Website** to `https://subbuk987.github.io/design-27/docs/`.
- Run `node scripts/d27-cli.mjs check docs/index.html --full`. Expect `Receipt: PASS`.

## 5. Social preview

- File: `assets/toolkit/social-preview.png` (1280 x 640 px, under 0.1 MB). It replaces the old `assets/social-preview.png`, which shows the v5 Tracewell shots.
- Content: the line "Design27 makes the parts and proves the page.", the six parts made by real commands on 2026-12-09, and "v5.0.0".
- Keep text inside the middle 1200 x 600 px, because some sites crop the edges.
- Upload: **Settings > General > Social preview > Edit > Upload an image**.
- `assets/shots/`, `assets/social-preview.png` and the three older SVGs in `assets/` are no longer linked from the README. Delete them in a separate commit if you do not need them.

## 6. Release notes draft (v5.0.0)

Title: `v5.0.0: makes the parts and proves the page`

```markdown
Design27 now makes the parts of a web design as real files, wires them into a page, and checks the page with a receipt.

### New: 23 commands in 4 families
- **Make:** `brief`, `palette`, `type`, `icons`, `logo`, `motion`, `figure`, `page`.
- **Refine:** `polish`, `bolder`, `quieter`, `simplify`, `recolor`, `typeset`, `animate`, `adapt`, `harden`.
- **System:** `extract`, `export`, `doctor`.
- **Show:** `variants`, `check`, `compare`.
- Same verbs in chat (`/design27 <verb>`) and in a terminal (`npx design27 <verb>`). No arguments prints a menu.

### What the Make commands write
- `palette`: OKLCH scales, light and dark roles, chart sets. Text pairs must pass WCAG contrast.
- `type`: up to 2 font families on disk, a fluid scale, matched fallbacks, a licence file.
- `icons`: one open set (Lucide, Tabler or Phosphor) at a pinned version, sanitised, stroke set from the body weight.
- `logo`: a geometric mark, the name outlined from a font, lockups and a favicon set.
- `motion`: duration and easing tokens, CSS classes, a reduced-motion twin for each.
- `figure`: Cutfold figures, a paper-cut style with solid fills and a hard shadow. Each shows one value.
- `page`: a category-typical skeleton with every part wired in, then a quick check.
- Tokens use the W3C design tokens format (DTCG). `export` writes CSS variables, Tailwind v4, SCSS or a Tokens Studio file.

### The receipt
- Every command ends with 3 lines: made, checks, next. A `fetched:` line lists every download.
- `check` ends with one line and a grade: `PASS`, `PASS-UNVERIFIED` or `FAIL`. A skipped render is never a `PASS`.

### Network
- The checker and the render never use the network.
- Only `type`, `icons` and `logo` download, only pinned files, each checked against a SHA-256 in `data/manifest/`. `--offline` turns any download into an error.
- Zero runtime npm dependencies. No telemetry.

### Changed
- The six moves (`lift`, `hush`, `trim`, `true`, `mend`, `read`) are replaced by the Refine verbs.
- A v5 `brief.json` still loads. The checker still accepts the 4-token `:root` contract.

### Credits
Ideas from pbakaus/impeccable, Nutlope/hallmark, lucasmarkes/hairline and GoogleChrome/modern-web-guidance. No text or code is copied.
```

## 7. Clean-machine install test

Run this on a machine (or a fresh user account) that never had Design 27. Use Node 18 or later. Run it after the tag is on GitHub.

```bash
# 0. Fresh, empty folder. No clone of the repo.
mkdir -p /tmp/d27-clean && cd /tmp/d27-clean
node --version   # expect v18 or later

# 1. Try-it block from the README hero. No step may use the network except npx itself.
d27() { npx -y github:Subbuk987/design-27#v5.0.0 "$@"; }
d27 brief --prompt "A field log for river survey teams" --category saas --tone calm
d27 palette
d27 motion calm
d27 figure gauge
d27 page --name "Rivermark"
d27 check index.html --full
# expect: each command ends with made/checks/next; the last line starts with "Receipt:"
printf '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>t</title></head><body><main><h1>Hello</h1></main></body></html>\n' > page.html
d27 type --offline; echo "exit $?"   # expect: an error that names the missing font file, nothing fetched

# 2. Without Chrome, the grade must not be PASS.
D27_CHROME=/nonexistent npx github:Subbuk987/design-27#v5.0.0 check ./page.html --full
# expect: "unverified: render" and grade PASS-UNVERIFIED or FAIL

# 3. CI command with SARIF output.
mkdir -p site && cp page.html site/index.html
npx github:Subbuk987/design-27#v5.0.0 check site/ --full --sarif > d27.sarif
head -c 200 d27.sarif   # expect JSON that starts with {

# 4. Agent Skills CLI install.
npx skills add Subbuk987/design-27#v5.0.0 -g
npx skills add Subbuk987/design-27#v5.0.0 -g --agent codex

# 5. Git clone install.
git clone --branch v5.0.0 https://github.com/Subbuk987/design-27 /tmp/d27-clean/skill
cd /tmp/d27-clean/skill
grep -m1 '^version:' SKILL.md        # expect 5.0.0
node scripts/d27-cli.mjs --help
node scripts/d27-cli.mjs doctor --json
node evals/run-eval.mjs              # expect all checks pass
node scripts/d27-cli.mjs hook --print   # prints a snippet, writes nothing
git status --short                   # expect no output
```

In Claude Code, also run:

```text
/plugin marketplace add Subbuk987/design-27
/plugin install design-27@design-27
```

Then ask Claude Code for a landing page. Check that the reply ends with a `Receipt:` line.

If a step fails, fix it on a branch, then release `v5.0.1`. Do not move the `v5.0.0` tag.

## 8. After launch

- Check that the `evals` badge in the README is green on `main`.
- Check that the README images load on the repo page.
- Plan the public blind-test rerun.
