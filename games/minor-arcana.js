// precog 1 · the Minor Arcana.
// This file is everything specific to precog 1: the 56 cards, the suit, rank
// and card tiers, and where the art lives. The rest comes from ../core.
//
// Card ids, rank names and suit titles follow the tarot game in tiny-games
// (github.com/4-R-C-4-N-4/tiny-games, tarot/src/data.ts, Apache-2.0), and the
// suit hues follow its tarot/src/art.ts (SUIT_HUE).

import { defineGame } from "../core/game.js";

export const SUITS = ["wands", "cups", "swords", "pentacles"];
export const SUIT_TITLE = { wands: "Wands", cups: "Cups", swords: "Swords", pentacles: "Pentacles" };
export const ELEMENT = { wands: "fire", cups: "water", swords: "air", pentacles: "earth" };
export const SUIT_HUE = { wands: 18, cups: 210, swords: 265, pentacles: 130 };

export const RANK_NAMES = ["Ace", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Page", "Knight", "Queen", "King"];
export const RANK_SHORT = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "P", "Kn", "Q", "K"];

// n is 1 for the ace up to 10, then 11 page, 12 knight, 13 queen, 14 king.
export const CARDS = SUITS.flatMap((suit) =>
  RANK_NAMES.map((rank, i) => ({
    id: `${suit}-${i + 1}`,
    suit,
    n: i + 1,
    name: `${rank} of ${SUIT_TITLE[suit]}`,
  })),
);

export const artFor = (card) => `cards/${card.id}.webp`;

export const game = defineGame({
  id: "precog-1",
  title: "precog 1 · Minor Arcana",
  outcomes: CARDS,
  nameOf: (c) => c.name,
  tiers: [
    {
      id: "suit",
      name: "suit",
      classOf: (c) => c.suit,
      label: (v) => `${SUIT_TITLE[v]} (${ELEMENT[v]})`,
    },
    {
      id: "rank",
      name: "rank",
      classOf: (c) => String(c.n),
      label: (v) => `${RANK_NAMES[Number(v) - 1]} of any suit`,
    },
    {
      id: "card",
      name: "exact card",
      classOf: (c) => c.id,
      label: (v) => CARDS.find((c) => c.id === v).name,
    },
  ],
});

// The guess for a choice of suit, rank or both (both = an exact card).
export function guessFrom(suit, rank) {
  if (suit && rank) return { tier: "card", value: `${suit}-${rank}` };
  if (suit) return { tier: "suit", value: suit };
  if (rank) return { tier: "rank", value: String(rank) };
  return null;
}
