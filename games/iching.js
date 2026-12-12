// precog 2 · the I Ching.
// This file is everything specific to precog 2: the 64 hexagrams, their
// King Wen numbers and names, and the line, trigram and hexagram tiers.
// The rest comes from ../core, unchanged.
//
// The draw gives an index from 0 to 63. The index is the hexagram's six lines
// in binary: bit 0 is line 1 (the bottom line) up to bit 5, line 6 (the top);
// a 1 is yang (solid) and a 0 is yin (broken). So the lower trigram is
// index & 7 and the upper trigram is index >> 3, and the outcomes below are
// listed in that binary order, not in King Wen order.
//
// Names: the Chinese name and pinyin follow the common traditional
// characters; the English names are the Unicode standard's names for the
// hexagram symbols U+4DC0 to U+4DFF ("HEXAGRAM FOR ..."), and the trigrams'
// image names are the Unicode names for U+2630 to U+2637.

import { defineGame } from "../core/game.js";

// The eight trigrams, by their three lines read from the bottom up.
// bits: line 1 is bit 0, 1 = yang.
export const TRIGRAMS = [
  { id: "qian", pinyin: "Qián", zh: "乾", image: "heaven", bits: 0b111 },
  { id: "dui", pinyin: "Duì", zh: "兌", image: "lake", bits: 0b011 },
  { id: "li", pinyin: "Lí", zh: "離", image: "fire", bits: 0b101 },
  { id: "zhen", pinyin: "Zhèn", zh: "震", image: "thunder", bits: 0b001 },
  { id: "xun", pinyin: "Xùn", zh: "巽", image: "wind", bits: 0b110 },
  { id: "kan", pinyin: "Kǎn", zh: "坎", image: "water", bits: 0b010 },
  { id: "gen", pinyin: "Gèn", zh: "艮", image: "mountain", bits: 0b100 },
  { id: "kun", pinyin: "Kūn", zh: "坤", image: "earth", bits: 0b000 },
];
const TRIGRAM_BY_ID = Object.fromEntries(TRIGRAMS.map((t) => [t.id, t]));
const TRIGRAM_BY_BITS = Object.fromEntries(TRIGRAMS.map((t) => [t.bits, t]));
export const trigram = (id) => TRIGRAM_BY_ID[id];

// King Wen order: [upper, lower, characters, pinyin, English (Unicode name)].
const KING_WEN = [
  ["qian", "qian", "乾", "qián", "the creative heaven"],
  ["kun", "kun", "坤", "kūn", "the receptive earth"],
  ["kan", "zhen", "屯", "zhūn", "difficulty at the beginning"],
  ["gen", "kan", "蒙", "méng", "youthful folly"],
  ["kan", "qian", "需", "xū", "waiting"],
  ["qian", "kan", "訟", "sòng", "conflict"],
  ["kun", "kan", "師", "shī", "the army"],
  ["kan", "kun", "比", "bǐ", "holding together"],
  ["xun", "qian", "小畜", "xiǎo xù", "small taming"],
  ["qian", "dui", "履", "lǚ", "treading"],
  ["kun", "qian", "泰", "tài", "peace"],
  ["qian", "kun", "否", "pǐ", "standstill"],
  ["qian", "li", "同人", "tóng rén", "fellowship"],
  ["li", "qian", "大有", "dà yǒu", "great possession"],
  ["kun", "gen", "謙", "qiān", "modesty"],
  ["zhen", "kun", "豫", "yù", "enthusiasm"],
  ["dui", "zhen", "隨", "suí", "following"],
  ["gen", "xun", "蠱", "gǔ", "work on the decayed"],
  ["kun", "dui", "臨", "lín", "approach"],
  ["xun", "kun", "觀", "guān", "contemplation"],
  ["li", "zhen", "噬嗑", "shì kè", "biting through"],
  ["gen", "li", "賁", "bì", "grace"],
  ["gen", "kun", "剝", "bō", "splitting apart"],
  ["kun", "zhen", "復", "fù", "return"],
  ["qian", "zhen", "無妄", "wú wàng", "innocence"],
  ["gen", "qian", "大畜", "dà xù", "great taming"],
  ["gen", "zhen", "頤", "yí", "mouth corners"],
  ["dui", "xun", "大過", "dà guò", "great preponderance"],
  ["kan", "kan", "坎", "kǎn", "the abysmal water"],
  ["li", "li", "離", "lí", "the clinging fire"],
  ["dui", "gen", "咸", "xián", "influence"],
  ["zhen", "xun", "恆", "héng", "duration"],
  ["qian", "gen", "遯", "dùn", "retreat"],
  ["zhen", "qian", "大壯", "dà zhuàng", "great power"],
  ["li", "kun", "晉", "jìn", "progress"],
  ["kun", "li", "明夷", "míng yí", "darkening of the light"],
  ["xun", "li", "家人", "jiā rén", "the family"],
  ["li", "dui", "睽", "kuí", "opposition"],
  ["kan", "gen", "蹇", "jiǎn", "obstruction"],
  ["zhen", "kan", "解", "jiě", "deliverance"],
  ["gen", "dui", "損", "sǔn", "decrease"],
  ["xun", "zhen", "益", "yì", "increase"],
  ["dui", "qian", "夬", "guài", "breakthrough"],
  ["qian", "xun", "姤", "gòu", "coming to meet"],
  ["dui", "kun", "萃", "cuì", "gathering together"],
  ["kun", "xun", "升", "shēng", "pushing upward"],
  ["dui", "kan", "困", "kùn", "oppression"],
  ["kan", "xun", "井", "jǐng", "the well"],
  ["dui", "li", "革", "gé", "revolution"],
  ["li", "xun", "鼎", "dǐng", "the cauldron"],
  ["zhen", "zhen", "震", "zhèn", "the arousing thunder"],
  ["gen", "gen", "艮", "gèn", "the keeping still mountain"],
  ["xun", "gen", "漸", "jiàn", "development"],
  ["zhen", "dui", "歸妹", "guī mèi", "the marrying maiden"],
  ["zhen", "li", "豐", "fēng", "abundance"],
  ["li", "gen", "旅", "lǚ", "the wanderer"],
  ["xun", "xun", "巽", "xùn", "the gentle wind"],
  ["dui", "dui", "兌", "duì", "the joyous lake"],
  ["xun", "kan", "渙", "huàn", "dispersion"],
  ["kan", "dui", "節", "jié", "limitation"],
  ["xun", "dui", "中孚", "zhōng fú", "inner truth"],
  ["zhen", "gen", "小過", "xiǎo guò", "small preponderance"],
  ["kan", "li", "既濟", "jì jì", "after completion"],
  ["li", "kan", "未濟", "wèi jì", "before completion"],
];

