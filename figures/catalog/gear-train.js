export default {
  name: "gear-train",
  domain: "devtools integrations integration connectors plugins sync automation mechanics engineering ratio",
  concept: "Aim: three meshed gears; the pointer turns the big drive gear and the two others follow at their tooth ratios. variable = how a change in one service moves the connected ones",
  verb: "aim",
  viewBox: "0 0 480 320",
  build(k) {
    const h = 14;
    // Each gear: [cx, cy, root radius, teeth, phase at rest, turn per degree of the drive].
    // Phases put a tooth of one gear in the gap of the next at each contact point.
    const G = [[140, 168, 66, 16, 90, 1], [253, 168, 33, 8, 292.5, -2]];
    const [x3, y3] = k.pt(253, 168, 33 + 49.5 + h, 67.5);
    G.push([x3, y3, 49.5, 12, 247.5 + 15, 16 / 12]);
    const gear = ([cx, cy, r, n, p, m], a) => {
      const pts = [], st = 360 / n, rot = p + a * m;
      for (let i = 0; i < n; i++) {
        const c = rot + i * st;
        pts.push(k.pt(cx, cy, r, c - st * 0.32), k.pt(cx, cy, r + h, c - st * 0.17), k.pt(cx, cy, r + h, c + st * 0.17), k.pt(cx, cy, r, c + st * 0.32));
      }
      return k.fold(pts);
    };
    const back = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) + k.slab(60, 64, 360, 200, { r: 24, tone: "ground" });
    const ang = (v) => k.lerp(-180, 180, v);
    return {
      rest: 0.5,
      answer: 0.75,
      pivot: [140, 168],
      arc: [-180, 180],
      draw: (s) => {
        const a = ang(s.v), g3 = G[2];
        return back + k.lift(G.map((g) => gear(g, a)).join(""), 7) +
          G.map(([cx, cy, r]) => k.disc(cx, cy, r * 0.62, "shadow") + k.disc(cx, cy, 10, "ink")).join("") +
          k.disc(...k.pt(140, 168, 30, a), 12, "ink") + k.disc(...k.pt(g3[0], g3[1], 22, g3[4] + a * g3[5]), 9, "accent");
      },
      readout: (s) => `drive ${Math.round(ang(s.v))}°, out ${Math.round(ang(s.v) * 16 / 12)}°`,
    };
  },
};
