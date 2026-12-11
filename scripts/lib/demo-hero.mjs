/**
 * Design 27 demo hero (`figure --kind demo`): a framed product panel with 3 states the visitor can switch, labelled as
 * sample data. Plain HTML + CSS + a few lines of JS, dressed through the palette (--d27-*) and type (--font-*) variables
 * and named from brief.json.concept. Pure functions; the command writes the files.
 */

export const DEFAULT_LABELS = ["Idle", "Alert", "Resolved"];
// Palette status roles, so each state has a colour and a symbol (palette.css marks [data-status]).
const STATUS = ["info", "danger", "success"];
const MAX_LABEL = 24;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const clean = (s) => String(s).replace(/[\u0000-\u001f\u007f<>]+/g, " ").replace(/\s+/g, " ").trim();
const hint = (s) => clean(s).replace(/--+/g, "-").slice(0, 160);
const slot = (name, text) => `<!-- d27:write ${name}: ${hint(text)} -->`;

/** The 3 state labels: concept.carry.demoLabels first, then the defaults, unique, short. */
export function demoLabels(brief = {}) {
  const asked = Array.isArray(brief?.concept?.carry?.demoLabels) ? brief.concept.carry.demoLabels : [];
  const out = [];
  for (const raw of [...asked, ...DEFAULT_LABELS]) {
    const label = clean(typeof raw === "string" ? raw : "").slice(0, MAX_LABEL);
    if (label && !out.some((l) => l.toLowerCase() === label.toLowerCase())) out.push(label);
    if (out.length === 3) break;
  }
  return out;
}

function slugs(labels) {
  const seen = new Set();
  return labels.map((l, i) => {
    let s = l.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `state-${i + 1}`;
    if (seen.has(s)) s = `state-${i + 1}`;
    seen.add(s);
    return s;
  });
}

