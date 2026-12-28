import React from 'react';
import { Award, CheckCircle2, RotateCcw, Send, Skull, ArrowLeft } from 'lucide-react';
import { HeistOutcome } from './HeistStageView';
import { SubmitScoreResponse, formatMoney, formatTime } from '../../utils/storage';

interface HeistResultModalProps {
  outcome: HeistOutcome;
  syncStatus: SubmitScoreResponse | null;
  onRetry: () => void;
  onBackToBoard: () => void;
}

export const HeistResultModal: React.FC<HeistResultModalProps> = ({
  outcome,
  syncStatus,
  onRetry,
  onBackToBoard,
}) => {
  const {
    passed,
    stage,
    breakdown,
    fineAmount,
    chargeName,
    clearTimeSec,
    timeRemainingSec,
    mistakes,
    lootCollected,
    lootTotal,
    reason,
  } = outcome;

  return (
    <div className="gta-modal-backdrop">
      <div
        className="gta-panel"
        style={{
          width: '100%',
          maxWidth: 560,
          overflow: 'hidden',
          borderTop: `4px solid ${passed ? '#f5b82e' : '#ff4757'}`,
        }}
      >
        {/* Dramatic GTA Banner */}
        <div
          style={{
            padding: '28px 24px 22px',
            textAlign: 'center',
            background: passed
              ? 'radial-gradient(circle at 50% 0%, rgba(245, 184, 46, 0.22), rgba(8, 11, 15, 0.95) 75%)'
              : 'radial-gradient(circle at 50% 0%, rgba(255, 71, 87, 0.25), rgba(8, 11, 15, 0.96) 75%)',
            borderBottom: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <div className="font-mono" style={{ fontSize: 12, color: '#9aa7b8', letterSpacing: '0.14em' }}>
            {stage.code} // {stage.name}
          </div>
          <div className={passed ? 'gta-gold-title' : 'gta-busted-title'} style={{ fontSize: 64, lineHeight: 1.02, marginTop: 6 }}>
            {passed ? 'HEIST PASSED' : 'BUSTED'}
          </div>
          <div style={{ fontSize: 13, color: passed ? '#5ce67a' : '#ff8a80', marginTop: 6, fontWeight: 600 }}>
            {passed ? '完全利確 — 全員無事に脱出成功！' : reason ?? '警察部隊に確保された'}
          </div>
        </div>

        {/* Details */}
        <div style={{ padding: '20px 24px 24px' }}>
          {passed ? (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#9aa7b8' }}>ミニゲーム突破報酬（扉・端末・金庫）</span>
                  <span className="font-mono" style={{ fontWeight: 700, color: '#5ce67a' }}>
                    {formatMoney(breakdown.minigameReward)}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#9aa7b8' }}>逃走成功報酬（クリア報酬）</span>
                  <span className="font-mono" style={{ fontWeight: 700 }}>
                    +{formatMoney(breakdown.escapeReward)}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#9aa7b8' }}>
                    サブ戦利品 ({lootCollected}/{lootTotal})
                  </span>
                  <span className="font-mono" style={{ fontWeight: 700, color: '#5ce67a' }}>
                    +{formatMoney(breakdown.lootReward)}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#9aa7b8' }}>スピードボーナス（残り {formatTime(timeRemainingSec)}）</span>
                  <span className="font-mono" style={{ fontWeight: 700, color: '#00e5ff' }}>
                    +{formatMoney(breakdown.timeBonus)}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#9aa7b8', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Award size={14} color="#f5b82e" />
                    ノーミス・ゴーストボーナス
                  </span>
                  <span className="font-mono" style={{ fontWeight: 700, color: '#f5b82e' }}>
                    +{formatMoney(breakdown.ghostBonus)}
                  </span>
                </div>
              </div>

              <div
                style={{
                  marginTop: 16,
                  paddingTop: 14,
                  borderTop: '1px solid rgba(255,255,255,0.12)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                }}
              >
                <span className="font-display" style={{ fontSize: 24, color: '#f2f5f9' }}>
                  TOTAL PAYOUT
                </span>
                <span className="gta-cash" style={{ fontSize: 42, lineHeight: 1 }}>
                  {formatMoney(breakdown.totalReward)}
                </span>
              </div>

              <div
                className="font-mono"
                style={{
                  marginTop: 12,
                  padding: '8px 12px',
                  borderRadius: 4,
                  background: 'rgba(255,255,255,0.04)',
                  fontSize: 11,
                  color: '#9aa7b8',
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <span>クリアタイム: {formatTime(clearTimeSec)}</span>
                <span>ミス回数: {mistakes}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: syncStatus?.webhookSent ? '#5ce67a' : '#00e5ff' }}>
                  {syncStatus?.webhookSent ? <Send size={12} /> : <CheckCircle2 size={12} />}
                  {syncStatus?.webhookSent
                    ? 'Discord 通知送信済み'
                    : syncStatus?.syncedToServer
                    ? 'ランキングサーバー同期済み'
                    : 'ローカルランキング保存済み'}
                </span>
              </div>
            </>
          ) : (
            <>
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: 4,
                  background: 'rgba(255, 71, 87, 0.1)',
                  border: '1px solid rgba(255, 71, 87, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  fontSize: 13,
                  color: '#e2e8f0',
                }}
              >
                <Skull size={26} color="#ff4757" style={{ flexShrink: 0 }} />
                <div>
                  <div className="font-mono" style={{ fontSize: 11, color: '#ff8a80', fontWeight: 700 }}>
                    CHARGE（適用罪状）: {chargeName}
                  </div>
                  <div style={{ marginTop: 4 }}>
                    LSPD に逮捕され、押収された戦利品に加えて罰金が累計報酬・ランキングから差し引かれました。
                  </div>
                </div>
              </div>

              <div
                style={{
                  marginTop: 16,
                  paddingTop: 14,
                  borderTop: '1px solid rgba(255,255,255,0.12)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                }}
              >
                <span className="font-display" style={{ fontSize: 24, color: '#ff8a80' }}>
                  ARREST FINE
                </span>
                <span className="gta-busted-title" style={{ fontSize: 42, lineHeight: 1 }}>
                  {formatMoney(-fineAmount)}
                </span>
              </div>

              <div
                className="font-mono"
                style={{
                  marginTop: 12,
                  padding: '8px 12px',
                  borderRadius: 4,
                  background: 'rgba(255,255,255,0.04)',
                  fontSize: 11,
                  color: '#9aa7b8',
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <span>難易度: {stage.difficulty.toUpperCase()}</span>
                <span>ミス回数: {mistakes}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: syncStatus?.webhookSent ? '#ff8a80' : '#f5b82e' }}>
                  {syncStatus?.webhookSent ? <Send size={12} /> : <CheckCircle2 size={12} />}
                  {syncStatus?.webhookSent
                    ? 'Discord へ逮捕速報を送信済み'
                    : syncStatus?.syncedToServer
                    ? '罰金をランキングへ反映済み'
                    : '罰金をローカルランキングへ反映済み'}
                </span>
              </div>
            </>
          )}

          <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
            <button className="gta-btn" onClick={onBackToBoard} style={{ flex: 1 }}>
              <ArrowLeft size={15} />
              計画ボードへ
            </button>
            <button className="gta-btn gta-btn-gold" onClick={onRetry} style={{ flex: 1 }}>
              <RotateCcw size={15} />
              新しい迷路で再挑戦
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
