/**
 * Design 27 — hostile-input I/O helpers: symlink-safe writes and a jailed loopback file server for --render.
 */
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

/**
 * Write via temp file + rename. rename() replaces a symlink entry itself instead of writing through it,
 * so a planted `brief.json -> ~/.bashrc` link cannot redirect the write.
 */
export function writeFileSafe(file, data, mode = 0o644) {
  const target = path.resolve(file);
  const tmp = `${target}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  fs.writeFileSync(tmp, data, { flag: "wx", mode });
  try {
    fs.renameSync(tmp, target);
  } catch (err) {
    fs.rmSync(tmp, { force: true });
    throw err;
  }
}

const MIME = {
  ".html": "text/html; charset=utf-8", ".htm": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".avif": "image/avif", ".gif": "image/gif", ".ico": "image/x-icon", ".woff": "font/woff", ".woff2": "font/woff2",
  ".ttf": "font/ttf", ".otf": "font/otf", ".mp4": "video/mp4", ".webm": "video/webm", ".mp3": "audio/mpeg", ".wav": "audio/wav",
};

// A page asset above this size is refused, so a giant file cannot stall the render or fill memory.
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

/** Map of real parent folder -> files in it. Each folder gets its own jailed server. */
export function groupByFolder(files) {
  const groups = new Map();
  for (const f of files) {
    const dir = path.dirname(fs.realpathSync(f));
    if (!groups.has(dir)) groups.set(dir, []);
    groups.get(dir).push(f);
  }
  return groups;
}

/** Throw unless rootDir is a safe jail: not $HOME, not /, and inside process.cwd(). */
export function assertSafeRoot(rootDir) {
  const real = fs.realpathSync(rootDir);
  const cwd = fs.realpathSync(process.cwd());
  const reason =
    real === path.parse(real).root ? "it is the filesystem root" :
    real === fs.realpathSync(os.homedir()) ? "it is your home folder" :
    real !== cwd && !real.startsWith(cwd + path.sep) ? `it is not inside the current folder (${cwd})` : null;
  if (reason) throw new Error(`Refusing to serve ${real}: ${reason}. Run the check from a folder that contains the page.`);
  return real;
}

/**
 * Serve `rootDir` on 127.0.0.1:<random port> (loopback only). Pages loaded over http cannot frame file:// URLs, and every
 * request is realpath-checked to stay inside rootDir; dotfiles (.env, .ssh, .git) are never served.
 */
export async function serveDirectory(rootDir) {
  const realRoot = assertSafeRoot(rootDir);
  const server = http.createServer((req, res) => {
    const deny = (code) => { res.writeHead(code); res.end(); };
    if (req.method !== "GET" && req.method !== "HEAD") return deny(405);
    let rel;
    try {
      rel = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
    } catch {
      return deny(400);
    }
    if (rel.split("/").some((seg) => seg.startsWith("."))) return deny(403);
    let real;
    try {
      real = fs.realpathSync(path.join(realRoot, rel));
    } catch {
      return deny(404);
    }
    if (real !== realRoot && !real.startsWith(realRoot + path.sep)) return deny(403);
    let stat;
    try { stat = fs.statSync(real); } catch { return deny(404); }
    if (!stat.isFile()) return deny(404);
    if (stat.size > MAX_FILE_BYTES) return deny(413);
    res.writeHead(200, {
      "content-type": MIME[path.extname(real).toLowerCase()] || "application/octet-stream",
      "content-length": stat.size,
      // Second egress lock after CDP blocking: the page may only talk back to this jailed origin.
      // default-src also covers service-worker importScripts and IP-literal hosts, which CDP Fetch on the page target misses.
      "content-security-policy": "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:; style-src 'self' 'unsafe-inline' data: blob:; connect-src 'self'; frame-src 'self'; worker-src 'self'",
    });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(real).pipe(res);
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const origin = `http://127.0.0.1:${server.address().port}`;
  return {
    origin,
    urlFor: (file) => origin + "/" + path.relative(realRoot, fs.realpathSync(file)).split(path.sep).map(encodeURIComponent).join("/"),
    close: () => new Promise((resolve) => { server.closeAllConnections?.(); server.close(() => resolve()); }),
  };
}
