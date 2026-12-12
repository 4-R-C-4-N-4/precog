// precog 2 · the I Ching. Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";

import { drawIndex } from "../core/draw.js";
import { createRun, verifyLog } from "../core/run.js";
import { game, HEXAGRAMS, KING_WEN_ORDER, TRIGRAMS, guessFrom, hexagramOf, linesOfGuess } from "../games/iching.js";
import { GAMES, gameForLog } from "../games/index.js";

const reverse6 = (i) => { let r = 0; for (let k = 0; k < 6; k++) if ((i >> k) & 1) r |= 1 << (5 - k); return r; };

test("the 64 hexagrams: each line pattern once, in King Wen order 1 to 64", () => {
  assert.equal(game.N, 64);
  assert.equal(new Set(KING_WEN_ORDER.map((h) => h.index)).size, 64);
  KING_WEN_ORDER.forEach((h, i) => assert.equal(h.number, i + 1));
  HEXAGRAMS.forEach((h, i) => assert.equal(h.index, i));
});

test("King Wen pairs: each even hexagram is the odd one upside down, or its opposite if symmetric", () => {
  for (let n = 1; n < 64; n += 2) {
    const a = KING_WEN_ORDER[n - 1].index, b = KING_WEN_ORDER[n].index;
    if (reverse6(a) === a) assert.equal(b, 63 ^ a, `pair ${n}`);
    else assert.equal(b, reverse6(a), `pair ${n}`);
  }
});

test("known hexagrams have the right lines", () => {
  const lines = (n) => KING_WEN_ORDER[n - 1].lines.map((v) => (v === "yang" ? 1 : 0)).join("");
  assert.equal(lines(1), "111111");
  assert.equal(lines(2), "000000");
  assert.equal(lines(3), "100010"); // thunder below, water above
  assert.equal(lines(11), "111000"); // heaven below, earth above
  assert.equal(lines(12), "000111");
  assert.equal(lines(63), "101010"); // fire below, water above
  assert.equal(lines(64), "010101");
  assert.equal(hexagramOf("li", "kan").number, 63);
  assert.equal(hexagramOf("zhen", "kan").number, 3);
});

test("trigrams: eight distinct, named by their image", () => {
  assert.equal(new Set(TRIGRAMS.map((t) => t.bits)).size, 8);
  const img = Object.fromEntries(TRIGRAMS.map((t) => [t.bits, t.image]));
  assert.equal(img[0b111], "heaven");
  assert.equal(img[0b000], "earth");
  assert.equal(img[0b001], "thunder"); // yang at the bottom
  assert.equal(img[0b100], "mountain"); // yang at the top
});

test("the draw: the index is the randomness's last six bits, so every hexagram is equally likely", async () => {
  const r = "00".repeat(31) + "e5"; // ...11100101
  assert.equal(await drawIndex(r, 64), 0b100101);
  assert.equal(HEXAGRAMS[0b111111].number, 1);
  assert.equal(HEXAGRAMS[0].number, 2);
});

test("tiers and odds: trigram 1 in 8, hexagram 1 in 64", () => {
  assert.equal(game.chance({ tier: "lower", value: "qian" }), 1 / 8);
  assert.equal(game.chance({ tier: "upper", value: "kan" }), 1 / 8);
  assert.equal(game.chance({ tier: "hexagram", value: "49" }), 1 / 64);
  assert.deepEqual(guessFrom("qian", null), { tier: "lower", value: "qian" });
  assert.deepEqual(guessFrom(null, "kan"), { tier: "upper", value: "kan" });
  assert.deepEqual(guessFrom("qian", "kan"), { tier: "hexagram", value: "5" });
  assert.equal(guessFrom(null, null), null);
  assert.deepEqual(linesOfGuess({ tier: "upper", value: "dui" }), [null, null, null, "yang", "yang", "yin"]);
});

test("scoring by line: one bit for each line right, nothing counted twice", () => {
  const hex1 = { tier: "hexagram", value: "1" }; // six yang
  assert.equal(game.evaluate(hex1, 63).bits, 6);
  assert.equal(game.evaluate(hex1, 0b001111).bits, 4);
  assert.equal(game.evaluate(hex1, 0).bits, 0);
  const exact = game.evaluate(hex1, 63).tiers.filter((x) => x.hit).map((x) => x.tier);
  assert.deepEqual(exact, ["line1", "line2", "line3", "line4", "line5", "line6", "lower", "upper", "hexagram"]);
  const heavenBelow = { tier: "lower", value: "qian" };
  assert.equal(game.evaluate(heavenBelow, 0b000011).bits, 2); // lake below: two lines right
  assert.equal(game.evaluate(heavenBelow, 0b111111).bits, 3);
  assert.deepEqual(game.chanceBits(hex1), { mean: 3, variance: 1.5 });
  assert.deepEqual(game.chanceBits(heavenBelow), { mean: 1.5, variance: 0.75 });
});

test("a whole run plays and its log checks out, picked by its game id", async () => {
  let t = Date.parse("2026-12-12T12:00:00Z");
  const now = () => t;
  const rounds = new Map();
  const source = {
    info: { id: "test", network: "test", chainHash: "test", period: 3 },
    roundAt: (ms) => Math.floor(ms / 3000),
    timeOf: (r) => r * 3000,
    async latest() { return { round: Math.floor(t / 3000) }; },
    async get(round) {
      if (!rounds.has(round)) {
        const hex = Array.from({ length: 32 }, (_, i) => ((round * 131 + i * 17) & 255).toString(16).padStart(2, "0")).join("");
        rounds.set(round, { round, randomness: hex, signature: "sig" + round });
      }
      return rounds.get(round);
    },
    async verify(b) { return rounds.has(b.round) && rounds.get(b.round).randomness === b.randomness; },
  };
  const run = createRun({ game, source, length: 6, now });
  const guesses = [guessFrom("qian", "kun"), guessFrom("li", null), guessFrom(null, "kan"), { tier: "hexagram", value: "64" }, guessFrom("gen", "gen"), guessFrom("xun", null)];
  for (const g of guesses) {
    const { n, round } = await run.lock(g);
    t = round * 3000 + 300;
    await run.resolve(n, await source.get(round));
  }
  const sum = run.end();
  assert.equal(sum.guesses, 6);
  const data = run.exportData();
  assert.equal(data.game, "precog-2");
  assert.equal(gameForLog(data), GAMES["precog-2"]);
  const v = await verifyLog(data, { game: gameForLog(data), source });
  assert.deepEqual(v.problems, []);
  assert.equal(v.good, 6);
  assert.ok(Math.abs(v.summary.bits.total - sum.bits.total) < 1e-9);

  // a changed guess fails its seal
  const bad = JSON.parse(JSON.stringify(data));
  bad.entries.find((e) => e.type === "reveal").value = "2";
  const vb = await verifyLog(bad, { game, source });
  assert.ok(vb.problems.length > 0);
});

test("the registry knows both games", () => {
  assert.deepEqual(Object.keys(GAMES).sort(), ["precog-1", "precog-2"]);
  assert.equal(gameForLog({ game: "nope" }), null);
});
