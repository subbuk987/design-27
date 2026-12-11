export default {
  name: "microscope",
  domain: "education science research lab biology learning study detail inspect clarity",
  concept: "Level: a microscope over a slide; the pointer height turns the focus knob and two blurred copies of the cell merge into one. variable = how clear the idea is",
  verb: "level",
  viewBox: "0 0 480 320",
  build(k) {
    const vx = 350, vy = 140;
    const scope = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) +
      k.lift(k.fold([[60, 290], [70, 262], [210, 262], [220, 290]]) + k.arc(120, 160, 84, 24, 20, 165) + k.slab(52, 196, 120, 14, { r: 4 }), 8) +
      k.slab(96, 184, 40, 12, { r: 3, tone: "accent" }) + k.lift(k.disc(vx, vy, 98), 8) + k.disc(vx, vy, 84, "ground");
    const cell = (dx, tone) => k.disc(vx + dx, vy, 38, tone) + k.disc(vx + dx + 8, vy - 6, 14, tone === "accent" ? "ink" : "paper");
    return {
      rest: 0.3,
      answer: 1,
      span: [40, 280],
      draw: (s) => {
        const dy = (1 - s.v) * -24, gap = (1 - s.v) * 34;
        return scope +
          k.lift(k.group(k.slab(98, 36, 36, 122, { r: 6 }) + k.slab(90, 24, 52, 22, { r: 5 }) + k.slab(106, 156, 20, 22, { r: 3 }), k.move(0, dy)), 6) +
          k.lift(k.disc(204, 168, 20, "ink"), 4) + k.teeth(204, 168, 12, 8, 8, 8, "paper", s.v * 180) +
          (gap > 1 ? cell(-gap, "shadow") + cell(gap, "shadow") : cell(0, "accent"));
      },
      readout: (s) => `focus ${Math.round(s.v * 100)}%`,
    };
  },
};
