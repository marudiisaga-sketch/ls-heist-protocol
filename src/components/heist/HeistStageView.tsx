import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Briefcase,
  Cpu,
  DoorClosed,
  LogOut,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Star,
  Timer,
  UserX,
  Vault,
  Video,
  VideoOff,
  Zap,
} from 'lucide-react';
import { DIFFICULTY_LABELS, MINIGAME_MAP } from '../../data/minigames';
import { MinigameResult, ScoreBreakdown, StageConfig } from '../../types/game';
import { GeneratedMaze, MazeEntity, SecurityCamera, generateHeistMaze } from '../../utils/maze';
import { renderHeistCanvas } from '../../utils/heistRenderer';
import { sound } from '../../utils/sound';
import { formatMoney, formatTime } from '../../utils/storage';
import { MinigameRunner } from '../minigames/MinigameRunner';

export interface HeistOutcome {
  passed: boolean;
  reason?: string;
  stage: StageConfig;
  breakdown: ScoreBreakdown;
  fineAmount: number;
  chargeName: string;
  clearTimeSec: number;
  timeRemainingSec: number;
  mistakes: number;
  lootCollected: number;
  lootTotal: number;
}

interface HeistStageViewProps {
  stage: StageConfig;
  onExit: () => void;
  onFinish: (outcome: HeistOutcome) => void;
}

interface GuardUnit {
  id: string;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  dirAngle: number;
  chasing: boolean;
}

const VISION_RADIUS = 3.5;
const GUARD_RADAR_RADIUS = 6.5;
const CAMERA_BEAM_RANGE = 3;
const EMP_MAX_CHARGES = 2;
const EMP_STUN_SEC = 4.5;

function getCameraBeamCells(
  maze: GeneratedMaze,
  lockedDoors: Set<string>,
  cam: SecurityCamera
): Array<{ x: number; y: number }> {
  if (cam.disabled || !cam.active || cam.directions.length === 0) return [];
  const [dx, dy] = cam.directions[cam.dirIndex % cam.directions.length];
  const cells: Array<{ x: number; y: number }> = [];
  for (let step = 1; step <= CAMERA_BEAM_RANGE; step++) {
    const nx = cam.x + dx * step;
    const ny = cam.y + dy * step;
    if (nx <= 0 || ny <= 0 || nx >= maze.size - 1 || ny >= maze.size - 1) break;
    if (maze.grid[ny][nx] === 'wall' || lockedDoors.has(`${nx},${ny}`)) break;
    cells.push({ x: nx, y: ny });
  }
  return cells;
}

function hasLineOfSight(
  maze: GeneratedMaze,
  lockedDoors: Set<string>,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  maxDist = 5
): boolean {
  if (ax !== bx && ay !== by) return false;
  const dist = Math.abs(ax - bx) + Math.abs(ay - by);
  if (dist === 0 || dist > maxDist) return false;
  const dx = Math.sign(bx - ax);
  const dy = Math.sign(by - ay);
  let cx = ax + dx;
  let cy = ay + dy;
  while (cx !== bx || cy !== by) {
    if (maze.grid[cy][cx] === 'wall' || lockedDoors.has(`${cx},${cy}`)) {
      return false;
    }
    cx += dx;
    cy += dy;
  }
  return true;
}

function spawnGuards(
  maze: GeneratedMaze,
  count: number,
  playerPos: { x: number; y: number }
): GuardUnit[] {
  const lockedDoorSet = new Set(
    maze.entities.filter((e) => e.type === 'door' && !e.resolved).map((e) => `${e.x},${e.y}`)
  );

  const floorCells: Array<{ x: number; y: number; dist: number }> = [];
  for (let y = 1; y < maze.size - 1; y++) {
    for (let x = 1; x < maze.size - 1; x++) {
      if (maze.grid[y][x] === 'wall') continue;
      if (lockedDoorSet.has(`${x},${y}`)) continue;
      if (x === playerPos.x && y === playerPos.y) continue;
      const dist = Math.abs(x - playerPos.x) + Math.abs(y - playerPos.y);
      floorCells.push({ x, y, dist });
    }
  }

  const guards: GuardUnit[] = [];
  for (let i = 0; i < count; i++) {
    let minDist = 7;
    let pool = floorCells.filter((c) => c.dist >= minDist);
    while (pool.length === 0 && minDist > 3) {
      minDist -= 1;
      pool = floorCells.filter((c) => c.dist >= minDist);
    }
    if (pool.length === 0) break;

    const available = pool.filter(
      (c) => guards.every((g) => Math.abs(g.x - c.x) + Math.abs(g.y - c.y) >= 3)
    );
    const finalPool = available.length > 0 ? available : pool;
    const chosen = finalPool[Math.floor(Math.random() * finalPool.length)];
    guards.push({
      id: `guard-${Date.now()}-${i}`,
      x: chosen.x,
      y: chosen.y,
      prevX: chosen.x,
      prevY: chosen.y,
      dirAngle: [0, Math.PI / 2, Math.PI, -Math.PI / 2][Math.floor(Math.random() * 4)],
      chasing: false,
    });
  }
  return guards;
}

