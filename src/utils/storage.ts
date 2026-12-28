import { LeaderboardEntry, PlayerProfile, ScoreRecord } from '../types/game';

const PROFILE_KEY = 'ls_heist_profile_v1';
const SCORES_KEY = 'ls_heist_scores_v1';

export const DEFAULT_PROFILE: PlayerProfile = {
  playerName: 'AGENT_01',
  gangTag: 'LS',
  totalCash: 0,
  heistsCleared: 0,
  heistsAttempted: 0,
  soundEnabled: true,
  webhookUrl: '',
  practiceBests: {},
};

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE };
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      practiceBests: parsed.practiceBests ?? {},
    };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore quota error
  }
}

export function loadLocalScores(): ScoreRecord[] {
  try {
    const raw = localStorage.getItem(SCORES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ScoreRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalScore(record: ScoreRecord): ScoreRecord[] {
  const existing = loadLocalScores();
  const next = [record, ...existing].slice(0, 200);
  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function buildLeaderboard(scores: ScoreRecord[]): LeaderboardEntry[] {
  const map = new Map<string, LeaderboardEntry>();
  for (const s of scores) {
    const key = s.playerName.trim().toLowerCase();
    const isPassed = s.passed !== false && s.totalReward >= 0;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, {
        playerName: s.playerName,
        gangTag: s.gangTag,
        totalCash: s.totalReward,
        bestSingleHeist: isPassed ? s.totalReward : 0,
        heistsCleared: isPassed ? 1 : 0,
        heistsFailed: isPassed ? 0 : 1,
        lastActive: s.createdAt,
      });
    } else {
      prev.totalCash += s.totalReward;
      if (isPassed) {
        prev.bestSingleHeist = Math.max(prev.bestSingleHeist, s.totalReward);
        prev.heistsCleared += 1;
      } else {
        prev.heistsFailed += 1;
      }
      if (s.createdAt > prev.lastActive) {
        prev.lastActive = s.createdAt;
        prev.gangTag = s.gangTag;
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => b.totalCash - a.totalCash);
}

export function formatMoney(amount: number): string {
  const rounded = Math.trunc(amount);
  if (rounded < 0) {
    return '-$' + Math.abs(rounded).toLocaleString('en-US');
  }
  return '$' + rounded.toLocaleString('en-US');
}

export function formatTime(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export interface SubmitScoreResponse {
  syncedToServer: boolean;
  webhookSent: boolean;
  serverError?: string;
}

export async function submitScore(
  record: ScoreRecord,
  clientWebhookUrl?: string
): Promise<SubmitScoreResponse> {
  saveLocalScore(record);

  let syncedToServer = false;
  let webhookSent = false;
  let serverError: string | undefined;

  try {
    const res = await fetch('/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    });
    if (res.ok) {
      const data = (await res.json()) as { webhookSent?: boolean };
      syncedToServer = true;
      webhookSent = Boolean(data.webhookSent);
    }
  } catch {
    serverError = 'APIサーバー未起動のためローカル保存しました';
  }

  // Fallback direct client Webhook if server did not send one and user configured a Webhook URL
  if (!webhookSent && clientWebhookUrl && clientWebhookUrl.startsWith('https://discord.com/api/webhooks/')) {
    try {
      const displayName = record.gangTag
        ? `[${record.gangTag}] **${record.playerName}**`
        : `**${record.playerName}**`;

      const embed =
        record.passed === false
          ? {
              title: `🚔 BUSTED — ${record.stageName} で逮捕`,
              description: `${displayName} が LSPD に確保され、罰金が科されました。`,
              color: 0xff4757,
              fields: [
                { name: 'CHARGE（罪状）', value: record.chargeName || '重罪強盗未遂', inline: true },
                { name: 'FINE（罰金）', value: `**${formatMoney(record.totalReward)}**`, inline: true },
                { name: 'DIFFICULTY', value: record.difficulty.toUpperCase(), inline: true },
              ],
              footer: { text: `LS HEIST PROTOCOL • Mistakes: ${record.mistakes}` },
              timestamp: record.createdAt,
            }
          : {
              title: `💰 HEIST PASSED — ${record.stageName}`,
              color: 0x5ce67a,
              fields: [
                { name: 'CRIMINAL', value: displayName, inline: true },
                { name: 'REWARD', value: `**${formatMoney(record.totalReward)}**`, inline: true },
                { name: 'CLEAR TIME', value: `${formatTime(record.clearTimeSec)}`, inline: true },
                {
                  name: 'BREAKDOWN',
                  value: `ミニゲーム報酬: ${formatMoney(record.breakdown.minigameReward)} / 逃走報酬: ${formatMoney(record.breakdown.escapeReward)}\nサブ回収: ${formatMoney(record.breakdown.lootReward)} / 時間ボーナス: ${formatMoney(record.breakdown.timeBonus)} / ゴースト: ${formatMoney(record.breakdown.ghostBonus)}`,
                  inline: false,
                },
              ],
              footer: {
                text: `LS HEIST PROTOCOL • Difficulty: ${record.difficulty.toUpperCase()} • Mistakes: ${record.mistakes}`,
              },
              timestamp: record.createdAt,
            };
      const whRes = await fetch(clientWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ embeds: [embed] }),
      });
      if (whRes.ok) {
        webhookSent = true;
      }
    } catch {
      // ignore webhook CORS or network failure
    }
  }

  return { syncedToServer, webhookSent, serverError };
}

export async function fetchServerLeaderboard(): Promise<{
  online: boolean;
  scores: ScoreRecord[];
  leaderboard: LeaderboardEntry[];
}> {
  try {
    const res = await fetch('/api/leaderboard');
    if (res.ok) {
      const data = (await res.json()) as {
        scores: ScoreRecord[];
        leaderboard: LeaderboardEntry[];
      };
      return { online: true, scores: data.scores, leaderboard: data.leaderboard };
    }
  } catch {
    // offline fallback
  }
  const localScores = loadLocalScores();
  return {
    online: false,
    scores: localScores,
    leaderboard: buildLeaderboard(localScores),
  };
}
