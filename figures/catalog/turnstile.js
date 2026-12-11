export default {
  name: "turnstile",
  domain: "security access entry permission membership tickets ticketing members admission events venue",
  concept: "Pick: a three-arm turnstile beside a passage; each step of the pointer across turns it one notch and counts one entry. variable = how many people were let in",
  verb: "pick",
  viewBox: "0 0 480 320",
  build(k) {
    const hx = 190, hy = 124, L = 150, n = 6;
    const cab = (x0, x1, yl, yr) => k.fold([[x0, yl], [x1, yr], [x1, 290], [x0, 290]]);
    const still = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) +
      k.lift(cab(92, 176, 136, 112) + cab(354, 438, 112, 136), 8) +
      k.fold([[92, 136], [176, 112], [176, 126], [92, 150]], "shadow") + k.fold([[354, 112], [438, 136], [438, 150], [354, 126]], "shadow") +
      k.capsule(hx - 34, hy - 30, hx, hy, 34, "ink");
    return {
      rest: 0,
      answer: 0.6,
      count: n,
      axis: "x",
      span: [48, 432],
      draw: (s) => {
        let arms = "", dots = "";
        // Tripod arms ride a cone round an axle tilted 45 deg into the passage: the top arm is level, the other two hang down.
        for (let j = 0; j < 3; j++) {
          const t = -s.v * (n - 1) * 2.0944 + j * 2.0944, c = Math.cos(t), z = 0.7071 * Math.sin(t);
          arms += k.capsule(hx, hy, hx + L * (0.5 * (1 + c) - 0.42 * z), hy + L * (0.5 * (1 - c) - 0.2 * z), 26, "ink");
        }
        for (let j = 1; j < n; j++) dots += k.slab(116, 254 - (j - 1) * 18, 36, 10, { r: 3, tone: j <= s.i ? "accent" : "shadow" });
        return still + dots + arms + k.disc(hx, hy, 24, "ink") + k.disc(hx, hy, 9, "shadow");
      },
      readout: (s) => `in ${s.i}`,
    };
  },
};
