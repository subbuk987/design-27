export default {
  name: "lighthouse",
  domain: "observability uptime status incident alerts reliability on-call monitoring safety discovery",
  concept: "Aim: a tower lamp; the beam turns toward the pointer and lights a small ship when it finds it. variable = bearing of the watched service",
  verb: "aim",
  viewBox: "0 0 480 320",
  build(k) {
    const lx = 140, ly = 84, ship = 122;
    // Tower edge x at height y: the tower tapers from 112..168 at the base (y 226) to 124..156 at the top (y 106).
    const side = (y, left) => (left ? 112 : 168) + ((left ? 12 : -12) * (226 - y)) / 120;
    const band = (y0, y1) => k.fold([[side(y0, 1), y0], [side(y0, 0), y0], [side(y1, 0), y1], [side(y1, 1), y1]], "shadow");
    const tower =
      k.lift(k.fold([[64, 258], [92, 226], [188, 226], [216, 258]]) + k.fold([[112, 226], [124, 106], [156, 106], [168, 226]]) + k.slab(116, 96, 48, 12, { r: 3 }) + k.slab(126, 70, 28, 26), 7) +
      band(150, 132) + band(204, 186) + k.fold([[120, 70], [140, 50], [160, 70]], "ink") + k.disc(lx, ly, 8, "accent");
    return {
      rest: 0.25,
      answer: (ship - 50) / 90,
      pivot: [lx, ly],
      arc: [50, 140],
      draw: (s) => {
        const a = k.lerp(50, 140, s.v), found = Math.abs(a - ship) < 7;
        return k.slab(16, 258, 448, 46, { r: 8, tone: "ground" }) + k.wedge(lx, ly, 420, a - 8, a + 8, "accent") + tower +
          k.lift(k.fold([[350, 240], [412, 240], [402, 256], [360, 256]]) + k.fold([[380, 236], [380, 204], [402, 236]], found ? "ink" : "paper"), 5);
      },
      readout: (s) => `bearing ${Math.round(k.lerp(50, 140, s.v))}${Math.abs(k.lerp(50, 140, s.v) - ship) < 7 ? ", ship found" : ""}`,
    };
  },
};
