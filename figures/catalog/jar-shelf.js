export default {
  name: "jar-shelf",
  domain: "commerce catalogue catalog shop store products inventory retail ecommerce pantry grocery",
  concept: "Pick: a wall shelf of jars of different heights; the jar under the pointer tips forward on its base. variable = the product picked from the catalogue",
  verb: "pick",
  viewBox: "0 0 480 320",
  build(k) {
    const xs = [96, 168, 240, 312, 384], hs = [88, 120, 72, 136, 100], ws = [56, 52, 60, 48, 56], base = 222;
    const shelf = k.lift(k.slab(48, base, 384, 18, { r: 4 }) + k.fold([[80, 240], [104, 240], [80, 280]]) + k.fold([[376, 240], [400, 240], [400, 280]]), 6);
    const jar = (j, on) => {
      const x = xs[j] - ws[j] / 2, w = ws[j], h = hs[j], top = base - h;
      return k.lift(k.slab(x, top, w, h, { r: 12 }) + k.slab(x + 8, top - 10, w - 16, 14, { r: 3 }), 5) +
        k.slab(x + 7, top + h * 0.4, w - 14, h * 0.6 - 7, { r: 8, tone: "shadow" }) +
        k.slab(x + 4, top - 22, w - 8, 14, { r: 4, tone: "ink" }) +
        k.slab(x + 6, top + h * 0.5, w - 12, 16, { r: 2, tone: on ? "accent" : "paper" });
    };
    return {
      rest: 0.5,
      answer: 0.75,
      count: 5,
      axis: "x",
      span: [48, 432],
      draw: (s) => {
        let out = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) + shelf;
        for (let j = 0; j < 5; j++) {
          const t = k.clamp(1 - Math.abs(s.v * 4 - j));
          out += k.group(jar(j, s.i === j), k.rot(t * 14, xs[j] + ws[j] / 2, base));
        }
        return out;
      },
      readout: (s) => `jar ${s.i + 1}`,
    };
  },
};
