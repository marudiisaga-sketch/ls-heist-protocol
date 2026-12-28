import React, { useEffect, useMemo, useState } from 'react';
import { Crosshair, Terminal, Trophy, Volume2, VolumeX } from 'lucide-react';
import { HeistResultModal } from './components/heist/HeistResultModal';
import { HeistOutcome, HeistStageView } from './components/heist/HeistStageView';
import { LeaderboardView } from './components/views/LeaderboardView';
import { PlanningBoardView } from './components/views/PlanningBoardView';
import { PracticeHubView } from './components/views/PracticeHubView';
import { Difficulty, MinigameId, MinigameResult, PlayerProfile, ScoreRecord, StageConfig } from './types/game';
import { sound } from './utils/sound';
import {
  SubmitScoreResponse,
  formatMoney,
  loadLocalScores,
  loadProfile,
  saveProfile,
  submitScore,
} from './utils/storage';

type Tab = 'heist' | 'practice' | 'ranking';

export const App: React.FC = () => {
  const [tab, setTab] = useState<Tab>('heist');
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [localScores, setLocalScores] = useState<ScoreRecord[]>(() => loadLocalScores());

  const [activeStage, setActiveStage] = useState<StageConfig | null>(null);
  const [stageRunId, setStageRunId] = useState(0);
  const [lastOutcome, setLastOutcome] = useState<HeistOutcome | null>(null);
  const [syncStatus, setSyncStatus] = useState<SubmitScoreResponse | null>(null);

  useEffect(() => {
    sound.enabled = profile.soundEnabled;
    saveProfile(profile);
  }, [profile]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab, activeStage]);

  const bestByStage = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of localScores) {
      if (s.passed === false || s.totalReward <= 0) continue;
      map[s.stageId] = Math.max(map[s.stageId] ?? 0, s.totalReward);
    }
    return map;
  }, [localScores]);

  const updateProfile = (patch: Partial<PlayerProfile>) => {
    setProfile((prev) => ({ ...prev, ...patch }));
  };

  const startStage = (stage: StageConfig) => {
    sound.click();
    setLastOutcome(null);
    setSyncStatus(null);
    setActiveStage(stage);
    setStageRunId((n) => n + 1);
  };

  const handleHeistFinish = async (outcome: HeistOutcome) => {
    setLastOutcome(outcome);
    const deltaCash = outcome.passed ? outcome.breakdown.totalReward : -outcome.fineAmount;

    setProfile((prev) => ({
      ...prev,
      heistsAttempted: prev.heistsAttempted + 1,
      heistsCleared: prev.heistsCleared + (outcome.passed ? 1 : 0),
      totalCash: prev.totalCash + deltaCash,
    }));

    const record: ScoreRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      playerName: profile.playerName,
      gangTag: profile.gangTag,
      stageId: outcome.stage.id,
      stageName: outcome.stage.name,
      difficulty: outcome.stage.difficulty,
      passed: outcome.passed,
      fineAmount: outcome.fineAmount,
      chargeName: outcome.chargeName,
      totalReward: deltaCash,
      breakdown: outcome.breakdown,
      clearTimeSec: outcome.clearTimeSec,
      timeRemainingSec: outcome.timeRemainingSec,
      mistakes: outcome.mistakes,
      lootCollected: outcome.lootCollected,
      lootTotal: outcome.lootTotal,
      createdAt: new Date().toISOString(),
    };
    const sync = await submitScore(record, profile.webhookUrl);
    setSyncStatus(sync);
    setLocalScores(loadLocalScores());
  };

  const handleRecordPractice = (minigameId: MinigameId, difficulty: Difficulty, result: MinigameResult) => {
    if (!result.success) return;
    const key = `${minigameId}:${difficulty}`;
    setProfile((prev) => {
      const curr = prev.practiceBests[key];
      const nextBest = curr
        ? { bestTimeMs: Math.min(curr.bestTimeMs, result.timeTakenMs), clears: curr.clears + 1 }
        : { bestTimeMs: result.timeTakenMs, clears: 1 };
      return {
        ...prev,
        practiceBests: {
          ...prev.practiceBests,
          [key]: nextBest,
        },
      };
    });
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* GTA Top HUD Bar (hidden during active heist so gameplay stays 100% locked fullscreen) */}
      {!activeStage && (
        <header className="gta-topbar">
        <div
          className="gta-logo"
          onClick={() => {
            sound.click();
            setActiveStage(null);
            setLastOutcome(null);
            setTab('heist');
          }}
        >
          <div className="gta-logo-badge">LS</div>
          <div>
            <div className="font-display" style={{ fontSize: 26, lineHeight: 1, letterSpacing: '0.08em' }}>
              HEIST PROTOCOL
            </div>
            <div className="font-mono" style={{ fontSize: 10, color: '#9aa7b8', letterSpacing: '0.1em' }}>
              VCR / NOPIXEL CRIMINAL OPS
            </div>
          </div>
        </div>

        <nav className="gta-nav">
          <button
            className={`gta-nav-btn ${tab === 'heist' && !activeStage ? 'active' : ''}`}
            onClick={() => {
              sound.click();
              setActiveStage(null);
              setLastOutcome(null);
              setTab('heist');
            }}
          >
            <Crosshair size={15} />
            HEIST BOARD
          </button>
          <button
            className={`gta-nav-btn ${tab === 'practice' && !activeStage ? 'active' : ''}`}
            onClick={() => {
              sound.click();
              setActiveStage(null);
              setLastOutcome(null);
              setTab('practice');
            }}
          >
            <Terminal size={15} />
            PRACTICE HUB
          </button>
          <button
            className={`gta-nav-btn ${tab === 'ranking' && !activeStage ? 'active' : ''}`}
            onClick={() => {
              sound.click();
              setActiveStage(null);
              setLastOutcome(null);
              setTab('ranking');
            }}
          >
            <Trophy size={15} />
            RANKING & DISCORD
          </button>
        </nav>

        <div className="gta-hud-right">
          <div style={{ textAlign: 'right' }}>
            <div className="font-mono" style={{ fontSize: 10, color: '#9aa7b8' }}>
              {profile.gangTag ? `[${profile.gangTag}] ` : ''}
              {profile.playerName}
            </div>
            <div className={profile.totalCash < 0 ? 'gta-busted-title' : 'gta-cash'} style={{ fontSize: 26, lineHeight: 1 }}>
              {formatMoney(profile.totalCash)}
            </div>
          </div>

          <button
            className="gta-btn"
            style={{ padding: '8px 10px' }}
            onClick={() => updateProfile({ soundEnabled: !profile.soundEnabled })}
            title={profile.soundEnabled ? 'サウンドON' : 'サウンドOFF'}
          >
            {profile.soundEnabled ? <Volume2 size={16} color="#5ce67a" /> : <VolumeX size={16} color="#ff4757" />}
          </button>
        </div>
      </header>
      )}

      {/* Main Content */}
      <main style={{ flex: 1 }}>
        {activeStage ? (
          <HeistStageView
            key={`${activeStage.id}-${stageRunId}`}
            stage={activeStage}
            onExit={() => {
              sound.click();
              setActiveStage(null);
              setLastOutcome(null);
            }}
            onFinish={handleHeistFinish}
          />
        ) : tab === 'heist' ? (
          <PlanningBoardView onStartStage={startStage} bestByStage={bestByStage} />
        ) : tab === 'practice' ? (
          <PracticeHubView practiceBests={profile.practiceBests} onRecordPractice={handleRecordPractice} />
        ) : (
          <LeaderboardView profile={profile} onUpdateProfile={updateProfile} />
        )}
      </main>

      {/* Result Modal */}
      {lastOutcome && activeStage && (
        <HeistResultModal
          outcome={lastOutcome}
          syncStatus={syncStatus}
          onRetry={() => startStage(activeStage)}
          onBackToBoard={() => {
            sound.click();
            setActiveStage(null);
            setLastOutcome(null);
          }}
        />
      )}
    </div>
  );
};

export default App;
