import fs from "node:fs";
import path from "node:path";

// Showpiece route: the brief asks for art or motion -> brief.json.expression = "showpiece"; endless loops need a pause.
export default async function ({ assert, checkJson, run, tmp, cli }) {
  const { expressionOf } = await import("../../scripts/commands/brief.mjs");
  const cases = [
    ["Build a site with original art and animations", null, "showpiece"],
    ["A playful landing page that makes people say wow", null, "showpiece"],
    ["Hand-drawn illustration for the hero", null, "showpiece"],
    ["Pricing page for a payroll tool", null, "restrained"],
    ["Startup with partial results", null, "restrained"], // "art" inside a word is not a request for art
    ["Build a site with original art", "restrained", "restrained"],
  ];
  const wrong = cases.filter(([text, flag, want]) => expressionOf(text, flag) !== want).map(([t]) => t);
  assert("Showpiece: art, animation, playful or wow words mean showpiece; plain briefs and --expression restrained stay restrained",
    wrong.length === 0, wrong.length ? `wrong: ${wrong.join(" | ")}` : `${cases.length} cases`);

  const dir = tmp("d27-eval-showpiece-");
  try {
    fs.writeFileSync(path.join(dir, "p.txt"), "A monitoring tool site with creativity, art and animations.");
    const a = run(cli, ["brief", "--prompt-file", "p.txt", "--category", "saas", "--no-save"], { cwd: dir });
    const written = JSON.parse(fs.readFileSync(path.join(dir, ".design27", "brief.json"), "utf8")).expression;
    const bad = run(cli, ["brief", "--job", "Payroll", "--expression", "loud", "--no-save", "--yes"], { cwd: dir });
    assert("Showpiece: brief writes expression, names art.md in the receipt, and refuses an unknown --expression",
      a.status === 0 && written === "showpiece" && /references\/art\.md/.test(a.stdout) && bad.status === 3 && /--expression must be one of/.test(bad.stderr),
      `exit ${a.status} expression=${written} | bad exit ${bad.status}: ${bad.stderr.trim()}`);

    const page = (extra) => `<!doctype html><html lang="en"><head><style>
:root{--surface-canvas:#101010;--ink-primary:#f4f4f4;--ink-secondary:#c8c8c8;--accent-focal:#f2c94c}
.blink{animation:blink 4s ease-in-out infinite}
@keyframes blink{50%{opacity:.4}}
@media (prefers-reduced-motion: reduce){.blink{animation:none}}
${extra.css}</style></head><body><main><h1>Night shift</h1><p class="blink">A bird watches the board.</p>${extra.html}</main></body></html>`;
    fs.writeFileSync(path.join(dir, "loop.html"), page({ css: "", html: "" }));
    fs.writeFileSync(path.join(dir, "paused.html"), page({ css: ".paused .blink{animation-play-state:paused}", html: '<button type="button" data-d27-pause>Pause motion</button>' }));
    const loop = await checkJson([path.join(dir, "loop.html")]);
    const paused = await checkJson([path.join(dir, "paused.html")]);
    const has = (j) => (j.json?.findings || []).some((f) => f.rule === "infinite-animation-needs-pause" && f.tier === "SOFT");
    assert("Showpiece: an endless loop with no pause is SOFT infinite-animation-needs-pause; a data-d27-pause button clears it",
      has(loop) && loop.code === 0 && !has(paused),
      `loop hit=${has(loop)} exit ${loop.code} | paused hit=${has(paused)}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
