import {
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
} from 'discord.js';
import {
  buildLeaderboard,
  buildStageLeaderboard,
  formatMoney,
  formatTime,
  readState,
  setRankingBoardMessageId,
} from './store.js';

const STAGE_CHOICES = [
  { name: 'OP-01 VINEWOOD HOUSE (家強盗)', value: 'house-robbery' },
  { name: 'OP-02 VANGELICO JEWELRY (宝石店)', value: 'jewelry-store' },
  { name: 'OP-03 FLEECA BANK (フリーカ銀行)', value: 'fleeca-bank' },
  { name: 'OP-04 PALETO BAY BANK (パレト銀行)', value: 'paleto-bank' },
  { name: 'OP-05 PACIFIC OIL RIG (オイルリグ)', value: 'oil-rig' },
  { name: 'OP-06 UNION DEPOSITORY (ユニオン銀行)', value: 'union-depository' },
];

let botClient = null;

export async function sendHeistWebhook(record, rank, overrideWebhookUrl) {
  const webhookUrl = overrideWebhookUrl || process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl || !webhookUrl.startsWith('https://discord.com/api/webhooks/')) {
    return false;
  }

  const displayName = record.gangTag
    ? `[${record.gangTag}] **${record.playerName}**`
    : `**${record.playerName}**`;

  const isPassed = record.passed !== false && record.totalReward >= 0;

  const embed = isPassed
    ? {
        title: `💰 HEIST PASSED — ${record.stageName}`,
        description: `${displayName} が強盗を完全利確しました！`,
        color: record.mistakes === 0 ? 0xf5b82e : 0x5ce67a,
        fields: [
          { name: 'TOTAL PAYOUT', value: `**${formatMoney(record.totalReward)}**`, inline: true },
          { name: 'CURRENT RANK', value: rank > 0 ? `**#${rank}**` : '-', inline: true },
          { name: 'CLEAR TIME', value: `${formatTime(record.clearTimeSec)}`, inline: true },
          {
            name: 'PAYOUT BREAKDOWN',
            value: [
              `ミニゲーム報酬: ${formatMoney(record.breakdown?.minigameReward ?? record.breakdown?.baseReward)}`,
              `逃走成功報酬: ${formatMoney(record.breakdown?.escapeReward ?? 0)}`,
              `サブ戦利品: ${formatMoney(record.breakdown?.lootReward)} (${record.lootCollected}/${record.lootTotal})`,
              `時間ボーナス: ${formatMoney(record.breakdown?.timeBonus)}`,
              `ゴーストボーナス: ${formatMoney(record.breakdown?.ghostBonus)}`,
            ].join('\n'),
            inline: false,
          },
        ],
        footer: {
          text: `LS HEIST PROTOCOL • ${String(record.difficulty || '').toUpperCase()} • Mistakes: ${record.mistakes}`,
        },
        timestamp: record.createdAt || new Date().toISOString(),
      }
    : {
        title: `🚔 BUSTED — ${record.stageName} で逮捕・罰金執行`,
        description: `${displayName} が LSPD に逮捕され、報酬から罰金が差し引かれました！`,
        color: 0xff4757,
        fields: [
          { name: 'ARREST FINE（罰金）', value: `**${formatMoney(record.totalReward)}**`, inline: true },
          { name: 'CURRENT RANK', value: rank > 0 ? `**#${rank}**` : '-', inline: true },
          { name: 'CHARGE（罪状）', value: record.chargeName || '重罪強盗未遂', inline: true },
        ],
        footer: {
          text: `LS HEIST PROTOCOL • ${String(record.difficulty || '').toUpperCase()} • Mistakes: ${record.mistakes}`,
        },
        timestamp: record.createdAt || new Date().toISOString(),
      };

  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ embeds: [embed] }),
    });
    return res.ok;
  } catch (err) {
    console.error('[Discord Webhook] Failed:', err.message);
    return false;
  }
}

