import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  sendHeistWebhook,
  sendTestWebhook,
  startDiscordBot,
  updateDiscordRankingBoard,
} from './discord.js';
import { addScore, buildLeaderboard, buildStageLeaderboard, readState } from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3001);

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    webhookConfigured: Boolean(process.env.DISCORD_WEBHOOK_URL),
    botConfigured: Boolean(process.env.DISCORD_BOT_TOKEN && process.env.DISCORD_CLIENT_ID),
  });
});

app.get('/api/leaderboard', (_req, res) => {
  const { scores } = readState();
  res.json({
    scores: scores.slice(0, 100),
    leaderboard: buildLeaderboard(scores),
  });
});

app.get('/api/leaderboard/:stageId', (req, res) => {
  const { scores } = readState();
  res.json({
    stageId: req.params.stageId,
    records: buildStageLeaderboard(scores, req.params.stageId),
  });
});

app.post('/api/scores', async (req, res) => {
  const body = req.body || {};
  if (!body.playerName || !body.stageId || typeof body.totalReward !== 'number') {
    return res.status(400).json({ error: 'Invalid score payload' });
  }

  const passed = body.passed !== false && body.totalReward >= 0;
  const fineAmount = Math.max(0, Math.min(100_000_000, Math.round(Number(body.fineAmount) || 0)));
  const totalReward = Math.max(-100_000_000, Math.min(100_000_000, Math.round(body.totalReward)));

  const record = {
    id: String(body.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
    playerName: String(body.playerName).trim().slice(0, 24),
    gangTag: String(body.gangTag || '').trim().toUpperCase().slice(0, 6),
    stageId: String(body.stageId),
    stageName: String(body.stageName || body.stageId),
    difficulty: String(body.difficulty || 'normal'),
    passed,
    fineAmount: passed ? 0 : fineAmount || Math.abs(totalReward),
    chargeName: body.chargeName ? String(body.chargeName).slice(0, 60) : '',
    totalReward,
    breakdown: body.breakdown || {
      minigameReward: passed ? totalReward : 0,
      escapeReward: 0,
      lootReward: 0,
      timeBonus: 0,
      ghostBonus: 0,
      totalReward: passed ? totalReward : 0,
    },
    clearTimeSec: Math.max(0, Math.round(Number(body.clearTimeSec) || 0)),
    timeRemainingSec: Math.max(0, Math.round(Number(body.timeRemainingSec) || 0)),
    mistakes: Math.max(0, Math.round(Number(body.mistakes) || 0)),
    lootCollected: Math.max(0, Math.round(Number(body.lootCollected) || 0)),
    lootTotal: Math.max(0, Math.round(Number(body.lootTotal) || 0)),
    createdAt: body.createdAt || new Date().toISOString(),
  };

  const state = addScore(record);
  const leaderboard = buildLeaderboard(state.scores);
  const rank = leaderboard.findIndex(
    (entry) => entry.playerName.trim().toLowerCase() === record.playerName.toLowerCase()
  ) + 1;

  const webhookSent = await sendHeistWebhook(record, rank);
  await updateDiscordRankingBoard();

  res.status(201).json({
    ok: true,
    rank,
    webhookSent,
  });
});

app.post('/api/webhook-test', async (req, res) => {
  const { playerName, gangTag, webhookUrl } = req.body || {};
  const ok = await sendTestWebhook(playerName, gangTag, webhookUrl);
  if (!ok) {
    return res.status(400).json({ ok: false, error: 'Webhook URL が未設定または無効です' });
  }
  res.json({ ok: true });
});

// Serve built frontend if ../dist exists (single-server production deployment)
const distDir = path.resolve(__dirname, '../dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`[LS HEIST API] Listening on http://localhost:${PORT}`);
  startDiscordBot().catch((err) => console.error('[Discord Bot] Startup error:', err.message));
});
