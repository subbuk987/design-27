/**
 * Design 27 — the user's project folder: where commands write, and the guard that stops them overwriting user files.
 */
import fs from "node:fs";
import path from "node:path";
import { writeFileSafe } from "./safe-io.mjs";

export class ExistsError extends Error {
  constructor(file) {
    super(`${file} already exists with different content. Re-run with --yes to replace it.`);
    this.name = "ExistsError";
    this.file = file;
  }
}

export class ScopeError extends Error {
  constructor(target, cwd) {
    super(`Refusing to write ${target}: it is outside the project folder (${cwd}). Use a path inside it.`);
    this.name = "ScopeError";
  }
}

/** Resolve a user-given output path; throw ScopeError if it (or a symlinked parent) escapes cwd. */
export function projectPath(target, cwd = process.cwd()) {
  const root = fs.realpathSync(path.resolve(cwd));
  const abs = path.resolve(root, target);
  let probe = abs;
  while (!fs.existsSync(probe)) probe = path.dirname(probe);
  const real = path.join(fs.realpathSync(probe), path.relative(probe, abs));
  const rel = path.relative(root, real);
  if (rel.startsWith("..") || path.isAbsolute(rel)) throw new ScopeError(target, root);
  return abs;
}

/** Folder for everything Design 27 generates in a project. */
export function designDir(cwd = process.cwd()) {
  return path.join(path.resolve(cwd), ".design27");
}

/** Write a project file. Same content is a no-op; different content needs { yes: true }. */
export function writeProjectFile(file, data, { yes = false } = {}) {
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(String(data));
  if (fs.existsSync(file)) {
    if (fs.readFileSync(file).equals(buf)) return "unchanged";
    if (!yes) throw new ExistsError(file);
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeFileSafe(file, buf);
  return "written";
}

const tokensDir = (cwd) => path.join(designDir(cwd), "tokens");

/** Write one DTCG token group to .design27/tokens/<group>.tokens.json. */
export function writeTokens(cwd, group, obj, opts = {}) {
  if (!/^[a-z][a-z0-9-]*$/.test(group)) throw new Error(`Bad token group name: ${group}`);
  return writeProjectFile(path.join(tokensDir(cwd), `${group}.tokens.json`), JSON.stringify(obj, null, 2) + "\n", opts);
}

/** Merge every .design27/tokens/*.tokens.json (top-level keys; later files win on a clash). */
export function readTokens(cwd = process.cwd()) {
  const dir = tokensDir(cwd);
  if (!fs.existsSync(dir)) return {};
  const out = {};
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith(".tokens.json")).sort()) {
    Object.assign(out, JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
  }
  return out;
}
