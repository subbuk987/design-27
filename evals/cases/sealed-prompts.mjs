import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

// The sealed benchmark prompts live outside the repo; the repo pins their hash and must never contain their text.
export default async function ({ assert, root }) {
  const pin = fs.readFileSync(path.join(root, "evals", "showcase", "SEALED.sha256"), "utf8");
  const hash = /^([0-9a-f]{64})\s+sealed\.json\s*$/m.exec(pin)?.[1];
  const sealedFile = path.join(root, "..", ".arena", "prompts", "sealed.json");
  if (!fs.existsSync(sealedFile)) return assert("Sealed Prompts: hash is pinned (sealed file not on this machine)", Boolean(hash), hash || "no hash line");
  const buf = fs.readFileSync(sealedFile);
  const prompts = JSON.parse(buf).prompts.map((p) => p.prompt);
  const leaks = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name === ".git" || e.name === "node_modules") continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(md|json|mjs|js|html|txt)$/.test(e.name)) {
        const t = fs.readFileSync(p, "utf8");
        for (const s of prompts) if (s.length > 30 && t.includes(s.slice(0, 60))) leaks.push(path.relative(root, p));
      }
    }
  };
  walk(root);
  assert("Sealed Prompts: SEALED.sha256 matches the sealed set, and no sealed prompt text is in the repo",
    hash === crypto.createHash("sha256").update(buf).digest("hex") && leaks.length === 0, `hash ok=${Boolean(hash)} leaks=[${[...new Set(leaks)]}]`);
}
