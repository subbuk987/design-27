/**
 * Design 27 — Zero-NPM-Dependency Headless Chrome CDP Client
 * Uses Chrome's native `--remote-debugging-pipe` (stdio fd 3/4). Pages load from a jailed one-port
 * 127.0.0.1 server (safe-io.mjs), never file://; every other request is blocked (`--host-resolver-rules`
 * + CDP `Fetch.enable`), no `--allow-file-access-from-files`,
 * fail-closed sandboxing, and 16x16 pixel cutout audits.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { writeFileSafe, serveDirectory, groupByFolder } from "./safe-io.mjs";
import { spawn, spawnSync } from "node:child_process";
import { analyzeCutoutBitmap } from "./pixel-audit.mjs";
import { decodePng } from "./png-decode.mjs";

const DEFAULT_TIMEOUT_MS = 15000;
// Hard cap per page x viewport, so an infinite-loop page cannot hang the check or the hook.
const PAGE_TIMEOUT_MS = 30000;

function withDeadline(promise, ms, label) {
  let timer;
  const deadline = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms); });
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}
const ALLOWED_EXTRA_FLAG_RE = /^--(?:no-sandbox|window-size=\d+,\d+)$/;

export function findChromeBinary() {
  // D27_CHROME pins one binary (and nothing else): a missing path means "no render", never a silent fallback.
  if (process.env.D27_CHROME) return fs.existsSync(process.env.D27_CHROME) ? process.env.D27_CHROME : null;
  const candidates = [];
  if (process.env.CHROME_PATH) candidates.push(process.env.CHROME_PATH);
  candidates.push(
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  );
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  for (const bin of ["google-chrome", "chromium", "chromium-browser", "msedge"]) {
    const res = spawnSync("which", [bin], { encoding: "utf8" });
    if (!res.error && res.status === 0) {
      const found = (res.stdout || "").trim().split(/\r?\n/)[0];
      if (found && fs.existsSync(found)) return found;
    }
  }
  return null;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function terminateChrome(proc, tmpUserDataDir) {
  if (proc && proc.exitCode === null && proc.signalCode === null) {
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, 1000);
      proc.once("exit", () => {
        clearTimeout(timer);
        resolve();
      });
      try {
        proc.kill("SIGKILL");
      } catch {
        clearTimeout(timer);
        resolve();
      }
    });
  }
  await sleep(60);
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      fs.rmSync(tmpUserDataDir, { recursive: true, force: true });
      break;
    } catch {
      await sleep(100);
    }
  }
}

async function spawnPipeSessionOnce(binaryPath, extraFlags, timeoutMs = DEFAULT_TIMEOUT_MS, allowedOrigin = null) {
  const safeExtraFlags = (extraFlags || []).filter((f) => typeof f === "string" && ALLOWED_EXTRA_FLAG_RE.test(f));
  const tmpUserDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "d27-chrome-"));
  const chromeArgs = [
    "--headless=new",
    "--use-mock-keychain", // macOS: a fresh profile otherwise pops a "keychain cannot be found" dialog on every launch
    "--password-store=basic",
    ...safeExtraFlags,
    "--remote-debugging-pipe",
    `--user-data-dir=${tmpUserDataDir}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--disable-background-networking",
    "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
    "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
    "about:blank",
  ];

  const proc = spawn(binaryPath, chromeArgs, {
    env: { ...process.env, HOME: tmpUserDataDir },
    stdio: ["ignore", "pipe", "pipe", "pipe", "pipe"],
  });

  const pipeWrite = proc.stdio[3];
  const pipeRead = proc.stdio[4];
  let stderrBuf = "";
  proc.stderr.setEncoding("utf8");
  proc.stderr.on("data", (c) => {
    if (stderrBuf.length < 2000) stderrBuf += c;
  });

  let nextId = 1;
  let rxBuffer = "";
  let closed = false;
  const pending = new Map();
  const listeners = new Map();

  const rejectAllPending = (reason) => {
    closed = true;
    for (const [id, entry] of pending.entries()) {
      clearTimeout(entry.timer);
      entry.reject(new Error(reason));
      pending.delete(id);
    }
  };

  proc.once("error", (err) => rejectAllPending(`Chrome process error: ${err.message}`));
  proc.once("exit", (code, sig) => rejectAllPending(`Chrome exited (code=${code}, signal=${sig}): ${stderrBuf.slice(0, 240)}`));
  pipeWrite.on("error", () => { /* handled on exit */ });
  pipeRead.on("error", () => { /* handled on exit */ });

  pipeRead.setEncoding("utf8");
  pipeRead.on("data", (chunk) => {
    rxBuffer += chunk;
    let nulIdx;
    while ((nulIdx = rxBuffer.indexOf("\0")) !== -1) {
      const raw = rxBuffer.slice(0, nulIdx);
      rxBuffer = rxBuffer.slice(nulIdx + 1);
      if (!raw) continue;
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        continue;
      }
      if (msg.id !== undefined) {
        const entry = pending.get(msg.id);
        if (!entry) continue;
        pending.delete(msg.id);
        clearTimeout(entry.timer);
        if (msg.error) {
          entry.reject(new Error(`CDP ${entry.method} error: ${msg.error.message || JSON.stringify(msg.error)}`));
        } else {
          entry.resolve(msg.result || {});
        }
        continue;
      }
      if (msg.method) {
        const set = listeners.get(msg.method);
        if (set) {
          for (const fn of [...set]) {
            try { fn(msg.params || {}, msg.sessionId || null); } catch { /* ignore */ }
          }
        }
      }
    }
  });

  function sendRaw(method, params = {}, sessionId = null, opTimeoutMs = timeoutMs) {
    return new Promise((resolve, reject) => {
      if (closed || !pipeWrite.writable) {
        reject(new Error(`CDP pipe closed before ${method}: ${stderrBuf.slice(0, 200)}`));
        return;
      }
      const id = nextId++;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`CDP ${method} timed out after ${opTimeoutMs}ms`));
      }, opTimeoutMs);
      pending.set(id, { method, resolve, reject, timer });
      const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
      pipeWrite.write(JSON.stringify(payload) + "\0");
    });
  }

  try {
    const created = await sendRaw("Target.createTarget", { url: "about:blank" }, null, timeoutMs);
    const attached = await sendRaw(
      "Target.attachToTarget",
      { targetId: created.targetId, flatten: true },
      null,
      timeoutMs,
    );
    const sessionId = attached.sessionId;

    const send = (method, params = {}, opTimeoutMs = timeoutMs) =>
      sendRaw(method, params, sessionId, opTimeoutMs);

    const on = (method, fn) => {
      if (!listeners.has(method)) listeners.set(method, new Set());
      const wrapped = (params, msgSessionId) => {
        if (!msgSessionId || msgSessionId === sessionId) fn(params);
      };
      listeners.get(method).add(wrapped);
      return () => listeners.get(method)?.delete(wrapped);
    };

    const onceEvent = (method, opTimeoutMs = timeoutMs) =>
      new Promise((resolve, reject) => {
        let off = () => {};
        const timer = setTimeout(() => {
          off();
          reject(new Error(`Timed out waiting for CDP event ${method} (${opTimeoutMs}ms)`));
        }, opTimeoutMs);
        off = on(method, (params) => {
          clearTimeout(timer);
          off();
          resolve(params);
        });
      });

    await send("Page.enable", {}, timeoutMs);
    await send("Runtime.enable", {}, timeoutMs);
    // WebRTC/WebTransport can reach the network around Fetch interception: remove them before page code runs.
    await send("Page.addScriptToEvaluateOnNewDocument", {
      source: "for (const k of ['RTCPeerConnection','webkitRTCPeerConnection','RTCDataChannel','WebTransport']) { try { delete globalThis[k]; } catch {} }",
      runImmediately: true,
    }, timeoutMs);

    try {
      await send("Fetch.enable", { patterns: [{ urlPattern: "http://*" }, { urlPattern: "https://*" }] }, timeoutMs);
      on("Fetch.requestPaused", (params) => {
        const url = params?.request?.url || "";
        // Only the jailed page server may answer; other loopback ports (dev servers, Jupyter, admin APIs) stay unreachable.
        if (allowedOrigin && url.startsWith(`${allowedOrigin}/`)) {
          send("Fetch.continueRequest", { requestId: params.requestId }, 2000).catch(() => {});
        } else {
          send("Fetch.failRequest", { requestId: params.requestId, errorReason: "BlockedByClient" }, 2000).catch(() => {});
        }
      });
    } catch { /* Fetch domain unavailable on older builds; --host-resolver-rules still blocks DNS */ }

    // Fetch.enable only pauses http(s); WebSocket upgrades need their own block.
    try {
      await send("Network.enable", {}, timeoutMs);
      await send("Network.setBlockedURLs", { urls: ["ws://*", "wss://*"] }, timeoutMs);
    } catch { /* older builds: the CSP connect-src 'self' header from serveDirectory still applies */ }

    return { proc, tmpUserDataDir, send, on, onceEvent };
  } catch (err) {
    await terminateChrome(proc, tmpUserDataDir);
    throw err;
  }
}