export const HeistStageView: React.FC<HeistStageViewProps> = ({ stage, onExit, onFinish }) => {
  const [maze, setMaze] = useState<GeneratedMaze>(() => generateHeistMaze(stage));
  const [player, setPlayer] = useState<{ x: number; y: number; dir: number }>({ x: 1, y: 1, dir: 0 });
  const [explored, setExplored] = useState<Set<string>>(() => new Set(['1,1']));
  const [radarRevealed, setRadarRevealed] = useState(false);

  // Guards, Cameras, Respawn & EMP Stun State
  const [guards, setGuards] = useState<GuardUnit[]>(() =>
    spawnGuards(maze, stage.guardCount, { x: 1, y: 1 })
  );
  const [cameras, setCameras] = useState<SecurityCamera[]>(() => maze.cameras);
  const [guardRespawnLeft, setGuardRespawnLeft] = useState<number>(0);
  const [empCharges, setEmpCharges] = useState<number>(EMP_MAX_CHARGES);
  const [empStunLeft, setEmpStunLeft] = useState<number>(0);

  // Rewards, Timers, Alerts
  const [minigameEarned, setMinigameEarned] = useState<number>(0);
  const [timeLeftSec, setTimeLeftSec] = useState<number>(stage.timeLimitSec);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [alerts, setAlerts] = useState<number>(0);
  const [mistakes, setMistakes] = useState<number>(0);
  const [vaultBreached, setVaultBreached] = useState(false);
  const [activeEntity, setActiveEntity] = useState<MazeEntity | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'good' | 'warn' } | null>({
    text:
      stage.cameraCount > 0
        ? `潜入開始！警備員 ${stage.guardCount} 名 ＆ 監視カメラ ${stage.cameraCount} 台が稼働中。監視端末 [T] で全カメラを停止できる！`
        : `潜入開始！迂回路を使って警備員 ${stage.guardCount} 名を回避せよ。ピンチ時は [Q] EMPスタン（${EMP_MAX_CHARGES}回）ですり抜け可能！`,
    tone: 'info',
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const endedRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const cameraCooldownRef = useRef<number>(0);
  const alertsRef = useRef<number>(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const playerRef = useRef(player);
  playerRef.current = player;
  const mazeRef = useRef(maze);
  mazeRef.current = maze;
  const guardsRef = useRef(guards);
  guardsRef.current = guards;
  const camerasRef = useRef(cameras);
  camerasRef.current = cameras;
  const activeEntityRef = useRef(activeEntity);
  activeEntityRef.current = activeEntity;
  const empStunRef = useRef(empStunLeft);
  empStunRef.current = empStunLeft;
  alertsRef.current = alerts;
  const exploredRef = useRef(explored);
  exploredRef.current = explored;
  const radarRevealedRef = useRef(radarRevealed);
  radarRevealedRef.current = radarRevealed;
  const vaultBreachedRef = useRef(vaultBreached);
  vaultBreachedRef.current = vaultBreached;
  const hasLootRef = useRef(false);

  const showToast = useCallback((text: string, tone: 'info' | 'good' | 'warn' = 'info') => {
    setToast({ text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4500);
  }, []);

  const revealAround = useCallback(
    (px: number, py: number) => {
      setExplored((prev) => {
        const next = new Set(prev);
        for (let dy = -3; dy <= 3; dy++) {
          for (let dx = -3; dx <= 3; dx++) {
            const nx = px + dx;
            const ny = py + dy;
            if (nx >= 0 && ny >= 0 && nx < maze.size && ny < maze.size) {
              if (Math.hypot(dx, dy) <= VISION_RADIUS) {
                next.add(`${nx},${ny}`);
              }
            }
          }
        }
        return next;
      });
    },
    [maze.size]
  );

  useEffect(() => {
    revealAround(1, 1);
  }, [revealAround]);

  const lootEntities = useMemo(() => maze.entities.filter((e) => e.type === 'loot'), [maze.entities]);
  const lootCollected = useMemo(() => lootEntities.filter((e) => e.resolved).length, [lootEntities]);
  const currentLootCash = useMemo(
    () => lootEntities.filter((e) => e.resolved).reduce((s, e) => s + (e.value ?? 0), 0),
    [lootEntities]
  );
  const currentBagCash = minigameEarned + currentLootCash;
  hasLootRef.current = currentBagCash > 0;

  const finishHeist = useCallback(
    (passed: boolean, reason?: string, finalTimeLeft?: number) => {
      if (endedRef.current) return;
      endedRef.current = true;
      const rem = Math.max(0, Math.round(finalTimeLeft ?? timeLeftSec));
      const lootReward = currentLootCash;
      const mgReward = passed ? minigameEarned : 0;
      const escReward = passed ? stage.escapeReward : 0;
      const timeBonus = passed ? Math.round((rem / stage.timeLimitSec) * stage.escapeReward * 0.8) : 0;
      const ghostBonus = passed && mistakes === 0 ? Math.round(stage.escapeReward * 1.0) : 0;
      const totalReward = passed ? mgReward + escReward + lootReward + timeBonus + ghostBonus : 0;

      if (passed) sound.missionPassed();
      else sound.busted();

      onFinish({
        passed,
        reason,
        stage,
        breakdown: {
          minigameReward: mgReward,
          escapeReward: escReward,
          lootReward: passed ? lootReward : 0,
          timeBonus,
          ghostBonus,
          totalReward,
        },
        fineAmount: passed ? 0 : stage.fineAmount,
        chargeName: stage.chargeName,
        clearTimeSec: Math.round(elapsedSec),
        timeRemainingSec: rem,
        mistakes,
        lootCollected,
        lootTotal: lootEntities.length,
      });
    },
    [currentLootCash, elapsedSec, lootCollected, lootEntities.length, minigameEarned, mistakes, onFinish, stage, timeLeftSec]
  );

  const finishHeistRef = useRef(finishHeist);
  finishHeistRef.current = finishHeist;

  const triggerEmp = useCallback(() => {
    if (endedRef.current || activeEntityRef.current) return;
    if (empCharges <= 0) {
      showToast('EMP スタンの残弾がありません！', 'warn');
      return;
    }
    const hasActiveCameras = camerasRef.current.some((c) => !c.disabled);
    if (guardsRef.current.length === 0 && !hasActiveCameras) {
      showToast('現在マップ上に稼働中の警備員・カメラはありません（温存しましょう）', 'info');
      return;
    }
    sound.hit();
    setEmpCharges((c) => c - 1);
    setEmpStunLeft(EMP_STUN_SEC);
    showToast(`EMP 発動！${EMP_STUN_SEC}秒間 警備員＆監視カメラを完全停止（この間すり抜け可能！）`, 'good');
  }, [empCharges, showToast]);

  const checkCameraDetection = useCallback(
    (px: number, py: number, camList: SecurityCamera[]) => {
      if (endedRef.current || activeEntityRef.current || empStunRef.current > 0) return;
      if (performance.now() < cameraCooldownRef.current) return;

      const currMaze = mazeRef.current;
      const lockedDoors = new Set(
        currMaze.entities.filter((e) => e.type === 'door' && !e.resolved).map((e) => `${e.x},${e.y}`)
      );

      const spotted = camList.some((cam) => {
        if (cam.disabled) return false;
        const beam = getCameraBeamCells(currMaze, lockedDoors, cam);
        return beam.some((cell) => cell.x === px && cell.y === py);
      });

      if (!spotted) return;

      cameraCooldownRef.current = performance.now() + 3500;
      sound.alarm();
      const nextAlerts = alertsRef.current + 1;
      alertsRef.current = nextAlerts;
      setAlerts(nextAlerts);
      setMistakes((m) => m + 1);

      if (nextAlerts >= stage.maxAlerts) {
        finishHeistRef.current(false, '監視カメラに捉えられ警報MAX — LSPD特殊部隊に包囲された！');
        return;
      }

      setTimeLeftSec((prev) => Math.max(1, prev - 10));

      // If guards were temporarily cleared, camera alarm summons them back immediately!
      let summonedText = '';
      if (guardsRef.current.length === 0) {
        const spawned = spawnGuards(currMaze, stage.guardCount, { x: px, y: py });
        setGuards(spawned);
        setGuardRespawnLeft(0);
        summonedText = ' ＆ 警備員が緊急出動！';
      }

      showToast(
        `監視カメラに検知された！警報上昇 (${nextAlerts}/${stage.maxAlerts}) / 残り時間 -10秒${summonedText}`,
        'warn'
      );
    },
    [showToast, stage.guardCount, stage.maxAlerts]
  );

  // Security Camera Sweep Loop
  useEffect(() => {
    if (stage.cameraCount <= 0) return;
    const interval = window.setInterval(() => {
      if (endedRef.current || activeEntityRef.current || empStunRef.current > 0) return;
      const curr = camerasRef.current;
      if (curr.every((c) => c.disabled)) return;

      const next = curr.map((cam) => {
        if (cam.disabled || cam.directions.length === 0) return cam;
        return {
          ...cam,
          dirIndex: (cam.dirIndex + 1) % cam.directions.length,
        };
      });
      camerasRef.current = next;
      setCameras(next);
      checkCameraDetection(playerRef.current.x, playerRef.current.y, next);
    }, stage.cameraSweepMs);
    return () => window.clearInterval(interval);
  }, [checkCameraDetection, stage.cameraCount, stage.cameraSweepMs]);

  // Main Countdown Timer, Guard Respawn Timer & EMP Stun Timer
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (endedRef.current) return;
      setElapsedSec((e) => e + 0.25);
      setTimeLeftSec((prev) => {
        const next = prev - 0.25;
        if (next <= 0) {
          finishHeistRef.current(false, '制限時間切れ — LSPD 包囲網により現場確保', 0);
          return 0;
        }
        return next;
      });

      if (!activeEntityRef.current) {
        setEmpStunLeft((prev) => (prev > 0 ? Math.max(0, prev - 0.25) : 0));

        setGuardRespawnLeft((prev) => {
          if (prev <= 0) return 0;
          const next = Math.max(0, prev - 0.25);
          if (next === 0) {
            const spawned = spawnGuards(mazeRef.current, stage.guardCount, playerRef.current);
            setGuards(spawned);
            sound.alarm();
            showToast(`警備員 ${spawned.length} 名がリスポーン！巡回再開！`, 'warn');
          }
          return next;
        });
      }
    }, 250);
    return () => window.clearInterval(interval);
  }, [showToast, stage.guardCount]);

  // Guard Patrol & Fair Line-of-Sight Chase AI
  useEffect(() => {
    const stepDirs = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ];

    const interval = window.setInterval(() => {
      if (endedRef.current || activeEntityRef.current) return;
      if (empStunRef.current > 0) return;
      if (guardsRef.current.length === 0) return;

      const currMaze = mazeRef.current;
      const p = playerRef.current;
      const lockedDoors = new Set(
        currMaze.entities.filter((e) => e.type === 'door' && !e.resolved).map((e) => `${e.x},${e.y}`)
      );

      let caughtPlayer = false;
      const nextGuards = guardsRef.current.map((g) => {
        const validMoves: Array<{ x: number; y: number; dx: number; dy: number }> = [];
        for (const [dx, dy] of stepDirs) {
          const nx = g.x + dx;
          const ny = g.y + dy;
          if (nx <= 0 || ny <= 0 || nx >= currMaze.size - 1 || ny >= currMaze.size - 1) continue;
          if (currMaze.grid[ny][nx] === 'wall') continue;
          if (lockedDoors.has(`${nx},${ny}`)) continue;
          validMoves.push({ x: nx, y: ny, dx, dy });
        }

        if (validMoves.length === 0) return g;

        // Fair Line-of-Sight: only chases if guard can actually see player down a straight corridor (no walls in between)
        const seesPlayer = hasLineOfSight(currMaze, lockedDoors, g.x, g.y, p.x, p.y, 5);
        let chosen = validMoves[0];

        if (seesPlayer) {
          validMoves.sort(
            (a, b) =>
              Math.abs(a.x - p.x) + Math.abs(a.y - p.y) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y))
          );
          chosen = validMoves[0];
        } else {
          // Natural corridor patrol: strongly prefer moving forward/turning rather than immediately reversing
          const forward = validMoves.filter((m) => !(m.x === g.prevX && m.y === g.prevY));
          const pool = forward.length > 0 ? forward : validMoves;
          chosen = pool[Math.floor(Math.random() * pool.length)];
        }

        if (chosen.x === p.x && chosen.y === p.y) {
          caughtPlayer = true;
        }

        return {
          ...g,
          prevX: g.x,
          prevY: g.y,
          x: chosen.x,
          y: chosen.y,
          dirAngle: Math.atan2(chosen.dy, chosen.dx),
          chasing: seesPlayer,
        };
      });

      setGuards(nextGuards);
      if (caughtPlayer) {
        finishHeistRef.current(false, '巡回中の警備員に発見・確保された！');
      }
    }, stage.guardMoveMs);

    return () => window.clearInterval(interval);
  }, [stage.guardMoveMs]);

  const nearbyEntity = useMemo(() => {
    const dirs = [
      [0, 0],
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ];
    for (const [dx, dy] of dirs) {
      const tx = player.x + dx;
      const ty = player.y + dy;
      const found = maze.entities.find(
        (e) => !e.resolved && e.type !== 'loot' && e.x === tx && e.y === ty
      );
      if (found) return found;
    }
    return null;
  }, [maze.entities, player.x, player.y]);

  const movePlayer = useCallback(
    (dx: number, dy: number) => {
      if (activeEntity || endedRef.current) return;
      const dirAngle = Math.atan2(dy, dx);
      const nx = player.x + dx;
      const ny = player.y + dy;
      if (nx < 0 || ny < 0 || nx >= maze.size || ny >= maze.size) return;

      const cell = maze.grid[ny][nx];
      if (cell === 'wall') {
        setPlayer((p) => ({ ...p, dir: dirAngle }));
        return;
      }

      // Check collision with active (non-stunned) guard
      if (empStunRef.current <= 0 && guardsRef.current.some((g) => g.x === nx && g.y === ny)) {
        setPlayer({ x: nx, y: ny, dir: dirAngle });
        finishHeist(false, '巡回中の警備員と接触し、現行犯逮捕された！');
        return;
      }

      const blocker = maze.entities.find((e) => !e.resolved && e.x === nx && e.y === ny);
      if (blocker && (blocker.type === 'door' || blocker.type === 'vault' || blocker.type === 'terminal')) {
        setPlayer((p) => ({ ...p, dir: dirAngle }));
        sound.click();
        setActiveEntity(blocker);
        return;
      }

      sound.step();
      setPlayer({ x: nx, y: ny, dir: dirAngle });
      revealAround(nx, ny);
      checkCameraDetection(nx, ny, camerasRef.current);

      if (blocker && blocker.type === 'loot') {
        sound.loot();
        setMaze((prev) => ({
          ...prev,
          entities: prev.entities.map((e) => (e.id === blocker.id ? { ...e, resolved: true } : e)),
        }));
        showToast(`サブ戦利品回収！ +${formatMoney(blocker.value ?? 0)}`, 'good');
      }

      if (vaultBreached && nx === maze.start.x && ny === maze.start.y) {
        finishHeist(true);
      }
    },
    [activeEntity, checkCameraDetection, finishHeist, maze.entities, maze.grid, maze.size, maze.start.x, maze.start.y, player.x, player.y, revealAround, showToast, vaultBreached]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      // Always prevent arrow keys / Space from scrolling the page while in heist stage (unless typing in an input)
      if (
        !isTextInput &&
        (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.code === 'Space')
      ) {
        e.preventDefault();
      }

      if (activeEntity || endedRef.current || isTextInput) return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        movePlayer(0, -1);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        movePlayer(0, 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        movePlayer(-1, 0);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        movePlayer(1, 0);
      } else if (e.key === 'q' || e.key === 'Q') {
        e.preventDefault();
        triggerEmp();
      } else if ((e.key === 'e' || e.key === 'E' || e.code === 'Space') && nearbyEntity) {
        sound.click();
        setActiveEntity(nearbyEntity);
      }
    };
    window.addEventListener('keydown', onKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeEntity, movePlayer, nearbyEntity, triggerEmp]);

  const handleMinigameComplete = useCallback(
    (result: MinigameResult) => {
      if (!activeEntity) return;
      const target = activeEntity;
      setActiveEntity(null);

      if (result.success) {
        const reward = target.value ?? 0;
        setMinigameEarned((prev) => prev + reward);

        setMaze((prev) => ({
          ...prev,
          entities: prev.entities.map((e) => (e.id === target.id ? { ...e, resolved: true } : e)),
        }));

        // Clear all guards & start respawn timer
        setGuards([]);
        setEmpStunLeft(0);
        setGuardRespawnLeft(stage.guardRespawnSec);

        if (target.type === 'door') {
          showToast(
            `${target.label} 突破！ +${formatMoney(reward)} 獲得 ＆ 警備員が一時消滅（${stage.guardRespawnSec}秒後にリスポーン）`,
            'good'
          );
        } else if (target.type === 'terminal') {
          setRadarRevealed(true);
          setTimeLeftSec((t) => t + 20);
          const shutdownCams = camerasRef.current.map((c) => ({ ...c, disabled: true }));
          camerasRef.current = shutdownCams;
          setCameras(shutdownCams);
          showToast(
            `監視端末掌握！ +${formatMoney(reward)} ＆ 全監視カメラ停止 ＆ 全体マップ開示 ＆ +20秒 ＆ 警備員消滅（${stage.guardRespawnSec}秒）`,
            'good'
          );
        } else if (target.type === 'vault') {
          sound.alarm();
          setVaultBreached(true);
          setRadarRevealed(true);
          showToast(
            `金庫突破！ +${formatMoney(reward)} 確保！警備員消滅中（${stage.guardRespawnSec}秒）に入口 [EXIT] へ急げ！`,
            'warn'
          );
        }
      } else {
        const nextMistakes = mistakes + 1;
        const nextAlerts = alerts + 1;
        setMistakes(nextMistakes);
        setAlerts(nextAlerts);
        sound.alarm();

        if (nextAlerts >= stage.maxAlerts) {
          finishHeistRef.current(false, 'セキュリティ警報が最大値に到達 — LSPD特殊部隊に制圧された');
          return;
        }

        setTimeLeftSec((prev) => Math.max(1, prev - stage.failTimePenaltySec));
        showToast(
          `ハッキング失敗！警報上昇 (${nextAlerts}/${stage.maxAlerts}) / 残り時間 -${stage.failTimePenaltySec}秒`,
          'warn'
        );
      }
    },
    [activeEntity, alerts, mistakes, showToast, stage.failTimePenaltySec, stage.guardRespawnSec, stage.maxAlerts]
  );

  // 60fps Canvas Rendering — Stage-themed interior, Robber, Guards, Cameras, Vault & Loot sprites
  useEffect(() => {
    let animId = 0;

    const frame = (nowMs: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const currMaze = mazeRef.current;
          const lockedDoors = new Set(
            currMaze.entities.filter((e) => e.type === 'door' && !e.resolved).map((e) => `${e.x},${e.y}`)
          );
          renderHeistCanvas({
            ctx,
            canvasSize: 578,
            stage,
            maze: currMaze,
            player: playerRef.current,
            explored: exploredRef.current,
            radarRevealed: radarRevealedRef.current,
            guards: guardsRef.current,
            cameras: camerasRef.current,
            empStunLeft: empStunRef.current,
            vaultBreached: vaultBreachedRef.current,
            hasLoot: hasLootRef.current,
            visionRadius: VISION_RADIUS,
            radarRadius: GUARD_RADAR_RADIUS,
            getCameraBeam: (cam) => getCameraBeamCells(currMaze, lockedDoors, cam),
            nowMs,
          });
        }
      }
      animId = requestAnimationFrame(frame);
    };

    animId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(animId);
  }, [stage]);

  const diffMeta = DIFFICULTY_LABELS[stage.difficulty];
  const isUrgent = timeLeftSec < 30 || vaultBreached;

  return (
    <div className={`heist-stage-shell ${vaultBreached || alerts > 0 ? 'siren-active' : ''}`}>
      <div style={{ maxWidth: 1220, margin: '0 auto' }}>
        {/* Mission Header HUD */}
        <div
          className="gta-panel"
          style={{
            padding: '10px 16px',
            marginBottom: 12,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            borderTopColor: stage.accent,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="gta-tag" style={{ color: stage.accent, borderColor: `${stage.accent}66` }}>
                {stage.code}
              </span>
              <span className="font-display" style={{ fontSize: 28, lineHeight: 1 }}>
                {stage.name}
              </span>
              <span className="gta-tag" style={{ color: diffMeta.color, borderColor: `${diffMeta.color}66` }}>
                {diffMeta.label}
              </span>
            </div>
            <div style={{ fontSize: 12, color: '#9aa7b8', marginTop: 4 }}>
              {stage.jpName} — 逮捕罰金 {formatMoney(-stage.fineAmount)}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
            {/* Camera Status Indicator (for stages with cameras) */}
            {stage.cameraCount > 0 && (
              <div style={{ textAlign: 'right' }}>
                <div className="font-mono" style={{ fontSize: 10, color: '#9aa7b8' }}>
                  CCTV CAMERAS
                </div>
                {cameras.every((c) => c.disabled) ? (
                  <div
                    className="font-mono"
                    style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 14, fontWeight: 800, color: '#5ce67a', marginTop: 2 }}
                  >
                    <VideoOff size={15} />
                    全停止済み
                  </div>
                ) : (
                  <div
                    className="font-mono"
                    style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 14, fontWeight: 800, color: empStunLeft > 0 ? '#00e5ff' : '#ffb300', marginTop: 2 }}
                  >
                    <Video size={15} />
                    {empStunLeft > 0 ? 'EMP停止中' : `稼働中 ${cameras.filter((c) => !c.disabled).length}台`}
                  </div>
                )}
              </div>
            )}

            {/* Guard Status Indicator */}
            <div style={{ textAlign: 'right' }}>
              <div className="font-mono" style={{ fontSize: 10, color: '#9aa7b8' }}>
                SECURITY GUARDS
              </div>
              {empStunLeft > 0 ? (
                <div
                  className="font-mono"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 15,
                    fontWeight: 800,
                    color: '#00e5ff',
                    marginTop: 2,
                  }}
                >
                  <Zap size={16} />
                  EMP停止 ({empStunLeft.toFixed(1)}s)
                </div>
              ) : guards.length > 0 ? (
                <div
                  className="font-mono"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 15,
                    fontWeight: 800,
                    color: '#ff4757',
                    marginTop: 2,
                  }}
                >
                  <UserX size={16} />
                  巡回中 {guards.length}名
                </div>
              ) : (
                <div
                  className="font-mono"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 15,
                    fontWeight: 800,
                    color: '#5ce67a',
                    marginTop: 2,
                  }}
                >
                  <ShieldCheck size={16} />
                  消滅中 ({guardRespawnLeft.toFixed(1)}s)
                </div>
              )}
            </div>

            {/* Wanted Stars */}
            <div style={{ textAlign: 'right' }}>
              <div className="font-mono" style={{ fontSize: 10, color: '#9aa7b8' }}>
                WANTED LEVEL
              </div>
              <div className="wanted-stars" style={{ marginTop: 2 }}>
                {Array.from({ length: 5 }).map((_, i) => {
                  const active = i < stage.wantedStars;
                  return (
                    <Star
                      key={i}
                      size={16}
                      fill={active ? 'currentColor' : 'none'}
                      className={
                        active
                          ? vaultBreached || alerts > 0
                            ? 'wanted-star-alert'
                            : 'wanted-star-active'
                          : ''
                      }
                      style={{ color: active ? undefined : 'rgba(255,255,255,0.2)' }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Clear Time Limit & Elapsed */}
            <div style={{ textAlign: 'right' }}>
              <div className="font-mono" style={{ fontSize: 10, color: isUrgent ? '#ff4757' : '#9aa7b8' }}>
                TIME LIMIT (経過 {formatTime(elapsedSec)})
              </div>
              <div
                className="font-mono"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: 6,
                  fontSize: 24,
                  fontWeight: 800,
                  color: isUrgent ? '#ff4757' : '#f2f5f9',
                }}
              >
                <Timer size={20} color={isUrgent ? '#ff4757' : '#00e5ff'} />
                {formatTime(timeLeftSec)}
              </div>
            </div>

            {/* Loot Bag */}
            <div style={{ textAlign: 'right' }}>
              <div className="font-mono" style={{ fontSize: 10, color: '#9aa7b8' }}>
                SECURED BAG
              </div>
              <div className="gta-cash" style={{ fontSize: 28, lineHeight: 1 }}>
                {formatMoney(currentBagCash)}
              </div>
            </div>

            <button className="gta-btn" onClick={onExit} title="強盗を中止して作戦室へ戻る">
              <LogOut size={15} />
              ABORT
            </button>
          </div>
        </div>

        {/* Main Tactical Grid (Responsive: 2-col on PC, 1-col on Mobile) */}
        <div className="heist-grid">
          {/* Left: Blueprint Maze Canvas */}
          <div
            className="gta-panel"
            style={{
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <div
              style={{
                width: '100%',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
                fontSize: 11.5,
                color: '#9aa7b8',
              }}
            >
              <span className="font-mono" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Radar size={14} color="#00e5ff" />
                BLUEPRINT ({maze.size}x{maze.size})
              </span>
              <span className="font-mono" style={{ color: vaultBreached ? '#5ce67a' : '#f5b82e' }}>
                {vaultBreached ? 'PHASE 2: 入口 [EXIT] へ脱出せよ！' : 'PHASE 1: 警備員を避け最奥の金庫へ'}
              </span>
            </div>

            {/* Fixed-height Status / Notification Slot OUTSIDE the maze (never covers map & never shifts layout!) */}
            <div
              className="heist-toast-slot font-mono"
              style={{
                background: toast
                  ? toast.tone === 'good'
                    ? 'rgba(10, 42, 22, 0.85)'
                    : toast.tone === 'warn'
                    ? 'rgba(58, 12, 18, 0.88)'
                    : 'rgba(8, 26, 38, 0.85)'
                  : 'rgba(255, 255, 255, 0.03)',
                border: `1px solid ${
                  toast
                    ? toast.tone === 'good'
                      ? 'rgba(92, 230, 122, 0.55)'
                      : toast.tone === 'warn'
                      ? 'rgba(255, 71, 87, 0.6)'
                      : 'rgba(0, 229, 255, 0.45)'
                    : 'rgba(255, 255, 255, 0.08)'
                }`,
                color: toast ? '#f2f5f9' : '#657487',
              }}
            >
              <AlertTriangle
                size={14}
                style={{ flexShrink: 0 }}
                color={
                  toast
                    ? toast.tone === 'good'
                      ? '#5ce67a'
                      : toast.tone === 'warn'
                      ? '#ff4757'
                      : '#00e5ff'
                    : '#475569'
                }
              />
              <span
                style={{
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {toast ? toast.text : 'STATUS: 異常なし — 警備員と監視カメラに注意して潜入を続けよ'}
              </span>
            </div>

            {/* Canvas Container (100% unobstructed) + Touch Swipe */}
            <div
              className="heist-canvas-wrap"
              onTouchStart={(e) => {
                if (e.touches.length === 1) {
                  touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
                }
              }}
              onTouchEnd={(e) => {
                if (!touchStartRef.current || e.changedTouches.length === 0) return;
                const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
                const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
                touchStartRef.current = null;
                if (Math.hypot(dx, dy) < 22) return;
                if (Math.abs(dx) > Math.abs(dy)) {
                  movePlayer(dx > 0 ? 1 : -1, 0);
                } else {
                  movePlayer(0, dy > 0 ? 1 : -1);
                }
              }}
            >
              <canvas
                ref={canvasRef}
                width={578}
                height={578}
                style={{
                  width: '100%',
                  height: '100%',
                  display: 'block',
                  touchAction: 'none',
                  borderRadius: 4,
                  border: `2px solid ${vaultBreached ? '#5ce67a' : 'rgba(0, 229, 255, 0.35)'}`,
                  boxShadow: '0 0 28px rgba(0, 0, 0, 0.6)',
                }}
              />
            </div>

            {/* Fixed-height Action Bar (no vertical layout jump when approaching doors!) */}
            <div
              style={{
                width: '100%',
                minHeight: 46,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <button
                className="gta-btn gta-btn-cyan"
                disabled={empCharges <= 0 || (guards.length === 0 && cameras.every((c) => c.disabled)) || empStunLeft > 0}
                onClick={triggerEmp}
                style={{ padding: '10px 14px', whiteSpace: 'nowrap', fontSize: 12.5 }}
              >
                <Zap size={14} />
                [Q] EMP ({empCharges}/{EMP_MAX_CHARGES})
              </button>

              {nearbyEntity ? (
                <button
                  className="gta-btn gta-btn-gold"
                  style={{
                    flex: 1,
                    minWidth: 200,
                    padding: '10px 14px',
                    fontSize: 12.5,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                  onClick={() => {
                    sound.click();
                    setActiveEntity(nearbyEntity);
                  }}
                >
                  [E/SPACE] {nearbyEntity.minigameId ? MINIGAME_MAP[nearbyEntity.minigameId].name : 'HACK'} (+
                  {formatMoney(nearbyEntity.value ?? 0)})
                </button>
              ) : (
                <div
                  className="font-mono"
                  style={{
                    fontSize: 11,
                    color: '#657487',
                    flex: 1,
                    minWidth: 180,
                    textAlign: 'center',
                    lineHeight: 1.35,
                  }}
                >
                  WASD / 矢印キー（スマホはスワイプ・下ボタン）で移動
                </div>
              )}
            </div>

            {/* Mobile-only Ergonomic Large D-Pad directly under the maze */}
            <div
              className="heist-mobile-dpad"
              style={{
                width: '100%',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                paddingTop: 6,
                borderTop: '1px solid rgba(255,255,255,0.08)',
              }}
            >
              <button
                className="gta-btn"
                style={{ width: 74, height: 50 }}
                onClick={() => movePlayer(0, -1)}
                aria-label="上へ移動"
              >
                <ArrowUp size={22} />
              </button>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  className="gta-btn"
                  style={{ width: 74, height: 50 }}
                  onClick={() => movePlayer(-1, 0)}
                  aria-label="左へ移動"
                >
                  <ArrowLeft size={22} />
                </button>
                <button
                  className="gta-btn"
                  style={{ width: 74, height: 50 }}
                  onClick={() => movePlayer(0, 1)}
                  aria-label="下へ移動"
                >
                  <ArrowDown size={22} />
                </button>
                <button
                  className="gta-btn"
                  style={{ width: 74, height: 50 }}
                  onClick={() => movePlayer(1, 0)}
                  aria-label="右へ移動"
                >
                  <ArrowRight size={22} />
                </button>
              </div>
            </div>
          </div>

          {/* Right: Objectives, Legend, D-Pad */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="gta-panel" style={{ padding: 16 }}>
              <div className="font-display" style={{ fontSize: 22, color: '#f5b82e', marginBottom: 10 }}>
                MISSION OBJECTIVES
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12.5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <DoorClosed size={15} color="#f5b82e" />
                    ロック扉（+{formatMoney(stage.doorHackReward)}/箇所）
                  </span>
                  <span className="font-mono" style={{ color: '#f2f5f9', fontWeight: 700 }}>
                    {maze.entities.filter((e) => e.type === 'door' && e.resolved).length} /{' '}
                    {maze.entities.filter((e) => e.type === 'door').length}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Cpu size={15} color="#00e5ff" />
                    監視端末（+{formatMoney(stage.terminalHackReward)} & カメラ停止）
                  </span>
                  <span className="font-mono" style={{ color: '#00e5ff', fontWeight: 700 }}>
                    {maze.entities.filter((e) => e.type === 'terminal' && e.resolved).length} /{' '}
                    {maze.entities.filter((e) => e.type === 'terminal').length}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Briefcase size={15} color="#5ce67a" />
                    サブ戦利品（+{formatMoney(stage.lootValue)}/個）
                  </span>
                  <span className="font-mono" style={{ color: '#5ce67a', fontWeight: 700 }}>
                    {lootCollected} / {lootEntities.length}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Vault size={15} color="#f5b82e" />
                    メイン金庫（+{formatMoney(stage.vaultHackReward)}）
                  </span>
                  <span
                    className="font-mono"
                    style={{ color: vaultBreached ? '#5ce67a' : '#f5b82e', fontWeight: 700 }}
                  >
                    {vaultBreached ? 'BREACHED' : 'LOCKED'}
                  </span>
                </div>
              </div>

              <div
                style={{
                  marginTop: 14,
                  paddingTop: 12,
                  borderTop: '1px solid rgba(255,255,255,0.08)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#ff8a80' }}>
                    <ShieldAlert size={15} />
                    警報レベル
                  </span>
                  <div style={{ display: 'flex', gap: 5 }}>
                    {Array.from({ length: stage.maxAlerts }).map((_, idx) => (
                      <div
                        key={idx}
                        style={{
                          width: 24,
                          height: 8,
                          borderRadius: 2,
                          background: idx < alerts ? '#ff4757' : 'rgba(255,255,255,0.12)',
                          boxShadow: idx < alerts ? '0 0 8px #ff4757' : 'none',
                        }}
                      />
                    ))}
                  </div>
                </div>
                <div className="font-mono" style={{ fontSize: 11, color: '#9aa7b8' }}>
                  逃走成功報酬: {formatMoney(stage.escapeReward)} / ハック獲得計: {formatMoney(minigameEarned)}
                </div>
              </div>
            </div>

            {/* Map Legend */}
            <div className="gta-panel" style={{ padding: 16 }}>
              <div className="font-display" style={{ fontSize: 20, marginBottom: 10 }}>
                MAP LEGEND
              </div>
              <div className="font-mono" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 11 }}>
                <div>
                  <span style={{ color: '#00e5ff', fontWeight: 800 }}>🕶️ 強盗</span> あなた（バッグ付）
                </div>
                <div>
                  <span style={{ color: '#ff4757', fontWeight: 800 }}>👮 警備員</span> 視線内追跡・接触逮捕
                </div>
                <div>
                  <span style={{ color: '#ffb300', fontWeight: 800 }}>📹 カメラ</span> 光線検知で警報
                </div>
                <div>
                  <span style={{ color: '#f5b82e', fontWeight: 800 }}>🔒 鉄扉</span> ハックで報酬＆解錠
                </div>
                <div>
                  <span style={{ color: '#00e5ff', fontWeight: 800 }}>🖥️ 端末</span> 全カメラ停止＆開示
                </div>
                <div>
                  <span style={{ color: '#5ce67a', fontWeight: 800 }}>💵 戦利品</span> 札束・宝石・金塊
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <span style={{ color: '#f5b82e', fontWeight: 800 }}>🏦 金庫</span> 最奥の丸型金庫扉（+{formatMoney(stage.vaultHackReward)}）
                </div>
              </div>
            </div>

            {/* Desktop Touch / Mouse D-Pad */}
            <div className="gta-panel heist-desktop-dpad" style={{ padding: 14, flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <div className="font-mono" style={{ fontSize: 11, color: '#9aa7b8', marginBottom: 4 }}>
                TACTICAL CONTROLS
              </div>
              <button className="gta-btn" style={{ width: 56, height: 42 }} onClick={() => movePlayer(0, -1)}>
                <ArrowUp size={18} />
              </button>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="gta-btn" style={{ width: 56, height: 42 }} onClick={() => movePlayer(-1, 0)}>
                  <ArrowLeft size={18} />
                </button>
                <button className="gta-btn" style={{ width: 56, height: 42 }} onClick={() => movePlayer(0, 1)}>
                  <ArrowDown size={18} />
                </button>
                <button className="gta-btn" style={{ width: 56, height: 42 }} onClick={() => movePlayer(1, 0)}>
                  <ArrowRight size={18} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Minigame Modal Overlay */}
      {activeEntity && activeEntity.minigameId && (
        <div className="gta-modal-backdrop">
          <MinigameRunner
            key={`${activeEntity.id}-${mistakes}`}
            minigameId={activeEntity.minigameId}
            difficulty={activeEntity.difficulty ?? stage.difficulty}
            contextLabel={`${activeEntity.label} (+${formatMoney(activeEntity.value ?? 0)})`}
            onComplete={handleMinigameComplete}
          />
        </div>
      )}
    </div>
  );
};
