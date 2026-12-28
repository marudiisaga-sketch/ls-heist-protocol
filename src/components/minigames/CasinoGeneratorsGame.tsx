import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Difficulty, MinigameProps } from '../../types/game';
import { sound } from '../../utils/sound';
import { TerminalShell } from './TerminalShell';

interface GenConfig {
  bars: number;
  speedPctPerSec: number;
  zoneWidthPct: number;
  timeLimitMs: number;
  maxMistakes: number;
}

const CONFIG: Record<Difficulty, GenConfig> = {
  easy: { bars: 3, speedPctPerSec: 88, zoneWidthPct: 22, timeLimitMs: 18000, maxMistakes: 2 },
  normal: { bars: 4, speedPctPerSec: 118, zoneWidthPct: 17, timeLimitMs: 18000, maxMistakes: 2 },
  hard: { bars: 5, speedPctPerSec: 146, zoneWidthPct: 14, timeLimitMs: 17000, maxMistakes: 1 },
  expert: { bars: 6, speedPctPerSec: 174, zoneWidthPct: 11, timeLimitMs: 16000, maxMistakes: 0 },
};

interface BarState {
  targetCenter: number;
  locked: boolean;
}

function createBars(count: number, zoneWidth: number): BarState[] {
  const min = zoneWidth / 2 + 10;
  const max = 100 - zoneWidth / 2 - 10;
  return Array.from({ length: count }, () => ({
    targetCenter: min + Math.random() * (max - min),
    locked: false,
  }));
}

