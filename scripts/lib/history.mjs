/**
 * Design 27 build history: the surface genome of the last 5 builds in .design27/history.json.
 * A new build must differ from each of them in at least 2 genes (research A16).
 */
import fs from "node:fs";
import path from "node:path";
import { designDir } from "./project.mjs";
import { writeFileSafe } from "./safe-io.mjs";

export const HISTORY_SIZE = 5;
export const MIN_GENES_DIFFERING = 2;

const historyFile = (cwd) => path.join(designDir(cwd), "history.json");

/** Last builds, oldest first. A missing or broken file reads as empty, never a crash. */
export function readHistory(cwd = process.cwd()) {
  try {
    const data = JSON.parse(fs.readFileSync(historyFile(cwd), "utf8"));
    const builds = Array.isArray(data?.builds) ? data.builds : [];
    return builds.filter((b) => b && typeof b.genome === "object" && b.genome !== null && !Array.isArray(b.genome)).slice(-HISTORY_SIZE);
  } catch {
    return [];
  }
}

const differing = (a, b) => {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let n = 0;
  for (const k of keys) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) n++;
  return n;
};

/** genesDiffering = the fewest genes that differ from any of the last builds; ok when >= 2 or there is no history. */
export function genomeDistance(cwd, genome) {
  const builds = readHistory(cwd);
  const genesDiffering = builds.length ? Math.min(...builds.map((b) => differing(genome, b.genome))) : Object.keys(genome).length;
  return { genesDiffering, lastN: builds.length, ok: builds.length === 0 || genesDiffering >= MIN_GENES_DIFFERING };
}

/** Append a genome and keep only the last 5. history.json is Design 27's own log, so it is rewritten without --yes. */
export function recordGenome(cwd, genome) {
  if (!genome || typeof genome !== "object" || Array.isArray(genome)) throw new TypeError("genome must be an object of genes");
  const builds = [...readHistory(cwd), { at: new Date().toISOString(), genome }].slice(-HISTORY_SIZE);
  fs.mkdirSync(designDir(cwd), { recursive: true });
  writeFileSafe(historyFile(cwd), JSON.stringify({ builds }, null, 2) + "\n");
  return builds.length;
}
