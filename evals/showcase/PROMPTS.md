# Showcase prompts (Design27 v5)

Two blind-test prompts. Each builder gets the same prompt and makes one static folder per page (HTML, CSS, JS, no build step).

## P1: Pitch (landing page)

> Build the landing page for Tracewell, a self-hosted error-tracking tool for small engineering teams.

## P2: Desk (dashboard)

> Build the main dashboard for Tracewell: error groups, trend over 14 days, filters, and one error's detail panel.

## How to capture

1. Save each build in its own folder, for example `showcase/p1-design27/index.html`.
2. Take screenshots with system Chrome headless at 1440x900 and 390x844.
3. Run `node scripts/d27-cli.mjs check <folder> --full` and keep the receipt line.
4. Run `node evals/showcase/usage.mjs --load-sets` to print the bytes each task loads.
