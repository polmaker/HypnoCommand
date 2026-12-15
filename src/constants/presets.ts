import { ReactionPreset, RouletteItem } from '@/types/hypno';

export const DEFAULT_ROULETTE_ITEMS: RouletteItem[] = [
  {
    id: 'preset-1',
    title: '寸止め（30秒キープ）',
    description: '限界ギリギリで動きを完全に止めさせる',
    durationSec: 30,
  },
  {
    id: 'preset-2',
    title: 'ゆっくり腰ふり（1分間）',
    description: '指定されたペースで動かし続けさせる',
    durationSec: 60,
  },
  {
    id: 'preset-3',
    title: '声我慢チャレンジ（1分間）',
    description: '絶対に声や吐息を漏らさずに耐えさせる',
    durationSec: 60,
  },
  {
    id: 'preset-4',
    title: 'おねだりコール',
    description: '次の指示を甘い言葉や指定のセリフで懇願させる（音声録音や写真送信を促す）',
  },
  {
    id: 'preset-5',
    title: 'ペースアップ（30秒全力）',
    description: '限界を煽るようにスピードを上げさせる',
    durationSec: 30,
  },
  {
    id: 'preset-6',
    title: 'ハンズオフ（20秒間触るの禁止）',
    description: '焦らし・放置プレイ',
    durationSec: 20,
  },
  {
    id: 'preset-7',
    title: '目隠し・視線固定',
    description: '画面の催眠エフェクトだけを見つめながら耐えさせる',
    durationSec: 45,
  },
  {
    id: 'preset-8',
    title: '指示側の自由命令（フリー枠）',
    description: '指示側がその場で好きな罰ゲームをテキストで追加指定',
  },
];

export const REACTION_PRESETS: ReactionPreset[] = [
  {
    id: 'react-calm-1',
    label: 'まだ全然余裕',
    level: 'calm',
    gaugeDelta: -8,
  },
  {
    id: 'react-calm-2',
    label: 'もっと強くてもいいよ',
    level: 'calm',
    gaugeDelta: -5,
  },
  {
    id: 'react-shaken-1',
    label: 'ちょっとヤバいかも…',
    level: 'shaken',
    gaugeDelta: 12,
  },
  {
    id: 'react-shaken-2',
    label: '声が出そう…',
    level: 'shaken',
    gaugeDelta: 15,
  },
  {
    id: 'react-shaken-3',
    label: '頭が真っ白になる',
    level: 'shaken',
    gaugeDelta: 18,
  },
  {
    id: 'react-limit-1',
    label: '少し休ませて…',
    level: 'limit',
    gaugeDelta: 20,
  },
  {
    id: 'react-limit-2',
    label: 'もう限界かも…',
    level: 'limit',
    gaugeDelta: 25,
  },
  {
    id: 'react-limit-3',
    label: '許して…',
    level: 'limit',
    gaugeDelta: 28,
  },
];

export const TIMER_OPTIONS = [
  { label: 'タイマーなし', value: 0 },
  { label: '15秒', value: 15 },
  { label: '30秒', value: 30 },
  { label: '1分', value: 60 },
  { label: '3分', value: 180 },
] as const;

export const ROULETTE_COLORS = [
  '#FF1E8A',
  '#9D00FF',
  '#E0115F',
  '#6B00B6',
  '#FF4DA6',
  '#7B2CBF',
  '#D90479',
  '#4C0082',
];
