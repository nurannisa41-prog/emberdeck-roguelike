// EMBERDECK — shared constants: stage size, run shape, score formula, palette.
// The stage is 1280x800, exactly the 256x160 judge thumbnail ratio, and no
// text anywhere in the game renders below 18px at this size.

export const STAGE_W = 1280;
export const STAGE_H = 800;
export const MIN_FONT_PX = 18;

export const TITLE = 'EMBERDECK';
export const TAGLINE = 'Spend energy · read intents · climb 3 acts';

export const PLAYER_MAX_HP = 80;
export const ENERGY_PER_TURN = 3;
export const HAND_DRAW = 5;
export const HAND_CAP = 10;
export const WARD_BLOCK = 6; // Ember Ward: block gained at each turn start
export const ACTS = 3;
export const MAP_ROWS = 8; // room rows per act, boss sits above the last row
export const EFFECT_DEPTH_CAP = 100;

export const SCORE = {
  perFloor: 100,
  perKill: 25,
  perCardAdded: 10,
  perGold: 1,
  perHpLeft: 2,
  victoryBonus: 500,
};

export function scoreRun(stats) {
  const parts = {
    floors: stats.floors * SCORE.perFloor,
    kills: stats.kills * SCORE.perKill,
    cards: stats.cardsAdded * SCORE.perCardAdded,
    gold: stats.gold * SCORE.perGold,
    hp: Math.max(0, stats.hp) * SCORE.perHpLeft,
    victory: stats.victory ? SCORE.victoryBonus : 0,
  };
  const total = Object.values(parts).reduce((a, b) => a + b, 0);
  return { parts, total };
}

export const PALETTE = {
  bgTop: '#1a1026',
  bgBottom: '#3a1522',
  arenaGlow: '#ff9a3c',
  floor: '#2a1830',
  ink: '#fff4e0',
  muted: '#d8bfa8',
  panel: '#241430',
  panelEdge: '#6b3a5e',
  gold: '#ffc93c',
  hp: '#e5484d',
  hpBack: '#4a1f2b',
  block: '#4cc2ff',
  energy: '#ffb02e',
  good: '#51d88a',
  bad: '#ff6b6b',
  poison: '#9be15d',
  vulnerable: '#ff8fab',
  weak: '#b8a9e8',
  strength: '#ffd166',
  cardCommon: '#f2e3c6',
  cardUncommon: '#bfe3ff',
  cardRare: '#ffe29a',
  cardInk: '#2b1a12',
};

export const RARITY_COLORS = {
  common: PALETTE.cardCommon,
  uncommon: PALETTE.cardUncommon,
  rare: PALETTE.cardRare,
  starter: '#e8d8f0',
};
