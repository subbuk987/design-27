---
verb: compare
family: show
summary: Two pages side by side with metric diffs: bytes, complexity, colours, typicality, findings.
aliases: [diff pages, which is better, compare pages, a vs b, side by side metrics]
writes: []
network: none
---

# /design27 compare

Measure two pages and print the difference for each metric. The command writes nothing.

Analogy: two cars on the same test track. You read the stopwatch for each lap. You do not guess.

```
a.html --+                         +--> table: metric | a | b | b - a
         +--> static metrics + quick check
b.html --+                         +--> receipt
```

## Run

```
npx design27 compare <a.html> <b.html> [--category <word>] [--json]
```

## Metrics

- `bytes`, `gzipBytes`: size. Gzip size is a rough complexity proxy, not the N2 screenshot metric.
- `elements`: count of tags.
- `colourLiterals`: distinct raw colour values in the file. Lower means more use of tokens.
- `regions`: core objects in expected regions (N8), for the category in `data-d27-category` or `--category`.
- `slotsLeft`: `d27:write` slots not written yet.
- `hard`, `soft`: findings from a quick check.

Contrast on screen, CLS and render metrics need `check --full` on each page. Report them as separate numbers.

Next: `/design27 check <the better page> --full`.
