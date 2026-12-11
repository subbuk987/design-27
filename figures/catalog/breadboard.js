export default {
  name: "breadboard",
  domain: "hardware iot devices electronics embedded sensors prototype circuit firmware maker",
  concept: "Route: a breadboard with a chip and four LEDs; the trace lights hop by hop from the chip to the LED under the pointer. variable = which device gets the signal",
  verb: "route",
  viewBox: "0 0 480 320",
  build(k) {
    const n = 4, lx = (j) => 214 + j * 64, ty = 196;
    let legs = "", leds = "";
    for (let j = 0; j < 3; j++) legs += k.slab(84 + j * 32, 136, 10, 12, { tone: "shadow" }) + k.slab(84 + j * 32, 212, 10, 12, { tone: "shadow" });
    const board = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) + k.lift(k.slab(40, 48, 400, 222, { r: 12 }), 8) +
      k.grid(64, 64, 8, 1, 24, 12, 22, "shadow") + k.grid(64, 242, 8, 1, 24, 12, 22, "shadow") + k.slab(56, 174, 368, 12, { r: 4, tone: "ground" }) +
      legs + k.lift(k.slab(64, 146, 120, 66, { r: 6, tone: "ink" }), 4);
    return {
      rest: 0,
      answer: 2 / 3,
      count: n,
      axis: "x",
      span: [190, 430],
      draw: (s) => {
        const p = s.v * (n - 1);
        let out = board + k.cord(184, ty, lx(n - 1), ty, 10, "shadow") + k.cord(184, ty, k.lerp(184, lx(0), Math.min(1, p + 1)) + Math.max(0, p) * 64, ty, 10, "accent");
        for (let j = 0; j < n; j++) {
          const on = j === s.i;
          out += k.cord(lx(j), ty, lx(j), 140, 6, j <= p + 0.01 ? "accent" : "shadow") + k.lift(k.slab(lx(j) - 15, 104, 30, 30, { r: 15, tone: on ? "accent" : "shadow" }) + k.slab(lx(j) - 18, 128, 36, 10, { r: 3, tone: "ink" }), 4);
        }
        return out;
      },
      readout: (s) => `led ${s.i + 1}`,
    };
  },
};
