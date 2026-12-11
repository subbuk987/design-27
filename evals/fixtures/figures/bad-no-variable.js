// Fails A4: the concept does not say which product variable the figure shows.
export default {
  name: "pretty-dial",
  domain: "test",
  concept: "Aim: a nice dial that moves when you hover it.",
  verb: "aim",
  viewBox: "0 0 480 320",
  build: (k) => ({ rest: 0.5, pivot: [240, 160], arc: [-90, 90], draw: () => k.disc(240, 160, 100), readout: () => "on" }),
};
