# LS HEIST PROTOCOL — GTA / VCR 風 強盗＆ハッキングゲーム

NoPixel 系ハッキングミニゲーム集（難易度4段階付き）と、毎回ランダム生成される迷路強盗ステージ、報酬金システム、Discord ランキング連携（Webhook + Discord Bot）を備えたブラウザゲームです。

## 主な機能

1. **全8種類の NoPixel / VCR 系ハッキングミニゲーム（4段階難易度: EASY / NORMAL / HARD / EXPERT）**
   - `LOCKPICK`（ロックピック回転解錠）
   - `THERMITE`（サーマイト瞬間記憶グリッド）
   - `FLEECA HACK`（色・図形・数字・文字の複合記憶ハック／ボタン選択＆英語入力両対応）
   - `UNTANGLE`（配線交差解除パズル）
   - `VAR SIMULATION`（移動ノード昇順記憶）
   - `CASINO GENERATORS`（発電機シンクロタイミング）
   - `LIGHTS OUT`（パレト最終セキュリティ全消灯）
   - `VAULT CODES`（金庫暗証コード高速記憶）
   - **PRACTICE HUB** でいつでも難易度を選んで練習・ベストタイム記録が可能。

2. **VCR 風 強盗ステージ（全6ステージ × 毎回ランダム迷路）**
   - `OP-01` **VINEWOOD HOUSE**（家強盗 / EASY）
   - `OP-02` **VANGELICO JEWELRY**（宝石店強盗 / NORMAL）
   - `OP-03` **FLEECA BANK**（フリーカ銀行 / NORMAL）
   - `OP-04` **PALETO BAY BANK**（パレト銀行 / HARD）
   - `OP-05` **PACIFIC OIL RIG**（オイルリグ襲撃 / HARD）
   - `OP-06` **UNION DEPOSITORY**（ユニオン銀行 / EXPERT）
   - 毎回ランダム生成される建築設計図風迷路に、ロック扉・セキュリティ端末（+20秒＆全体マップ開示）・サブ戦利品・最奥メイン金庫を配置。金庫突破後は警察警報が鳴り響く中、入口の `[EXIT]` まで脱出して完全利確！

3. **報酬金＆Discord ランキング連携**
   - 基本金庫報酬 ＋ サブ回収 ＋ スピードボーナス ＋ ノーミス（ゴースト）ボーナスで報酬金を算出。
   - **Discord Webhook** でクリア結果 Embed をチャンネルへ自動投稿。
   - **Discord Bot** で `/ranking`・`/stage`・`/profile` コマンドおよびランキングボード自動更新に対応。

---

## ローカル起動方法

### 1. フロントエンド（ゲーム本体）
```powershell
npm.cmd install
npm.cmd run dev
```
ブラウザで `http://localhost:5173` を開きます。

### 2. バックエンド ＆ Discord 連携サーバー（任意）
```powershell
cd server
npm.cmd install
Copy-Item .env.example .env
# .env に Webhook URL や Bot Token を記入
npm.cmd start
```

---

## Discord 連携のセットアップ

### パターンA：手軽に Webhook だけで通知する
1. Discord の通知したいチャンネル設定 →「連携サービス」→「ウェブフック」→ 新しいウェブフックを作成し URL をコピー。
2. ゲーム内の `RANKING & DISCORD` タブの Webhook 欄に貼り付けて保存（または `server/.env` の `DISCORD_WEBHOOK_URL` に設定）。

### パターンB：Discord Bot で `/ranking` コマンド＆自動ランキングボードを使う
1. [Discord Developer Portal](https://discord.com/developers/applications) で新規アプリケーションを作成し、Bot を追加して **Token** と **Application ID (Client ID)** を取得。
2. OAuth2 → URL Generator で `bot` と `applications.commands` にチェック、権限は `Send Messages` / `Embed Links` を付与してサーバーへ招待。
3. `server/.env` に以下を設定して `server` を起動：
   - `DISCORD_BOT_TOKEN`
   - `DISCORD_CLIENT_ID`
   - `DISCORD_GUILD_ID`（サーバーID：コマンドを即時反映）
   - `DISCORD_RANKING_CHANNEL_ID`（自動更新ランキングボードを置きたいチャンネルID）

## 友達と URL 共有して遊ぶ場合
`npm.cmd run build` でフロントエンドを `dist/` にビルドした後、`server/` を Render / Railway / VPS 等で起動するだけで、フロントエンド＋API＋Discord Bot を1つのサーバーでそのまま公開できます。
