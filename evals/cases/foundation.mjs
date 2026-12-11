import fs from "node:fs";
import path from "node:path";

export default async function ({ assert, tmp, run, cli }) {
  const { writeProjectFile, ExistsError, writeTokens, readTokens, designDir } = await import("../../scripts/lib/project.mjs");
  const { formatReceipt } = await import("../../scripts/lib/receipt.mjs");

  const dir = tmp("d27-eval-project-");
  try {
    const f = path.join(designDir(dir), "palette.css");
    const first = writeProjectFile(f, "a{}", {});
    const same = writeProjectFile(f, "a{}", {});
    let refused = null;
    try { writeProjectFile(f, "b{}", {}); } catch (err) { refused = err; }
    const forced = writeProjectFile(f, "b{}", { yes: true });
    assert("Project Write Guard: write, no-op on same data, refuse different data without --yes",
      first === "written" && same === "unchanged" && refused instanceof ExistsError && /--yes/.test(refused.message) &&
        forced === "written" && fs.readFileSync(f, "utf8") === "b{}",
      `first=${first} same=${same} refused=${refused?.name} forced=${forced}`);

    writeTokens(dir, "color", { color: { accent: { $type: "color", $value: "#1746d1" } } }, {});
    writeTokens(dir, "type", { font: { body: { $type: "fontFamily", $value: "Inter" } } }, {});
    const t = readTokens(dir);
    assert("Project Tokens: groups merge from .design27/tokens/*.tokens.json",
      t?.color?.accent?.$value === "#1746d1" && t?.font?.body?.$value === "Inter", JSON.stringify(t).slice(0, 120));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }

  const r = formatReceipt({ made: ["a.css"], checks: ["contrast 12/12"], next: "/design27 type" });
  const r2 = formatReceipt({ made: [], checks: [], next: "x", fetched: ["https://fonts.gstatic.com/x.woff2"] });
  assert("Receipt: exactly 3 lines, plus a fetched line only when something was fetched",
    r.split("\n").length === 3 && r2.split("\n").length === 4 && /fetched/.test(r2), JSON.stringify(r));

  const bad = run(cli, ["paletet"]);
  assert("CLI: unknown verb exits 1 and suggests the nearest command",
    bad.status === 1 && /palette|Run with --help/.test(bad.stderr), bad.stderr.trim().slice(0, 120));
}
