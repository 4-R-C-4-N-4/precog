# Goals: precog 2, the I Ching

Precog 2 is the second game on the precog core. Precog 1 asks you to sense a
Minor Arcana card before it's drawn; precog 2 asks you to sense a hexagram.
Everything that makes precog 1 honest carries over unchanged: the guess is
sealed first, the outcome comes later from a public beacon, every draw is
independent, and the score is held up against chance.

This file is the plan. The four choices that were open (how a hexagram is
picked, scoring by line, changing lines, and where it lives) were settled on
2026-12-12: all four as suggested below. They're marked **settled**.

## The game

- You guess a hexagram that hasn't been cast yet. It's cast only after your
  guess is locked.
- Every cast is independent, like precog 1: each of the 64 hexagrams is
  equally likely every time, and the exact hexagram is always 1 in 64.
- The outcome set is the 64 hexagrams of the King Wen sequence, each with its
  number (1 to 64), its name, and its two trigrams.
- You can guess broadly or narrowly, and a narrower guess counts for more when
  it hits (see Tiers).
- A run is 25 guesses, like precog 1 and zener, fixed before the run starts.

## What a hexagram is here

Only the structure that every edition agrees on:

- Six lines, counted from the bottom (line 1) to the top (line 6). Each line
  is yang (solid) or yin (broken).
- The bottom three lines are the lower trigram, the top three the upper
  trigram. There are 8 trigrams: heaven, lake, fire, thunder, wind, water,
  mountain and earth (Qian, Dui, Li, Zhen, Xun, Kan, Gen, Kun).
- Each hexagram has its King Wen number and its traditional name.

Left out, as the planetary and Golden Dawn layers were left out of precog 1:
the judgements and line texts, trigram family roles, compass directions and
seasons, the two trigram arrangements, five-element correspondences, nuclear
hexagrams, and any reading. A hexagram is only a target.

**Names.** Translations differ, so the page uses one neutral, published
source: the number, the Chinese name in characters and pinyin, and the English
name from the Unicode standard's names for the hexagram symbols (for example
1 Qián 乾, "the creative heaven"; 2 Kūn 坤, "the receptive earth"; 3 Zhūn 屯,
"difficulty at the beginning"). Trigrams are named by their image (heaven,
lake and so on) with their pinyin.

## How the beacon becomes a hexagram

The draw is the core's, unchanged: the round's 32 random bytes are read as a
256-bit number x, and the outcome index is x mod 64. Because 64 divides 2^256
exactly, no value is ever thrown away, and every hexagram is exactly equally
likely.

The index is the hexagram's six lines, written in binary:

- bit 0 (the lowest) is line 1, the bottom line, up to bit 5, which is
  line 6, the top line;
- a 1 is yang (solid), a 0 is yin (broken);
- so index 63 is six yang lines, hexagram 1, and index 0 is six yin lines,
  hexagram 2.

In other words, the six lines are the last six bits of the round's
randomness, read bottom to top. A fixed, published table turns the six lines
into the King Wen number and name. Anyone with the round number can fetch its
randomness and see the same six lines.

This also matches traditional casting for the hexagram itself: with three
coins or with yarrow stalks, each line comes out yang or yin half the time, so
the hexagram they produce is uniform over the 64, as here.

## Tiers and odds

A guess can be a trigram or a whole hexagram:

| Guess           | Covers         | Chance  | Bits on a hit |
| --------------- | -------------- | ------- | ------------- |
| Lower trigram   | 8 hexagrams    | 1 in 8  | 3             |
| Upper trigram   | 8 hexagrams    | 1 in 8  | 3             |
| Exact hexagram  | 1 hexagram     | 1 in 64 | 6             |

A hexagram guess also says what you expect of each trigram, so it's scored on
both, the way an exact card in precog 1 is scored on its suit and rank.

**Settled: partial credit by line.** The core can also score each of the six
lines as its own 1 in 2 tier, with no code changes (I checked this against
the core). Then a guess scores one bit for every line it gets right, and
nothing counts twice:

- an exact hexagram guess that gets 4 of 6 lines right scores 4 bits, and an
  exact hit scores 6;
- a trigram guess scores 0 to 3 bits by how many of its three lines match;
- chance gives 3 bits on average for a hexagram guess, and 1.5 for a trigram.

Without it, only whole trigrams and whole hexagrams score: a hexagram guess
that's one line off in each trigram scores 0.

Settled: **scoring by line**. Lines are what a hexagram is made of, so this
is the most natural unit of "how close was it", every guess gives more data
for the stats, and a run of 25 becomes more sensitive to a real effect. The
cost is that near-misses score, so a hit on the exact hexagram stands out less
on the scoreboard (6 bits against a chance average of 3).

## Picking a hexagram

**Settled: how a hexagram is picked.** Three ways, and they can be combined:

