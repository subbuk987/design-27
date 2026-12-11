# Pages: Pitch, Guide and Stage

For landing, pricing, docs, long reading and showcase pages. Apps use `apps.md`.

## 1. Pick one macrostructure

Do not pour every brief into hero + three cards + logo row + footer. Use the brief's `macrostructure`, or pick one skeleton per page.

| Skeleton | Best for | Shape | What makes it distinct |
|---|---|---|---|
| **Live Tool** | Dev tools, calculators, audio, hardware | Thin top bar, then a working tool at 65% or more of the first viewport, then a spec table | The tool is the hero. No marketing stack above it. |
| **Object Frame** | Physical goods, film, studios, events | A full-bleed frame from the subject's craft, then a 7/5 story plate, then a spec block | The frame comes from one real object of the craft. No generic rounded cards. |
| **Broadsheet** | Journals, research, essays, news | Masthead and date rule, an 8-column lead, a 4-column index rail | The rail holds titles and tabular dates only. |
| **Split Story** | Case studies, docs, long product stories | A sticky 4-column index on the left, 7-column plates on the right | The index pins at 1024px and up, and releases on mobile. A wide plate breaks the prose every 2-3 screens. |
| **Statement** | Launches, conferences, opinionated brands | One giant line (8 words or fewer), a rule, a contrast band, then a direct action | Scale contrast of 4:1 or more. Keep 35% or more calm space. |

Inside one skeleton, change the section mechanics as you go down the page. Use these section types:
1. A live proof: a small widget that shows the main claim.
2. A framed strip of plates with short labels.
3. A sticky walkthrough: a fixed diagram on one side, steps that scroll on the other.
4. An offset plate: a 7/5 or 65/35 image beside copy of about 52ch.
5. A ruled table or numbered index. Use it once per page at most.
6. An action block: a form, a plan picker or one button, with room around it.

## 2. Fluid grid

| Width | Columns | Page margin | Gutter | Max content |
|---|---|---|---|---|
| 1024px and up | 12 | `clamp(32px, 5vw, 72px)` | 24-32px | 1280-1440px |
| 640-1023px | 6 | 24-32px | 20px | full width |
| Under 640px | 4 | 16-20px | 16px | full width |

Use three tracks for long pages: full, wide and prose. The prose track wins space first; side tracks shrink before the prose does.

```css
:root {
  --text-display: clamp(2.5rem, 5.5vw + 1rem, 5.25rem);
  --text-h2: clamp(1.5rem, 2.2vw + 0.7rem, 2.35rem);
  --text-body: clamp(1rem, 0.25vw + 0.95rem, 1.125rem);
  --gutter: clamp(1.25rem, 4.5vw, 4.5rem);
  --measure: 64ch;
  --wide: 82rem;
}
.canvas {
  display: grid;
  grid-template-columns:
    [full-start] minmax(var(--gutter), 1fr)
    [wide-start] minmax(0, calc((var(--wide) - var(--measure)) / 2))
    [prose-start] min(100% - 2 * var(--gutter), var(--measure)) [prose-end]
    minmax(0, calc((var(--wide) - var(--measure)) / 2)) [wide-end]
    minmax(var(--gutter), 1fr) [full-end];
}
.canvas > * { grid-column: prose; }
.canvas > .wide { grid-column: wide; }
.canvas > .full { grid-column: full; }
```

Type rules:
- Keep body text at 16px or more (`body-font-floor`). Keep labels at 12px or more.
- Use `text-wrap: balance` on h1-h3 and `text-wrap: pretty` on paragraphs.
- Keep prose at 50-75ch. Aim for 58-65ch.
- Size the H1 at 3x+ the sub-copy at 1440 and 2.2-2.6x body at 390; line-height and tracking per `craft.md`. Leave 0.5em or more above the lead. Never set an H1 of over 6 words in mono.
- Set every id, file path and release in mono. Keep messages in the text face at 48ch or more. Never truncate them.

Colour rules:
- Pick the colour strategy first; name tokens after the world (`craft.md`).
- Make ramps by OKLCH lightness only. Keep the hue fixed.
- Give each state colour (success, warning, error, info) a fill at 3:1 and a text ink at 4.5:1. Do not reuse the accent for states.
- For dark mode, map by role. Do not invert. Re-run the checker on the dark tokens.
- Never show meaning by hue alone. Add a label, an icon or a pattern.
- On mid-tone grounds, use near-black or near-white ink at full opacity. Never use translucent text there.

## 3. The hero

Put the headline, a one-line deck, the main visual and the main action in the first viewport at 1440 x 900 and at 390 x 844.

| Hero type | Layout | Best for |
|---|---|---|
| **Offset split** | 7 columns of headline and action, 5 columns of tall image or tool | Studios, B2B craft tools |
| **Big type** | A 12-column headline at 6-9vw (9 words, 3 lines at most), a rule, then deck and action | Launches, events |
| **Full-bleed image** | A tall image sized by its content, a bottom scrim, headline at lower left | Hardware, hospitality |
| **Product first** | A short top band, then the real product at 65% height | Dev tools, SaaS, editors |
| **Masthead** | Masthead rule, 8-column lead, 4-column index | Magazines, docs portals |

