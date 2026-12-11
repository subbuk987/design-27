# Worlds

The 19 worlds are seed libraries: `palette` and `type` start from the brief's world. Load this file only to override a seed. Read exact values in `.design27/`, not memory.

## 1. Anti-convergence

Unrelated briefs must not get the same page.
- Do not default to charcoal + geometric sans + safety orange (`convergence-signature`), beige + red, or a purple-to-pink gradient (`no-purple-slop-gradient`).
- Never use the brief's `bannedCliche`, the habit rivals share (`brief-banned-cliche`).
- Name one physical or domain object and build the page from it: a rack, a pager, a log tape, a ledger.
- Rotate away from dark navy or charcoal plus a single blue or green accent.
- With an existing brand, skip the world and use the brand.

## 2. The 19 worlds

| World | Material: texture, radius, rules, photos | Use it for |
|---|---|---|
| 35mm Film Leader | Sprocket edge, 0px, 1.5px rules, high-contrast stills | Film, video, festivals |
| Anodized Instrument | Brushed hairlines, 2-4px chamfer, product cut-outs | Hardware, audio, measuring tools |
| Cast Formwork | Concrete bands, 0px, 2-3px rules, raw site photos | Architecture, construction |
| Vellum Monograph | Paper tone, 0px, 0.5-1px rules, captioned plates | Research, archives, long reading |
| Phosphor Oscilloscope | Graticule, 4px bezel, recessed panes, no photos | Signals, monitoring, dev tools |
| Swiss Editorial | Flat, 0-2px, 1px grid rules, cropped photos | Agencies, publishing, design systems |
| Industrial Monolith | Halftone, 0px, 2-4px ink bars, hard crops | Infrastructure, logistics |
| Tactile Workshop | Oat paper, 12-20px, 2px offset shadow, warm photos | Makers, craft tools, small studios |
| Risograph Zine | Newsprint grain, 0-2px, registration marks, duotone | Indie media, events, culture |
| Railway Enamel | Enamel flat, 2px borders, tabular rows, no photos | Transit, timetables, public services |
| Darkroom Silver | Slate, 0-2px rebates, wide margins, mono prints | Photography, galleries |
| Botanical Herbarium | Rag paper, 0-2px, double borders, specimen photos | Food, gardens, science, health |
| Blueprint Cyanotype | 5% grid, 0-2px, title block, line drawings | Engineering, plans, APIs |
| Editorial Broadsheet | Newsprint, 0px, column hairlines, news photos | News, journals, newsletters |
| Ceramic Studio | Matte clay, 0-4px, wide air, soft-light photos | Wellness, homeware, hospitality |
| Midnight Telemetry | Obsidian, 4-8px, 1px rules, no photos | Data, security, operations |
| Riso Flamingo Two-Spot | Pink stock, 8-14px, offset misprint, spot-colour | Kids, community, launches |
| Transit Signal Yellow | Signal panel, 2-4px, heavy strokes, pictograms | Wayfinding, alerts, logistics |
| Photo-Led Gallery Wall | Wall white, 0-4px, wide margins, full-bleed photos | Photographers, portfolios, retail |

### Dev-tool worlds

Each world has 2 frame objects and 3 fonts: display, text, mono. Fallbacks: sans `system-ui, "Segoe UI", Roboto, sans-serif`; condensed `"Arial Narrow", system-ui, sans-serif`; mono `ui-monospace, Menlo, Consolas, monospace`.

| World | Frame objects | Fonts | Display targets |
|---|---|---|---|
| Phosphor Oscilloscope | A rack chassis with tape labels; a graticule screen with a live trace | Space Grotesk / IBM Plex Sans / JetBrains Mono | -0.03em, line height 0.95, weight 600 |
| Midnight Telemetry | A terminal LCD readout; a pager slip with a timestamp | Sora / Plus Jakarta Sans / JetBrains Mono | -0.025em, line height 1.0, weight 600 |
| Blueprint Cyanotype | A network diagram on a grid; a drawing title block with revision rows | IBM Plex Sans Condensed / IBM Plex Sans / IBM Plex Mono | -0.025em, line height 1.0, weight 500; caps +0.04em |

## 3. Scale law

Set one ratio of display size to body size per surface. Snap spacing to a 4px baseline.

| Surface | Display / body | Scale step | Display line height |
|---|---|---|---|
| Stage | 4:1 to 10:1 | 1.5 | 0.86-0.96 |
| Pitch | 4:1 to 5:1 (2.2:1 to 2.6:1 at 390) | 1.333 | 0.92-1.05 |
| Desk, Guide | 1.8:1 to 2.5:1 | 1.2 | 1.05-1.2 |

Track tight on sans display (-0.02em to -0.035em). Track 0 on serif display. Track 0 to +0.04em on caps.

## 4. Headline law

Headlines are claims (`pages.md`).
- Use one focal element per viewport. Keep 30% or more calm space around it.
- Pick one tension: type, scale, colour or material. Keep the other three calm.
- Do not fake tension: no single italic word in a roman headline (`no-fake-italic-heading`), no tilted pills, no gradient text.

## 5. Emotion targets

`--emotion <target>` scores the worlds. Pick one target per page.

| Target | Accent | Motion |
|---|---|---|
| calm | Low chroma | 300-600 ms fades |
| focused | Low to mid chroma | Fast, 120-240 ms |
| trust | Mid chroma, cool | 200-320 ms, no bounce |
| inviting | Mid chroma, warm | 200-400 ms |
| playful | High chroma | 180-340 ms, small overshoot |
| awe | Mid-high chroma, one focal plate | 500-1200 ms page scenes |
| energetic | High chroma | 150-300 ms |
| urgent | Highest chroma, one signal colour | 100-200 ms |

The overlay limit in `interaction.md` always wins over this table.
