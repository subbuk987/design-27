import fs from "node:fs";
import http from "node:http";
import path from "node:path";

export default async function ({ assert, tmp, run, cli, root, safeJson }) {
  const { extractTokens, assertLoopback, ROLES } = await import("../../scripts/lib/extract.mjs");
  const { exportTokens, flatten } = await import("../../scripts/lib/export.mjs");
  const { decodePng } = await import("../../scripts/lib/png-decode.mjs");
  const fxs = (n) => path.join(root, "evals", "fixtures", "system", n);
  const dir = tmp("d27-eval-system-");
  const inDir = (args) => run(cli, args, { cwd: dir });

  try {
    // Round trip: palette -> export css -> extract keeps every colour role, light and dark, exactly.
    const pal = inDir(["palette", "--seed", "system-rt"]);
    const exp = inDir(["export", "css"]);
    const out = inDir(["extract", path.join(dir, ".design27", "export", "tokens.css"), "--json"]);
    const src = safeJson(fs.readFileSync(path.join(dir, ".design27", "tokens", "color.tokens.json"), "utf8"))?.color;
    const got = safeJson(out.stdout)?.color;
    const lost = [];
    for (const mode of ["light", "dark"]) {
      for (const role of ROLES) {
        if (src?.[mode]?.[role]?.$value?.toLowerCase() !== got?.[mode]?.[role]?.$value) lost.push(`${mode}.${role}`);
      }
    }
    assert("System Round Trip: palette -> export css -> extract keeps all 15 roles in light and dark",
      pal.status === 0 && exp.status === 0 && out.status === 0 && lost.length === 0,
      `palette=${pal.status} export=${exp.status} extract=${out.status} lost=${lost.join(",").slice(0, 160)} ${out.stderr.slice(0, 120)}`);

    // Hard rule: no network. Pass = loopback forms; fail = anything else, refused before any request.
    const okHosts = ["http://localhost:3000/", "http://127.0.0.1/", "http://127.4.5.6:8080/x", "http://[::1]:5173/"];
    const badHosts = ["https://example.com/", "http://10.0.0.1/", "http://localhost.evil.com/", "http://127.0.0.1.nip.io/", "ftp://127.0.0.1/", "file:///etc/hosts"];
    const passOk = okHosts.every((u) => { try { assertLoopback(u); return true; } catch { return false; } });
    const refusedAll = badHosts.every((u) => { try { assertLoopback(u); return false; } catch (err) { return /Refused/.test(err.message); } });
    const remote = inDir(["extract", "https://example.com/"]);
    assert("System Extract: only loopback http(s) is accepted; a remote URL exits 1 with no fetch",
      passOk && refusedAll && remote.status === 1 && /never uses the network/.test(remote.stderr),
      `passOk=${passOk} refusedAll=${refusedAll} exit=${remote.status} ${remote.stderr.trim().slice(0, 100)}`);

    // Loopback page: real local server; a redirect (to anywhere) is refused, same-origin CSS is read.
    const server = http.createServer((req, res) => {
      if (req.url === "/go") { res.writeHead(302, { location: "https://example.com/" }); return res.end(); }
      if (req.url === "/site.css") { res.writeHead(200, { "content-type": "text/css" }); return res.end(":root{--bg:#fafaf5;--accent:#1d4ed8}"); }
      res.writeHead(200, { "content-type": "text/html" });
      res.end('<!doctype html><link rel="stylesheet" href="/site.css"><link rel="stylesheet" href="https://cdn.example.com/x.css">');
    });
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const port = server.address().port;
    let page = null, redirect = null;
    try {
      page = await extractTokens(`http://localhost:${port}/`);
      try { await extractTokens(`http://127.0.0.1:${port}/go`); } catch (err) { redirect = err; }
    } finally {
      server.close();
    }
    assert("System Extract: loopback page reads same-origin CSS, skips other origins, refuses redirects",
      page?.color?.light?.bg?.$value === "#fafaf5" && page?.color?.light?.accent?.$value === "#1d4ed8" &&
        /skipped/.test(page?.color?.$extensions?.design27?.notes?.join(" ") || "") && /redirect/i.test(redirect?.message || ""),
      `${JSON.stringify(page?.color?.light)} redirect=${redirect?.message}`);

    // Local HTML jail: linked sheets must stay in the page folder; the v5 4-token names map to roles.
    const html = await extractTokens(fxs("page/index.html"));
    const css = await extractTokens(fxs("brand.css"));
    const allHtml = JSON.stringify(html);
    assert("System Extract: HTML reads its own folder only; v5 names, var() chains and dark media map to roles",
      html.color.light.text?.$value === "#20242a" && html.color.light.accent?.$value === "#0b5cad" && !/ff00ff/.test(allHtml) &&
        css.color.light.bg?.$value === "#f6f2e9" && css.color.dark.bg?.$value === "#15130f" && css.color.light.border?.$value === "#d9d3c6" &&
        css.color.light.accent?.$value === "#8a2f10" && css.font?.["1"]?.$value?.[0] === "Fraunces",
      `${JSON.stringify(html.color.light).slice(0, 120)} | ${JSON.stringify(css.color.light).slice(0, 120)}`);

    // PNG decoder treats files as untrusted: good file decodes, truncated and oversized files exit 1 with a message.
    const sw = decodePng(fs.readFileSync(fxs("swatch.png")));
    const swTok = await extractTokens(fxs("swatch.png"));
    const found = Object.values(swTok.color.found || {}).map((t) => t.$value);
    const trunc = inDir(["extract", fxs("truncated.png")]);
    const huge = inDir(["extract", fxs("huge.png")]);
    assert("System PNG: screenshot colours come out by area; truncated and oversized PNGs are refused cleanly",
      sw.width === 30 && sw.height === 10 && found[0] === "#f4f1ea" && found.includes("#9a3412") && found.includes("#1b1a17") &&
        trunc.status === 1 && /PNG/.test(trunc.stderr) && !/at .*\.mjs/.test(trunc.stderr) &&
        huge.status === 1 && /cap/.test(huge.stderr),
      `found=${found.join(",")} trunc=${trunc.status}:${trunc.stderr.trim()} huge=${huge.status}:${huge.stderr.trim()}`);

    // Hard rule: never overwrite a user file. Same content = no-op; different content needs --yes.
    const again = inDir(["export", "css"]);
    fs.writeFileSync(path.join(dir, ".design27", "export", "tokens.css"), "/* my edits */\n");
    const refused = inDir(["export", "css"]);
    const kept = fs.readFileSync(path.join(dir, ".design27", "export", "tokens.css"), "utf8");
    const forced = inDir(["export", "css", "--yes"]);
    const ex1 = inDir(["extract", fxs("brand.css")]);
    const ex2 = inDir(["extract", fxs("page/index.html")]);
    assert("System Write Guard: export and extract refuse a changed file without --yes; same output is a no-op",
      again.status === 0 && /unchanged/.test(again.stdout) && refused.status === 1 && /--yes/.test(refused.stderr) &&
        kept === "/* my edits */\n" && forced.status === 0 && ex1.status === 0 && ex2.status === 1 && /--yes/.test(ex2.stderr),
      `again=${again.status} refused=${refused.status} forced=${forced.status} ex1=${ex1.status} ex2=${ex2.status}`);

    // Figma: Tokens Studio multi-set JSON in DTCG form, light and dark as two modes with the same role names.
    const fig = safeJson(exportTokens(dir, "figma"));
    const leaves = fig ? flatten({ g: fig.global, l: fig.light, d: fig.dark }) : [];
    const keys = (s) => Object.keys(fig?.[s]?.color || {}).sort().join(",");
    assert("System Export Figma: DTCG/Tokens Studio JSON with $themes, tokenSetOrder and typed leaves",
      !!fig && Array.isArray(fig.$themes) && fig.$themes.length === 2 && fig.$themes.every((t) => t.selectedTokenSets?.global === "source") &&
        fig.$metadata?.tokenSetOrder?.join() === "global,light,dark" && leaves.length > 40 && leaves.every((t) => t.type && t.value != null) &&
        keys("light") === keys("dark") && keys("light").split(",").length === 15,
      `themes=${fig?.$themes?.length} order=${fig?.$metadata?.tokenSetOrder} leaves=${leaves.length}`);

    // Tailwind v4 and SCSS carry the roles; unknown format is a usage error; no tokens is a clear error.
    const tw = exportTokens(dir, "tailwind");
    const scss = exportTokens(dir, "scss");
    const badFmt = inDir(["export", "less"]);
    const empty = tmp("d27-eval-system-empty-");
    const none = run(cli, ["export", "css"], { cwd: empty });
    fs.rmSync(empty, { recursive: true, force: true });
    assert("System Export: Tailwind @theme maps roles to variables, SCSS has -dark twins, bad input is refused",
      /@theme inline \{/.test(tw) && /--color-bg: var\(--d27-bg\);/.test(tw) && /--color-on-accent: var\(--d27-on-accent\);/.test(tw) &&
        /^\$d27-bg: #[0-9a-f]{6};$/m.test(scss) && /^\$d27-bg-dark: #[0-9a-f]{6};$/m.test(scss) &&
        badFmt.status === 3 && none.status === 1 && /palette/.test(none.stderr),
      `tw=${tw.length} scss=${scss.length} badFmt=${badFmt.status} none=${none.status}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