async function withCdpSession(fn, timeoutMs = DEFAULT_TIMEOUT_MS, { unsafeNoSandbox = false, serveRoot } = {}) {
  const binary = findChromeBinary();
  if (!binary) {
    throw new Error("Chrome/Chromium binary not found on PATH or standard macOS/Linux paths.");
  }
  const extraFlags = unsafeNoSandbox || process.env.D27_UNSAFE_NO_SANDBOX === "1" ? ["--no-sandbox"] : [];
  // Pages load over a jailed http://127.0.0.1 server, never file://: a file:// page can iframe ~/.ssh into a snapshot.
  const server = await serveDirectory(serveRoot);
  let session;
  try {
    session = await spawnPipeSessionOnce(binary, extraFlags, timeoutMs, server.origin);
    return await fn({ ...session, urlFor: server.urlFor });
  } finally {
    if (session) await terminateChrome(session.proc, session.tmpUserDataDir);
    await server.close();
  }
}

const lumaAt = (rgba, i) => 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];

/** Share of pixels in a rect (inset 3px, so the box's own border is skipped) whose luma steps > `step` to the right or below neighbour. */
export function busyFraction(rgba, width, height, { x, y, w, h }, step = 6) {
  const x0 = Math.max(0, x + 3), y0 = Math.max(0, y + 3), x1 = Math.min(width - 1, x + w - 3), y1 = Math.min(height - 1, y + h - 3);
  let edges = 0, n = 0;
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const i = (yy * width + xx) * 4, l = lumaAt(rgba, i);
      if (Math.abs(l - lumaAt(rgba, i + 4)) > step || Math.abs(l - lumaAt(rgba, i + width * 4)) > step) edges++;
      n++;
    }
  }
  return n ? edges / n : 0;
}

