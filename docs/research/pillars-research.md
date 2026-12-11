# Design27 pillars research (synthesis)

Date: 2026-12-09. Sources: the 9 note files in `.arena/research/notes/` (colour, typography, novelty, icons-logos, motion-art, google-mwg, hairline, commands, sourcing). Each rule below keeps the citation from its note file. Read the note file for the full source list.

## 1. How to read this file

Every rule has a grade.

| Grade | Meaning | Use in Design27 |
|---|---|---|
| A | A standard (WCAG 2.2, W3C spec), a meta-analysis, or a replicated finding. | Hard gate only if it has no *(heuristic)* number and can be measured offline (see 1.1). The generator and `check` refuse output that fails. |
| B | One solid peer-reviewed study, or official platform guidance (Material, Apple HIG, web.dev, MDN). | Default. The user can override it, and the receipt names the override. |
| C | Weak, popular, contested or vendor-only. | Never a rule. Never a claim in output. See section 7. |

Analogy: an A rule is a traffic law. A B rule is the driving instructor's advice. A C claim is a rumour from a friend.

Other conventions:

- A number marked *(heuristic)* is our engineering choice. It is not a research result. We can tune it.
- "Large text" means >= 24px regular or >= 18.66px bold (WCAG 14pt bold). The colour note used 18.5px; this file uses the WCAG value.
- Contrast ratios are never rounded. 4.499:1 fails 4.5:1. 2.999:1 fails 3:1.

### 1.1 Grading pass (spec §5.8, 2026-12-09)

A rule is a **hard gate** only when all three are true: grade A, no *(heuristic)* number, and measurable offline from the files (no raters, field data or reference sites). Everything else is a default that the user can override, and the receipt names each override.

```mermaid
flowchart LR
  R[Rule] --> G{Grade A?}
  G -- no --> D[Default: overridable, receipt names override]
  G -- yes --> H{Heuristic number?}
  H -- yes --> D
  H -- no --> M{Measurable offline?}
  M -- no --> V[Advisory check or review prompt]
  M -- yes --> X[Hard gate]
```

| Change | Rules | Reason |
|---|---|---|
| A to B | C12 | Rests on one study (Palmer & Schloss 2010). |
| A to B | C13 | §5.8: dark-first brands must pass. Light-for-reading stays the default. |
| A to B | T6 | Rests on one study (Arditi & Cho 2005). It is a review prompt, not a check. |
| A to B | W3 | The source is browser-support data, not a requirement. `color-scheme` on `:root` is a default. |
| Default (heuristic number) | A5, A16 | 120 px and "2 genes" are our numbers. The grade stays A; the number is tunable. |
| Advisory (not measurable offline) | N1, N2, N3, N6, A7, A1 (LCP and INP at p75), W14 | Needs raters, field data or category reference sites. `check --full` prints N2 bytes per pixel and N10 colourfulness as advisory numbers only. |
| Review prompt (judgement) | A4, A6, N4, I4, T6 | A person or the agent judges these. No tool passes or fails them. |
| Kept as hard gate, with a note | C11 | The contrast parts (3:1 fill, 4.5:1 label) gate. "Reserve the accent hue" is a default; any chroma cap on neutrals is a heuristic. |
| Kept as hard gate, with a note | W5 | "Never vw alone" gates. The clamp max <= 2.5x min bound is a sufficient condition, not a WCAG test, so `check` reports it as a default. |

Static lints in `check` (research §6) and their tier: `vw-only-font-size` (T3, W5) and `no-outline-none` (W6) are hard gates. `no-px-font-size` (T3: WCAG does not fail px text under page zoom), `clamp-ratio` (W5 bound), `no-lazy-lcp-image`, `max-two-fetchpriority-high` (W15), `srcset-needs-sizes`, `img-needs-dimensions` (W16), `color-scheme-on-root` (W3) and `no-role-dialog-on-dialog` (W8) are defaults.

## 2. Rules per pillar (A and B only)

### 2.1 Colour

