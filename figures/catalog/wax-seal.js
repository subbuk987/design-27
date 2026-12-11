export default {
  name: "wax-seal",
  domain: "security signing signature sign verify verification trust certificate contract legal identity notary",
  concept: "Pulse: a seal stamp over a wax drop on a closed letter; a tap presses the stamp and leaves an embossed wax seal. variable = whether the release or document is signed",
  verb: "pulse",
  viewBox: "0 0 480 320",
  build(k) {
    const cx = 240, cy = 206;
    // Letter seen face-on with its V flap: the flap tip is where a wax seal always sits.
    const letter = k.slab(24, 290, 432, 14, { r: 7, tone: "ground" }) +
      k.lift(k.slab(92, 116, 296, 164, { r: 6 }), 8) + k.lift(k.fold([[92, 116], [388, 116], [cx, cy]]), 6);
    // Wax spreads unevenly, so the rim is lumpy, not the even scallops of a rosette or a postage stamp.
    let rim = "", star = [];
    [[20, 18], [75, 13], [125, 20], [190, 15], [240, 21], [300, 14], [335, 17]].forEach(([a, r]) => (rim += k.disc(...k.pt(cx, cy, 50 - r / 2, a), r, "accent")));
    for (let i = 0; i < 10; i++) star.push(k.pt(cx, cy, i % 2 ? 9 : 22, i * 36));
    const wax = rim + k.disc(cx, cy, 50, "accent");
    const seal = wax + k.ring(cx, cy, 38, 7, "ink") + k.fold(star, "ink");
    const sealed = (s) => s.count > 0 || s.v > 0.5;
    return {
      rest: 0,
      answer: 1,
      draw: (s) => {
        const y = k.lerp(100, cy + 10, s.pulse);
        // A tall turned handle on a small round die: a desk seal, not a flat rubber stamp.
        return letter + (sealed(s) ? seal : wax) +
          k.lift(k.disc(cx, y - 78, 16) + k.fold([[cx - 7, y - 66], [cx + 7, y - 66], [cx + 14, y - 30], [cx - 14, y - 30]]) +
            k.slab(cx - 22, y - 32, 44, 14, { r: 7 }), 6) +
          k.slab(cx - 18, y - 18, 36, 18, { r: 4, tone: "ink" });
      },
      readout: (s) => (sealed(s) ? "sealed" : "unsealed"),
    };
  },
};