/** Longest run of flat rows (every pixel within `tol` luma of the row's first pixel) that closes by `until` (content bottom), so a short page's empty tail is not a void. Returns { top, height }. */
export function longestBlankBand(rgba, width, height, until = height, tol = 6) {
  let best = { top: 0, height: 0 }, start = -1;
  for (let y = 0; y <= height; y++) {
    let flat = y < height;
    if (flat) {
      const l0 = lumaAt(rgba, y * width * 4);
      for (let x = 1; x < width; x++) if (Math.abs(lumaAt(rgba, (y * width + x) * 4) - l0) > tol) { flat = false; break; }
    }
    if (flat && start < 0) start = y;
    if (!flat && start >= 0) {
      if (y <= until && y - start > best.height) best = { top: start, height: y - start };
      start = -1;
    }
  }
  return best;
}

// Hides the ink only, so the screenshot shows what sits behind the letters.
const HIDE_INK_CSS = "*,*::before,*::after,*::marker{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important;-webkit-text-stroke:0!important;caret-color:transparent!important;transition:none!important}";

export function buildDomAuditFnSource() {
  const cutoutHelperSrc = analyzeCutoutBitmap.toString();
  return `async function runDesign27DomAudit(assertions) {
    ${cutoutHelperSrc}
    const overflowAllowedOnRoot = Boolean(
      document.documentElement?.matches?.('[data-d27-allow*="overflow"]') ||
      document.body?.matches?.('[data-d27-allow*="overflow"]'),
    );
    const overflowX = overflowAllowedOnRoot
      ? false
      : document.documentElement.scrollWidth > document.documentElement.clientWidth;
    const bodyFontPx = parseFloat(getComputedStyle(document.body).fontSize || "16");
    const targetTooSmall = [];
    const unnamedControls = [];
    const describe = (el) => (el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/)[0] : "")).slice(0, 60);
    for (const el of document.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea, [role="button"], [role="slider"], [role="link"], [role="tab"]')) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || cs.visibility === "hidden" || el.closest("[aria-hidden='true'], [inert]")) continue;
      // WCAG 2.5.8 exempts links inside running text.
      const inlineLink = el.tagName === "A" && cs.display === "inline";
      if (!inlineLink && (r.width < 24 || r.height < 24) && targetTooSmall.length < 10) targetTooSmall.push(describe(el) + " " + Math.round(r.width) + "x" + Math.round(r.height));
      const labelledBy = (el.getAttribute("aria-labelledby") || "").split(/\s+/).map((id) => document.getElementById(id)?.textContent || "").join(" ");
      const name = [el.getAttribute("aria-label"), labelledBy, el.labels && el.labels.length ? el.labels[0].textContent : "", el.tagName === "INPUT" && /^(submit|button|reset)$/i.test(el.type) ? el.value : "", el.innerText, el.title, el.querySelector("img[alt]")?.alt, el.querySelector("svg title")?.textContent]
        .filter(Boolean).join(" ").trim();
      if (!name && unnamedControls.length < 10) unnamedControls.push(describe(el));
    }
    const inView = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < window.innerHeight && r.bottom > 0 && getComputedStyle(el).visibility !== "hidden"; };
    const visibleText = (document.body.innerText || "").trim().length > 0 ||
      [...document.querySelectorAll("img, svg, picture, video, canvas")].some(inView);
    const assertionFails = [];

    for (const a of assertions || []) {
      if (a.kind === "aboveTheFold") {
        const el = document.querySelector(a.selector);
        if (!el) {
          assertionFails.push({ rule: "assert-selector-missing", msg: "Selector \`" + a.selector + "\` matched 0 elements." });
        } else if (el.getBoundingClientRect().bottom > window.innerHeight) {
          assertionFails.push({ rule: "assert-above-the-fold", msg: "\`" + a.selector + "\` falls below viewport fold." });
        }
      } else if (a.kind === "before") {
        const elA = document.querySelector(a.a);
        const bCandidates = [...document.querySelectorAll(a.b)];
        const elB = bCandidates.find((el) => !el.closest("header nav, body > header, body > nav")) || bCandidates[0] || null;
        if (!elA || !elB) {
          assertionFails.push({
            rule: "assert-selector-missing",
            msg: "Selector \`" + (!elA ? a.a : a.b) + "\` matched 0 elements.",
          });
        } else if (elA.getBoundingClientRect().top > elB.getBoundingClientRect().top) {
          assertionFails.push({
            rule: "assert-before",
            msg: "\`" + a.a + "\` should appear vertically before \`" + a.b + "\`.",
          });
        }
      } else if (a.kind === "staysInFrame") {
        const els = [...document.querySelectorAll(a.selector)];
        for (const el of els) {
          if (el.closest('[data-d27-allow*="overflow"], [data-d27-allow*="overlap"]')) continue;
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0 && (r.left < -1 || r.right > window.innerWidth + 1)) {
            assertionFails.push({
              rule: "assert-stays-in-frame",
              msg: "Element \`" + a.selector + "\` extends outside viewport horizontal bounds (" + Math.round(r.left) + ".." + Math.round(r.right) + " vs " + window.innerWidth + "px).",
            });
            break;
          }
        }
      }
    }


    // v5 layout rules. The first-viewport read happens at scroll 0, about 1.5 s after load.
    window.scrollTo({ top: 0, behavior: "instant" });
    const vw = window.innerWidth, vh = window.innerHeight;
    const EXEMPT = 'nav, dialog, [role="dialog"], [role="menu"], [role="tooltip"], [aria-hidden="true"], [inert], [hidden], details:not([open]), template, noscript, [data-d27-allow*="hidden"]';
    const textEls = [];
    {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const seen = new Set();
      let n;
      while ((n = walker.nextNode())) {
        const el = n.parentElement;
        if (!el || seen.has(el) || n.textContent.trim().length < 2) continue;
        if (el.closest("script, style, " + EXEMPT)) continue;
        seen.add(el);
        textEls.push({ el, node: n });
      }
    }
    const effOpacity = (el) => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity || "1"); return o; };
    const hasTransform = (el) => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { if (getComputedStyle(e).transform !== "none") return true; } return false; };
    // An element shown by :hover/:focus/[aria-expanded]... is hidden under a user interaction, not by default.
    const INTERACTION_RE = /:(?:hover|focus-within|focus-visible|focus|active|checked|target)\\b|\\[(?:open|aria-expanded|aria-selected|aria-pressed|aria-current|data-state)\\b[^\\]]*\\]/g;
    const revealSels = [];
    const walkRules = (rules) => { for (const r of rules || []) {
      if (r.cssRules && !r.selectorText) { walkRules(r.cssRules); continue; }
      if (!r.selectorText || !/opacity|visibility/.test(r.style?.cssText || "")) continue;
      for (const sel of r.selectorText.split(",")) if (sel.match(INTERACTION_RE)) revealSels.push(sel.replace(INTERACTION_RE, "").trim() || "*");
    } };
    for (const sh of document.styleSheets) { try { walkRules(sh.cssRules); } catch {} }
    const revealedByInteraction = (el) => revealSels.some((sel) => { try { return Boolean(el.closest(sel)); } catch { return false; } });
    const hiddenContent = [];
    const ctas = [...document.querySelectorAll("a[href], button")].filter((el) => !el.closest(EXEMPT));
    for (const el of new Set([...textEls.map((t) => t.el), ...ctas])) {
      if (hiddenContent.length >= 5 || el.disabled) continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) continue;
      const inFold = r.top < vh && r.bottom > 0 && r.right > 0 && r.left < vw;
      const offScreen = !inFold && r.top < vh * 1.5 && hasTransform(el);
      let why = null;
      if (inFold && getComputedStyle(el).visibility === "hidden") why = "visibility:hidden";
      else if (inFold) { const o = effOpacity(el); if (o < 0.95) why = "opacity " + o.toFixed(2); }
      else if (offScreen) why = "transformed off-screen";
      if (why && revealedByInteraction(el)) why = null;
      if (why) hiddenContent.push(describe(el) + " (" + why + ")");
    }
    // Scroll-walk: pass 1 triggers scroll reveals, a 1 s settle lets them finish, pass 2 re-checks each step in view.
    // shortcut: a reveal that hides again on leave and re-animates slower than ~150 ms reads as stuck; add a per-element settle if it misfires.
    const docH = document.documentElement.scrollHeight;
    const steps = [];
    for (let y = vh * 0.8; y < docH - vh * 0.2 && steps.length < 12; y += Math.max(vh * 0.8, docH / 12)) steps.push(Math.round(y));
    const settle = (ms) => new Promise((r) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(r)), ms));
    if (steps.length) {
      for (const y of steps) { window.scrollTo({ top: y, behavior: "instant" }); await settle(60); }
      await settle(1000);
      const flagged = new Set(hiddenContent);
      for (const y of steps) {
        if (hiddenContent.length >= 5) break;
        window.scrollTo({ top: y, behavior: "instant" });
        await settle(150);
        for (const el of new Set([...textEls.map((t) => t.el), ...ctas])) {
          if (hiddenContent.length >= 5 || el.disabled) continue;
          const r = el.getBoundingClientRect();
          if (r.width <= 1 || r.height <= 1 || r.top >= vh || r.bottom <= 0 || r.right <= 0 || r.left >= vw) continue;
          let why = null;
          if (getComputedStyle(el).visibility === "hidden") why = "visibility:hidden";
          else { const o = effOpacity(el); if (o < 0.95) why = "opacity " + o.toFixed(2); }
          const line = why && !revealedByInteraction(el) && describe(el) + " (" + why + " after scroll)";
          if (line && !flagged.has(line)) { flagged.add(line); hiddenContent.push(line); }
        }
      }
      window.scrollTo({ top: 0, behavior: "instant" });
      await settle(0);
    }
    // A JS shell: scripts ran but the mount point painted (almost) nothing.
    const bigMedia = [...document.querySelectorAll("img, svg, picture, video, canvas")].some((el) => { const r = el.getBoundingClientRect(); return r.width >= 48 && r.height >= 48 && getComputedStyle(el).visibility !== "hidden"; });
    const jsShell = Boolean(document.querySelector("script[src], script[type=module]")) && (document.body.innerText || "").trim().length < 40 && !bigMedia;

    const deadSpace = [];
    for (const el of new Set(document.querySelectorAll("body > *, main > *, section"))) {
      if (deadSpace.length >= 3 || el.closest(EXEMPT) || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(el.tagName)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < vw * 0.95 || r.height < vh * 0.35) continue;
      const cs = getComputedStyle(el);
      if (cs.backgroundImage !== "none") continue;
      let painted = 0;
      for (const t of textEls) {
        if (!el.contains(t.node)) continue;
        const range = document.createRange();
        range.selectNodeContents(t.node);
        for (const q of range.getClientRects()) painted += q.width * q.height;
      }
      for (const m of el.querySelectorAll("img, svg, video, canvas, picture, iframe, input, textarea, select, button")) {
        const q = m.getBoundingClientRect();
        painted += q.width * q.height;
      }
      for (const d of el.querySelectorAll("*")) {
        const ds = getComputedStyle(d);
        if (ds.backgroundImage !== "none" || (ds.backgroundColor !== cs.backgroundColor && ds.backgroundColor !== "rgba(0, 0, 0, 0)") || parseFloat(ds.borderTopWidth) > 0) {
          const q = d.getBoundingClientRect();
          painted += q.width * q.height * 0.5;
        }
      }
      const ratio = painted / (r.width * r.height);
      if (painted === 0) deadSpace.push(describe(el) + " " + Math.round(r.height) + "px flat band");
      else if (r.height > vh * 1.5 && ratio < 0.15) deadSpace.push(describe(el) + " " + Math.round(r.height) + "px, " + Math.round(ratio * 100) + "% painted");
    }

    const smallText = [], wordCollapse = [], spill = [];
    if (vw <= 400) {
      for (const t of textEls) {
        const el = t.el;
        const r = el.getBoundingClientRect();
        if (r.width <= 1 || r.height <= 1) continue;
        const cs = getComputedStyle(el);
        let px = parseFloat(cs.fontSize || "16");
        if (el instanceof SVGElement && el.getScreenCTM) { const m = el.getScreenCTM(); if (m) px *= Math.hypot(m.a, m.b); }
        if (px < 11 && smallText.length < 5) smallText.push(describe(el) + " " + px.toFixed(1) + "px");
        if (!(el instanceof SVGElement)) {
          const range = document.createRange();
          range.selectNodeContents(t.node);
          const tops = new Set([...range.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top)));
          const chars = t.node.textContent.trim().length;
          if (tops.size >= 3 && chars / tops.size <= 2 && wordCollapse.length < 5) wordCollapse.push(describe(el) + " " + tops.size + " lines for " + chars + " chars");
        }
      }
      const scrollsX = (e) => { const o = getComputedStyle(e).overflowX; return o === "auto" || o === "scroll"; };
      const spillCands = new Set([...textEls.map((t) => t.el), ...document.querySelectorAll("a[href], button, input, select, textarea, img, video, canvas, table, pre")]);
      for (const el of spillCands) {
        if (spill.length >= 5 || el.closest(EXEMPT + ', [data-d27-allow*="overflow"]')) continue;
        const r = el.getBoundingClientRect();
        if (r.width <= 1 || r.height <= 1 || getComputedStyle(el).visibility === "hidden") continue;
        let scroller = false, clippedBy = null;
        for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
          if (scrollsX(a)) { scroller = true; break; }
          const acs = getComputedStyle(a);
          if (!clippedBy && (acs.overflowX === "hidden" || acs.overflowX === "clip") && acs.textOverflow !== "ellipsis") {
            const ar = a.getBoundingClientRect();
            if (r.right > ar.right + 1 || r.left < ar.left - 1) clippedBy = describe(a);
          }
        }
        if (scroller) continue;
        if (r.right > vw + 1) spill.push(describe(el) + " right edge " + Math.round(r.right) + "px > " + vw + "px");
        else if (clippedBy) spill.push(describe(el) + " clipped by " + clippedBy);
      }
    }

    // Phase 1 layout gates (plan wave A6). Pixel parts run in Node on the screenshots; see textOverTexture / blankBands.
    const shown = (el) => { const cs = getComputedStyle(el); return cs.visibility !== "hidden" && effOpacity(el) > 0.1; };
    const headerRows = [];
    if (vw <= 400) {
      const hdr = [...document.querySelectorAll('body > header, header, [role="banner"], body > nav, nav')]
        .find((el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.top > -5 && r.top < 40 && !el.querySelector("h1"); });
      if (hdr) {
        const hr = hdr.getBoundingClientRect();
        const items = [...hdr.querySelectorAll('a, button, img, svg, input, select, [role="button"], span, p, strong, b')]
          .map((el) => [el, el.getBoundingClientRect()])
          .filter(([el, r]) => r.width > 4 && r.height > 4 && r.right > 0 && r.left < vw && r.top < hr.bottom && shown(el))
          .map(([, r]) => r).sort((a, b) => a.top - b.top);
        const rows = [];
        for (const r of items) {
          const last = rows[rows.length - 1];
          if (last && r.top < last.bottom - 2) last.bottom = Math.max(last.bottom, r.bottom);
          else rows.push({ top: r.top, bottom: r.bottom });
        }
        if (rows.length > 2 || hr.height > vh * 0.2) headerRows.push(describe(hdr) + " " + rows.length + " rows, " + Math.round(hr.height) + "px (" + Math.round((hr.height / vh) * 100) + "% of " + vh + "px)");
      }
    }

    const rowWall = [];
    if (vw >= 1000 && vh < 2000) {
      for (const parent of document.querySelectorAll("body *")) {
        if (rowWall.length >= 3) break;
        if (parent.children.length < 7 || /^(?:TABLE|TBODY|THEAD|TFOOT|SELECT|DATALIST|SVG|svg)$/.test(parent.tagName) || parent.closest(EXEMPT + ', [data-d27-allow*="rows"], pre, code')) continue;
        const kids = [...parent.children].map((el) => [el, el.getBoundingClientRect()]).filter(([el, r]) => r.height >= 40 && r.width > 0 && shown(el));
        let run = 1;
        for (let i = 1; i < kids.length && run <= 6; i++) {
          const [a, ra] = kids[i - 1], [b, rb] = kids[i];
          const same = a.tagName === b.tagName && String(a.className) === String(b.className) && Math.abs(ra.left - rb.left) < 2 && Math.abs(ra.width - rb.width) < 2 &&
            Math.abs(ra.height - rb.height) <= 0.25 * Math.max(ra.height, rb.height) && rb.top >= ra.bottom - 1;
          run = same ? run + 1 : 1;
        }
        if (run > 6) rowWall.push(describe(parent) + " " + run + "+ identical rows");
      }
    }

    // Text boxes in the first viewport for the busy-background test: no media inside, so only the backdrop shows once the ink is hidden.
    const textRects = [];
    for (const t of textEls) {
      if (textRects.length >= 40) break;
      const el = t.el;
      // shortcut: table cells (grid lines, data bars) and header brand marks are skipped; upgrade to per-glyph sampling if texture behind them matters.
      if (el instanceof SVGElement || el.closest("td, th, header, [role='banner']") || el.querySelector("img, svg, video, canvas, picture, input, select, textarea") || !shown(el)) continue;
      // A box with its own flat fill is its own backdrop (buttons, chips); edges inside it are its decoration, not texture.
      const bs = getComputedStyle(el), bgA = bs.backgroundColor.startsWith("rgba") ? parseFloat(bs.backgroundColor.split(",")[3]) : 1;
      if (bs.backgroundImage === "none" && bgA >= 0.9) continue;
      const r = el.getBoundingClientRect();
      if (r.top < 0 || r.bottom > vh || r.left < 0 || r.right > vw || r.width * r.height < 3000) continue;
      textRects.push({ d: describe(el), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) });
    }

    const tallVoid = [];
    let contentBottom = 0;
    if (vh >= 2000) {
      for (const t of textEls) { const r = t.el.getBoundingClientRect(); if (r.height > 0) contentBottom = Math.max(contentBottom, r.bottom); }
      for (const m of document.querySelectorAll("img, svg, video, canvas, picture, iframe")) { const r = m.getBoundingClientRect(); if (r.height > 0) contentBottom = Math.max(contentBottom, r.bottom); }
      contentBottom = Math.min(vh, Math.round(contentBottom));
      const h1 = document.querySelector("h1");
      if (h1) {
        let hero = h1;
        while (hero.parentElement && hero.parentElement !== document.body && hero.parentElement.tagName !== "MAIN" && !hero.parentElement.querySelector("h2")) hero = hero.parentElement;
        const hr = hero.getBoundingClientRect();
        let top = Infinity, bottom = -Infinity;
        for (const t of textEls) { if (!hero.contains(t.node)) continue; const r = t.el.getBoundingClientRect(); if (r.height > 0) { top = Math.min(top, r.top); bottom = Math.max(bottom, r.bottom); } }
        for (const m of hero.querySelectorAll("img, svg, video, canvas, picture, iframe, input, button")) { const r = m.getBoundingClientRect(); if (r.height > 0) { top = Math.min(top, r.top); bottom = Math.max(bottom, r.bottom); } }
        const filled = bottom > top ? (bottom - top) / hr.height : 0;
        if (hr.height > vh * 0.85 && filled < 0.6) tallVoid.push(describe(hero) + " stretched hero " + Math.round(hr.height) + "px (" + Math.round((hr.height / vh) * 100) + "% of " + vh + "px), content fills " + Math.round(filled * 100) + "%");
      }
    }

    let mascotCutout = null;
    {
      const svg = document.querySelector("svg[data-mascot], [data-mascot] svg, svg[data-d27-mascot], [data-d27-mascot] svg, svg[id*=mascot], svg[class*=mascot]");
      if (svg) {
        try {
          const clone = svg.cloneNode(true);
          clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
          if (!clone.getAttribute("viewBox")) {
            const r = svg.getBoundingClientRect();
            clone.setAttribute("viewBox", "0 0 " + (r.width || 400) + " " + (r.height || 400));
          }
          clone.setAttribute("width", "16");
          clone.setAttribute("height", "16");
          const styleEl = document.createElementNS("http://www.w3.org/2000/svg", "style");
          styleEl.textContent = ":root,svg,*{--m-fill:#000!important;--m-shade:#000!important;--m-screen:#000!important;--m-cut:#fff!important;--m-hi:transparent!important;--m-glint:transparent!important;--m-shadow:transparent!important;}";
          clone.prepend(styleEl);

          const src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(clone));
          const img = await new Promise((res, rej) => {
            const timer = setTimeout(() => rej(new Error("svg-decode-timeout")), 1500);
            const im = new Image();
            im.onload = () => { clearTimeout(timer); res(im); };
            im.onerror = (e) => { clearTimeout(timer); rej(e); };
            im.src = src;
          });

          const canvas = document.createElement("canvas");
          canvas.width = 16;
          canvas.height = 16;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.clearRect(0, 0, 16, 16);
          ctx.drawImage(img, 0, 0, 16, 16);
          mascotCutout = analyzeCutoutBitmap(ctx.getImageData(0, 0, 16, 16).data, 16, 16);
        } catch {
          mascotCutout = null;
        }
      }
    }

    return {
      targetTooSmall,
      unnamedControls, overflowX, bodyFontPx, visibleText, assertionFails, mascotCutout,
      hiddenContent, deadSpace, smallText, wordCollapse, spill, jsShell, headerRows, rowWall, textRects, tallVoid, contentBottom };
  }`;
}

