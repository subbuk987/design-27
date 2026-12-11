export default {
  name: "balance-scale",
  domain: "finance budget accounting spend balance legal compliance pricing comparison fairness",
  concept: "Tip: a beam with two pans; the pointer slides a weight along the beam and the beam tips, then settles. variable = budget left over or overspent",
  verb: "tip",
  viewBox: "0 0 480 320",
  build(k) {
    const cx = 240, cy = 86, L = 150;
    const stand =
      k.slab(60, 290, 360, 14, { r: 7, tone: "ground" }) +
      k.lift(k.slab(190, 264, 100, 26, { r: 6 }) + k.slab(232, 96, 16, 172), 7) +
      k.fold([[220, 104], [240, 74], [260, 104]], "shadow");
    const pan = ([x, y]) => k.cord(x, y, x - 34, y + 92, 4) + k.cord(x, y, x + 34, y + 92, 4) + k.lift(k.wedge(x, y + 92, 48, 90, 270), 5);
    const tilt = (v) => (v - 0.5) * 28;
    return {
      rest: 0.5,
      answer: 0.8,
      draw: (s) => {
        const t = tilt(s.v), wx = k.lerp(cx - L + 30, cx + L - 30, s.v);
        return stand + pan(k.pt(cx, cy, L, 90 + t)) + pan(k.pt(cx, cy, L, 270 + t)) +
          k.group(k.capsule(cx - L, cy, cx + L, cy, 14, "ink") + k.lift(k.slab(wx - 16, cy - 30, 32, 22, { r: 4, tone: "accent" }), 4), k.rot(t, cx, cy)) +
          k.disc(cx, cy, 9, "paper");
      },
      readout: (s) => { const d = Math.round((s.v - 0.5) * 40); return d > 0 ? `+${d}` : `${d}`; },
    };
  },
};
