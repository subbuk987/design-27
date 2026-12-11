export default {
  name: "receipt-printer",
  domain: "finance invoicing invoice invoices billing receipt payments checkout retail orders",
  concept: "Level: a small printer with a paper tongue; the pointer height pulls the paper out and a printed line appears for each step. variable = number of lines on the open invoice",
  verb: "level",
  viewBox: "0 0 480 320",
  build(k) {
    const S = 196, W = [64, 112, 88, 120, 72, 104, 96];
    const body = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) +
      k.lift(k.fold([[132, S + 2], [348, S + 2], [372, 248], [108, 248]]) + k.slab(100, 244, 280, 46, { r: 8 }), 8) +
      k.slab(150, S - 4, 180, 12, { r: 6, tone: "ink" }) + k.slab(146, 258, 120, 16, { r: 8, tone: "ground" }) + k.disc(336, 266, 12, "ink");
    const len = (v) => k.lerp(18, 178, v), lines = (v) => Math.max(0, Math.floor((len(v) - 22) / 15));
    return {
      rest: 0.2,
      answer: 0.9,
      span: [S - 178, S],
      draw: (s) => {
        const L = len(s.v), top = S - L, n = lines(s.v), edge = [];
        for (let i = 0; i <= 10; i++) edge.push([170 + i * 14, top + (i % 2) * 8]);
        let ink = "";
        for (let j = 0; j < n; j++) ink += k.cord(186, top + 24 + j * 15, 186 + W[j % 7], top + 24 + j * 15, 5, j === n - 1 ? "accent" : "ink");
        return k.lift(k.fold([[170, S + 4], ...edge, [310, S + 4]]), 5) + ink + body;
      },
      readout: (s) => { const n = lines(s.v); return `${n} line${n === 1 ? "" : "s"}`; },
    };
  },
};