// Every hexagram in King Wen order (number 1 to 64).
export const KING_WEN_ORDER = KING_WEN.map(([upper, lower, zh, pinyin, english], i) => {
  const index = (TRIGRAM_BY_ID[upper].bits << 3) | TRIGRAM_BY_ID[lower].bits;
  return Object.freeze({
    id: `h${i + 1}`,
    number: i + 1,
    index,
    upper,
    lower,
    zh,
    pinyin,
    english,
    lines: [0, 1, 2, 3, 4, 5].map((k) => ((index >> k) & 1 ? "yang" : "yin")),
    name: `${i + 1} ${zh} ${pinyin}, ${english}`,
  });
});

// The outcomes in draw order: HEXAGRAMS[index] is the hexagram whose six
// lines are the bits of index.
export const HEXAGRAMS = Array.from({ length: 64 }, (_, index) => KING_WEN_ORDER.find((h) => h.index === index));

export const LINE_TIERS = [1, 2, 3, 4, 5, 6].map((k) => `line${k}`);

const lineTier = (k) => ({
  id: `line${k}`,
  name: `line ${k}`,
  classOf: (h) => h.lines[k - 1],
  label: (v) => `line ${k} ${v}`,
});

export const game = defineGame({
  id: "precog-2",
  title: "precog 2 · I Ching",
  outcomes: HEXAGRAMS,
  nameOf: (h) => h.name,
  tiers: [
    // Scored, never picked on their own: a trigram or hexagram guess implies
    // its lines, and each line right is one bit.
    ...[1, 2, 3, 4, 5, 6].map(lineTier),
    {
      id: "lower",
      name: "lower trigram",
      classOf: (h) => h.lower,
      label: (v) => `${TRIGRAM_BY_ID[v].image} below`,
    },
    {
      id: "upper",
      name: "upper trigram",
      classOf: (h) => h.upper,
      label: (v) => `${TRIGRAM_BY_ID[v].image} above`,
    },
    {
      id: "hexagram",
      name: "hexagram",
      classOf: (h) => String(h.number),
      label: (v) => KING_WEN_ORDER[Number(v) - 1].name,
    },
  ],
});

// The guess for a choice of lower trigram, upper trigram or both (both = one
// exact hexagram). Trigram ids, or null.
export function guessFrom(lower, upper) {
  if (lower && upper) return { tier: "hexagram", value: String(hexagramOf(lower, upper).number) };
  if (lower) return { tier: "lower", value: lower };
  if (upper) return { tier: "upper", value: upper };
  return null;
}

export const hexagramOf = (lower, upper) => HEXAGRAMS[(TRIGRAM_BY_ID[upper].bits << 3) | TRIGRAM_BY_ID[lower].bits];
export const trigramOfBits = (bits) => TRIGRAM_BY_BITS[bits];

// The six lines a guess says something about: "yang", "yin" or null (open),
// line 1 first.
export function linesOfGuess(guess) {
  if (!guess) return [null, null, null, null, null, null];
  if (guess.tier === "hexagram") return KING_WEN_ORDER[Number(guess.value) - 1].lines.slice();
  const t = TRIGRAM_BY_ID[guess.value];
  const three = [0, 1, 2].map((k) => ((t.bits >> k) & 1 ? "yang" : "yin"));
  return guess.tier === "lower" ? [...three, null, null, null] : [null, null, null, ...three];
}
