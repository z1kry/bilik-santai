import type {
  FleetMode,
  FleetPlacedShip,
  FleetShipKind,
  FleetShot,
} from '@bilik-santai/shared';

export const GRID_SIZE = 10;

export interface FleetShipTemplate {
  id: string;
  kind: FleetShipKind;
  name: string;
  baseWidth: number;
  baseHeight: number;
}

/**
 * Exact Plato Sea Battle 6-Ship Fleet (26 total cells):
 * - 1x 2x5 Aircraft Carrier (10 cells)
 * - 1x 1x5 Battleship (5 cells)
 * - 1x 1x4 Cruiser (4 cells)
 * - 1x 1x3 Destroyer (3 cells)
 * - 2x 1x2 Patrol Boats (2 cells each)
 */
export const PLATO_FLEET: FleetShipTemplate[] = [
  { id: 'carrier', kind: 'carrier-2x5', name: 'Aircraft Carrier', baseWidth: 5, baseHeight: 2 },
  { id: 'battleship', kind: 'battleship-1x5', name: 'Battleship', baseWidth: 5, baseHeight: 1 },
  { id: 'cruiser', kind: 'cruiser-1x4', name: 'Cruiser', baseWidth: 4, baseHeight: 1 },
  { id: 'destroyer', kind: 'destroyer-1x3', name: 'Destroyer', baseWidth: 3, baseHeight: 1 },
  { id: 'patrol-1', kind: 'patrol-1x2', name: 'Patrol Boat', baseWidth: 2, baseHeight: 1 },
  { id: 'patrol-2', kind: 'patrol-1x2', name: 'Gunboat', baseWidth: 2, baseHeight: 1 },
];

/**
 * Classic Battleship 5-Ship Fleet (17 total cells)
 */
export const CLASSIC_FLEET: FleetShipTemplate[] = [
  { id: 'battleship', kind: 'battleship-1x5', name: 'Carrier', baseWidth: 5, baseHeight: 1 },
  { id: 'cruiser', kind: 'cruiser-1x4', name: 'Battleship', baseWidth: 4, baseHeight: 1 },
  { id: 'destroyer', kind: 'destroyer-1x3', name: 'Cruiser', baseWidth: 3, baseHeight: 1 },
  { id: 'submarine', kind: 'submarine-1x3', name: 'Submarine', baseWidth: 3, baseHeight: 1 },
  { id: 'patrol-1', kind: 'patrol-1x2', name: 'Destroyer', baseWidth: 2, baseHeight: 1 },
];

export function getFleetTemplates(mode: FleetMode): FleetShipTemplate[] {
  return mode === 'classic' ? CLASSIC_FLEET : PLATO_FLEET;
}

export function getShipCells(ship: Pick<FleetPlacedShip, 'row' | 'col' | 'width' | 'height'>): {
  row: number;
  col: number;
}[] {
  const cells: { row: number; col: number }[] = [];
  for (let r = ship.row; r < ship.row + ship.height; r++) {
    for (let c = ship.col; c < ship.col + ship.width; c++) {
      cells.push({ row: r, col: c });
    }
  }
  return cells;
}

export function isShipInBounds(ship: Pick<FleetPlacedShip, 'row' | 'col' | 'width' | 'height'>): boolean {
  return (
    ship.row >= 0 &&
    ship.col >= 0 &&
    ship.row + ship.height <= GRID_SIZE &&
    ship.col + ship.width <= GRID_SIZE
  );
}

export function doesShipOverlap(
  candidate: Pick<FleetPlacedShip, 'id' | 'row' | 'col' | 'width' | 'height'>,
  others: FleetPlacedShip[],
): boolean {
  for (const o of others) {
    if (o.id === candidate.id) continue;
    const horizOverlap =
      candidate.col < o.col + o.width && candidate.col + candidate.width > o.col;
    const vertOverlap =
      candidate.row < o.row + o.height && candidate.row + candidate.height > o.row;
    if (horizOverlap && vertOverlap) return true;
  }
  return false;
}

