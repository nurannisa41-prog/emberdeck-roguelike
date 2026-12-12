// Combat engine: card zones, one effect interpreter, enemy intents.
// Zones: draw / hand / discard / exhaust / limbo (resolving). Every card
// instance has a unique id and lives in exactly one zone at all times;
// the zone invariant is hammered by 10,000 random bot turns in tests.
// Illegal plays validate before paying, so they leave the state untouched.

import { CARDS, upgradedOps } from './cards.js';
import { chooseIntent } from './enemies.js';
import {
  EFFECT_DEPTH_CAP, ENERGY_PER_TURN, HAND_CAP, HAND_DRAW, WARD_BLOCK,
} from './config.js';

let instanceCounter = 0;

export function makeInstance(cardId, upgraded = false) {
  instanceCounter += 1;
  return { uid: instanceCounter, cardId, upgraded };
}

export function resetInstanceCounter(value = 0) {
  instanceCounter = value;
}

export function createCombat({ deck, enemies, player, rng, log }) {
  const combat = {
    drawPile: deck.map((c) => ({ ...c })),
    hand: [],
    discardPile: [],
    exhaustPile: [],
    limbo: [],
    enemies,
    player, // { hp, maxHp, block, energy, strength, statuses }
    rng,
    log: log ?? [],
    turn: 0,
    over: false,
    won: false,
    kills: 0,
    effectDepth: 0,
    depthCapHits: 0,
    popups: [],
  };
  rng.shuffle(combat.drawPile);
  for (const enemy of enemies) chooseIntent(enemy);
  startPlayerTurn(combat);
  return combat;
}

export function allZoneCards(combat) {
  return [
    ...combat.drawPile, ...combat.hand, ...combat.discardPile,
    ...combat.exhaustPile, ...combat.limbo,
  ];
}

function popup(combat, target, text, kind) {
  combat.popups.push({ target, text, kind, at: combat.turn });
  if (combat.popups.length > 8) combat.popups.shift();
}

export function drawCards(combat, n) {
  for (let i = 0; i < n; i++) {
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) return;
      combat.drawPile = combat.discardPile;
      combat.discardPile = [];
      combat.rng.shuffle(combat.drawPile);
      combat.log.push('reshuffle discard into draw');
    }
    const card = combat.drawPile.pop();
    if (combat.hand.length >= HAND_CAP) {
      combat.discardPile.push(card); // overdraw burns to discard, by rule
      combat.log.push(`burned ${card.cardId} (hand full)`);
    } else {
      combat.hand.push(card);
    }
  }
}

function tickPoison(combat, who, label) {
  const poison = who.statuses.poison;
  if (poison > 0 && who.hp > 0) {
    who.hp -= poison;
    who.statuses.poison -= 1;
    popup(combat, label, `-${poison} POISON`, 'poison');
    combat.log.push(`${label} takes ${poison} poison`);
  }
}

function decayStatuses(who) {
  if (who.statuses.vulnerable > 0) who.statuses.vulnerable -= 1;
  if (who.statuses.weak > 0) who.statuses.weak -= 1;
}

export function startPlayerTurn(combat) {
  combat.turn += 1;
  const player = combat.player;
  player.block = WARD_BLOCK; // Ember Ward relic, every turn
  player.energy = ENERGY_PER_TURN;
  tickPoison(combat, player, 'player');
  drawCards(combat, HAND_DRAW);
  combat.log.push(`turn ${combat.turn} begins`);
  checkCombatEnd(combat);
}

export function damageEnemy(combat, enemy, base) {
  let amount = base + combat.player.strength;
  if (combat.player.statuses.weak > 0) amount = Math.floor(amount * 0.75);
  if (enemy.statuses.vulnerable > 0) amount = Math.floor(amount * 1.5);
  amount = Math.max(0, amount);
  const blocked = Math.min(enemy.block, amount);
  enemy.block -= blocked;
  const dealt = amount - blocked;
  enemy.hp -= dealt;
  popup(combat, enemy.name, dealt > 0 ? `-${dealt}` : 'BLOCKED', 'damage');
  combat.log.push(`${enemy.name} takes ${dealt} (${blocked} blocked)`);
  if (enemy.hp <= 0 && enemy.alive) {
    enemy.alive = false;
    combat.kills += 1;
    popup(combat, enemy.name, 'SLAIN', 'kill');
    combat.log.push(`${enemy.name} slain`);
  }
  return dealt;
}

export function damagePlayer(combat, base, attacker) {
  let amount = base + (attacker?.strength ?? 0);
  if (attacker && attacker.statuses.weak > 0) amount = Math.floor(amount * 0.75);
  if (combat.player.statuses.vulnerable > 0) amount = Math.floor(amount * 1.5);
  amount = Math.max(0, amount);
  const blocked = Math.min(combat.player.block, amount);
  combat.player.block -= blocked;
  const dealt = amount - blocked;
  combat.player.hp -= dealt;
  popup(combat, 'player', dealt > 0 ? `-${dealt}` : 'BLOCKED', 'hurt');
  combat.log.push(`player takes ${dealt} (${blocked} blocked)`);
  return dealt;
}