/** render-text-over-texture (every viewport) and the blank-band half of render-tall-void (tall viewport), from screenshots. */
async function pixelGates({ send, timeoutMs, executionContextId, audit, vp, snapshotPath }) {
  audit.textOverTexture = [];
  try {
    if (audit.textRects?.length) {
      const toggle = (on) => send("Runtime.evaluate", {
        contextId: executionContextId, awaitPromise: true, returnByValue: true,
        expression: on
          ? `(async () => { const s = document.createElement("style"); s.id = "d27-hide-ink"; s.textContent = ${JSON.stringify(HIDE_INK_CSS)}; document.documentElement.appendChild(s); window.scrollTo(0, 0); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return true; })()`
          : `(() => { document.getElementById("d27-hide-ink")?.remove(); return true; })()`,
      }, timeoutMs);
      await toggle(true);
      let shot;
      try { shot = await send("Page.captureScreenshot", { format: "png" }, timeoutMs); } finally { await toggle(false); }
      const img = decodePng(Buffer.from(shot.data, "base64"));
      for (const r of audit.textRects) {
        const f = busyFraction(img.rgba, img.width, img.height, r);
        // 3% of pixels on an edge = a rule every ~35px or any noise/photo; flat fills and smooth gradients score ~0.
        if (f > 0.03 && audit.textOverTexture.length < 5) audit.textOverTexture.push(`${r.d} ${(f * 100).toFixed(1)}% edge pixels behind the text`);
      }
    }
    if (vp.height >= 2000 && snapshotPath) {
      const img = decodePng(fs.readFileSync(snapshotPath));
      const band = longestBlankBand(img.rgba, img.width, img.height, audit.contentBottom ?? img.height);
      if (band.height > vp.height * 0.25) (audit.tallVoid ||= []).push(`blank band ${band.height}px at y=${band.top} (${Math.round((band.height / vp.height) * 100)}% of ${vp.height}px)`);
    }
  } catch (err) {
    // A pixel read that fails must not hide the DOM results; report it in the gate list instead of guessing.
    audit.pixelError = String(err?.message || err).slice(0, 120);
  }
}

