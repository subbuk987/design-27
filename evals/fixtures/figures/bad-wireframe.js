// Fails FIG-STYLE: line art with strokes and unfilled shapes instead of Cutfold solid fills.
export default {
  name: "wire-dial",
  domain: "test",
  concept: "Aim: a dial drawn as line art. variable = load",
  verb: "aim",
  viewBox: "0 0 480 320",
  build: () => ({
    rest: 0.5, pivot: [240, 160], arc: [-90, 90],
    draw: () => '<circle cx="240" cy="160" r="100" fill="none" stroke="#000"/><line x1="240" y1="160" x2="240" y2="70" stroke="#000"/>',
    readout: (s) => `${Math.round(s.v * 100)}%`,
  }),
};
