import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

// Read the RGBA alpha bytes of a PNG our encoder wrote (filter 0 rows, one IDAT).
function pngInfo(buf) {
  const sig = buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  let o = 8, idat = [];
  while (o < buf.length) {
    const len = buf.readUInt32BE(o), type = buf.toString("latin1", o + 4, o + 8);
    if (type === "IDAT") idat.push(buf.subarray(o + 8, o + 8 + len));
    o += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  let opaque = true;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (raw[y * (w * 4 + 1) + 1 + x * 4 + 3] !== 255) opaque = false;
  return { sig, w, h, opaque, rawOk: raw.length === (w * 4 + 1) * h };
}

export default async function ({ assert, tmp, run, cli, fx }) {
  const { parseTtf, FontError } = await import("../../scripts/lib/ttf.mjs");
  const { encodePng, encodeIco } = await import("../../scripts/lib/png-encode.mjs");
  const { buildLogo, GlyphError, smallSizeCheck, lintLogoSvg, markCandidates } = await import("../../scripts/lib/logo.mjs");
  const basic = fx("logo/latin-basic.ttf"), accents = fx("logo/latin-accents.ttf");
  const fontsOf = (...files) => files.map((f) => ({ label: path.basename(f), buf: fs.readFileSync(f), licence: "OFL-1.1" }));

  // Review Focus 4: missing glyphs fall back to a covering face, or are reported by name; never a crash or a blank wordmark.
  {
    const ok = await buildLogo({ name: "Café Ünï", category: "coffee", seed: 1, fonts: fontsOf(basic, accents) });
    const wm = ok.files.find((f) => f.name === "wordmark.svg")?.data || "";
    const d = wm.match(/ d="([^"]+)"/)?.[1] || "";
    let lone = null;
    try { await buildLogo({ name: "Café Ünï", fonts: fontsOf(basic) }); } catch (err) { lone = err; }
    let cjk = null;
    try { await buildLogo({ name: "東京 Labs", fonts: fontsOf(basic, accents) }); } catch (err) { cjk = err; }
    assert("Logo Glyph Fallback: 'Café Ünï' falls back to a covering face and outlines every glyph",
      ok.report.font === "latin-accents.ttf" && ok.report.fallback && (d.match(/M/g) || []).length >= 10 && !/<text/.test(wm),
      `font=${ok.report.font} fallback=${ok.report.fallback} contours=${(d.match(/M/g) || []).length}`);
    assert("Logo Glyph Fallback: no covering face reports the missing glyphs (Latin accents and CJK)",
      lone instanceof GlyphError && ["é", "Ü", "ï"].every((c) => lone.missing.includes(c)) && /U\+00E9/.test(lone.message) &&
        cjk instanceof GlyphError && cjk.missing.includes("東") && /Latin, Greek and Cyrillic/.test(cjk.message),
      `${lone?.message?.slice(0, 90)} | ${cjk?.message?.slice(0, 60)}`);

    const dir = tmp("d27-eval-logo-");
    try {
      const r = run(cli, ["logo", "Café Ünï", "--font-file", basic], { cwd: dir });
      assert("Logo CLI: missing glyphs exit 2 with the glyphs named and nothing written",
        r.status === 2 && /é/.test(r.stderr) && !fs.existsSync(path.join(dir, ".design27", "logo")),
        `status=${r.status} ${r.stderr.trim().slice(0, 100)}`);
      const a = run(cli, ["logo", "Café Ünï", "--font-file", basic, "--font-file", accents, "--seed", "1", "--style", "strong"], { cwd: dir });
      const same = run(cli, ["logo", "Café Ünï", "--font-file", basic, "--font-file", accents, "--seed", "1", "--style", "strong"], { cwd: dir });
      // soft vs strong use disjoint containers, so the mark is sure to differ
      const other = run(cli, ["logo", "Café Ünï", "--font-file", accents, "--seed", "2", "--style", "soft"], { cwd: dir });
      const receipt = a.stdout.trim().split("\n").slice(-3);
      assert("Logo CLI: writes the set with a 3-line receipt, re-run is a no-op, different output needs --yes",
        a.status === 0 && /^made:/.test(receipt[0]) && /^next:/.test(receipt[2]) && /18 written/.test(a.stdout) &&
          same.status === 0 && /0 written, 18 unchanged/.test(same.stdout) && other.status === 1 && /--yes/.test(other.stderr),
        `a=${a.status} same=${same.status} other=${other.status} ${a.stderr.trim().slice(0, 80)}`);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }

  // L2 / untrusted font input: a full font parses, a truncated or CFF font throws FontError, composites resolve.
  {
    const buf = fs.readFileSync(accents);
    const t = parseTtf(buf);
    const errOf = (b) => { try { parseTtf(b); return null; } catch (err) { return err; } };
    const cut = errOf(buf.subarray(0, Math.floor(buf.length / 2)));
    const tiny = errOf(buf.subarray(0, 10));
    const cff = errOf(Buffer.concat([Buffer.from("OTTO"), buf.subarray(4)]));
    assert("Logo TTF Parser: truncated or CFF fonts throw FontError; a full font parses",
      t.unitsPerEm === 2048 && cut instanceof FontError && tiny instanceof FontError && cff instanceof FontError && /CFF/.test(cff.message),
      `upm=${t.unitsPerEm} cut=${cut?.name} tiny=${tiny?.name} cff=${cff?.message}`);
    assert("Logo TTF Parser: composite glyph é resolves to base plus accent contours",
      t.isComposite(0xe9) && t.contourCount(0xe9) > t.contourCount(0x65) && /^M[\d.-]+ [\d.-]+/.test(t.glyph(0xe9)),
      `composite=${t.isComposite(0xe9)} é=${t.contourCount(0xe9)} e=${t.contourCount(0x65)}`);
  }

  // L8: the 16px raster keeps the mark recognisable; a busy mark is rejected.
  {
    const good = markCandidates({ style: "calm", category: "clinic", seed: 3 })[0];
    const g = smallSizeCheck(good.d);
    let busy = "M10 10L90 10L90 90L10 90Z";
    for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) { const a = 18 + x * 18, b = 18 + y * 18; busy += `M${a} ${b}L${a + 4} ${b}L${a + 4} ${b + 4}L${a} ${b + 4}Z`; }
    const dots = Array.from({ length: 5 }, (_, i) => `M${10 + i * 17} 45L${18 + i * 17} 45L${18 + i * 17} 55L${10 + i * 17} 55Z`).join("");
    const b = smallSizeCheck(busy), c = smallSizeCheck(dots);
    assert("Logo Small Size (L8): generated mark passes at 16/32px; tiny holes and 5 shapes fail",
      g.ok && g.at[16].shapes <= 3 && !b.ok && !c.ok && /max 3/.test(c.problems.join(" ")),
      `good=${g.ok} ${good.container}+${good.cue} | busy=${b.problems[0]} | dots=${c.problems.join("; ")}`);
  }

  // L10 + L9 + L4: hygiene lint, the favicon set, and valid PNG/ICO bytes.
  {
    const { files } = await buildLogo({ name: "Northwind", style: "bold", category: "logistics", seed: 9, fonts: fontsOf(accents) });
    const byName = Object.fromEntries(files.map((f) => [f.name, f.data]));
    const svgs = files.filter((f) => f.name.endsWith(".svg"));
    const dirty = svgs.flatMap((f) => lintLogoSvg(f.data));
    const bad = lintLogoSvg(fs.readFileSync(fx("logo/bad-logo.svg"), "utf8"));
    assert("Logo SVG Hygiene (L10): generated SVGs are clean; a <text>/filter/no-title SVG fails",
      svgs.length >= 9 && dirty.length === 0 && ["no viewBox", "no <title>", "live <text> (outline it to paths)", "filter used", "non-uniform scale"].every((p) => bad.includes(p)) && bad.some((p) => /0\.5 grid/.test(p)),
      `generated=${dirty.join(",") || "clean"} | bad=${bad.join(", ")}`);

    const need = ["favicon.ico", "icon.svg", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "head.html", "manifest.icons.json", "mark.svg", "wordmark.svg", "lockup-horizontal.svg", "lockup-stacked.svg", "mark-black.svg", "mark-white.svg", "usage.html"];
    const touch = pngInfo(byName["apple-touch-icon.png"]), mask = pngInfo(byName["icon-maskable-512.png"]), any = pngInfo(byName["icon-512.png"]);
    const ico = byName["favicon.ico"];
    const manifest = JSON.parse(byName["manifest.icons.json"]);
    assert("Logo Favicon Set (L9): every file, 180 opaque, maskable opaque, dark-mode icon.svg, manifest entries",
      need.every((n) => byName[n]) && touch.w === 180 && touch.opaque && mask.w === 512 && mask.opaque && any.w === 512 && !any.opaque &&
        /prefers-color-scheme:dark/.test(byName["icon.svg"]) && manifest.icons.some((i) => i.purpose === "maskable") &&
        ico.readUInt16LE(4) === 2 && ico[6] === 16 && ico[22] === 32,
      `missing=${need.filter((n) => !byName[n]).join(",") || "none"} touch=${touch.w}/${touch.opaque} mask=${mask.opaque} ico=${ico.readUInt16LE(4)}`);

    const px = encodePng(new Uint8Array(4 * 4 * 4).fill(200), 4, 4);
    const info = pngInfo(px);
    const crcOk = zlib.crc32 ? zlib.crc32(px.subarray(12, 12 + 4 + 13)) >>> 0 === px.readUInt32BE(29) : true;
    let badSize = null;
    try { encodePng(new Uint8Array(10), 4, 4); } catch (err) { badSize = err; }
    let notPng = null;
    try { encodeIco([Buffer.alloc(40)]); } catch (err) { notPng = err; }
    assert("Logo PNG/ICO (L4): signature, IHDR, IDAT, CRC valid; wrong sizes and non-PNG input refused",
      info.sig && info.w === 4 && info.rawOk && crcOk && px.subarray(-8, -4).toString("latin1") === "IEND" && badSize && notPng,
      `sig=${info.sig} crc=${crcOk} badSize=${!!badSize} notPng=${!!notPng}`);
  }
}
