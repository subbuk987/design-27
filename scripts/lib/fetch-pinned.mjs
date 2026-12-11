/**
 * Design 27 — pinned asset fetch. Only allowlisted hosts, only URLs listed in data/manifest/*.json,
 * every byte checked against the shipped SHA-256, cached content-addressed, and --offline never touches the network.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { writeFileSafe } from "./safe-io.mjs";

const manifestDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../data/manifest");
export const ALLOWED_HOSTS = new Set(["fonts.googleapis.com", "fonts.gstatic.com", "cdn.jsdelivr.net"]);
const MAX_BYTES = 8 * 1024 * 1024;

/** Every URL fetched from the network in this process (cache hits are not listed). Use it for the receipt. */
export const fetchLog = [];

export class PinError extends Error {
  constructor(message, url) { super(message); this.name = "PinError"; this.url = url; }
}
export class OfflineError extends Error {
  constructor(url) {
    super(`--offline: ${url} is not in the cache. Run once without --offline to fetch it.`);
    this.name = "OfflineError";
    this.url = url;
  }
}

let pins = null;
/** URL -> { sha256, bytes, licence, ... } from every data/manifest/*.json (shape: { files: { <url>: {...} } }). */
export function loadPins() {
  if (pins) return pins;
  pins = new Map();
  for (const f of fs.readdirSync(manifestDir).filter((n) => n.endsWith(".json")).sort()) {
    const files = JSON.parse(fs.readFileSync(path.join(manifestDir, f), "utf8")).files || {};
    for (const [url, meta] of Object.entries(files)) {
      if (!/^[0-9a-f]{64}$/.test(meta?.sha256 || "")) continue;
      if (pins.has(url) && pins.get(url).sha256 !== meta.sha256) throw new PinError(`two manifests pin ${url} to different hashes`, url);
      pins.set(url, meta);
    }
  }
  return pins;
}

export function defaultCacheDir() {
  const base = process.env.XDG_CACHE_HOME || path.join(os.homedir(), ".cache");
  return path.join(base, "design-27", "assets");
}

const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex");

/** Fetch a pinned asset. Resolves to the verified bytes; throws PinError or OfflineError. */
export async function fetchPinned(url, { offline = false, cacheDir = defaultCacheDir() } = {}) {
  let u;
  try { u = new URL(url); } catch { throw new PinError(`not a URL: ${url}`, url); }
  if (u.protocol !== "https:" || !ALLOWED_HOSTS.has(u.hostname)) throw new PinError(`not allowed: ${u.protocol}//${u.hostname} (https to ${[...ALLOWED_HOSTS].join(", ")} only)`, url);
  const pin = loadPins().get(url);
  if (!pin) throw new PinError(`not pinned in data/manifest: ${url}`, url);

  // Content-addressed by the expected hash, so a cached file can never stand in for another URL.
  const cached = path.join(cacheDir, pin.sha256);
  if (fs.existsSync(cached)) {
    const buf = fs.readFileSync(cached);
    if (sha256(buf) === pin.sha256) return buf;
    fs.rmSync(cached, { force: true });
  }
  if (offline) throw new OfflineError(url);

  let res;
  try {
    res = await fetch(url, { redirect: "error" });
  } catch (err) {
    throw new PinError(`network error for ${url}: ${err.cause?.code || err.message}`, url);
  }
  if (!res.ok) throw new PinError(`HTTP ${res.status} for ${url}`, url);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_BYTES) throw new PinError(`${url} is larger than ${MAX_BYTES} bytes`, url);
  const got = sha256(buf);
  if (got !== pin.sha256) throw new PinError(`SHA-256 mismatch for ${url}: manifest ${pin.sha256}, got ${got}. Refusing the file.`, url);
  fs.mkdirSync(cacheDir, { recursive: true, mode: 0o700 });
  writeFileSafe(cached, buf);
  fetchLog.push(url);
  return buf;
}

/** Merge used assets into <designDir>/assets.lock.json ({ url: { sha256, bytes, licence } }). Design 27 owns this file. */
export function recordLock(dir, urls) {
  const file = path.join(dir, "assets.lock.json");
  let lock = {};
  try { lock = JSON.parse(fs.readFileSync(file, "utf8")); } catch { /* new lock */ }
  for (const url of urls) {
    const { sha256: h, bytes, licence } = loadPins().get(url) || {};
    if (lock[url] && lock[url].sha256 !== h) throw new PinError(`assets.lock.json pins ${url} to another hash`, url);
    lock[url] = { sha256: h, bytes, licence };
  }
  fs.mkdirSync(dir, { recursive: true });
  writeFileSafe(file, JSON.stringify(lock, null, 2) + "\n");
  return file;
}
