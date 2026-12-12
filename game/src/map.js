// Branching room map per act: MAP_ROWS rows of rooms, edges upward, one boss
// room crowning the act. Generation guarantees a start-to-boss path and no
// orphan rooms (every room is reachable from the start and can reach the
// boss) — verified over 500 seeds in the test suite.

import { MAP_ROWS } from './config.js';

export const NODE_TYPES = {
  fight: { label: 'FIGHT', icon: 'X', color: '#e5484d' },
  elite: { label: 'ELITE', icon: 'E', color: '#ff9a3c' },
  shop: { label: 'SHOP', icon: '$', color: '#ffc93c' },
  rest: { label: 'REST', icon: '+', color: '#51d88a' },
  event: { label: 'EVENT', icon: '?', color: '#b8a9e8' },
  boss: { label: 'BOSS', icon: 'B', color: '#ff6b6b' },
  start: { label: 'START', icon: 'S', color: '#4cc2ff' },
};

function roomType(rng, row) {
  if (row === 0) return 'fight';
  if (row === MAP_ROWS - 1) return 'rest'; // breathe before the boss
  return rng.weighted([
    ['fight', 52],
    ['elite', 12],
    ['shop', 12],
    ['rest', 10],
    ['event', 14],
  ]);
}

export function generateMap(rng, act) {
  const rows = [];
  let nextId = 0;
  for (let row = 0; row < MAP_ROWS; row++) {
    const count = row === 0 ? rng.int(2, 3) : rng.int(2, 4);
    const nodes = [];
    for (let col = 0; col < count; col++) {
      nodes.push({
        id: nextId++,
        row,
        col,
        // Spread columns across 0..1 for rendering; jitter keeps it organic.
        x: count === 1 ? 0.5 : 0.12 + (0.76 * col) / (count - 1) + (rng.next() - 0.5) * 0.05,
        type: roomType(rng, row),
        next: [],
        visited: false,
      });
    }
    rows.push(nodes);
  }
  const boss = {
    id: nextId++, row: MAP_ROWS, col: 0, x: 0.5, type: 'boss', next: [], visited: false,
  };

  // Edges: each room links to 1-2 nearest rooms in the row above; then a
  // repair pass gives every upper room at least one incoming edge.
  const allRows = [...rows, [boss]];
  for (let row = 0; row < allRows.length - 1; row++) {
    const lower = allRows[row];
    const upper = allRows[row + 1];
    for (const node of lower) {
      const sorted = [...upper].sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next.push(sorted[0].id);
      if (sorted[1] && rng.chance(0.45)) node.next.push(sorted[1].id);
    }
    for (const target of upper) {
      const hasIncoming = lower.some((node) => node.next.includes(target.id));
      if (!hasIncoming) {
        const nearest = [...lower].sort(
          (a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x),
        )[0];
        nearest.next.push(target.id);
      }
    }
    for (const node of lower) node.next = [...new Set(node.next)];
  }

  const nodes = [...rows.flat(), boss];
  return { act, rows, bossId: boss.id, nodes, byId: new Map(nodes.map((n) => [n.id, n])) };
}

export function reachableFrom(map, nodeId) {
  const seen = new Set();
  const queue = [nodeId];
  while (queue.length) {
    const id = queue.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    for (const next of map.byId.get(id).next) queue.push(next);
  }
  return seen;
}

export function mapIsSound(map) {
  // Every first-row room can reach the boss; no room is orphaned from row 0.
  const fromStart = new Set();
  for (const node of map.rows[0]) {
    for (const id of reachableFrom(map, node.id)) fromStart.add(id);
  }
  if (!fromStart.has(map.bossId)) return false;
  for (const node of map.nodes) {
    if (!fromStart.has(node.id)) return false;
    if (!reachableFrom(map, node.id).has(map.bossId)) return false;
  }
  return true;
}
