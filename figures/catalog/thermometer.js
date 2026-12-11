export default {
  name: "thermometer",
  domain: "health vitals temperature fever clinic patient medical heat climate weather",
  concept: "Level: a glass bulb and column on a board; the pointer height sets the column and the accent marks the normal band. variable = the patient's latest reading",
  verb: "level",
  viewBox: "0 0 480 320",
  build(k) {
    const X = 240, Y0 = 214, Y1 = 58, deg = (v) => 34 + v * 8, y = (t) => k.lerp(Y0, Y1, (t - 34) / 8);
    let ticks = "";
    for (let t = 34; t <= 42; t++) ticks += k.cord(t % 2 ? 204 : 196, y(t), 214, y(t), 5);
    const still = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) +
      k.lift(k.slab(176, 26, 128, 264, { r: 22 }), 8) +
      k.slab(270, y(37.5), 14, y(36.5) - y(37.5), { r: 3, tone: "accent" }) + ticks +
      k.capsule(X, 48, X, 232, 36, "ground") + k.disc(X, 244, 32, "ground") + k.disc(X, 244, 21, "ink");
    return {
      rest: 0.35,
      answer: 0.4,
      span: [Y1, Y0],
      draw: (s) => still + k.capsule(X, 236, X, k.lerp(Y0, Y1, s.v), 14, "ink"),
      readout: (s) => {
        const t = deg(s.v);
        return `${t.toFixed(1)}°, ${t < 36.5 ? "low" : t > 37.5 ? "fever" : "normal"}`;
      },
    };
  },
};
