// precog core · locking a guess before its outcome exists.
//
// A guess is sealed as SHA-256 of
//   game|tier|value|round|timestamp|nonce
// The round is the future beacon round the guess is tied to, so the seal binds
// the guess to that round. The nonce is secret until the reveal, so nobody can
// work out the guess from the hash by trying every possible guess.

import { sha256Hex, randomHex } from "./hash.js";

export const SEAL_FORMAT = "game|tier|value|round|timestamp|nonce";

export function preimage({ game, tier, value, round, timestamp, nonce }) {
  for (const [k, v] of Object.entries({ game, tier, value, timestamp, nonce })) {
    if (typeof v !== "string" || v.includes("|")) throw new Error(`${k} must be text without "|"`);
  }
  if (!Number.isInteger(round)) throw new Error("round must be a whole number");
  return `${game}|${tier}|${value}|${round}|${timestamp}|${nonce}`;
}

export async function seal({ game, tier, value, round, timestamp = new Date().toISOString(), nonce = randomHex(16) }) {
  const secret = { game, tier, value, round, timestamp, nonce };
  return { hash: await sha256Hex(preimage(secret)), secret };
}

export async function checkSeal(hash, secret) {
  try {
    return (await sha256Hex(preimage(secret))) === hash;
  } catch (e) {
    return false;
  }
}
