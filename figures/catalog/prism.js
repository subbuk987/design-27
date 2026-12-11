export default {
  name: "prism",
  domain: "data transform analytics model segment segmentation categories split classify insight science optics",
  concept: "Aim: a beam enters a glass prism and fans out into bands of different widths; the pointer angle opens the fan. variable = how many segments the data splits into",
  verb: "aim",
  viewBox: "0 0 480 320",
  build(k) {
    const px = 262, py = 170, w = [3, 2, 4, 1, 3, 2], tones = ["accent", "ink", "shadow"];
    const glass = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) + k.capsule(20, 212, px, py, 12, "ink");
    const prism = k.lift(k.fold([[210, 70], [300, 240], [120, 240]]), 8) + k.fold([[210, 70], [228, 104], [192, 104]], "shadow");
    return {
      rest: 0.2,
      answer: 0.8,
      step: 0.25,
      pivot: [px, py],
      arc: [60, 160],
      draw: (s) => {
        const n = 2 + Math.round(s.v * 4), spread = k.lerp(8, 64, s.v), sum = w.slice(0, n).reduce((a, b) => a + b, 0);
        let a = 104 - spread / 2, fan = "";
        for (let b = 0; b < n; b++) {
          const d = (spread * w[b]) / sum;
          fan += k.wedge(px, py, 320, a, a + d, tones[b % 3]);
          a += d;
        }
        return glass + fan + prism;
      },
      readout: (s) => `${2 + Math.round(s.v * 4)} bands`,
    };
  },
};
