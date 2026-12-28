import { Difficulty, MinigameId, MinigameMeta } from '../types/game';

export const DIFFICULTY_LABELS: Record<Difficulty, { label: string; jp: string; color: string; stars: number }> = {
  easy: { label: 'EASY', jp: '初級', color: '#5ce67a', stars: 1 },
  normal: { label: 'NORMAL', jp: '中級', color: '#00e5ff', stars: 2 },
  hard: { label: 'HARD', jp: '上級', color: '#f5b82e', stars: 3 },
  expert: { label: 'EXPERT', jp: '最難関', color: '#ff4757', stars: 5 },
};

export const MINIGAMES: MinigameMeta[] = [
  {
    id: 'lockpick',
    name: 'LOCKPICK',
    jpName: 'ロックピック解錠',
    category: 'TIMING',
    description: '回転するピンがターゲットゾーンに重なった瞬間に止めてシリンダーを解錠する。',
    controls: 'SPACE または クリック でピン停止',
    accent: '#f5b82e',
    difficultySummary: {
      easy: '2段階 / 低速 / 広いゾーン',
      normal: '3段階 / 中速 / 反転あり',
      hard: '4段階 / 高速 / 狭いゾーン',
      expert: '5段階 / 超高速 / 極狭ゾーン',
    },
  },
  {
    id: 'thermite',
    name: 'THERMITE',
    jpName: 'サーマイト記憶',
    category: 'MEMORY',
    description: '一瞬だけ点灯する高熱セルの位置を記憶し、すべてのセルを正確に焼き切る。',
    controls: 'パネルをクリックして選択',
    accent: '#ff6b35',
    difficultySummary: {
      easy: '4x4 / 5マス / 記憶2.8秒',
      normal: '5x5 / 8マス / 記憶2.5秒',
      hard: '6x6 / 11マス / 記憶2.2秒',
      expert: '7x7 / 14マス / 記憶2.0秒',
    },
  },
  {
    id: 'fleeca',
    name: 'FLEECA HACK',
    jpName: '複合属性ハッキング',
    category: 'MEMORY',
    description: '最初に表示された番号配置を覚え、指定されたカードの色・図形・文字属性を制限時間内に回答する。',
    controls: '選択肢クリック または 英語入力+ENTER',
    accent: '#00e5ff',
    difficultySummary: {
      easy: '4枚 / 1問 / 回答14秒',
      normal: '4枚 / 2問 / 回答11秒',
      hard: '5枚 / 2問 / 回答9.5秒',
      expert: '5枚 / 3問 / 回答8秒',
    },
  },
  {
    id: 'untangle',
    name: 'UNTANGLE',
    jpName: '配線交差解除',
    category: 'PUZZLE',
    description: '絡み合ったノードをドラッグ移動し、すべての赤い交差ラインを緑（交差ゼロ）にほどく。',
    controls: 'ノードをドラッグして移動',
    accent: '#5ce67a',
    difficultySummary: {
      easy: '6ノード / 35秒',
      normal: '8ノード / 32秒',
      hard: '10ノード / 30秒',
      expert: '12ノード / 28秒',
    },
  },
  {
    id: 'var',
    name: 'VAR SIMULATION',
    jpName: '移動ノード記憶',
    category: 'MEMORY',
    description: '移動する番号ブロックを記憶し、数字が消えたあとに 1 から順番にすべてクリックする。',
    controls: '1 から昇順にブロックをクリック',
    accent: '#b388ff',
    difficultySummary: {
      easy: '5個 / 記憶3.5秒 / 低速移動',
      normal: '7個 / 記憶3.5秒 / 中速移動',
      hard: '8個 / 記憶3.2秒 / 高速移動',
      expert: '10個 / 記憶3.0秒 / 高速移動',
    },
  },
  {
    id: 'generators',
    name: 'CASINO GENERATORS',
    jpName: '発電機シンクロ',
    category: 'TIMING',
    description: '高速で往復する電流バーが緑の同期ウィンドウに入った瞬間にロックし、全発電機を起動する。',
    controls: 'SPACE または クリック で同期ロック',
    accent: '#ffca28',
    difficultySummary: {
      easy: '3本 / 低速 / 許容ミス2',
      normal: '4本 / 中速 / 許容ミス2',
      hard: '5本 / 高速 / 許容ミス1',
      expert: '6本 / 超高速 / ノーミス必須',
    },
  },
  {
    id: 'lightsout',
    name: 'LIGHTS OUT',
    jpName: 'セキュリティ全消灯',
    category: 'PUZZLE',
    description: 'パネルを押すと自身と上下左右が反転する。全セキュリティランプを消灯してロックを解除する。',
    controls: 'マスをクリックして反転',
    accent: '#29b6f6',
    difficultySummary: {
      easy: '3x3 / 3手構成 / 35秒',
      normal: '4x4 / 5手構成 / 40秒',
      hard: '4x4 / 7手構成 / 40秒',
      expert: '5x5 / 8手構成 / 45秒',
    },
  },
  {
    id: 'vaultcodes',
    name: 'VAULT CODES',
    jpName: '金庫暗号解読',
    category: 'MEMORY',
    description: '一瞬だけ表示される暗証コードを正確に記憶し、テンキーまたはキーボードで連続入力する。',
    controls: '数字キー または 画面テンキー入力',
    accent: '#ff5252',
    difficultySummary: {
      easy: '4桁 / 2ラウンド / 記憶2.4秒',
      normal: '5桁 / 3ラウンド / 記憶2.1秒',
      hard: '6桁 / 3ラウンド / 記憶1.8秒',
      expert: '7桁 / 4ラウンド / 記憶1.6秒',
    },
  },
];

export const MINIGAME_MAP: Record<MinigameId, MinigameMeta> = MINIGAMES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<MinigameId, MinigameMeta>
);
