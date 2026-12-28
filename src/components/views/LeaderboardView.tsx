import React, { useCallback, useEffect, useState } from 'react';
import { Award, Bot, CheckCircle2, Cloud, CloudOff, RefreshCw, Send, Trophy, User } from 'lucide-react';
import { STAGES } from '../../data/stages';
import { LeaderboardEntry, PlayerProfile, ScoreRecord } from '../../types/game';
import { fetchServerLeaderboard, formatMoney, formatTime } from '../../utils/storage';

interface LeaderboardViewProps {
  profile: PlayerProfile;
  onUpdateProfile: (patch: Partial<PlayerProfile>) => void;
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({ profile, onUpdateProfile }) => {
  const [online, setOnline] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [scores, setScores] = useState<ScoreRecord[]>([]);
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  const [nameDraft, setNameDraft] = useState(profile.playerName);
  const [tagDraft, setTagDraft] = useState(profile.gangTag);
  const [webhookDraft, setWebhookDraft] = useState(profile.webhookUrl);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [webhookStatus, setWebhookStatus] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const data = await fetchServerLeaderboard();
    setOnline(data.online);
    setLeaderboard(data.leaderboard);
    setScores(data.scores);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      playerName: nameDraft.trim() || 'AGENT_01',
      gangTag: tagDraft.trim().toUpperCase().slice(0, 6),
      webhookUrl: webhookDraft.trim(),
    });
    setSaveMessage('プロフィールと Discord 設定を保存しました');
    window.setTimeout(() => setSaveMessage(null), 3000);
  };

  const handleTestWebhook = async () => {
    setWebhookStatus('テスト送信中...');
    try {
      // Try backend endpoint first
      const apiRes = await fetch('/api/webhook-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerName: nameDraft.trim() || profile.playerName,
          gangTag: tagDraft.trim() || profile.gangTag,
          webhookUrl: webhookDraft.trim() || undefined,
        }),
      });
      if (apiRes.ok) {
        setWebhookStatus('Discord Webhook テスト送信に成功しました！');
        return;
      }
    } catch {
      // fall through to direct client webhook test
    }

    if (!webhookDraft.trim().startsWith('https://discord.com/api/webhooks/')) {
      setWebhookStatus('APIサーバー未起動のため、有効な Discord Webhook URL を入力してください。');
      return;
    }

    try {
      const res = await fetch(webhookDraft.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          embeds: [
            {
              title: '🚨 LS HEIST — DISCORD 連携テスト成功',
              description: `プレイヤー **[${tagDraft.trim() || 'LS'}] ${nameDraft.trim() || profile.playerName}** がランキング連携を有効化しました！`,
              color: 0xf5b82e,
            },
          ],
        }),
      });
      setWebhookStatus(res.ok ? 'Discord Webhook テスト送信に成功しました！' : `送信エラー (HTTP ${res.status})`);
    } catch {
      setWebhookStatus('ブラウザからの直接送信に失敗しました。付属の server/ を起動して経由送信してください。');
    }
  };

  const filteredScores =
    stageFilter === 'all' ? scores : scores.filter((s) => s.stageId === stageFilter);

  return (
    <div className="page-container">
      <div
        className="gta-panel gta-grid-bg"
        style={{
          padding: '22px 26px',
          marginBottom: 22,
          borderLeft: '4px solid #5ce67a',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <div>
          <div className="font-mono" style={{ fontSize: 11, color: '#5ce67a', letterSpacing: '0.16em' }}>
            CRIMINAL LEADERBOARD & DISCORD INTEGRATION
          </div>
          <h1 className="font-display" style={{ fontSize: 42, margin: '4px 0 4px', lineHeight: 1 }}>
            MOST WANTED PAYOUT RANKING
          </h1>
          <div style={{ fontSize: 13, color: '#9aa7b8' }}>
            累計報酬金ランキング・ステージ別レコード・Discord Webhook ＆ Bot 連携設定
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            className="gta-tag"
            style={{
              padding: '6px 12px',
              color: online ? '#5ce67a' : '#f5b82e',
              borderColor: online ? 'rgba(92,230,122,0.5)' : 'rgba(245,184,46,0.45)',
            }}
          >
            {online ? <Cloud size={14} /> : <CloudOff size={14} />}
            {online ? 'API SERVER ONLINE' : 'LOCAL MODE (server/未起動)'}
          </span>
          <button className="gta-btn" onClick={refresh} disabled={loading}>
            <RefreshCw size={14} />
            更新
          </button>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.35fr) minmax(300px, 0.75fr)',
          gap: 20,
          alignItems: 'start',
        }}
      >
        {/* Left: Rankings & Recent Logs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Overall Cash Ranking */}
          <div className="gta-panel" style={{ padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <Trophy size={20} color="#f5b82e" />
              <span className="font-display" style={{ fontSize: 26 }}>
                TOTAL PAYOUT LEADERBOARD
              </span>
            </div>

            {leaderboard.length === 0 ? (
              <div className="font-mono" style={{ padding: '26px 12px', textAlign: 'center', color: '#657487', fontSize: 13 }}>
                まだ強盗クリア記録がありません。HEIST BOARD から最初の犯行を成功させましょう！
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {leaderboard.slice(0, 20).map((entry, idx) => {
                  const rankColor = idx === 0 ? '#f5b82e' : idx === 1 ? '#e2e8f0' : idx === 2 ? '#ff8f40' : '#657487';
                  return (
                    <div
                      key={entry.playerName}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '44px 1fr auto auto',
                        alignItems: 'center',
                        gap: 12,
                        padding: '10px 14px',
                        borderRadius: 4,
                        background: idx === 0 ? 'rgba(245, 184, 46, 0.08)' : 'rgba(255,255,255,0.03)',
                        border: `1px solid ${idx === 0 ? 'rgba(245,184,46,0.35)' : 'rgba(255,255,255,0.08)'}`,
                      }}
                    >
                      <div className="font-display" style={{ fontSize: 26, color: rankColor, textAlign: 'center' }}>
                        #{idx + 1}
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          {entry.gangTag && (
                            <span className="gta-tag" style={{ fontSize: 10, color: '#00e5ff' }}>
                              [{entry.gangTag}]
                            </span>
                          )}
                          <span style={{ fontWeight: 700, fontSize: 15 }}>{entry.playerName}</span>
                        </div>
                        <div className="font-mono" style={{ fontSize: 11, color: '#657487', marginTop: 2 }}>
                          成功: {entry.heistsCleared}回 / 逮捕: {entry.heistsFailed ?? 0}回 • 最高単発:{' '}
                          {formatMoney(entry.bestSingleHeist)}
                        </div>
                      </div>
                      <div
                        className={entry.totalCash < 0 ? 'gta-busted-title' : 'gta-cash'}
                        style={{ fontSize: 26 }}
                      >
                        {formatMoney(entry.totalCash)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Stage Run History */}
          <div className="gta-panel" style={{ padding: 20 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <span className="font-display" style={{ fontSize: 24 }}>
                RECENT HEIST LOGS
              </span>
              <select
                className="gta-input"
                style={{ width: 'auto', padding: '6px 10px' }}
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
              >
                <option value="all">全ステージ</option>
                {STAGES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.code} {st.name}
                  </option>
                ))}
              </select>
            </div>

            {filteredScores.length === 0 ? (
              <div className="font-mono" style={{ padding: 18, textAlign: 'center', color: '#657487', fontSize: 12 }}>
                該当するクリア履歴はありません
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {filteredScores.slice(0, 15).map((rec) => (
                  <div
                    key={rec.id}
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 4,
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid rgba(255,255,255,0.07)',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontWeight: 700, fontSize: 13 }}>
                          {rec.gangTag ? `[${rec.gangTag}] ` : ''}
                          {rec.playerName}
                        </span>
                        <span className="gta-tag" style={{ fontSize: 10 }}>
                          {rec.stageName}
                        </span>
                        {rec.passed === false ? (
                          <span
                            className="gta-tag"
                            style={{
                              fontSize: 10,
                              color: '#ff4757',
                              borderColor: 'rgba(255,71,87,0.5)',
                              background: 'rgba(255,71,87,0.12)',
                            }}
                          >
                            BUSTED
                          </span>
                        ) : (
                          rec.mistakes === 0 && (
                            <span
                              className="gta-tag"
                              style={{ fontSize: 10, color: '#f5b82e', borderColor: 'rgba(245,184,46,0.45)' }}
                            >
                              <Award size={10} /> GHOST
                            </span>
                          )
                        )}
                      </div>
                      <div className="font-mono" style={{ fontSize: 11, color: '#657487', marginTop: 3 }}>
                        {rec.passed === false
                          ? `罪状: ${rec.chargeName || '強盗未遂'} • ERR ${rec.mistakes}`
                          : `TIME ${formatTime(rec.clearTimeSec)} • LOOT ${rec.lootCollected}/${rec.lootTotal} • ERR ${rec.mistakes}`}
                      </div>
                    </div>
                    <div
                      className={rec.totalReward < 0 ? 'gta-busted-title' : 'gta-cash'}
                      style={{ fontSize: 22 }}
                    >
                      {formatMoney(rec.totalReward)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Profile & Discord Setup */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <form className="gta-panel" style={{ padding: 20 }} onSubmit={handleSaveProfile}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <User size={18} color="#00e5ff" />
              <span className="font-display" style={{ fontSize: 24 }}>
                CRIMINAL PROFILE & DISCORD
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label className="font-mono" style={{ display: 'block', fontSize: 11, color: '#9aa7b8', marginBottom: 4 }}>
                  PLAYER NAME（ランキング表示名）
                </label>
                <input
                  className="gta-input"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  maxLength={24}
                  placeholder="例: VULTURE_99"
                />
              </div>

              <div>
                <label className="font-mono" style={{ display: 'block', fontSize: 11, color: '#9aa7b8', marginBottom: 4 }}>
                  GANG TAG（任意・最大6文字）
                </label>
                <input
                  className="gta-input"
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  maxLength={6}
                  placeholder="例: VCR"
                />
              </div>

              <div>
                <label className="font-mono" style={{ display: 'block', fontSize: 11, color: '#9aa7b8', marginBottom: 4 }}>
                  DISCORD WEBHOOK URL（任意・クリア自動通知）
                </label>
                <input
                  className="gta-input"
                  type="password"
                  value={webhookDraft}
                  onChange={(e) => setWebhookDraft(e.target.value)}
                  placeholder="https://discord.com/api/webhooks/..."
                />
                <div style={{ fontSize: 11, color: '#657487', marginTop: 4 }}>
                  サーバー側 `.env` に設定済みの場合は空欄でも自動で Discord に通知されます。
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                <button type="submit" className="gta-btn gta-btn-gold" style={{ flex: 1, whiteSpace: 'nowrap' }}>
                  <CheckCircle2 size={14} />
                  設定を保存
                </button>
                <button type="button" className="gta-btn gta-btn-cyan" onClick={handleTestWebhook} style={{ whiteSpace: 'nowrap' }}>
                  <Send size={14} />
                  テスト送信
                </button>
              </div>

              {saveMessage && (
                <div className="font-mono" style={{ fontSize: 11, color: '#5ce67a' }}>
                  {saveMessage}
                </div>
              )}
              {webhookStatus && (
                <div className="font-mono" style={{ fontSize: 11, color: '#00e5ff' }}>
                  {webhookStatus}
                </div>
              )}
            </div>
          </form>

          {/* Discord Bot Command Guide */}
          <div className="gta-panel" style={{ padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <Bot size={18} color="#b388ff" />
              <span className="font-display" style={{ fontSize: 22 }}>
                DISCORD BOT COMMANDS
              </span>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: 12.5, color: '#9aa7b8', lineHeight: 1.55 }}>
              同梱の <code className="font-mono">server/</code> を起動して Discord Bot を接続すると、以下のスラッシュコマンドと自動ランキングボードが使えます。
            </p>
            <div className="font-mono" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 11.5 }}>
              <div style={{ padding: '8px 10px', background: 'rgba(179,136,255,0.08)', borderRadius: 4, borderLeft: '3px solid #b388ff' }}>
                <strong style={{ color: '#d1c4e9' }}>/ranking</strong> — 累計報酬金 TOP10 を Embed 表示
              </div>
              <div style={{ padding: '8px 10px', background: 'rgba(0,229,255,0.08)', borderRadius: 4, borderLeft: '3px solid #00e5ff' }}>
                <strong style={{ color: '#80d8ff' }}>/stage [ステージ]</strong> — ステージ別ハイスコア TOP10
              </div>
              <div style={{ padding: '8px 10px', background: 'rgba(92,230,122,0.08)', borderRadius: 4, borderLeft: '3px solid #5ce67a' }}>
                <strong style={{ color: '#a5f3bc' }}>/profile [プレイヤー名]</strong> — 累計報酬・成功回数・最高記録
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
