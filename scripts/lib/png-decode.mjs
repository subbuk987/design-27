/**
 * Design 27 — PNG decoder for `extract` (colours from screenshots). Zero deps; treats every file as untrusted:
 * bounds-checked chunks, CRC checks, a pixel cap and a capped inflate size.
 */
import zlib from "node:zlib";

const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
export const MAX_PIXELS = 40_000_000;
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const DEPTHS = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Decode a PNG buffer to { width, height, rgba } (8-bit RGBA). Throws a plain Error on anything malformed. */
export function decodePng(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 8 + 25 || !buf.subarray(0, 8).equals(SIG)) throw new Error("Not a PNG file (bad signature).");
  let off = 8, ihdr = null, plte = null, trns = null;
  const idat = [];
  while (off + 12 <= buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString("latin1", off + 4, off + 8);
    if (len > buf.length - off - 12) throw new Error(`PNG chunk ${type} runs past the end of the file.`);
    const body = buf.subarray(off + 8, off + 8 + len);
    if (crc32(buf.subarray(off + 4, off + 8 + len)) !== buf.readUInt32BE(off + 8 + len)) throw new Error(`PNG chunk ${type} has a bad CRC.`);
    off += 12 + len;
    if (type === "IHDR") ihdr = body;
    else if (type === "PLTE") plte = body;
    else if (type === "tRNS") trns = body;
    else if (type === "IDAT") idat.push(body);
    else if (type === "IEND") break;
  }
  if (!ihdr || ihdr.length !== 13) throw new Error("PNG has no valid IHDR chunk.");
  const width = ihdr.readUInt32BE(0), height = ihdr.readUInt32BE(4);
  const depth = ihdr[8], ctype = ihdr[9], interlace = ihdr[12];
  if (!width || !height || width * height > MAX_PIXELS) throw new Error(`PNG size ${width}x${height} is outside the ${MAX_PIXELS}-pixel cap.`);
  if (!DEPTHS[ctype]?.includes(depth)) throw new Error(`PNG colour type ${ctype} with bit depth ${depth} is not valid.`);
  // shortcut: Adam7 interlaced PNGs are refused, upgrade if users bring them (Chrome screenshots are never interlaced).
  if (interlace) throw new Error("Interlaced PNGs are not supported. Re-save the image without interlacing.");
  if (ctype === 3 && (!plte || plte.length % 3)) throw new Error("Palette PNG has no valid PLTE chunk.");
  if (!idat.length) throw new Error("PNG has no image data.");

  const bpp = (CHANNELS[ctype] * depth) / 8; // bytes per pixel, may be < 1
  const stride = Math.ceil(width * bpp);
  const expected = (stride + 1) * height;
  let raw;
  try {
    raw = zlib.inflateSync(Buffer.concat(idat), { maxOutputLength: expected });
  } catch (err) {
    throw new Error(`PNG image data does not inflate to ${expected} bytes: ${err.code || err.message}`);
  }
  if (raw.length !== expected) throw new Error(`PNG image data is ${raw.length} bytes; expected ${expected}.`);

  const step = Math.max(1, Math.ceil(bpp));
  const lines = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    const src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = lines.subarray(y * stride, (y + 1) * stride);
    const prev = y ? lines.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= step ? cur[x - step] : 0, b = prev ? prev[x] : 0, c = prev && x >= step ? prev[x - step] : 0;
      let p;
      if (f === 0) p = 0;
      else if (f === 1) p = a;
      else if (f === 2) p = b;
      else if (f === 3) p = (a + b) >> 1;
      else if (f === 4) {
        const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
        p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      } else throw new Error(`PNG row ${y} has unknown filter ${f}.`);
      cur[x] = (src[x] + p) & 0xff;
    }
  }

  const rgba = new Uint8Array(width * height * 4);
  const max = (1 << depth) - 1;
  const sample = (row, i) => {
    if (depth === 8) return row[i];
    if (depth === 16) return row[i * 2]; // high byte
    const bit = i * depth;
    const v = (row[bit >> 3] >> (8 - depth - (bit & 7))) & max;
    return ctype === 3 ? v : Math.round((v * 255) / max);
  };
  const n = CHANNELS[ctype];
  for (let y = 0; y < height; y++) {
    const row = lines.subarray(y * stride, (y + 1) * stride);
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      if (ctype === 3) {
        const idx = sample(row, x);
        if (idx * 3 + 2 >= plte.length) throw new Error(`PNG palette index ${idx} is out of range.`);
        rgba.set([plte[idx * 3], plte[idx * 3 + 1], plte[idx * 3 + 2], trns && idx < trns.length ? trns[idx] : 255], o);
      } else if (n <= 2) {
        const g = sample(row, x * n);
        rgba.set([g, g, g, n === 2 ? sample(row, x * n + 1) : 255], o);
      } else {
        rgba.set([sample(row, x * n), sample(row, x * n + 1), sample(row, x * n + 2), n === 4 ? sample(row, x * n + 3) : 255], o);
      }
    }
  }
  return { width, height, rgba };
}
