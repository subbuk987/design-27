import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export default async function ({ assert, tmp, run, fx, root, cli }) {
  const { fetchPinned, loadPins, PinError, OfflineError } = await import("../../scripts/lib/fetch-pinned.mjs");
  const { buildType, lintType, resolveFont, BUDGET_BYTES, fontIndex } = await import("../../scripts/lib/type.mjs");
  const typeCmd = await import("../../scripts/commands/type.mjs");
  const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
  const realFetch = globalThis.fetch;
  let calls = 0;
  const cleanup = [];

  // Seed a cache folder with the Figtree fixture files, keyed by hash like the real cache.
  const seedCache = () => {
    const xdg = tmp("d27-type-cache-");
    cleanup.push(xdg);
    const dir = path.join(xdg, "design-27", "assets");
    fs.mkdirSync(dir, { recursive: true });
    for (const f of ["figtree-latin-400-700.woff2", "figtree-700.ttf"]) {
      const b = fs.readFileSync(fx(`fonts/${f}`));
      fs.copyFileSync(fx(`fonts/${f}`), path.join(dir, sha(b)));
    }
    return xdg;
  };

  try {
    // Review Focus 2: --offline with an empty cache -> exit 1, the missing asset named, zero network attempts.
    {
      const proj = tmp("d27-type-off-"), xdg = tmp("d27-type-empty-");
      cleanup.push(proj, xdg);
      globalThis.fetch = async () => { calls++; throw new Error("network used"); };
      const cwd = process.cwd(), oldXdg = process.env.XDG_CACHE_HOME, err = console.error, log = console.log;
      let stderr = "";
      let code;
      try {
        process.chdir(proj);
        process.env.XDG_CACHE_HOME = xdg;
        console.error = (...a) => { stderr += a.join(" ") + "\n"; };
        console.log = () => {};
        code = await typeCmd.run(["--offline", "--seed", "rf2"]);
      } finally {
        process.chdir(cwd);
        if (oldXdg === undefined) delete process.env.XDG_CACHE_HOME; else process.env.XDG_CACHE_HOME = oldXdg;
        console.error = err; console.log = log;
        globalThis.fetch = realFetch;
      }
      const child = run(cli, ["type", "--offline", "--seed", "rf2"], { cwd: proj, env: { ...process.env, XDG_CACHE_HOME: xdg } });
      assert("Type Review Focus 2: --offline + empty cache exits 1, names the missing asset, makes zero network calls, writes nothing",
        code === 1 && calls === 0 && /missing asset https:\/\/fonts\.gstatic\.com\/\S+\.woff2/.test(stderr) &&
          child.status === 1 && /fonts\.gstatic\.com/.test(child.stderr) && !fs.existsSync(path.join(proj, ".design27", "type.css")),
        `in-process exit ${code}, fetch calls ${calls}, child exit ${child.status}: ${(stderr || child.stderr).trim().slice(0, 140)}`);
    }

    // Pin rules: hash mismatch is a hard error; unknown host and unpinned URL are refused.
    {
      const cacheDir = tmp("d27-type-pin-");
      cleanup.push(cacheDir);
      const [url] = [...loadPins()].find(([, p]) => p.family === "Figtree" && p.format === "woff2");
      globalThis.fetch = async () => new Response(Buffer.from("wOF2 not the pinned bytes"));
      let mismatch = null;
      try { await fetchPinned(url, { cacheDir }); } catch (e) { mismatch = e; } finally { globalThis.fetch = realFetch; }
      assert("Type Pin: a SHA-256 mismatch is a hard error and nothing is cached",
        mismatch instanceof PinError && /mismatch/i.test(mismatch.message) && fs.readdirSync(cacheDir).length === 0,
        mismatch?.message?.slice(0, 120));

      const errs = [];
      for (const u of ["https://evil.example/f.woff2", "http://fonts.gstatic.com/s/x.woff2", "https://fonts.gstatic.com/s/not-pinned/v1/x.woff2"]) {
        try { await fetchPinned(u, { cacheDir, offline: true }); errs.push("allowed"); } catch (e) { errs.push(e instanceof PinError ? "refused" : e.name); }
      }
      assert("Type Pin: other hosts, plain http and unpinned URLs are refused", errs.every((e) => e === "refused"), errs.join(","));

      const good = fs.readFileSync(fx("fonts/figtree-latin-400-700.woff2"));
      fs.writeFileSync(path.join(cacheDir, sha(good)), good);
      let offlineHit = null, offlineMiss = null;
      try { offlineHit = await fetchPinned(url, { cacheDir, offline: true }); } catch (e) { offlineHit = e; }
      const [ttfUrl] = [...loadPins()].find(([, p]) => p.family === "Inter" && p.format === "ttf");
      try { await fetchPinned(ttfUrl, { cacheDir, offline: true }); } catch (e) { offlineMiss = e; }
      assert("Type Pin: --offline returns verified cached bytes and throws OfflineError on a miss",
        Buffer.isBuffer(offlineHit) && offlineHit.equals(good) && offlineMiss instanceof OfflineError && offlineMiss.url === ttfUrl,
        `hit=${Buffer.isBuffer(offlineHit)} miss=${offlineMiss?.name}`);
    }

    // Offline build from the fixture cache: the real command, end to end.
    {
      const proj = tmp("d27-type-fx-"), xdg = seedCache();
      cleanup.push(proj);
      const r = run(cli, ["type", "--offline", "--keep", "Figtree", "--seed", "fx"], { cwd: proj, env: { ...process.env, XDG_CACHE_HOME: xdg } });
      const d = path.join(proj, ".design27");
      const css = fs.existsSync(path.join(d, "type.css")) ? fs.readFileSync(path.join(d, "type.css"), "utf8") : "";
      const fontBytes = fs.existsSync(path.join(d, "fonts")) ? fs.readdirSync(path.join(d, "fonts")).filter((f) => f.endsWith(".woff2")).reduce((s, f) => s + fs.statSync(path.join(d, "fonts", f)).size, 0) : 0;
      const families = new Set([...css.matchAll(/@font-face\s*{[^}]*font-family:\s*"([^"]+)"[^}]*\.woff2/g)].map((m) => m[1]));
      const receipt = r.stdout.trim().split("\n").filter((l) => /^(made|checks|next|fetched):/.test(l));
      const tokens = JSON.parse(fs.readFileSync(path.join(d, "tokens", "type.tokens.json"), "utf8"));
      assert("Type offline (fixture): woff2 written, font-display + unicode-range, metric fallback, ≤ 2 families, ≤ 120 KB, 3-line receipt",
        r.status === 0 && /font-display:\s*swap/.test(css) && /unicode-range:\s*U\+0000-00FF/.test(css) &&
          /font-family: "Figtree Fallback";[^}]*size-adjust:[^}]*ascent-override:[^}]*descent-override:[^}]*line-gap-override/.test(css) &&
          families.size >= 1 && families.size <= 2 && fontBytes > 0 && fontBytes <= BUDGET_BYTES && receipt.length === 3 &&
          tokens?.font?.family?.body?.$value?.[0] === "Figtree" && fs.existsSync(path.join(d, "fonts", "LICENSES.md")),
        `exit ${r.status} families ${families.size} bytes ${fontBytes} receipt ${receipt.length} ${r.stderr.trim().slice(0, 100)}`);

      const again = run(cli, ["type", "--offline", "--keep", "Figtree", "--seed", "other"], { cwd: proj, env: { ...process.env, XDG_CACHE_HOME: xdg } });
      assert("Type write guard: different output without --yes is refused before any file changes",
        again.status === 1 && /--yes/.test(again.stderr) && fs.readFileSync(path.join(d, "type.css"), "utf8") === css, again.stderr.trim().slice(0, 120));

      const old = process.env.XDG_CACHE_HOME;
      process.env.XDG_CACHE_HOME = xdg;
      let ttf;
      try { ttf = await resolveFont("Figtree", { weight: 700, format: "ttf", offline: true }); } catch (e) { ttf = e; } finally {
        if (old === undefined) delete process.env.XDG_CACHE_HOME; else process.env.XDG_CACHE_HOME = old;
      }
      assert("Type resolveFont: the logo TTF comes from the cache with its licence and TrueType magic",
        Buffer.isBuffer(ttf?.bytes) && ttf.bytes.readUInt32BE(0) === 0x00010000 && ttf.licence === "OFL-1.1" && ttf.fetched === false,
        ttf?.message || `${ttf?.file} ${ttf?.licence}`);
    }

    // Selection rules across seeds: ≤ 2 families, ≤ 120 KB, body upright sans/serif, strict categories never get script/mono.
    {
      const picks = [];
      let ok = true, why = "";
      for (const [tone, category] of [["calm editorial", "saas"], ["playful friendly", "finance"], ["luxury", "health"], ["technical", "docs"], ["bold", "portfolio"], ["", ""]]) {
        for (const seed of ["1", "2", "3", "4", "5"]) {
          const t = buildType({ tone, category, seed });
          const idx = (n) => fontIndex().families.find((f) => f.family === n);
          const bad = t.report.families > 2 || t.report.fontBytes > BUDGET_BYTES || !["sans", "serif"].includes(idx(t.report.body).class) ||
            (/finance|health/.test(category) && ["hand", "mono"].includes(idx(t.report.display).class)) || lintType(t.css).some((f) => !f.ok);
          if (bad) { ok = false; why = `${tone}/${category}/${seed}: ${t.report.display}+${t.report.body} ${t.report.fontBytes}B`; }
          picks.push(`${t.report.display}+${t.report.body}`);
        }
      }
      const distinct = new Set(picks.slice(0, 5)).size;
      assert("Type selection: ≤ 2 families, ≤ 120 KB, upright body, T12 in strict categories, every build passes the hard gates",
        ok, why || `${picks.length} builds`);
      assert("Type novelty: 5 seeds on one brief give at least 3 different pairs", distinct >= 3, `${distinct} distinct: ${picks.slice(0, 5).join(" | ")}`);
    }

    // Hard gate fixtures: each rule has a failing and a passing CSS file.
    {
      const lint = (n) => lintType(fs.readFileSync(fx(`fonts/${n}`), "utf8"));
      const pass = lint("lint-pass.css");
      const fails = (n, rule) => { const f = lint(n).filter((x) => !x.ok); return f.length > 0 && f.every((x) => x.rule === rule); };
      assert("Type gates: lint-pass.css passes T1, T3, W5, T5", pass.every((f) => f.ok) && ["T1", "T3", "W5", "T5"].every((r) => pass.some((f) => f.rule === r)),
        JSON.stringify(pass.filter((f) => !f.ok)));
      for (const [file, rule] of [["lint-fail-t1.css", "T1"], ["lint-fail-t3.css", "T3"], ["lint-fail-w5.css", "W5"], ["lint-fail-t5.css", "T5"]]) {
        assert(`Type gate ${rule}: ${file} fails only ${rule}`, fails(file, rule), JSON.stringify(lint(file).filter((x) => !x.ok)).slice(0, 140));
      }
      let refused = null;
      try { buildType({ keep: ["OpenDyslexic"], seed: "1" }); } catch (e) { refused = e; }
      assert("Type gate T5: keeping a dyslexia font is refused", /T5/.test(refused?.message || ""), refused?.message);
    }

    // Shipped data: small, filtered, and every family has its woff2 and logo TTF pinned.
    {
      const bytes = ["data/font-index.json", "data/manifest/fonts.json"].reduce((s, f) => s + fs.statSync(path.join(root, f)).size, 0);
      const fams = fontIndex().families;
      const pins = [...loadPins().values()];
      const missing = fams.filter((f) => !pins.some((p) => p.family === f.family && p.format === "woff2") || !pins.some((p) => p.family === f.family && p.format === "ttf"));
      assert("Type data: ≥ 150 families, no Noto/UFL/dyslexia faces, every family pinned (woff2 + TTF), < 400 KB shipped",
        fams.length >= 150 && !fams.some((f) => /^Noto|^Ubuntu|dyslex/i.test(f.family) || !/^(OFL-1\.1|Apache-2\.0)$/.test(f.licence)) &&
          missing.length === 0 && bytes < 400 * 1024,
        `${fams.length} families, ${Math.round(bytes / 1024)} KB, missing ${missing.map((f) => f.family).join(",")}`);
    }
  } finally {
    globalThis.fetch = realFetch;
    for (const d of cleanup) fs.rmSync(d, { recursive: true, force: true });
  }
}
