import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

/** Start `variants --serve` in cwd, resolve with { origin, stop } once it prints its URL. */
function startServe(cli, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli, "variants", "--serve", "--seed", "srv"], { cwd, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    const timer = setTimeout(() => { child.kill(); reject(new Error(`no URL in 10 s: ${out.slice(0, 200)}`)); }, 10000);
    child.stdout.on("data", (b) => {
      out += b;
      const m = /serving (http:\/\/127\.0\.0\.1:\d+)/.exec(out);
      if (m) { clearTimeout(timer); resolve({ origin: m[1], stop: () => child.kill("SIGTERM") }); }
    });
    child.on("exit", (code) => { clearTimeout(timer); reject(new Error(`exited ${code}: ${out.slice(0, 200)}`)); });
  });
}

export default async function ({ assert, tmp, run, cli, root, safeJson }) {
  const sk = await import("../../scripts/lib/skeleton.mjs");
  const { serveGallery } = await import("../../scripts/lib/gallery.mjs");
  const { recordGenome, genomeDistance } = await import("../../scripts/lib/history.mjs");
  const fxs = (n) => path.join(root, "evals", "fixtures", "show", n);

  // N8: every category skeleton puts >= 5 of 6 core objects in their expected regions; the audit tells a bad page apart.
  const perCat = Object.keys(sk.CORE).map((category) => {
    const a = sk.auditRegions(sk.buildSkeleton({ brief: { category, name: "Acme" } }), category);
    return `${category} ${a.placed}/${a.of}${a.ok ? "" : " FAIL " + JSON.stringify(a.misplaced)}`;
  });
  const good = sk.auditRegions(fs.readFileSync(fxs("typical-shop.html"), "utf8"), "shop");
  const bad = sk.auditRegions(fs.readFileSync(fxs("misplaced-shop.html"), "utf8"), "shop");
  assert("Show Skeleton: >= 5 of 6 core objects in expected regions per category (N8); misplaced fixture fails",
    perCat.every((s) => !s.includes("FAIL")) && good.ok && !bad.ok && bad.placed <= 3,
    `${perCat.join(" | ")} | typical ${good.placed}/6 misplaced ${bad.placed}/6`);

  // A16: 3 genomes differ pairwise in >= 2 genes, and none repeats a build from history.
  const g3 = sk.pickGenomes({ seed: "eval", count: 3 });
  const pairs = [[0, 1], [0, 2], [1, 2]].map(([i, j]) => sk.genesDiffer(g3[i], g3[j]));
  const hdir = tmp("d27-eval-show-hist-");
  let histOk = false, detail = "";
  try {
    const past = sk.pickGenomes({ seed: "past", count: 5 });
    for (const g of past) recordGenome(hdir, g);
    const novel = sk.pickGenomes({ seed: "eval", count: 3, isNovel: (g) => genomeDistance(hdir, g).ok });
    const dists = novel.map((g) => Math.min(...past.map((p) => sk.genesDiffer(g, p))));
    let refused = false;
    try { sk.pickGenomes({ seed: "x", count: 1, isNovel: () => false }); } catch { refused = true; }
    histOk = dists.every((d) => d >= 2) && refused;
    detail = `vs history ${dists.join(",")} refused=${refused}`;
  } finally { fs.rmSync(hdir, { recursive: true, force: true }); }
  assert("Show Genomes: 3 variants differ pairwise in >= 2 genes and from the last 5 builds (A16)",
    pairs.every((n) => n >= 2) && histOk, `pairs ${pairs.join(",")} | ${detail}`);

  // Parts wiring: palette/logo/icons/figure linked from .design27; an icon with an event handler is never inlined.
  const pdir = tmp("d27-eval-show-parts-");
  try {
    const d = path.join(pdir, ".design27");
    fs.mkdirSync(path.join(d, "logo"), { recursive: true });
    fs.mkdirSync(path.join(d, "icons"), { recursive: true });
    fs.mkdirSync(path.join(d, "figures"), { recursive: true });
    fs.writeFileSync(path.join(d, "palette.css"), ":root{--d27-bg:#fff}");
    fs.writeFileSync(path.join(d, "logo", "lockup-horizontal.svg"), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 40"></svg>');
    fs.copyFileSync(fxs("safe-icon.svg"), path.join(d, "icons", "search.svg"));
    fs.copyFileSync(fxs("unsafe-icon.svg"), path.join(d, "icons", "user.svg"));
    fs.writeFileSync(path.join(d, "figures", "gauge.svg"), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 320"></svg>');
    const parts = sk.collectParts(d, pdir, "gauge");
    const html = sk.buildSkeleton({ brief: { category: "shop", name: "Acme" }, parts });
    const ok = /href="\.design27\/palette\.css"/.test(html) && /src="\.design27\/logo\/lockup-horizontal\.svg"[^>]*width="128" height="32"/.test(html) &&
      /<circle/.test(html) && !/onload/.test(html) && /src="\.design27\/figures\/gauge\.svg"[^>]*width="480" height="320"/.test(html);
    assert("Show Parts: tokens, logo, icons and figure wired in; an icon with on* handlers is not inlined", ok,
      `css=${parts.css.join(",")} logo=${parts.logo?.width}x${parts.logo?.height} icons=${Object.keys(parts.icons).join(",")} figure=${parts.figure?.src}`);
  } finally { fs.rmSync(pdir, { recursive: true, force: true }); }

  // page in a project: writes, checks clean, refuses a different existing file without --yes (Review Focus 3 for page).
  const dir = tmp("d27-eval-show-page-");
  try {
    fs.mkdirSync(path.join(dir, ".design27"), { recursive: true });
    fs.writeFileSync(path.join(dir, ".design27", "brief.json"), JSON.stringify({ category: "docs", job: "explain the API" }));
    const first = run(cli, ["page", "--name", "Acme", "--seed", "p1"], { cwd: dir });
    const html = fs.existsSync(path.join(dir, "index.html")) ? fs.readFileSync(path.join(dir, "index.html"), "utf8") : "";
    const again = run(cli, ["page", "--name", "Acme", "--seed", "p2"], { cwd: dir });
    const forced = run(cli, ["page", "--name", "Acme", "--seed", "p3", "--yes"], { cwd: dir });
    const receipt = first.stdout.trim().split("\n").slice(-3);
    assert("Show Page: writes a docs skeleton that passes check, refuses to overwrite without --yes, ends with a receipt",
      first.status === 0 && /data-d27-category="docs"/.test(html) && /check PASS/.test(first.stdout) && /0 hard/.test(first.stdout) &&
        again.status === 1 && /--yes/.test(again.stderr) && forced.status === 0 &&
        receipt[0].startsWith("made:") && receipt[2].startsWith("next:"),
      `first ${first.status} again ${again.status} forced ${forced.status} | ${first.stdout.trim().split("\n").slice(-2, -1)[0]?.slice(0, 140)}`);

    // variants: gallery built; pick promotes; the server only serves the gallery folder.
    const v = run(cli, ["variants", "--seed", "v1"], { cwd: dir });
    const vdir = path.join(dir, ".design27", "variants");
    const saved = safeJson(fs.existsSync(path.join(vdir, "variants.json")) ? fs.readFileSync(path.join(vdir, "variants.json"), "utf8") : "null");
    const pick = run(cli, ["variants", "pick", "2", "--out", "picked.html"], { cwd: dir });
    const picked = fs.existsSync(path.join(dir, "picked.html")) ? fs.readFileSync(path.join(dir, "picked.html"), "utf8") : "";
    const pickedGenome = /<!-- d27:genome (\{.*?\}) -->/.exec(picked)?.[1];
    assert("Show Variants: 3 pages + gallery; pick 2 promotes genome 2 to the page",
      v.status === 0 && saved?.genomes?.length === 3 && [1, 2, 3].every((n) => fs.existsSync(path.join(vdir, `v${n}`, "index.html"))) &&
        pick.status === 0 && pickedGenome === JSON.stringify(saved.genomes[1]),
      `variants ${v.status} pick ${pick.status} ${v.stderr.slice(0, 100)}`);

    let serveOk = false, sdetail = "";
    let srv = null;
    try {
      srv = await startServe(cli, dir);
      const code = async (p) => (await fetch(srv.origin + p)).status;
      const codes = {
        gallery: await code("/index.html"),
        page: await code("/v1/index.html"),
        up: await code("/%2e%2e/brief.json"),
        upSlash: await code("/..%2fbrief.json"),
      };
      // Two levels up is the project's own index.html; the URL parser folds the dots, so the gallery index must come back.
      const upTwo = await (await fetch(srv.origin + "/%2e%2e/%2e%2e/index.html")).text();
      serveOk = codes.gallery === 200 && codes.page === 200 && ![codes.up, codes.upSlash].includes(200) && /<title>Design 27 variants/.test(upTwo);
      sdetail = `${JSON.stringify(codes)} upTwo=${/<title>Design 27 variants/.test(upTwo) ? "gallery" : "ESCAPED"}`;
    } catch (err) { sdetail = err.message; } finally { srv?.stop(); }
    let refusedPlain = false;
    try { await serveGallery(path.join(dir, ".design27")); } catch (err) { refusedPlain = /not a variants gallery/.test(err.message); }
    assert("Show Gallery: serves only its own folder (no ../ escape) and refuses a folder that is not a gallery",
      serveOk && refusedPlain, `${sdetail} refusedPlain=${refusedPlain}`);

    // compare: metric table for two pages.
    const cmp = run(cli, ["compare", "index.html", "picked.html", "--json"], { cwd: dir });
    const cj = safeJson(cmp.stdout);
    const cmpBad = run(cli, ["compare", "index.html"], { cwd: dir });
    assert("Show Compare: metric diffs for two pages; one page is a usage error",
      cmp.status === 0 && typeof cj?.a?.gzipBytes === "number" && cj?.b?.regions === "6/6" && cmpBad.status === 3,
      `compare ${cmp.status} bad ${cmpBad.status} ${cmp.stderr.slice(0, 100)}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
