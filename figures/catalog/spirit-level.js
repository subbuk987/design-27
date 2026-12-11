export default {
  name: "spirit-level",
  domain: "devtools lint linter quality code style formatting standards conventions review align",
  concept: "Tip: a spirit level lies on a plank over a wedge; the pointer side tips the plank and the bubble runs to the high end, centred when flat. variable = how far the code is from its lint rules",
  verb: "tip",
  viewBox: "0 0 480 320",
  build(k) {
    const cx = 240, cy = 182;
    const base = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) + k.lift(k.fold([[240, 196], [292, 290], [188, 290]]), 7);
    const tilt = (v) => (v - 0.5) * 16;
    return {
      rest: 0.5,
      answer: 0.7,
      span: [80, 400],
      draw: (s) => {
        const t = tilt(s.v), bx = cx - k.clamp(t * 7, -44, 44);
        const level =
          k.slab(56, cy - 14, 368, 18, { r: 3, tone: "shadow" }) +
          k.lift(k.slab(76, cy - 70, 328, 56, { r: 8 }), 6) +
          k.slab(76, cy - 70, 26, 56, { r: 8, tone: "ink" }) + k.slab(378, cy - 70, 26, 56, { r: 8, tone: "ink" }) +
          k.slab(118, cy - 64, 36, 44, { r: 18, tone: "ground" }) + k.slab(326, cy - 64, 36, 44, { r: 18, tone: "ground" }) +
          k.slab(178, cy - 58, 124, 32, { r: 16, tone: "ground" }) +
          k.disc(bx, cy - 42, 13, "accent") +
          k.slab(cx - 26, cy - 62, 8, 40, { tone: "ink" }) + k.slab(cx + 18, cy - 62, 8, 40, { tone: "ink" });
        return base + k.group(level, k.rot(t, cx, cy));
      },
      readout: (s) => `${Math.round(tilt(s.v) * 10) / 10}°`,
    };
  },
};
