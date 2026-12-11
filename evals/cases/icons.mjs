import fs from "node:fs";
import path from "node:path";

const EXECUTABLE = /<script|<foreignObject|<use\b|<image\b|<a\b|\son\w+\s*=|javascript:|url\(|xlink:|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i;

export default async function ({ assert, tmp, run, cli, fx }) {
  const { sanitizeSvg, SvgError } = await import("../../scripts/lib/svg-sanitize.mjs");
  const { buildIcons, strokeFor, auditIconLabels, IconError } = await import("../../scripts/lib/icons.mjs");
  const ic = (p) => fx(path.join("icons", p));
  const from = (dir) => (url, rel) => fs.readFileSync(path.join(ic(dir), rel));

  // Review Focus 1: nothing executable survives the sanitiser.
  const evil = fs.readFileSync(ic("evil/icons/house.svg"), "utf8");
  const s = sanitizeSvg(evil);
  assert("Icons Sanitiser: script, on* handlers, javascript: href, external <use>, foreignObject, url() are stripped (Review Focus 1)",
    !EXECUTABLE.test(s.svg) && /<path d="M4 11 12 4l8 7"\/>/.test(s.svg) &&
      ["element:script", "element:foreignObject", "element:use", "element:a", "element:image", "attr:onload", "attr:onmouseover", "attr:ONCLICK", "attr:style"].every((k) => s.removed.includes(k)),
    s.svg.slice(0, 160) + " | removed=" + s.removed.join(","));

  const rejects = ['<!DOCTYPE svg [<!ENTITY a "b">]><svg viewBox="0 0 24 24"/>', "<svg><g></svg>", "<html><script>x</script></html>",
    `<svg viewBox="0 0 24 24"><path d="${"M1 1".repeat(3000)}"/></svg>`, '<svg viewBox="0 0 24 24"><![CDATA[<script>x</script>]]></svg>'];
  const thrown = rejects.map((t) => { try { sanitizeSvg(t); return false; } catch (e) { return e instanceof SvgError; } });
  assert("Icons Sanitiser: DOCTYPE/ENTITY, CDATA, malformed, non-svg root and files over 8 KB are rejected", thrown.every(Boolean), thrown.join(","));

  const clean = sanitizeSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/></svg>');
  assert("Icons Sanitiser: a clean icon passes unchanged with nothing removed",
    clean.removed.length === 0 && clean.svg === '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/></svg>', clean.svg);

  // The whole build path: a hostile file still yields only safe output files.
  const built = await buildIcons({ nouns: ["home"], set: "lucide", load: from("evil") });
  const svgOut = Object.entries(built.files).filter(([k]) => k.endsWith(".svg")).map(([, v]) => v).join("\n");
  assert("Icons Build: a hostile fetched file reaches the project with nothing executable (Review Focus 1)",
    !EXECUTABLE.test(svgOut) && built.report.removed.home?.includes("element:script"), svgOut.slice(0, 160));

  // I3 hard gate: zero viewBox refused; normal viewBox passes.
  let zeroErr = null;
  try { await buildIcons({ nouns: ["home"], set: "lucide", load: from("zero") }); } catch (e) { zeroErr = e; }
  const ok = await buildIcons({ nouns: ["home", "search", "close", "menu", "heart"], set: "lucide", load: from("lucide") });
  assert("Icons I3: a zero viewBox is refused; 0 0 24 24 icons pass",
    zeroErr instanceof IconError && /viewBox/.test(zeroErr.message) && /viewBox="0 0 24 24"/.test(ok.files["icons/home.svg"]), String(zeroErr?.message));

  // I8 / I10: stroke follows body weight; small sizes keep the rendered line >= 1.5 px.
  const w300 = strokeFor(300, 24).stroke, w400 = strokeFor(400, 24).stroke, w700 = strokeFor(700, 24).stroke, at16 = strokeFor(400, 16).stroke;
  const light = await buildIcons({ nouns: ["home"], set: "lucide", bodyWeight: 300, load: from("lucide") });
  const bold = await buildIcons({ nouns: ["home"], set: "lucide", bodyWeight: 700, load: from("lucide") });
  assert("Icons I8: stroke from body weight (300→1.5, 400→1.75, 700→2.5; 16 px → 2.25), written on the root only",
    w300 === 1.5 && w400 === 1.75 && w700 === 2.5 && at16 === 2.25 && strokeFor(400, 24).dark === 1.5 &&
      /stroke-width="1.5"/.test(light.files["icons/home.svg"]) && /stroke-width="2.5"/.test(bold.files["icons/home.svg"]) &&
      (bold.files["icons/home.svg"].match(/stroke-width/g) || []).length === 1,
    `${w300} ${w400} ${w700} ${at16}`);

  // currentColor only: hard-coded colours in a source file are replaced.
  const col = await buildIcons({ nouns: ["home"], set: "lucide", load: from("color") });
  const colSvg = col.files["icons/home.svg"];
  assert("Icons currentColor: a source with #hex / rgb() paint comes out with currentColor only, one stroke width",
    !/#[0-9a-f]{3,8}\b|rgb\(/i.test(colSvg) && /stroke="currentColor"/.test(colSvg) && (colSvg.match(/stroke-width/g) || []).length === 1, colSvg);

  // I12: Phosphor picks a weight folder and never sets stroke-width.
  const ph = await buildIcons({ nouns: ["home"], set: "phosphor", bodyWeight: 700, load: from("phosphor") });
  assert("Icons I12: Phosphor uses the bold folder for body 700 and no stroke-width",
    ph.report.variant === "bold" && !/stroke-width/.test(ph.files["icons/home.svg"]) && ph.report.used.some((u) => u.includes("/assets/bold/house-bold.svg")),
    ph.report.variant);

  // I5 label audit.
  const fail = auditIconLabels(fs.readFileSync(ic("labels-fail.html"), "utf8"));
  const pass = auditIconLabels(fs.readFileSync(ic("labels-pass.html"), "utf8"));
  assert("Icons I5: icon-only outside {search, home, print, close, menu} is flagged; labelled icons pass",
    fail.length === 3 && fail.some((f) => f.noun === "heart" && /visible text/.test(f.issue)) && fail.some((f) => f.noun === "search" && /aria-label/.test(f.issue)) &&
      fail.some((f) => f.noun === "share") && pass.length === 0,
    JSON.stringify(fail.map((f) => f.issue)) + " | pass=" + JSON.stringify(pass));

  // CLI: one family per build, no-op re-run, receipt, nothing unsafe on disk.
  const dir = tmp("d27-eval-icons-");
  try {
    const a = run(cli, ["icons", "home", "search", "heart", "--from", ic("lucide")], { cwd: dir });
    const again = run(cli, ["icons", "home", "search", "heart", "--from", ic("lucide")], { cwd: dir });
    const mix = run(cli, ["icons", "home", "--set", "tabler", "--from", ic("tabler")], { cwd: dir });
    const lines = a.stdout.trim().split("\n");
    const tail = lines.slice(-3);
    const written = fs.readdirSync(path.join(dir, ".design27", "icons"));
    const onDisk = written.filter((f) => f.endsWith(".svg")).map((f) => fs.readFileSync(path.join(dir, ".design27", "icons", f), "utf8")).join("\n");
    assert("Icons CLI: writes one family with a 3-line receipt, re-run is a no-op, a second family is refused (I12)",
      a.status === 0 && /^Will write/.test(lines[0]) && /^made:/.test(tail[0]) && /^checks:/.test(tail[1]) && /^next:/.test(tail[2]) &&
        again.status === 0 && /0 written/.test(again.stdout) && mix.status === 1 && /one icon family/.test(mix.stderr) &&
        written.includes("LICENSES.md") && written.includes("index.js") && !EXECUTABLE.test(onDisk),
      `a=${a.status} again=${again.status} mix=${mix.status} ${mix.stderr.trim().slice(0, 100)}`);

    const audit = run(cli, ["icons", "--audit", ic("labels-fail.html")], { cwd: dir });
    const auditOk = run(cli, ["icons", "--audit", ic("labels-pass.html")], { cwd: dir });
    assert("Icons CLI audit: exit 2 with findings on the failing page, 0 on the passing page",
      audit.status === 2 && /I5/.test(audit.stdout) && auditOk.status === 0, `fail=${audit.status} pass=${auditOk.status}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
