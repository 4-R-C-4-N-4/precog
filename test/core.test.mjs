// Run with: node --test test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";

import { acceptIndex, drawIndex } from "../core/draw.js";
import { seal, checkSeal } from "../core/commit.js";
import { defineGame } from "../core/game.js";
import { tailAtLeast, normalTail, summarize } from "../core/stats.js";
import { verifyQuicknetBeacon, QUICKNET, drandSource } from "../core/source-drand.js";
import { createRun, verifyLog } from "../core/run.js";
import { game, CARDS, guessFrom } from "../games/minor-arcana.js";

const sha = (b) => createHash("sha256").update(b).digest();

// A published quicknet round (test vector from drand-verify).
const ROUND_123 = {
  round: 123,
  signature: "b75c69d0b72a5d906e854e808ba7e2accb1542ac355ae486d591aa9d43765482e26cd02df835d3546d23c4b13e0dfc92",
  randomness: "fb8f7bc29bf24db51871ec8c79f3a1e4bd0557bc0dfcee9ed1d924e69d1c60dc",
};

// ---------- the draw ----------

test("draw rule is exactly uniform: every index equally likely at small widths", () => {
  for (const bits of [4, 6, 8]) {
    for (let n = 1; n <= 1 << bits; n++) {
      const counts = new Array(n).fill(0);
      let rejected = 0;
      for (let x = 0n; x < 1n << BigInt(bits); x++) {
        const i = acceptIndex(x, n, bits);
        if (i === null) rejected++;
        else counts[i]++;
      }
      assert.ok(counts.every((c) => c === counts[0]), `bits ${bits}, n ${n}`);
      assert.equal(rejected, (1 << bits) % n);
    }
  }
});

test("draw is deterministic and in range", async () => {
  for (let k = 0; k < 200; k++) {
    const r = randomBytes(32).toString("hex");
    const a = await drawIndex(r, 56);
    assert.equal(a, await drawIndex(r, 56));
    assert.ok(a >= 0 && a < 56);
  }
});

test("draw matches the published rule for a plain value", async () => {
  const r = "00".repeat(31) + "39"; // 57
  assert.equal(await drawIndex(r, 56), 1);
  const x = BigInt("0x" + ROUND_123.randomness);
  assert.equal(await drawIndex(ROUND_123.randomness, 56), Number(x % 56n));
});

test("draw rehashes values above the last whole multiple of n", async () => {
  // 2^256 mod 56 = 16, so the top 16 values are rejected for 56 outcomes.
  const top = "ff".repeat(32);
  assert.equal(acceptIndex(BigInt("0x" + top), 56), null);
  const next = BigInt("0x" + sha(Buffer.from(top, "hex")).toString("hex"));
  assert.equal(await drawIndex(top, 56), Number(next % 56n));
  // the last accepted value is 2^256 - 17
  const last = (1n << 256n) - 17n;
  assert.equal(acceptIndex(last, 56), Number(last % 56n));
  assert.equal(acceptIndex(last + 1n, 56), null);
});

test("draw over many random values looks flat (chi-square)", async () => {
  const n = 56, trials = 56 * 400;
  const counts = new Array(n).fill(0);
  for (let k = 0; k < trials; k++) counts[await drawIndex(randomBytes(32), n)]++;
  const e = trials / n;
  const chi = counts.reduce((a, c) => a + (c - e) ** 2 / e, 0);
  assert.ok(chi < 110, `chi-square ${chi.toFixed(1)} with 55 df`); // p ~ 1e-5
});

// ---------- the beacon ----------

test("a real quicknet round passes its signature check", async () => {
  assert.equal(await verifyQuicknetBeacon(ROUND_123), true);
});

test("a beacon with the wrong round, randomness or signature fails", async () => {
  assert.equal(await verifyQuicknetBeacon({ ...ROUND_123, round: 124 }), false);
  assert.equal(await verifyQuicknetBeacon({ ...ROUND_123, randomness: "00".repeat(32) }), false);
  const sig = ROUND_123.signature.slice(0, -2) + "93";
  assert.equal(await verifyQuicknetBeacon({ ...ROUND_123, signature: sig, randomness: sha(Buffer.from(sig, "hex")).toString("hex") }), false);
});

test("round times follow quicknet's genesis and period", () => {
  const src = drandSource();
  assert.equal(src.timeOf(1), QUICKNET.genesis * 1000);
  assert.equal(src.roundAt(QUICKNET.genesis * 1000), 1);
  assert.equal(src.roundAt(QUICKNET.genesis * 1000 + 2999), 1);
  assert.equal(src.roundAt(QUICKNET.genesis * 1000 + 3000), 2);
  assert.equal(src.roundAt(src.timeOf(5000)), 5000);
});

test("the source falls through to the next relay and refuses a forged round", async () => {
  const calls = [];
  const fetchFn = async (url) => {
    calls.push(url);
    if (url.startsWith("https://a")) return { ok: false, status: 500 };
    if (url.includes("/public/123")) return { ok: true, json: async () => ROUND_123 };
    if (url.includes("/public/124")) return { ok: true, json: async () => ({ ...ROUND_123, round: 124 }) };
    return { ok: true, json: async () => ({ round: 999 }) };
  };
  const src = drandSource({ relays: ["https://a.example", "https://b.example"], fetchFn });
  const b = await src.get(123);
  assert.equal(b.relay, "https://b.example");
  assert.equal(calls.length, 2);
  await assert.rejects(src.get(124), /signature/);
});

