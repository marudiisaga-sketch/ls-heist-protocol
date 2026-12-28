import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Difficulty, MinigameProps } from '../../types/game';
import { sound } from '../../utils/sound';
import { TerminalShell } from './TerminalShell';

interface FleecaConfig {
  cards: number;
  rounds: number;
  orderMs: number;
  answerMs: number;
}

const CONFIG: Record<Difficulty, FleecaConfig> = {
  easy: { cards: 4, rounds: 1, orderMs: 3200, answerMs: 14000 },
  normal: { cards: 4, rounds: 2, orderMs: 2800, answerMs: 11000 },
  hard: { cards: 5, rounds: 2, orderMs: 2600, answerMs: 9500 },
  expert: { cards: 5, rounds: 3, orderMs: 2400, answerMs: 8500 },
};

const COLOR_DEFS = [
  { name: 'red', label: 'RED', hex: '#ef4444' },
  { name: 'blue', label: 'BLUE', hex: '#3b82f6' },
  { name: 'green', label: 'GREEN', hex: '#22c55e' },
  { name: 'yellow', label: 'YELLOW', hex: '#facc15' },
  { name: 'purple', label: 'PURPLE', hex: '#a855f7' },
  { name: 'orange', label: 'ORANGE', hex: '#f97316' },
] as const;

type ColorName = (typeof COLOR_DEFS)[number]['name'];
const SHAPES = ['square', 'triangle', 'circle', 'rectangle'] as const;
type ShapeName = (typeof SHAPES)[number];

interface CardData {
  orderNumber: number; // 1..N shown in phase 1
  bgColor: ColorName;
  shape: ShapeName;
  shapeColor: ColorName;
  colorText: ColorName;
  textColor: ColorName;
  innerNumber: number;
  numberColor: ColorName;
}

type QuestionKind =
  | 'BACKGROUND COLOR'
  | 'SHAPE'
  | 'SHAPE COLOR'
  | 'COLOR TEXT'
  | 'TEXT COLOR'
  | 'NUMBER COLOR';

interface QuestionItem {
  targetOrder: number;
  kind: QuestionKind;
  answer: string;
  options: string[];
}

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickDifferentColor(avoid: ColorName): ColorName {
  const pool = COLOR_DEFS.filter((c) => c.name !== avoid);
  return pickRandom(pool).name;
}

function getColorHex(name: ColorName): string {
  return COLOR_DEFS.find((c) => c.name === name)?.hex ?? '#ffffff';
}

function generateRound(cardCount: number): { cards: CardData[]; questions: [QuestionItem, QuestionItem] } {
  const orders = Array.from({ length: cardCount }, (_, i) => i + 1);
  for (let i = orders.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [orders[i], orders[j]] = [orders[j], orders[i]];
  }

  const cards: CardData[] = orders.map((orderNumber) => {
    const bgColor = pickRandom(COLOR_DEFS).name;
    const shapeColor = pickDifferentColor(bgColor);
    const textColor = pickDifferentColor(shapeColor);
    const numberColor = pickDifferentColor(shapeColor);
    return {
      orderNumber,
      bgColor,
      shape: pickRandom(SHAPES),
      shapeColor,
      colorText: pickRandom(COLOR_DEFS).name,
      textColor,
      innerNumber: Math.floor(Math.random() * cardCount) + 1,
      numberColor,
    };
  });

  const kinds: QuestionKind[] = [
    'BACKGROUND COLOR',
    'SHAPE',
    'SHAPE COLOR',
    'COLOR TEXT',
    'TEXT COLOR',
    'NUMBER COLOR',
  ];

  const chosenOrders = [...orders].sort(() => Math.random() - 0.5).slice(0, 2);
  const questions = chosenOrders.map((ord) => {
    const card = cards.find((c) => c.orderNumber === ord)!;
    const kind = pickRandom(kinds);
    let answer = '';
    let options: string[] = [];
    if (kind === 'SHAPE') {
      answer = card.shape;
      options = [...SHAPES];
    } else {
      options = COLOR_DEFS.map((c) => c.name);
      if (kind === 'BACKGROUND COLOR') answer = card.bgColor;
      else if (kind === 'SHAPE COLOR') answer = card.shapeColor;
      else if (kind === 'COLOR TEXT') answer = card.colorText;
      else if (kind === 'TEXT COLOR') answer = card.textColor;
      else answer = card.numberColor;
    }
    return { targetOrder: ord, kind, answer, options };
  }) as [QuestionItem, QuestionItem];

  return { cards, questions };
}

