/*
 * Development release-candidate scoring for the frozen 42-level DD2 campaign.
 * Costs retain DD1 values for shared equipment. Starter parts are supplied by
 * the level and therefore cost zero; verifiedCosts contains player-added cost.
 * Thresholds and campaign order are human-approved and frozen.
 */
window.DD2_RELEASE_CAMPAIGN_SCORING = Object.freeze({
  version: 1,
  storageKey: "dinky-doink-2-progress-v1",
  // Permanent public landing/share URL. Never derive this from browser location.
  publicGameUrl: "https://www.esheets.io/dinky-doink-2/",
  partCosts: Object.freeze({
    ramp: 100, spring: 180, piston: 220, flap: 180, wheel: 210,
    fireRing: 140, iceRing: 140, ironRing: 140, balloonRing: 140,
    fan: 160, seesaw: 140, domino: 120, conveyor: 150,
    bumper: 170, magnet: 190
  }),
  levels: Object.freeze([
    { slot: 1, sourceId: "dd2-candidate-2", verifiedCosts: [0], gold: 0, silver: 100 },
    { slot: 2, sourceId: "dd2-candidate-3", verifiedCosts: [220], gold: 220, silver: 360 },
    { slot: 3, sourceId: "dd2-morph-fire-demo", verifiedCosts: [140], gold: 140, silver: 280 },
    { slot: 4, sourceId: "dd2-morph-ice-demo", verifiedCosts: [240], gold: 240, silver: 380 },
    { slot: 5, sourceId: "dd2-candidate-9", verifiedCosts: [180, 220], gold: 220, silver: 360, note: "Both approved spring and piston routes earn Gold." },
    { slot: 6, sourceId: "dd2-morph-balloon-intro", verifiedCosts: [300], gold: 300, silver: 440 },
    { slot: 7, sourceId: "dd2-morph-tnt-intro", verifiedCosts: [140], gold: 140, silver: 280 },
    { slot: 8, sourceId: "dd2-candidate-15", verifiedCosts: [350], gold: 350, silver: 490 },
    { slot: 9, sourceId: "dd2-final-four-below-waterline", verifiedCosts: [280], gold: 280, silver: 420 },
    { slot: 10, sourceId: "dd2-morph-balloon-logic", verifiedCosts: [400], gold: 400, silver: 540 },
    { slot: 11, sourceId: "dd2-candidate-20", verifiedCosts: [430], gold: 430, silver: 570 },
    { slot: 12, sourceId: "dd2-candidate-21", verifiedCosts: [310], gold: 310, silver: 450 },
    { slot: 13, sourceId: "dd2-candidate-23", verifiedCosts: [360], gold: 360, silver: 500 },
    { slot: 14, sourceId: "dd2-candidate-27", verifiedCosts: [220], gold: 220, silver: 360 },
    { slot: 15, sourceId: "dd2-candidate-29", verifiedCosts: [220, 380], gold: 380, silver: 520, note: "The intended fan route earns Gold; the known narrow fan-free route is not presented as optimal." },
    { slot: 16, sourceId: "dd2-morph-iron-logic", verifiedCosts: [240], gold: 240, silver: 380 },
    { slot: 17, sourceId: "dd2-morph-tnt-chain", verifiedCosts: [240], gold: 240, silver: 380 },
    { slot: 18, sourceId: "dd2-road-lead-balloon", verifiedCosts: [540], gold: 540, silver: 680 },
    { slot: 19, sourceId: "dd2-fable-duck-dive", verifiedCosts: [300], gold: 300, silver: 440 },
    { slot: 20, sourceId: "dd2-candidate-24", verifiedCosts: [290, 340], gold: 340, silver: 480, note: "Both approved schools of thought earn Gold." },
    { slot: 21, sourceId: "dd2-candidate-25", verifiedCosts: [610], gold: 610, silver: 750 },
    { slot: 22, sourceId: "dd2-fable-wrong-side-ramp", verifiedCosts: [390], gold: 390, silver: 530 },
    { slot: 23, sourceId: "dd2-alpha-raise-alarm", verifiedCosts: [500], gold: 500, silver: 640 },
    { slot: 24, sourceId: "dd2-road-fire-on-ice", verifiedCosts: [380], gold: 380, silver: 520 },
    { slot: 25, sourceId: "dd2-candidate-28", verifiedCosts: [460], gold: 460, silver: 600 },
    { slot: 26, sourceId: "dd2-candidate-43", verifiedCosts: [260], gold: 260, silver: 400 },
    { slot: 27, sourceId: "dd2-candidate-61", verifiedCosts: [520], gold: 520, silver: 660 },
    { slot: 28, sourceId: "dd2-candidate-64", verifiedCosts: [570], gold: 570, silver: 710 },
    { slot: 29, sourceId: "dd2-candidate-57", verifiedCosts: [610], gold: 610, silver: 750 },
    { slot: 30, sourceId: "dd2-final-two-against-current", verifiedCosts: [470], gold: 470, silver: 610 },
    { slot: 31, sourceId: "dd2-candidate-59", verifiedCosts: [480], gold: 480, silver: 620 },
    { slot: 32, sourceId: "dd2-candidate-60", verifiedCosts: [820], gold: 820, silver: 960 },
    { slot: 33, sourceId: "dd2-morph-feather-fuse", verifiedCosts: [280], gold: 280, silver: 420 },
    { slot: 34, sourceId: "dd2-final-five-false-shortcut", verifiedCosts: [380], gold: 380, silver: 520 },
    { slot: 35, sourceId: "dd2-final-four-house-doors", verifiedCosts: [570], gold: 570, silver: 710 },
    { slot: 36, sourceId: "dd2-fable-make-your-own-exit", verifiedCosts: [540], gold: 540, silver: 680 },
    { slot: 37, sourceId: "dd2-fable-powder-train", verifiedCosts: [540], gold: 540, silver: 680 },
    { slot: 38, sourceId: "dd2-road-round-the-block", verifiedCosts: [540], gold: 540, silver: 680 },
    { slot: 39, sourceId: "dd2-road-long-way-home", verifiedCosts: [540], gold: 540, silver: 680 },
    { slot: 40, sourceId: "dd2-final-two-four-way-junction", verifiedCosts: [580], gold: 580, silver: 720 },
    { slot: 41, sourceId: "dd2-road-second-wind", verifiedCosts: [380], gold: 380, silver: 520 },
    { slot: 42, sourceId: "dd2-road-the-answer", verifiedCosts: [660], gold: 660, silver: 800 }
  ])
});