// ---------- sealing ----------

test("a seal checks out only with the exact guess, round and nonce", async () => {
  const { hash, secret } = await seal({ game: "precog-1", tier: "card", value: "cups-13", round: 900 });
  assert.equal(await checkSeal(hash, secret), true);
  assert.equal(await checkSeal(hash, { ...secret, value: "cups-12" }), false);
  assert.equal(await checkSeal(hash, { ...secret, round: 901 }), false);
  assert.equal(await checkSeal(hash, { ...secret, nonce: "00" }), false);
});

// ---------- tiers and scoring ----------

test("precog 1 chances: suit 1/4, rank 1/14, card 1/56", () => {
  assert.equal(game.N, 56);
  assert.equal(game.chance(guessFrom("cups", null)), 1 / 4);
  assert.equal(game.chance(guessFrom(null, 13)), 1 / 14);
  assert.equal(game.chance(guessFrom("cups", 13)), 1 / 56);
});

test("an exact card implies its suit and rank; a suit implies nothing else", () => {
  assert.deepEqual(game.implied(guessFrom("cups", 13)).map((x) => x.tier), ["suit", "rank", "card"]);
  assert.deepEqual(game.implied(guessFrom("cups", null)).map((x) => x.tier), ["suit"]);
  assert.deepEqual(game.implied(guessFrom(null, 2)).map((x) => x.tier), ["rank"]);
});

test("partial hits: Queen of Cups against Queen of Swords is a rank hit, suit miss", () => {
  const ev = game.evaluate(guessFrom("cups", 13), game.indexOf("swords-13"));
  const byTier = Object.fromEntries(ev.tiers.map((x) => [x.tier, x.hit]));
  assert.deepEqual(byTier, { suit: false, rank: true, card: false });
  assert.ok(Math.abs(ev.bits - Math.log2(14)) < 1e-12);
});

test("bits: suit 2, rank log2 14, card log2 56, miss 0, never counted twice", () => {
  const q = guessFrom("cups", 13);
  assert.equal(game.evaluate(q, game.indexOf("cups-13")).bits, Math.log2(56));
  assert.equal(game.evaluate(q, game.indexOf("cups-2")).bits, 2);
  assert.equal(game.evaluate(q, game.indexOf("wands-2")).bits, 0);
  assert.equal(game.evaluate(guessFrom("cups", null), game.indexOf("cups-2")).bits, 2);
});

test("chance bits are exact means over all 56 cards", () => {
  const suit = game.chanceBits(guessFrom("cups", null));
  assert.ok(Math.abs(suit.mean - 0.5) < 1e-12);
  assert.ok(Math.abs(suit.variance - (0.25 * 4 - 0.25)) < 1e-12);
  const card = game.chanceBits(guessFrom("cups", 13));
  const expect = (Math.log2(56) + 13 * 2 + 3 * Math.log2(14)) / 56;
  assert.ok(Math.abs(card.mean - expect) < 1e-12);
});

test("the core works for another outcome set: 64 hexagrams with trigram tiers", () => {
  const hexagrams = Array.from({ length: 64 }, (_, i) => ({ id: `h${i}`, lower: i & 7, upper: i >> 3 }));
  const iching = defineGame({
    id: "iching-test",
    outcomes: hexagrams,
    tiers: [
      { id: "lower", name: "lower trigram", classOf: (h) => h.lower, label: (v) => v },
      { id: "upper", name: "upper trigram", classOf: (h) => h.upper, label: (v) => v },
      { id: "hexagram", name: "hexagram", classOf: (h) => h.id, label: (v) => v },
    ],
  });
  assert.equal(iching.chance({ tier: "lower", value: "3" }), 1 / 8);
  assert.equal(iching.chance({ tier: "hexagram", value: "h9" }), 1 / 64);
  assert.equal(iching.evaluate({ tier: "hexagram", value: "h9" }, 9).bits, 6);
  assert.equal(iching.evaluate({ tier: "hexagram", value: "h9" }, 1).bits, 3); // lower trigram hit
});

test("stats: exact binomial tails and normal tail", () => {
  assert.ok(Math.abs(tailAtLeast(new Array(25).fill(0.2), 5) - 0.5793) < 1e-4);
  assert.equal(tailAtLeast([0.5, 0.5], 0), 1);
  assert.equal(tailAtLeast([0.5, 0.5], 3), 0);
  assert.ok(Math.abs(tailAtLeast([0.5, 0.25], 2) - 0.125) < 1e-12);
  assert.ok(Math.abs(normalTail(0) - 0.5) < 1e-7);
  assert.ok(Math.abs(normalTail(1.959964) - 0.025) < 1e-6);
  assert.ok(Math.abs(normalTail(-1.959964) - 0.975) < 1e-6);
});

