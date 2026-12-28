import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Difficulty, MinigameProps } from '../../types/game';
import { sound } from '../../utils/sound';
import { TerminalShell } from './TerminalShell';

interface CodesConfig {
  digits: number;
  rounds: number;
  previewMs: number;
  inputMs: number;
  maxMistakes: number;
}

const CONFIG: Record<Difficulty, CodesConfig> = {
  easy: { digits: 4, rounds: 2, previewMs: 2400, inputMs: 11000, maxMistakes: 2 },
  normal: { digits: 5, rounds: 3, previewMs: 2100, inputMs: 10000, maxMistakes: 2 },
  hard: { digits: 6, rounds: 3, previewMs: 1850, inputMs: 9500, maxMistakes: 1 },
  expert: { digits: 7, rounds: 4, previewMs: 1650, inputMs: 9000, maxMistakes: 1 },
};

function randomCode(len: number): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += Math.floor(Math.random() * 10);
  }
  return out;
}

export const VaultCodesGame: React.FC<MinigameProps> = ({ difficulty, contextLabel, onComplete }) => {
  const cfg = CONFIG[difficulty];
  const startTimeRef = useRef(performance.now());
  const finishedRef = useRef(false);
  const lockedRef = useRef(false);

  const [round, setRound] = useState(0);
  const [code, setCode] = useState(() => randomCode(cfg.digits));
  const [phase, setPhase] = useState<'preview' | 'input'>('preview');
  const [typed, setTyped] = useState('');
  const [mistakes, setMistakes] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(cfg.previewMs);
  const [resultState, setResultState] = useState<'playing' | 'success' | 'fail'>('playing');

  const phaseStartRef = useRef(performance.now());
  const typedRef = useRef('');
  const roundRef = useRef(0);
  const codeRef = useRef(code);
  codeRef.current = code;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const mistakesRef = useRef(0);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const finishTimerRef = useRef<number | null>(null);
  const transitionTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
      if (transitionTimerRef.current !== null) window.clearTimeout(transitionTimerRef.current);
    };
  }, []);

  const finish = useCallback((success: boolean) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    lockedRef.current = true;
    setResultState(success ? 'success' : 'fail');
    if (success) sound.success();
    else sound.fail();
    const elapsed = performance.now() - startTimeRef.current;
    finishTimerRef.current = window.setTimeout(() => {
      onCompleteRef.current({ success, timeTakenMs: elapsed, mistakes: mistakesRef.current });
    }, 650);
  }, []);

  useEffect(() => {
    phaseStartRef.current = performance.now();
    const limit = phase === 'preview' ? cfg.previewMs : cfg.inputMs;
    setTimeLeftMs(limit);
    const interval = window.setInterval(() => {
      if (finishedRef.current || lockedRef.current) return;
      const rem = Math.max(0, limit - (performance.now() - phaseStartRef.current));
      setTimeLeftMs(rem);
      if (rem <= 0) {
        if (phase === 'preview') {
          sound.tick();
          typedRef.current = '';
          setTyped('');
          setPhase('input');
        } else {
          finish(false);
        }
      }
    }, 40);
    return () => window.clearInterval(interval);
  }, [cfg.inputMs, cfg.previewMs, finish, phase, round]);

  const pressDigit = useCallback(
    (digit: string) => {
      if (finishedRef.current || lockedRef.current || phaseRef.current !== 'input') return;
      if (typedRef.current.length >= cfg.digits) return;

      sound.click();
      const next = typedRef.current + digit;
      typedRef.current = next;
      setTyped(next);

      if (next.length === cfg.digits) {
        lockedRef.current = true;
        if (next === codeRef.current) {
          if (roundRef.current + 1 >= cfg.rounds) {
            finish(true);
          } else {
            sound.hit();
            transitionTimerRef.current = window.setTimeout(() => {
              if (finishedRef.current) return;
              const nextRound = roundRef.current + 1;
              roundRef.current = nextRound;
              const nextCode = randomCode(cfg.digits);
              codeRef.current = nextCode;
              typedRef.current = '';
              lockedRef.current = false;
              setRound(nextRound);
              setCode(nextCode);
              setTyped('');
              setPhase('preview');
            }, 200);
          }
        } else {
          sound.fail();
          const nextErr = mistakesRef.current + 1;
          mistakesRef.current = nextErr;
          setMistakes(nextErr);
          if (nextErr > cfg.maxMistakes) {
            finish(false);
          } else {
            transitionTimerRef.current = window.setTimeout(() => {
              if (finishedRef.current) return;
              typedRef.current = '';
              lockedRef.current = false;
              setTyped('');
              setPhase('preview');
            }, 260);
          }
        }
      }
    },
    [cfg.digits, cfg.maxMistakes, cfg.rounds, finish]
  );

  const pressBackspace = useCallback(() => {
    if (finishedRef.current || lockedRef.current || phaseRef.current !== 'input') return;
    const next = typedRef.current.slice(0, -1);
    typedRef.current = next;
    setTyped(next);
  }, []);

  const pressClear = useCallback(() => {
    if (finishedRef.current || lockedRef.current || phaseRef.current !== 'input') return;
    typedRef.current = '';
    setTyped('');
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        pressDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        pressBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pressBackspace, pressDigit]);

  return (
    <TerminalShell
      title="VAULT CODES // KEYPAD"
      jpTitle="金庫暗証コード解読"
      difficulty={difficulty}
      contextLabel={contextLabel}
      timeRemainingMs={timeLeftMs}
      totalTimeMs={phase === 'preview' ? cfg.previewMs : cfg.inputMs}
      statusText={
        phase === 'preview'
          ? `STAGE ${round + 1}/${cfg.rounds} — 暗証コードを記憶せよ`
          : `STAGE ${round + 1}/${cfg.rounds} — ${cfg.digits}桁のコードを入力せよ`
      }
      controlsHint="数字キー / テンキー"
      mistakes={mistakes}
      maxMistakes={cfg.maxMistakes}
      accent="#ff5252"
      resultState={resultState}
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
        <div
          style={{
            display: 'flex',
            gap: 8,
            justifyContent: 'center',
            padding: '16px 20px',
            background: '#060a10',
            border: '1px solid rgba(255, 82, 82, 0.35)',
            borderRadius: 6,
            width: '100%',
            maxWidth: 440,
          }}
        >
          {Array.from({ length: cfg.digits }).map((_, idx) => {
            const displayChar =
              phase === 'preview' ? code[idx] : typed[idx] !== undefined ? typed[idx] : '_';
            return (
              <div
                key={idx}
                className="font-mono"
                style={{
                  flex: '1 1 32px',
                  maxWidth: 44,
                  height: 50,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 26,
                  fontWeight: 800,
                  borderRadius: 4,
                  background: phase === 'preview' ? 'rgba(255, 82, 82, 0.16)' : 'rgba(255,255,255,0.04)',
                  border:
                    phase === 'preview'
                      ? '1px solid #ff5252'
                      : typed[idx] !== undefined
                      ? '1px solid #5ce67a'
                      : '1px solid rgba(255,255,255,0.12)',
                  color: phase === 'preview' ? '#ff8a80' : typed[idx] !== undefined ? '#5ce67a' : '#4a5568',
                }}
              >
                {displayChar}
              </div>
            );
          })}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(64px, 76px))',
            gap: 8,
            width: '100%',
            maxWidth: 244,
            justifyContent: 'center',
          }}
        >
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', 'DEL'].map((k) => (
            <button
              key={k}
              type="button"
              disabled={phase !== 'input' || resultState !== 'playing'}
              onClick={() => {
                if (k === 'CLR') pressClear();
                else if (k === 'DEL') pressBackspace();
                else pressDigit(k);
              }}
              className="gta-btn font-mono"
              style={{
                height: 46,
                fontSize: k.length > 1 ? 12 : 18,
                color: k === 'CLR' || k === 'DEL' ? '#f5b82e' : '#f2f5f9',
              }}
            >
              {k}
            </button>
          ))}
        </div>
      </div>
    </TerminalShell>
  );
};
