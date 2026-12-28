import React from 'react';
import { ShieldAlert, Terminal, Timer } from 'lucide-react';
import { DIFFICULTY_LABELS } from '../../data/minigames';
import { Difficulty } from '../../types/game';

interface TerminalShellProps {
  title: string;
  jpTitle: string;
  difficulty: Difficulty;
  contextLabel?: string;
  timeRemainingMs: number;
  totalTimeMs: number;
  statusText: string;
  controlsHint: string;
  mistakes?: number;
  maxMistakes?: number;
  accent?: string;
  resultState?: 'playing' | 'success' | 'fail';
  children: React.ReactNode;
}

export const TerminalShell: React.FC<TerminalShellProps> = ({
  title,
  jpTitle,
  difficulty,
  contextLabel,
  timeRemainingMs,
  totalTimeMs,
  statusText,
  controlsHint,
  mistakes,
  maxMistakes,
  accent = '#00e5ff',
  resultState = 'playing',
  children,
}) => {
  const diffMeta = DIFFICULTY_LABELS[difficulty];
  const pct = totalTimeMs > 0 ? Math.max(0, Math.min(100, (timeRemainingMs / totalTimeMs) * 100)) : 100;
  const isDanger = pct < 25;
  const barColor =
    resultState === 'success'
      ? '#5ce67a'
      : resultState === 'fail'
      ? '#ff4757'
      : isDanger
      ? '#ff4757'
      : accent;

  return (
    <div
      className="hack-terminal"
      style={{
        width: '100%',
        maxWidth: 680,
        maxHeight: '92dvh',
        overflowY: 'auto',
        borderColor:
          resultState === 'success'
            ? '#5ce67a'
            : resultState === 'fail'
            ? '#ff4757'
            : `${accent}66`,
      }}
    >
      <div className="hack-terminal-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Terminal size={18} color={accent} />
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="font-display" style={{ fontSize: 22, letterSpacing: '0.08em', lineHeight: 1 }}>
                {title}
              </span>
              <span
                className="gta-tag"
                style={{
                  color: diffMeta.color,
                  borderColor: `${diffMeta.color}66`,
                  background: `${diffMeta.color}18`,
                }}
              >
                {diffMeta.label}
              </span>
              {contextLabel && (
                <span className="gta-tag" style={{ color: '#f5b82e', borderColor: 'rgba(245,184,46,0.4)' }}>
                  {contextLabel}
                </span>
              )}
            </div>
            <div style={{ fontSize: 11, color: '#9aa7b8', marginTop: 2 }}>{jpTitle}</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {typeof mistakes === 'number' && typeof maxMistakes === 'number' && (
            <div
              className="font-mono"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12,
                color: mistakes > 0 ? '#ff6b6b' : '#9aa7b8',
              }}
            >
              <ShieldAlert size={14} />
              ERR {mistakes}/{maxMistakes}
            </div>
          )}
          <div
            className="font-mono"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 15,
              fontWeight: 700,
              color: isDanger ? '#ff4757' : '#f2f5f9',
              minWidth: 68,
              justifyContent: 'flex-end',
            }}
          >
            <Timer size={15} color={isDanger ? '#ff4757' : accent} />
            {(Math.max(0, timeRemainingMs) / 1000).toFixed(1)}s
          </div>
        </div>
      </div>

      <div className="hack-progress-track">
        <div
          className="hack-progress-fill"
          style={{
            width: `${pct}%`,
            background: barColor,
            boxShadow: `0 0 12px ${barColor}`,
          }}
        />
      </div>

      <div style={{ padding: '18px 20px 16px', position: 'relative' }}>
        <div
          className="font-mono"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 12,
            color: resultState === 'success' ? '#5ce67a' : resultState === 'fail' ? '#ff4757' : '#b7c4d6',
            marginBottom: 14,
            padding: '6px 10px',
            background: 'rgba(255,255,255,0.03)',
            borderLeft: `3px solid ${barColor}`,
          }}
        >
          <span>{statusText}</span>
          <span style={{ color: '#7a8a9e', fontSize: 11 }}>{controlsHint}</span>
        </div>

        <div style={{ position: 'relative' }}>
          {children}

          {resultState !== 'playing' && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  resultState === 'success'
                    ? 'rgba(10, 34, 18, 0.82)'
                    : 'rgba(38, 8, 12, 0.84)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 4,
                zIndex: 10,
              }}
            >
              <div
                className={resultState === 'success' ? 'gta-cash' : 'gta-busted-title'}
                style={{ fontSize: 48, lineHeight: 1 }}
              >
                {resultState === 'success' ? 'ACCESS GRANTED' : 'SECURITY BREACH'}
              </div>
              <div className="font-mono" style={{ fontSize: 13, color: '#e2e8f0', marginTop: 8 }}>
                {resultState === 'success' ? 'システム突破完了' : 'ハッキング失敗 — アラート発信'}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
