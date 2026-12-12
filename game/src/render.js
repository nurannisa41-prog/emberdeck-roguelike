// Canvas renderer: one 1280x800 stage (the 256x160 judge ratio), hero-first
// composition, no text below 18px. Combat puts the player left and 1-3 large
// enemies right with quantified intent pills; the hand fans along the
// bottom with cost orbs; energy, HP, and block are always numbered.
// Every clickable thing registers a button rect in ui.buttons for input.js.

import { CARDS, cardDisplayName, cardTextLines } from './cards.js';
import { intentLabel } from './enemies.js';
import { NODE_TYPES } from './map.js';
import { availableNodes, runScore } from './run.js';
import {
  PALETTE, RARITY_COLORS, STAGE_H, STAGE_W, TAGLINE, TITLE,
} from './config.js';

function font(ctx, size, weight = 700) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
}

function text(ctx, value, x, y, size, color = PALETTE.ink, align = 'center', weight = 700) {
  font(ctx, size, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pill(ctx, x, y, w, h, fill, edge) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function button(ctx, ui, x, y, w, h, label, action, data, fill = '#7a2e4d') {
  roundRect(ctx, x, y, w, h, 16);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2, 24, PALETTE.ink);
  ui.buttons.push({ x, y, w, h, action, data });
}

function background(ctx, run) {
  const grad = ctx.createLinearGradient(0, 0, 0, STAGE_H);
  grad.addColorStop(0, PALETTE.bgTop);
  grad.addColorStop(1, PALETTE.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  // One dominant light anchor: the arena glow behind the fighters.
  const glow = ctx.createRadialGradient(640, 330, 60, 640, 330, 560);
  glow.addColorStop(0, 'rgba(255,154,60,0.42)');
  glow.addColorStop(1, 'rgba(255,154,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  // Ember motes, fixed pattern per act so frames stay stable.
  ctx.fillStyle = 'rgba(255,201,60,0.55)';
  for (let i = 0; i < 42; i++) {
    const fx = Math.abs(Math.sin(i * 127.1 + run.act * 311.7) * 43758.5453) % 1;
    const fy = Math.abs(Math.sin(i * 269.5 + run.act * 183.3) * 28001.8384) % 1;
    const x = 20 + fx * 1240;
    const y = 40 + fy * 700;
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
}

function topBar(ctx, run) {
  ctx.fillStyle = 'rgba(20,10,28,0.88)';
  ctx.fillRect(0, 0, STAGE_W, 78);
  text(ctx, TITLE, 28, 40, 40, PALETTE.gold, 'left', 900);
  text(ctx, TAGLINE, 330, 42, 20, PALETTE.muted, 'left', 600);
  // Exactly three counters beyond HP/energy: floor, gold, deck size.
  const counters = [
    [`ACT ${run.act} · FLOOR ${run.floor}`, 196],
    [`GOLD ${run.gold}`, 132],
    [`DECK ${run.deck.length}`, 132],
  ];
  let x = STAGE_W - 24;
  for (let i = counters.length - 1; i >= 0; i--) {
    const [label, w] = counters[i];
    x -= w;
    pill(ctx, x, 16, w, 46, PALETTE.panel, PALETTE.panelEdge);
    text(ctx, label, x + w / 2, 40, 21, PALETTE.ink);
    x -= 12;
  }
}

function hpBar(ctx, x, y, w, hp, maxHp, block) {
  roundRect(ctx, x, y, w, 30, 8);
  ctx.fillStyle = PALETTE.hpBack;
  ctx.fill();
  const frac = Math.max(0, Math.min(1, hp / maxHp));
  if (frac > 0) {
    roundRect(ctx, x, y, Math.max(18, w * frac), 30, 8);
    ctx.fillStyle = PALETTE.hp;
    ctx.fill();
  }
  const label = block > 0 ? `${Math.max(0, hp)}/${maxHp} HP · BLK ${block}` : `${Math.max(0, hp)}/${maxHp} HP`;
  font(ctx, 20, 900);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(20,10,28,0.9)';
  ctx.lineWidth = 4;
  ctx.strokeText(label, x + w / 2, y + 16);
  text(ctx, label, x + w / 2, y + 16, 20, '#ffffff', 'center', 900);
}

function statusPills(ctx, x, y, statuses, strength) {
  const items = [];
  if (strength > 0) items.push([`STR +${strength}`, PALETTE.strength]);
  if (statuses.vulnerable > 0) items.push([`VULN ${statuses.vulnerable}`, PALETTE.vulnerable]);
  if (statuses.weak > 0) items.push([`WEAK ${statuses.weak}`, PALETTE.weak]);
  if (statuses.poison > 0) items.push([`POISON ${statuses.poison}`, PALETTE.poison]);
  let cx = x;
  for (const [label, color] of items) {
    const w = 26 + label.length * 12;
    pill(ctx, cx, y, w, 32, 'rgba(20,10,28,0.9)', color);
    text(ctx, label, cx + w / 2, y + 17, 18, color);
    cx += w + 8;
  }
}

function drawPlayer(ctx, x, baseline, scale = 1) {
  const h = 300 * scale;
  ctx.save();
  ctx.translate(x, baseline);
  ctx.scale(scale, scale);
  // Cloak: a tall ember-keeper silhouette.
  ctx.fillStyle = '#2e5e6b';
  ctx.beginPath();
  ctx.moveTo(-72, 0);
  ctx.quadraticCurveTo(-86, -190, -34, -252);
  ctx.quadraticCurveTo(0, -292, 40, -252);
  ctx.quadraticCurveTo(84, -180, 68, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3f8296';
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.quadraticCurveTo(-40, -170, -8, -238);
  ctx.quadraticCurveTo(30, -170, 30, 0);
  ctx.closePath();
  ctx.fill();
  // Hood and face glow.
  ctx.fillStyle = '#17323b';
  ctx.beginPath();
  ctx.arc(2, -248, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(8, -242, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b1a12';
  ctx.beginPath();
  ctx.arc(16, -246, 4, 0, Math.PI * 2);
  ctx.arc(0, -246, 4, 0, Math.PI * 2);
  ctx.fill();
  // Lantern staff: the light anchor the keeper carries.
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(58, -120);
  ctx.lineTo(96, -268);
  ctx.stroke();
  const lamp = ctx.createRadialGradient(104, -282, 4, 104, -282, 74);
  lamp.addColorStop(0, 'rgba(255,220,130,0.95)');
  lamp.addColorStop(1, 'rgba(255,154,60,0)');
  ctx.fillStyle = lamp;
  ctx.beginPath();
  ctx.arc(104, -282, 74, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, 84, -306, 40, 50, 8);
  ctx.fillStyle = '#3a2a1a';
  ctx.fill();
  roundRect(ctx, 92, -298, 24, 34, 5);
  ctx.fillStyle = '#ffc93c';
  ctx.fill();
  // Scarf.
  ctx.fillStyle = '#e5484d';
  ctx.beginPath();
  ctx.moveTo(-30, -206);
  ctx.lineTo(38, -206);
  ctx.lineTo(18, -168);
  ctx.lineTo(-16, -168);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  return h;
}

function drawEnemy(ctx, enemy, x, baseline, scale = 1) {
  ctx.save();
  ctx.translate(x, baseline);
  ctx.scale(scale, scale);
  const { body, accent, shape } = enemy;
  ctx.fillStyle = body;
  if (shape === 'hound') {
    ctx.beginPath(); // body, head, legs, tail
    ctx.ellipse(0, -92, 104, 56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-104, -132, 46, 36, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-72, -70, 22, 70);
    ctx.fillRect(48, -70, 22, 70);
    ctx.strokeStyle = body;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(96, -118);
    ctx.quadraticCurveTo(148, -168, 132, -212);
    ctx.stroke();
    ctx.fillStyle = accent; // ear flame + eye
    ctx.beginPath();
    ctx.moveTo(-118, -162);
    ctx.lineTo(-92, -216);
    ctx.lineTo(-72, -160);
    ctx.closePath();
    ctx.fill();
  } else if (shape === 'serpent') {
    ctx.strokeStyle = body;
    ctx.lineWidth = 52;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-96, -26);
    ctx.quadraticCurveTo(60, -30, 30, -120);
    ctx.quadraticCurveTo(4, -196, -40, -226);
    ctx.stroke();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(-58, -232, 48, 34, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-96, -220);
    ctx.lineTo(-140, -204);
    ctx.lineTo(-98, -196);
    ctx.closePath();
    ctx.fill();
  } else if (shape === 'maw') {
    ctx.beginPath(); // a furnace mouth on stubby legs
    ctx.ellipse(0, -150, 128, 138, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-96, -44, 38, 44);
    ctx.fillRect(58, -44, 38, 44);
    ctx.fillStyle = '#2b0f14';
    ctx.beginPath();
    ctx.ellipse(-8, -128, 88, 62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent; // teeth
    for (let i = 0; i < 6; i++) {
      const tx = -78 + i * 28;
      ctx.beginPath();
      ctx.moveTo(tx, -182);
      ctx.lineTo(tx + 14, -182);
      ctx.lineTo(tx + 7, -142);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(tx, -76);
      ctx.lineTo(tx + 14, -76);
      ctx.lineTo(tx + 7, -112);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#ff7847'; // fire in the throat
    ctx.beginPath();
    ctx.ellipse(-8, -124, 34, 24, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Upright figures: imp, golem, wraith, brute, knight, witch.
    const wide = shape === 'golem' || shape === 'brute' ? 96 : 72;
    ctx.beginPath();
    ctx.moveTo(-wide, 0);
    ctx.quadraticCurveTo(-wide - 12, -170, -wide * 0.55, -216);
    ctx.lineTo(wide * 0.55, -216);
    ctx.quadraticCurveTo(wide + 12, -170, wide, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath(); // head
    ctx.arc(0, -248, shape === 'golem' ? 46 : 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent;
    if (shape === 'imp') { // horns
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 26, -278);
        ctx.lineTo(side * 62, -332);
        ctx.lineTo(side * 8, -292);
        ctx.closePath();
        ctx.fill();
      }
    } else if (shape === 'witch') { // tall hat
      ctx.beginPath();
      ctx.moveTo(-58, -272);
      ctx.lineTo(58, -272);
      ctx.lineTo(10, -372);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-72, -282, 144, 16);
    } else if (shape === 'knight') { // helm crest + shield
      ctx.beginPath();
      ctx.moveTo(-8, -288);
      ctx.quadraticCurveTo(52, -330, 66, -286);
      ctx.quadraticCurveTo(24, -300, -8, -288);
      ctx.fill();
      ctx.fillStyle = '#5b5470';
      roundRect(ctx, -118, -196, 66, 118, 14);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 5;
      ctx.stroke();
    } else if (shape === 'wraith') { // lantern in hand
      const lamp = ctx.createRadialGradient(-104, -150, 4, -104, -150, 66);
      lamp.addColorStop(0, 'rgba(255,226,154,0.95)');
      lamp.addColorStop(1, 'rgba(255,226,154,0)');
      ctx.fillStyle = lamp;
      ctx.beginPath();
      ctx.arc(-104, -150, 66, 0, Math.PI * 2);
      ctx.fill();
      roundRect(ctx, -124, -176, 40, 52, 8);
      ctx.fillStyle = '#2b2a3a';
      ctx.fill();
      roundRect(ctx, -116, -168, 24, 36, 5);
      ctx.fillStyle = accent;
      ctx.fill();
    } else if (shape === 'golem' || shape === 'brute') { // shoulder rocks
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * (wide + 6), -196, 34, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (!['hound', 'serpent', 'maw'].includes(shape)) {
    ctx.strokeStyle = body;
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-64, -168);
    ctx.lineTo(-102, -84);
    ctx.moveTo(64, -168);
    ctx.lineTo(102, -84);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(-58, -104, 116, 18);
    if (shape === 'imp') {
      ctx.fillStyle = '#7a2e4d';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 52, -196);
        ctx.lineTo(side * 138, -262);
        ctx.lineTo(side * 118, -150);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  // Eyes: two accent dots read at thumbnail scale on every shape.
  if (shape !== 'maw') {
    ctx.fillStyle = accent;
    const eyeY = shape === 'hound' ? -140 : shape === 'serpent' ? -240 : -252;
    const eyeX = shape === 'hound' ? -116 : shape === 'serpent' ? -72 : -16;
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, 7, 0, Math.PI * 2);
    ctx.arc(eyeX + 30, eyeY, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawCard(ctx, instance, x, y, w, h, options = {}) {
  const def = CARDS[instance.cardId];
  ctx.save();
  if (options.angle) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(options.angle);
    ctx.translate(-w / 2, -h / 2);
    x = 0;
    y = 0;
  }
  roundRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = RARITY_COLORS[def.rarity];
  ctx.fill();
  ctx.strokeStyle = options.selected ? '#ff7847' : '#5a3a22';
  ctx.lineWidth = options.selected ? 7 : 4;
  ctx.stroke();
  // Art band: kind glyph over a sun disc.
  const artY = y + h * 0.30;
  ctx.fillStyle = def.kind === 'attack' ? '#a63d2a' : '#2e5e6b';
  roundRect(ctx, x + 12, y + 52, w - 24, h * 0.34, 12);
  ctx.fill();
  ctx.fillStyle = '#ffc93c';
  ctx.beginPath();
  ctx.arc(x + w / 2, artY + 6, h * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff4e0';
  if (def.kind === 'attack') { // crossed blades
    ctx.save();
    ctx.translate(x + w / 2, artY + 6);
    ctx.rotate(0.7);
    ctx.fillRect(-6, -h * 0.14, 12, h * 0.28);
    ctx.rotate(-1.4);
    ctx.fillRect(-6, -h * 0.14, 12, h * 0.28);
    ctx.restore();
  } else { // shield
    ctx.beginPath();
    ctx.moveTo(x + w / 2, artY - h * 0.13);
    ctx.lineTo(x + w / 2 + 30, artY - h * 0.06);
    ctx.lineTo(x + w / 2 + 24, artY + h * 0.10);
    ctx.lineTo(x + w / 2, artY + h * 0.16);
    ctx.lineTo(x + w / 2 - 24, artY + h * 0.10);
    ctx.lineTo(x + w / 2 - 30, artY - h * 0.06);
    ctx.closePath();
    ctx.fill();
  }
  // Cost orb.
  ctx.beginPath();
  ctx.arc(x + 30, y + 30, 26, 0, Math.PI * 2);
  ctx.fillStyle = options.affordable === false ? '#8a7a68' : PALETTE.energy;
  ctx.fill();
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 4;
  ctx.stroke();
  text(ctx, String(def.cost), x + 30, y + 32, 32, PALETTE.cardInk, 'center', 900);
  // Name (wraps to two lines when long) and kind.
  const name = cardDisplayName(instance);
  const nameSize = w >= 220 ? 27 : 20;
  if (name.length > 13 && name.includes(' ')) {
    const cut = name.lastIndexOf(' ', Math.ceil(name.length / 2) + 3);
    text(ctx, name.slice(0, cut), x + 64, y + 24, nameSize - 2, PALETTE.cardInk, 'left', 900);
    text(ctx, name.slice(cut + 1), x + 64, y + 24 + nameSize, nameSize - 2, PALETTE.cardInk, 'left', 900);
  } else {
    text(ctx, name, x + 64, y + 32, nameSize, PALETTE.cardInk, 'left', 900);
  }
  // Rules text, always >= 19px.
  const lines = cardTextLines(instance);
  if (def.exhaust && !lines.some((l) => l.includes('Exhaust'))) lines.push('Exhaust.');
  const textSize = w >= 220 ? 23 : 19;
  lines.forEach((line, i) => {
    text(ctx, line, x + w / 2, y + h * (lines.length > 1 ? 0.68 : 0.74) + i * (textSize + 5), textSize, PALETTE.cardInk, 'center', 700);
  });
  text(
    ctx, `${def.kind.toUpperCase()} · ${def.rarity.toUpperCase()}`,
    x + w / 2, y + h - 18, 18, '#7a5a3a', 'center', 800,
  );
  ctx.restore();
}

function drawPopups(ctx, combat, positions) {
  const byTarget = new Map();
  for (const pop of combat.popups) byTarget.set(pop.target, pop);
  const recent = [...byTarget.values()].slice(-3);
  recent.forEach((pop, i) => {
    const pos = positions[pop.target] ?? { x: 640, y: 300 };
    const y = pos.y - i * 10;
    const label = pop.text;
    const w = 40 + label.length * 15;
    pill(ctx, pos.x - w / 2, y - 24, w, 48, 'rgba(20,10,28,0.92)', PALETTE.gold);
    const color = pop.kind === 'damage' || pop.kind === 'hurt' ? '#ff8f8f'
      : pop.kind === 'block' ? PALETTE.block
        : pop.kind === 'poison' ? PALETTE.poison : PALETTE.gold;
    text(ctx, label, pos.x, y + 1, 28, color, 'center', 900);
  });
}

function drawCombat(ctx, run, ui) {
  const combat = run.combat;
  const baseline = 512;
  // Arena floor.
  ctx.fillStyle = PALETTE.floor;
  ctx.beginPath();
  ctx.ellipse(640, baseline + 18, 620, 54, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,154,60,0.5)';
  ctx.lineWidth = 3;
  ctx.stroke();

  const positions = { player: { x: 235, y: 188 } };
  drawPlayer(ctx, 235, baseline);
  text(ctx, 'EMBER KEEPER', 235, baseline + 6, 22, PALETTE.ink, 'center', 900);
  hpBar(ctx, 125, baseline + 22, 220, combat.player.hp, combat.player.maxHp, combat.player.block);
  statusPills(ctx, 125, 118, combat.player.statuses, combat.player.strength);

  const living = combat.enemies;
  const slots = living.length === 1 ? [880]
    : living.length === 2 ? [745, 1035]
      : [655, 880, 1105];
  living.forEach((enemy, i) => {
    const x = slots[i];
    positions[enemy.name] = { x, y: 188 };
    if (!enemy.alive) {
      text(ctx, `${enemy.name} SLAIN`, x, baseline - 90, 24, PALETTE.muted);
      return;
    }
    const scale = enemy.boss ? 1.22 : enemy.elite ? 1.1 : 0.95;
    drawEnemy(ctx, enemy, x, baseline, scale);
    // Intent pill: the telegraph the whole game is about.
    const label = intentLabel(enemy.intent, enemy.strength);
    const danger = enemy.intent.kind === 'attack';
    pill(ctx, x - 82, 104, 164, 52, danger ? '#5e1a24' : '#1d2b4a', danger ? '#ff6b6b' : PALETTE.block);
    text(ctx, label, x, 131, 30, danger ? '#ffb3b3' : '#bfe3ff', 'center', 900);
    text(ctx, enemy.name.toUpperCase(), x, baseline + 6, 22, PALETTE.ink, 'center', 900);
    hpBar(ctx, x - 105, baseline + 22, 210, enemy.hp, enemy.maxHp, enemy.block);
    statusPills(ctx, x - 105, 166, enemy.statuses, enemy.strength);
    ui.buttons.push({ x: x - 120, y: 160, w: 240, h: baseline - 160, action: 'enemy', data: i });
  });

  drawPopups(ctx, combat, positions);

  // Message line above the hand.
  text(ctx, ui.message ?? run.message, 640, 592, 22, PALETTE.muted);

  // Energy orb, draw pile, discard pile, end-turn: the quantified frame.
  ctx.beginPath();
  ctx.arc(96, 700, 54, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.energy;
  ctx.fill();
  ctx.strokeStyle = '#fff4e0';
  ctx.lineWidth = 5;
  ctx.stroke();
  text(ctx, `${combat.player.energy}/3`, 96, 702, 40, PALETTE.cardInk, 'center', 900);
  text(ctx, 'ENERGY', 96, 772, 18, PALETTE.muted, 'center', 800);
  text(ctx, `DRAW ${combat.drawPile.length}`, 96, 622, 20, PALETTE.ink, 'center', 800);
  text(ctx, `DISCARD ${combat.discardPile.length}`, 1178, 622, 20, PALETTE.ink, 'center', 800);
  button(ctx, ui, 1106, 648, 150, 104, 'END TURN', 'endTurn', null, '#8c2f39');

  // Fanned hand of readable cards.
  const hand = combat.hand;
  const cardW = 172;
  const cardH = 180;
  const spacing = hand.length > 5 ? 150 : 182;
  const startX = 640 - ((hand.length - 1) * spacing) / 2 - cardW / 2;
  hand.forEach((instance, i) => {
    const lift = ui.selectedUid === instance.uid ? 30 : 0;
    const x = startX + i * spacing;
    const y = 602 - lift + Math.abs(i - (hand.length - 1) / 2) * 5;
    const angle = (i - (hand.length - 1) / 2) * 0.035;
    drawCard(ctx, instance, x, y, cardW, cardH, {
      angle,
      selected: ui.selectedUid === instance.uid,
      affordable: CARDS[instance.cardId].cost <= combat.player.energy,
    });
    ui.buttons.push({ x, y, w: cardW, h: cardH, action: 'card', data: instance.uid });
    text(ctx, String(i + 1), x + cardW - 16, y + 18, 18, PALETTE.muted, 'center', 800);
  });
}

function nodeXY(node) {
  const x = 170 + node.x * 940;
  const y = node.type === 'boss' ? 168 : 668 - node.row * 60;
  return { x, y };
}

function drawMap(ctx, run, ui) {
  text(ctx, `ACT ${run.act} MAP — pick a road to the boss`, 640, 112, 30, PALETTE.ink, 'center', 900);
  const available = new Set(availableNodes(run).map((n) => n.id));
  // Edges first, taken path in gold.
  for (const node of run.map.nodes) {
    const from = nodeXY(node);
    for (const nextId of node.next) {
      const to = nodeXY(run.map.byId.get(nextId));
      const taken = node.visited && run.map.byId.get(nextId).visited;
      ctx.strokeStyle = taken ? PALETTE.gold : 'rgba(216,191,168,0.4)';
      ctx.lineWidth = taken ? 6 : 3;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    }
  }
  // Entrance marker.
  if (run.currentNodeId === null) {
    text(ctx, 'YOU ARE HERE', 640, 736, 22, PALETTE.block, 'center', 900);
  }
  for (const node of run.map.nodes) {
    const { x, y } = nodeXY(node);
    const def = NODE_TYPES[node.type];
    const isAvailable = available.has(node.id);
    const isCurrent = run.currentNodeId === node.id;
    const r = node.type === 'boss' ? 44 : 30;
    if (isAvailable) {
      ctx.beginPath();
      ctx.arc(x, y, r + 10, 0, Math.PI * 2);
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = node.visited ? '#4a3560' : def.color;
    ctx.fill();
    ctx.strokeStyle = isCurrent ? '#ffffff' : 'rgba(20,10,28,0.8)';
    ctx.lineWidth = isCurrent ? 5 : 3;
    ctx.stroke();
    text(ctx, def.icon, x, y + 2, node.type === 'boss' ? 40 : 30, '#1d1026', 'center', 900);
    if (node.type === 'boss') {
      text(ctx, def.label, x, y + r + 18, 18, PALETTE.muted, 'center', 800);
    }
    if (isCurrent) {
      text(ctx, 'YOU', x - r - 34, y, 20, '#ffffff', 'center', 900);
    }
    if (isAvailable) {
      ui.buttons.push({ x: x - r - 8, y: y - r - 8, w: (r + 8) * 2, h: (r + 8) * 2, action: 'node', data: node.id });
    }
  }
  // Legend, quantified run state at the side.
  const legend = ['X FIGHT', 'E ELITE', '$ SHOP', '+ REST', '? EVENT', 'B BOSS'];
  legend.forEach((line, i) => {
    text(ctx, line, 1188, 240 + i * 42, 20, PALETTE.muted, 'center', 800);
  });
  hpBar(ctx, 28, 700, 240, run.hp, run.maxHp, 0);
  text(ctx, ui.message ?? run.message, 640, 772, 22, PALETTE.muted);
}

function drawReward(ctx, run, ui) {
  text(ctx, 'VICTORY — pick 1 card for your deck', 640, 130, 36, PALETTE.gold, 'center', 900);
  text(ctx, `Deck ${run.deck.length} cards · Gold ${run.gold} · HP ${run.hp}/${run.maxHp}`, 640, 176, 24, PALETTE.muted);
  run.rewardChoices.forEach((cardId, i) => {
    const x = 190 + i * 310;
    drawCard(ctx, { cardId, upgraded: false }, x, 220, 260, 360, {});
    button(ctx, ui, x + 30, 600, 200, 56, 'TAKE IT', 'reward', i, '#2e6b4f');
  });
  button(ctx, ui, 540, 690, 200, 60, 'SKIP', 'reward', -1, '#4a3560');
  text(ctx, ui.message ?? run.message, 640, 776, 20, PALETTE.muted);
}

function drawShop(ctx, run, ui) {
  text(ctx, 'SHOP — cards and removal', 640, 130, 36, PALETTE.gold, 'center', 900);
  text(ctx, `Gold ${run.gold} · Deck ${run.deck.length} cards`, 640, 176, 24, PALETTE.muted);
  run.shopStock.forEach((item, i) => {
    const x = 190 + i * 310;
    drawCard(ctx, { cardId: item.cardId, upgraded: false }, x, 210, 260, 350, {});
    if (item.sold) text(ctx, 'SOLD', x + 130, 386, 36, PALETTE.bad, 'center', 900);
    else button(ctx, ui, x + 30, 578, 200, 56, `BUY ${item.price}g`, 'buy', i, '#7a5a1e');
  });
  button(ctx, ui, 300, 672, 300, 60, 'REMOVE CARD 50g', 'removeCard', null, '#7a2e4d');
  button(ctx, ui, 680, 672, 300, 60, 'LEAVE SHOP', 'leaveShop', null, '#4a3560');
  text(ctx, ui.message ?? run.message, 640, 766, 20, PALETTE.muted);
}

function drawChoice(ctx, run, ui, heading, body, choices) {
  text(ctx, heading, 640, 170, 40, PALETTE.gold, 'center', 900);
  text(ctx, body, 640, 232, 25, PALETTE.ink);
  hpBar(ctx, 520, 272, 240, run.hp, run.maxHp, 0);
  choices.forEach((choice, i) => {
    button(ctx, ui, 340, 350 + i * 110, 600, 84, choice.label, choice.action, choice.data, '#3a2a5e');
  });
  text(ctx, ui.message ?? run.message, 640, 620, 22, PALETTE.muted);
}

function drawResults(ctx, run, ui) {
  const { parts, total } = runScore(run);
  text(
    ctx, run.victory ? 'THE CLIMB IS YOURS' : 'THE EMBERS GO OUT',
    640, 140, 46, run.victory ? PALETTE.gold : PALETTE.bad, 'center', 900,
  );
  text(
    ctx,
    run.victory
      ? `All 3 acts cleared · seed ${run.seed}`
      : `${run.causeOfDeath} · floor ${run.floor} · seed ${run.seed}`,
    640, 196, 26, PALETTE.ink,
  );
  const rows = [
    [`Floors cleared ${run.floor} x 100`, parts.floors],
    [`Enemies slain ${run.kills} x 25`, parts.kills],
    [`Cards added ${run.cardsAdded} x 10`, parts.cards],
    [`Gold kept ${run.gold} x 1`, parts.gold],
    [`HP left ${Math.max(0, run.hp)} x 2`, parts.hp],
    ['Victory bonus', parts.victory],
  ];
  rows.forEach(([label, value], i) => {
    const y = 262 + i * 52;
    text(ctx, label, 420, y, 26, PALETTE.muted, 'left');
    text(ctx, String(value), 860, y, 26, PALETTE.ink, 'right', 900);
  });
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(420, 578);
  ctx.lineTo(860, 578);
  ctx.stroke();
  text(ctx, 'SCORE', 420, 622, 34, PALETTE.gold, 'left', 900);
  text(ctx, String(total), 860, 622, 44, PALETTE.gold, 'right', 900);
  if (ui.bestScore !== null && ui.bestScore !== undefined) {
    text(ctx, `Best score ${ui.bestScore} · runs ${ui.runs ?? 1}`, 640, 676, 22, PALETTE.muted);
  }
  button(ctx, ui, 490, 706, 300, 62, 'NEW RUN (N)', 'newRun', null, '#2e6b4f');
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(12,6,18,0.92)';
  ctx.fillRect(190, 120, 900, 560);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.strokeRect(190, 120, 900, 560);
  const lines = [
    'HOW TO PLAY',
    'Pick a road on the map. Rooms: fight, elite, shop, rest, event, boss.',
    'In combat you draw 5 cards and get 3 energy each turn.',
    'Click a card, then click an enemy to strike it. Skills play at once.',
    'Enemy intent pills show next move: ATK / BLK / STR / hex, with numbers.',
    'Block soaks damage. Ember Ward gives 6 Block every turn.',
    'Vulnerable: +50% damage taken. Weak: -25% damage dealt.',
    'Poison ticks each turn. Strength adds to every hit.',
    'Win fights, pick 1 of 3 cards, thin the deck at shops, climb 3 acts.',
    'Keys: 1-9 card, E end turn, H help, N new seed, R replay seed.',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, 640, 176 + i * 50, i === 0 ? 34 : 23, i === 0 ? PALETTE.gold : PALETTE.ink, 'center', i === 0 ? 900 : 600);
  });
}

export function render(ctx, run, ui) {
  ui.buttons = [];
  background(ctx, run);
  topBar(ctx, run);
  if (run.phase === 'combat' && run.combat) drawCombat(ctx, run, ui);
  else if (run.phase === 'map') drawMap(ctx, run, ui);
  else if (run.phase === 'reward') drawReward(ctx, run, ui);
  else if (run.phase === 'shop') drawShop(ctx, run, ui);
  else if (run.phase === 'rest') {
    drawChoice(ctx, run, ui, 'REST SITE', 'The fire is banked. Choose one:', [
      { label: `HEAL ${Math.round(run.maxHp * 0.3)} HP (30%)`, action: 'rest', data: 'heal' },
      { label: 'UPGRADE A CARD (+50%)', action: 'rest', data: 'upgrade' },
    ]);
  } else if (run.phase === 'event' && run.eventChoice) {
    drawChoice(
      ctx, run, ui, run.eventChoice.title.toUpperCase(), run.eventChoice.body,
      run.eventChoice.choices.map((choice, i) => ({
        label: choice.label.toUpperCase(), action: 'event', data: i,
      })),
    );
  } else if (run.phase === 'done') drawResults(ctx, run, ui);
  if (ui.showHelp) drawHelp(ctx);
  // Seed is always visible: runs are reproducible and shareable.
  text(ctx, `SEED ${run.seed}`, 1252, 780, 18, 'rgba(216,191,168,0.85)', 'right', 700);
}
