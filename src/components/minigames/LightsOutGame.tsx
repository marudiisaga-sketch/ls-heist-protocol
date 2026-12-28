import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Difficulty, MinigameProps } from '../../types/game';
import { sound } from '../../utils/sound';
import { TerminalShell } from './TerminalShell';

interface LightsOutConfig {
  size: number;
  scrambleClicks: number;
  timeLimitMs: number;
}

const CONFIG: Record<Difficulty, LightsOutConfig> = {
  easy: { size: 3, scrambleClicks: 3, timeLimitMs: 35000 },
  normal: { size: 4, scrambleClicks: 5, timeLimitMs: 42000 },
  hard: { size: 4, scrambleClicks: 7, timeLimitMs: 42000 },
  expert: { size: 5, scrambleClicks: 8, timeLimitMs: 50000 },
};

function toggleGrid(grid: boolean[], size: number, idx: number): boolean[] {
  const next = [...grid];
  const r = Math.floor(idx / size);
  const c = idx % size;
  const coords = [
    [r, c],
    [r - 1, c],
    [r + 1, c],
    [r, c - 1],
    [r, c + 1],
  ];
  for (const [nr, nc] of coords) {
    if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
      const ni = nr * size + nc;
      next[ni] = !next[ni];
    }
  }
  return next;
}

function generateSolvableBoard(size: number, scrambleClicks: number): boolean[] {
  const total = size * size;
  let grid = Array<boolean>(total).fill(false);
  const picked = new Set<number>();
  while (picked.size < Math.min(scrambleClicks, total - 1)) {
    picked.add(Math.floor(Math.random() * total));
  }
  for (const idx of picked) {
    grid = toggleGrid(grid, size, idx);
  }
  if (grid.every((v) => !v)) {
    grid = toggleGrid(grid, size, Math.floor(total / 2));
  }
  return grid;
}

export const LightsOutGame: React.FC<MinigameProps> = ({ difficulty, contextLabel, onComplete }) => {
  const cfg = CONFIG[difficulty];
  const startTimeRef = useRef(performance.now());
  const finishedRef = useRef(false);

  const [grid, setGrid] = useState<boolean[]>(() => generateSolvableBoard(cfg.size, cfg.scrambleClicks));
  const [moves, setMoves] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(cfg.timeLimitMs);
  const [resultState, setResultState] = useState<'playing' | 'success' | 'fail'>('playing');
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const finishTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
    };
  }, []);

  const finish = useCallback((success: boolean) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setResultState(success ? 'success' : 'fail');
    if (success) sound.success();
    else sound.fail();
    const elapsed = performance.now() - startTimeRef.current;
    finishTimerRef.current = window.setTimeout(() => {
      onCompleteRef.current({ success, timeTakenMs: elapsed, mistakes: 0 });
    }, 650);
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (finishedRef.current) return;
      const rem = Math.max(0, cfg.timeLimitMs - (performance.now() - startTimeRef.current));
      setTimeLeftMs(rem);
      if (rem <= 0) {
        finish(false);
      }
    }, 50);
    return () => window.clearInterval(interval);
  }, [cfg.timeLimitMs, finish]);

  const handlePress = (idx: number) => {
    if (finishedRef.current) return;
    sound.click();
    const next = toggleGrid(grid, cfg.size, idx);
    setGrid(next);
    setMoves((m) => m + 1);
    if (next.every((v) => !v)) {
      finish(true);
    }
  };

  const litCount = grid.filter(Boolean).length;

  return (
    <TerminalShell
      title="LIGHTS OUT // VAULT RELAY"
      jpTitle="パレト最終セキュリティ全消灯"
      difficulty={difficulty}
      contextLabel={contextLabel}
      timeRemainingMs={timeLeftMs}
      totalTimeMs={cfg.timeLimitMs}
      statusText={`点灯残り: ${litCount} セル / 手数: ${moves}（すべてのランプを消灯せよ）`}
      controlsHint="押すと自身と上下左右が反転"
      accent="#29b6f6"
      resultState={resultState}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${cfg.size}, minmax(0, 1fr))`,
          gap: 10,
          maxWidth: 360,
          margin: '0 auto',
        }}
      >
        {grid.map((lit, idx) => (
          <button
            key={idx}
            onClick={() => handlePress(idx)}
            disabled={resultState !== 'playing'}
            style={{
              aspectRatio: '1 / 1',
              borderRadius: 6,
              border: lit ? '2px solid #80d8ff' : '1px solid rgba(255,255,255,0.12)',
              background: lit
                ? 'radial-gradient(circle at 35% 30%, #40c4ff, #0277bd)'
                : 'rgba(14, 21, 31, 0.9)',
              boxShadow: lit
                ? '0 0 22px rgba(41, 182, 246, 0.7), inset 0 0 12px rgba(255,255,255,0.35)'
                : 'inset 0 2px 6px rgba(0,0,0,0.6)',
              cursor: 'pointer',
              transition: 'all 0.12s ease',
            }}
          />
        ))}
      </div>
    </TerminalShell>
  );
};
