# How Nightjar was made

Two Claude Code sessions got the same brief on 2026-12-11. One run each. Nothing was edited by hand afterwards.

| | No skill | Design27 |
|---|---|---|
| Model | Claude Sonnet 5.5 | Claude Sonnet 5.5 |
| Skills | none (`--disable-slash-commands`) | Design27 v5.0.0 only (`--plugin-dir`) |
| User settings, CLAUDE.md, MCP | not loaded (`--setting-sources project,local --strict-mcp-config`) | not loaded |
| Time | 5 min | 18 min |
| Cost | $0.87 | $3.32 |
| `d27 check --full`, landing | FAIL, 7 HARD | PASS, 0 HARD, 0 SOFT |
| `d27 check --full`, dashboard | FAIL, 11 HARD | PASS, 0 HARD, 0 SOFT |

The no-skill build failed on body text under 16 px, low contrast, text hidden until script runs, text over moving art and text too small at 390 px. Its code is not in this repo; its screenshots are in `assets/showcase/`.

This folder holds the Design27 build exactly as the session left it, without its `.design27/` working files.

## The brief (both sessions)

> Build the marketing website and the product dashboard for Nightjar, a new error and performance monitoring platform for software teams. Nightjar catches bugs in production: errors grouped by stack trace, releases, performance traces, alerts and session context.
> 
> Goal: a site that looks amazing and modern, with real creativity: original art, illustrations or figures, and purposeful animation and interaction. It should feel like a top-tier developer-tool brand that people want to share.
> 
> Deliverables, in the current folder:
> - index.html: the landing page (hero, product story, features, how it works, a call to action, footer).
> - dashboard.html: the main product dashboard (issues grouped by error, a 14-day trend, filters, one issue's detail panel with a stack trace, and a releases or performance panel).
> - Plain HTML, CSS and JS only. No build step and no npm runtime dependencies. Web fonts may be self-hosted or loaded from a CDN.
> - Use clearly sample data. Do not invent customer logos, testimonials or usage numbers.
> - Responsive from 390 px to 1440 px. Accessible: contrast, keyboard use, reduced motion.
> - Do not copy any real company's name, logo, copy or visual identity.
> 
> Work until both pages are finished and polished. Do not ask questions; make your own decisions.

## The extra line (Design27 session only)

> Use the design-27 skill to its full power for this work. Run its whole make workflow (brief, palette, type, icons, logo, motion, figure, page), use its refine verbs (polish, bolder, animate, typeset, adapt, harden and others) wherever they help, and run its check on both pages until each receipt grade is PASS.
