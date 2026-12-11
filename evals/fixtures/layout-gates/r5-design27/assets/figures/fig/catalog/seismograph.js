export default {
  name: "seismograph",
  domain: "observability alerts anomaly anomalies spikes errors detection sensor earthquake vibration",
  concept: "Pulse: a paper drum turns under a pen on a weighted arm; a tap sends a quake and the pen writes a trace that dies away. variable = size of the latest spike in errors",
  verb: "pulse",
  viewBox: "0 0 480 320",
  build(k) {
    const X0 = 76, X1 = 336, Y = 166;
    let rules = "";
    for (let j = 0; j < 4; j++) rules += k.cord(X0 - 8, 118 + j * 32, X1 + 4, 118 + j * 32, 4, "ground");
    const still =
      k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) +
      k.lift(k.slab(40, 246, 400, 44, { r: 8 }) + k.slab(66, 96, 284, 140, { r: 12 }) + k.slab(404, 60, 20, 186, { r: 4 }), 7) +
      rules + k.slab(46, 90, 22, 152, { r: 8, tone: "ink" }) + k.slab(348, 90, 22, 152, { r: 8, tone: "ink" });
    const mag = (s) => (s.count ? 2.4 + ((s.count * 1.7) % 3) : s.v * 6);
    // Trace height at drum point u (0 = under the pen, 1 = far left), tau seconds-ish since the tap.
    const wave = (u, tau, m) => { const t = tau - u; return t < 0 ? 0 : m * 9 * Math.exp(-3.2 * t) * Math.sin(t * 40); };
    return {
      rest: 0,
      answer: 1,
      draw: (s) => {
        const m = mag(s), tau = s.count ? 1 - s.pulse : 1, top = [], bot = [];
        for (let i = 0; i <= 64; i++) {
          const x = k.lerp(X1, X0, i / 64), y = Y - wave(i / 64, tau, m);
          top.push([x, y - 4]);
          bot.unshift([x, y + 4]);
        }
        const py = Y - wave(0, tau, m);
        return still + k.fold(top.concat(bot), "accent") +
          k.capsule(X1, py, 414, 100, 8, "ink") + k.disc(386, 110, 18, "ink") + k.disc(X1, py, 7, "ink") + k.disc(414, 100, 8, "paper");
      },
      readout: (s) => { const m = mag(s); return m ? `mag ${m.toFixed(1)}` : "quiet"; },
    };
  },
};
