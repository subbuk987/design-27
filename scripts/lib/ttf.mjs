/**
 * Design 27 — a small TrueType (glyf) outline reader for logo wordmarks.
 * Font files are untrusted input: every read is bounds-checked, the file size is capped, and any fault is a FontError.
 */

export class FontError extends Error {
  constructor(message) {
    super(message);
    this.name = "FontError";
  }
}

export const MAX_FONT_BYTES = 5 * 1024 * 1024;
const MAX_COMPOSITE_DEPTH = 8;
const MAX_CMAP_ENTRIES = 200_000;

/**
 * Parse a TTF buffer.
 * Returns { unitsPerEm, ascender, descender, capHeight, cmap: Map<cp, gid>, has(cp), advance(cp), glyph(cp, {scale,dx,dy}) → SVG path d }.
 * glyph() flips y (font y-up to SVG y-down): dy is the baseline position, dx the pen position.
 */
export function parseTtf(buf) {
  if (!Buffer.isBuffer(buf)) throw new FontError("Font data must be a Buffer.");
  if (buf.length > MAX_FONT_BYTES) throw new FontError(`Font is ${buf.length} bytes; the cap is ${MAX_FONT_BYTES}.`);
  const need = (o, n) => {
    if (!Number.isInteger(o) || o < 0 || o + n > buf.length) throw new FontError(`Font is truncated or corrupt (read at ${o}+${n} past ${buf.length} bytes).`);
  };
  const u8 = (o) => (need(o, 1), buf.readUInt8(o));
  const u16 = (o) => (need(o, 2), buf.readUInt16BE(o));
  const i16 = (o) => (need(o, 2), buf.readInt16BE(o));
  const u32 = (o) => (need(o, 4), buf.readUInt32BE(o));

  const magic = u32(0);
  if (magic === 0x4f54544f) throw new FontError("Font has CFF outlines (OTTO), not glyf. Pick another family.");
  if (magic !== 0x00010000 && magic !== 0x74727565) throw new FontError("Not a TrueType font (bad magic bytes).");

  const tables = {};
  const numTables = u16(4);
  for (let i = 0; i < numTables; i++) {
    const rec = 12 + i * 16;
    const tag = buf.toString("latin1", rec, rec + 4);
    const offset = u32(rec + 8), length = u32(rec + 12);
    need(offset, length);
    tables[tag] = { offset, length };
  }
  for (const t of ["head", "maxp", "hhea", "hmtx", "cmap", "loca"]) if (!tables[t]) throw new FontError(`Font has no ${t} table.`);
  if (!tables.glyf) throw new FontError("Font has no glyf table (CFF outlines). Pick another family.");

  const head = tables.head.offset;
  const unitsPerEm = u16(head + 18);
  if (unitsPerEm < 16 || unitsPerEm > 16384) throw new FontError(`Bad unitsPerEm ${unitsPerEm}.`);
  const longLoca = i16(head + 50) === 1;
  const numGlyphs = u16(tables.maxp.offset + 4);
  const hhea = tables.hhea.offset;
  const ascender = i16(hhea + 4), descender = i16(hhea + 6);
  const numHMetrics = u16(hhea + 34);
  if (numHMetrics < 1 || numHMetrics > numGlyphs) throw new FontError("Bad hhea numberOfHMetrics.");
  need(tables.hmtx.offset, numHMetrics * 4);

  const advanceOf = (gid) => u16(tables.hmtx.offset + Math.min(gid, numHMetrics - 1) * 4);
  const locaAt = (gid) => (longLoca ? u32(tables.loca.offset + gid * 4) : u16(tables.loca.offset + gid * 2) * 2);
  const glyfEnd = tables.glyf.offset + tables.glyf.length;

  const cmap = readCmap();

  function readCmap() {
    const base = tables.cmap.offset;
    const n = u16(base + 2);
    let best = null, bestRank = -1;
    for (let i = 0; i < n; i++) {
      const pid = u16(base + 4 + i * 8), eid = u16(base + 6 + i * 8), off = u32(base + 8 + i * 8);
      const fmt = u16(base + off);
      const rank = pid === 3 && eid === 10 && fmt === 12 ? 4 : pid === 0 && fmt === 12 ? 3 : pid === 3 && eid === 1 && fmt === 4 ? 2 : pid === 0 && fmt === 4 ? 1 : -1;
      if (rank > bestRank) { best = base + off; bestRank = rank; }
    }
    if (best === null) throw new FontError("Font has no Unicode cmap (format 4 or 12).");
    const map = new Map();
    const add = (cp, gid) => {
      if (map.size >= MAX_CMAP_ENTRIES) throw new FontError("cmap is too large.");
      if (gid > 0 && gid < numGlyphs) map.set(cp, gid);
    };
    if (u16(best) === 12) {
      const groups = u32(best + 12);
      need(best + 16, groups * 12);
      for (let g = 0; g < groups; g++) {
        const o = best + 16 + g * 12;
        const start = u32(o), end = u32(o + 4), gid0 = u32(o + 8);
        if (end < start || end > 0x10ffff) throw new FontError("Bad cmap group.");
        for (let cp = start; cp <= end; cp++) add(cp, gid0 + (cp - start));
      }
    } else {
      const segX2 = u16(best + 6);
      const ends = best + 14, starts = ends + segX2 + 2, deltas = starts + segX2, ranges = deltas + segX2;
      for (let s = 0; s < segX2; s += 2) {
        const end = u16(ends + s), start = u16(starts + s), delta = i16(deltas + s), ro = u16(ranges + s);
        if (start > end) continue;
        for (let cp = start; cp <= end && cp !== 0xffff; cp++) {
          if (ro === 0) add(cp, (cp + delta) & 0xffff);
          else {
            const gid = u16(ranges + s + ro + (cp - start) * 2);
            if (gid !== 0) add(cp, (gid + delta) & 0xffff);
          }
        }
      }
    }
    return map;
  }

  // A hostile font can nest composites so they multiply; cap the points one glyph may expand to.
  let budget = 0;
  const outline = (gid) => { budget = 200_000; return contoursOf(gid); };

  /** Contours of a glyph as arrays of { x, y, on } in font units (composites resolved). */
  function contoursOf(gid, depth = 0) {
    if (depth > MAX_COMPOSITE_DEPTH) throw new FontError("Composite glyph nests too deep.");
    if (gid < 0 || gid >= numGlyphs) throw new FontError(`Glyph id ${gid} out of range.`);
    const start = tables.glyf.offset + locaAt(gid), end = tables.glyf.offset + locaAt(gid + 1);
    if (end === start) return []; // empty glyph (space)
    if (end < start || end > glyfEnd) throw new FontError(`Glyph ${gid} lies outside the glyf table.`);
    const nContours = i16(start);
    if (nContours >= 0) return simpleGlyph(start, nContours, end);
    const out = [];
    let o = start + 10, flags;
    do {
      flags = u16(o);
      const sub = u16(o + 2);
      o += 4;
      let dx, dy;
      if (flags & 1) { dx = i16(o); dy = i16(o + 2); o += 4; } else { dx = (u8(o) << 24) >> 24; dy = (u8(o + 1) << 24) >> 24; o += 2; }
      // shortcut: point-matched components (ARGS_ARE_XY_VALUES unset) are placed at 0,0; Google static TTFs do not use them.
      if (!(flags & 2)) { dx = 0; dy = 0; }
      let a = 1, b = 0, c = 0, d = 1;
      const f2 = (p) => i16(p) / 16384;
      if (flags & 0x8) { a = d = f2(o); o += 2; }
      else if (flags & 0x40) { a = f2(o); d = f2(o + 2); o += 4; }
      else if (flags & 0x80) { a = f2(o); b = f2(o + 2); c = f2(o + 4); d = f2(o + 6); o += 8; }
      for (const contour of contoursOf(sub, depth + 1)) {
        if ((budget -= contour.length) < 0) throw new FontError("Composite glyph expands past the point budget.");
        out.push(contour.map((p) => ({ x: p.x * a + p.y * c + dx, y: p.x * b + p.y * d + dy, on: p.on })));
      }
    } while (flags & 0x20);
    return out;
  }

  function simpleGlyph(start, nContours, end) {
    const endPts = [];
    for (let i = 0; i < nContours; i++) endPts.push(u16(start + 10 + i * 2));
    const nPts = nContours ? endPts[nContours - 1] + 1 : 0;
    if (nPts > 0xffff) throw new FontError("Glyph has too many points.");
    let o = start + 10 + nContours * 2;
    o += 2 + u16(o); // skip instructions
    const flags = [];
    while (flags.length < nPts) {
      const f = u8(o++);
      flags.push(f);
      if (f & 8) { let r = u8(o++); while (r-- > 0 && flags.length < nPts) flags.push(f); }
    }
    const read = (short, same) => {
      const vals = [];
      let v = 0;
      for (const f of flags) {
        if (f & short) { const n = u8(o++); v += f & same ? n : -n; }
        else if (!(f & same)) { v += i16(o); o += 2; }
        vals.push(v);
      }
      return vals;
    };
    const xs = read(2, 16), ys = read(4, 32);
    if (o > end) throw new FontError("Glyph data runs past its slot.");
    const out = [];
    let s = 0;
    for (const e of endPts) {
      if (e < s - 1 || e >= nPts) throw new FontError("Bad contour end point.");
      const c = [];
      for (let i = s; i <= e; i++) c.push({ x: xs[i], y: ys[i], on: (flags[i] & 1) === 1 });
      if (c.length) out.push(c);
      s = e + 1;
    }
    return out;
  }

  const r = (v) => Math.round(v * 2) / 2;
  function toPath(contours, scale, dx, dy) {
    const X = (p) => r(dx + p.x * scale), Y = (p) => r(dy - p.y * scale);
    const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, on: true });
    let d = "";
    for (const c of contours) {
      const n = c.length;
      let k = c.findIndex((p) => p.on);
      const startPt = k >= 0 ? c[k] : mid(c[n - 1], c[0]);
      if (k < 0) k = n - 1; // all off-curve: start at the implied midpoint before c[0]
      d += `M${X(startPt)} ${Y(startPt)}`;
      let ctrl = null;
      for (let i = 1; i <= n; i++) {
        const p = c[(k + i) % n];
        if (p.on) {
          d += ctrl ? `Q${X(ctrl)} ${Y(ctrl)} ${X(p)} ${Y(p)}` : `L${X(p)} ${Y(p)}`;
          ctrl = null;
        } else {
          if (ctrl) { const m = mid(ctrl, p); d += `Q${X(ctrl)} ${Y(ctrl)} ${X(m)} ${Y(m)}`; }
          ctrl = p;
        }
      }
      if (ctrl) d += `Q${X(ctrl)} ${Y(ctrl)} ${X(startPt)} ${Y(startPt)}`;
      d += "Z";
    }
    return d;
  }

  let capHeight = 0;
  if (tables["OS/2"] && tables["OS/2"].length >= 90 && u16(tables["OS/2"].offset) >= 2) capHeight = i16(tables["OS/2"].offset + 88);
  if (!capHeight && cmap.has(72)) capHeight = Math.max(...outline(cmap.get(72)).flat().map((p) => p.y), 0);
  if (!capHeight) capHeight = Math.round(ascender * 0.7);

  return {
    unitsPerEm, ascender, descender, capHeight, cmap, numGlyphs,
    has: (cp) => cmap.has(cp),
    advance: (cp) => advanceOf(cmap.get(cp) ?? 0),
    contourCount: (cp) => outline(cmap.get(cp) ?? 0).length,
    isComposite: (cp) => {
      const gid = cmap.get(cp) ?? 0;
      const s = tables.glyf.offset + locaAt(gid);
      return s !== tables.glyf.offset + locaAt(gid + 1) && i16(s) < 0;
    },
    glyph: (cp, { scale = 1, dx = 0, dy = 0 } = {}) => toPath(outline(cmap.get(cp) ?? 0), scale, dx, dy),
  };
}
