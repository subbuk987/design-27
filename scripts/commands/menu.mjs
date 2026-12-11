/**
 * Design 27 no-argument menu: up to 3 picks from the project's state, then the 4 families. Never runs anything.
 */
import fs from "node:fs";
import path from "node:path";
import { designDir, readTokens } from "../lib/project.mjs";
import { listCommands, FAMILIES } from "../lib/router.mjs";

export const meta = {
  verb: "menu",
  family: "show",
  summary: "Show the next steps for this project and every command.",
  aliases: ["help", "commands", "what can you do", "options", "start"],
};

/** At most 3 { verb, reason } picks from what exists in .design27/. */
export function statePicks(cwd = process.cwd()) {
  const dir = designDir(cwd);
  const has = (rel) => fs.existsSync(path.join(dir, rel));
  let tokens = {};
  try { tokens = readTokens(cwd); } catch { /* broken token file: treat as none, doctor reports it */ }
  const picks = [];
  if (!has("brief.json")) picks.push({ verb: "brief", reason: "no brief yet; it sets job, audience, tone and category" });
  if (!tokens.color) picks.push({ verb: "palette", reason: "no colour tokens yet" });
  if (!tokens.font && !tokens.typography && !tokens.type) picks.push({ verb: "type", reason: "no type tokens yet" });
  if (picks.length < 3 && !has("logo")) picks.push({ verb: "logo", reason: "no logo files yet" });
  if (picks.length < 3) picks.push({ verb: "page", reason: "tokens are ready; compose the page" });
  if (picks.length < 3) picks.push({ verb: "check", reason: "prove the page with a receipt" });
  return picks.slice(0, 3);
}

export function renderMenu(cwd = process.cwd()) {
  const commands = listCommands();
  const picks = statePicks(cwd);
  const label = { make: "Make", refine: "Refine", system: "System", show: "Show" };
  const lines = ["Design27", "", "Next"];
  picks.forEach((p, i) => lines.push(`  ${i + 1}  ${p.verb.padEnd(10)}${p.reason}`));
  lines.push("");
  for (const f of FAMILIES) {
    const verbs = commands.filter((c) => c.family === f).map((c) => c.verb).slice(0, 9);
    lines.push(`${label[f].padEnd(8)} ${verbs.join("  ")}${f === "refine" ? "  [target]" : ""}`);
  }
  lines.push("", 'Type a number, a command, or say what you want ("make the hero louder").');
  return lines.join("\n");
}

export async function run() {
  console.log(renderMenu(process.cwd()));
  return 0;
}
