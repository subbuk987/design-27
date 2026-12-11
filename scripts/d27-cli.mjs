#!/usr/bin/env node
/**
 * Design 27 CLI: the 23 verbs plus hook and eval. No arguments prints the menu. Zero dependencies.
 * Usage: node scripts/d27-cli.mjs <command> [args...]
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

import { VERSION } from "./lib/version.mjs";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const [cmd, ...rest] = process.argv.slice(2);

const SPAWN_ROUTES = Object.freeze({
  eval: path.join(root, "evals", "run-eval.mjs"),
});

if (!cmd) {
  const { run } = await import("./commands/menu.mjs");
  process.exitCode = await run([]);
} else if (cmd === "--help" || cmd === "-h") {
  console.log(`Design 27 CLI v${VERSION}: the web design skill that checks its own work\n`);
  console.log("Commands:");
  console.log("  check <path> [--quick|--full]  Check web pages; ends with a receipt (PASS, PASS-UNVERIFIED or FAIL)");
  console.log("  doctor                         Show Node and Chrome render support");
  console.log("  brief --job .. --category ..   Deal a world and write .design27/brief.json (v5 flags still work)");
  console.log("  hook --event=post-edit|stop    Edit-time hook: quick rules after each edit, full rules on stop");
  console.log("  hook --print                   Print a settings.json hooks snippet (writes nothing)");
  console.log("  eval                           Run the eval suite");
  const { listCommands } = await import("./lib/router.mjs");
  console.log("\nAll verbs:");
  for (const c of listCommands()) console.log(`  ${c.family.padEnd(7)} ${c.verb.padEnd(9)} ${c.summary}`);
  process.exit(0);
} else if (cmd === "check") {
  const { runCheck } = await import("./d27-check.mjs");
  process.exitCode = await runCheck(rest);
} else if (cmd === "doctor") {
  const { runCheck } = await import("./d27-check.mjs");
  process.exitCode = await runCheck(["--doctor", ...rest.filter((a) => a !== "--json")]);
} else if (cmd === "hook") {
  const { runHook } = await import("./d27-hook.mjs");
  process.exitCode = await runHook(rest);
} else if (Object.hasOwn(SPAWN_ROUTES, cmd)) {
  const res = spawnSync(process.execPath, [SPAWN_ROUTES[cmd], ...rest], { stdio: "inherit" });
  process.exitCode = res.status ?? 0;
} else if (/^[a-z][a-z-]{0,31}$/.test(cmd) && fs.existsSync(path.join(__dirname, "commands", `${cmd}.mjs`))) {
  const { run } = await import(pathToFileURL(path.join(__dirname, "commands", `${cmd}.mjs`)).href);
  try {
    process.exitCode = await run(rest);
  } catch (err) {
    if (!["ScopeError", "ExistsError", "PinError", "OfflineError"].includes(err?.name)) throw err;
    console.error(`Design 27 ${cmd}: ${err.message}`);
    process.exitCode = 1;
  }
} else {
  const { routeWords } = await import("./lib/router.mjs");
  const near = nearestVerb(cmd);
  const routed = routeWords([cmd, ...rest].join(" "));
  const picks = [...new Set([...(routed.confidence >= 0.6 ? [routed.verb] : []), ...(near ? [near] : []), ...routed.suggestions])].slice(0, 3);
  console.error(`"${String(cmd).slice(0, 40)}" is not a command. Did you mean: ${picks.join(", ")}? Run with --help for the commands.`);
  process.exitCode = 1;
}

function nearestVerb(word) {
  const listed = (dir, ext) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(ext)).map((f) => f.slice(0, -ext.length)) : []);
  const verbs = new Set(["check", "doctor", "brief", "hook", "eval", ...listed(path.join(__dirname, "commands"), ".mjs"), ...listed(path.join(root, "commands"), ".md")]);
  let best = null, dist = 3;
  for (const v of verbs) {
    const d = editDistance(String(word), v);
    if (d < dist) { dist = d; best = v; }
  }
  return best;
}

function editDistance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}
