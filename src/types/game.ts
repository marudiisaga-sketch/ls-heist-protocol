export type Difficulty = 'easy' | 'normal' | 'hard' | 'expert';

export type MinigameId =
  | 'lockpick'
  | 'thermite'
  | 'fleeca'
  | 'untangle'
  | 'var'
  | 'generators'
  | 'lightsout'
  | 'vaultcodes';

export interface MinigameMeta {
  id: MinigameId;
  name: string;
  jpName: string;
  category: 'BYPASS' | 'MEMORY' | 'PUZZLE' | 'TIMING';
  description: string;
  controls: string;
  accent: string;
  difficultySummary: Record<Difficulty, string>;
}

export interface MinigameResult {
  success: boolean;
  timeTakenMs: number;
  mistakes: number;
}

export interface MinigameProps {
  difficulty: Difficulty;
  contextLabel?: string;
  onComplete: (result: MinigameResult) => void;
}

export interface StageConfig {
  id: string;
  code: string;
  name: string;
  jpName: string;
  location: string;
  tier: 'SMALL' | 'MEDIUM' | 'LARGE' | 'HEIST';
  difficulty: Difficulty;
  wantedStars: 1 | 2 | 3 | 4 | 5;
  mazeSize: number; // Odd number: 9, 11, 13, 15, 17
  timeLimitSec: number;
  escapeReward: number; // 逃走成功（クリア）報酬：少なめ
  doorHackReward: number; // ロック扉ミニゲーム報酬
  terminalHackReward: number; // 監視端末ミニゲーム報酬
  vaultHackReward: number; // 最奥金庫ミニゲーム報酬
  fineAmount: number;
  chargeName: string;
  guardCount: number;
  guardMoveMs: number;
  guardRespawnSec: number;
  cameraCount: number;
  cameraSweepMs: number;
  lootCount: number;
  lootValue: number;
  doorCount: number;
  terminalCount: number;
  doorMinigames: MinigameId[];
  terminalMinigames: MinigameId[];
  vaultMinigame: MinigameId;
  vaultDifficulty: Difficulty;
  failTimePenaltySec: number;
  maxAlerts: number;
  accent: string;
  briefing: string;
}

export interface ScoreBreakdown {
  minigameReward: number;
  escapeReward: number;
  lootReward: number;
  timeBonus: number;
  ghostBonus: number;
  totalReward: number;
}

export interface ScoreRecord {
  id: string;
  playerName: string;
  gangTag: string;
  stageId: string;
  stageName: string;
  difficulty: Difficulty;
  passed: boolean;
  fineAmount: number;
  chargeName?: string;
  totalReward: number; // positive for passed, negative for busted fine
  breakdown: ScoreBreakdown;
  clearTimeSec: number;
  timeRemainingSec: number;
  mistakes: number;
  lootCollected: number;
  lootTotal: number;
  createdAt: string;
}

export interface PracticeBest {
  bestTimeMs: number;
  clears: number;
}

export interface PlayerProfile {
  playerName: string;
  gangTag: string;
  totalCash: number;
  heistsCleared: number;
  heistsAttempted: number;
  soundEnabled: boolean;
  webhookUrl: string;
  practiceBests: Record<string, PracticeBest>; // key: `${minigameId}:${difficulty}`
}

export interface LeaderboardEntry {
  playerName: string;
  gangTag: string;
  totalCash: number;
  bestSingleHeist: number;
  heistsCleared: number;
  heistsFailed: number;
  lastActive: string;
}
