export default {
  name: "loom",
  domain: "devtools ci build pipeline deploy release stages workflow jobs craft textile",
  concept: "Pick: a weaving loom; the pointer picks a row, the shuttle runs to it and every row below it is woven tight. variable = the last passing stage of the build",
  verb: "pick",
  viewBox: "0 0 480 320",
  build(k) {
    const rows = 6, y = (r) => 232 - r * 32;
    const frame =
      k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) +
      k.lift(k.slab(96, 40, 18, 246, { r: 4 }) + k.slab(366, 40, 18, 246, { r: 4 }) + k.slab(84, 30, 312, 18, { r: 4 }) + k.slab(84, 258, 312, 18, { r: 4 }), 7);
    let warp = "";
    for (let j = 0; j < 9; j++) warp += k.cord(130 + j * 27.5, 52, 130 + j * 27.5, 254, 4, "shadow");
    return {
      rest: 0.4,
      answer: 0.8,
      count: rows,
      axis: "y",
      span: [64, 256],
      draw: (s) => {
        let woven = "";
        for (let r = 0; r < rows && r <= s.v * (rows - 1) + 0.01; r++) woven += k.slab(118, y(r), 244, 20, { r: 3, tone: "ink" });
        const sy = y(s.v * (rows - 1)) + 10;
        return frame + woven + warp + k.lift(k.capsule(284, sy, 344, sy, 14, "accent"), 4);
      },
      readout: (s) => `row ${s.i + 1} of ${rows}`,
    };
  },
};
