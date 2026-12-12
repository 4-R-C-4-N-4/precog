# Goals

## The game

- You guess a Minor Arcana card that hasn't been chosen yet. The card is drawn only after your guess is locked.
- The deck is the 56 Minor Arcana: four suits (wands, cups, swords, pentacles), each with ace to 10 and four court cards (page, knight, queen, king).
- You can guess at three levels of specificity:
  - **Suit:** wands (fire), cups (water), swords (air) or pentacles (earth). Chance is 1 in 4.
  - **Rank:** ace to 10, page, knight, queen or king, in any suit. Chance is 1 in 14.
  - **Exact card:** one of the 56. Picking a card sets its suit and rank with it. Chance is 1 in 56.
- Correctness goes by specificity: suit < rank < card. You can be partly right: guess the Queen of Cups, draw the Queen of Swords, and the rank is a hit while the suit is a miss.
- A hit is weighted by how unlikely it was, so an exact card counts for far more than a suit.
- Every run shows hits against chance plainly, for each tier: hits, expected hits, and how unlikely the score is (a z-score or p-value). Misses count as much as hits.

## The guess comes first

This turns zener around. In zener the card is drawn and sealed, then you guess. Here the guess is sealed, then the card is drawn.

- You lock in a guess. It's hashed with a timestamp and a secret nonce, and the hash goes in the log before anything is drawn.
- The guess is tied to a beacon round that hasn't been published yet.
- When that round comes out, the card is drawn from it. The guess is then revealed, and anyone can re-hash it to check it's what was locked.
- So the target really is in the future at guess time. Nothing in the browser, and nobody watching, knows it yet.

## The draw

- The card comes from a public randomness beacon, which publishes a new verifiable random value on a fixed schedule. drand is the first candidate.
- The way a beacon value becomes a card is fixed and published, so anyone can take the round number, fetch its value and get the same card.
- That mapping has no bias: each of the 56 cards is equally likely.
- The browser's own randomness is never used to pick the card.

## The log

- Every guess, its hash, the round it's tied to, the beacon value, the card drawn and the score are written to an append-only log, in order, with timestamps.
- Any line can be verified after the fact, and a whole session can be exported and checked by someone else.
- Like zener's, the log should be fun to read, like a transmission record.

## The cards

- The 56 Minor Arcana only.
- Suits carry their elements: wands fire, cups water, swords air, pentacles earth.
- No planetary, astrological or Golden Dawn attributions.

### Reusable from tiny-games

The tarot game in [tiny-games](https://github.com/4-R-C-4-N-4/tiny-games/tree/main/tarot) already has what this needs:

- **Card art:** all 56 Minor Arcana as scans of the 1909 Waite–Smith deck (art by Pamela Colman Smith, public domain, from Wikimedia Commons), resized to 300px WebP. They're in `tarot/src/cards/`, named `{suit}-{n}.webp`, where n is 1 for the ace to 10, then 11 page, 12 knight, 13 queen and 14 king. About 2 MB for the 56 (the 22 majors in that folder aren't needed).
- **Card names and ids:** `tarot/src/data.ts` has the rank names (`RANK_NAMES`), suit titles (`SUIT_TITLE`) and the same `{suit}-{n}` ids, which this game can use as-is. The upright and reversed meanings and descriptions there aren't needed.
- **Suit colors:** `tarot/src/art.ts` gives each suit a color from its element (`SUIT_HUE`: wands ember orange, cups deep blue, swords steel violet, pentacles leaf green), which would keep the two games looking related.
- tiny-games is Apache-2.0 and this repo is MIT. The scans are public domain either way; the names, ids and colors are your own code, so it's only a matter of noting where they came from.

## Hosting

- A static site with no backend, published with GitHub Pages at /precog/, the same way the other games and psy projects are.
- Linked from the Psy section of the personal site, next to antenna, remote view and zener.
- Works on a phone.
- The one outside call is reading the beacon.

## Not goals

- Accounts, a server, or storing anyone's data.
- The Major Arcana.
- Readings or card meanings. The tarot game already does that; here a card is only a target.
- Claims about what a score means. The page shows the numbers against chance and leaves the meaning to the player.

## Open questions

- How do weighted hits combine across tiers? One option is to score each hit in bits of surprise (a suit hit is 2 bits, a rank hit about 3.8, an exact card about 5.8) and compare the total against what chance gives.
- When you guess an exact card and get only the suit right, does that count the same as a suit-only guess? If it does, guessing an exact card every time is never worse, and the suit and rank tiers become a matter of taste.
- Which beacon: drand mainnet (every 30 seconds), drand quicknet (every 3 seconds), or another such as the NIST beacon as a backup?
- What happens if the beacon can't be reached? The guess could stay locked to its round and resolve later, since a round is published whether or not anyone is watching.
- Which round is a guess tied to: the next one, or one a few rounds ahead to leave room for clock drift?
- A hash and timestamp kept in your own browser prove the guess to you, but not to someone else, who has to trust your clock. Should the locked hash also go somewhere public with its own timestamp before the round?
- How long is a run: a fixed number of guesses, as zener's 25, or open-ended?
- Does the drawn card show as the Waite–Smith scan, or as a plain text card?
