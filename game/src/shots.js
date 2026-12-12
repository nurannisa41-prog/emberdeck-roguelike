// Deterministic screenshot scenes: ?shot=start|play|climax|end&seed=N
// Each scene plays the real rules forward with the greedy bot until it
// reaches the beat it must show, so every counter in the frame is the
// run's own arithmetic. The manifest lands on window.__emberShot.

import {
  availableNodes, botPlayRun, botTakeTurn, buyCard, chooseEvent, createRun,
  enterNode, leaveShop, pickReward, removeCardAtShop, restChoice, runScore,
  settleCombat,
} from './run.js';

// One bot decision, mirroring botPlayRun's policy.
function botStep(run) {
  if (run.phase === 'map') {
    const options = availableNodes(run);
    if (!options.length) return false;
    let choice = options[0];
    if (run.hp < run.maxHp * 0.45) choice = options.find((n) => n.type === 'rest') ?? choice;
    else if (run.gold >= 70) choice = options.find((n) => n.type === 'shop') ?? choice;
    else choice = options.find((n) => n.type === 'fight') ?? choice;
    enterNode(run, choice.id);
  } else if (run.phase === 'combat') {
    botTakeTurn(run);
    settleCombat(run);
  } else if (run.phase === 'reward') pickReward(run, 0);
  else if (run.phase === 'shop') {
    if (run.gold >= 50) removeCardAtShop(run);
    else if (run.shopStock[0]) buyCard(run, 0);
    leaveShop(run);
  } else if (run.phase === 'rest') {
    restChoice(run, run.hp < run.maxHp * 0.7 ? 'heal' : 'upgrade');
  } else if (run.phase === 'event') chooseEvent(run, run.hp > 30 ? 0 : 1);
  return run.phase !== 'done';
}

function driveUntil(seed, predicate, maxSteps = 300) {
  // Deterministic seed search: the named seed first, then neighbours, so a
  // scene always lands on its beat without hand-placed state.
  for (let offset = 0; offset < 400; offset++) {
    const run = createRun(seed + offset);
    let steps = 0;
    while (steps++ < maxSteps) {
      if (predicate(run)) return run;
      if (!botStep(run)) break;
    }
    if (predicate(run)) return run;
  }
  return createRun(seed);
}

export function stageShot(shot, seed) {
  if (shot === 'start') {
    // Cover: mid-combat hero frame — turn 2+, full hand, 3/3 energy,
    // ward block up, 2-3 enemies telegraphing quantified intents.
    return driveUntil(seed, (run) => (
      run.phase === 'combat'
      && run.combat.turn >= 2
      && run.combat.hand.length === 5
      && run.combat.player.energy === 3
      && run.combat.enemies.filter((e) => e.alive).length >= 2
      && run.floor >= 3 && run.deck.length >= 12
      && run.combat.enemies.some((e) => e.alive && e.intent.kind === 'attack')
    ));
  }
  if (shot === 'play') {
    // Map frame: several rooms cleared, path taken marked, road ahead open.
    return driveUntil(seed, (run) => (
      run.phase === 'map' && run.floor >= 4 && run.deck.length >= 11
    ));
  }
  if (shot === 'climax') {
    // Reward frame: pick-1-of-3 after a won fight, deck already grown.
    return driveUntil(seed, (run) => (
      run.phase === 'reward' && run.deck.length >= 13 && run.act >= 2
    ));
  }
  // end: a full bot run to its results frame, victory preferred.
  for (let offset = 0; offset < 400; offset++) {
    const run = botPlayRun(seed + offset);
    if (run.victory) return run;
    if (offset === 399) return run;
  }
  return botPlayRun(seed);
}

export function shotManifest(shot, run) {
  const combat = run.combat;
  return {
    shot,
    seed: run.seed,
    phase: run.phase,
    act: run.act,
    floor: run.floor,
    hp: combat ? combat.player.hp : run.hp,
    gold: run.gold,
    deck: run.deck.length,
    hand: combat ? combat.hand.length : 0,
    energy: combat ? combat.player.energy : null,
    block: combat ? combat.player.block : null,
    enemies: combat
      ? combat.enemies.map((e) => `${e.name} ${e.hp}/${e.maxHp} ${e.intent.kind} ${e.intent.n}`)
      : [],
    rewardChoices: run.rewardChoices,
    victory: run.victory,
    score: runScore(run).total,
  };
}
