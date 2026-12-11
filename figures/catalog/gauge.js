export default {
  name: "gauge",
  domain: "observability metrics monitoring dashboard analytics usage load capacity performance quota",
  concept: "Aim: a round dial; the needle swings toward the pointer and stops at the end of the red line. variable = load as a share of capacity",
  verb: "aim",
  viewBox: "0 0 480 320",
  build(k) {
    const cx = 240, cy = 170, A = 120;
    const still =
      k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) +
      k.lift(k.slab(200, 262, 80, 30, { r: 6 }) + k.disc(cx, cy, 124), 8) +
      k.rule(cx, cy, 104, 16, 9, -A, A, 6) +
      k.arc(cx, cy, 108, 18, A * 0.6, A, "accent");
    return {
      rest: 0.3,
      answer: 0.72,
      pivot: [cx, cy],
      arc: [-A, A],
      draw: (s) => still + k.group(k.capsule(cx, cy + 16, cx, cy - 86, 10, "ink"), k.rot(k.lerp(-A, A, s.v), cx, cy)) + k.disc(cx, cy, 15, "ink"),
      readout: (s) => `${Math.round(s.v * 100)}%`,
    };
  },
};
