# Design 27 v5.0.0 eval suite

Run every eval locally. It needs Node 18+ and no dependencies. It makes no network calls.
When Chrome or Chromium is present, the render evals use it through a jailed `127.0.0.1` server.

```bash
node evals/run-eval.mjs
```

## What the suite proves

```mermaid
flowchart LR
  F[fixtures/*.html] --> C[d27 check]
  C --> R{Receipt}
  R -->|FAIL| S[slop fixtures must fail]
  R -->|PASS or PASS-UNVERIFIED| K[clean fixtures must pass]
  C --> N[zero-network scan of scripts/]
  C --> B[token budget of SKILL.md and references]
```

- Slop pages fail and clean pages pass (web layout, copy, motion, mascot, dashboard).
- A skipped render is never a `PASS`. The grade is `PASS-UNVERIFIED`.
- Contrast follows the real cascade: any custom property name and `var()` chains.
- `scripts/` imports no network module and holds no remote URL.
- `SKILL.md` and each reference stay inside their byte budgets.
- `SKILL.md`, `version.mjs`, `package.json` and the README all say `5.0.0`.

## Fixtures

| Fixture | Must |
|---|---|
| `slop-saas.html` | fail (layout and copy slop) |
| `design27-saas.html` | pass with `--strict` (Pitch reference) |
| `slop-copy.html` / `clean-copy.html` | fail / pass the 6 copy checks |
| `slop-anim.html` / `clean-anim.html` | fail / pass the motion checks |
| `slop-mascot.html` / `clean-mascot.html` | fail / pass the mascot checks |
| `cascade-contrast.html` | fail contrast through `var()` chains, with a suggested color |
| `slop-tailwind.html` | trip the widened gradient and emoji checks |
| `clean-dashboard.html` | pass every HARD rule (Desk reference) |

## Showcase

`showcase/PROMPTS.md` holds the two Tracewell blind-test prompts.
Run `node evals/showcase/usage.mjs --load-sets` to print the bytes each task loads.