/**
 * Validates a full fleet placement (exact ships for mode, inside 10x10, zero overlaps).
 * Touching adjacent ships is explicitly allowed (matching Plato Sea Battle).
 */
export function validateFleetPlacement(ships: FleetPlacedShip[], mode: FleetMode): boolean {
  const templates = getFleetTemplates(mode);
  if (ships.length !== templates.length) return false;

  const seenIds = new Set<string>();
  const occupied = new Set<string>();

  for (const s of ships) {
    const tpl = templates.find((t) => t.id === s.id);
    if (!tpl || seenIds.has(s.id)) return false;
    seenIds.add(s.id);

    const expectedW = s.rotated ? tpl.baseHeight : tpl.baseWidth;
    const expectedH = s.rotated ? tpl.baseWidth : tpl.baseHeight;
    if (s.width !== expectedW || s.height !== expectedH) return false;
    if (!Number.isInteger(s.row) || !Number.isInteger(s.col)) return false;
    if (!isShipInBounds(s)) return false;

    for (const cell of getShipCells(s)) {
      const key = `${cell.row},${cell.col}`;
      if (occupied.has(key)) return false;
      occupied.add(key);
    }
  }
  return true;
}

/**
 * Generates a neat, valid random fleet placement on the 10x10 ocean.
 */
export function generateRandomFleet(mode: FleetMode): FleetPlacedShip[] {
  const templates = getFleetTemplates(mode);

  for (let outer = 0; outer < 40; outer++) {
    const placed: FleetPlacedShip[] = [];
    let ok = true;

    for (const tpl of templates) {
      let placedOne = false;
      for (let tries = 0; tries < 140; tries++) {
        const rotated = Math.random() < 0.5;
        const width = rotated ? tpl.baseHeight : tpl.baseWidth;
        const height = rotated ? tpl.baseWidth : tpl.baseHeight;
        const row = Math.floor(Math.random() * (GRID_SIZE - height + 1));
        const col = Math.floor(Math.random() * (GRID_SIZE - width + 1));
        const candidate: FleetPlacedShip = {
          id: tpl.id,
          kind: tpl.kind,
          name: tpl.name,
          row,
          col,
          width,
          height,
          rotated,
          sunk: false,
        };
        if (!doesShipOverlap(candidate, placed)) {
          placed.push(candidate);
          placedOne = true;
          break;
        }
      }
      if (!placedOne) {
        ok = false;
        break;
      }
    }

    if (ok && placed.length === templates.length) return placed;
  }

  // Deterministic guaranteed fallback matching Plato's screenshot layout!
  if (mode === 'plato') {
    return [
      { id: 'carrier', kind: 'carrier-2x5', name: 'Aircraft Carrier', row: 0, col: 3, width: 5, height: 2, rotated: false, sunk: false },
      { id: 'battleship', kind: 'battleship-1x5', name: 'Battleship', row: 8, col: 2, width: 5, height: 1, rotated: false, sunk: false },
      { id: 'cruiser', kind: 'cruiser-1x4', name: 'Cruiser', row: 2, col: 5, width: 4, height: 1, rotated: false, sunk: false },
      { id: 'destroyer', kind: 'destroyer-1x3', name: 'Destroyer', row: 2, col: 0, width: 1, height: 3, rotated: true, sunk: false },
      { id: 'patrol-1', kind: 'patrol-1x2', name: 'Patrol Boat', row: 2, col: 3, width: 1, height: 2, rotated: true, sunk: false },
      { id: 'patrol-2', kind: 'patrol-1x2', name: 'Gunboat', row: 7, col: 0, width: 2, height: 1, rotated: false, sunk: false },
    ];
  }
  return [
    { id: 'battleship', kind: 'battleship-1x5', name: 'Carrier', row: 0, col: 2, width: 5, height: 1, rotated: false, sunk: false },
    { id: 'cruiser', kind: 'cruiser-1x4', name: 'Battleship', row: 2, col: 5, width: 4, height: 1, rotated: false, sunk: false },
    { id: 'destroyer', kind: 'destroyer-1x3', name: 'Cruiser', row: 2, col: 0, width: 1, height: 3, rotated: true, sunk: false },
    { id: 'submarine', kind: 'submarine-1x3', name: 'Submarine', row: 5, col: 3, width: 3, height: 1, rotated: false, sunk: false },
    { id: 'patrol-1', kind: 'patrol-1x2', name: 'Destroyer', row: 8, col: 1, width: 2, height: 1, rotated: false, sunk: false },
  ];
}

