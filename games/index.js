// Every precog game, by the id its logs carry, so one checker can verify a
// log from any of them.
import { game as minorArcana } from "./minor-arcana.js";
import { game as iching } from "./iching.js";

export const GAMES = Object.freeze({
  [minorArcana.id]: minorArcana,
  [iching.id]: iching,
});

export const gameForLog = (data) => (data && typeof data.game === "string" && GAMES[data.game]) || null;
