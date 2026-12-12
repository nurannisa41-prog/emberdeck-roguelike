// Run structure: 3 acts of branching maps. Rooms resolve to combat, elite,
// shop, rest, event, or the act boss. Rewards are pick-1-of-3 or skip; the
// shop sells cards and card removal (the strongest economy lever); rest
// heals or upgrades; permadeath ends the run with seed, floor, and cause.
// A greedy bot plays whole runs headlessly for the balance tests.

import { CARDS, STARTER_DECK, rollRewardCards } from './cards.js';
import { ACT_BOSSES, ACT_ELITES, ACT_ENCOUNTERS, spawnEnemy } from './enemies.js';
import { generateMap } from './map.js';
import {
  createCombat, endTurn, makeInstance, playCard, resetInstanceCounter,
} from './combat.js';
import { streamRng, stateHash } from './random.js';
import { ACTS, MAP_ROWS, PLAYER_MAX_HP, scoreRun } from './config.js';

export function createRun(seed) {
  resetInstanceCounter(0);
  const run = {
    seed,
    act: 1,
    floor: 0, // rooms cleared across the whole run
    gold: 99,
    hp: PLAYER_MAX_HP,
    maxHp: PLAYER_MAX_HP,
    deck: STARTER_DECK.map((id) => makeInstance(id)),
    kills: 0,
    cardsAdded: 0,
    phase: 'map', // map | combat | reward | shop | rest | event | done
    map: null,
    currentNodeId: null, // null = at the act entrance
    path: [],
    combat: null,
    combatKind: null,
    rewardChoices: [],
    shopStock: [],
    eventChoice: null,
    message: 'Choose a room. The boss crowns Act 1.',
    victory: false,
    causeOfDeath: null,
    log: [],
    rngs: {
      shuffle: streamRng(seed, 'shuffle'),
      map: streamRng(seed, 'map'),
      rewards: streamRng(seed, 'rewards'),
      enemies: streamRng(seed, 'enemies'),
      events: streamRng(seed, 'events'),
    },
  };
  run.map = generateMap(run.rngs.map, 1);
  return run;
}

export function availableNodes(run) {
  if (run.phase !== 'map') return [];
  if (run.currentNodeId === null) return run.map.rows[0];
  const current = run.map.byId.get(run.currentNodeId);
  return current.next.map((id) => run.map.byId.get(id));
}

function startCombat(run, kind) {
  const rng = run.rngs.enemies;
  let enemyIds;
  if (kind === 'boss') enemyIds = [ACT_BOSSES[run.act]];
  else if (kind === 'elite') enemyIds = [ACT_ELITES[run.act]];
  else enemyIds = rng.pick(ACT_ENCOUNTERS[run.act]);
  const enemies = enemyIds.map((id) => spawnEnemy(id, rng, run.act));
  const player = {
    hp: run.hp,
    maxHp: run.maxHp,
    block: 0,
    energy: 0,
    strength: 0,
    statuses: { vulnerable: 0, weak: 0, poison: 0 },
  };
  run.combat = createCombat({
    deck: run.deck, enemies, player, rng: run.rngs.shuffle, log: run.log,
  });
  run.combatKind = kind;
  run.phase = 'combat';
  run.message = kind === 'boss'
    ? `${enemies[0].name} bars the way. Read its intent.`
    : 'Spend energy. Enemies telegraph every hit.';
}

export function enterNode(run, nodeId) {
  const options = availableNodes(run);
  const node = options.find((n) => n.id === nodeId);
  if (!node) return { ok: false, reason: 'room not reachable' };
  node.visited = true;
  run.currentNodeId = node.id;
  run.path.push(node.id);
  run.floor += 1;
  switch (node.type) {
    case 'fight': startCombat(run, 'fight'); break;
    case 'elite': startCombat(run, 'elite'); break;
    case 'boss': startCombat(run, 'boss'); break;
    case 'shop': openShop(run); break;
    case 'rest': run.phase = 'rest'; run.message = 'Rest: heal, or upgrade a card.'; break;
    case 'event': openEvent(run); break;
    default: break;
  }
  return { ok: true, node };
}

function openShop(run) {
  const rng = run.rngs.rewards;
  run.shopStock = rollRewardCards(rng, run.act).map((cardId) => ({
    cardId,
    price: { common: 45, uncommon: 70, rare: 120 }[CARDS[cardId].rarity],
    sold: false,
  }));
  run.phase = 'shop';
  run.message = `Shop: ${run.gold} gold. Removal thins the deck.`;
}