Hero rules:
- **Proof on screen.** Show the one claim as a thing the visitor can measure or toggle. Examples: a "Bytes sent outside: 0" counter, a raw-log vs grouped toggle, a build timer that stops at 1.8 s.
- **No locked hero** (`no-vh-locked-hero` S): never lock the hero to `100vh`, `dvh` or `svh`. Size it by its content. Show the top edge of the next section above the fold.
- Use 1 main action and 1 quiet second action at most.
- No logo rows or 4-stat boxes in the hero unless the user asks.
- Pitch centrepiece: `figure --kind demo`, a working product slice in the world's tokens, labelled sample data. Stage and Guide: real media, big type or a precise diagram. Figures go to secondary slots.
- Never use fake dashboard mockups, gradient blobs or hand-drawn clip-art (`no-freehand-svg-clipart`, `no-purple-slop-gradient`).

**The eyebrow rule** (`no-eyebrow-spam`): one small tracked-caps label on a page is fine. Three or more is spam. On inner sections, lead with a clear h2. Use an inline number beside the title, or a rule and a size jump.

**Signature concept** (every Pitch). `brief.json.concept`: one object, ritual or artifact of the product's own domain, and its terms. For an error tracker: the stack trace, the pager, the rack or the incident timeline. It sets the grid, the type and the demo's costume. Its terms reach the H1, 3+ section heads, the CTA and demo labels (`concept-carry`). A product screenshot on a dark ground is not a concept.

| Weak concept | Strong concept |
|---|---|
| Log search: a search box over a dark grid | The grep pipe. The page is one long command; each section adds a filter, and the result count drops from 2.1M to 7 lines. |
| CI runner: a green tick on a pipeline mock | The departure board. Jobs are rows in a split-flap mono grid; the hero proof is a build that boards, runs and lands in 41 s. |
| Feature flags: toggle icons in a card grid | The breaker panel. Flags are labelled switches in a ruled fuse box; flip one and the rollout share and user count change. |

**Ban the convergent template** (`convergent-landing-template`, `no-stock-devtool-hero` H, `no-icon-card-grid` S). Its signature: pill eyebrow, a second headline line in the accent colour, a product mock in window chrome, a 3x2 icon-card grid, a dark navy ground with a faint grid. Every generator ships these 5 parts; they say nothing about this product. Instead keep one claim, one proof, one action, and let the concept replace each part. The eyebrow becomes a domain label (a run id, a timestamp). The accent line becomes the measured proof. The mock becomes the concept object at working size. The card grid becomes a ruled table or a sticky walkthrough. The ground comes from the brief's world.

**Headings are claims.** Every h1 and h2 states what is true, with a number or a tension. A rival must not be able to print it unchanged.
- Good: "Grouping cuts 12,000 log lines to 31 issues". Good: "Your keys never leave this laptop".
- Banned as a whole heading: "Features", "Overview", "Why us", "How it works", "Pricing", "Testimonials", "Benefits", "Get started", "FAQ", "Integrations".

## 4. CSS floor and nested radius

- Put `overflow-x: clip` on `html, body`. Never use `overflow-x: hidden`; it breaks `position: sticky` (`no-overflow-x-hidden`).
- Never set `width: 100vw`. It adds a sideways scrollbar when a vertical scrollbar shows (`no-100vw`).
- Give every image or code track `minmax(0, 1fr)`. Give big headings `min-width: 0; overflow-wrap: break-word`.
- For a rounded box inside a rounded box, set inner radius = `max(outer - padding, 4px)`.
- Name the properties you transition. Never use `transition: all` (`no-transition-all`).
- Build sections around the visitor's job: try, inspect, buy, read. Not icon cards and stats.

## 5. Material recipes

Use small real details, not big blur shadows or image files.
- **Grain:** an inline SVG `feTurbulence` data URL on a `::before` layer at opacity 0.05 or less. No network request.
- **Edge strip:** a small repeating inline SVG along one edge, such as perforations or tick marks.
- **Ledge button:** a 3px solid offset shadow. On `:active`, move it down 2px and shrink the shadow. Transition only `transform` and `box-shadow`.
- **Open canvas:** group items with space, alignment and 1px rules before you add boxes. Use boxes only for separate, clickable modules.
- **Spacing:** keep the section gap at 3x or more of the gap inside a group.

## 6. Pictures, nav and scroll

**Pictures.**
- Each section is image-led or type-led. Not both at full volume.
- With no real photos, use the figure or type. Never ship a placeholder plate or caption (`no-visible-placeholder` H).
- Give each media box an `aspect-ratio` and `object-fit: cover`. Change the ratio at small widths if needed, for example 21/9 to 4/5.
- For text over media, add a gradient scrim and check contrast at the brightest pixel behind the text.
- Give visuals and charts 65% or more of the width on desktop.

**Nav.** Keep the bar 56-68px high. Use 4-5 links and 1 action.

**Mobile.** On narrow screens, put the headline and main visual before secondary text. Keep tap targets 44px where you can; 24px is the floor (`render-target-size`).

**Scroll pacing.** Never change native scroll speed. Never leave content at `opacity: 0` when a scroll effect does not run. Load `interaction.md` for any scroll effect.