/**
 * Tries to rotate a ship in place, nudging it cleanly inside bounds if near an edge.
 * Returns updated ship array if valid, or null if blocked by another ship.
 */
export function tryRotateShip(
  ships: FleetPlacedShip[],
  shipId: string,
): FleetPlacedShip[] | null {
  const target = ships.find((s) => s.id === shipId);
  if (!target) return null;

  const nextRotated = !target.rotated;
  const nextW = target.height;
  const nextH = target.width;

  // Center-anchored rotation pivot so tapping feels natural
  const centerR = target.row + (target.height - 1) / 2;
  const centerC = target.col + (target.width - 1) / 2;
  const idealRow = Math.max(0, Math.min(GRID_SIZE - nextH, Math.round(centerR - (nextH - 1) / 2)));
  const idealCol = Math.max(0, Math.min(GRID_SIZE - nextW, Math.round(centerC - (nextW - 1) / 2)));

  // Try ideal pivot, then original top-left, then small nearby nudges
  const offsets: [number, number][] = [
    [0, 0],
    [target.row - idealRow, target.col - idealCol],
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
    [-1, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [0, -2],
    [0, 2],
    [-2, 0],
    [2, 0],
  ];

  for (const [dr, dc] of offsets) {
    const r = Math.max(0, Math.min(GRID_SIZE - nextH, idealRow + dr));
    const c = Math.max(0, Math.min(GRID_SIZE - nextW, idealCol + dc));
    const candidate: FleetPlacedShip = {
      ...target,
      row: r,
      col: c,
      width: nextW,
      height: nextH,
      rotated: nextRotated,
    };
    if (!doesShipOverlap(candidate, ships)) {
      return ships.map((s) => (s.id === shipId ? candidate : s));
    }
  }
  return null;
}

export interface ResolveShotResult {
  valid: boolean;
  hit: boolean;
  shot?: FleetShot;
  updatedShips: FleetPlacedShip[];
  sunkShip?: FleetPlacedShip;
  allSunk: boolean;
}

export function resolveShot(
  defenderShips: FleetPlacedShip[],
  existingShots: FleetShot[],
  row: number,
  col: number,
  seq: number,
): ResolveShotResult {
  if (row < 0 || row >= GRID_SIZE || col < 0 || col >= GRID_SIZE) {
    return { valid: false, hit: false, updatedShips: defenderShips, allSunk: false };
  }
  if (existingShots.some((s) => s.row === row && s.col === col)) {
    return { valid: false, hit: false, updatedShips: defenderShips, allSunk: false };
  }

  let hitShip: FleetPlacedShip | undefined;
  for (const ship of defenderShips) {
    if (
      row >= ship.row &&
      row < ship.row + ship.height &&
      col >= ship.col &&
      col < ship.col + ship.width
    ) {
      hitShip = ship;
      break;
    }
  }

  const shot: FleetShot = {
    row,
    col,
    hit: Boolean(hitShip),
    seq,
  };

  const nextShots = [...existingShots, shot];
  const hitSet = new Set(nextShots.filter((s) => s.hit).map((s) => `${s.row},${s.col}`));

  let sunkShip: FleetPlacedShip | undefined;
  const updatedShips = defenderShips.map((ship) => {
    if (ship.sunk) return ship;
    if (hitShip && ship.id === hitShip.id) {
      const cells = getShipCells(ship);
      const isNowSunk = cells.every((c) => hitSet.has(`${c.row},${c.col}`));
      if (isNowSunk) {
        const sunkCopy: FleetPlacedShip = { ...ship, sunk: true };
        sunkShip = sunkCopy;
        shot.sunkShipId = ship.id;
        return sunkCopy;
      }
    }
    return ship;
  });

  const allSunk = updatedShips.every((s) => s.sunk);

  return {
    valid: true,
    hit: Boolean(hitShip),
    shot,
    updatedShips,
    sunkShip,
    allSunk,
  };
}

/**
 * Smart Admiral Bot AI (Fair Fog-of-War Hunt & Target — NEVER peeks at un-hit ships!):
 * - Target Mode: pursues orthogonal neighbors of unsunk hits, prioritizing collinear line extensions
 *   and perpendicular flank cells (great for finishing Plato's 2x5 Aircraft Carrier!).
 * - Hunt Mode: checkerboard parity search weighted toward open water where remaining ships fit.
 */
export function pickBotTarget(
  shotsFired: FleetShot[],
  revealedSunkShips: FleetPlacedShip[],
): { row: number; col: number } {
  const shotMap = new Map<string, FleetShot>();
  for (const s of shotsFired) shotMap.set(`${s.row},${s.col}`, s);

  const sunkCells = new Set<string>();
  for (const s of revealedSunkShips) {
    for (const c of getShipCells(s)) sunkCells.add(`${c.row},${c.col}`);
  }

  // Active hits = hits belonging to ships NOT yet sunk
  const activeHits = shotsFired.filter((s) => s.hit && !sunkCells.has(`${s.row},${s.col}`));
  const activeHitSet = new Set(activeHits.map((h) => `${h.row},${h.col}`));

  const isOpen = (r: number, c: number) =>
    r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE && !shotMap.has(`${r},${c}`);

  if (activeHits.length > 0) {
    const scored = new Map<string, { row: number; col: number; score: number }>();
    const addCandidate = (r: number, c: number, pts: number) => {
      if (!isOpen(r, c)) return;
      const k = `${r},${c}`;
      const ex = scored.get(k);
      if (ex) ex.score += pts;
      else scored.set(k, { row: r, col: c, score: pts });
    };

    const dirs: [number, number][] = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];

    for (const h of activeHits) {
      for (const [dr, dc] of dirs) {
        const nr = h.row + dr;
        const nc = h.col + dc;
        if (isOpen(nr, nc)) {
          // Strong bonus if opposite cell is also an active hit (line continuation!)
          const oppHit = activeHitSet.has(`${h.row - dr},${h.col - dc}`);
          addCandidate(nr, nc, oppHit ? 10 : 4);
        }
      }
    }

    if (scored.size > 0) {
      const list = Array.from(scored.values()).sort((a, b) => b.score - a.score);
      const topScore = list[0].score;
      const best = list.filter((c) => c.score >= topScore - 1);
      const pick = best[Math.floor(Math.random() * best.length)];
      return { row: pick.row, col: pick.col };
    }
  }

  // Hunt Mode: checkerboard parity + center-openness weighting
  const candidates: { row: number; col: number; weight: number }[] = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (!isOpen(r, c)) continue;
      let openNeighbors = 0;
      if (isOpen(r - 1, c)) openNeighbors++;
      if (isOpen(r + 1, c)) openNeighbors++;
      if (isOpen(r, c - 1)) openNeighbors++;
      if (isOpen(r, c + 1)) openNeighbors++;
      const parityBonus = (r + c) % 2 === 0 ? 5 : 1;
      candidates.push({ row: r, col: c, weight: parityBonus + openNeighbors * 2 });
    }
  }

  if (candidates.length === 0) return { row: 0, col: 0 };
  candidates.sort((a, b) => b.weight - a.weight);
  const topPool = candidates.slice(0, Math.min(12, candidates.length));
  const pick = topPool[Math.floor(Math.random() * topPool.length)];
  return { row: pick.row, col: pick.col };
}

export function pickRandomOpenCell(shotsFired: FleetShot[]): { row: number; col: number } {
  const taken = new Set(shotsFired.map((s) => `${s.row},${s.col}`));
  const open: { row: number; col: number }[] = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (!taken.has(`${r},${c}`)) open.push({ row: r, col: c });
    }
  }
  if (open.length === 0) return { row: 0, col: 0 };
  return open[Math.floor(Math.random() * open.length)];
}
