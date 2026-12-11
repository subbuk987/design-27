export default {
  name: "tape-reels",
  domain: "data streams streaming events logs replay history audit recording audio media podcast",
  concept: "Scrub: two reels joined by a tape; the pointer scrubs and one reel grows as the other shrinks. variable = position in the event stream",
  verb: "scrub",
  viewBox: "0 0 480 320",
  build(k) {
    const Y = 132, X = [150, 330], total = 90;
    const deck = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) + k.lift(k.slab(40, 46, 400, 236, { r: 18 }), 8) +
      X.map((x) => k.ring(x, Y, 76, 6, "shadow")).join("") + k.slab(80, 258, 320, 10, { r: 5, tone: "ground" });
    const reel = (x, r, spin) => k.disc(x, Y, r, "ink") + k.disc(x, Y, 20) + k.teeth(x, Y, 6, 12, 3, 6, "ink", spin);
    const clock = (s) => { const t = Math.round(s.v * total); return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };
    return {
      rest: 0.2,
      answer: 0.47,
      span: [80, 400],
      draw: (s) => {
        const rl = k.lerp(68, 26, s.v), rr = k.lerp(26, 68, s.v), spin = s.v * 720;
        return deck + reel(X[0], rl, spin) + reel(X[1], rr, spin) +
          k.cord(X[0], Y + rl, 200, 234, 5) + k.cord(200, 234, 280, 234, 5) + k.cord(280, 234, X[1], Y + rr, 5) +
          k.slab(222, 224, 36, 22, { r: 4, tone: "shadow" }) + k.slab(80, 258, Math.max(10, 320 * s.v), 10, { r: 5, tone: "accent" });
      },
      readout: clock,
    };
  },
};
