export default {
  name: "galton-board",
  domain: "ai machine learning inference model probability sampling statistics random chance distribution prediction",
  concept: "Pulse: pegs over bins; a tap drops a ball that bounces peg to peg into a bin, and the bins build a curve. variable = spread of sampled model outputs",
  verb: "pulse",
  viewBox: "0 0 480 320",
  build(k) {
    const cx = 240, d = 40, rows = 5;
    // Each ball's path is fixed by its number, so draw stays a pure function of s.
    const bit = (n, r) => (Math.imul(n + 7, 2654435761) >>> (r * 3 + 9)) & 1;
    const bin = (n) => { let b = 0; for (let r = 0; r < rows; r++) b += bit(n, r); return b; };
    let pegs = "";
    for (let r = 0; r < rows; r++) for (let j = 0; j <= r; j++) pegs += k.disc(cx + (j - r / 2) * d, 64 + r * 30, 6, "ink");
    let walls = "";
    for (let j = 0; j <= rows + 1; j++) walls += k.slab(cx + (j - 3) * d - 4, 212, 8, 68, { r: 2, tone: "shadow" });
    const board = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) +
      k.lift(k.slab(104, 20, 272, 266, { r: 10 }), 8) + k.fold([[206, 20], [274, 20], [248, 44], [232, 44]], "shadow") + pegs + walls;
    const n = (s) => Math.round(s.v * 20) + s.count;
    return {
      rest: 0.5,
      answer: 1,
      draw: (s) => {
        const total = n(s), landed = total - (s.pulse > 0 ? 1 : 0), h = [0, 0, 0, 0, 0, 0];
        for (let i = 1; i <= landed; i++) h[bin(i)]++;
        let out = board;
        h.forEach((c, b) => { if (c) out += k.slab(cx + (b - 3) * d + 6, 280 - Math.min(64, c * 9), 28, Math.min(64, c * 9), { r: 3, tone: "ink" }); });
        if (s.pulse > 0) {
          const t = (1 - s.pulse) * (rows + 1), m = Math.min(rows, Math.floor(t));
          const at = (q) => { let x = 0; for (let r = 0; r < q; r++) x += bit(total, r); return cx + (x - q / 2) * d; };
          out += k.disc(k.lerp(at(m), at(Math.min(rows, m + 1)), t - m), 49 + t * 30 + Math.max(0, t - 5) * 41, 9, "accent");
        }
        return out;
      },
      readout: (s) => (n(s) ? `bin ${bin(n(s)) + 1} · ${n(s)} balls` : "empty"),
    };
  },
};
