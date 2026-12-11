import fs from "node:fs";
import path from "node:path";

// Blind naming gate: a figure ships only if 2 of 3 blind viewers named the object (evals/fixtures/figures/naming.json).
export default async function ({ assert, fx, root, safeJson }) {
  const catalog = path.join(root, "figures", "catalog");
  const names = fs.readdirSync(catalog).filter((f) => f.endsWith(".js")).map((f) => f.slice(0, -3));
  const record = safeJson(fs.readFileSync(fx("figures/naming.json"), "utf8"))?.figures || {};
  const passed = (r) => !!(r?.round1?.pass || r?.round2?.pass);

  const unnamed = names.filter((n) => !passed(record[n]));
  assert("Figure Naming: every catalogue figure passed blind naming (>= 2 of 3, round 1 or 2)",
    names.length > 0 && unnamed.length === 0, unnamed.length ? `no pass: ${unnamed.join(", ")}` : `${names.length} figures`);

  const stale = Object.keys(record).filter((n) => passed(record[n]) && !names.includes(n));
  assert("Figure Naming: naming.json lists no pass for a figure that is not in the catalogue",
    Object.keys(record).length > 0 && stale.length === 0, stale.length ? `stale: ${stale.join(", ")}` : "");
}
