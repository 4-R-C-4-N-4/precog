// precog core · outcome sets, guess tiers, chance and scoring.
//
// A game supplies only its outcomes and its tiers. Everything here works from
// those, by counting, so precog 1 (56 cards) and a later I Ching game
// (64 hexagrams) share it unchanged.
//
//   outcomes: [{ id, ... }]                 every equally likely outcome
//   tiers:    [{ id, name, classOf(o), label(value) }]
//
// A guess is { tier, value }: "the outcome's class at this tier is value".
// It covers the outcomes in that class, and its chance is that count over N.
//
// A guess also says something about every other tier whose class is the same
// for all the outcomes it covers. An exact card fixes its suit and its rank; a
// suit fixes nothing else. Those are the guess's implied tiers, and each is
// scored as a hit or a miss.
//
// Weighting by unlikeliness ("bits"): after a draw, take the tiers that hit.
// The outcomes that agree with the draw on all of them form a set S, and the
// guess scores log2(N / |S|) bits. No hit scores 0. With 56 cards a suit hit
// is 2 bits, a rank hit about 3.81, an exact card about 5.81, and hits never
// count twice. Because the score of every guess is compared with what chance
// gives for that same guess, no way of guessing is favoured.

export function defineGame({ id, title, outcomes, tiers, nameOf }) {
  if (!id || !Array.isArray(outcomes) || outcomes.length < 2) throw new Error("a game needs an id and outcomes");
  const N = outcomes.length;
  const byId = new Map(outcomes.map((o, i) => [o.id, i]));
  if (byId.size !== N) throw new Error("outcome ids must be unique");
  const tierById = new Map(tiers.map((t) => [t.id, t]));

  // class value -> indexes of the outcomes in it, per tier
  const classes = new Map();
  for (const t of tiers) {
    const m = new Map();
    outcomes.forEach((o, i) => {
      const v = String(t.classOf(o));
      if (!m.has(v)) m.set(v, []);
      m.get(v).push(i);
    });
    classes.set(t.id, m);
  }

  function covered(guess) {
    const m = classes.get(guess.tier);
    if (!m || !m.has(String(guess.value))) throw new Error(`no such guess: ${guess.tier} ${guess.value}`);
    return m.get(String(guess.value));
  }

  const chance = (guess) => covered(guess).length / N;

  function implied(guess) {
    const idx = covered(guess);
    const out = [];
    for (const t of tiers) {
      const v = String(t.classOf(outcomes[idx[0]]));
      if (idx.every((i) => String(t.classOf(outcomes[i])) === v)) {
        out.push({ tier: t.id, value: v, p: classes.get(t.id).get(v).length / N });
      }
    }
    return out;
  }

  function bitsFor(imp, outcome) {
    const hits = imp.filter((x) => String(tierById.get(x.tier).classOf(outcome)) === x.value);
    if (hits.length === 0) return { hits, bits: 0 };
    let s = 0;
    for (const o of outcomes) {
      if (hits.every((x) => String(tierById.get(x.tier).classOf(o)) === x.value)) s++;
    }
    return { hits, bits: Math.log2(N / s) };
  }

  // Everything about one guess against one drawn outcome.
  function evaluate(guess, outcomeIndex) {
    const outcome = outcomes[outcomeIndex];
    const imp = implied(guess);
    const { hits, bits } = bitsFor(imp, outcome);
    const hitSet = new Set(hits.map((h) => h.tier));
    return {
      tiers: imp.map((x) => ({ tier: x.tier, value: x.value, p: x.p, hit: hitSet.has(x.tier) })),
      bits,
    };
  }

  // Mean and variance of a guess's bits when the outcome is pure chance,
  // worked out exactly by going through every outcome.
  const distCache = new Map();
  function chanceBits(guess) {
    const key = guess.tier + "\u0000" + guess.value;
    if (distCache.has(key)) return distCache.get(key);
    const imp = implied(guess);
    let m = 0, m2 = 0;
    for (const o of outcomes) {
      const { bits } = bitsFor(imp, o);
      m += bits / N;
      m2 += (bits * bits) / N;
    }
    const d = { mean: m, variance: Math.max(0, m2 - m * m) };
    distCache.set(key, d);
    return d;
  }

  return Object.freeze({
    id, title, outcomes, tiers, N,
    tier: (tid) => tierById.get(tid),
    indexOf: (oid) => (byId.has(oid) ? byId.get(oid) : -1),
    values: (tid) => [...classes.get(tid).keys()],
    nameOf: nameOf || ((o) => o.id),
    describe: (guess) => tierById.get(guess.tier).label(String(guess.value)),
    isGuess(guess) {
      try { covered(guess); return true; } catch (e) { return false; }
    },
    covered, chance, implied, evaluate, chanceBits,
  });
}
