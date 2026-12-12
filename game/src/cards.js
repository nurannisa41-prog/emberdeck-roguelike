// Card definitions as data. One effect interpreter (combat.js) runs the ops.
// Power budget: 1 energy ~= 6 damage or 5 block; an upgrade adds about half.
// Ops: damage {n, hits, all}, block {n}, draw {n}, energy {n}, heal {n},
// status {kind: vulnerable|weak|poison|strength, n, self, all}.

export const CARDS = {
  strike: {
    name: 'Ember Strike', cost: 1, kind: 'attack', rarity: 'starter', target: 'enemy',
    text: ['Deal 6 damage.'], ops: [{ op: 'damage', n: 6 }],
  },
  defend: {
    name: 'Ash Guard', cost: 1, kind: 'skill', rarity: 'starter', target: 'self',
    text: ['Gain 5 Block.'], ops: [{ op: 'block', n: 5 }],
  },
  emberbrand: {
    name: 'Emberbrand', cost: 2, kind: 'attack', rarity: 'starter', target: 'enemy',
    text: ['Deal 9 damage.', 'Apply 2 Vulnerable.'],
    ops: [{ op: 'damage', n: 9 }, { op: 'status', kind: 'vulnerable', n: 2 }],
  },
  cinderJab: {
    name: 'Cinder Jab', cost: 0, kind: 'attack', rarity: 'common', target: 'enemy',
    text: ['Deal 4 damage.'], ops: [{ op: 'damage', n: 4 }],
  },
  flameArc: {
    name: 'Flame Arc', cost: 1, kind: 'attack', rarity: 'common', target: 'enemy',
    text: ['Deal 8 damage.'], ops: [{ op: 'damage', n: 8 }],
  },
  twinFangs: {
    name: 'Twin Fangs', cost: 1, kind: 'attack', rarity: 'common', target: 'enemy',
    text: ['Deal 4 damage', 'twice.'], ops: [{ op: 'damage', n: 4, hits: 2 }],
  },
  guardwall: {
    name: 'Guardwall', cost: 1, kind: 'skill', rarity: 'common', target: 'self',
    text: ['Gain 8 Block.'], ops: [{ op: 'block', n: 8 }],
  },
  sparkDraw: {
    name: 'Spark Draw', cost: 1, kind: 'skill', rarity: 'common', target: 'self',
    text: ['Draw 2 cards.'], ops: [{ op: 'draw', n: 2 }],
  },
  venomWick: {
    name: 'Venom Wick', cost: 1, kind: 'skill', rarity: 'common', target: 'enemy',
    text: ['Apply 5 Poison.'], ops: [{ op: 'status', kind: 'poison', n: 5 }],
  },
  smokeHex: {
    name: 'Smoke Hex', cost: 1, kind: 'skill', rarity: 'common', target: 'enemy',
    text: ['Apply 2 Weak.'], ops: [{ op: 'status', kind: 'weak', n: 2 }],
  },
  kindle: {
    name: 'Kindle', cost: 0, kind: 'skill', rarity: 'uncommon', target: 'self', exhaust: true,
    text: ['Gain 1 Energy.', 'Exhaust.'], ops: [{ op: 'energy', n: 1 }],
  },
  ashenBlow: {
    name: 'Ashen Blow', cost: 2, kind: 'attack', rarity: 'uncommon', target: 'enemy',
    text: ['Deal 16 damage.'], ops: [{ op: 'damage', n: 16 }],
  },
  cinderNova: {
    name: 'Cinder Nova', cost: 2, kind: 'attack', rarity: 'uncommon', target: 'all',
    text: ['Deal 9 damage', 'to ALL enemies.'], ops: [{ op: 'damage', n: 9, all: true }],
  },
  wardWeave: {
    name: 'Ward Weave', cost: 1, kind: 'skill', rarity: 'uncommon', target: 'self',
    text: ['Gain 6 Block.', 'Draw 1 card.'],
    ops: [{ op: 'block', n: 6 }, { op: 'draw', n: 1 }],
  },
  brandMark: {
    name: 'Brand Mark', cost: 1, kind: 'skill', rarity: 'uncommon', target: 'enemy',
    text: ['Apply 3 Vulnerable.'], ops: [{ op: 'status', kind: 'vulnerable', n: 3 }],
  },
  stoke: {
    name: 'Stoke the Fire', cost: 1, kind: 'skill', rarity: 'uncommon', target: 'self', exhaust: true,
    text: ['Gain 2 Strength.', 'Exhaust.'],
    ops: [{ op: 'status', kind: 'strength', n: 2, self: true }],
  },
  emberSalve: {
    name: 'Ember Salve', cost: 1, kind: 'skill', rarity: 'uncommon', target: 'self', exhaust: true,
    text: ['Heal 7 HP.', 'Exhaust.'], ops: [{ op: 'heal', n: 7 }],
  },
  riposte: {
    name: 'Riposte', cost: 1, kind: 'attack', rarity: 'uncommon', target: 'enemy',
    text: ['Deal 6 damage.', 'Gain 5 Block.'],
    ops: [{ op: 'damage', n: 6 }, { op: 'block', n: 5 }],
  },
  furnaceHeart: {
    name: 'Furnace Heart', cost: 2, kind: 'skill', rarity: 'rare', target: 'self', exhaust: true,
    text: ['Gain 3 Strength.', 'Gain 10 Block. Exhaust.'],
    ops: [{ op: 'status', kind: 'strength', n: 3, self: true }, { op: 'block', n: 10 }],
  },
  meteorDeck: {
    name: 'Meteor Deck', cost: 3, kind: 'attack', rarity: 'rare', target: 'enemy',
    text: ['Deal 28 damage.'], ops: [{ op: 'damage', n: 28 }],
  },
  phoenixLoop: {
    name: 'Phoenix Loop', cost: 1, kind: 'skill', rarity: 'rare', target: 'self',
    text: ['Draw 3 cards.', 'Gain 1 Energy.'],
    ops: [{ op: 'draw', n: 3 }, { op: 'energy', n: 1 }],
  },
  ashStorm: {
    name: 'Ash Storm', cost: 2, kind: 'attack', rarity: 'rare', target: 'all',
    text: ['Deal 7 damage to ALL.', 'Apply 1 Weak to ALL.'],
    ops: [
      { op: 'damage', n: 7, all: true },
      { op: 'status', kind: 'weak', n: 1, all: true },
    ],
  },
  secondWind: {
    name: 'Second Wind', cost: 0, kind: 'skill', rarity: 'rare', target: 'self', exhaust: true,
    text: ['Gain 9 Block.', 'Exhaust.'], ops: [{ op: 'block', n: 9 }],
  },
  doomBell: {
    name: 'Doom Bell', cost: 2, kind: 'skill', rarity: 'rare', target: 'enemy',
    text: ['Apply 9 Poison.', 'Apply 2 Vulnerable.'],
    ops: [
      { op: 'status', kind: 'poison', n: 9 },
      { op: 'status', kind: 'vulnerable', n: 2 },
    ],
  },
};