const EVENTS = [
  {
    title: 'A banked shrine',
    body: 'Embers breathe in a stone bowl. Offer blood, or take the coals.',
    choices: [
      { label: 'Offer 8 HP: gain 60 gold', apply(run) { run.hp -= 8; run.gold += 60; return 'The bowl pays out 60 gold.'; } },
      { label: 'Take coals: heal 12 HP', apply(run) { run.hp = Math.min(run.maxHp, run.hp + 12); return 'Warmth knits you +12 HP.'; } },
    ],
  },
  {
    title: 'A stranded cart',
    body: 'Crates of card-stock, a toll bell, nobody watching.',
    choices: [
      { label: 'Pay 40 gold: add a rare card', apply(run) { run.gold -= 40; const id = rollRewardCards(run.rngs.rewards, 3, 1)[0]; run.deck.push(makeInstance(id)); run.cardsAdded += 1; return `Added ${CARDS[id].name} to your deck.`; } },
      { label: 'Walk on: gain 25 gold', apply(run) { run.gold += 25; return 'You pocket 25 loose gold.'; } },
    ],
  },
  {
    title: 'The ash oracle',
    body: 'It reads your deck like weather. Knowledge has a price.',
    choices: [
      { label: 'Listen: upgrade 2 cards', apply(run) { upgradeRandom(run); upgradeRandom(run); return 'Two cards burn brighter (+).'; } },
      { label: 'Refuse: heal 10 HP', apply(run) { run.hp = Math.min(run.maxHp, run.hp + 10); return 'You rest instead: +10 HP.'; } },
    ],
  },
];

function openEvent(run) {
  run.eventChoice = run.rngs.events.pick(EVENTS);
  run.phase = 'event';
  run.message = run.eventChoice.title;
}

export function chooseEvent(run, index) {
  if (run.phase !== 'event') return { ok: false };
  const choice = run.eventChoice.choices[index];
  if (!choice) return { ok: false };
  run.message = choice.apply(run);
  if (run.hp <= 0) return finishRun(run, false, 'the shrine took its due');
  run.phase = 'map';
  return { ok: true };
}

export function upgradeRandom(run) {
  const candidates = run.deck.filter((c) => !c.upgraded);
  if (!candidates.length) return null;
  const card = run.rngs.rewards.pick(candidates);
  card.upgraded = true;
  return card;
}

export function restChoice(run, mode) {
  if (run.phase !== 'rest') return { ok: false };
  if (mode === 'heal') {
    const healed = Math.min(Math.round(run.maxHp * 0.3), run.maxHp - run.hp);
    run.hp += healed;
    run.message = `Rested: +${healed} HP.`;
  } else {
    const card = upgradeRandom(run);
    run.message = card ? `Upgraded ${CARDS[card.cardId].name}+.` : 'Every card already upgraded.';
  }
  run.phase = 'map';
  return { ok: true };
}

export function buyCard(run, index) {
  const item = run.shopStock[index];
  if (run.phase !== 'shop' || !item || item.sold) return { ok: false, reason: 'not for sale' };
  if (run.gold < item.price) return { ok: false, reason: 'not enough gold' };
  run.gold -= item.price;
  item.sold = true;
  run.deck.push(makeInstance(item.cardId));
  run.cardsAdded += 1;
  run.message = `Bought ${CARDS[item.cardId].name} for ${item.price} gold.`;
  return { ok: true };
}

export function removeCardAtShop(run) {
  if (run.phase !== 'shop') return { ok: false };
  if (run.gold < 50) return { ok: false, reason: 'removal costs 50 gold' };
  // Removal targets the weakest card first: a starter Strike, then Defend.
  const order = ['strike', 'defend'];
  let index = -1;
  for (const id of order) {
    index = run.deck.findIndex((c) => c.cardId === id && !c.upgraded);
    if (index >= 0) break;
  }
  if (index < 0) index = run.deck.findIndex((c) => !c.upgraded);
  if (index < 0 || run.deck.length <= 5) return { ok: false, reason: 'nothing to remove' };
  const [removed] = run.deck.splice(index, 1);
  run.gold -= 50;
  run.message = `Removed ${CARDS[removed.cardId].name}. Deck: ${run.deck.length} cards.`;
  return { ok: true };
}

export function leaveShop(run) {
  if (run.phase !== 'shop') return { ok: false };
  run.phase = 'map';
  run.message = 'Choose the next room.';
  return { ok: true };
}

// Called after every combat action; settles wins, losses, and rewards.
export function settleCombat(run) {
  const combat = run.combat;
  if (!combat || !combat.over) return { settled: false };
  run.hp = Math.max(0, combat.player.hp);
  run.kills += combat.kills;
  const kind = run.combatKind;
  run.combat = null;
  run.combatKind = null;
  if (!combat.won) {
    const killer = combat.enemies.find((e) => e.alive);
    return finishRun(run, false, killer ? `slain by ${killer.name}` : 'the climb ended');
  }
  const goldGain = kind === 'boss' ? 80 : kind === 'elite' ? 55 : run.rngs.rewards.int(12, 24);
  run.gold += goldGain;
  if (kind === 'boss') {
    if (run.act >= ACTS) return finishRun(run, true, 'the Heart of Coals is cold');
    run.act += 1;
    run.map = generateMap(run.rngs.map, run.act);
    run.currentNodeId = null;
    run.path = [];
    run.hp = Math.min(run.maxHp, run.hp + 24);
    run.phase = 'map';
    run.message = `Boss down (+${goldGain} gold, +24 HP). Act ${run.act} opens.`;
    return { settled: true, advanced: true };
  }
  run.rewardChoices = rollRewardCards(run.rngs.rewards, run.act);
  run.phase = 'reward';
  run.message = `Victory (+${goldGain} gold). Pick 1 card, or skip.`;
  return { settled: true };
}

