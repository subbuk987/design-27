export default {
  name: "fader-bank",
  domain: "media audio music mixing sound studio volume levels channels",
  concept: "Pick: a bank of eight channel faders; the fader under the pointer rises to the top and its neighbours rise less by distance. variable = the loudest channel in the mix",
  verb: "pick",
  viewBox: "0 0 480 320",
  build(k) {
    const n = 8, x = (j) => 96 + j * 41, top = 64, bot = 244;
    let slots = "";
    for (let j = 0; j < n; j++) slots += k.cord(x(j), top, x(j), bot, 8, "ink") + k.slab(x(j) - 12, 256, 24, 10, { r: 3, tone: "shadow" });
    const desk = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) + k.lift(k.slab(56, 36, 368, 248, { r: 14 }), 8) + slots;
    return {
      rest: 0.43,
      answer: 0.57,
      count: n,
      axis: "x",
      span: [76, 404],
      draw: (s) => {
        const c = s.v * (n - 1);
        let caps = "";
        for (let j = 0; j < n; j++) {
          const y = k.lerp(bot - 20, top - 8, Math.max(0.15, 1 - Math.abs(j - c) / 3));
          caps += k.lift(k.slab(x(j) - 17, y, 34, 28, { r: 5, tone: j === s.i ? "accent" : "paper" }), 4) + k.slab(x(j) - 13, y + 11, 26, 6, { r: 2, tone: "ink" });
        }
        return desk + caps;
      },
      readout: (s) => `ch ${s.i + 1}`,
    };
  },
};