export function applyOp(combat, op, target) {
  // Depth cap: a draw-on-draw style chain stops here with a log line.
  combat.effectDepth += 1;
  if (combat.effectDepth > EFFECT_DEPTH_CAP) {
    combat.depthCapHits += 1;
    combat.log.push(`effect depth cap ${EFFECT_DEPTH_CAP} reached; chain stopped`);
    combat.effectDepth -= 1;
    return;
  }
  try {
    const living = combat.enemies.filter((e) => e.alive);
    switch (op.op) {
      case 'damage': {
        const targets = op.all ? living : [target];
        for (const enemy of targets) {
          for (let hit = 0; hit < (op.hits ?? 1); hit++) {
            if (enemy.alive) damageEnemy(combat, enemy, op.n);
          }
        }
        break;
      }
      case 'block':
        combat.player.block += op.n;
        popup(combat, 'player', `+${op.n} BLOCK`, 'block');
        combat.log.push(`player gains ${op.n} block`);
        break;
      case 'draw':
        drawCards(combat, op.n);
        break;
      case 'energy':
        combat.player.energy += op.n;
        popup(combat, 'player', `+${op.n} ENERGY`, 'energy');
        break;
      case 'heal': {
        const healed = Math.min(op.n, combat.player.maxHp - combat.player.hp);
        combat.player.hp += healed;
        popup(combat, 'player', `+${healed} HP`, 'heal');
        break;
      }
      case 'status': {
        if (op.self) {
          if (op.kind === 'strength') combat.player.strength += op.n;
          else combat.player.statuses[op.kind] += op.n;
          popup(combat, 'player', `+${op.n} ${op.kind.toUpperCase()}`, 'buff');
        } else {
          const targets = op.all ? living : [target];
          for (const enemy of targets) {
            enemy.statuses[op.kind] += op.n;
            popup(combat, enemy.name, `${op.kind.toUpperCase()} ${op.n}`, 'hex');
          }
        }
        break;
      }
      default:
        combat.log.push(`unknown op ${op.op}`);
    }
  } finally {
    combat.effectDepth -= 1;
  }
}

// Validate first, pay second: an illegal play changes nothing at all.
export function canPlay(combat, uid, targetIndex) {
  if (combat.over) return { ok: false, reason: 'combat over' };
  const instance = combat.hand.find((c) => c.uid === uid);
  if (!instance) return { ok: false, reason: 'card not in hand' };
  const def = CARDS[instance.cardId];
  if (combat.player.energy < def.cost) return { ok: false, reason: 'not enough energy' };
  if (def.target === 'enemy') {
    const target = combat.enemies[targetIndex];
    if (!target || !target.alive) return { ok: false, reason: 'invalid target' };
  }
  return { ok: true, instance, def };
}

export function playCard(combat, uid, targetIndex = 0) {
  const check = canPlay(combat, uid, targetIndex);
  if (!check.ok) return check;
  const { instance, def } = check;
  combat.player.energy -= def.cost;
  combat.hand = combat.hand.filter((c) => c.uid !== uid);
  combat.limbo.push(instance); // resolving: cannot be redrawn mid-effect
  const target = combat.enemies[targetIndex];
  const ops = instance.upgraded ? upgradedOps(instance.cardId) : def.ops;
  combat.log.push(`play ${def.name}${instance.upgraded ? '+' : ''}`);
  for (const op of ops) applyOp(combat, op, target);
  combat.limbo = combat.limbo.filter((c) => c.uid !== uid);
  if (def.exhaust) combat.exhaustPile.push(instance);
  else combat.discardPile.push(instance);
  checkCombatEnd(combat);
  return { ok: true };
}

export function executeIntent(combat, enemy) {
  // Executes exactly the displayed intent; returns what was executed so the
  // intent-honesty test can compare display vs execution.
  const move = enemy.intent;
  const executed = { ...move };
  switch (move.kind) {
    case 'attack':
      damagePlayer(combat, move.n, enemy);
      break;
    case 'block':
      enemy.block += move.n;
      popup(combat, enemy.name, `+${move.n} BLOCK`, 'block');
      break;
    case 'buff':
      enemy.strength += move.n;
      popup(combat, enemy.name, `STR +${move.n}`, 'buff');
      break;
    case 'hex':
      if (move.status === 'poison') combat.player.statuses.poison += move.n;
      else combat.player.statuses[move.status] += move.n;
      popup(combat, 'player', `${move.status.toUpperCase()} ${move.n}`, 'hex');
      break;
    default:
      break;
  }
  combat.log.push(`${enemy.name} executes ${move.kind} ${move.n}`);
  return executed;
}

export function endTurn(combat) {
  if (combat.over) return;
  combat.discardPile.push(...combat.hand);
  combat.hand = [];
  decayStatuses(combat.player);
  for (const enemy of combat.enemies) {
    if (!enemy.alive) continue;
    enemy.block = 0;
    tickPoison(combat, enemy, enemy.name);
    if (enemy.hp <= 0 && enemy.alive) {
      enemy.alive = false;
      combat.kills += 1;
      combat.log.push(`${enemy.name} dies of poison`);
      continue;
    }
    executeIntent(combat, enemy);
    decayStatuses(enemy);
    chooseIntent(enemy);
    if (combat.player.hp <= 0) break;
  }
  checkCombatEnd(combat);
  if (!combat.over) startPlayerTurn(combat);
}

export function checkCombatEnd(combat) {
  if (combat.player.hp <= 0) {
    combat.over = true;
    combat.won = false;
    combat.log.push('player fallen');
  } else if (combat.enemies.every((e) => !e.alive)) {
    combat.over = true;
    combat.won = true;
    combat.log.push('combat won');
  }
  return combat.over;
}

export function combatSnapshot(combat) {
  return {
    turn: combat.turn,
    energy: combat.player.energy,
    hp: combat.player.hp,
    block: combat.player.block,
    hand: combat.hand.map((c) => c.cardId),
    draw: combat.drawPile.length,
    discard: combat.discardPile.length,
    enemies: combat.enemies.map((e) => ({
      name: e.name, hp: e.hp, block: e.block, intent: e.intent, alive: e.alive,
    })),
    over: combat.over,
    won: combat.won,
  };
}
