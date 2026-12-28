import { Difficulty, MinigameId, StageConfig } from '../types/game';

export type CellType = 'wall' | 'floor' | 'entry' | 'door' | 'terminal' | 'loot' | 'vault';

export interface MazeEntity {
  id: string;
  x: number;
  y: number;
  type: 'door' | 'terminal' | 'loot' | 'vault';
  minigameId?: MinigameId;
  difficulty?: Difficulty;
  label: string;
  resolved: boolean;
  value?: number;
}

export interface SecurityCamera {
  id: string;
  x: number;
  y: number;
  /** Available open cardinal directions [dx, dy] this camera sweeps between */
  directions: Array<[number, number]>;
  dirIndex: number;
  /** When only 1 direction exists, camera toggles active/idle on sweep ticks */
  active: boolean;
  disabled: boolean;
}

export interface GeneratedMaze {
  size: number;
  grid: CellType[][];
  start: { x: number; y: number };
  vault: { x: number; y: number };
  entities: MazeEntity[];
  cameras: SecurityCamera[];
}

function keyOf(x: number, y: number): string {
  return `${x},${y}`;
}

export function generateHeistMaze(stage: StageConfig): GeneratedMaze {
  const size = stage.mazeSize % 2 === 0 ? stage.mazeSize + 1 : stage.mazeSize;
  const grid: CellType[][] = Array.from({ length: size }, () => Array<CellType>(size).fill('wall'));

  // 1. Recursive Backtracker on odd coordinates
  const visited = new Set<string>();
  const stack: Array<{ x: number; y: number }> = [{ x: 1, y: 1 }];
  grid[1][1] = 'floor';
  visited.add(keyOf(1, 1));

  const dirs = [
    [0, -2],
    [2, 0],
    [0, 2],
    [-2, 0],
  ];

  while (stack.length > 0) {
    const curr = stack[stack.length - 1];
    const shuffled = [...dirs].sort(() => Math.random() - 0.5);
    let carved = false;
    for (const [dx, dy] of shuffled) {
      const nx = curr.x + dx;
      const ny = curr.y + dy;
      if (nx > 0 && nx < size - 1 && ny > 0 && ny < size - 1 && !visited.has(keyOf(nx, ny))) {
        grid[curr.y + dy / 2][curr.x + dx / 2] = 'floor';
        grid[ny][nx] = 'floor';
        visited.add(keyOf(nx, ny));
        stack.push({ x: nx, y: ny });
        carved = true;
        break;
      }
    }
    if (!carved) {
      stack.pop();
    }
  }

  // 2. BFS from (1,1) to find distances and parent pointers
  const dist = new Map<string, number>();
  const parent = new Map<string, { x: number; y: number } | null>();
  const queue: Array<{ x: number; y: number }> = [{ x: 1, y: 1 }];
  dist.set(keyOf(1, 1), 0);
  parent.set(keyOf(1, 1), null);

  let farthest = { x: 1, y: 1, d: 0 };
  const stepDirs = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const cd = dist.get(keyOf(curr.x, curr.y)) ?? 0;
    if (cd > farthest.d) {
      farthest = { x: curr.x, y: curr.y, d: cd };
    }
    for (const [dx, dy] of stepDirs) {
      const nx = curr.x + dx;
      const ny = curr.y + dy;
      const k = keyOf(nx, ny);
      if (nx > 0 && nx < size - 1 && ny > 0 && ny < size - 1 && grid[ny][nx] !== 'wall' && !dist.has(k)) {
        dist.set(k, cd + 1);
        parent.set(k, curr);
        queue.push({ x: nx, y: ny });
      }
    }
  }

  // 3. Reconstruct main path from start to vault
  const mainPath: Array<{ x: number; y: number }> = [];
  let trace: { x: number; y: number } | null = { x: farthest.x, y: farthest.y };
  while (trace) {
    mainPath.push(trace);
    trace = parent.get(keyOf(trace.x, trace.y)) ?? null;
  }
  mainPath.reverse();

  const mainPathSet = new Set(mainPath.map((p) => keyOf(p.x, p.y)));
  const entities: MazeEntity[] = [];
  const usedCells = new Set<string>([keyOf(1, 1), keyOf(farthest.x, farthest.y)]);

  grid[1][1] = 'entry';
  grid[farthest.y][farthest.x] = 'vault';

  entities.push({
    id: 'vault-main',
    x: farthest.x,
    y: farthest.y,
    type: 'vault',
    minigameId: stage.vaultMinigame,
    difficulty: stage.vaultDifficulty,
    label: 'MAIN VAULT // 最終金庫',
    resolved: false,
    value: stage.vaultHackReward,
  });

  // 4. Place locked doors evenly along main path
  const innerPath = mainPath.slice(2, Math.max(3, mainPath.length - 2));
  const doorCount = Math.min(stage.doorCount, Math.max(1, Math.floor(innerPath.length / 2)));
  const doorCoords = new Set<string>();
  for (let i = 0; i < doorCount; i++) {
    const ratio = (i + 1) / (doorCount + 1);
    let idx = Math.floor(ratio * innerPath.length);
    idx = Math.max(0, Math.min(innerPath.length - 1, idx));
    const pt = innerPath[idx];
    const k = keyOf(pt.x, pt.y);
    if (usedCells.has(k)) continue;
    usedCells.add(k);
    doorCoords.add(k);
    grid[pt.y][pt.x] = 'door';
    const mg = stage.doorMinigames[i % stage.doorMinigames.length];
    entities.push({
      id: `door-${i + 1}`,
      x: pt.x,
      y: pt.y,
      type: 'door',
      minigameId: mg,
      difficulty: stage.difficulty,
      label: `SECURITY DOOR #0${i + 1}`,
      resolved: false,
      value: stage.doorHackReward,
    });
  }

  // 5. Partition maze into security zones separated by locked doors,
  //    then carve extra loop corridors ONLY within the SAME zone!
  //    This guarantees players can dodge & outflank guards via loops while never bypassing locked doors.
  const zoneGrid: number[][] = Array.from({ length: size }, () => Array<number>(size).fill(-1));
  let nextZone = 0;
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      if (grid[y][x] === 'wall' || grid[y][x] === 'door' || zoneGrid[y][x] !== -1) continue;
      const z = nextZone++;
      const zq: Array<{ x: number; y: number }> = [{ x, y }];
      zoneGrid[y][x] = z;
      while (zq.length > 0) {
        const curr = zq.shift()!;
        for (const [dx, dy] of stepDirs) {
          const nx = curr.x + dx;
          const ny = curr.y + dy;
          if (
            nx > 0 &&
            nx < size - 1 &&
            ny > 0 &&
            ny < size - 1 &&
            grid[ny][nx] !== 'wall' &&
            grid[ny][nx] !== 'door' &&
            zoneGrid[ny][nx] === -1
          ) {
            zoneGrid[ny][nx] = z;
            zq.push({ x: nx, y: ny });
          }
        }
      }
    }
  }

  // Find candidate interior walls that connect two passages in the SAME zone
  const loopWallCandidates: Array<{ x: number; y: number }> = [];
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      if (grid[y][x] !== 'wall') continue;
      // Avoid carving immediately adjacent to a door
      if (
        doorCoords.has(keyOf(x - 1, y)) ||
        doorCoords.has(keyOf(x + 1, y)) ||
        doorCoords.has(keyOf(x, y - 1)) ||
        doorCoords.has(keyOf(x, y + 1))
      ) {
        continue;
      }

      const verticalConnect =
        grid[y - 1][x] !== 'wall' &&
        grid[y + 1][x] !== 'wall' &&
        grid[y][x - 1] === 'wall' &&
        grid[y][x + 1] === 'wall' &&
        zoneGrid[y - 1][x] !== -1 &&
        zoneGrid[y - 1][x] === zoneGrid[y + 1][x];

      const horizontalConnect =
        grid[y][x - 1] !== 'wall' &&
        grid[y][x + 1] !== 'wall' &&
        grid[y - 1][x] === 'wall' &&
        grid[y + 1][x] === 'wall' &&
        zoneGrid[y][x - 1] !== -1 &&
        zoneGrid[y][x - 1] === zoneGrid[y][x + 1];

      if (verticalConnect || horizontalConnect) {
        loopWallCandidates.push({ x, y });
      }
    }
  }

  const shuffledLoops = loopWallCandidates.sort(() => Math.random() - 0.5);
  const carveCount = Math.max(2, Math.floor(shuffledLoops.length * 0.45));
  for (let i = 0; i < Math.min(carveCount, shuffledLoops.length); i++) {
    const w = shuffledLoops[i];
    grid[w.y][w.x] = 'floor';
  }

  // 6. Collect off-path floor cells for terminals and loot caches
  const offPathDeadEnds: Array<{ x: number; y: number; d: number }> = [];
  const offPathOthers: Array<{ x: number; y: number; d: number }> = [];
  const onPathFallback: Array<{ x: number; y: number; d: number }> = [];

  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const k = keyOf(x, y);
      if (grid[y][x] !== 'floor' || usedCells.has(k)) continue;
      let openNeighbors = 0;
      for (const [dx, dy] of stepDirs) {
        if (grid[y + dy][x + dx] !== 'wall') openNeighbors += 1;
      }
      const d = dist.get(k) ?? 0;
      if (!mainPathSet.has(k)) {
        if (openNeighbors === 1) offPathDeadEnds.push({ x, y, d });
        else offPathOthers.push({ x, y, d });
      } else if (d > 2) {
        onPathFallback.push({ x, y, d });
      }
    }
  }

  const shuffle = <T,>(arr: T[]): T[] => [...arr].sort(() => Math.random() - 0.5);
  const candidates = [...shuffle(offPathDeadEnds), ...shuffle(offPathOthers), ...shuffle(onPathFallback)];

  // Place security terminals
  let placedTerminals = 0;
  for (const pt of candidates) {
    if (placedTerminals >= stage.terminalCount) break;
    const k = keyOf(pt.x, pt.y);
    if (usedCells.has(k)) continue;
    usedCells.add(k);
    grid[pt.y][pt.x] = 'terminal';
    const mg = stage.terminalMinigames[placedTerminals % stage.terminalMinigames.length];
    entities.push({
      id: `terminal-${placedTerminals + 1}`,
      x: pt.x,
      y: pt.y,
      type: 'terminal',
      minigameId: mg,
      difficulty: stage.difficulty,
      label: `SECURITY TERMINAL #0${placedTerminals + 1}`,
      resolved: false,
      value: stage.terminalHackReward,
    });
    placedTerminals += 1;
  }

  // Place loot caches
  let placedLoot = 0;
  for (const pt of candidates) {
    if (placedLoot >= stage.lootCount) break;
    const k = keyOf(pt.x, pt.y);
    if (usedCells.has(k)) continue;
    usedCells.add(k);
    grid[pt.y][pt.x] = 'loot';
    entities.push({
      id: `loot-${placedLoot + 1}`,
      x: pt.x,
      y: pt.y,
      type: 'loot',
      label: `LOOT CACHE #0${placedLoot + 1}`,
      resolved: false,
      value: stage.lootValue,
    });
    placedLoot += 1;
  }

  // 7. Place Security Cameras at strategic intersections / corridors (high difficulty stages)
  const cameras: SecurityCamera[] = [];
  if (stage.cameraCount > 0) {
    const camCandidates: Array<{ x: number; y: number; dirs: Array<[number, number]>; score: number }> = [];
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const k = keyOf(x, y);
        if (grid[y][x] !== 'floor' || usedCells.has(k)) continue;
        // Keep away from start tile so player isn't instantly spotted on spawn
        if (Math.abs(x - 1) + Math.abs(y - 1) < 5) continue;
        const openDirs: Array<[number, number]> = [];
        for (const [dx, dy] of stepDirs) {
          if (grid[y + dy][x + dx] !== 'wall') {
            openDirs.push([dx, dy]);
          }
        }
        if (openDirs.length >= 2) {
          const score = openDirs.length * 10 + (mainPathSet.has(k) ? 5 : 0) + Math.random() * 4;
          camCandidates.push({ x, y, dirs: openDirs, score });
        }
      }
    }

    camCandidates.sort((a, b) => b.score - a.score);
    for (const c of camCandidates) {
      if (cameras.length >= stage.cameraCount) break;
      if (cameras.some((existing) => Math.abs(existing.x - c.x) + Math.abs(existing.y - c.y) < 3)) {
        continue;
      }
      cameras.push({
        id: `cam-${cameras.length + 1}`,
        x: c.x,
        y: c.y,
        directions: c.dirs,
        dirIndex: Math.floor(Math.random() * c.dirs.length),
        active: true,
        disabled: false,
      });
    }
  }

  return {
    size,
    grid,
    start: { x: 1, y: 1 },
    vault: { x: farthest.x, y: farthest.y },
    entities,
    cameras,
  };
}
