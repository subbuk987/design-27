export default {
  name: "projector",
  domain: "media video film movie cinema screening frames editing clips trailer",
  concept: "Scrub: a film projector with two reels throws a light wedge on a screen; the pointer scrubs and the shape in the frame changes. variable = position in the video",
  verb: "scrub",
  viewBox: "0 0 480 320",
  build(k) {
    const reel = (x, a) => k.lift(k.disc(x, 108, 40), 5) + k.disc(x, 108, 30, "shadow") + k.teeth(x, 108, 6, 22, 3, 10, "paper", a) + k.disc(x, 108, 8, "ink");
    const base = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) + k.capsule(370, 240, 370, 290, 10, "ink") +
      k.fold([[178, 194], [300, 56], [300, 236]], "accent") + k.lift(k.slab(300, 50, 140, 192, { r: 4 }), 8);
    return {
      rest: 0,
      answer: 0.5,
      span: [60, 420],
      draw: (s) => {
        const a = s.v * 720, cx = k.lerp(336, 404, s.v), w = k.lerp(48, 24, s.v), h = k.lerp(24, 64, s.v);
        return base + k.slab(cx - w / 2, 150 - h / 2, w, h, { r: Math.min(w, h) / 2 * (1 - s.v), tone: "ink" }) +
          k.cord(68, 108, 112, 160, 5) + k.cord(148, 108, 150, 160, 5) +
          k.lift(k.slab(48, 156, 130, 76, { r: 10 }) + k.slab(170, 176, 22, 36, { r: 4, tone: "ink" }) + k.slab(70, 232, 20, 58, { r: 4 }) + k.slab(136, 232, 20, 58, { r: 4 }), 7) +
          reel(68, a) + reel(150, a * 0.8);
      },
      readout: (s) => `frame ${Math.round(s.v * 240)}`,
    };
  },
};