/** { html, css, js, labels, states } for the demo. html is a fragment the page skeleton inlines in its hero. */
export function buildDemo({ brief = {} } = {}) {
  const concept = brief.concept && typeof brief.concept === "object" ? brief.concept : {};
  const terms = (Array.isArray(concept.terms) ? concept.terms : []).map((t) => clean(typeof t === "string" ? t : "")).filter(Boolean);
  const metaphor = clean(typeof concept.metaphor === "string" ? concept.metaphor : "");
  const labels = demoLabels(brief);
  const states = slugs(labels);
  const named = (terms[0] || clean(brief.name || "") || "Overview").slice(0, 60);
  const title = named[0].toUpperCase() + named.slice(1);
  const words = terms.length ? `use the concept terms (${terms.slice(0, 4).join(", ")})` : "use the product's own nouns";
  const job = clean(brief.job || "") || "the product's job";

  const panes = states.map((s, i) => `    <div class="d27-demo-state" data-d27-state="${s}">
      <p class="d27-demo-status" data-status="${STATUS[i]}">${esc(labels[i])}</p>
      <ul class="d27-demo-rows">${slot(`demo-${s}`, `3 rows the product shows in the ${labels[i]} state: name, sample value, unit; ${words}`)}</ul>
    </div>`).join("\n");
  const html = `<div class="d27-demo" data-d27-object="demo" data-d27-demo data-state="${states[0]}" role="region" aria-label="Product demo with sample data">
  ${slot("demo-frame", `panel title and one line on what it watches for ${job}${metaphor ? `; world: ${metaphor}` : ""}`)}
  <div class="d27-demo-head">
    <p class="d27-demo-title">${esc(title)}</p>
    <p class="d27-demo-note">Sample data</p>
  </div>
  <fieldset class="d27-demo-switch">
    <legend class="d27-demo-vh">Show the panel in a state</legend>
${states.map((s, i) => `    <label><input type="radio" name="d27-demo-state" value="${s}"${i === 0 ? " checked" : ""}> ${esc(labels[i])}</label>`).join("\n")}
  </fieldset>
  <div class="d27-demo-frame">
${panes}
  </div>
  <p class="d27-demo-vh" role="status" aria-live="polite" data-d27-demo-say></p>
</div>`;

  // :has() switches the panes with no JS; the script only adds data-state hooks and a spoken read-out.
  const show = states.map((s) => `.d27-demo:has(input[value="${s}"]:checked) [data-d27-state="${s}"]`).join(",\n");
  const css = `/* Design 27 demo hero. Colours and fonts come from palette.css and type.css; each var() has a system fallback. */
.d27-demo { display: grid; gap: 0.75rem; inline-size: min(100%, 40rem); padding: 1rem; text-align: start; border: 1px solid var(--d27-border-strong, GrayText); border-radius: var(--g-radius, 0.5rem); background: var(--d27-raised, var(--d27-surface, Canvas)); color: var(--d27-text, CanvasText); font-family: var(--font-body, system-ui, sans-serif); font-size: 0.875rem; line-height: 1.4; }
.d27-demo p { margin: 0; }
.d27-demo-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0.5rem; }
.d27-demo-title { font-family: var(--font-display, inherit); font-weight: var(--font-weight-strong, 600); font-size: 1rem; }
.d27-demo-note { padding: 0.125rem 0.5rem; border: 1px dashed currentColor; border-radius: var(--g-radius, 0.25rem); color: var(--d27-muted, GrayText); font-size: 0.75rem; }
.d27-demo-switch { display: flex; flex-wrap: wrap; gap: 0.375rem; margin: 0; padding: 0; border: 0; min-inline-size: 0; }
.d27-demo-switch label { position: relative; display: inline-flex; align-items: center; gap: 0.375rem; min-block-size: 44px; padding-inline: 0.75rem; border: 1px solid var(--d27-border, GrayText); border-radius: var(--g-radius, 0.375rem); cursor: pointer; }
/* The radio covers its whole label, so the pointer target is the 44 px label, not a 13 px dot (WCAG 2.5.8). */
.d27-demo-switch input { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; margin: 0; opacity: 0; cursor: pointer; }
.d27-demo-switch label:has(:focus-visible) { outline: 2px solid var(--d27-focus, Highlight); outline-offset: 2px; }
.d27-demo-switch label:has(:checked)::before { content: ""; inline-size: 0.5rem; block-size: 0.5rem; border-radius: 50%; background: var(--d27-accent, Highlight); }
.d27-demo-switch label:has(:checked) { border-color: var(--d27-accent, Highlight); font-weight: var(--font-weight-strong, 600); }
/* The frame keeps its ratio and stacks every state in one cell, so switching never moves the page. */
.d27-demo-frame { display: grid; aspect-ratio: 16 / 10; border: 1px solid var(--d27-border, GrayText); border-radius: var(--g-radius, 0.375rem); background: var(--d27-bg, Canvas); font-variant-numeric: tabular-nums; }
.d27-demo-state { grid-area: 1 / 1; display: grid; align-content: start; gap: 0.5rem; padding: 1rem; visibility: hidden; opacity: 0; transition: opacity 160ms ease-out, visibility 0s linear 160ms; }
${show} { visibility: visible; opacity: 1; transition-delay: 0s; }
.d27-demo-status { font-weight: var(--font-weight-strong, 600); }
.d27-demo-status[data-status="info"] { color: var(--d27-info, inherit); }
.d27-demo-status[data-status="danger"] { color: var(--d27-danger, inherit); }
.d27-demo-status[data-status="success"] { color: var(--d27-success, inherit); }
.d27-demo-rows { display: grid; gap: 0.25rem; margin: 0; padding: 0; list-style: none; font-family: var(--font-mono, ui-monospace, monospace); }
.d27-demo-vh { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (prefers-reduced-motion: reduce) { .d27-demo-state { transition: none; } }
`;

  const js = `// Design 27 demo hero: data-state hook for styles and a polite read-out when the state changes. No dependencies.
for (const demo of document.querySelectorAll("[data-d27-demo]")) {
  const say = demo.querySelector("[data-d27-demo-say]");
  demo.addEventListener("change", (e) => {
    if (e.target.name !== "d27-demo-state") return;
    demo.dataset.state = e.target.value;
    const pane = demo.querySelector('[data-d27-state="' + CSS.escape(e.target.value) + '"]');
    if (say && pane) say.textContent = pane.innerText.replace(/\\s+/g, " ").trim().slice(0, 140);
  });
}
`;
  return { html, css, js, labels, states };
}

