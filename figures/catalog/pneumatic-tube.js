export default {
  name: "pneumatic-tube",
  domain: "commerce orders order shipping delivery fulfilment fulfillment logistics dispatch warehouse mail parcel",
  concept: "Route: a tube network feeding four stations; the capsule shoots along the tube to the station under the pointer. variable = the dock an order is routed to",
  verb: "route",
  viewBox: "0 0 480 320",
  build(k) {
    const xs = [96, 192, 288, 384], ty = 72, sy = 196;
    let tubes = k.capsule(36, ty, 384, ty, 28), cores = k.capsule(36, ty, 384, ty, 10, "shadow"), stations = "";
    for (const x of xs) {
      tubes += k.capsule(x, ty, x, sy, 28);
      cores += k.capsule(x, ty, x, sy, 10, "shadow");
      stations += k.lift(k.slab(x - 38, sy, 76, 94, { r: 8 }), 7) + k.slab(x - 22, sy + 16, 44, 14, { r: 4, tone: "ink" });
    }
    const still = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) + k.lift(tubes + k.slab(20, ty - 24, 26, 48, { r: 6 }), 6) + cores + stations;
    return {
      rest: 0,
      answer: 2 / 3,
      count: 4,
      axis: "x",
      span: [48, 432],
      draw: (s) => {
        const x = k.lerp(xs[0], xs[3], s.v), drop = k.clamp(1 - Math.abs(s.v * 3 - s.i) * 4), y = k.lerp(ty, sy - 6, drop);
        return still + (drop > 0.5 ? k.capsule(x, y - 26, x, y, 18, "accent") : k.capsule(x - 13, y, x + 13, y, 18, "accent"));
      },
      readout: (s) => `dock ${s.i + 1}`,
    };
  },
};