export function pickReward(run, index) {
  if (run.phase !== 'reward') return { ok: false };
  if (index >= 0) {
    const cardId = run.rewardChoices[index];
    if (!cardId) return { ok: false };
    run.deck.push(makeInstance(cardId));
    run.cardsAdded += 1;
    run.message = `Added ${CARDS[cardId].name}. Deck: ${run.deck.length} cards.`;
  } else {
    run.message = 'Skipped the reward. A thin deck draws its best cards.';
  }
  run.rewardChoices = [];
  run.phase = 'map';
  return { ok: true };
}

export function finishRun(run, victory, cause) {
  run.victory = victory;
  run.causeOfDeath = victory ? null : cause;
  run.phase = 'done';
  run.message = victory ? 'You climbed all 3 acts.' : `Run over: ${cause}.`;
  return { settled: true, done: true };
}

export function runStats(run) {
  return {
    floors: run.floor,
    kills: run.kills,
    cardsAdded: run.cardsAdded,
    gold: run.gold,
    hp: run.hp,
    victory: run.victory,
  };
}

export function runScore(run) {
  return scoreRun(runStats(run));
}

export function runHash(run) {
  return stateHash({
    seed: run.seed, act: run.act, floor: run.floor, hp: run.hp, gold: run.gold,
    deck: run.deck.map((c) => c.cardId + (c.upgraded ? '+' : '')),
    kills: run.kills, phase: run.phase, victory: run.victory,
    score: runScore(run).total,
  });
}

// Greedy bot: block when incoming damage threatens, else highest damage per
// energy; takes rewards, rests to heal when hurt, removes Strikes at shops.
export function botTakeTurn(run) {
  const combat = run.combat;
  if (!combat) return;
  let guard = 0;
  while (!combat.over && guard++ < 30) {
    const incoming = combat.enemies
      .filter((e) => e.alive && e.intent.kind === 'attack')
      .reduce((sum, e) => sum + e.intent.n + e.strength, 0);
    const playable = combat.hand.filter((c) => CARDS[c.cardId].cost <= combat.player.energy);
    if (!playable.length) break;
    const score = (instance) => {
      const def = CARDS[instance.cardId];
      let value = 0;
      for (const op of def.ops) {
        if (op.op === 'damage') value += op.n * (op.hits ?? 1) * (op.all ? 1.6 : 1);
        if (op.op === 'block') value += op.n * (incoming > combat.player.block ? 1.1 : 0.35);
        if (op.op === 'draw') value += op.n * 3;
        if (op.op === 'energy') value += 5;
        if (op.op === 'heal') value += op.n * 0.8;
        if (op.op === 'status') value += op.n * 2.2;
      }
      return value / Math.max(1, def.cost);
    };
    playable.sort((a, b) => score(b) - score(a));
    const choice = playable[0];
    const def = CARDS[choice.cardId];
    let target = 0;
    if (def.target === 'enemy') {
      const living = combat.enemies.map((e, i) => ({ e, i })).filter(({ e }) => e.alive);
      living.sort((a, b) => a.e.hp - b.e.hp);
      target = living[0].i;
    }
    const result = playCard(combat, choice.uid, target);
    if (!result.ok) break;
  }
  if (!combat.over) endTurn(combat);
}

export function botPlayRun(seed, maxSteps = 400) {
  const run = createRun(seed);
  let steps = 0;
  while (run.phase !== 'done' && steps++ < maxSteps) {
    if (run.phase === 'map') {
      const options = availableNodes(run);
      if (!options.length) break;
      // Prefer rest when hurt, shop with gold, else the leftmost fight path.
      let choice = options[0];
      if (run.hp < run.maxHp * 0.45) {
        choice = options.find((n) => n.type === 'rest') ?? choice;
      } else if (run.gold >= 70) {
        choice = options.find((n) => n.type === 'shop') ?? choice;
      } else {
        choice = options.find((n) => n.type === 'fight') ?? choice;
      }
      enterNode(run, choice.id);
    } else if (run.phase === 'combat') {
      botTakeTurn(run);
      settleCombat(run);
    } else if (run.phase === 'reward') {
      const rank = { rare: 3, uncommon: 2, common: 1, starter: 0 };
      let best = 0;
      run.rewardChoices.forEach((id, i) => {
        if (rank[CARDS[id].rarity] > rank[CARDS[run.rewardChoices[best]].rarity]) best = i;
      });
      pickReward(run, best);
    } else if (run.phase === 'shop') {
      if (run.gold >= 50) removeCardAtShop(run);
      leaveShop(run);
    } else if (run.phase === 'rest') {
      restChoice(run, run.hp < run.maxHp * 0.7 ? 'heal' : 'upgrade');
    } else if (run.phase === 'event') {
      chooseEvent(run, run.hp > 30 ? 0 : 1);
    }
  }
  return run;
}

export { MAP_ROWS };
