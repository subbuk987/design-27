export default {
  name: "funnel-jars",
  domain: "data etl ingest import transform sync sort routing queue warehouse batch",
  concept: "Tip: a funnel over three jars; pointer x angles the spout and beads stream into one jar. variable = the target table a record set lands in",
  verb: "tip",
  viewBox: "0 0 480 320",
  build(k) {
    const xs = [120, 240, 360], fill = [40, 56, 28];
    let jars = "";
    for (let j = 0; j < 3; j++) {
      const x = xs[j];
      jars += k.lift(k.slab(x - 42, 196, 84, 94, { r: 12 }) + k.slab(x - 34, 186, 68, 14, { r: 4 }), 6) + k.slab(x - 34, 282 - fill[j], 68, fill[j], { r: 6, tone: "shadow" });
    }
    const funnel = k.lift(k.slab(156, 28, 168, 16, { r: 6 }) + k.fold([[166, 44], [314, 44], [256, 108], [224, 108]]), 7);
    return {
      rest: 0.5,
      answer: 1,
      step: 0.25,
      draw: (s) => {
        const a = k.lerp(-34, 34, s.v), tip = k.pt(240, 104, 40, 180 - a), j = Math.round(s.v * 2), to = [xs[j], 274 - fill[j]];
        let beads = "";
        for (let b = 1; b < 6; b++) {
          const t = b / 6;
          beads += k.disc(k.lerp(tip[0], to[0], t), k.lerp(tip[1], to[1], t * t), 7, "accent");
        }
        return k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) + jars + beads +
          k.lift(k.capsule(240, 100, tip[0], tip[1], 20), 5) + funnel;
      },
      readout: (s) => `jar ${"ABC"[Math.round(s.v * 2)]}`,
    };
  },
};
