export default {
  name: "flip-chart",
  domain: "education lessons course training teaching workshop presentation slides onboarding classroom",
  concept: "Pick: an easel with a paper pad; the pointer picks a page and the pages before it fold back over the top bar. variable = the current lesson",
  verb: "pick",
  viewBox: "0 0 480 320",
  build(k) {
    const n = 5, X = 140, W = 200, T = 56;
    const easel = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) +
      k.capsule(176, 120, 120, 292, 14, "ink") + k.capsule(304, 120, 360, 292, 14, "ink") + k.capsule(240, 120, 240, 292, 14, "shadow");
    const page = (i) => {
      let bars = "";
      for (let b = 0; b < 4; b++) bars += k.slab(X + 34 + b * 36, 214 - ((i * 37 + b * 23) % 70) - 20, 24, ((i * 37 + b * 23) % 70) + 20, { r: 3, tone: b === i % 4 ? "accent" : "ink" });
      return k.slab(X + 24, T + 22, 110 - i * 12, 14, { r: 4, tone: "shadow" }) + bars;
    };
    return {
      rest: 0,
      answer: 0.5,
      count: n,
      axis: "y",
      span: [64, 240],
      draw: (s) => {
        const p = s.v * (n - 1);
        let out = easel, under = "";
        for (let j = n - 1; j > p + 0.5; j--) under += k.slab(X + 2, T + 176 + (j - p) * 4, W - 4, 10, { r: 3, tone: j % 2 ? "shadow" : "paper" });
        out += under + k.lift(k.slab(X, T, W, 180, { r: 4 }), 7) + page(s.i);
        for (let j = 0; j < p - 0.01; j++) out += k.lift(k.slab(X + 6, T - 14 - Math.min(1, p - j) * (j + 1) * 9, W - 12, 18, { r: 6, tone: j % 2 ? "ground" : "paper" }), 3);
        return out + k.lift(k.slab(X - 16, T - 10, W + 32, 16, { r: 6, tone: "ink" }), 4);
      },
      readout: (s) => `page ${s.i + 1} of ${n}`,
    };
  },
};
