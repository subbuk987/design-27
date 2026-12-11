export default {
  name: "piano-roll",
  domain: "ai generation generative music composer sequence score song creative automation",
  concept: "Scrub: a punched paper roll over a keyboard; the pointer scrubs the roll and the keys under its holes go down. variable = position in the generated sequence",
  verb: "scrub",
  viewBox: "0 0 480 320",
  build(k) {
    const X = 100, top = 52, bot = 192, rh = 28, lanes = 7, bars = 16;
    const hole = (q, j) => ((Math.imul(q * 7 + j + 3, 2246822519) >>> 11) & 7) < 3;
    let black = "";
    for (const j of [0, 1, 3, 4, 5]) black += k.slab(X + j * 40 + 28, 214, 24, 40, { r: 3, tone: "ink" });
    const still = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) + k.lift(k.slab(84, 30, 312, 256, { r: 12, tone: "shadow" }), 8) +
      k.slab(X, top, 280, bot - top) + k.capsule(X - 8, top - 4, X + 288, top - 4, 22, "ink");
    return {
      rest: 0.2,
      answer: 0.55,
      span: [X, X + 280],
      draw: (s) => {
        const off = s.v * bars * rh, q0 = Math.floor(off / rh);
        let holes = "", keys = "";
        for (let q = q0; q < q0 + 7; q++) for (let j = 0; j < lanes; j++) {
          if (!hole(q, j)) continue;
          const y = bot - 12 - (q * rh - off) - 16, y0 = Math.max(top + 10, y), y1 = Math.min(bot - 12, y + 16);
          if (y1 - y0 > 2) holes += k.slab(X + j * 40 + 12, y0, 16, y1 - y0, { r: 3, tone: "ink" });
        }
        for (let j = 0; j < lanes; j++) {
          const on = hole(Math.floor((off + 4) / rh), j);
          keys += k.slab(X + j * 40 + 2, 206 + (on ? 4 : 0), 36, 72, { r: 4, tone: on ? "accent" : "paper" });
        }
        return still + holes + k.slab(X - 6, bot - 12, 292, 12, { r: 4, tone: "ink" }) + keys + black;
      },
      readout: (s) => `bar ${1 + Math.min(bars - 1, Math.floor(s.v * bars))}`,
    };
  },
};