export const STARTER_DECK = [
  'strike', 'strike', 'strike', 'strike', 'strike',
  'defend', 'defend', 'defend', 'defend',
  'emberbrand',
];

export const REWARD_POOL = Object.keys(CARDS).filter(
  (id) => CARDS[id].rarity !== 'starter',
);

// Rarity weights by act: later acts pay out better cards.
export function rarityWeights(act) {
  if (act >= 3) return [['common', 45], ['uncommon', 40], ['rare', 15]];
  if (act === 2) return [['common', 55], ['uncommon', 35], ['rare', 10]];
  return [['common', 65], ['uncommon', 30], ['rare', 5]];
}

export function rollRewardCards(rng, act, count = 3) {
  const picks = [];
  let guard = 0;
  while (picks.length < count && guard++ < 200) {
    const rarity = rng.weighted(rarityWeights(act));
    const pool = REWARD_POOL.filter((id) => CARDS[id].rarity === rarity);
    const id = rng.pick(pool);
    if (!picks.includes(id)) picks.push(id);
  }
  return picks;
}

// An upgraded card instance: numeric ops grow by about half, name gains '+'.
export function upgradedOps(cardId) {
  return CARDS[cardId].ops.map((op) => {
    const copy = { ...op };
    if (typeof copy.n === 'number' && copy.op !== 'draw' && copy.op !== 'energy') {
      copy.n = Math.ceil(copy.n * 1.5);
    }
    return copy;
  });
}

export function cardDisplayName(instance) {
  return CARDS[instance.cardId].name + (instance.upgraded ? '+' : '');
}

export function cardTextLines(instance) {
  if (!instance.upgraded) return CARDS[instance.cardId].text;
  return upgradedOps(instance.cardId).map((op) => opText(op));
}

export function opText(op) {
  switch (op.op) {
    case 'damage':
      return `Deal ${op.n} damage${op.hits ? ` x${op.hits}` : ''}${op.all ? ' to ALL' : ''}.`;
    case 'block': return `Gain ${op.n} Block.`;
    case 'draw': return `Draw ${op.n} card${op.n > 1 ? 's' : ''}.`;
    case 'energy': return `Gain ${op.n} Energy.`;
    case 'heal': return `Heal ${op.n} HP.`;
    case 'status': {
      const label = op.kind[0].toUpperCase() + op.kind.slice(1);
      return op.self ? `Gain ${op.n} ${label}.` : `Apply ${op.n} ${label}${op.all ? ' to ALL' : ''}.`;
    }
    default: return '';
  }
}