export async function sendTestWebhook(playerName, gangTag, overrideWebhookUrl) {
  const webhookUrl = overrideWebhookUrl || process.env.DISCORD_WEBHOOK_URL;
  if (!webhookUrl || !webhookUrl.startsWith('https://discord.com/api/webhooks/')) {
    return false;
  }

  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      embeds: [
        {
          title: '🚨 LS HEIST PROTOCOL — テスト通知',
          description: `${gangTag ? `[${gangTag}] ` : ''}**${playerName || 'AGENT_01'}** からの Discord Webhook 連携テストに成功しました！`,
          color: 0x00e5ff,
          timestamp: new Date().toISOString(),
        },
      ],
    }),
  });
  return res.ok;
}

function buildRankingEmbed(leaderboard) {
  const medals = ['🥇', '🥈', '🥉'];
  const lines =
    leaderboard.length === 0
      ? ['まだ強盗クリア記録がありません。']
      : leaderboard.slice(0, 10).map((entry, idx) => {
          const rank = medals[idx] || `\`#${idx + 1}\``;
          const tag = entry.gangTag ? `[${entry.gangTag}] ` : '';
          return `${rank} ${tag}**${entry.playerName}** — **${formatMoney(entry.totalCash)}** (成功${entry.heistsCleared} / 逮捕${entry.heistsFailed ?? 0} / 最高 ${formatMoney(entry.bestSingleHeist)})`;
        });

  return new EmbedBuilder()
    .setTitle('🏆 LS HEIST // MOST WANTED 累計報酬金ランキング')
    .setColor(0xf5b82e)
    .setDescription(lines.join('\n'))
    .setFooter({ text: 'LS HEIST PROTOCOL • 自動集計ランキング' })
    .setTimestamp();
}

export async function updateDiscordRankingBoard() {
  const channelId = process.env.DISCORD_RANKING_CHANNEL_ID;
  if (!botClient || !botClient.isReady() || !channelId) return;

  try {
    const channel = await botClient.channels.fetch(channelId);
    if (!channel || !channel.isTextBased()) return;

    const state = readState();
    const leaderboard = buildLeaderboard(state.scores);
    const embed = buildRankingEmbed(leaderboard);

    if (state.rankingBoardMessageId) {
      try {
        const msg = await channel.messages.fetch(state.rankingBoardMessageId);
        await msg.edit({ embeds: [embed] });
        return;
      } catch {
        // message deleted or missing, post new one below
      }
    }

    const posted = await channel.send({ embeds: [embed] });
    setRankingBoardMessageId(posted.id);
  } catch (err) {
    console.error('[Discord Ranking Board] Update failed:', err.message);
  }
}

