#!/usr/bin/env node
/**
 * Maintainer script (needs the network, run by hand, never at user runtime).
 * Fetches each pinned icon file and licence from cdn.jsdelivr.net (exact versions only), records its SHA-256,
 * and writes data/manifest/icons.json: the noun map per set plus { url: { sha256, bytes, licence } } for fetchPinned.
 * Usage: node scripts/maint/build-icon-manifest.mjs
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sanitizeSvg } from "../lib/svg-sanitize.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const out = path.join(root, "data", "manifest", "icons.json");
const CDN = "https://cdn.jsdelivr.net/npm";

const SETS = {
  lucide: { pkg: "lucide-static", version: "1.89.0", licence: "ISC", grid: 24, kind: "stroke" },
  tabler: { pkg: "@tabler/icons", version: "3.56.0", licence: "MIT", grid: 24, kind: "stroke" },
  phosphor: { pkg: "@phosphor-icons/core", version: "2.1.1", licence: "MIT", grid: 256, kind: "fill" },
};

// noun: [lucide candidates, tabler candidates, phosphor candidates]; the first name that exists wins.
const NOUNS = {
  home: [["house"], ["home"], ["house"]],
  search: [["search"], ["search"], ["magnifying-glass"]],
  close: [["x"], ["x"], ["x"]],
  menu: [["menu"], ["menu-2"], ["list"]],
  print: [["printer"], ["printer"], ["printer"]],
  user: [["user"], ["user"], ["user"]],
  users: [["users"], ["users"], ["users"]],
  settings: [["settings"], ["settings"], ["gear"]],
  mail: [["mail"], ["mail"], ["envelope"]],
  phone: [["phone"], ["phone"], ["phone"]],
  calendar: [["calendar"], ["calendar"], ["calendar"]],
  clock: [["clock"], ["clock"], ["clock"]],
  bell: [["bell"], ["bell"], ["bell"]],
  heart: [["heart"], ["heart"], ["heart"]],
  star: [["star"], ["star"], ["star"]],
  bookmark: [["bookmark"], ["bookmark"], ["bookmark-simple"]],
  share: [["share-2"], ["share"], ["share-network"]],
  download: [["download"], ["download"], ["download-simple"]],
  upload: [["upload"], ["upload"], ["upload-simple"]],
  link: [["link"], ["link"], ["link"]],
  "external-link": [["external-link", "square-arrow-out-up-right"], ["external-link"], ["arrow-square-out"]],
  edit: [["pencil"], ["pencil"], ["pencil-simple"]],
  trash: [["trash-2"], ["trash"], ["trash"]],
  plus: [["plus"], ["plus"], ["plus"]],
  minus: [["minus"], ["minus"], ["minus"]],
  check: [["check"], ["check"], ["check"]],
  info: [["info"], ["info-circle"], ["info"]],
  alert: [["triangle-alert", "alert-triangle"], ["alert-triangle"], ["warning"]],
  help: [["circle-question-mark", "circle-help", "help-circle"], ["help-circle", "help"], ["question"]],
  lock: [["lock"], ["lock"], ["lock"]],
  unlock: [["lock-open", "unlock"], ["lock-open"], ["lock-open"]],
  eye: [["eye"], ["eye"], ["eye"]],
  "eye-off": [["eye-off"], ["eye-off"], ["eye-slash"]],
  filter: [["funnel", "filter"], ["filter"], ["funnel"]],
  sort: [["arrow-down-up"], ["arrows-sort"], ["arrows-down-up"]],
  "arrow-right": [["arrow-right"], ["arrow-right"], ["arrow-right"]],
  "arrow-left": [["arrow-left"], ["arrow-left"], ["arrow-left"]],
  "arrow-up": [["arrow-up"], ["arrow-up"], ["arrow-up"]],
  "arrow-down": [["arrow-down"], ["arrow-down"], ["arrow-down"]],
  "chevron-right": [["chevron-right"], ["chevron-right"], ["caret-right"]],
  "chevron-left": [["chevron-left"], ["chevron-left"], ["caret-left"]],
  "chevron-down": [["chevron-down"], ["chevron-down"], ["caret-down"]],
  "chevron-up": [["chevron-up"], ["chevron-up"], ["caret-up"]],
  cart: [["shopping-cart"], ["shopping-cart"], ["shopping-cart"]],
  "credit-card": [["credit-card"], ["credit-card"], ["credit-card"]],
  "map-pin": [["map-pin"], ["map-pin"], ["map-pin"]],
  globe: [["globe"], ["world"], ["globe"]],
  image: [["image"], ["photo"], ["image"]],
  file: [["file"], ["file"], ["file"]],
  folder: [["folder"], ["folder"], ["folder"]],
  copy: [["copy"], ["copy"], ["copy"]],
  refresh: [["refresh-cw"], ["refresh"], ["arrow-clockwise"]],
  play: [["play"], ["player-play"], ["play"]],
  pause: [["pause"], ["player-pause"], ["pause"]],
  chat: [["message-circle"], ["message-circle"], ["chat-circle"]],
  send: [["send"], ["send"], ["paper-plane-right"]],
  sun: [["sun"], ["sun"], ["sun"]],
  moon: [["moon"], ["moon"], ["moon"]],
  logout: [["log-out"], ["logout"], ["sign-out"]],
  login: [["log-in"], ["login"], ["sign-in"]],
  grid: [["layout-grid"], ["layout-grid"], ["squares-four"]],
  list: [["list"], ["list"], ["list-bullets"]],
  chart: [["chart-column", "bar-chart-3"], ["chart-bar"], ["chart-bar"]],
  camera: [["camera"], ["camera"], ["camera"]],
  video: [["video"], ["video"], ["video-camera"]],
  music: [["music"], ["music"], ["music-note"]],
  cloud: [["cloud"], ["cloud"], ["cloud"]],
  code: [["code"], ["code"], ["code"]],
  terminal: [["terminal"], ["terminal"], ["terminal"]],
  gift: [["gift"], ["gift"], ["gift"]],
  tag: [["tag"], ["tag"], ["tag"]],
  zap: [["zap"], ["bolt"], ["lightning"]],
  shield: [["shield"], ["shield"], ["shield"]],
};

// File paths inside each package, per variant. Phosphor weight folders replace stroke-width (research I12).
const VARIANTS = {
  lucide: { line: (n) => `icons/${n}.svg` },
  tabler: { line: (n) => `icons/outline/${n}.svg`, filled: (n) => `icons/filled/${n}.svg` },
  phosphor: {
    light: (n) => `assets/light/${n}-light.svg`, regular: (n) => `assets/regular/${n}.svg`,
    bold: (n) => `assets/bold/${n}-bold.svg`, filled: (n) => `assets/fill/${n}-fill.svg`,
  },
};

const files = {};
async function get(url) {
  if (!/^https:\/\/cdn\.jsdelivr\.net\/npm\/[@\w./-]+@\d+\.\d+\.\d+\//.test(url)) throw new Error(`Unpinned or off-allowlist URL: ${url}`);
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { redirect: "error" }).catch((e) => ({ ok: false, status: 0, err: e }));
    if (res.status === 404) return null;
    if (res.ok) return Buffer.from(await res.arrayBuffer());
  }
  throw new Error(`Fetch failed: ${url}`);
}
const record = (url, buf, licence) => {
  files[url] = { sha256: crypto.createHash("sha256").update(buf).digest("hex"), bytes: buf.length, licence };
};

async function pool(jobs, size = 8) {
  const results = [];
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < jobs.length) { const k = next++; results[k] = await jobs[k](); }
  }));
  return results;
}

const sets = {};
for (const [key, set] of Object.entries(SETS)) {
  const base = `${CDN}/${set.pkg}@${set.version}`;
  const licUrl = `${base}/LICENSE`;
  const lic = await get(licUrl);
  if (!lic) throw new Error(`No LICENSE for ${set.pkg}`);
  record(licUrl, lic, set.licence);
  const idx = Object.keys(SETS).indexOf(key);
  const nouns = {};
  const jobs = Object.entries(NOUNS).map(([noun, cands]) => async () => {
    for (const name of cands[idx]) {
      const found = {};
      for (const [variant, at] of Object.entries(VARIANTS[key])) {
        const url = `${base}/${at(name)}`;
        const buf = await get(url);
        if (!buf) continue;
        sanitizeSvg(buf.toString("utf8")); // a file our sanitiser rejects must not enter the manifest
        record(url, buf, set.licence);
        found[variant] = at(name);
      }
      if (Object.keys(found).length) { nouns[noun] = found; return; }
    }
    console.error(`missing in ${key}: ${noun}`);
  });
  await pool(jobs);
  sets[key] = { ...set, base, license: "LICENSE", nouns: Object.fromEntries(Object.keys(NOUNS).filter((n) => nouns[n]).map((n) => [n, nouns[n]])) };
  console.log(`${key}: ${Object.keys(nouns).length}/${Object.keys(NOUNS).length} nouns`);
}

const sorted = Object.fromEntries(Object.keys(files).sort().map((k) => [k, files[k]]));
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ kind: "icons", generated: new Date().toISOString().slice(0, 10), sets, files: sorted }, null, 1) + "\n");
console.log(`wrote ${path.relative(root, out)}: ${Object.keys(sorted).length} files`);
