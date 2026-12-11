/**
 * Design 27 — SVG sanitiser for untrusted icon files (research I13).
 * Parses the file itself (no DOM), keeps only plain shape elements and geometry/paint attributes,
 * and serialises a fresh, canonical SVG. Anything that can run code or load a resource never survives.
 */

export const MAX_SVG_BYTES = 8 * 1024;

const ELEMENTS = new Set(["svg", "g", "path", "circle", "rect", "line", "polyline", "polygon", "ellipse"]);
const PAINT = ["fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit",
  "stroke-dasharray", "stroke-dashoffset", "opacity", "fill-opacity", "stroke-opacity", "fill-rule", "clip-rule",
  "vector-effect", "transform"];
const ATTRS = new Set(["viewBox", "width", "height", "d", "cx", "cy", "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2", "points", ...PAINT]);
// Allowed values: numbers, keywords, hex colours and transform lists. No ':', ';', '/', '&', quotes or angle brackets,
// so no URL, entity, style rule or markup can ride inside a value.
const SAFE_VALUE = /^[\w\s.,#%()+-]*$/;

export class SvgError extends Error {
  constructor(msg) { super(msg); this.name = "SvgError"; }
}

/** Parse untrusted SVG text into a tree. Throws SvgError on anything malformed. */
export function parseSvg(text) {
  if (typeof text !== "string") text = Buffer.isBuffer(text) ? text.toString("utf8") : String(text ?? "");
  if (Buffer.byteLength(text) > MAX_SVG_BYTES) throw new SvgError(`SVG is larger than ${MAX_SVG_BYTES} bytes; real icons are under 1 KB.`);
  const removed = [];
  const root = { name: "#root", attrs: {}, children: [] };
  const stack = [root];
  let i = 0;
  const n = text.length;
  while (i < n) {
    const lt = text.indexOf("<", i);
    const chunk = lt === -1 ? text.slice(i) : text.slice(i, lt);
    if (chunk.trim()) {
      if (stack.length === 1) throw new SvgError("Text outside the root element.");
      removed.push("text");
    }
    if (lt === -1) break;
    if (text.startsWith("<!--", lt)) {
      const end = text.indexOf("-->", lt + 4);
      if (end === -1) throw new SvgError("Unclosed comment.");
      removed.push("comment");
      i = end + 3;
    } else if (text.startsWith("<?", lt)) {
      const end = text.indexOf("?>", lt + 2);
      if (end === -1) throw new SvgError("Unclosed processing instruction.");
      if (!/^<\?xml[\s?]/.test(text.slice(lt, lt + 6))) removed.push("processing-instruction");
      i = end + 2;
    } else if (text.startsWith("<!", lt)) {
      // DOCTYPE, ENTITY and CDATA can define entities or hide markup; an icon never needs them.
      throw new SvgError("DOCTYPE, ENTITY or CDATA is not allowed in an icon SVG.");
    } else if (text[lt + 1] === "/") {
      const m = /^<\/([A-Za-z_][\w:.-]*)\s*>/.exec(text.slice(lt));
      if (!m) throw new SvgError(`Bad closing tag at ${lt}.`);
      const top = stack.pop();
      if (!top || top.name !== m[1] || stack.length === 0) throw new SvgError(`Mismatched </${m[1]}>.`);
      i = lt + m[0].length;
    } else {
      const m = /^<([A-Za-z_][\w:.-]*)/.exec(text.slice(lt));
      if (!m) throw new SvgError(`Bad tag at ${lt}.`);
      let j = lt + m[0].length;
      const attrs = {};
      const order = [];
      let selfClose = false;
      for (;;) {
        const ws = /^\s*/.exec(text.slice(j))[0].length;
        j += ws;
        if (text.startsWith("/>", j)) { j += 2; selfClose = true; break; }
        if (text[j] === ">") { j += 1; break; }
        if (!ws) throw new SvgError(`Bad attribute syntax in <${m[1]}>.`);
        const a = /^([A-Za-z_][\w:.-]*)\s*=\s*("([^"<]*)"|'([^'<]*)')/.exec(text.slice(j));
        if (!a) throw new SvgError(`Bad attribute in <${m[1]}>.`);
        if (Object.hasOwn(attrs, a[1])) throw new SvgError(`Duplicate attribute ${a[1]}.`);
        attrs[a[1]] = a[3] ?? a[4];
        order.push(a[1]);
        j += a[0].length;
      }
      const node = { name: m[1], attrs, order, children: [] };
      const parent = stack[stack.length - 1];
      if (parent === root && root.children.length) throw new SvgError("More than one root element.");
      parent.children.push(node);
      if (!selfClose) stack.push(node);
      i = j;
    }
  }
  if (stack.length !== 1) throw new SvgError(`Unclosed <${stack[stack.length - 1].name}>.`);
  const svg = root.children[0];
  if (!svg || svg.name !== "svg") throw new SvgError("Root element is not <svg>.");
  return { root: svg, removed };
}

function clean(node, removed) {
  const attrs = {};
  for (const k of node.order) {
    const v = node.attrs[k];
    if (k === "xmlns") continue; // always re-added on output
    if (!ATTRS.has(k)) { removed.push(`attr:${k}`); continue; }
    if (!SAFE_VALUE.test(v) || /url\s*\(|expression\s*\(/i.test(v)) { removed.push(`value:${k}`); continue; }
    attrs[k] = v;
  }
  const children = [];
  for (const c of node.children) {
    if (!ELEMENTS.has(c.name) || c.name === "svg") { removed.push(`element:${c.name}`); continue; } // drop the whole subtree
    children.push(clean(c, removed));
  }
  return { name: node.name, attrs, children };
}

const esc = (v) => String(v).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** Serialise a cleaned tree. Root <svg> gets the SVG namespace. */
export function serializeSvg(node, isRoot = true) {
  const a = Object.entries(node.attrs).map(([k, v]) => ` ${k}="${esc(v)}"`).join("");
  const ns = isRoot && node.name === "svg" ? ` xmlns="http://www.w3.org/2000/svg"` : "";
  const inner = node.children.map((c) => serializeSvg(c, false)).join("");
  return inner ? `<${node.name}${ns}${a}>${inner}</${node.name}>` : `<${node.name}${ns}${a}/>`;
}

/**
 * Sanitise untrusted SVG text. Returns the canonical safe SVG, the cleaned tree, and what was removed.
 * Throws SvgError on unparseable input, DOCTYPE/ENTITY/CDATA, a non-svg root, or a file over 8 KB.
 */
export function sanitizeSvg(text) {
  const { root, removed } = parseSvg(text);
  const tree = clean(root, removed);
  return { svg: serializeSvg(tree), removed, tree };
}