export async function startDiscordBot() {
  const token = process.env.DISCORD_BOT_TOKEN;
  const clientId = process.env.DISCORD_CLIENT_ID;
  const guildId = process.env.DISCORD_GUILD_ID;

  if (!token || !clientId) {
    console.log('[Discord Bot] DISCORD_BOT_TOKEN / DISCORD_CLIENT_ID 未設定のため Bot 起動をスキップします（Webhook / API は利用可能）');
    return;
  }

  const commands = [
    new SlashCommandBuilder()
      .setName('ranking')
      .setDescription('LS HEIST の累計報酬金ランキング TOP10 を表示します'),
    new SlashCommandBuilder()
      .setName('stage')
      .setDescription('指定ステージのハイスコア TOP10 を表示します')
      .addStringOption((opt) =>
        opt
          .setName('target')
          .setDescription('ステージを選択')
          .setRequired(true)
          .addChoices(...STAGE_CHOICES)
      ),
    new SlashCommandBuilder()
      .setName('profile')
      .setDescription('指定プレイヤーの強盗戦績を表示します')
      .addStringOption((opt) =>
        opt.setName('name').setDescription('プレイヤー名').setRequired(true)
      ),
  ].map((c) => c.toJSON());

  const rest = new REST({ version: '10' }).setToken(token);
  try {
    if (guildId) {
      await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: commands });
      console.log(`[Discord Bot] Guild (${guildId}) へスラッシュコマンドを登録しました`);
    } else {
      await rest.put(Routes.applicationCommands(clientId), { body: commands });
      console.log('[Discord Bot] グローバルスラッシュコマンドを登録しました');
    }
  } catch (err) {
    console.error('[Discord Bot] コマンド登録失敗:', err.message);
  }

  const client = new Client({ intents: [GatewayIntentBits.Guilds] });
  botClient = client;

  client.once('ready', async () => {
    console.log(`[Discord Bot] Logged in as ${client.user.tag}`);
    await updateDiscordRankingBoard();
  });

  client.on('interactionCreate', async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    const { scores } = readState();

    if (interaction.commandName === 'ranking') {
      const lb = buildLeaderboard(scores);
      await interaction.reply({ embeds: [buildRankingEmbed(lb)] });
      return;
    }

    if (interaction.commandName === 'stage') {
      const stageId = interaction.options.getString('target', true);
      const top = buildStageLeaderboard(scores, stageId);
      const choice = STAGE_CHOICES.find((c) => c.value === stageId);
      const lines =
        top.length === 0
          ? ['まだこのステージのクリア記録がありません。']
          : top.map((r, i) => {
              const tag = r.gangTag ? `[${r.gangTag}] ` : '';
              const ghost = r.mistakes === 0 ? ' 🏆GHOST' : '';
              return `\`#${i + 1}\` ${tag}**${r.playerName}** — **${formatMoney(r.totalReward)}** (${formatTime(r.clearTimeSec)})${ghost}`;
            });
      const embed = new EmbedBuilder()
        .setTitle(`🎯 STAGE RECORD // ${choice ? choice.name : stageId}`)
        .setColor(0x00e5ff)
        .setDescription(lines.join('\n'))
        .setTimestamp();
      await interaction.reply({ embeds: [embed] });
      return;
    }

    if (interaction.commandName === 'profile') {
      const query = interaction.options.getString('name', true).trim().toLowerCase();
      const lb = buildLeaderboard(scores);
      const idx = lb.findIndex((e) => e.playerName.trim().toLowerCase() === query);
      if (idx === -1) {
        await interaction.reply({ content: `プレイヤー \`${query}\` の記録が見つかりませんでした。`, ephemeral: true });
        return;
      }
      const entry = lb[idx];
      const recent = scores
        .filter((s) => s.playerName.trim().toLowerCase() === query)
        .slice(0, 5)
        .map((s) =>
          s.passed === false
            ? `• 🚔 ${s.stageName} [BUSTED]: **${formatMoney(s.totalReward)}** (${s.chargeName || '逮捕'})`
            : `• 💰 ${s.stageName}: **${formatMoney(s.totalReward)}** (${formatTime(s.clearTimeSec)})`
        );

      const embed = new EmbedBuilder()
        .setTitle(`🕶️ CRIMINAL PROFILE — ${entry.gangTag ? `[${entry.gangTag}] ` : ''}${entry.playerName}`)
        .setColor(entry.totalCash < 0 ? 0xff4757 : 0x5ce67a)
        .addFields(
          { name: 'RANK', value: `#${idx + 1}`, inline: true },
          { name: 'TOTAL CASH', value: formatMoney(entry.totalCash), inline: true },
          { name: 'RECORD', value: `成功 ${entry.heistsCleared} / 逮捕 ${entry.heistsFailed ?? 0}`, inline: true },
          { name: 'BEST SINGLE PAYOUT', value: formatMoney(entry.bestSingleHeist), inline: false },
          { name: 'RECENT RUNS', value: recent.join('\n') || '-', inline: false }
        )
        .setTimestamp();
      await interaction.reply({ embeds: [embed] });
    }
  });

  await client.login(token);
}
