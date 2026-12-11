export default {
  name: "pill-organiser",
  domain: "health medication medicine pharmacy prescription reminders dose doses weekly schedule care",
  concept: "Pick: a weekly pill box with seven lids; the lid under the pointer flips open and shows that day's pills. variable = the dose due on the chosen day",
  verb: "pick",
  viewBox: "0 0 480 320",
  build(k) {
    const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"], pills = [2, 1, 3, 2, 1, 2, 3];
    const x = (j) => 46 + j * 56, T = 150, H = 76;
    const box = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) + k.lift(k.slab(36, 138, 408, 110, { r: 12 }), 8) + k.slab(36, 252, 408, 12, { r: 6, tone: "shadow" });
    return {
      rest: 0,
      answer: 2 / 6,
      count: 7,
      axis: "x",
      span: [46, 438],
      draw: (s) => {
        const at = s.v * 6;
        let out = box;
        for (let j = 0; j < 7; j++) {
          const o = k.clamp(1 - Math.abs(at - j)), X = x(j);
          if (o > 0.02) {
            out += k.slab(X, T, 50, H, { r: 6, tone: "ground" });
            for (let p = 0; p < pills[j]; p++) out += k.capsule(X + 14, T + 18 + p * 20, X + 36, T + 18 + p * 20, 12, "accent");
            out += k.lift(k.slab(X, T - 62 * o, 50, 62 * o, { r: 6, tone: "shadow" }), 3);
          }
          if (o < 0.98) out += k.lift(k.slab(X, T, 50, H * (1 - o), { r: 6 }), 3) + k.slab(X + 17, T + H * (1 - o) - 12, 16, 8, { r: 4, tone: "ink" });
        }
        return out;
      },
      readout: (s) => `${days[s.i]}, ${pills[s.i]} pill${pills[s.i] > 1 ? "s" : ""}`,
    };
  },
};
