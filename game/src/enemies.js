// Enemy roster: 8 regulars, 2 elites, 3 act bosses. Original names and
// canvas-drawn silhouettes (shape + palette per type, drawn in render.js).
// Every enemy telegraphs its next move as an intent with a number, chosen
// from its move cycle before the player acts. Intent honesty is a test:
// the executed action always equals the displayed intent.
//
// Move kinds: attack {n}, block {n}, buff {n strength}, hex {kind, n},
// summon is intentionally absent (keeps the 256px read clean).

export const ENEMIES = {
  ashImp: {
    name: 'Ash Imp', hp: [24, 30], shape: 'imp', body: '#c94f4f', accent: '#ffb02e',
    moves: [
      { kind: 'attack', n: 7 },
      { kind: 'attack', n: 5 },
      { kind: 'buff', n: 2 },
    ],
  },
  cinderHound: {
    name: 'Cinder Hound', hp: [30, 38], shape: 'hound', body: '#8a4b2a', accent: '#ff7847',
    moves: [
      { kind: 'attack', n: 9 },
      { kind: 'attack', n: 6 },
      { kind: 'attack', n: 11 },
    ],
  },
  sootGolem: {
    name: 'Soot Golem', hp: [44, 54], shape: 'golem', body: '#5b5470', accent: '#9be15d',
    moves: [
      { kind: 'block', n: 10 },
      { kind: 'attack', n: 12 },
      { kind: 'attack', n: 8 },
    ],
  },
  lanternWraith: {
    name: 'Lantern Wraith', hp: [28, 36], shape: 'wraith', body: '#4a6fa5', accent: '#ffe29a',
    moves: [
      { kind: 'hex', status: 'weak', n: 2 },
      { kind: 'attack', n: 8 },
      { kind: 'attack', n: 10 },
    ],
  },
  coalBrute: {
    name: 'Coal Brute', hp: [48, 58], shape: 'brute', body: '#6e3b3b', accent: '#ff9a3c',
    moves: [
      { kind: 'attack', n: 13 },
      { kind: 'buff', n: 3 },
      { kind: 'attack', n: 10 },
    ],
  },
  smokeSerpent: {
    name: 'Smoke Serpent', hp: [32, 40], shape: 'serpent', body: '#3f7d6b', accent: '#c8f169',
    moves: [
      { kind: 'hex', status: 'poison', n: 4 },
      { kind: 'attack', n: 7 },
      { kind: 'attack', n: 9 },
    ],
  },
  kilnKnight: {
    name: 'Kiln Knight', hp: [52, 62], shape: 'knight', body: '#7a5c3e', accent: '#ffc93c',
    moves: [
      { kind: 'block', n: 12 },
      { kind: 'attack', n: 14 },
      { kind: 'attack', n: 9 },
    ],
  },
  emberWitch: {
    name: 'Ember Witch', hp: [36, 44], shape: 'witch', body: '#7d3c98', accent: '#ff8fab',
    moves: [
      { kind: 'hex', status: 'vulnerable', n: 2 },
      { kind: 'attack', n: 11 },
      { kind: 'buff', n: 2 },
    ],
  },
  // Elites: bigger HP, harder intents, better rewards.
  slagTitan: {
    name: 'Slag Titan', hp: [70, 84], shape: 'golem', body: '#8c5a2b', accent: '#ffd166', elite: true,
    moves: [
      { kind: 'attack', n: 16 },
      { kind: 'block', n: 16 },
      { kind: 'attack', n: 12 },
      { kind: 'buff', n: 3 },
    ],
  },
  pyreDancer: {
    name: 'Pyre Dancer', hp: [58, 70], shape: 'witch', body: '#b03a5b', accent: '#ffe29a', elite: true,
    moves: [
      { kind: 'attack', n: 10 },
      { kind: 'attack', n: 10 },
      { kind: 'hex', status: 'weak', n: 2 },
      { kind: 'attack', n: 18 },
    ],
  },
  // Bosses end each act.
  furnaceMaw: {
    name: 'Furnace Maw', hp: [95, 95], shape: 'maw', body: '#a63d2a', accent: '#ffb02e', boss: true,
    moves: [
      { kind: 'attack', n: 14 },
      { kind: 'buff', n: 3 },
      { kind: 'attack', n: 18 },
      { kind: 'block', n: 14 },
    ],
  },
  ashenRegent: {
    name: 'Ashen Regent', hp: [122, 122], shape: 'knight', body: '#4a4e69', accent: '#f2e9e4', boss: true,
    moves: [
      { kind: 'hex', status: 'vulnerable', n: 2 },
      { kind: 'attack', n: 18 },
      { kind: 'block', n: 18 },
      { kind: 'attack', n: 22 },
    ],
  },
  heartOfCoals: {
    name: 'Heart of Coals', hp: [152, 152], shape: 'maw', body: '#7f1d3a', accent: '#ffc93c', boss: true,
    moves: [
      { kind: 'attack', n: 20 },
      { kind: 'hex', status: 'poison', n: 5 },
      { kind: 'attack', n: 26 },
      { kind: 'buff', n: 4 },
    ],
  },
};

export const ACT_ENCOUNTERS = {
  1: [['ashImp', 'ashImp'], ['cinderHound'], ['ashImp', 'lanternWraith'], ['sootGolem'], ['cinderHound', 'ashImp']],
  2: [['coalBrute'], ['smokeSerpent', 'emberWitch'], ['kilnKnight'], ['lanternWraith', 'lanternWraith'], ['coalBrute', 'ashImp']],
  3: [['kilnKnight', 'emberWitch'], ['coalBrute', 'smokeSerpent'], ['kilnKnight', 'kilnKnight'], ['emberWitch', 'lanternWraith', 'ashImp']],
};

export const ACT_ELITES = { 1: 'slagTitan', 2: 'pyreDancer', 3: 'slagTitan' };
export const ACT_BOSSES = { 1: 'furnaceMaw', 2: 'ashenRegent', 3: 'heartOfCoals' };

export function intentLabel(move, strength = 0) {
  switch (move.kind) {
    case 'attack': return `ATK ${move.n + strength}`;
    case 'block': return `BLK ${move.n}`;
    case 'buff': return `STR +${move.n}`;
    case 'hex': {
      const label = { weak: 'WEAK', vulnerable: 'VULN', poison: 'POISON' }[move.status];
      return `${label} ${move.n}`;
    }
    default: return '?';
  }
}

export function spawnEnemy(enemyId, rng, act) {
  const def = ENEMIES[enemyId];
  const scale = 1 + (act - 1) * 0.12;
  const hp = Math.round(rng.int(def.hp[0], def.hp[1]) * scale);
  return {
    id: enemyId,
    name: def.name,
    shape: def.shape,
    body: def.body,
    accent: def.accent,
    elite: Boolean(def.elite),
    boss: Boolean(def.boss),
    hp,
    maxHp: hp,
    block: 0,
    strength: 0,
    statuses: { vulnerable: 0, weak: 0, poison: 0 },
    moveIndex: rng.int(0, def.moves.length - 1),
    intent: null,
    alive: true,
  };
}

export function chooseIntent(enemy) {
  const def = ENEMIES[enemy.id];
  enemy.intent = { ...def.moves[enemy.moveIndex % def.moves.length] };
  enemy.moveIndex += 1;
  return enemy.intent;
}
