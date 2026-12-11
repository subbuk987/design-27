export default {
  name: "bellows",
  domain: "health breathing breath meditation wellness calm mindfulness relaxation lungs sleep",
  concept: "Level: a hand bellows with pleated sides; the pointer height opens and closes the boards; at rest it is half open. variable = how far through the breath the user is",
  verb: "level",
  viewBox: "0 0 480 320",
  build(k) {
    // Seen from above and in front: pear boards hinged at the nozzle, so the handle ends open apart.
    const X = 140, Y = 240;
    const pear = (tone, h = 1) => k.fold([[X - 6, -26], k.pt(300, 0, 104, 300), k.pt(300, 0, 104, 240), [X - 6, 26]], tone) +
      k.disc(300, 0, 104, tone) + (h ? k.capsule(390, 0, 440, 0, 44, tone) : "");
    const flat = (m, a, sc = 1) => k.group(k.group(m, `translate(0 ${Y}) scale(1 .44) translate(300 0) scale(${sc}) translate(-300 0)`), k.rot(-a, X, Y));
    const hole = (a) => flat(k.disc(436, 0, 11, "ink"), a);
    const nozzle = k.fold([[X + 4, Y - 20], [X + 4, Y + 20], [22, Y + 5], [22, Y - 5]], "ink") + k.slab(X - 22, Y - 24, 24, 48, { r: 6, tone: "ink" });
    const ground = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" });
    return {
      rest: 0.5,
      answer: 0.85,
      span: [40, 280],
      draw: (s) => {
        const a = k.lerp(10, 36, s.v);
        let folds = "";
        for (let i = 1; i < 4; i++) folds += flat(pear(i % 2 ? "accent" : "shadow", 0), (a * i) / 4, i % 2 ? 1 : 0.84);
        return ground + k.lift(flat(pear(), 0), 6) + hole(0) + folds + nozzle + k.lift(flat(pear(), a), 6) + hole(a);
      },
      readout: (s) => `inhale ${Math.round(s.v * 100)}%`,
    };
  },
};
