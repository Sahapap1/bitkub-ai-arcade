// Deterministic PRNG (mulberry32): the same seed gives the same run on server and client.
export function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mixes numbers into one 32-bit seed (e.g. runSeed + wave). */
export function hashSeed(...parts) {
  let h = 2166136261;
  for (const p of parts) {
    h ^= p >>> 0;
    h = Math.imul(h, 16777619);
    h ^= h >>> 13;
  }
  return h >>> 0;
}

export const randInt = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));
export const pick = (rng, list) => list[Math.floor(rng() * list.length)];
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

export function randomId(prefix = '', length = 10) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  for (let i = 0; i < length; i += 1) id += chars[Math.floor(Math.random() * chars.length)];
  return prefix + id;
}

/** Picks a key from { key: weight } using rng. */
export function weightedPick(rng, weights) {
  const entries = Object.entries(weights);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let roll = rng() * total;
  for (const [key, w] of entries) {
    roll -= w;
    if (roll < 0) return key;
  }
  return entries[entries.length - 1][0];
}

export const formatNumber = (n) => Math.floor(n).toLocaleString('en-US');

// ---- KUB amounts: exact decimal <-> wei (BigInt), no floating point ----
/** "0.0001" -> 100000000000000n. Returns null for anything that is not a plain decimal with up to 18 digits after the point. */
export function kubToWei(text) {
  if (typeof text !== 'string' || !/^\d{1,9}(\.\d{1,18})?$/.test(text.trim())) return null;
  const [whole, frac = ''] = text.trim().split('.');
  return BigInt(whole) * 10n ** 18n + BigInt(frac.padEnd(18, '0'));
}
/** 100000000000000n -> "0.0001" (trailing zeros removed). */
export function weiToKub(wei) {
  const w = BigInt(wei);
  const whole = w / 10n ** 18n;
  const frac = (w % 10n ** 18n).toString().padStart(18, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : `${whole}`;
}