const ShapeSvg: React.FC<{ shape: ShapeName; fill: string }> = ({ shape, fill }) => {
  if (shape === 'circle') {
    return (
      <svg width="78" height="78" viewBox="0 0 80 80">
        <circle cx="40" cy="40" r="32" fill={fill} stroke="rgba(0,0,0,0.45)" strokeWidth="3" />
      </svg>
    );
  }
  if (shape === 'triangle') {
    return (
      <svg width="78" height="78" viewBox="0 0 80 80">
        <polygon points="40,8 74,70 6,70" fill={fill} stroke="rgba(0,0,0,0.45)" strokeWidth="3" />
      </svg>
    );
  }
  if (shape === 'rectangle') {
    return (
      <svg width="86" height="62" viewBox="0 0 90 60">
        <rect x="4" y="10" width="82" height="40" rx="3" fill={fill} stroke="rgba(0,0,0,0.45)" strokeWidth="3" />
      </svg>
    );
  }
  return (
    <svg width="76" height="76" viewBox="0 0 80 80">
      <rect x="10" y="10" width="60" height="60" rx="3" fill={fill} stroke="rgba(0,0,0,0.45)" strokeWidth="3" />
    </svg>
  );
};

export const FleecaHackGame: React.FC<MinigameProps> = ({ difficulty, contextLabel, onComplete }) => {
  const cfg = CONFIG[difficulty];
  const startTimeRef = useRef(performance.now());
  const finishedRef = useRef(false);

  const [roundIndex, setRoundIndex] = useState(0);
  const [roundData, setRoundData] = useState(() => generateRound(cfg.cards));
  const [phase, setPhase] = useState<'order' | 'question'>('order');
  const [selectedA, setSelectedA] = useState<string>('');
  const [selectedB, setSelectedB] = useState<string>('');
  const [typedInput, setTypedInput] = useState('');
  const [timeLeftMs, setTimeLeftMs] = useState(cfg.orderMs);
  const [resultState, setResultState] = useState<'playing' | 'success' | 'fail'>('playing');

  const phaseStartRef = useRef(performance.now());
  const inputRef = useRef<HTMLInputElement | null>(null);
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
      onCompleteRef.current({ success, timeTakenMs: elapsed, mistakes: success ? 0 : 1 });
    }, 750);
  }, []);

  useEffect(() => {
    phaseStartRef.current = performance.now();
    const limit = phase === 'order' ? cfg.orderMs : cfg.answerMs;
    setTimeLeftMs(limit);
    if (phase === 'question') {
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
    const interval = window.setInterval(() => {
      if (finishedRef.current) return;
      const elapsed = performance.now() - phaseStartRef.current;
      const rem = Math.max(0, limit - elapsed);
      setTimeLeftMs(rem);
      if (rem <= 0) {
        if (phase === 'order') {
          sound.tick();
          setPhase('question');
        } else {
          finish(false);
        }
      }
    }, 40);
    return () => window.clearInterval(interval);
  }, [cfg.answerMs, cfg.orderMs, finish, phase, roundIndex]);

  const validateAnswers = useCallback(
    (ansA: string, ansB: string) => {
      if (finishedRef.current) return;
      const expectedA = roundData.questions[0].answer.toLowerCase();
      const expectedB = roundData.questions[1].answer.toLowerCase();
      if (ansA.trim().toLowerCase() === expectedA && ansB.trim().toLowerCase() === expectedB) {
        if (roundIndex + 1 >= cfg.rounds) {
          finish(true);
        } else {
          sound.hit();
          setRoundIndex((r) => r + 1);
          setRoundData(generateRound(cfg.cards));
          setSelectedA('');
          setSelectedB('');
          setTypedInput('');
          setPhase('order');
        }
      } else {
        finish(false);
      }
    },
    [cfg.cards, cfg.rounds, finish, roundData.questions, roundIndex]
  );

  const handleSelectA = (val: string) => {
    sound.click();
    setSelectedA(val);
    if (selectedB) {
      validateAnswers(val, selectedB);
    }
  };

  const handleSelectB = (val: string) => {
    sound.click();
    setSelectedB(val);
    if (selectedA) {
      validateAnswers(selectedA, val);
    }
  };

  const handleTypedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parts = typedInput.trim().split(/\s+/);
    if (parts.length < 2) return;
    validateAnswers(parts[0], parts[1]);
  };

  const [qA, qB] = roundData.questions;

  return (
    <TerminalShell
      title="FLEECA // DECRYPTION"
      jpTitle="複合属性ハッキング（NoPixel式）"
      difficulty={difficulty}
      contextLabel={contextLabel}
      timeRemainingMs={timeLeftMs}
      totalTimeMs={phase === 'order' ? cfg.orderMs : cfg.answerMs}
      statusText={
        phase === 'order'
          ? `ROUND ${roundIndex + 1}/${cfg.rounds} — 各パネルの番号（1〜${cfg.cards}）の位置を暗記せよ！`
          : `ROUND ${roundIndex + 1}/${cfg.rounds} — 指定番号の2属性を回答せよ`
      }
      controlsHint="ボタン選択 または 英語2語+ENTER"
      accent="#00e5ff"
      resultState={resultState}
    >
      {/* Cards Row */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${cfg.cards}, minmax(0, 1fr))`,
          gap: 10,
          marginBottom: 16,
        }}
      >
        {roundData.cards.map((card, idx) => (
          <div
            key={idx}
            style={{
              height: 144,
              borderRadius: 5,
              border: '1px solid rgba(255,255,255,0.2)',
              background: phase === 'order' ? '#121b26' : getColorHex(card.bgColor),
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
              overflow: 'hidden',
              boxShadow: 'inset 0 0 18px rgba(0,0,0,0.4)',
            }}
          >
            {phase === 'order' ? (
              <span className="font-display" style={{ fontSize: 64, color: '#00e5ff', lineHeight: 1 }}>
                {card.orderNumber}
              </span>
            ) : (
              <>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <ShapeSvg shape={card.shape} fill={getColorHex(card.shapeColor)} />
                  <span
                    className="font-display"
                    style={{
                      position: 'absolute',
                      fontSize: 34,
                      color: getColorHex(card.numberColor),
                      textShadow: '0 2px 4px rgba(0,0,0,0.9)',
                    }}
                  >
                    {card.innerNumber}
                  </span>
                </div>
                <div
                  className="font-mono"
                  style={{
                    marginTop: 6,
                    fontSize: 13,
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    color: getColorHex(card.textColor),
                    background: 'rgba(0,0,0,0.62)',
                    padding: '2px 7px',
                    borderRadius: 3,
                    letterSpacing: '0.06em',
                  }}
                >
                  {card.colorText}
                </div>
              </>
            )}
          </div>
        ))}
      </div>

      {/* Answer Interface */}
      {phase === 'question' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 12,
            }}
          >
            {/* Question A */}
            <div
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(0,229,255,0.28)',
                borderRadius: 4,
                padding: 10,
              }}
            >
              <div className="font-mono" style={{ fontSize: 12, color: '#00e5ff', fontWeight: 700, marginBottom: 8 }}>
                ① [{qA.targetOrder}番] {qA.kind}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {qA.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSelectA(opt)}
                    className="gta-btn"
                    style={{
                      padding: '6px 10px',
                      fontSize: 11,
                      textTransform: 'uppercase',
                      background: selectedA === opt ? '#00e5ff' : 'rgba(255,255,255,0.06)',
                      color: selectedA === opt ? '#041217' : '#f2f5f9',
                      borderColor: selectedA === opt ? '#00e5ff' : 'rgba(255,255,255,0.16)',
                    }}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            {/* Question B */}
            <div
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(245,184,46,0.28)',
                borderRadius: 4,
                padding: 10,
              }}
            >
              <div className="font-mono" style={{ fontSize: 12, color: '#f5b82e', fontWeight: 700, marginBottom: 8 }}>
                ② [{qB.targetOrder}番] {qB.kind}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {qB.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSelectB(opt)}
                    className="gta-btn"
                    style={{
                      padding: '6px 10px',
                      fontSize: 11,
                      textTransform: 'uppercase',
                      background: selectedB === opt ? '#f5b82e' : 'rgba(255,255,255,0.06)',
                      color: selectedB === opt ? '#080b0f' : '#f2f5f9',
                      borderColor: selectedB === opt ? '#f5b82e' : 'rgba(255,255,255,0.16)',
                    }}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <form onSubmit={handleTypedSubmit} style={{ display: 'flex', gap: 8 }}>
            <input
              ref={inputRef}
              className="gta-input"
              value={typedInput}
              onChange={(e) => setTypedInput(e.target.value)}
              placeholder="キーボード派はこちら: 例) blue triangle + ENTER"
            />
            <button type="submit" className="gta-btn gta-btn-cyan" style={{ whiteSpace: 'nowrap' }}>
              SUBMIT
            </button>
          </form>
        </div>
      ) : (
        <div
          className="font-mono"
          style={{
            textAlign: 'center',
            padding: '22px 12px',
            color: '#9aa7b8',
            fontSize: 13,
            background: 'rgba(0, 229, 255, 0.05)',
            border: '1px dashed rgba(0, 229, 255, 0.3)',
            borderRadius: 4,
          }}
        >
          番号の並びを記憶してください... 間もなく属性パネルが表示されます
        </div>
      )}
    </TerminalShell>
  );
};