test("summary counts every implied tier and compares bits with chance", () => {
  const rs = [
    { guess: guessFrom("cups", 13), idx: "swords-13" },
    { guess: guessFrom("cups", null), idx: "cups-1" },
    { guess: guessFrom(null, 2), idx: "wands-3" },
  ].map(({ guess, idx }) => ({ guess, eval: game.evaluate(guess, game.indexOf(idx)) }));
  const s = summarize(game, rs);
  const t = Object.fromEntries(s.tiers.map((x) => [x.tier, x]));
  assert.equal(t.suit.trials, 2);
  assert.equal(t.suit.hits, 1);
  assert.equal(t.rank.trials, 2);
  assert.equal(t.rank.hits, 1);
  assert.equal(t.card.trials, 1);
  assert.ok(Math.abs(s.bits.total - (Math.log2(14) + 2)) < 1e-12);
});

// ---------- a whole run, and checking its log ----------

// A stand-in source that replays real-looking rounds from a table, so the run
// and the log checker can be tested without the network.
function fakeSource(beacons, clock) {
  return {
    info: { id: "test", chainHash: "test-chain", period: 3 },
    roundAt: (ms) => Math.floor(ms / 3000) + 1,
    timeOf: (r) => (r - 1) * 3000,
    latest: async () => ({ round: Math.floor(clock.now / 3000) + 1 }),
    get: async (r) => beacons(r),
    verify: async (b) => b.signature === "ok-" + b.round,
  };
}

test("a run seals before its round, resolves, and its exported log verifies", async () => {
  const clock = { now: 1_000_000 };
  const beacons = (r) => ({ round: r, randomness: sha(Buffer.from("round" + r)).toString("hex"), signature: "ok-" + r });
  const source = fakeSource(beacons, clock);
  const run = createRun({ game, source, length: 3, now: () => clock.now });
  const guesses = [guessFrom("cups", 13), guessFrom("wands", null), guessFrom(null, 7)];
  for (const g of guesses) {
    const { n, round } = await run.lock(g);
    assert.ok(round >= source.roundAt(clock.now) + 2);
    clock.now = source.timeOf(round) + 500;
    await run.resolve(n, await source.get(round));
  }
  run.end();
  const data = JSON.parse(JSON.stringify(run.exportData()));
  const v = await verifyLog(data, { game, source });
  assert.deepEqual(v.problems, []);
  assert.equal(v.good, 3);
  assert.equal(v.summary.guesses, 3);

  // Tampering is caught: a changed guess, a moved round, an edited outcome.
  const tamper = async (fn) => {
    const d = JSON.parse(JSON.stringify(data));
    fn(d.entries);
    return (await verifyLog(d, { game, source })).problems.join("; ");
  };
  assert.match(await tamper((es) => { es.find((e) => e.type === "reveal").value = "cups-12"; }), /seal/);
  assert.match(await tamper((es) => { es.find((e) => e.type === "reveal").outcome = "cups-1"; }), /drawn outcome/);
  assert.match(await tamper((es) => { es.find((e) => e.type === "beacon").signature = "forged"; }), /signature/);
  assert.match(await tamper((es) => { const s = es.find((e) => e.type === "seal"); s.latest = s.round; }), /already been published/);
});

test("a guess sealed after its round was published fails the check", async () => {
  const clock = { now: 1_000_000 };
  const beacons = (r) => ({ round: r, randomness: sha(Buffer.from("r" + r)).toString("hex"), signature: "ok-" + r });
  const source = fakeSource(beacons, clock);
  const run = createRun({ game, source, length: 1, now: () => clock.now });
  const { n, round } = await run.lock(guessFrom("cups", null));
  await run.resolve(n, beacons(round));
  const d = JSON.parse(JSON.stringify(run.exportData()));
  assert.deepEqual((await verifyLog(d, { game, source })).problems, []);
  // Now pretend the seal was written later than the round.
  const late = fakeSource(beacons, clock);
  late.timeOf = () => 0;
  assert.match((await verifyLog(d, { game, source: late })).problems.join(), /after its round/);
});

test("a fast device clock pushes the round later, so the seal still comes first", async () => {
  const clock = { now: 1_000_000 };
  const beacons = (r) => ({ round: r, randomness: sha(Buffer.from("c" + r)).toString("hex"), signature: "ok-" + r });
  const source = fakeSource(beacons, { now: clock.now - 30_000 }); // beacon 30s behind this device
  const run = createRun({ game, source, length: 1, now: () => clock.now });
  const { n, round, clockAhead } = await run.lock(guessFrom(null, 1));
  assert.equal(clockAhead, true);
  assert.equal(round, source.roundAt(clock.now) + 2);
  await run.resolve(n, beacons(round));
  assert.deepEqual((await verifyLog(JSON.parse(JSON.stringify(run.exportData())), { game, source })).problems, []);
});

test("all 56 card images are named as the game expects", async () => {
  const { readdirSync } = await import("node:fs");
  const files = new Set(readdirSync(new URL("../cards/", import.meta.url)));
  for (const c of CARDS) assert.ok(files.has(`${c.id}.webp`), c.id);
});
