// precog core: the game-agnostic layer every precog game shares.
// A game brings its outcomes and tiers (see games/minor-arcana.js); the core
// brings the beacon, the unbiased draw, the sealed guess, scoring and the log.
export { defineGame } from "./game.js";
export { drawIndex, acceptIndex, DRAW_RULE } from "./draw.js";
export { seal, checkSeal, preimage, SEAL_FORMAT } from "./commit.js";
export { drandSource, verifyQuicknetBeacon, QUICKNET, RELAYS } from "./source-drand.js";
export { createRun, verifyLog, LEAD_ROUNDS, LOG_FORMAT } from "./run.js";
export { summarize, tailAtLeast, normalTail, oneIn, fmtP } from "./stats.js";
export { sha256Hex, toHex, fromHex, hasCrypto } from "./hash.js";