export const CasinoGeneratorsGame: React.FC<MinigameProps> = ({ difficulty, contextLabel, onComplete }) => {
  const cfg = CONFIG[difficulty];
  const startTimeRef = useRef(performance.now());
  const finishedRef = useRef(false);

  const [bars, setBars] = useState<BarState[]>(() => createBars(cfg.bars, cfg.zoneWidthPct));
  const [activeIdx, setActiveIdx] = useState(0);
  const [cursorPct, setCursorPct] = useState(5);
  const [mistakes, setMistakes] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(cfg.timeLimitMs);
  const [resultState, setResultState] = useState<'playing' | 'success' | 'fail'>('playing');

  const barsRef = useRef(bars);
  const activeIdxRef = useRef(0);
  const cursorRef = useRef(5);
  const dirRef = useRef(1);
  const mistakesRef = useRef(0);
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
    }, 650);
  }, []);

  const attemptLock = useCallback(() => {
    if (finishedRef.current) return;
    const idx = activeIdxRef.current;
    const target = barsRef.current[idx];
    if (!target) return;
    const dist = Math.abs(cursorRef.current - target.targetCenter);
    if (dist <= cfg.zoneWidthPct / 2) {
      sound.hit();
      const updated = barsRef.current.map((b, i) => (i === idx ? { ...b, locked: true } : b));
      barsRef.current = updated;
      setBars(updated);
      const nextIdx = idx + 1;
      activeIdxRef.current = nextIdx;
      setActiveIdx(nextIdx);
      if (nextIdx >= cfg.bars) {
        finish(true);
      } else {
        cursorRef.current = Math.random() > 0.5 ? 6 : 94;
        dirRef.current = cursorRef.current < 50 ? 1 : -1;
      }
    } else {
      sound.fail();
      const nextErr = mistakesRef.current + 1;
      mistakesRef.current = nextErr;
      setMistakes(nextErr);
      if (nextErr > cfg.maxMistakes) {
        finish(false);
      }
    }
  }, [cfg.bars, cfg.maxMistakes, cfg.zoneWidthPct, finish]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (performance.now() - startTimeRef.current < 180) return;
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') {
        e.preventDefault();
        attemptLock();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [attemptLock]);

  useEffect(() => {
    let animId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!finishedRef.current) {
        const rem = Math.max(0, cfg.timeLimitMs - (now - startTimeRef.current));
        setTimeLeftMs(rem);
        if (rem <= 0) {
          finish(false);
        } else {
          const boost = 1 + activeIdxRef.current * 0.08;
          let nextPos = cursorRef.current + dirRef.current * cfg.speedPctPerSec * boost * dt;
          if (nextPos >= 98) {
            nextPos = 98;
            dirRef.current = -1;
          } else if (nextPos <= 2) {
            nextPos = 2;
            dirRef.current = 1;
          }
          cursorRef.current = nextPos;
          setCursorPct(nextPos);
        }
      }
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [cfg.speedPctPerSec, cfg.timeLimitMs, finish]);

  return (
    <TerminalShell
      title="GENERATORS // POWER SYNC"
      jpTitle="発電機シンクロ・タイミング"
      difficulty={difficulty}
      contextLabel={contextLabel}
      timeRemainingMs={timeLeftMs}
      totalTimeMs={cfg.timeLimitMs}
      statusText={`発電機オンライン: ${activeIdx} / ${cfg.bars}（緑ゾーン内で同期ロック）`}
      controlsHint="SPACE / クリック"
      mistakes={mistakes}
      maxMistakes={cfg.maxMistakes}
      accent="#ffca28"
      resultState={resultState}
    >
      <div
        onClick={attemptLock}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          padding: '6px 0',
          cursor: 'pointer',
        }}
      >
        {bars.map((bar, idx) => {
          const isCurrent = idx === activeIdx && resultState === 'playing';
          return (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                className="font-mono"
                style={{
                  width: 68,
                  fontSize: 12,
                  fontWeight: 700,
                  color: bar.locked ? '#5ce67a' : isCurrent ? '#ffca28' : '#657487',
                }}
              >
                GEN-0{idx + 1}
              </div>
              <div
                style={{
                  position: 'relative',
                  flex: 1,
                  height: 30,
                  background: '#0a111a',
                  border: `1px solid ${
                    bar.locked
                      ? '#5ce67a'
                      : isCurrent
                      ? 'rgba(255, 202, 40, 0.7)'
                      : 'rgba(255, 255, 255, 0.1)'
                  }`,
                  borderRadius: 3,
                  overflow: 'hidden',
                }}
              >
                {/* Target zone */}
                <div
                  style={{
                    position: 'absolute',
                    left: `${bar.targetCenter - cfg.zoneWidthPct / 2}%`,
                    width: `${cfg.zoneWidthPct}%`,
                    top: 0,
                    bottom: 0,
                    background: bar.locked ? 'rgba(92, 230, 122, 0.55)' : 'rgba(92, 230, 122, 0.28)',
                    borderLeft: '2px solid #5ce67a',
                    borderRight: '2px solid #5ce67a',
                  }}
                />
                {/* Moving cursor */}
                {isCurrent && (
                  <div
                    style={{
                      position: 'absolute',
                      left: `${cursorPct}%`,
                      top: 0,
                      bottom: 0,
                      width: 6,
                      transform: 'translateX(-50%)',
                      background: '#ffca28',
                      boxShadow: '0 0 12px #ffca28',
                    }}
                  />
                )}
              </div>
              <div
                className="font-mono"
                style={{
                  width: 58,
                  textAlign: 'right',
                  fontSize: 11,
                  fontWeight: 700,
                  color: bar.locked ? '#5ce67a' : isCurrent ? '#ffca28' : '#4a5568',
                }}
              >
                {bar.locked ? 'SYNCED' : isCurrent ? 'ACTIVE' : 'WAIT'}
              </div>
            </div>
          );
        })}

        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 8 }}>
          <button
            className="gta-btn gta-btn-gold"
            onClick={(e) => {
              e.stopPropagation();
              attemptLock();
            }}
            style={{ minWidth: 220 }}
          >
            LOCK GENERATOR [SPACE]
          </button>
        </div>
      </div>
    </TerminalShell>
  );
};
