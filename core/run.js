// precog core · a run: lock a guess, wait for its round, draw, reveal, score.
// And the log: append-only, exportable, and checkable by anyone afterwards.
//
// Log entries, in order, each with seq and an ISO time t:
//   run     { run, game, source, length }
//   seal    { guess, hash, round, latest }   t is the sealed timestamp
//   beacon  { guess, round, randomness, signature, relay }
//   reveal  { guess, tier, value, timestamp, nonce, index, outcome, hits, bits }
//   end     { guesses, bits }

import { seal, checkSeal, SEAL_FORMAT } from "./commit.js";
import { drawIndex, DRAW_RULE } from "./draw.js";
import { randomHex } from "./hash.js";
import { summarize } from "./stats.js";

export const LOG_FORMAT = 1;
export const LEAD_ROUNDS = 2; // a guess is tied to the round after next

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function createRun({ game, source, length, now = () => Date.now() }) {
  const id = randomHex(4);
  const log = [];
  const results = [];
  const open = new Map(); // guess number -> { secret, hash, round, guess }
  let lastRound = 0;

  function add(type, data, t) {
    const e = Object.freeze({ seq: log.length + 1, t: t || new Date(now()).toISOString(), type, ...data });
    log.push(e);
    return e;
  }

  const s = source.info;
  add("run", { run: id, game: game.id, source: { id: s.id, chainHash: s.chainHash, period: s.period }, length });

  async function lock(guess) {
    if (!game.isGuess(guess)) throw new Error("not a guess this game knows");
    let latest = null;
    try { latest = (await source.latest()).round; } catch (e) { latest = null; }
    // The round after next, by both the beacon and this device's clock,
    // whichever is later. The beacon's latest round proves the target didn't
    // exist yet; the clock keeps the sealed timestamp before its publication
    // time even if this device's clock runs fast.
    const clockRound = source.roundAt(now());
    let round = Math.max(latest !== null ? latest : 0, clockRound) + LEAD_ROUNDS;
    if (round <= lastRound) round = lastRound + 1;
    lastRound = round;
    const n = results.length + open.size + 1;
    const timestamp = new Date(now()).toISOString();
    const { hash, secret } = await seal({ game: game.id, tier: guess.tier, value: String(guess.value), round, timestamp });
    add("seal", { guess: n, hash, round, latest }, timestamp);
    const entry = { n, guess: { tier: guess.tier, value: String(guess.value) }, secret, hash, round };
    open.set(n, entry);
    return { n, hash, round, publishAt: source.timeOf(round), clockAhead: latest !== null && clockRound > latest + 1 };
  }

  // Wait for the guess's round and fetch it. Keeps trying until it arrives;
  // a round is published whether or not anyone is watching.
  async function fetchRound(n, { onWait, signal } = {}) {
    const g = open.get(n);
    if (!g) throw new Error("no open guess " + n);
    const due = source.timeOf(g.round) + 250;
    if (due > now()) await sleep(due - now());
    let tries = 0;
    for (;;) {
      if (signal && signal.aborted) throw new Error("stopped");
      try {
        return await source.get(g.round);
      } catch (e) {
        tries++;
        if (onWait) onWait({ tries, error: e, round: g.round });
        await sleep(Math.min(15000, 700 * 2 ** Math.min(tries, 5)));
      }
    }
  }

  async function resolve(n, beacon) {
    const g = open.get(n);
    if (!g) throw new Error("no open guess " + n);
    if (beacon.round !== g.round) throw new Error("that beacon is for another round");
    add("beacon", { guess: n, round: beacon.round, randomness: beacon.randomness, signature: beacon.signature, relay: beacon.relay || null });
    const index = await drawIndex(beacon.randomness, game.N);
    const ev = game.evaluate(g.guess, index);
    const outcome = game.outcomes[index];
    add("reveal", {
      guess: n, tier: g.secret.tier, value: g.secret.value, timestamp: g.secret.timestamp, nonce: g.secret.nonce,
      index, outcome: outcome.id, hits: ev.tiers.filter((x) => x.hit).map((x) => x.tier), bits: round6(ev.bits),
    });
    open.delete(n);
    const r = { n, guess: g.guess, round: g.round, beacon, index, outcome, eval: ev };
    results.push(r);
    return r;
  }

  function end() {
    const sum = summarize(game, results);
    add("end", { guesses: results.length, bits: round6(sum.bits.total) });
    return sum;
  }

  function exportData() {
    return {
      app: "precog", format: LOG_FORMAT, game: game.id, run: id,
      seal: { hash: "SHA-256", preimage: SEAL_FORMAT },
      draw: DRAW_RULE,
      source: source.info,
      entries: log.slice(),
    };
  }

  return {
    id, log, results, game, source, length,
    get open() { return [...open.values()].map((g) => ({ n: g.n, round: g.round, hash: g.hash })); },
    lock, fetchRound, resolve, end, exportData,
    summary: () => summarize(game, results),
  };
}

