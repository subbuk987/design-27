export default {
  name: "folding-map",
  domain: "travel planning maps route itinerary navigation guide explore location directions",
  concept: "Reveal: a paper map folded in four panels; as the pointer comes near, the panels unfold one by one along their creases. variable = how much of the trip is planned",
  verb: "reveal",
  viewBox: "0 0 480 320",
  build(k) {
    const Y = 76, W = 90, H = 176;
    const seg = (x0, y0, x1, y1) => k.fold([[x0, y0 - 6], [x1, y1 - 6], [x1, y1 + 6], [x0, y0 + 6]], "accent");
    const st = (x, y, w, h, tone = "shadow") => k.slab(x, y, w, h, { tone });
    // One panel's art in its own 0..W box; the streets meet at the creases so the map reads as one sheet.
    const art = [
      st(38, 0, 10, H) + st(0, 40, W, 10) + k.slab(56, 116, 26, 44, { r: 10, tone: "ground" }) + seg(14, 134, W, 100) + k.disc(14, 134, 11, "ink"),
      st(0, 40, W, 10) + st(52, 0, 10, H) + seg(0, 100, W, 124),
      st(0, 146, W, 10) + st(24, 0, 10, H) + k.slab(46, 18, 34, 40, { r: 16, tone: "ground" }) + seg(0, 124, W, 84),
      st(0, 146, W, 10) + seg(0, 84, 60, 66),
    ];
    // Every crease stays part-folded at rest so the zigzag shows; the right-hand creases open last.
    const open = (v, i) => (i ? k.lerp(0.42, 1, k.clamp(v * 1.5 - (i - 1) * 0.25)) : 1);
    return {
      rest: 1 / 3,
      answer: 1,
      step: 1 / 3,
      pivot: [420, 160],
      reach: 360,
      draw: (s) => {
        const o = art.map((_, i) => open(s.v, i));
        let x = 240 - (W * o.reduce((a, b) => a + b)) / 2, y = 0, px = 0, py = 0, panels = "";
        art.forEach((a, i) => {
          const rise = (i % 2 ? -1 : 1) * (1 - o[i]) * 64, b = rise / W;
          panels += k.group(k.slab(0, 0, W, H, { tone: i % 2 && o[i] < 0.98 ? "ground" : "paper" }) + a, `matrix(${o[i]} ${b} 0 1 ${x} ${Y + y})`);
          px = x + o[i] * 60;
          py = Y + y + b * 60 + 66;
          x += W * o[i];
          y += rise;
        });
        const pin = k.disc(px, py - 46, 25, "ink") + k.fold([[px - 21, py - 32], [px + 21, py - 32], [px, py]], "ink") + k.disc(px, py - 46, 10, "paper");
        return k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) + k.lift(panels, 7) + pin;
      },
      readout: (s) => `${1 + Math.floor(s.v * 3 + 0.001)} of 4`,
    };
  },
};
