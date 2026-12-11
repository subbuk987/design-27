// A tiny stand-in for the browser DOM: just what figures/core/engine.js touches, so keyboard and
// reduced-motion tests run in plain Node without Chrome.
export function fakeDom({ reduce = false, width = 480 } = {}) {
  const frames = [];
  const win = { matchMedia: (q) => ({ matches: reduce && /reduce/.test(q) }) };
  const node = (tag) => ({
    tag, attrs: {}, listeners: {}, children: [], innerHTML: "", textContent: "", parent: null,
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] ?? null; },
    addEventListener(type, fn, o) {
      (this.listeners[type] ||= []).push(fn);
      o?.signal?.addEventListener("abort", () => { this.listeners[type] = this.listeners[type].filter((f) => f !== fn); });
    },
    append(...kids) { for (const k of kids) { k.parent = this; this.children.push(k); } },
    remove() { if (this.parent) this.parent.children = this.parent.children.filter((k) => k !== this); this.parent = null; },
    querySelectorAll(sel) { const m = /^:scope > \[([a-z-]+)\]$/.exec(sel); return m ? this.children.filter((k) => k.attrs[m[1]] !== undefined) : []; },
    getBoundingClientRect: () => ({ left: 0, top: 0, width, height: (width * 2) / 3 }),
    fire(type, e = {}) { let prevented = false; for (const fn of this.listeners[type] || []) fn({ preventDefault() { prevented = true; }, ...e }); return prevented; },
  });
  const doc = { defaultView: win, head: node("head"), createElement: node, createElementNS: (_, tag) => node(tag), getElementById: () => null };
  const el = node("div");
  el.ownerDocument = doc;
  globalThis.requestAnimationFrame = (fn) => frames.push(fn);
  let t = 0;
  return {
    el, frames,
    svg: () => el.children.find((k) => k.tag === "svg"),
    live: () => el.children.find((k) => k.tag === "span"),
    key: (key) => el.children.find((k) => k.tag === "svg").fire("keydown", { key }),
    /** Run n animation frames, 16 ms apart. */
    flush(n = 200) { for (let i = 0; i < n && frames.length; i++) { t += 16; for (const fn of frames.splice(0)) fn(t); } },
  };
}