const round6 = (x) => Math.round(x * 1e6) / 1e6;

// Check a whole log. Needs the game (to map an index to an outcome and score
// it) and the source (to check beacon signatures and round times). Nothing is
// fetched: every beacon carries its own signature.
export async function verifyLog(data, { game, source }) {
  const problems = [];
  const results = [];
  let checked = 0, good = 0;
  if (!data || data.app !== "precog" || !Array.isArray(data.entries)) {
    return { checked, good, pending: 0, problems: ["not a precog log"], results, summary: summarize(game, []) };
  }
  if (data.game !== game.id) problems.push(`log is for ${data.game}, not ${game.id}`);
  const head = data.entries.find((e) => e.type === "run");
  if (head && head.source && head.source.chainHash && head.source.chainHash !== source.info.chainHash) {
    problems.push("log uses a different beacon chain");
  }

  const seals = new Map(), beacons = new Map();
  let lastSeq = 0;
  for (const e of data.entries) {
    if (typeof e.seq !== "number" || e.seq <= lastSeq) problems.push(`entry ${e.seq} is out of order`);
    lastSeq = e.seq;
    if (e.type === "seal") seals.set(e.guess, e);
    else if (e.type === "beacon") beacons.set(e.guess, e);
    else if (e.type === "reveal") {
      checked++;
      const n = e.guess;
      const s = seals.get(n), b = beacons.get(n);
      const fail = (msg) => problems.push(`guess ${n}: ${msg}`);
      if (!s) { fail("revealed without a seal"); continue; }
      if (!b) { fail("revealed without a beacon"); continue; }
      if (!(s.seq < b.seq && b.seq < e.seq)) { fail("entries out of order"); continue; }
      if (b.round !== s.round) { fail("beacon is for another round"); continue; }
      if (e.timestamp !== s.t) { fail("reveal timestamp differs from the seal's"); continue; }
      const sealed = await checkSeal(s.hash, { game: data.game, tier: e.tier, value: e.value, round: s.round, timestamp: e.timestamp, nonce: e.nonce });
      if (!sealed) { fail("does not match its seal"); continue; }
      const sealedAt = Date.parse(s.t);
      if (!(sealedAt < source.timeOf(s.round))) { fail("sealed after its round was published"); continue; }
      if (s.latest !== null && s.latest !== undefined && !(s.latest < s.round)) { fail("round had already been published when sealed"); continue; }
      if (!(await source.verify(b))) { fail(`round ${b.round} fails the beacon's signature check`); continue; }
      const guess = { tier: e.tier, value: e.value };
      if (!game.isGuess(guess)) { fail("not a valid guess"); continue; }
      const index = await drawIndex(b.randomness, game.N);
      if (index !== e.index || game.outcomes[index].id !== e.outcome) { fail("drawn outcome doesn't follow from the beacon"); continue; }
      const ev = game.evaluate(guess, index);
      const hits = ev.tiers.filter((x) => x.hit).map((x) => x.tier);
      if (JSON.stringify(hits) !== JSON.stringify(e.hits) || Math.abs(ev.bits - e.bits) > 1e-5) { fail("score doesn't match"); continue; }
      good++;
      results.push({ n, guess, round: s.round, index, outcome: game.outcomes[index], eval: ev });
    }
  }
  const revealed = new Set(results.map((r) => r.n));
  let pending = 0;
  for (const n of seals.keys()) if (!revealed.has(n) && ![...data.entries].some((e) => e.type === "reveal" && e.guess === n)) pending++;
  return { checked, good, pending, problems, results, summary: summarize(game, results) };
}
