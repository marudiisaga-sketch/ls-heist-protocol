import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Difficulty, MinigameProps } from '../../types/game';
import { sound } from '../../utils/sound';
import { TerminalShell } from './TerminalShell';

interface ThermiteConfig {
  gridSize: number;
  targetCount: number;
  previewMs: number;
  inputMs: number;
  maxMistakes: number;
}

const CONFIG: Record<Difficulty, ThermiteConfig> = {
  easy: { gridSize: 4, targetCount: 5, previewMs: 2800, inputMs: 14000, maxMistakes: 2 },
  normal: { gridSize: 5, targetCount: 8, previewMs: 2500, inputMs: 14000, maxMistakes: 2 },
  hard: { gridSize: 6, targetCount: 11, previewMs: 2200, inputMs: 13000, maxMistakes: 2 },
  expert: { gridSize: 7, targetCount: 14, previewMs: 2000, inputMs: 12000, maxMistakes: 1 },
};

export const ThermiteGame: React.FC<MinigameProps> = ({ difficulty, contextLabel, onComplete }) => {
  const cfg = CONFIG[difficulty];
  const totalCells = cfg.gridSize * cfg.gridSize;
  const startTimeRef = useRef(performance.now());
  const finishedRef = useRef(false);

  const targets = useMemo(() => {
    const indices = Array.from({ length: totalCells }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    return new Set(indices.slice(0, cfg.targetCount));
  }, [cfg.targetCount, totalCells]);

  const [phase, setPhase] = useState<'preview' | 'input'>('preview');
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [wrongClicks, setWrongClicks] = useState<Set<number>>(new Set());
  const [mistakes, setMistakes] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(cfg.previewMs);
  const [resultState, setResultState] = useState<'playing' | 'success' | 'fail'>('playing');

  const mistakesRef = useRef(0);
  const phaseStartRef = useRef(performance.now());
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
      onCompleteRef.current({ success, timeTakenMs: elapsed, mistakes: mistakesRef.current });
    }, 700);
  }, []);

  useEffect(() => {
    phaseStartRef.current = performance.now();
    const limit = phase === 'preview' ? cfg.previewMs : cfg.inputMs;
    setTimeLeftMs(limit);
    const interval = window.setInterval(() => {
      if (finishedRef.current) return;
      const elapsed = performance.now() - phaseStartRef.current;
      const rem = Math.max(0, limit - elapsed);
      setTimeLeftMs(rem);
      if (rem <= 0) {
        if (phase === 'preview') {
          sound.tick();
          setPhase('input');
        } else {
          finish(false);
        }
      }
    }, 40);
    return () => window.clearInterval(interval);
  }, [cfg.inputMs, cfg.previewMs, finish, phase]);

  const handleCellClick = (index: number) => {
    if (finishedRef.current || phase !== 'input') return;
    if (selected.has(index) || wrongClicks.has(index)) return;

    if (targets.has(index)) {
      sound.hit();
      const next = new Set(selected);
      next.add(index);
      setSelected(next);
      if (next.size >= targets.size) {
        finish(true);
      }
    } else {
      sound.fail();
      const nextWrong = new Set(wrongClicks);
      nextWrong.add(index);
      setWrongClicks(nextWrong);
      const nextMistakes = mistakesRef.current + 1;
      mistakesRef.current = nextMistakes;
      setMistakes(nextMistakes);
      if (nextMistakes > cfg.maxMistakes) {
        finish(false);
      }
    }
  };

  return (
    <TerminalShell
      title="THERMITE // IGNITION MATRIX"
      jpTitle="サーマイト記憶ハック"
      difficulty={difficulty}
      contextLabel={contextLabel}
      timeRemainingMs={timeLeftMs}
      totalTimeMs={phase === 'preview' ? cfg.previewMs : cfg.inputMs}
      statusText={
        phase === 'preview'
          ? '発光セルの位置を記憶せよ...'
          : `ターゲットセルを選択: ${selected.size} / ${cfg.targetCount}`
      }
      controlsHint="パネルクリック"
      mistakes={mistakes}
      maxMistakes={cfg.maxMistakes}
      accent="#ff6b35"
      resultState={resultState}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${cfg.gridSize}, minmax(0, 1fr))`,
          gap: cfg.gridSize >= 7 ? 6 : 8,
          maxWidth: 420,
          margin: '0 auto',
        }}
      >
        {Array.from({ length: totalCells }).map((_, idx) => {
          const isTarget = targets.has(idx);
          const isPicked = selected.has(idx);
          const isWrong = wrongClicks.has(idx);
          const showPreview = (phase === 'preview' && isTarget) || (resultState === 'fail' && isTarget);

          let bg = 'rgba(255, 255, 255, 0.05)';
          let border = 'rgba(255, 255, 255, 0.14)';
          let shadow = 'none';

          if (isPicked) {
            bg = 'linear-gradient(135deg, #5ce67a, #28a745)';
            border = '#5ce67a';
            shadow = '0 0 14px rgba(92, 230, 122, 0.55)';
          } else if (isWrong) {
            bg = 'rgba(255, 71, 87, 0.8)';
            border = '#ff4757';
            shadow = '0 0 14px rgba(255, 71, 87, 0.55)';
          } else if (showPreview) {
            bg = 'linear-gradient(135deg, #ff8f3f, #ff4d1a)';
            border = '#ffb74d';
            shadow = '0 0 18px rgba(255, 107, 53, 0.7)';
          }

          return (
            <button
              key={idx}
              onClick={() => handleCellClick(idx)}
              disabled={phase === 'preview' || resultState !== 'playing'}
              style={{
                aspectRatio: '1 / 1',
                background: bg,
                border: `1px solid ${border}`,
                borderRadius: 4,
                boxShadow: shadow,
                cursor: phase === 'input' && !isPicked && !isWrong ? 'pointer' : 'default',
                transition: 'transform 0.08s ease, background 0.12s ease',
              }}
            />
          );
        })}
      </div>
    </TerminalShell>
  );
};
