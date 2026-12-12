// Seeded PRNG with independent streams per concern (shuffle / map / rewards /
// enemies / effects), so a cosmetic roll can never reshuffle the deck.
// mulberry32 core; stream seeds are hashed from (master seed, stream name).

export function hashSeed(seed, stream) {
  let h = (seed >>> 0) ^ 0x9e3779b9;
  const text = String(stream);
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 0x85ebca6b);
    h ^= h >>> 13;
  }
  return h >>> 0;
}

export class Rng {
  constructor(seed) {
    this.state = seed >>> 0;
  }

  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(min, max) {
    // Inclusive on both ends.
    return min + Math.floor(this.next() * (max - min + 1));
  }

  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }

  chance(p) {
    return this.next() < p;
  }

  shuffle(list) {
    // Seeded Fisher-Yates, swapping each slot with 0..i (never any index).
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }

  weighted(entries) {
    // entries: [[value, weight], ...]
    const total = entries.reduce((sum, e) => sum + e[1], 0);
    let roll = this.next() * total;
    for (const [value, weight] of entries) {
      roll -= weight;
      if (roll <= 0) return value;
    }
    return entries[entries.length - 1][0];
  }
}

export function streamRng(masterSeed, stream) {
  return new Rng(hashSeed(masterSeed, stream));
}

export function stateHash(value) {
  // FNV-1a over a canonical JSON string; used by determinism tests.
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
