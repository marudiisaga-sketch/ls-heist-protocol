import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Difficulty, MinigameProps } from '../../types/game';
import { sound } from '../../utils/sound';
import { TerminalShell } from './TerminalShell';

interface LockpickConfig {
  pins: number;
  speedRadPerSec: number;
  zoneArc: number;
  reverseOnHit: boolean;
  timeLimitMs: number;
  maxMistakes: number;
}

const CONFIG: Record<Difficulty, LockpickConfig> = {
  easy: { pins: 2, speedRadPerSec: 2.3, zoneArc: 0.72, reverseOnHit: false, timeLimitMs: 20000, maxMistakes: 3 },
  normal: { pins: 3, speedRadPerSec: 3.0, zoneArc: 0.56, reverseOnHit: true, timeLimitMs: 20000, maxMistakes: 2 },
  hard: { pins: 4, speedRadPerSec: 3.75, zoneArc: 0.44, reverseOnHit: true, timeLimitMs: 18000, maxMistakes: 2 },
  expert: { pins: 5, speedRadPerSec: 4.5, zoneArc: 0.34, reverseOnHit: true, timeLimitMs: 17000, maxMistakes: 1 },
};

const TWO_PI = Math.PI * 2;

function randomTargetAngle(avoidAngle: number): number {
  let candidate = Math.random() * TWO_PI;
  for (let i = 0; i < 8; i++) {
    const diff = Math.abs(Math.atan2(Math.sin(candidate - avoidAngle), Math.cos(candidate - avoidAngle)));
    if (diff > 1.1) break;
    candidate = Math.random() * TWO_PI;
  }
  return candidate;
}

