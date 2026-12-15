import { PresetPackId, ReactionPreset, RouletteItem } from '@/types/hypno';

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

export const HARD_ROULETTE_ITEMS: RouletteItem[] = [
  {
    id: 'hard-1',
    title: '限界寸止めループ（45秒）',
    description: '止める→再開を指示側のタイミングで繰り返し焦らし続ける',
    durationSec: 45,
  },
  {
    id: 'hard-2',
    title: '絶対無言・吐息禁止（90秒）',
    description: '少しでも声や吐息が漏れたら即座にペナルティ報告',
    durationSec: 90,
  },
  {
    id: 'hard-3',
    title: '超高速ペース強制（30秒）',
    description: '限界を無視して全力スピードで追い込み続ける',
    durationSec: 30,
  },
  {
    id: 'hard-4',
    title: 'おねだりボイス提出',
    description: '「もっと厳しくしてください」と甘い声で録音して送信',
  },
  {
    id: 'hard-5',
    title: '両手封印・放置（30秒）',
    description: '両手を頭の上や背中に回し、完全に触れるのを禁止',
    durationSec: 30,
  },
  {
    id: 'hard-6',
    title: '視線固定・呼吸同期',
    description: '画面の催眠リングだけを見つめ、指示側のペースで深呼吸',
    durationSec: 45,
  },
  {
    id: 'hard-7',
    title: '連続リアクション報告',
    description: '10秒ごとに今の恥ずかしい状態をリアクションボタンで申告',
    durationSec: 40,
  },
  {
    id: 'hard-8',
    title: '指示側の特別罰ゲーム',
    description: '指示側がその場で最も厳しい追加命令を指定',
  },
];

export const PET_SHAME_ROULETTE_ITEMS: RouletteItem[] = [
  {
    id: 'pet-1',
    title: '子犬モード（1分間）',
    description: '語尾に必ず「ワン」を付けて、音声録音で返事をする',
    durationSec: 60,
  },
  {
    id: 'pet-2',
    title: 'お座り・お手ポーズキープ',
    description: '指定されたペットの姿勢のまま、動いたら即報告する',
    durationSec: 45,
  },
  {
    id: 'pet-3',
    title: 'おあずけ（30秒絶対静止）',
    description: '「よし」と言われるまで一切の動き・反応を禁止',
    durationSec: 30,
  },
  {
    id: 'pet-4',
    title: '鳴き声テスト（ボイス送信）',
    description: '指定された動物（犬・猫など）の鳴き声を甘えて10秒録音',
  },
  {
    id: 'pet-5',
    title: '恥ずかしいセリフ復唱',
    description: '指示側が決めた羞恥セリフをそのまま声に出して録音送信',
  },
  {
    id: 'pet-6',
    title: 'ポーズ報告（写真送信）',
    description: '指定の恥ずかしいポーズをとり、確認写真を送る',
  },
  {
    id: 'pet-7',
    title: 'ご主人様への懇願コール',
    description: '「許してください」ではなく「もっと調教してください」と懇願',
  },
  {
    id: 'pet-8',
    title: 'ご主人様の自由調教',
    description: '指示側がその場で好きなロールプレイ命令を指定',
  },
];

export const ROULETTE_PACKS: Record<
  PresetPackId,
  { label: string; badge: string; items: RouletteItem[] }
> = {
  standard: {
    label: 'スタンダード',
    badge: '基本',
    items: DEFAULT_ROULETTE_ITEMS,
  },
  hard: {
    label: 'ハード追い込み',
    badge: 'HARD',
    items: HARD_ROULETTE_ITEMS,
  },
  pet_shame: {
    label: 'ペット・羞恥',
    badge: 'SHAME',
    items: PET_SHAME_ROULETTE_ITEMS,
  },
};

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
  { label: '5秒', value: 5 },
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

const DEGRADED_LABELS: Record<
  string,
  { mid: string; high: string; pet: string }
> = {
  'react-calm-1': {
    mid: 'あたま、ぼーっとする…',
    high: 'あっ…むりぃ…',
    pet: 'わんっ…！',
  },
  'react-calm-2': {
    mid: 'もっと強くても…',
    high: 'ごしゅじんさまぁ…',
    pet: 'もっとぉ…わんっ！',
  },
  'react-shaken-1': {
    mid: 'だめ、感じちゃう…',
    high: 'からだ、あつい…',
    pet: 'くぅん…だめぇ…',
  },
  'react-shaken-2': {
    mid: '声、がまんできない…',
    high: '声でちゃうぅ…',
    pet: 'あぅっ…！',
  },
  'react-shaken-3': {
    mid: 'なんにも考えられない…',
    high: 'あたま、まっしろ…',
    pet: 'まっしろ…わん…',
  },
  'react-limit-1': {
    mid: 'ちょっとだけ待って…',
    high: 'ゆるしてくだしゃい…',
    pet: 'やすませて…くぅん',
  },
  'react-limit-2': {
    mid: 'もうだめぇ…',
    high: 'げんかい…っ',
    pet: 'げんかい…わんっ',
  },
  'react-limit-3': {
    mid: 'お願い…',
    high: 'おねがいしますぅ…',
    pet: 'ごしゅじんさま…っ',
  },
};

export function getDegradedReactionLabel(
  preset: ReactionPreset,
  limitGauge: number,
  activePack: PresetPackId
): string {
  const effective =
    activePack === 'pet_shame' ? Math.max(limitGauge, 72) : limitGauge;
  const entry = DEGRADED_LABELS[preset.id];
  if (!entry) return preset.label;
  if (effective >= 90) return entry.pet;
  if (effective >= 70) return entry.high;
  if (effective >= 40) return entry.mid;
  return preset.label;
}
