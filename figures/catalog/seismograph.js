export default {
  name: "seismograph",
  domain: "observability alerts anomaly anomalies spikes errors detection sensor earthquake vibration",
  concept: "Pulse: a paper drum turns under a pen on a weighted arm; a tap sends a quake and the pen writes a trace that dies away. variable = size of the latest spike in errors",
  verb: "pulse",
  viewBox: "0 0 480 320",
  build(k) {
    const X0 = 76, X1 = 336, Y = 166;
    const still =
      k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) +
      k.lift(k.slab(40, 246, 400, 44, { r: 8 }) + k.slab(66, 96, 284, 140, { r: 12 }) + k.slab(404, 60, 20, 186, { r: 4 }), 7) +
      k.slab(46, 90, 22, 152, { r: 8, tone: "ink" }) + k.slab(348, 90, 22, 152, { r: 8, tone: "ink" });
    const mag = (s) => (s.count ? 2.4 + ((s.count * 1.7) % 3) : s.v * 6);
    // Trace height at drum point u (0 = under the pen, 1 = far left), tau seconds-ish since the tap; a sharp zigzag, not a sine.
    const wave = (u, tau, m) => { const t = tau - u - 0.2; return t < 0 ? 0 : m * 12 * Math.exp(-3.2 * t) * Math.asin(Math.sin(t * 64)) * 0.64; };
    return {
      rest: 0,
      answer: 1,
      draw: (s) => {
        const m = mag(s) || 4.5, tau = s.count ? 1 - s.pulse : 1, top = [], bot = [];
        const P = [];
        for (let i = 0; i <= 128; i++) P.push([k.lerp(X1, X0, i / 128), Y - wave(i / 128, tau, m)]);
        // Offset along the normal so steep zigzag strokes keep their width.
        P.forEach(([x, y], i) => {
          const a = P[Math.max(i - 1, 0)], b = P[Math.min(i + 1, 128)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) / 4;
          top.push([x - dy / l, y + dx / l]);
          bot.unshift([x + dy / l, y - dx / l]);
        });
        const py = Y - wave(0, tau, m);
        return still + k.fold(top.concat(bot), "accent") +
          k.capsule(X1, py, 414, 92, 10, "ink") + k.disc(382, 106, 26, "ink") + k.disc(X1, py, 7, "ink") + k.disc(414, 100, 8, "paper");
      },
      readout: (s) => { const m = mag(s); return m ? `mag ${m.toFixed(1)}` : "quiet"; },
    };
  },
};