| # | Rule | Grade | Source |
|---|---|---|---|
| C1 | Build each tonal scale in OKLCH with monotonic L, 10-12 steps (e.g. L 0.98 to 0.15). Never interpolate in HSL or sRGB. | A | W3C CSS Color 4 |
| C2 | Gamut-map out-of-gamut colours by lowering chroma at fixed L and H, not by channel clipping. Emit an sRGB value for every colour; put P3 values behind `@media (color-gamut: p3)`. | A | CSS Color 4, gamut mapping |
| C3 | Compute contrast on the final sRGB values with WCAG relative luminance. Never use OKLCH L as a contrast proxy. | A | WCAG 2.2 contrast definition |
| C4 | Body, muted and placeholder text >= 4.5:1. Large text >= 3:1. | A | WCAG 2.2 SC 1.4.3 |
| C5 | UI boundaries, focus rings, state marks and chart marks >= 3:1 against adjacent colours. | A | WCAG 2.2 SC 1.4.11 |
| C6 | Optional AAA mode: body >= 7:1, large text >= 4.5:1. | A | WCAG 2.2 SC 1.4.6 |
| C7 | Check every text token against every surface it can sit on (bg, surface, raised, accent fill), in light and dark. | A | WCAG 2.2 SC 1.4.3 per pair |
| C8 | Links in body text are underlined by default. A link with no underline needs >= 3:1 against the surrounding text plus a non-colour cue on hover and focus. | A | WCAG 2.2 SC 1.4.1, G183 |
| C9 | WCAG 2.x is the only pass/fail gate. APCA appears only as an advisory number. Never label output "WCAG 3 compliant". | A | WCAG 3.0 WD Sept 2026 (algorithm still open) |
| C10 | Status colours always carry an icon or a text label. | A | WCAG 2.2 SC 1.4.1 |
| C11 | Reserve the accent hue for the primary CTA and key links. CTA fill >= 3:1 vs surround; CTA label >= 4.5:1. | A | Treisman & Gelade 1980; von Restorff; WCAG 1.4.3/1.4.11 |
| C12 | No large surfaces in dark yellow, olive or brown (OKLCH H 70-115, L 0.35-0.60, C > 0.05) unless the brand needs it. | B (was A: one study) | Palmer & Schloss 2010 PNAS |
| C13 | Default to a light theme for long-form reading. Ship dark through `prefers-color-scheme` plus a toggle. | B (was A: §5.8, dark-first brands pass) | Buchner & Baumgartner 2007; Piepenbrock 2013/14; Dobres 2017 |
| C14 | Sequential maps: strictly monotonic L spanning >= 0.5. Diverging maps: light neutral midpoint (L >= 0.9, C <= 0.02), mirrored L steps. Never emit rainbow or jet. | A | Borland & Taylor 2007; Crameri 2020; Liu & Heer 2018; Moreland 2009 |
| C15 | Use HCT tone gap >= 50 (about 4.5:1) or >= 40 (about 3:1) only as a first guess. Then run the WCAG gate. | B | Material 3 colour system |
| C16 | Do not pick hues by wheel templates. Default: brand-tinted neutrals + 1 accent + status hues. Optional second accent within 30-60 degrees of the first. | B | Schloss & Palmer 2011 |
| C17 | Map mood to chroma and lightness, not to hue. Calm: accent C <= 0.12, surfaces C <= 0.02, no large red (H 15-40, C > 0.15) surfaces. Energetic: accent C >= 0.16. | B | Wilms & Oberfeld 2018; Valdez & Mehrabian 1994 |
| C18 | Pleasant/friendly brief: surfaces L >= 0.95, moderate-chroma accents. | B | Valdez & Mehrabian 1994 |
| C19 | Keep the role structure fixed (bg, surface, text, muted, border, accent, status). Bias the seed hue toward category norms. Randomise only hue angle, chroma level and neutral tint. | B | Tuch et al. 2012 |
| C20 | Flag red/green finance meaning and white-heavy palettes for review when the locale is zh, ja or ko. | B | Jonauskaite et al. 2020 |
| C21 | Simulate protan, deutan and tritan (Machado 2009, severity 1.0). Status pairs keep OKLCH delta L >= 0.15 after simulation. Prefer blue/orange over red/green for binary contrasts. | B | Machado et al. 2009; Birch 2012 |
| C22 | Dark base L 0.13-0.22 (not #000). Each raised surface +0.03-0.05 L. Dark accents L 0.70-0.85 with lower chroma. Body text L 0.90-0.95. Rebuild dark tokens from the scales; never invert. | B | Material dark theme; Apple HIG |
| C23 | Categorical chart sets: max 8 colours, default <= 6, L within 0.15, every pair CIEDE2000 >= 10 after CVD simulation *(10 is heuristic)*. | B | Healey 1996; Okabe & Ito 2002; Stone et al. 2014 |
| C24 | Thin lines and small markers use the darker, higher-chroma scale end and >= 3:1 vs the plot background. | B | Szafir 2018; WCAG 1.4.11 |

Conflict resolved: C1 (scales in OKLCH) and W9 below (`color-mix`, do not shift only L at runtime) do not clash. The palette generator computes scales offline with its own gamut mapping and writes final values. Runtime tints in CSS use `color-mix(in oklab, ...)`.

### 2.2 Typography

| # | Rule | Grade | Source |
|---|---|---|---|
| T1 | Body line-height >= 1.5 (unitless). Paragraph spacing >= 1.5x line spacing. Text blocks <= 80ch. | A | WCAG 2.2 SC 1.4.8 |
| T2 | Layout keeps all content under the 1.4.12 override (line-height 1.5, paragraph 2em, letter 0.12em, word 0.16em). No fixed heights on text boxes. No `overflow:hidden` that clips text. Check by injecting the override in Playwright. | A | WCAG 2.2 SC 1.4.12 |
| T3 | Text resizes to 200% with no loss. Root and body sizes in rem. Every `clamp()` has a rem term in min and preferred values. No viewport-only units. | A | WCAG 2.2 SC 1.4.4 |
| T4 | Body text >= 4.5:1; large text >= 3:1. | A | WCAG 2.2 SC 1.4.3 |
| T5 | Never ship OpenDyslexic, Dyslexie or any "dyslexia font". Offer an opt-in reading mode: body >= 18px, letter-spacing 0.05-0.12em, word-spacing 0.16em, plain upright face. | A | Wery & Diliberto 2017; Kuster 2018; Rello & Baeza-Yates 2016; Zorzi 2012 |
| T6 | Do not justify a face by "serif vs sans readability". Choose by persona fit and x-height. | B (was A: one study; review prompt) | Arditi & Cho 2005 |
| T7 | Body >= 1rem (16px). Compare faces at normalised x-height. Align fallback x-height with `font-size-adjust` or `size-adjust`. | B | Legge & Bigelow 2011; Wallace 2022 |
| T8 | Default body measure 60-70ch; allow 45-80ch. | B | Dyson & Haselgrove 2001; WCAG 1.4.8 |
| T9 | Body text is upright roman. Italic only for emphasis runs. No script or novelty body. | B | Rello & Baeza-Yates 2016 |
| T10 | Body letter-spacing >= 0. Negative tracking only at >= 24px, never tighter than -0.03em. Labels < 14px and all-caps labels >= +0.02em. | B | Apple SF tracking; Zorzi 2012 |
| T11 | Tag each face with a persona (Henderson dimensions + class: serif = stable/formal, sans = modern/neutral, rounded = friendly, script = elegant). Reject faces that conflict with the brief. | B | Henderson et al. 2004; Shaikh & Chaparro 2016; Brumberger 2003 |
| T12 | Finance, health, legal and gov builds never use novelty or script faces for body or nav. Novelty comes from the display face only. | B | Doyle & Bottomley 2004; Brumberger 2003 |
| T13 | Max 2 families (display + body). Max 4 static or 2 variable files on first load. | B | web.dev fonts |
| T14 | Use a variable font only for >= 3 weights/styles of one family. Set axes through `font-weight`, `font-stretch`, `font-optical-sizing`; `font-variation-settings` only for custom axes. | B | web.dev; CSS Fonts 4 |
| T15 | WOFF2 only, subset with `unicode-range` (latin first). Budget about 30 KB per static subset, about 60 KB per variable subset, <= 120 KB fonts total. | B | web.dev; Web Almanac 2024; live Inter measurement (48,260 B latin 400..700) |
| T16 | `font-display: swap` for display faces; `optional` or `swap` for body. Never `block` on body. | B | web.dev font-display |
| T17 | Preload at most 1-2 above-the-fold WOFF2 files, each with `crossorigin`. Inline `@font-face` in `<head>`. No base64 font binaries. No `fetchpriority=high` on fonts. | B | web.dev; MWG performance.md |
| T18 | Every web font gets a metric-matched local fallback (`size-adjust`, `ascent-override`, `descent-override`, `line-gap-override` from OS/2 and hhea) and a generic family at the end of the stack. | B | MDN size-adjust; web.dev |
| T19 | Ship only OFL, Apache or owned fonts. Write the licence next to the files. Respect Reserved Font Names on subsets. | B | SIL OFL 1.1 |
| T20 | No icon fonts. Icons are SVG. | B | web.dev |
| T21 | Reading mode offers a user-switchable alternate body face (or `system-ui`). | B | Wallace et al. 2022 |
| T22 | `text-wrap: balance` on headings only, `text-wrap: pretty` on body. Never on `*`. | B | MWG typography.md |

### 2.3 Icons

| # | Rule | Grade | Source |
|---|---|---|---|
| I1 | Meaningful icon-only icons >= 3:1 against adjacent colours. Icons beside a text label with the same meaning are exempt. | A | WCAG 2.2 SC 1.4.11 |
| I2 | Interactive icon targets >= 24x24 CSS px (or a clear 24px circle). 44x44 under `(pointer: coarse)`. | A | WCAG 2.2 SC 2.5.8 / 2.5.5 |
| I3 | Every SVG has a non-zero `viewBox` (icons `0 0 24 24`). Use `vector-effect=non-scaling-stroke` when the stroke must stay constant under transforms. | A | SVG 2 |
| I4 | Use conventional metaphors for standard actions (search, home, close, menu). Do not invent new ones. | A (review prompt) | McDougall et al. 1999/2000; Isherwood 2007 |
| I5 | Every non-universal icon has a visible text label. Icon-only only for search, home, print, close, menu, and each needs `aria-label`. No hover-only labels. | B | NN/g 2014; Wiedenbeck 1999 |
| I6 | 24 grid, geometry inside 1..23, one stroke width per set (default 2), one cap/join family per set, gaps >= 2px. | B | Lucide guide |
| I7 | Corner radius 2px on shapes >= 8px, 1px below, from the UI radius family {0,1,2,3}. | B | Lucide guide |
| I8 | Stroke follows body weight: 300->1.5, 400->1.75, 500->2, 600->2.25, 700->2.5. Dark mode: -0.25. | B | Apple SF Symbols; Material GRAD (platform convention) |
| I9 | Inline icons 1.0-1.25x font-size. Button/nav icons = line-height. Interactive icons >= 16px. Centre on cap height. | B | Apple SF Symbols; Material (convention) |
| I10 | Rendered stroke 1.5-2px at every size. At 16px use stroke about 2.25 on the 24 grid. Below 16px use a simplified variant (<= 3 subpaths). | B | Material opsz; Fluent 2; Byrne 1993 |
| I11 | Filled variant only for state (selected, active, `aria-current`). Outline at rest. Colour is `currentColor`. | B | Material FILL axis |
| I12 | One icon family per build. Lucide/Tabler restyle through root `stroke-width` (1.25-2.5). Phosphor: pick a weight folder, never set `stroke-width`. | B | Inspected sources (lucide-static 1.89.0, Tabler 3.56.0, Phosphor 2.1.1) |
| I13 | Sanitise every fetched SVG: whitelist shape elements and attributes; drop `script`, `foreignObject`, `on*`, external `href`, `url()` in style. Reject files > 8 KB. | B | SVG 2 (active content); measured sizes 356-482 B |

### 2.4 Logo

| # | Rule | Grade | Source |
|---|---|---|---|
| L1 | A logo used as a link gets a focus indicator >= 3:1 (logo colours themselves are exempt). | A | WCAG 2.2 SC 1.4.11 |
| L2 | Wordmark to paths: parse the TTF glyf table (with composites), emit quadratic path commands with y flipped. If there is no glyf table (CFF), pick another family. Latin, Greek, Cyrillic only. | A | OpenType spec / ISO 14496-22 |
| L3 | Google static TTFs have no legacy `kern` table. Either parse GPOS PairPos (formats 1, 2) or apply manual pair adjustments. | A | OpenType GPOS; measured Inter |
| L4 | PNG and ICO with built-ins only: ICONDIR + entries + PNG payloads; PNG = signature + IHDR + IDAT (deflate) + IEND with CRC32. | A | PNG ISO 15948; Microsoft ICO |
| L5 | Mark: 2-4 primitives (hard max 6), one symmetry axis or rotational symmetry, one corner/stroke family, one natural cue (curve or initial). | B | Henderson & Cote 1998 |
| L6 | New brands in positive categories: descriptive mark. Negative categories: no descriptive cue. | B | Luffarelli et al. 2019 |
| L7 | Rounded mark for comfort/softness; angular mark for durability/strength. | B | Jiang et al. 2016 (details not re-verified) |
| L8 | Small-size test at 16 and 32px: <= 3 shapes at 16px, gaps and features >= 1px, strokes >= 1.5px. Works in one colour (all black, all white). | B | Google favicon docs; Byrne 1993 |
| L9 | Favicon set: `favicon.ico` (16+32), `icon.svg` with a dark-mode `<style>`, apple-touch 180 opaque (art about 140), 192 and 512 PNG, maskable 512 with art in the central 80%. Square, stable URL. | B | Google Search Central; Apple; W3C manifest |
| L10 | Logo SVG hygiene: `viewBox`, `xmlns`, text as paths, no `<text>`/raster/filters, `role="img"` + `<title>`, coordinates on an integer or 0.5 grid, no non-uniform scale on letters. | B | SVG 2; Apple custom symbols |
| L11 | Self-check the outline parser: path wordmark advance width within 1% of the same text rendered through `@font-face` in Chrome. Test a composite glyph in 3 families. | B | derived check |

### 2.5 Motion

| # | Rule | Grade | Source |
|---|---|---|---|
| M1 | Every motion token set has a reduced-motion twin: spatial moves become fades <= 150 ms or 0 ms; no parallax, z-depth, blur-in or scale > 1.05. Art shows its final static frame. | A | WCAG 2.2 SC 2.3.3, C39; Apple HIG |
| M2 | Autoplay motion > 5 s beside other content has a visible, keyboard-operable pause/stop/hide control. Scroll- or hover-started motion counts. Pause-on-hover alone fails. | A | WCAG 2.2 SC 2.2.2 |
| M3 | No more than 3 flashes per second, in any motion setting. | A | WCAG 2.2 SC 2.3.1 |
| M4 | Durations on a 50 ms grid, 50-1000 ms. Feedback 50-150, component 150-300, large surface 250-500. UI chrome never > 500 ms. | B | Material 3 tokens; NN/g 2020 |
| M5 | Exit duration <= 0.85x enter duration. | B | NN/g |
| M6 | Enter = decelerate `(0,0,0,1)` or `(0.05,0.7,0.1,1)`. Exit = accelerate `(0.3,0,1,1)` or `(0.3,0,0.8,0.15)`. On-screen move = standard `(0.2,0,0,1)`. Linear only for opacity loops, progress bars, spinners. | B | Material 3 easing |
| M7 | Opacity/colour springs: damping 1. Spatial springs: damping 0.9, stiffness 1400 (small), 700 (sheets), 300 (full screen). | B | Material 3 springs |
| M8 | Frequent interactions: <= 150 ms or no motion. No decorative motion on frequent system actions. | B | NN/g; Apple HIG |
| M9 | All motion is interruptible. No input lock during an animation. | B | Apple HIG |
| M10 | No stagger by default. If used, total stagger window <= 100 ms *(heuristic)*. | B | Chevalier et al. 2014 |
| M11 | Animate only `transform` and `opacity` (`filter` sparingly). Lint out keyframes on top/left/width/height/margin. `will-change` only on constantly changing elements. | B | web.dev animations |
| M12 | Overlay entry/exit: opacity/transform + `display` + `overlay`, `transition-behavior: allow-discrete`, `@starting-style`, about 0.2 s. | B | MWG motion.md |
| M13 | Wrap animations that must not exist in `@media (prefers-reduced-motion: no-preference)`. Use `reduce` only to soften. Never use the global `animation-duration: 0.01ms` hack. Keep colour transitions. | B | MWG motion.md |
| M14 | Scroll-driven effects inside `@supports ((animation-timeline: view()) and (animation-range: entry))` and inside `no-preference`. No fallback for decoration. No polyfill. | B | MWG scroll-entry-exit-effects.md |
| M15 | No sustained oscillation near 0.2 Hz (about 5 s period) on elements > 25% of the viewport. | B | Apple HIG (visionOS) |

### 2.6 Art and figure placement

| # | Rule | Grade | Source |
|---|---|---|---|
| A1 | Hero art adds 0 to CLS (reserved `aspect-ratio`; SSR renders the empty box). Mobile LCP <= 2.5 s and INP <= 200 ms at p75. | A (CLS part gates; LCP/INP p75 advisory) | web.dev Core Web Vitals |
| A2 | No signature art or key content in a right rail or a banner-shaped strip (wider than 4:1 above content). No baked-in text, no boxed card beside body copy. | A | NN/g banner blindness 1997/2007/2018; Benway 1998 |
| A3 | No decorative art inside prose columns. Section-break art is `aria-hidden`, low contrast, static or one-shot (< 5 s). | A | Rey 2012; Sundararajan & Adesope 2020 |
| A4 | Animate an illustration only when it shows a change the user must understand. Otherwise static or one-shot. The figure's answer shows a real domain change ("variable = X of the product"). | A (review prompt) | Hoffler & Leutner 2007; seductive-details meta-analyses |
| A5 | Looping art sits >= 1 column or 120 px *(heuristic)* from body text, and stops after 5 s or has a pause control. | A (default: 120 px is heuristic) | Abrams & Christ 2003/06; Pratt 2010; WCAG 2.2.2 |
| A6 | Do not design for the F-pattern. Front-load headings, put key points in the first 2 paragraphs, keep the text column's left edge clear of art. Mirror for RTL. | A (review prompt) | NN/g 2006, 2017 |
| A7 | Pick each figure's object at the basic level (one concrete noun: scale, lamp, reel). Check: 5 of 5 raters (or a vision-model proxy) name it in one word at 160 px. | A (advisory: needs raters or a vision model) | Rosch et al. 1976 |
| A8 | Informative figure parts >= 3:1 against adjacent fills, light and dark. On fail, switch to decorative mode and say so. | A | WCAG 2.2 SC 1.4.11 |
| A9 | Each figure has exactly one mode. Decorative: `aria-hidden`, no focus, read-out text also in page copy. Informative: `role="img"` + `aria-label`, or `role="group"` when interactive. | A | WCAG 2.2 SC 1.1.1; WAI images tree |
| A10 | Interactive figures work from the keyboard: Tab focuses, arrows step, Home/End jump, Escape/blur rest. Read-out goes to `aria-live="polite"` on change only, never from autoplay. | A | WCAG 2.2 SC 2.1.1 |
| A11 | No path gestures (flick, drag path) or multi-touch as the only way. Every verb works from pointer position or one tap. | A | WCAG 2.2 SC 2.5.1 |
| A12 | Pick zones >= 24x24 CSS px; max picks per row = floor(width/24). Below that, merge picks or go decorative. | A | WCAG 2.2 SC 2.5.8 |
| A13 | Figure focus ring >= 3:1, 2 px wide, 2 px offset. | A | WCAG 2.2 SC 1.4.11, 2.4.7 |
| A14 | Under reduced motion, state changes land in one frame; ambient loops and autoplay do not start. Check: 2 frames 16 ms apart are identical. | A | WCAG 2.2 SC 2.3.3 |
| A15 | Autoplay > 5 s shows a visible, focusable pause button >= 24 px on or beside the figure. | A | WCAG 2.2 SC 2.2.2 |
| A16 | Keep the object category-typical; put novelty in the surface genome. A new build differs from the last 5 builds in >= 2 genome genes *(heuristic)*. | A (default: 2 genes is heuristic) | Hekkert 2003; Reber 2004; Montoya 2017 |
| A17 | One signature art element per page, in the first viewport, beside or behind the H1, never between H1 and primary CTA. | B | Tuch 2012; Lindgaard 2006 |
| A18 | Proof sections use information-carrying images: real product, people or data. | B | NN/g photos-as-content eyetracking |
| A19 | Each actor: 2-3 diagnostic primitives + <= 6 supporting. Caps 12 per actor, 40 per figure *(heuristic)*. | B | Biederman 1987 |
| A20 | Shape carries identity in grayscale at 160 px; colour is only the accent. No part < 8 viewBox units on its short side at 480 width. | B | Biederman & Ju 1988; WCAG 1.4.1 |
| A21 | Under `(hover: none)` a tap picks and holds; a second tap or tap outside releases. No hover-only information. | B | Media Queries 4 |
| A22 | One shared rAF loop. Figures sleep offscreen (IntersectionObserver) and when settled. Per-frame script <= 10 ms. | B | web.dev RAIL |

### 2.7 Novelty model

| # | Rule | Grade | Source |
|---|---|---|---|
| N1 | Judge the first viewport as a static screenshot at 50 ms and 500 ms. Appeal rankings must agree. No reliance on scroll, motion or copy. | A (advisory: needs raters) | Lindgaard 2006; Tractinsky 2006; Tuch 2012; Reinecke 2013 |
| N2 | First-viewport complexity (compressed bytes per pixel, 1280x800 screenshot) <= median of 10 category reference sites. | A (advisory: needs reference sites) | Tuch 2012; Reinecke 2013; Tuch 2009; Landwehr 2011 |
| N3 | Add novelty only on top of held typicality. Gate: >= 90% of raters name the category after a 500 ms flash *(90% is heuristic)*. | A (advisory: raters, 90% is heuristic) | Hekkert et al. 2003 |
| N4 | Fluent skeleton: WCAG AA contrast, one grid, clear balance or symmetry, repeated component patterns. | A (review prompt) | Reber et al. 2004; WCAG 2.2 |
| N5 | Repeat brand tokens (logo, accent, type pair) on every page of one site. Vary surface tokens across builds. | A | Bornstein 1989; Montoya 2017 (inverted-U) |
| N6 | Test beauty and usability separately: an appeal rating plus a short task test. | A (advisory: needs raters and a task test) | Kurosu & Kashimura 1995; Tractinsky 1997/2000 |
| N7 | Layout-embedding distance to the category centroid <= reference-set median. | B | Tuch et al. 2012 |
| N8 | >= 5 of 6 core objects in expected regions (logo top-left to home, nav top bar, search and cart/account top-right on shops, legal/contact in footer). | B | Roth et al. 2010 |
| N9 | Novelty lives in surface richness (texture, type, art, colour detail), not the skeleton, and stays under the N2 gate. | B | Landwehr et al. 2011 |
| N10 | Colourfulness (Hasler-Susstrunk M) defaults to a moderate band; tune per audience. | B | Reinecke & Gajos 2014 |
| N11 | Visual clarity gate: >= 90% of blocks on grid lines *(heuristic)*. | B | Schrepp 2021; Tuch 2012 CHB |

### 2.8 Modern web platform

| # | Rule | Grade | Source |
|---|---|---|---|
| W1 | Tooltips open on hover and focus, never move focus, stay hoverable, close on Esc. | A | WCAG 2.2 SC 1.4.13 |
| W2 | Controls >= 24x24 CSS px; >= 44x44 under `(pointer: coarse)`. Use `min-block-size`/`min-inline-size`, not fixed height. Inline text links exempt. | A | WCAG 2.2 SC 2.5.8, 2.5.5 |
| W3 | Colour tokens in `oklch()`. `<meta name="color-scheme" content="light dark">` and `color-scheme: light dark` on `:root` (not body). Pairs through `light-dark()`. | B (was A: support data, not a requirement) | web-features (all Widely) |
| W4 | Never show state with colour alone. In forced colours, use system-colour fallbacks; do not rely on `box-shadow`, `background-image` or `border-image` for state. | A | WCAG 2.2 SC 1.4.1, 1.4.11 |
| W5 | Font-size in rem, unitless line-height about 1.5, measure near 60ch (<= 80). Fluid type `clamp(min-rem, rem + vw, max-rem)` with max <= 2.5x min; never vw alone. | A | WCAG 1.4.4, 1.4.8 |
| W6 | Style `:focus-visible`, not `:focus`. Never remove `outline` without a >= 3:1 replacement. | A | WCAG 2.2 SC 1.4.11, 2.4.7 |
| W7 | Overlay decision tree: blocking task = `<dialog>` + `showModal()`/`command="show-modal"`; in-page panel = `<dialog popover>`; menus, tooltips, toasts = a semantic element with `popover`, never `<dialog>`. | B | MWG dialog.md |
| W8 | Native modal: no `role=dialog`, `aria-modal`, manual focus trap, `inert`, Esc handler or focus-return code. `overscroll-behavior: contain` on `dialog:modal` and `::backdrop`. No `overflow:hidden` scroll lock on body. | B | MWG dialog.md |
| W9 | Tints/shades: `color-mix(in oklab, c, white|black N%)`. Do not shift only OKLCH L at runtime. Never mix neutrals in oklch (hue bug at C < 0.02). Extra lightness shift <= 30%. Gradients in oklab/oklch. | B | MWG color.md |
| W10 | Every `commandfor` button in a form has `type="button"`. Load popover/invoker/anchor polyfills only after a feature check, by dynamic import. | B | MWG declarative-dialog-popover-control.md |
| W11 | Anchor positioning only inside `@supports (anchor-name: --a)` (full group is Limited: no Firefox). Use `position-area` + `position-try-fallbacks: flip-block`. | B | web-features, Dec 2026 |
| W12 | Components respond to their container (`container-type: inline-size`). No height queries on inline-size containers. `:has()` for parent state; no nested `:has()`. | B | MWG size-aware-styling.md |
| W13 | Fixed/sticky bars: one row, < 12% of viewport height, never stacked. No newsletter modal or interstitial on load. | B | MWG content-first (platform guidance) |
| W14 | CWV pass only at p75, mobile and desktop separately: LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1. | B | web.dev/vitals |
| W15 | LCP image is an `<img>` in HTML with `fetchpriority=high`, never `loading=lazy`. High on <= 2 images. Below fold: `loading=lazy`. Hidden near-viewport images: `fetchpriority=low`. | B | MWG optimize-image-priority.md |
| W16 | Every image has `width`/`height` or `aspect-ratio`. `srcset` always with `sizes`. `<picture>`: AVIF, WebP, JPEG. | B | MWG performance.md |
| W17 | Main thread: < 50 ms sync; 50-250 ms split with `scheduler.yield()`; > 250 ms to a Worker. `content-visibility: auto` + `contain-intrinsic-size` on large off-screen sections. | B | MWG performance.md |
| W18 | View transitions: one element per name per state; shared names only on hero/heading elements; move focus to the new heading after; cross-document only inside `no-preference`. | B | MWG transitions guides |
| W19 | Support policy: Widely = no fallback. Newly or Limited = feature-detect + progressive enhancement, fallback named. User can override the target in AGENTS.md/CLAUDE.md. Print a Baseline line (feature, status, date, fallback) for each non-Widely feature. | B | MWG SKILL.md; WebDX Baseline |

## 3. Illusion-of-novelty model

Idea: the page skeleton stays typical for its category, so it feels easy and familiar. Only the surface changes between builds, so each build feels new. Typicality and novelty each predict liking only when the other is held (Hekkert 2003).

Analogy: every McDonald's has the same counter, menu board and queue. Users know where to go. The wall art and the colours change by city. The store feels local, but nobody gets lost.

```mermaid
flowchart LR
  B[brief + category] --> S[Skeleton: keep typical]
  B --> G[Surface genome: make novel]
  S --> P[Page]
  G --> P
  P --> T{Typicality gates N3 N7 N8}
  P --> N{Novelty gates vs last 5 builds}
  T -- fail --> M[Move novelty from skeleton to surface]
  N -- fail --> R[Regenerate surface tokens, new seed]
  M --> P
  R --> P
  T -- pass --> OK[Ship]
  N -- pass --> OK
```

| Page part | Keep typical or make novel | How it is measured |
|---|---|---|
| Layout skeleton (section order, grid, column count) | Keep typical | Blurred greyscale layout embedding; distance to category centroid <= reference median (N7). >= 90% blocks on grid (N11). |
| Core object positions (logo, nav, search, cart, CTA, footer links) | Keep typical | >= 5 of 6 in expected regions (N8). |
| Category signal at a glance | Keep typical | >= 90% name the category after a 500 ms flash (N3); vision-model proxy in tooling. |
| Colour role structure (bg, surface, text, muted, border, accent, status) | Keep typical | Fixed role list present; WCAG matrix passes (C4-C7, C19). |
| Icon metaphors, overlay types, link styling | Keep typical | Icon whitelist and label audit (I4, I5); overlay chooser (W7); links underlined (C8). |
| Brand tokens within one site (logo, accent, type pair) | Keep typical (repeat) | Same tokens on every page (N5). |
| Figure object and its diagnostic parts | Keep typical | 160 px grayscale one-noun naming test on 3 seeds (A7, A20). |
| Seed hue angle, chroma level, neutral tint | Make novel | Accent CIEDE2000 > 20 vs history *(heuristic)*; must stay inside category hue bias (C19). |
| Display face, type-scale ratio | Make novel | Font pair differs from history; ratio is a seeded variable (1.125-1.333 UI, up to 1.5 display). Body face stays category-typical (T12). |
| Icon style (stroke 1.5-2.5, radius {0,1,2,3}, cap style) | Make novel | Genome diff vs history; metaphors unchanged. |
| Signature art, texture, pattern, figure genome | Make novel | Art embedding (layout masked) cosine < 0.85 vs history *(heuristic)*; >= 2 genome genes differ from last 5 builds (A16). |
| Motion character (calm/lively/snappy) | Make novel within tiers | Must stay inside M4-M8 limits. |
| Overall richness | Bounded | Complexity <= category median (N2); colourfulness M in band (N10); 50/500 ms rankings agree (N1). |

## 4. Command set

Invocation: `/design27 <verb> [args]`, alias `/d27`. Natural language routes through an alias + phrase map (>= 5 aliases per command; 18 of 20 test phrasings must route; unmatched words get 1-3 suggestions, never "unknown command"). Every command states what it will write before it writes, never overwrites a user file without a yes, and ends with a 3-line receipt (files made, checks run, next command).

```mermaid
flowchart TB
  U[user words] --> R[router: aliases + phrase map]
  R --> MK[Make: new files]
  R --> RF[Refine: edit a target]
  R --> SY[System: tokens]
  R --> SH[Show: compare and judge]
  MK --> H[(.design27/history.json + brief.md)]
  RF --> H
  SH --> H
```

**Make** (generate new assets)

- `brief`: capture job, audience, material, tone and category in one short intake.
- `palette`: colour system with roles and passing contrast pairs, light and dark.
- `type`: font pairing, type scale and self-hosted font files.
- `icons`: an icon set on one grid and one stroke.
- `logo`: wordmark, mark, lockups and favicon set.
- `motion`: motion tokens and named recipes with reduced-motion twins.
- `figure`: one illustration, diagram, pattern or hero art piece.
- `page`: a full page from brief and tokens, then an automatic `check`.

**Refine** (change a target, keep its identity; no new colour, font or radius without asking)

- `polish`: fix alignment, spacing, states and small inconsistencies.
- `bolder`: raise impact with what the system already owns.
- `quieter`: lower intensity, keep hierarchy.
- `simplify`: remove elements and steps that do no work.
- `recolor`: add or shift colour with a purpose.
- `typeset`: fix text hierarchy, measure, size, weight and pairing.
- `animate`: add purposeful motion from the motion tokens.
- `adapt`: make the target work at other sizes, inputs and contexts.
- `harden`: survive worst-case data, errors, empty/loading states and i18n.

**System** (tokens in, tokens out, health)

- `extract`: pull tokens and repeated patterns from a site, codebase or screenshot.
- `export`: write DTCG 2025.10 JSON (canonical) and translate to CSS, Tailwind v4, SCSS or Figma.
- `doctor`: check setup and drift; fix the mechanical parts.

**Show** (look, judge, choose)

- `variants`: 3 (max 5) parallel options on named axes in a gallery; `pick <n>` promotes one.
- `check`: numbered P0-P3 findings with fixes; `fix all` or `fix 1, 3`.
- `compare`: side-by-side with metric diffs (contrast, complexity, typicality, CLS, bytes).

Modifiers: `again` (new seed), `+ check`, `fix all` / `fix 1, 3`, `pick <n>`.

No-argument menu: at most 3 state-based picks, then the 4 families, <= 9 commands each, family prefix, no emoji, never auto-run. Max 3 positional arguments per command. One main skill; shortcut skills set `disable-model-invocation: true`. SKILL.md < 500 lines; each command loads only its own reference file.

## 5. Generator specs

Network policy for all generators: no network at task time unless the row says so. Every downloaded file is pinned in `assets.lock.json` `{url, sha256, bytes, licence}`; a hash change for the same URL is a hard error. No telemetry. No `npx @latest`.

### 5.1 palette

- **Inputs:** mood words or an anchor hex; optional `from <url|image>`; brief category and locale; optional AAA flag.
- **Outputs:** `tokens/color.tokens.json` (DTCG), `palette.css` (`oklch()` + sRGB fallback, P3 behind `color-gamut`, `light-dark()` pairs, `color-scheme` on `:root`, forced-colours fallbacks), swatch sheet HTML with every ratio. Optional chart sets (categorical, sequential, diverging).
- **Enforced:** C1-C24, W3, W4, W9. Hard gate (non-zero exit): C3-C7, C10, C11, C14. CVD simulation for every palette (C21). Dark tokens rebuilt from scales (C22). APCA column labelled advisory (C9).
- **Novelty knobs:** hue angle, chroma level, neutral tint (C19).
- **Network:** none. Image/URL input is read locally or through the existing jailed browser.

### 5.2 type

- **Inputs:** tone words, domain/category, fonts to keep, scale ratio seed.
- **Outputs:** `tokens/type.tokens.json`, `fonts/*.woff2` (latin subset), local `@font-face` CSS with `unicode-range` and `font-display`, metric-matched fallback `@font-face`, `fonts/LICENSES.md`, <= 2 preload tags, specimen HTML at normalised x-height, opt-in reading-mode token set.
- **Enforced:** T1-T22, W5. Persona tagging and category typicality (T11, T12). Blocklist: dyslexia fonts, script/novelty body. Caps: 2 families, 120 KB total.
- **Selection:** from a static trimmed index shipped with the skill (built by a maintainer script from `fonts.google.com/metadata/fonts` + `METADATA.pb` licence). Filter: not Noto, not brand font, has latin, body has 400 and 600/700 or a wght axis covering 400..700. UFL families excluded.
- **Network:** yes, once per font. `fonts.googleapis.com/css2` (axis tags alphabetical, full desktop Chrome UA; assert `format('woff2')` and `wOF2` magic; fail closed) and `fonts.gstatic.com` files. Pinned in the lockfile. Never fetch the metadata index at user time.

### 5.3 icons

- **Inputs:** nouns, style (line or solid), size (default 24), body font weight and radius tokens.
- **Outputs:** `icons/*.svg`, a sprite, a React component index, a contact sheet, `icons/LICENSES.md` (fetched licence text; Lucide ISC + Feather MIT notice; Tabler and Phosphor MIT).
- **Enforced:** I1-I13. One family per build. Stroke from body weight (I8). Filled only for state (I11). `currentColor` only. Label audit: icon-only outside {search, home, print, close, menu} is flagged.
- **Network:** yes. jsDelivr with an exact version (e.g. `lucide-static@1.89.0`), verified against the jsDelivr flat-listing SHA-256. Fallback: npm registry tarball verified with `dist.integrity` sha512 and a built-in tar reader. Never unpinned URLs. Every SVG goes through the sanitiser (I13).

### 5.4 logo

- **Inputs:** brand name, style words, category valence, brand attributes (soft vs strong), seed.
- **Outputs:** `logo/mark.svg`, `logo/wordmark.svg` (outlined paths), horizontal and stacked lockups, one-colour variants, favicon set (`favicon.ico`, `icon.svg` with dark style, 180, 192, 512, maskable 512), HTML link tags and manifest entries, usage sheet (min size, clear space).
- **Enforced:** L1-L11. Mark from 2-4 primitives in a category-cue pool, one symmetry, one radius family (L5-L7). Small-size raster test at 16/32 px; on fail, simplify or reject (L8). SVG hygiene lint (L10). Outline width self-check (L11).
- **Rendering:** wordmark TTF parsed by a built-in glyf/cmap/hmtx parser; rasterise through the existing `chrome-cdp` `Page.captureScreenshot`; PNG/ICO encoder with built-in zlib (CRC32 table when `zlib.crc32` is missing).
- **Network:** yes, once. Fetch the static TTF with no UA (static instanced glyf). Display-only faces may use `css2?text=` for exact glyphs; download once (kit URLs are not documented as permanent). Pinned in the lockfile.

### 5.5 motion

- **Inputs:** character (calm, lively, snappy).
- **Outputs:** `tokens/motion.tokens.json` (durations, easings, springs), `motion.css` with named recipes, the reduced-motion twin, overlay entry/exit recipe.
- **Enforced:** M1-M15, A14. Lint: animatable properties, duration tiers, exit <= 0.85x enter, easing by direction, reduced-motion block present, no 0.01ms hack, no flash > 3 Hz, autoplay > 5 s has a pause control.
- **Network:** none.

### 5.6 figure

- **Inputs:** domain subject, kind (art, diagram, pattern, chart), size, mode (decorative or informative), seed; palette tokens.
- **Outputs:** `figures/<name>.svg` (or a Cutfold component), alt text or `aria-label`, `data-d27-seed`, a contact sheet (rest, answer, 160 px, grayscale, reduced motion, light, dark, keyboard state).
- **Engine (Cutfold):** front-elevation paper-cut relief, solid fills, hard offset lift shadow, no wireframe. 12 primitives (slab, disc, ring, capsule, wedge, arc, cord, teeth, grid, rule, fold, lift). Scene = ground + actor + up to 2 props + a signal. 8 verbs (Aim, Level, Pick, Tip, Route, Scrub, Reveal, Pulse), each with a keyboard mapping. ViewBoxes 3:2 (480x320) and 1:1. 5 `:where()` theme tokens from the palette. Budgets: core <= 7 kB brotli, <= 2.5 kB per figure, <= 60 kB for 30 figures. 30 launch objects listed in `notes/hairline.md`.
- **Enforced:** A1-A22 (figure-relevant), M1-M3. Concept must state "variable = X of the product" (A4). Contrast gate on token pairs; fail = decorative mode (A8). Genome diff vs last 5 builds (A16). Placement lint: one signature element in hero, no right rail, no art in prose (A2, A3, A17).
- **Network:** none. `--adopt logo.svg` reads a local file and flags third-party marks.

## 6. Cross-cutting checks used by `check`

- WCAG matrix (C3-C8), text-spacing override injection (T2), 200% zoom (T3), target sizes (I2, W2, A12).
- First-impression metrics: compressed bytes per pixel, colourfulness M, grid share, typicality distance (N1-N11).
- Static lint of anti-patterns: `outline:none` without replacement, px font-size, lazy hero image, > 2 `fetchpriority=high`, `srcset` without `sizes`, img without dimensions, `color-scheme` on body, vw-only font-size, clamp max > 2.5x min, `text-wrap` on `*`, `role=dialog` on `<dialog>`.
- Perf probe (Playwright trace): long tasks > 50 ms, CLS from art, LCP element and time.
- Baseline stamp from a pinned web-features snapshot refreshed at release time (W19).

## 7. Do not claim (C grade)

Design27 output, docs and marketing must never state these.

**Colour**
- Hue meanings as causes (blue = trust, green = growth, orange = cheap, purple = luxury); universal colour psychology for logos.
- A percent conversion lift from a button colour.
- "Colour drives 62-90% of snap judgments" (Singh 2006 is not an empirical estimate).
- "Colour raises brand recognition by 80%".
- Red raises attractiveness (Lehmann 2018 meta: small, biased); red lowers test performance (Gnambs 2020: no evidential value).
- Complementary/triadic/split templates make designs better; 60-30-10 is research-based.
- APCA is the WCAG 3 standard; output is WCAG 3 compliant.
- Pure black/white causes halation for most users.
- Dark mode is easier on the eyes, better for reading, or always saves battery.
- Colour-emotion meanings are universal in every detail.

**Typography**
- Sans is more readable on screens than serif.
- Dyslexia fonts improve reading.
- Golden ratio or any modular scale improves readability or conversion (the ratio is a variety variable only).
- Font-pairing rules are evidence-based.
- 45-75 characters per line is the optimal speed.
- Baskerville (or any face) makes claims more believable.
- Disfluent fonts (Sans Forgetica) improve memory.
- One typeface is most readable for everyone.
- Self-hosting is always faster than Google Fonts; variable fonts are always smaller.
- `font-display: swap` removes layout shift.
- Exact figures not verified: Legge & Bigelow 0.2 deg x-height, Zorzi speed gain %, Rello 18pt threshold, Dyson 55/100 cpl.

**Icons and logos**
- "Logo recognised in 400 ms / 10 s" numbers.
- Minimal or flat logos are more memorable.
- Images are processed 60,000x faster than text.
- Hamburger menus cut engagement by a fixed percent.
- Golden ratio makes logos better.
- A research-proven icon-to-text size ratio (it is platform convention).
- Rounded UI icons are friendlier (Jiang 2016 tested logos, not UI icons).
- SVG favicons work everywhere, including Google Search.
- NN/g 5-second rule as research.
- Icon stroke should equal font stem weight as a research finding (I8 is platform convention).
- Circles must overshoot squares by a fixed 1-3%.
- Geometric mark limits (<= 3 shapes, one primitive family) improve memorability.

**Motion and art**
- Users decide (to leave, trust or buy) in 50 ms (Lindgaard measured appeal ratings only).
- Design for the F-pattern; the Z-pattern is proven by eye-tracking.
- Golden-ratio placement improves attention.
- Animations raise conversion by X%; micro-interactions raise retention or brand love.
- Staggered entrances help comprehension; parallax improves engagement.
- "35% of adults have vestibular dysfunction" as a rate of motion-sensitive web users.
- Exact effect sizes (Hoffler & Leutner d about 0.37, seductive-details g values).
- Disney's 12 principles make UI better.
- 200-500 ms is scientifically optimal (platform convention).

**Novelty and aesthetics**
- Beauty causes usability (correlation is robust; direction is contested).
- Kurosu & Kashimura proved the aesthetic-usability effect.
- A fixed MAYA ratio (e.g. 80/20); Loewy's MAYA as evidence.
- More exposure always raises liking (inverted-U).
- Fluency always raises liking.
- Exact peak colourfulness/complexity per country or gender.
- Simple is always best; one preference fits everyone.

**Figures (hairline)**
- Geons are how the brain recognises objects.
- Colour never helps object recognition.
- Line drawings are recognised faster than photos (finding is "about as fast").
- Interactive hero figures raise conversion or engagement.
- Paper-cut or flat art is more trustworthy than isometric line art.
- Hairline figures fail WCAG (not tested; only risks found by code reading).
- Hairline bundle sizes 6.4 kB / 42.3 kB as measured (they are config limits).
- Exact Biederman & Ju 1988 numbers.
- The 12-primitive, 40-per-figure, 160 px and 2-gene caps as research results.

**Commands**
- Hick's law proves menus must be short.
- 7 plus or minus 2 items per menu.
- More options always reduce choices or sales (jam study).
- NN/g +56% / +70% / +152% parallel-design figures as general facts.
- Apple HIG ellipsis and dim-vs-hide rules (not verified).
- Rival marketing claims ("figma.com level", "anti-slop", "#1") and any "#1" claim for Design27 without a benchmark.
- Slash menus or palettes raise adoption or speed by X%.

**Platform and sourcing**
- MWG search is strong semantic search (static int8 vectors + BM25, quality not published).
- `legacy-scan` modernises a codebase (about 20% of the corpus).
- The MWG CLI is fully offline.
- View transitions or scroll-driven animations raise engagement.
- `text-wrap: pretty/balance` improves reading speed.
- The 12% sticky-bar cap, 60ch measure and 0.2 s overlay timing are research findings.
- Any Baseline date not re-checked against web-features at build time.
- Anchor positioning is Baseline (the full group is Limited).
- Google Fonts hot-linking is illegal in the EU (one regional ruling; not legal advice).
- The Google Fonts metadata endpoint and UA-based format selection are stable APIs; `text=` kit URLs are permanent.
- All Google Fonts families are OFL.
- Outlining an OFL font for a logo is definitely not a modification.
- Node 18 is a safe floor.
