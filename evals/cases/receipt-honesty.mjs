import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

// A cache hit is not a fetch: the receipt's "fetched:" line must only appear when bytes came over the network.
export default async function ({ assert, tmp, run, cli, fx }) {
  const cache = tmp("d27-eval-cache-");
  const proj = tmp("d27-eval-honest-");
  try {
    const assets = path.join(cache, "design-27", "assets");
    fs.mkdirSync(assets, { recursive: true });
    for (const f of ["fonts/figtree-700.ttf", "fonts/figtree-latin-400-700.woff2"]) {
      const buf = fs.readFileSync(fx(f));
      fs.writeFileSync(path.join(assets, crypto.createHash("sha256").update(buf).digest("hex")), buf);
    }
    const env = { ...process.env, XDG_CACHE_HOME: cache };
    const type = run(cli, ["type", "--offline", "--keep", "Figtree", "--seed", "1"], { cwd: proj, env });
    const logo = run(cli, ["logo", "Kiln", "--offline", "--seed", "1"], { cwd: proj, env });
    let lock = {};
    try { lock = JSON.parse(fs.readFileSync(path.join(proj, ".design27", "assets.lock.json"), "utf8")); } catch { /* missing */ }
    const ttfLocked = Object.keys(lock).some((u) => /figtree/.test(u) && u.endsWith(".ttf"));
    assert("Receipt Honesty: offline type + logo from cache print no 'fetched:' line, and the used TTF is in assets.lock.json",
      type.status === 0 && logo.status === 0 && !/fetched:/.test(type.stdout) && !/fetched:/.test(logo.stdout) && ttfLocked,
      `ttfLocked=${ttfLocked} | type exit ${type.status} | logo exit ${logo.status} | ${(logo.stdout.match(/fetched:.*$/m) || ["no fetched line"])[0].slice(0, 100)} ${logo.stderr.slice(0, 120)}`);
  } finally {
    fs.rmSync(cache, { recursive: true, force: true });
    fs.rmSync(proj, { recursive: true, force: true });
  }
}
