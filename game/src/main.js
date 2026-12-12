// EMBERDECK entry point: canvas stage, run state, action dispatch.
// Click a card, then an enemy for targeted cards; skills play immediately.
// Meta progression (best score, runs played, acts cleared) lives in
// localStorage; the run itself is fully seeded and reproducible.

import { CARDS } from './cards.js';
import { endTurn, playCard } from './combat.js';
import { attachInput } from './input.js';
import { render } from './render.js';
import {
  buyCard, chooseEvent, createRun, enterNode, leaveShop, pickReward,
  removeCardAtShop, restChoice, runScore, settleCombat,
} from './run.js';
import { shotManifest, stageShot } from './shots.js';
import { sfx } from './audio.js';
import { STAGE_H, STAGE_W } from './config.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = STAGE_W;
canvas.height = STAGE_H;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
  canvas.style.width = `${Math.floor(STAGE_W * scale)}px`;
  canvas.style.height = `${Math.floor(STAGE_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number(params.get('seed'));
const startSeed = Number.isFinite(seedParam) && seedParam > 0
  ? Math.floor(seedParam)
  : Math.floor(Math.random() * 900000) + 1000;

let run = shot ? stageShot(shot, startSeed) : createRun(startSeed);
const ui = {
  buttons: [],
  selectedUid: null,
  showHelp: false,
  message: null,
  bestScore: null,
  runs: 0,
};

function loadMeta() {
  try {
    const raw = window.localStorage.getItem('emberdeck-meta');
    if (raw) {
      const meta = JSON.parse(raw);
      ui.bestScore = meta.bestScore ?? null;
      ui.runs = meta.runs ?? 0;
    }
  } catch {
    // Storage may be unavailable; the game plays fine without it.
  }
}

function saveMeta() {
  try {
    window.localStorage.setItem('emberdeck-meta', JSON.stringify({
      bestScore: ui.bestScore, runs: ui.runs,
    }));
  } catch {
    // See loadMeta.
  }
}
loadMeta();

let metaRecordedFor = null;
function recordMetaIfDone() {
  if (run.phase !== 'done' || metaRecordedFor === run) return;
  metaRecordedFor = run;
  const score = runScore(run).total;
  ui.runs += 1;
  if (ui.bestScore === null || score > ui.bestScore) ui.bestScore = score;
  saveMeta();
  if (run.victory) sfx.victory();
  else sfx.defeat();
}

function announce() {
  const combat = run.combat;
  status.textContent = combat
    ? `Act ${run.act}, floor ${run.floor}. HP ${combat.player.hp}, energy ${combat.player.energy} of 3, `
      + `hand ${combat.hand.length} cards. Enemies: `
      + combat.enemies.filter((e) => e.alive)
        .map((e) => `${e.name} ${e.hp} HP, intent ${e.intent.kind} ${e.intent.n}`).join('; ')
    : `Act ${run.act}, floor ${run.floor}, HP ${run.hp}, gold ${run.gold}, deck ${run.deck.length}. ${run.message}`;
}

function afterAction() {
  settleCombat(run);
  ui.selectedUid = null;
  recordMetaIfDone();
  announce();
  draw();
}

function tryPlay(uid, targetIndex) {
  const instance = run.combat.hand.find((c) => c.uid === uid);
  if (!instance) return;
  const result = playCard(run.combat, uid, targetIndex);
  if (!result.ok) {
    ui.message = result.reason === 'not enough energy'
      ? `Not enough energy for ${CARDS[instance.cardId].name}.`
      : 'That play is not legal here.';
    draw();
    return;
  }
  ui.message = null;
  if (CARDS[instance.cardId].kind === 'attack') sfx.hit();
  else sfx.block();
  afterAction();
}

function dispatch(action, data) {
  if (ui.showHelp && action !== 'help') ui.showHelp = false;
  switch (action) {
    case 'help':
      ui.showHelp = !ui.showHelp;
      draw();
      break;
    case 'background':
      ui.selectedUid = null;
      ui.message = null;
      draw();
      break;
    case 'newRun':
      run = createRun(Math.floor(Math.random() * 900000) + 1000);
      ui.message = null;
      afterAction();
      break;
    case 'replay':
      run = createRun(run.seed);
      ui.message = null;
      afterAction();
      break;
    case 'node': {
      const result = enterNode(run, data);
      if (result.ok) sfx.click();
      ui.message = null;
      afterAction();
      break;
    }
    case 'card': {
      if (run.phase !== 'combat') break;
      const instance = run.combat.hand.find((c) => c.uid === data);
      if (!instance) break;
      const def = CARDS[instance.cardId];
      if (def.target === 'enemy') {
        ui.selectedUid = ui.selectedUid === data ? null : data;
        ui.message = ui.selectedUid ? `${def.name}: click an enemy.` : null;
        sfx.card();
        draw();
      } else {
        tryPlay(data, 0);
      }
      break;
    }
    case 'cardKey': {
      if (run.phase !== 'combat') break;
      const instance = run.combat.hand[data];
      if (instance) dispatch('card', instance.uid);
      break;
    }
    case 'enemy':
      if (run.phase === 'combat' && ui.selectedUid !== null) {
        tryPlay(ui.selectedUid, data);
      }
      break;
    case 'endTurn':
      if (run.phase === 'combat') {
        ui.message = null;
        endTurn(run.combat);
        sfx.hurt();
        afterAction();
      }
      break;
    case 'reward':
      pickReward(run, data);
      sfx.reward();
      ui.message = null;
      afterAction();
      break;
    case 'buy': {
      const result = buyCard(run, data);
      ui.message = result.ok ? null : 'Not enough gold.';
      if (result.ok) sfx.reward();
      afterAction();
      break;
    }
    case 'removeCard': {
      const result = removeCardAtShop(run);
      ui.message = result.ok ? null : (result.reason ?? 'Cannot remove.');
      afterAction();
      break;
    }
    case 'leaveShop':
      leaveShop(run);
      ui.message = null;
      afterAction();
      break;
    case 'rest':
      restChoice(run, data);
      sfx.block();
      ui.message = null;
      afterAction();
      break;
    case 'event':
      chooseEvent(run, data);
      ui.message = null;
      afterAction();
      break;
    default:
      break;
  }
}

function draw() {
  render(ctx, run, ui);
}

attachInput(canvas, ui, dispatch);
announce();
draw();

if (shot) {
  window.__emberShot = shotManifest(shot, run);
}

// Exposed for headless verification of the exact shipped logic.
window.__ember = { getRun: () => run, dispatch };
