import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'scores.json');

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(
      DATA_FILE,
      JSON.stringify({ scores: [], rankingBoardMessageId: null }, null, 2),
      'utf-8'
    );
  }
}

export function readState() {
  ensureStore();
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      scores: Array.isArray(parsed.scores) ? parsed.scores : [],
      rankingBoardMessageId: parsed.rankingBoardMessageId ?? null,
    };
  } catch {
    return { scores: [], rankingBoardMessageId: null };
  }
}

export function writeState(state) {
  ensureStore();
  fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

export function addScore(record) {
  const state = readState();
  state.scores.unshift(record);
  if (state.scores.length > 1000) {
    state.scores = state.scores.slice(0, 1000);
  }
  writeState(state);
  return state;
}

export function setRankingBoardMessageId(messageId) {
  const state = readState();
  state.rankingBoardMessageId = messageId;
  writeState(state);
}

export function buildLeaderboard(scores) {
  const map = new Map();
  for (const s of scores) {
    const key = String(s.playerName || 'UNKNOWN').trim().toLowerCase();
    const reward = Number(s.totalReward) || 0;
    const isPassed = s.passed !== false && reward >= 0;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, {
        playerName: s.playerName,
        gangTag: s.gangTag || '',
        totalCash: reward,
        bestSingleHeist: isPassed ? reward : 0,
        heistsCleared: isPassed ? 1 : 0,
        heistsFailed: isPassed ? 0 : 1,
        lastActive: s.createdAt,
      });
    } else {
      prev.totalCash += reward;
      if (isPassed) {
        prev.bestSingleHeist = Math.max(prev.bestSingleHeist, reward);
        prev.heistsCleared += 1;
      } else {
        prev.heistsFailed += 1;
      }
      if (s.createdAt > prev.lastActive) {
        prev.lastActive = s.createdAt;
        prev.gangTag = s.gangTag || prev.gangTag;
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => b.totalCash - a.totalCash);
}

export function buildStageLeaderboard(scores, stageId) {
  return scores
    .filter((s) => s.stageId === stageId && s.passed !== false && (Number(s.totalReward) || 0) > 0)
    .sort((a, b) => (Number(b.totalReward) || 0) - (Number(a.totalReward) || 0))
    .slice(0, 10);
}

export function formatMoney(amount) {
  const rounded = Math.trunc(Number(amount) || 0);
  if (rounded < 0) {
    return '-$' + Math.abs(rounded).toLocaleString('en-US');
  }
  return '$' + rounded.toLocaleString('en-US');
}

export function formatTime(seconds) {
  const clamped = Math.max(0, Math.floor(Number(seconds) || 0));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