export const LockpickGame: React.FC<MinigameProps> = ({ difficulty, contextLabel, onComplete }) => {
  const cfg = CONFIG[difficulty];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startTimeRef = useRef<number>(performance.now());
  const finishedRef = useRef(false);

  const angleRef = useRef(0);
  const dirRef = useRef(1);
  const targetRef = useRef(randomTargetAngle(0));
  const pinIndexRef = useRef(0);
  const mistakesRef = useRef(0);
  const flashRef = useRef<'none' | 'hit' | 'miss'>('none');
  const flashTimerRef = useRef(0);

  const [pinIndex, setPinIndex] = useState(0);
  const [mistakes, setMistakes] = useState(0);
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
      onCompleteRef.current({ success, timeTakenMs: elapsed, mistakes: mistakesRef.current });
    }, 650);
  }, []);

  const triggerAttempt = useCallback(() => {
    if (finishedRef.current) return;
    const diff = Math.abs(
      Math.atan2(Math.sin(angleRef.current - targetRef.current), Math.cos(angleRef.current - targetRef.current))
    );
    if (diff <= cfg.zoneArc / 2) {
      sound.hit();
      flashRef.current = 'hit';
      flashTimerRef.current = 12;
      const nextPin = pinIndexRef.current + 1;
      pinIndexRef.current = nextPin;
      setPinIndex(nextPin);
      if (nextPin >= cfg.pins) {
        finish(true);
      } else {
        if (cfg.reverseOnHit) dirRef.current *= -1;
        targetRef.current = randomTargetAngle(angleRef.current);
      }
    } else {
      sound.fail();
      flashRef.current = 'miss';
      flashTimerRef.current = 14;
      const nextMistakes = mistakesRef.current + 1;
      mistakesRef.current = nextMistakes;
      setMistakes(nextMistakes);
      if (nextMistakes > cfg.maxMistakes) {
        finish(false);
      } else {
        targetRef.current = randomTargetAngle(angleRef.current);
      }
    }
  }, [cfg.maxMistakes, cfg.pins, cfg.reverseOnHit, cfg.zoneArc, finish]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (performance.now() - startTimeRef.current < 180) return;
      if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') {
        e.preventDefault();
        triggerAttempt();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerAttempt]);

  useEffect(() => {
    let animId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!finishedRef.current) {
        const elapsed = now - startTimeRef.current;
        const rem = Math.max(0, cfg.timeLimitMs - elapsed);
        setTimeLeftMs(rem);
        if (rem <= 0) {
          finish(false);
        } else {
          const speedBoost = 1 + pinIndexRef.current * 0.1;
          angleRef.current = (angleRef.current + dirRef.current * cfg.speedRadPerSec * speedBoost * dt + TWO_PI) % TWO_PI;
        }
      }

      if (flashTimerRef.current > 0) flashTimerRef.current -= 1;
      else flashRef.current = 'none';

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const cx = w / 2;
          const cy = h / 2;
          const radius = 108;

          ctx.clearRect(0, 0, w, h);

          // Background cylinder rings
          ctx.beginPath();
          ctx.arc(cx, cy, radius + 24, 0, TWO_PI);
          ctx.fillStyle = 'rgba(15, 23, 34, 0.9)';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle =
            flashRef.current === 'hit'
              ? '#5ce67a'
              : flashRef.current === 'miss'
              ? '#ff4757'
              : 'rgba(245, 184, 46, 0.25)';
          ctx.stroke();

          // Base track
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, TWO_PI);
          ctx.lineWidth = 18;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
          ctx.stroke();

          // Target zone arc
          ctx.beginPath();
          ctx.arc(cx, cy, radius, targetRef.current - cfg.zoneArc / 2, targetRef.current + cfg.zoneArc / 2);
          ctx.lineWidth = 20;
          ctx.strokeStyle = '#f5b82e';
          ctx.shadowColor = '#f5b82e';
          ctx.shadowBlur = 16;
          ctx.stroke();
          ctx.shadowBlur = 0;

          // Center sweetspot tick
          const sx = cx + Math.cos(targetRef.current) * (radius - 14);
          const sy = cy + Math.sin(targetRef.current) * (radius - 14);
          const ex = cx + Math.cos(targetRef.current) * (radius + 14);
          const ey = cy + Math.sin(targetRef.current) * (radius + 14);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(ex, ey);
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#fff';
          ctx.stroke();

          // Rotating pin needle
          const px = cx + Math.cos(angleRef.current) * (radius + 16);
          const py = cy + Math.sin(angleRef.current) * (radius + 16);
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(px, py);
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#00e5ff';
          ctx.shadowColor = '#00e5ff';
          ctx.shadowBlur = 14;
          ctx.stroke();
          ctx.shadowBlur = 0;

          // Center hub
          ctx.beginPath();
          ctx.arc(cx, cy, 42, 0, TWO_PI);
          ctx.fillStyle = '#0a0f16';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = 'rgba(0, 229, 255, 0.5)';
          ctx.stroke();

          ctx.fillStyle = '#f2f5f9';
          ctx.font = '700 22px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${pinIndexRef.current}/${cfg.pins}`, cx, cy);
        }
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [cfg.pins, cfg.speedRadPerSec, cfg.timeLimitMs, cfg.zoneArc, finish]);

  return (
    <TerminalShell
      title="LOCKPICK // CYLINDER"
      jpTitle="ロックピック解錠"
      difficulty={difficulty}
      contextLabel={contextLabel}
      timeRemainingMs={timeLeftMs}
      totalTimeMs={cfg.timeLimitMs}
      statusText={`ピン解除進捗: ${pinIndex} / ${cfg.pins}（ゾーン内でタイミング良く停止）`}
      controlsHint="SPACE / クリック"
      mistakes={mistakes}
      maxMistakes={cfg.maxMistakes}
      accent="#f5b82e"
      resultState={resultState}
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        <canvas
          ref={canvasRef}
          width={300}
          height={300}
          onClick={triggerAttempt}
          style={{ cursor: 'pointer', maxWidth: '100%' }}
        />
        <div style={{ display: 'flex', gap: 8 }}>
          {Array.from({ length: cfg.pins }).map((_, idx) => (
            <div
              key={idx}
              style={{
                width: 34,
                height: 8,
                borderRadius: 2,
                background: idx < pinIndex ? '#5ce67a' : idx === pinIndex ? '#f5b82e' : 'rgba(255,255,255,0.12)',
                boxShadow: idx < pinIndex ? '0 0 10px rgba(92,230,122,0.7)' : 'none',
              }}
            />
          ))}
        </div>
        <button className="gta-btn gta-btn-gold" onClick={triggerAttempt} style={{ minWidth: 200 }}>
          UNLOCK PIN [SPACE]
        </button>
      </div>
    </TerminalShell>
  );
};