export async function auditHtmlWithCdp({
  htmlFiles,
  viewports = [{ width: 390, height: 844 }, { width: 1440, height: 900 }, { width: 1440, height: 2600 }],
  assertions = [],
  snapshotsDir = null,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  unsafeNoSandbox = false,
}) {
  if (snapshotsDir) fs.mkdirSync(path.resolve(snapshotsDir), { recursive: true });
  const evalFnSrc = buildDomAuditFnSource();

  const results = [];
  // One jailed server per folder: two far-apart pages never widen the jail to their common ancestor.
  for (const [folder, folderFiles] of groupByFolder(htmlFiles)) {
  await withCdpSession(async ({ send, on, onceEvent, urlFor }) => {
    for (const htmlFile of folderFiles) {
      const fileUrl = urlFor(htmlFile);
      for (const vp of viewports) {
        const runtimeErrors = [];
        const offEx = on("Runtime.exceptionThrown", (params) => {
          const desc = params?.exceptionDetails?.exception?.description || params?.exceptionDetails?.text || "Runtime exception";
          runtimeErrors.push(desc);
        });
        const failedAssets = [];
        const pageOrigin = new URL(fileUrl).origin;
        const assetTypes = new Set(["Script", "Stylesheet"]);
        const offResp = on("Network.responseReceived", (params) => {
          const u = params?.response?.url || "";
          if (assetTypes.has(params?.type) && u.startsWith(`${pageOrigin}/`) && params.response.status >= 400) failedAssets.push(`${params.response.status} ${u.slice(pageOrigin.length)}`);
        });

        try { await withDeadline((async () => {
          await send("Emulation.setDeviceMetricsOverride", {
            width: vp.width,
            height: vp.height,
            deviceScaleFactor: 1,
            mobile: vp.width < 600,
          }, timeoutMs);

          const loadPromise = onceEvent("Page.loadEventFired", timeoutMs);
          loadPromise.catch(() => {});
          const navRes = await send("Page.navigate", { url: fileUrl }, timeoutMs);
          if (navRes?.errorText) {
            throw new Error(`Navigation failed for ${fileUrl}: ${navRes.errorText}`);
          }
          await loadPromise;
          // Audit in an isolated world: page code that patches DOM prototypes cannot change what the audit reads.
          const { executionContextId } = await send("Page.createIsolatedWorld", { frameId: navRes.frameId, worldName: "d27-audit" }, timeoutMs);
          await send("Runtime.evaluate", {
            contextId: executionContextId,
            // The 1.5 s settle lets entrance animations finish, so render-hidden-content only flags reveals that stay stuck.
            expression: "(async () => { if (document.fonts && document.fonts.ready) await document.fonts.ready; await new Promise(r => setTimeout(r, Math.max(0, 1500 - performance.now()))); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return true; })()",
            returnByValue: true,
            awaitPromise: true,
          }, timeoutMs);

          let snapshotPath = null;
          if (snapshotsDir) {
            const shot = await send("Page.captureScreenshot", { format: "png" }, timeoutMs);
            const snapName = `${path.basename(htmlFile, path.extname(htmlFile))}-${vp.width}x${vp.height}.png`;
            snapshotPath = path.join(path.resolve(snapshotsDir), snapName);
            writeFileSafe(snapshotPath, Buffer.from(shot.data, "base64"));
          }

          const expression = `(${evalFnSrc})(${JSON.stringify(assertions || [])})`;
          const evalRes = await send("Runtime.evaluate", {
            contextId: executionContextId,
            expression,
            returnByValue: true,
            awaitPromise: true,
          }, timeoutMs);

          if (evalRes.exceptionDetails) {
            throw new Error(evalRes.exceptionDetails.text || "Runtime.evaluate exception");
          }

          const audit = evalRes.result?.value;
          if (audit) await pixelGates({ send, timeoutMs, executionContextId, audit, vp, snapshotPath });

          results.push({
            file: htmlFile,
            viewport: vp,
            runtimeErrors,
            failedAssets,
            audit: audit || {
              overflowX: false,
              bodyFontPx: 16,
              visibleText: false,
              assertionFails: [],
              mascotCutout: null,
            },
            snapshotPath,
          });
        })(), PAGE_TIMEOUT_MS, `Render of ${path.basename(htmlFile)} at ${vp.width}x${vp.height}`); } finally {
          offEx();
          offResp();
        }
      }
    }
  }, timeoutMs, { unsafeNoSandbox, serveRoot: folder });
  }
  return results;
}
