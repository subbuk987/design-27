export default {
  name: "balloon",
  domain: "travel trips vacation holiday adventure booking flights tourism leisure",
  concept: "Level: a hot-air balloon with sandbags; the pointer height sets the altitude and a bag drops at each level it climbs. variable = how far along the trip is",
  verb: "level",
  viewBox: "0 0 480 320",
  build(k) {
    const cx = 240, bags = 4;
    const still = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) + k.lift(k.disc(96, 110, 18) + k.disc(120, 100, 24) + k.disc(144, 112, 16) + k.slab(78, 110, 84, 18, { r: 9 }), 4);
    return {
      rest: 0,
      answer: 0.75,
      step: 0.25,
      draw: (s) => {
        const y = k.lerp(150, 72, s.v), up = Math.floor(s.v * bags + 0.001);
        let hang = "", down = "";
        for (let b = 0; b < bags; b++) {
          const bx = cx + (b < 2 ? -52 + b * 16 : 10 + b * 16);
          if (b < up) down += k.slab(300 + b * 32, 272, 26, 18, { r: 6, tone: "shadow" });
          else hang += k.cord(bx + 6, y + 112, bx + 6, y + 120, 4) + k.slab(bx, y + 118, 13, 16, { r: 4, tone: "shadow" });
        }
        const env = k.disc(cx, y, 66) + k.fold([[cx - 62, y + 24], [cx + 62, y + 24], [cx + 20, y + 96], [cx - 20, y + 96]]);
        const gores = k.capsule(cx, y - 60, cx, y + 92, 26, "shadow") + k.fold([[cx - 40, y - 52], [cx - 30, y - 56], [cx - 10, y + 96], [cx - 20, y + 96], [cx - 60, y + 10]], "shadow") +
          k.fold([[cx + 40, y - 52], [cx + 30, y - 56], [cx + 10, y + 96], [cx + 20, y + 96], [cx + 60, y + 10]], "shadow");
        return still + down + k.lift(env, 7) + gores + k.cord(cx - 20, y + 96, cx - 16, y + 112, 4) + k.cord(cx + 20, y + 96, cx + 16, y + 112, 4) +
          k.fold([[cx - 8, y + 100], [cx, y + 86], [cx + 8, y + 100]], "accent") + hang + k.lift(k.slab(cx - 22, y + 110, 44, 26, { r: 4, tone: "ink" }), 4);
      },
      readout: (s) => `alt ${Math.floor(s.v * bags + 0.001)}`,
    };
  },
};
