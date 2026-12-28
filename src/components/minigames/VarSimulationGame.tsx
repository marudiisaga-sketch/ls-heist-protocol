import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Difficulty, MinigameProps } from '../../types/game';
import { sound } from '../../utils/sound';
import { TerminalShell } from './TerminalShell';

interface VarConfig {
  count: number;
  speed: number;
  previewMs: number;
  inputMs: number;
  maxMistakes: number;
}

const CONFIG: Record<Difficulty, VarConfig> = {
  easy: { count: 5, speed: 48, previewMs: 3500, inputMs: 18000, maxMistakes: 2 },
  normal: { count: 7, speed: 68, previewMs: 3500, inputMs: 20000, maxMistakes: 2 },
  hard: { count: 8, speed: 88, previewMs: 3200, inputMs: 20000, maxMistakes: 1 },
  expert: { count: 10, speed: 106, previewMs: 3000, inputMs: 22000, maxMistakes: 1 },
};

interface Block {
  num: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  cleared: boolean;
}

const W = 540;
const H = 330;
const SIZE = 48;

function spawnBlocks(count: number, speed: number): Block[] {
  const blocks: Block[] = [];
  for (let i = 1; i <= count; i++) {
    let x = 20;
    let y = 20;
    for (let tries = 0; tries < 50; tries++) {
      x = 16 + Math.random() * (W - SIZE - 32);
      y = 16 + Math.random() * (H - SIZE - 32);
      if (blocks.every((b) => Math.hypot(b.x - x, b.y - y) > SIZE + 14)) {
        break;
      }
    }
    const angle = Math.random() * Math.PI * 2;
    blocks.push({
      num: i,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      cleared: false,
    });
  }
  return blocks;
}

