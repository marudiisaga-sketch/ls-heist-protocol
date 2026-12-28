import React, { useState } from 'react';
import { Play, RotateCcw, Terminal, Trophy, X } from 'lucide-react';
import { DIFFICULTY_LABELS, MINIGAMES } from '../../data/minigames';
import { Difficulty, MinigameId, MinigameResult, PracticeBest } from '../../types/game';
import { sound } from '../../utils/sound';
import { MinigameRunner } from '../minigames/MinigameRunner';

interface PracticeHubViewProps {
  practiceBests: Record<string, PracticeBest>;
  onRecordPractice: (minigameId: MinigameId, difficulty: Difficulty, result: MinigameResult) => void;
}

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard', 'expert'];

export const PracticeHubView: React.FC<PracticeHubViewProps> = ({ practiceBests, onRecordPractice }) => {
  const [selectedDiff, setSelectedDiff] = useState<Difficulty>('normal');
  const [activeGame, setActiveGame] = useState<{ id: MinigameId; difficulty: Difficulty; runKey: number } | null>(null);
  const [lastResult, setLastResult] = useState<MinigameResult | null>(null);

  const launch = (id: MinigameId, diff: Difficulty = selectedDiff) => {
    sound.click();
    setLastResult(null);
    setActiveGame({ id, difficulty: diff, runKey: Date.now() });
  };

  const handleComplete = (runKey: number, result: MinigameResult) => {
    if (!activeGame || activeGame.runKey !== runKey) return;
    onRecordPractice(activeGame.id, activeGame.difficulty, result);
    setLastResult(result);
  };

  return (
    <div className="page-container">
      <div
        className="gta-panel gta-grid-bg"
        style={{
          padding: '22px 26px',
          marginBottom: 22,
          borderLeft: '4px solid #00e5ff',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <div>
          <div className="font-mono" style={{ fontSize: 11, color: '#00e5ff', letterSpacing: '0.16em' }}>
            NOPIXEL / VCR HACKING SIMULATOR // PRACTICE HUB
          </div>
          <h1 className="font-display" style={{ fontSize: 42, margin: '4px 0 6px', lineHeight: 1 }}>
            HACKING TRAINING TERMINAL
          </h1>
          <p style={{ margin: 0, fontSize: 13.5, color: '#9aa7b8' }}>
            全8種類の犯罪ハッキングミニゲームを、4段階の難易度（EASY〜EXPERT）で何度でも特訓できます。
          </p>
        </div>

        {/* Global Difficulty Selector */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div className="font-mono" style={{ fontSize: 10, color: '#9aa7b8' }}>
            DIFFICULTY LEVEL
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {DIFFICULTIES.map((d) => {
              const meta = DIFFICULTY_LABELS[d];
              const isSelected = selectedDiff === d;
              return (
                <button
                  key={d}
                  className="gta-btn font-mono"
                  onClick={() => {
                    sound.click();
                    setSelectedDiff(d);
                  }}
                  style={{
                    padding: '8px 14px',
                    fontSize: 12,
                    background: isSelected ? meta.color : 'rgba(255,255,255,0.05)',
                    color: isSelected ? '#070b0f' : '#cbd5e1',
                    borderColor: isSelected ? meta.color : 'rgba(255,255,255,0.14)',
                  }}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Minigame Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
          gap: 16,
        }}
      >
        {MINIGAMES.map((mg) => {
          const bestKey = `${mg.id}:${selectedDiff}`;
          const best = practiceBests[bestKey];
          const diffMeta = DIFFICULTY_LABELS[selectedDiff];

          return (
            <div
              key={mg.id}
              className="gta-board-card"
              style={{ ['--card-accent' as string]: mg.accent, display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <Terminal size={13} color={mg.accent} />
                    <span className="gta-tag" style={{ fontSize: 10, color: mg.accent, borderColor: `${mg.accent}44` }}>
                      {mg.category}
                    </span>
                  </div>
                  <div className="font-display" style={{ fontSize: 28, lineHeight: 1 }}>
                    {mg.name}
                  </div>
                  <div style={{ fontSize: 12, color: '#cbd5e1', fontWeight: 600, marginTop: 2 }}>{mg.jpName}</div>
                </div>
              </div>

              <p style={{ margin: 0, fontSize: 12.5, color: '#9aa7b8', lineHeight: 1.5 }}>{mg.description}</p>

              <div
                className="font-mono"
                style={{
                  padding: '8px 10px',
                  borderRadius: 4,
                  background: 'rgba(0,0,0,0.32)',
                  border: `1px solid ${diffMeta.color}33`,
                  fontSize: 11,
                }}
              >
                <div style={{ color: diffMeta.color, fontWeight: 700, marginBottom: 2 }}>
                  [{diffMeta.label}] {mg.difficultySummary[selectedDiff]}
                </div>
                <div style={{ color: '#657487' }}>操作: {mg.controls}</div>
              </div>

              <div
                style={{
                  marginTop: 'auto',
                  paddingTop: 10,
                  borderTop: '1px solid rgba(255,255,255,0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div className="font-mono" style={{ fontSize: 11, color: best ? '#5ce67a' : '#657487', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Trophy size={13} />
                  {best ? `BEST ${(best.bestTimeMs / 1000).toFixed(2)}s (${best.clears}勝)` : '未クリア'}
                </div>

                <button className="gta-btn gta-btn-cyan" onClick={() => launch(mg.id)} style={{ padding: '8px 14px' }}>
                  <Play size={14} fill="currentColor" />
                  PRACTICE
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Practice Modal */}
      {activeGame && (
        <div className="gta-modal-backdrop">
          <div style={{ width: '100%', maxWidth: 680, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: 6 }}>
                {DIFFICULTIES.map((d) => {
                  const meta = DIFFICULTY_LABELS[d];
                  const active = activeGame.difficulty === d;
                  return (
                    <button
                      key={d}
                      className="gta-btn font-mono"
                      style={{
                        padding: '5px 10px',
                        fontSize: 11,
                        background: active ? meta.color : 'rgba(17,22,30,0.9)',
                        color: active ? '#070b0f' : '#cbd5e1',
                        borderColor: active ? meta.color : 'rgba(255,255,255,0.16)',
                      }}
                      onClick={() => launch(activeGame.id, d)}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button className="gta-btn" onClick={() => launch(activeGame.id, activeGame.difficulty)}>
                  <RotateCcw size={14} />
                  RETRY
                </button>
                <button
                  className="gta-btn gta-btn-red"
                  onClick={() => {
                    setActiveGame(null);
                    setLastResult(null);
                  }}
                >
                  <X size={14} />
                  CLOSE
                </button>
              </div>
            </div>

            <MinigameRunner
              key={activeGame.runKey}
              minigameId={activeGame.id}
              difficulty={activeGame.difficulty}
              contextLabel="PRACTICE MODE"
              onComplete={(result) => handleComplete(activeGame.runKey, result)}
            />

            {lastResult && (
              <div
                className="gta-panel font-mono"
                style={{
                  padding: '12px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderColor: lastResult.success ? '#5ce67a' : '#ff4757',
                }}
              >
                <span style={{ color: lastResult.success ? '#5ce67a' : '#ff4757', fontWeight: 700, fontSize: 13 }}>
                  {lastResult.success
                    ? `CLEAR! タイム ${(lastResult.timeTakenMs / 1000).toFixed(2)}秒 / ミス ${lastResult.mistakes}`
                    : `FAILED — タイム ${(lastResult.timeTakenMs / 1000).toFixed(2)}秒`}
                </span>
                <button className="gta-btn gta-btn-gold" onClick={() => launch(activeGame.id, activeGame.difficulty)}>
                  <RotateCcw size={14} />
                  もう一度練習する
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
