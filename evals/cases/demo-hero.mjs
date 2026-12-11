import fs from "node:fs";
import path from "node:path";

// Row 1.2: `figure --kind demo` writes a 3-state product panel labelled as sample data, and a Pitch page puts it in
// the hero while any Cutfold figure moves to a section break. Each demo rule has a failing and a passing fixture.
export default async function ({ assert, tmp, run, cli }) {
  const dh = await import("../../scripts/lib/demo-hero.mjs");
  const sk = await import("../../scripts/lib/skeleton.mjs");
  const brief = { name: "Ledgerly", job: "track budgets", concept: { metaphor: "The budget is a breaker panel", terms: ["breaker", "trip"], carry: { demoLabels: ["Armed", "Tripped", "Reset"] } } };
  const good = dh.buildDemo({ brief });
  const failing = {
    "demo-sample-label": { ...good, html: good.html.replace("Sample data", "Live data") },
    "demo-three-states": { ...good, html: good.html.replace('data-d27-state="reset"', 'data-d27-state="armed"') },
    "demo-keyboard": { ...good, html: good.html.replace('type="radio"', 'type="radio" tabindex="-1"') },
    "demo-reduced-motion": { ...good, css: good.css.replace(/@media \(prefers-reduced-motion[^\n]*\n/, "") },
    "demo-reserved-ratio": { ...good, css: good.css.replace(/aspect-ratio:[^;]*;/, "") },
    "demo-offline": { ...good, js: good.js + 'fetch("/live");\n' },
  };
  const rules = Object.keys(dh.DEMO_RULES);
  const perRule = rules.map((r) => {
    const got = dh.validateDemo(failing[r] || good).map((p) => p.rule);
    return got.length === 1 && got[0] === r ? "" : `${r}: failing fixture gave [${got}]`;
  }).filter(Boolean);
  const goodProblems = dh.validateDemo(good);
  assert("Demo Hero: the generated demo passes every rule; one failing fixture per rule breaks exactly that rule",
    goodProblems.length === 0 && rules.length === Object.keys(failing).length && perRule.length === 0,
    `good [${goodProblems.map((p) => p.rule)}] | ${perRule.join(" | ") || `${rules.length} rules ok`}`);

  const plain = dh.buildDemo({});
  const hostile = dh.buildDemo({ brief: { concept: { carry: { demoLabels: ["<script>x</script>", "Tripped", "tripped", 7] } } } });
  assert("Demo Hero: state labels come from concept.carry.demoLabels, else defaults; labels are cleaned and unique",
    good.labels.join() === "Armed,Tripped,Reset" && plain.labels.join() === dh.DEFAULT_LABELS.join() &&
      hostile.labels.length === 3 && !/<script/i.test(hostile.html) && new Set(hostile.labels.map((l) => l.toLowerCase())).size === 3 &&
      /breaker/.test(good.html) && dh.validateDemo(plain).length === 0,
    `good ${good.labels} | plain ${plain.labels} | hostile ${hostile.labels}`);

  // Placement property: demo inside the hero section, Cutfold figure outside it in the section break.
  const heroOf = (html) => { const a = html.indexOf('data-d27-region="hero"'); return a < 0 ? "" : html.slice(a, html.indexOf("</section>", a)); };
  const pitchOk = (html) => /data-d27-object="demo"/.test(heroOf(html)) && !/data-d27-figure=/.test(heroOf(html)) &&
    /data-d27-region="section-break"[^>]*><figure[^>]*data-d27-figure="gauge"/.test(html);
  const parts = { css: [], icons: {}, figure: { name: "gauge", src: "figures/gauge.svg" } };
  const withDemo = sk.buildSkeleton({ brief: { category: "saas", name: "Acme" }, parts: { ...parts, demo: good } });
  const noDemo = sk.buildSkeleton({ brief: { category: "saas", name: "Acme" }, parts });
  const shop = sk.buildSkeleton({ brief: { category: "shop", name: "Acme" }, parts: { ...parts, demo: good } });
  const oldShape = '<section data-d27-region="hero"><h1>Acme</h1><figure data-d27-object="figure" data-d27-figure="gauge"></figure></section>';
  const inlined = withDemo.includes(good.css.slice(0, 80)) && withDemo.includes("<script>\n" + good.js);
  assert("Demo Hero: a Pitch skeleton puts the demo in the hero and the Cutfold figure in a section break; other categories keep the figure in the hero",
    pitchOk(withDemo) && inlined && pitchOk(noDemo) && /d27:write demo:/.test(heroOf(noDemo)) &&
      /data-d27-figure="gauge"/.test(heroOf(shop)) && !/data-d27-demo/.test(shop) && !pitchOk(oldShape) &&
      sk.auditRegions(withDemo, "saas").ok,
    `withDemo ${pitchOk(withDemo)} inlined ${inlined} | noDemo ${pitchOk(noDemo)} | shop hero figure ${/data-d27-figure/.test(heroOf(shop))} | old shape ${pitchOk(oldShape)}`);

  const proj = tmp("d27-eval-demo-");
  try {
    fs.mkdirSync(path.join(proj, ".design27"), { recursive: true });
    const bf = path.join(proj, ".design27", "brief.json");
    fs.writeFileSync(bf, JSON.stringify({ ...brief, category: "saas" }));
    const made = run(cli, ["figure", "--kind", "demo"], { cwd: proj });
    const dir = path.join(proj, ".design27", "demo");
    const read = (n) => (fs.existsSync(path.join(dir, n)) ? fs.readFileSync(path.join(dir, n), "utf8") : "");
    const onDisk = { html: read("fragment.html"), css: read("demo.css"), js: read("demo.js") };
    const preview = read("demo.html");
    fs.writeFileSync(bf, JSON.stringify({ ...brief, category: "saas", concept: { carry: { demoLabels: ["Calm", "Spike", "Settled"] } } }));
    const refused = run(cli, ["figure", "--kind", "demo"], { cwd: proj });
    const bad = run(cli, ["figure", "--kind", "poster"], { cwd: proj });
    fs.writeFileSync(bf, JSON.stringify({ ...brief, category: "saas" }));
    const fig = run(cli, ["figure", "gauge"], { cwd: proj });
    const page = run(cli, ["page", "--name", "Ledgerly", "--seed", "d1", "--no-check"], { cwd: proj });
    const html = fs.existsSync(path.join(proj, "index.html")) ? fs.readFileSync(path.join(proj, "index.html"), "utf8") : "";
    const cliOk = made.status === 0 && dh.validateDemo(onDisk).length === 0 && /Armed/.test(onDisk.html) && /src="demo\.js"/.test(preview) &&
      refused.status === 1 && /Armed/.test(read("fragment.html")) && bad.status === 3;
    const pageOk = fig.status === 0 && page.status === 0 && pitchOk(html) && /data-d27-demo/.test(heroOf(html));
    assert("Demo Hero: figure --kind demo writes .design27/demo/ from the brief, refuses to replace it without --yes, and page puts it in the hero",
      cliOk && pageOk,
      `demo exit ${made.status} problems [${dh.validateDemo(onDisk).map((p) => p.rule)}] | refuse ${refused.status} | bad kind ${bad.status} | figure ${fig.status} page ${page.status} placed ${pitchOk(html)} ${made.stderr.slice(0, 120)}${page.stderr.slice(0, 120)}`);
  } finally {
    fs.rmSync(proj, { recursive: true, force: true });
  }
}
