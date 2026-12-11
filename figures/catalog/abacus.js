export default {
  name: "abacus",
  domain: "finance accounting bookkeeping ledger counting tally numbers calculator tax totals",
  concept: "Pick: a frame of bead rods; the rod under the pointer slides all its beads across and the rods beside it slide fewer. variable = the ledger line in focus",
  verb: "pick",
  viewBox: "0 0 480 320",
  build(k) {
    const rods = 5, y = (j) => 244 - j * 42;
    let wires = "";
    for (let j = 0; j < rods; j++) wires += k.cord(90, y(j), 390, y(j), 6, "shadow");
    const frame = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) +
      k.lift(k.slab(62, 36, 22, 254, { r: 4 }) + k.slab(396, 36, 22, 254, { r: 4 }) + k.slab(52, 30, 376, 24, { r: 6 }) + k.slab(52, 264, 376, 24, { r: 6 }), 7) + wires;
    return {
      rest: 0.5,
      answer: 0.75,
      count: rods,
      axis: "y",
      span: [55, 265],
      draw: (s) => {
        const at = s.v * (rods - 1);
        let beads = "";
        for (let j = 0; j < rods; j++) {
          const f = k.clamp(1 - Math.abs(at - j) * 0.45) * 6, tone = Math.abs(at - j) < 0.5 ? "accent" : "ink";
          for (let b = 0; b < 6; b++) beads += k.slab(k.lerp(92 + b * 31, 358 - (5 - b) * 31, k.clamp(f - (5 - b))), y(j) - 15, 28, 30, { r: 11, tone });
        }
        return frame + beads;
      },
      readout: (s) => `rod ${s.i + 1} of ${rods}`,
    };
  },
};
