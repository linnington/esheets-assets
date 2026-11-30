/*
 * Development-only DD1 maths mapping for the frozen 42-level Campaign Beta.
 *
 * The five tiers preserve DD1's proportional progression when 30 levels are
 * expanded to 42: 3 / 3 / 3 / 18 / 15 levels. Every level offers at least
 * one tray part through DD1's unchanged question flow. The
 * original early two-question challenge is mapped to Level 12; DD1's final
 * 2 / 3 / 4-question escalation is retained at Levels 40–42.
 */
window.DD2_CAMPAIGN_BETA_MATHS_PLAN = [
  { slot: 1, sourceId: "dd2-candidate-2", mathsTier: 1, mathsReserve: 1, reserveTypes: ["ramp"] },
  { slot: 2, sourceId: "dd2-candidate-3", mathsTier: 1, mathsReserve: 1, reserveTypes: ["piston"] },
  { slot: 3, sourceId: "dd2-morph-fire-demo", mathsTier: 1, mathsReserve: 1, reserveTypes: ["fireRing"] },
  { slot: 4, sourceId: "dd2-morph-ice-demo", mathsTier: 2, mathsReserve: 1, reserveTypes: ["iceRing"] },
  { slot: 5, sourceId: "dd2-candidate-9", mathsTier: 2, mathsReserve: 1, reserveTypes: ["piston", "spring"] },
  { slot: 6, sourceId: "dd2-morph-balloon-intro", mathsTier: 2, mathsReserve: 1, reserveTypes: ["balloonRing"] },
  { slot: 7, sourceId: "dd2-morph-tnt-intro", mathsTier: 3, mathsReserve: 1, reserveTypes: ["fireRing"] },
  { slot: 8, sourceId: "dd2-candidate-15", mathsTier: 3, mathsReserve: 1, reserveTypes: ["spring"] },
  { slot: 9, sourceId: "dd2-final-four-below-waterline", mathsTier: 3, mathsReserve: 1, reserveTypes: ["ironRing"] },
  { slot: 10, sourceId: "dd2-morph-balloon-logic", mathsTier: 4, mathsReserve: 1, reserveTypes: ["balloonRing"] },
  { slot: 11, sourceId: "dd2-candidate-20", mathsTier: 4, mathsReserve: 1, reserveTypes: ["conveyor"] },
  { slot: 12, sourceId: "dd2-candidate-21", mathsTier: 4, mathsReserve: 2, reserveTypes: ["seesaw", "bumper"] },
  { slot: 13, sourceId: "dd2-candidate-23", mathsTier: 4, mathsReserve: 1, reserveTypes: ["magnet"] },
  { slot: 14, sourceId: "dd2-candidate-27", mathsTier: 4, mathsReserve: 1, reserveTypes: ["domino"] },
  { slot: 15, sourceId: "dd2-candidate-29", mathsTier: 4, mathsReserve: 1, reserveTypes: ["domino"] },
  { slot: 16, sourceId: "dd2-morph-iron-logic", mathsTier: 4, mathsReserve: 1, reserveTypes: ["ironRing"] },
  { slot: 17, sourceId: "dd2-morph-tnt-chain", mathsTier: 4, mathsReserve: 1, reserveTypes: ["fireRing"] },
  { slot: 18, sourceId: "dd2-road-lead-balloon", mathsTier: 4, mathsReserve: 1, reserveTypes: ["ironRing"] },
  { slot: 19, sourceId: "dd2-fable-duck-dive", mathsTier: 4, mathsReserve: 1, reserveTypes: ["balloonRing"] },
  { slot: 20, sourceId: "dd2-candidate-24", mathsTier: 4, mathsReserve: 1, reserveTypes: ["ramp", "spring"] },
  { slot: 21, sourceId: "dd2-candidate-25", mathsTier: 4, mathsReserve: 1, reserveTypes: ["magnet"] },
  { slot: 22, sourceId: "dd2-fable-wrong-side-ramp", mathsTier: 4, mathsReserve: 1, reserveTypes: ["balloonRing"] },
  { slot: 23, sourceId: "dd2-alpha-raise-alarm", mathsTier: 4, mathsReserve: 1, reserveTypes: ["domino"] },
  { slot: 24, sourceId: "dd2-road-fire-on-ice", mathsTier: 4, mathsReserve: 1, reserveTypes: ["fireRing"] },
  { slot: 25, sourceId: "dd2-candidate-28", mathsTier: 4, mathsReserve: 1, reserveTypes: ["piston"] },
  { slot: 26, sourceId: "dd2-candidate-43", mathsTier: 4, mathsReserve: 1, reserveTypes: ["fan"] },
  { slot: 27, sourceId: "dd2-candidate-61", mathsTier: 4, mathsReserve: 1, reserveTypes: ["magnet"] },
  { slot: 28, sourceId: "dd2-candidate-64", mathsTier: 5, mathsReserve: 1, reserveTypes: ["domino"] },
  { slot: 29, sourceId: "dd2-candidate-57", mathsTier: 5, mathsReserve: 1, reserveTypes: ["fan"] },
  { slot: 30, sourceId: "dd2-final-two-against-current", mathsTier: 5, mathsReserve: 1, reserveTypes: ["balloonRing"] },
  { slot: 31, sourceId: "dd2-candidate-59", mathsTier: 5, mathsReserve: 1, reserveTypes: ["magnet"] },
  { slot: 32, sourceId: "dd2-candidate-60", mathsTier: 5, mathsReserve: 1, reserveTypes: ["piston"] },
  { slot: 33, sourceId: "dd2-morph-feather-fuse", mathsTier: 5, mathsReserve: 1, reserveTypes: ["balloonRing"] },
  { slot: 34, sourceId: "dd2-final-five-false-shortcut", mathsTier: 5, mathsReserve: 1, reserveTypes: ["fireRing"] },
  { slot: 35, sourceId: "dd2-final-four-house-doors", mathsTier: 5, mathsReserve: 1, reserveTypes: ["ironRing"] },
  { slot: 36, sourceId: "dd2-fable-make-your-own-exit", mathsTier: 5, mathsReserve: 1, reserveTypes: ["balloonRing"] },
  { slot: 37, sourceId: "dd2-fable-powder-train", mathsTier: 5, mathsReserve: 1, reserveTypes: ["balloonRing"] },
  { slot: 38, sourceId: "dd2-road-round-the-block", mathsTier: 5, mathsReserve: 1, reserveTypes: ["balloonRing"] },
  { slot: 39, sourceId: "dd2-road-long-way-home", mathsTier: 5, mathsReserve: 1, reserveTypes: ["balloonRing"] },
  { slot: 40, sourceId: "dd2-final-two-four-way-junction", mathsTier: 5, mathsReserve: 2, reserveTypes: ["iceRing", "ironRing"] },
  { slot: 41, sourceId: "dd2-road-second-wind", mathsTier: 5, mathsReserve: 3, reserveTypes: ["balloonRing", "fireRing", "ramp"] },
  { slot: 42, sourceId: "dd2-road-the-answer", mathsTier: 5, mathsReserve: 4, reserveTypes: ["iceRing", "fireRing", "balloonRing", "ironRing"] }
];