1. **Two trigrams.** Eight lower-trigram buttons and eight upper-trigram
   buttons, each showing the trigram's three lines and its image. Pick one for
   a trigram guess, or one of each for an exact hexagram, which then appears
   in the guess bar with its number and name. This is the same feel as
   precog 1's suit and rank rows, and 16 buttons fit on a phone.
2. **Line by line.** A hexagram of six lines that you tap from the bottom up,
   each one cycling yang, yin, or open. Any pattern is a guess: k lines set is
   1 in 2^k. This is the freest way to guess, and it's how a hexagram is
   built when it's cast. It needs one change to the core (a guess made of
   several constraints, see below), and a guess like "lines 2 and 5 yang"
   reads less clearly than "heaven below".
3. **The chart.** All 64 hexagrams in an 8 by 8 grid, by number and name.
   Good for picking a hexagram you have in mind by name, but on a phone it's
   64 small targets, and it only makes exact guesses.

Settled: **two trigrams** as the main way, with **the chart** behind a
"By name" button for anyone who thinks in hexagrams. Line by line could
come later, since the core change it needs is small and doesn't affect the
others.

## Changing lines

**Settled: whether changing lines are in.** Traditional casting gives each line
one of four values (old yin, young yang, young yin, old yang), and the old
lines change to make a second hexagram. Those four aren't equally likely
(with coins they're 1/8, 3/8, 3/8, 1/8; with yarrow 1/16, 5/16, 7/16, 3/16),
so the outcomes stop being 64 equally likely ones.

The core could do it by drawing each line from equally likely pieces (3 coin
tosses or 16 yarrow sixteenths per line), but it adds a second hexagram, a
choice of method, and more tiers to explain.

Settled: **changing lines are left out** of precog 2. The game is about
sensing the hexagram; the cast hexagram is already uniform under both
traditional methods, so nothing is lost by leaving them out, and they can be
added later as their own tier.

## Where it lives

The repo serves precog 1 at the root, https://4-r-c-4-n-4.github.io/precog/,
from `index.html` and `app.js`.

**Settled: where precog 2 goes.**

1. **Its own folder:** https://4-r-c-4-n-4.github.io/precog/iching/, from
   `iching/index.html`, sharing `core/` from the repo root. Precog 1 stays
   where it is, so the link on the Psy section and its share preview keep
   working. Each page gets a small "precog 1 · precog 2" switch in its header.
2. **A picker at the root:** /precog/ becomes a page that offers both games,
   and precog 1 moves to /precog/arcana/. Tidier as more games come, but the
   address the Psy card and its share preview point to would change.
3. **Its own repo:** would mean copying the core, which is what the two-layer
   design was meant to avoid.

Settled: **its own folder**. It changes nothing that's already live, and a
picker page can still be added at the root later without moving anything.

## Visuals

- **The hexagram** is drawn as six bars in SVG, not with the Unicode hexagram
  characters, which many phones show badly or not at all. No art files or
  licences are needed.
- **The cast** builds the hexagram from the bottom line up, one line at a
  time, when the round arrives, then shows its number and name. It respects
  reduced motion, as precog 1 does.
- **Trigram buttons** show the three lines and the image's name, in the same
  dark, gold-on-black look as precog 1, so the two read as siblings.
- **Results** show the run's hexagrams as a strip of small figures, each
  guess's lines marked right or wrong.
- **Share preview:** its own image and tags for /iching/, like the other
  psy pages.

## What the core needs

For the defaults suggested above (two trigrams, the chart, scoring by line),
**nothing in the core changes**. Precog 2 brings its own
`games/iching.js` (the 64 hexagrams, the King Wen table, the line, trigram and
hexagram tiers) and its own page. The core's tests already run a 64-hexagram
set, and I checked line scoring against the core as it is.

Small changes around it:

- **The log checker** takes the game from the log's own `game` id, so one
  checker can verify a precog 1 or a precog 2 run.
- **Shared page parts.** `ui/shared.js` holds the pieces both pages need:
  the Record (transmission log), the Table and Record switch, the log check
  and export. Each page keeps its own pick buttons, lock and reveal, since
  those draw its own game. Precog 1's page now uses the shared module; its
  tests and a full run through it were checked with that change.

Only if line-by-line picking is chosen:

- **A guess of several constraints.** A guess becomes a set of tier values
  (for example line 2 yang and line 5 yang), covering the outcomes that meet
  all of them. The seal, the log and the checker carry the set. Precog 1's
  guesses are sets of one, so its logs stay valid.

## Not goals

- Readings, judgements, line texts or meanings. A hexagram is only a target.
- Contested correspondences, as above.
- Claims about what a score means. The page shows the numbers against chance
  and leaves the meaning to the player.
- Accounts, a server, or storing anyone's data.

## Other choices, kept from precog 1

- The beacon: drand quicknet, with its signature checked.
- The round: the round after next, by the beacon or the device's clock,
  whichever is later.
- If the beacon can't be reached, the guess stays locked to its round and the
  page keeps trying.
- The seal: SHA-256 of `game|tier|value|round|timestamp|nonce`, with the game
  id `precog-2`.
