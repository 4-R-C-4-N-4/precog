# precog

Sensing a card before it's drawn.

A browser precognition game. You lock in a guess about a Minor Arcana card that
hasn't been chosen yet. Only after your guess is sealed is the card drawn, from
a public randomness beacon that nobody, you included, could have known in
advance. Anyone can check that the card didn't exist when you guessed.

You can guess as broadly or as narrowly as you like: a suit, a rank, or one
exact card. The narrower the guess, the less likely a hit, and the more it
counts against chance.

It's the sibling of [zener](https://github.com/4-R-C-4-N-4/zener). In zener the
target already exists and is sealed before you guess. Here your guess is sealed,
and the target is still in the future.

This is precog 1. Its sibling, [precog 2](#precog-2-the-i-ching), does the
same with the 64 hexagrams of the I Ching, on the same core.

## How to play

- Pick a **suit** (wands, cups, swords, pentacles, shown with their elements), a
  **rank** (ace to 10, page, knight, queen, king), or both. Both together is one
  **exact card**. The bar at the bottom shows your guess and its odds: 1 in 4,
  1 in 14 or 1 in 56. Tap a pick again to clear it, or press Escape.
- **Lock it in** (or press Enter). The guess is sealed and tied to the drand
  round after next, a few seconds away. When that round is published, the card
  is drawn from it and turned face up with its full Waite–Smith art.
- Every card goes back in the deck, so every draw has the same odds.
- A run is 25 guesses. At the end you get your bits of surprise against
  chance, each tier's hits against its odds, every card drawn, and a check of
  the whole log. **Record** shows the run as a transmission log as it happens.
  **Export log** saves it as JSON, and **Check an exported log** (under "How it
  works") verifies any saved run, offline.

## How a guess is kept honest

1. When you lock in, the page asks the beacon for its latest round and ties
   your guess to the round two after it (or two after the round your device's
   clock says is current, if that's later).
2. Your guess is sealed as SHA-256 of `game|tier|value|round|timestamp|nonce`,
   with a secret random nonce, and the hash goes in the log.
3. When the round is published, the page fetches it and checks its BLS
   signature against drand quicknet's public key, so a relay can't make one up.
   The round's randomness is the SHA-256 of that signature.
4. The card comes from the randomness by a fixed rule. Read the 32 bytes as one
   256-bit big-endian number x. If x is below floor(2^256 / 56) × 56, the card
   is x mod 56, counting wands, cups, swords, pentacles, each ace to king. If
   not, x becomes SHA-256(x) and the rule runs again. That throws away the 16
   values that would tilt the odds, so all 56 cards are exactly equally likely.
5. The guess and nonce are revealed and logged. Anyone can re-hash them, check
   the signature and redo the draw.

The browser's own randomness only makes the nonce and the run id. It never
picks a card.

## Scoring

An exact-card guess also says what suit and rank you expect, so it's scored on
all three. Guess the Queen of Cups, draw the Queen of Swords, and the rank is a
hit while the suit and card are misses.

Each guess scores **bits of surprise** for what it got right: take the tiers
that hit, count the cards that agree with the draw on all of them, and score
log2(56 / that count). A suit hit is 2 bits, a rank hit about 3.81, the exact
card about 5.81, a miss 0. Nothing counts twice: an exact hit is 5.81, not
2 + 3.81 + 5.81.

The run compares your total with what chance gives for the very guesses you
made, worked out exactly from all 56 cards (mean and spread), and shows a
z-score and p-value from a normal approximation. Each tier also shows its hits
against its own odds with an exact p-value. Because every guess is measured
against its own chance, no way of guessing is better than another.

## precog 2, the I Ching

At [/precog/iching/](https://4-r-c-4-n-4.github.io/precog/iching/). You guess
a hexagram before it's cast.

- Pick a trigram **above**, a trigram **below**, or one of each for an exact
  hexagram: 1 in 8 for a trigram, 1 in 64 for a hexagram. **By name** opens
  all 64 in King Wen order, to pick one by its number and name.
- The guess is sealed and tied to a drand round exactly as in precog 1.
- The hexagram is the last six bits of the round's randomness (x mod 64),
  from the bottom line up, 1 for yang and 0 for yin. 64 divides 2^256, so
  nothing is thrown away and every hexagram is exactly equally likely. The
  lines give its King Wen number and name.
- Scoring is by line: a trigram says three lines and a hexagram all six, and
  each line right is one bit. An exact hexagram is 6 bits, and chance gives
  3 bits a guess for a hexagram and 1.5 for a trigram. The run shows lines,
  each trigram and the hexagram against their own odds.
- No changing lines: with coins or yarrow each line is yang or yin half the
  time, so the hexagram itself has the same odds as here.
- Names: the King Wen number, the Chinese name and pinyin, and the English
  name from the Unicode standard's names for the hexagram symbols. No readings.

The plan, with the choices behind it, is in
[docs/GOALS-precog-2.md](docs/GOALS-precog-2.md). Either page can check an
exported log from either game.

## Run it locally

It's a static page with no build step and no dependencies.

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Hashing needs a secure context, so use `localhost` or https rather than a
plain http address on your network. The page needs to reach the drand relays
(api.drand.sh, api2.drand.sh, api3.drand.sh, drand.cloudflare.com).

Tests need Node 20 or later and nothing else:

```sh
npm test
```

## Layout

- `core/`: the game-agnostic precog core. The beacon source
  (`source-drand.js`, behind a small interface so another source can be swapped
  in), the unbiased draw (`draw.js`), sealing (`commit.js`), tiers, chance and
  scoring (`game.js`, `stats.js`), and the run and its log (`run.js`).
- `games/minor-arcana.js`: everything specific to precog 1. The 56 cards, the
  suit, rank and card tiers, and where the art lives.
- `games/iching.js`: everything specific to precog 2. The 64 hexagrams, the
  King Wen table, and the line, trigram and hexagram tiers.
- `games/index.js`: both games by id, so a log is checked against its own game.
- `ui/shared.js`: page parts both games share (the Record, the log check,
  export, the view switch).
- `app.js`, `index.html`, `style.css`: the precog 1 page.
- `iching/`: the precog 2 page (it also uses `style.css`).
- `cards/`: the Waite–Smith art. See `cards/README.md`.
- `vendor/`: the BLS signature check. See `vendor/README.md`.

A further game adds its own file in `games/`, registers it in
`games/index.js`, and brings its own page.

## Choices made for now

These were open in the goals; the game uses these defaults:

- **Combining tiers:** bits of surprise, as above.
- **Exact card with only the suit right:** counts the same as a suit-only hit
  (2 bits). Guessing an exact card is never worse, but it isn't better either,
  since chance is worked out for the same guesses.
- **Beacon:** drand quicknet, a round every 3 seconds.
- **Which round:** the round after next, by the beacon or this device's clock,
  whichever is later.
- **Beacon unreachable:** the guess stays locked to its round and the page
  keeps trying until the round arrives, since it's published either way.
- **Public timestamp for the seal:** not yet. The seal's time is this device's
  clock, plus the beacon's latest round at lock time. That convinces you, but
  someone else has to trust your clock.
- **Run length:** 25 guesses, like zener, decided up front so a run can't be
  stopped early on a good streak.
- **Pick buttons:** four suit icons drawn in their element's colour, and
  fourteen rank buttons (A, 2 to 10, P, Kn, Q, K). Picking both shows the exact
  card's art in the guess bar.

The full plan is in [docs/GOALS.md](docs/GOALS.md).

## License

[MIT](LICENSE). The card art is public domain; see [NOTICE](NOTICE) for where
things came from.