export const VarSimulationGame: React.FC<MinigameProps> = ({ difficulty, contextLabel, onComplete }) => {
  const cfg = CONFIG[difficulty];
  const startTimeRef = useRef(performance.now());
  const finishedRef = useRef(false);
  const blocksRef = useRef<Block[]>(spawnBlocks(cfg.count, cfg.speed));

  const [blocks, setBlocks] = useState<Block[]>(() => blocksRef.current);
  const [phase, setPhase] = useState<'preview' | 'input'>('preview');
  const [nextNum, setNextNum] = useState(1);
  const [mistakes, setMistakes] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(cfg.previewMs);
  const [resultState, setResultState] = useState<'playing' | 'success' | 'fail'>('playing');

  const phaseRef = useRef<'preview' | 'input'>('preview');
  const phaseStartRef = useRef(performance.now());
  const nextNumRef = useRef(1);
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
    }, 700);
  }, []);

  useEffect(() => {
    let animId = 0;
    let last = performance.now();
    phaseStartRef.current = last;

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;

      if (!finishedRef.current) {
        const currPhase = phaseRef.current;
        const limit = currPhase === 'preview' ? cfg.previewMs : cfg.inputMs;
        const rem = Math.max(0, limit - (now - phaseStartRef.current));
        setTimeLeftMs(rem);

        if (rem <= 0) {
          if (currPhase === 'preview') {
            sound.tick();
            phaseRef.current = 'input';
            phaseStartRef.current = now;
            setPhase('input');
            setTimeLeftMs(cfg.inputMs);
          } else {
            finish(false);
          }
        }

        const list = blocksRef.current;
        for (const b of list) {
          if (b.cleared) continue;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.x <= 8) {
            b.x = 8;
            b.vx = Math.abs(b.vx);
          } else if (b.x >= W - SIZE - 8) {
            b.x = W - SIZE - 8;
            b.vx = -Math.abs(b.vx);
          }
          if (b.y <= 8) {
            b.y = 8;
            b.vy = Math.abs(b.vy);
          } else if (b.y >= H - SIZE - 8) {
            b.y = H - SIZE - 8;
            b.vy = -Math.abs(b.vy);
          }
        }

        // Prevent blocks from overlapping each other so none become unclickable
        for (let i = 0; i < list.length; i++) {
          const a = list[i];
          if (a.cleared) continue;
          for (let j = i + 1; j < list.length; j++) {
            const b = list[j];
            if (b.cleared) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            const minDist = SIZE + 4;
            if (dist > 0 && dist < minDist) {
              const overlap = (minDist - dist) / 2;
              const nx = dx / dist;
              const ny = dy / dist;
              a.x = Math.max(8, Math.min(W - SIZE - 8, a.x - nx * overlap));
              a.y = Math.max(8, Math.min(H - SIZE - 8, a.y - ny * overlap));
              b.x = Math.max(8, Math.min(W - SIZE - 8, b.x + nx * overlap));
              b.y = Math.max(8, Math.min(H - SIZE - 8, b.y + ny * overlap));
              // Swap velocity components along collision normal
              const tx = a.vx;
              const ty = a.vy;
              a.vx = b.vx;
              a.vy = b.vy;
              b.vx = tx;
              b.vy = ty;
            }
          }
        }

        setBlocks([...list]);
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [cfg.inputMs, cfg.previewMs, finish]);

  const handleClickBlock = (num: number) => {
    if (finishedRef.current || phaseRef.current !== 'input') return;
    if (num === nextNumRef.current) {
      sound.hit();
      blocksRef.current = blocksRef.current.map((b) => (b.num === num ? { ...b, cleared: true } : b));
      setBlocks([...blocksRef.current]);
      const nxt = nextNumRef.current + 1;
      nextNumRef.current = nxt;
      setNextNum(nxt);
      if (nxt > cfg.count) {
        finish(true);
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
  };

  return (
    <TerminalShell
      title="VAR // DYNAMIC MEMORY"
      jpTitle="移動ノード記憶シミュレーション"
      difficulty={difficulty}
      contextLabel={contextLabel}
      timeRemainingMs={timeLeftMs}
      totalTimeMs={phase === 'preview' ? cfg.previewMs : cfg.inputMs}
      statusText={
        phase === 'preview'
          ? `動く 1〜${cfg.count} のノードを追跡して記憶せよ...`
          : `次にクリックする番号: [ ${nextNum} ] / ${cfg.count}`
      }
      controlsHint="昇順クリック"
      mistakes={mistakes}
      maxMistakes={cfg.maxMistakes}
      accent="#b388ff"
      resultState={resultState}
    >
      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: W,
          aspectRatio: `${W} / ${H}`,
          margin: '0 auto',
          background: '#090d16',
          border: '1px solid rgba(179, 136, 255, 0.3)',
          borderRadius: 4,
          overflow: 'hidden',
        }}
      >
        {blocks.map((b) => {
          if (b.cleared) return null;
          const showNum = phase === 'preview' || resultState !== 'playing';
          return (
            <button
              key={b.num}
              type="button"
              onClick={() => handleClickBlock(b.num)}
              style={{
                position: 'absolute',
                left: `${(b.x / W) * 100}%`,
                top: `${(b.y / H) * 100}%`,
                width: `${(SIZE / W) * 100}%`,
                height: `${(SIZE / H) * 100}%`,
                background: showNum
                  ? 'linear-gradient(135deg, #7c4dff, #536dfe)'
                  : 'linear-gradient(135deg, #273247, #1b2434)',
                border: showNum ? '2px solid #d1c4e9' : '2px solid #b388ff',
                borderRadius: 5,
                color: '#ffffff',
                fontFamily: 'var(--font-display)',
                fontSize: 28,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: phase === 'input' ? 'pointer' : 'default',
                boxShadow: showNum
                  ? '0 0 16px rgba(179, 136, 255, 0.6)'
                  : '0 4px 12px rgba(0, 0, 0, 0.5)',
              }}
            >
              {showNum ? b.num : '?'}
            </button>
          );
        })}
      </div>
    </TerminalShell>
  );
};
