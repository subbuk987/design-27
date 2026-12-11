# Stacks

Load this file only when the stack is not plain HTML/CSS. The Hard Line uses HTML/CSS terms. This file maps it to each stack.

## Tailwind (v3 and v4)

- Put tokens in `@theme` (v4) or `theme.extend` (v3). Use the token classes, not raw palette steps.
- Use `overflow-x-clip`, not `overflow-x-hidden`.
- Use `w-full`, not `w-screen`.
- Use the `motion-safe:` and `motion-reduce:` variants.
- Use `focus-visible:ring-*`. Never use `outline-none` without a ring.
- Never use `transition-all`. Use `transition-colors`, `transition-opacity` or `transition-transform`.
- The checker reads class strings in `.html`, `.jsx`, `.tsx`, `.vue`, `.svelte` and `.astro` files, and string arguments to `cn()` and `clsx()`.

## React and Next.js (App Router)

- Load fonts with `next/font/local`. It is offline and makes no third-party request.
- Use `next/image` with real `alt` text.
- Keep server components by default. Add `"use client"` only to interactive parts.
- For route transitions, use the View Transitions API behind a feature check.
- The checker takes files and folders only, not URLs. Check the source or the static export: `node <skill-dir>/scripts/d27-cli.mjs check app/ --full` (or `src/app/`). For the export, set `output: "export"` in `next.config`, build, then `check out/ --full`.

### Next.js + Tailwind 4 recipe

A fresh create-next-app counts as no system. Remake from the brief.
1. In `app/globals.css` (or `src/app/globals.css`), paste the brief's `rootCss` into `:root`. Map the tokens into `@theme inline`, so classes such as `bg-canvas` read the same variables.
2. In the same file, add one `:focus-visible` outline rule and one `@media (prefers-reduced-motion: reduce)` block.
3. Load fonts with `next/font/local` from files in the repo. With no font files, use the system stack and waive `brief-world-drift` (SOFT) with a one-line reason. Never use `next/font/google`.
4. For a Desk at 390, open the detail as a full-height sheet or a route with a back link. Keep the list as the landing view.

"Improve the homepage" with no product brief: treat it as Pitch, label all sample data as sample, and apply the honesty rule.

```css
@import "tailwindcss";
:root { /* brief rootCss: --surface-canvas, --ink-primary, --ink-secondary, --accent-focal */ }
@theme inline {
  --color-canvas: var(--surface-canvas);
  --color-ink: var(--ink-primary);
  --color-ink-2: var(--ink-secondary);
  --color-accent: var(--accent-focal);
}
:focus-visible { outline: 2px solid var(--accent-focal); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
}
```

## Vue and Nuxt

- Put tokens as CSS custom properties in a global stylesheet.
- Use `<Transition>` with `transform` and `opacity` only.
- Scoped styles do not hide `:focus-visible` rules from the checker. It reads `<style>` blocks.

## Svelte and SvelteKit

- Set `transition:` directive durations from the timing table in `interaction.md`.
- Check `prefers-reduced-motion` with `matchMedia` before a custom transition.
- The checker reads `<style>` blocks and `class=` strings.

## Plain HTML and CSS

This is the default. Every rule applies as written.