/** A standalone preview page (.design27/demo/demo.html); cssLinks are hrefs relative to it. */
export function demoPage(demo, { cssLinks = [], title = "Design 27 demo hero" } = {}) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${esc(title)}</title>
${cssLinks.map((h) => `<link rel="stylesheet" href="${esc(h)}">`).join("\n")}
<link rel="stylesheet" href="demo.css">
<style>body { margin: 0; padding: 2rem; background: var(--d27-bg, Canvas); } .d27-demo { max-inline-size: 40rem; margin-inline: auto; }</style>
</head>
<body>
${demo.html}
<script src="demo.js"></script>
</body>
</html>
`;
}

const strip = (s) => String(s).replace(/<!--[\s\S]*?-->/g, "");

/** Rules every demo must keep, generated or hand-edited. Each returns a message when broken, else "". */
export const DEMO_RULES = {
  "demo-sample-label": ({ html }) => (/>[^<]*\bsample data\b[^<]*</i.test(strip(html)) ? "" : 'No visible "Sample data" label: visitors must not read the numbers as a live system.'),
  "demo-three-states": ({ html }) => {
    const h = strip(html);
    const panes = [...h.matchAll(/\bdata-d27-state="([^"]+)"/g)].map((m) => m[1]);
    const radios = [...h.matchAll(/<input\b[^>]*\btype="radio"[^>]*>/g)].map((m) => /\bvalue="([^"]+)"/.exec(m[0])?.[1]);
    if (new Set(panes).size < 3) return `${new Set(panes).size} states; the panel needs 3 the visitor can switch.`;
    const lost = radios.filter((v) => !panes.includes(v));
    return radios.length === panes.length && !lost.length ? "" : `${radios.length} switches for ${panes.length} states${lost.length ? ` (no state for ${lost.join(", ")})` : ""}.`;
  },
  "demo-keyboard": ({ html }) => {
    const h = strip(html);
    const radios = (h.match(/<input\b[^>]*\btype="radio"/g) || []).length;
    const labelled = (h.match(/<label\b[^>]*>\s*<input\b[^>]*\btype="radio"/g) || []).length;
    if (/\btabindex="(?:-\d+|[1-9]\d*)"/.test(h)) return "A tabindex takes a control out of the tab order or reorders it.";
    if (!/<fieldset\b[\s\S]*?<legend\b/.test(h)) return "The state switch has no fieldset with a legend, so the group has no name.";
    return labelled === radios ? "" : `${radios - labelled} of ${radios} state switches have no wrapping label.`;
  },
  "demo-reduced-motion": ({ css }) => (!/\b(?:transition|animation)\s*:\s*(?!none)/.test(css) || /prefers-reduced-motion\s*:\s*reduce/.test(css) ? "" : "The demo moves but has no prefers-reduced-motion: reduce rule."),
  "demo-reserved-ratio": ({ html, css }) => (/class="d27-demo-frame"/.test(html) && /\.d27-demo-frame\s*\{[^}]*\baspect-ratio\s*:/.test(css) ? "" : "The frame has no aspect-ratio, so the hero shifts when content or a state changes."),
  "demo-offline": ({ html, css, js = "" }) =>
    (/\b(?:src|href|action)\s*=\s*["']?(?:https?:)?\/\//i.test(strip(html)) || /@import\b|url\(\s*["']?(?:https?:)?\/\//i.test(css) || /\bimport\b|\bfetch\s*\(|XMLHttpRequest|https?:\/\//.test(js)
      ? "The demo loads something from outside; it must work offline with no dependencies." : ""),
};

/** [{ rule, message }] for every broken rule. */
export function validateDemo(demo) {
  return Object.entries(DEMO_RULES).map(([rule, test]) => ({ rule, message: test(demo) })).filter((p) => p.message);
}
