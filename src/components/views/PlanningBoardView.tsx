import React from 'react';
import { Clock, MapPin, Play, Shield, Star, UserX, Vault, Video } from 'lucide-react';
import { DIFFICULTY_LABELS, MINIGAME_MAP } from '../../data/minigames';
import { STAGES } from '../../data/stages';
import { StageConfig } from '../../types/game';
import { formatMoney, formatTime } from '../../utils/storage';
import { StageBannerArt } from './StageBannerArt';

interface PlanningBoardViewProps {
  onStartStage: (stage: StageConfig) => void;
  bestByStage: Record<string, number>;
}

export const PlanningBoardView: React.FC<PlanningBoardViewProps> = ({ onStartStage, bestByStage }) => {
  return (
    <div className="page-container">
      {/* Hero Banner */}
      <div
        className="gta-panel gta-grid-bg"
        style={{
          padding: '24px 28px',
          marginBottom: 24,
          borderLeft: '4px solid #f5b82e',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <div>
          <div className="font-mono" style={{ fontSize: 11, color: '#f5b82e', letterSpacing: '0.16em' }}>
            LOS SANTOS UNDERGROUND // HEIST PLANNING BOARD
          </div>
          <h1 className="font-display" style={{ fontSize: 44, margin: '4px 0 6px', lineHeight: 1 }}>
            SELECT YOUR TARGET
          </h1>
          <p style={{ margin: 0, fontSize: 14, color: '#9aa7b8', maxWidth: 680 }}>
            毎回ランダムに生成される迷路施設へ潜入し、ロック扉やセキュリティ端末のハッキングを突破して最奥の金庫を奪取せよ。
            制限時間内に脱出できれば高額報酬を利確し、Discord ランキングへ記録できます。
          </p>
        </div>

        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <div className="gta-panel" style={{ padding: '10px 16px', minWidth: 145 }}>
            <div className="font-mono" style={{ fontSize: 10, color: '#9aa7b8' }}>
              AVAILABLE JOBS
            </div>
            <div className="font-display" style={{ fontSize: 30, color: '#00e5ff', lineHeight: 1.1 }}>
              {STAGES.length} STAGES
            </div>
          </div>
          <div className="gta-panel" style={{ padding: '10px 16px', minWidth: 165 }}>
            <div className="font-mono" style={{ fontSize: 10, color: '#9aa7b8' }}>
              MAX SINGLE PAYOUT
            </div>
            <div className="gta-cash" style={{ fontSize: 30, lineHeight: 1.1 }}>
              $12M+
            </div>
          </div>
        </div>
      </div>

      {/* Stage Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(370px, 1fr))',
          gap: 18,
        }}
      >
        {STAGES.map((stage) => {
          const diff = DIFFICULTY_LABELS[stage.difficulty];
          const maxHackReward =
            stage.doorHackReward * stage.doorCount +
            stage.terminalHackReward * stage.terminalCount +
            stage.vaultHackReward;
          const personalBest = bestByStage[stage.id];
          const uniqueGames = Array.from(
            new Set([...stage.doorMinigames, ...stage.terminalMinigames, stage.vaultMinigame])
          );

          return (
            <div
              key={stage.id}
              className="gta-board-card"
              style={{ ['--card-accent' as string]: stage.accent, display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              {/* Stage Location Banner Artwork */}
              <StageBannerArt stageId={stage.id} accent={stage.accent} />

              {/* Top Row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' }}>
                    <span className="gta-tag" style={{ color: stage.accent, borderColor: `${stage.accent}66`, whiteSpace: 'nowrap' }}>
                      {stage.code}
                    </span>
                    <span
                      className="gta-tag"
                      style={{ color: diff.color, borderColor: `${diff.color}55`, background: `${diff.color}14`, whiteSpace: 'nowrap' }}
                    >
                      {diff.label} / {diff.jp}
                    </span>
                    <span className="gta-tag" style={{ whiteSpace: 'nowrap' }}>
                      {stage.tier}
                    </span>
                  </div>
                  <div className="font-display" style={{ fontSize: 30, lineHeight: 1.05 }}>
                    {stage.name}
                  </div>
                  <div style={{ fontSize: 13, color: '#cbd5e1', fontWeight: 600 }}>{stage.jpName}</div>
                </div>

                {/* Wanted Stars */}
                <div style={{ textAlign: 'right' }}>
                  <div className="wanted-stars">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        size={14}
                        fill={i < stage.wantedStars ? '#ffffff' : 'none'}
                        color={i < stage.wantedStars ? '#ffffff' : 'rgba(255,255,255,0.2)'}
                      />
                    ))}
                  </div>
                  <div className="font-mono" style={{ fontSize: 10, color: '#657487', marginTop: 4, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 3 }}>
                    <MapPin size={10} />
                    {stage.location}
                  </div>
                </div>
              </div>

              <p style={{ margin: 0, fontSize: 12.5, color: '#9aa7b8', lineHeight: 1.55 }}>{stage.briefing}</p>

              {/* Spec Strip */}
              <div
                className="font-mono"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: 8,
                  padding: '10px 12px',
                  background: 'rgba(0,0,0,0.32)',
                  borderRadius: 4,
                  fontSize: 11,
                }}
              >
                <div>
                  <div style={{ color: '#657487', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Clock size={11} /> 制限時間
                  </div>
                  <div style={{ color: '#f2f5f9', fontWeight: 700, marginTop: 2 }}>{formatTime(stage.timeLimitSec)}</div>
                </div>
                <div>
                  <div style={{ color: '#657487', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <UserX size={11} /> 警備員
                  </div>
                  <div style={{ color: '#ff6b6b', fontWeight: 700, marginTop: 2 }}>
                    {stage.guardCount}名{stage.cameraCount > 0 ? ` / カメラ${stage.cameraCount}` : ''}
                  </div>
                </div>
                <div>
                  <div style={{ color: '#657487', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Video size={11} /> 迷路 / カメラ
                  </div>
                  <div style={{ color: '#f2f5f9', fontWeight: 700, marginTop: 2 }}>
                    {stage.mazeSize}x{stage.mazeSize} / 扉{stage.doorCount}
                  </div>
                </div>
              </div>

              {/* Minigame Chips */}
              <div>
                <div className="font-mono" style={{ fontSize: 10, color: '#657487', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Shield size={11} />
                  REQUIRED HACKING PROTOCOLS（金庫: {MINIGAME_MAP[stage.vaultMinigame].name}）
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {uniqueGames.map((gid) => {
                    const mg = MINIGAME_MAP[gid];
                    const isVault = gid === stage.vaultMinigame;
                    return (
                      <span
                        key={gid}
                        className="gta-tag"
                        style={{
                          fontSize: 10,
                          color: isVault ? '#f5b82e' : mg.accent,
                          borderColor: isVault ? 'rgba(245,184,46,0.55)' : `${mg.accent}44`,
                          background: isVault ? 'rgba(245,184,46,0.12)' : 'rgba(255,255,255,0.04)',
                        }}
                      >
                        {isVault && <Vault size={10} />}
                        {mg.name}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Reward + Launch */}
              <div
                style={{
                  marginTop: 'auto',
                  paddingTop: 12,
                  borderTop: '1px solid rgba(255,255,255,0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div>
                  <div className="font-mono" style={{ fontSize: 10, color: '#657487' }}>
                    MAX HACK REWARD / 逃走報酬 {formatMoney(stage.escapeReward)}
                  </div>
                  <div className="gta-cash" style={{ fontSize: 28, lineHeight: 1 }}>
                    {formatMoney(maxHackReward)}
                  </div>
                  <div className="font-mono" style={{ fontSize: 10.5, color: '#ff6b6b', marginTop: 3 }}>
                    逮捕罰金: {formatMoney(-stage.fineAmount)}（{stage.chargeName}）
                  </div>
                  {personalBest ? (
                    <div className="font-mono" style={{ fontSize: 10, color: '#f5b82e', marginTop: 2 }}>
                      BEST: {formatMoney(personalBest)}
                    </div>
                  ) : null}
                </div>

                <button className="gta-btn gta-btn-gold" onClick={() => onStartStage(stage)} style={{ padding: '11px 18px' }}>
                  <Play size={15} fill="currentColor" />
                  START HEIST
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
