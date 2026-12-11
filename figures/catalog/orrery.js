export default {
  name: "orrery",
  domain: "ai agents agent assistant llm orchestration multi automation planning coordination astronomy",
  concept: "Pick: brass orbits on arms around a sun; the orbit under the pointer advances its planet and the inner ones follow. variable = how many agents are engaged in a run",
  verb: "pick",
  viewBox: "0 0 480 320",
  build(k) {
    const cx = 240, cy = 140, rs = [56, 112, 168], size = [12, 18, 15], base = [60, 200, 300], speed = [150, 90, 50];
    const flat = `translate(0 ${cy / 2}) scale(1 0.5)`;
    const stand = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) + k.lift(k.fold([[176, 290], [194, 264], [286, 264], [304, 290]]) + k.slab(232, cy, 16, 128), 6);
    return {
      rest: 0,
      answer: 1,
      count: 3,
      axis: "x",
      span: [280, 460],
      draw: (s) => {
        let out = stand, top = "";
        for (let j = 0; j < 3; j++) {
          const [x, y] = k.pt(cx, cy, rs[j], base[j] + s.v * 2 * speed[j]), py = cy + (y - cy) / 2;
          out += k.group(k.ring(cx, cy, rs[j] + 7, 14, j === s.i ? "accent" : "shadow"), flat);
          top += k.cord(cx, cy, x, py, 5) + k.lift(k.disc(x, py, size[j]), 4);
        }
        return out + top + k.teeth(cx, cy, 24, 8, 10, 6, "ink") + k.disc(cx, cy, 24, "ink");
      },
      readout: (s) => `orbit ${s.i + 1}`,
    };
  },
};
