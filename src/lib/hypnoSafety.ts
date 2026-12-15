export const HYPNO_SAFETY_TOKENS = {
  /** OLED Black Smearing 回避の非完全消灯ネイビーブラック */
  bgSafeHex: '#080A12',
  /** スパイラル・シアン（背景上 alpha 0.35 -> 合成 #11505F） */
  spiralCyanHex: '#22D3EE',
  spiralCyanAlpha: 0.35,
  /** スパイラル・バイオレット（背景上 alpha 0.45 -> 合成 #432F79） */
  spiralVioletHex: '#8B5CF6',
  spiralVioletAlpha: 0.45,
  /** 0.1 Hz 共鳴呼吸リング */
  breathingRingHex: '#A78BFA',
  /** 本文ナレーション */
  narrationHex: '#CBD5E1',
  /** 埋め込みコマンド強調色 */
  embeddedCommandHex: '#67E8F9',
  /** クリーン覚醒・グラウンディング暖色 */
  emergenceAmberHex: '#FCD34D',
  /** 空間周期幅（CSS px）：35cm視認で 0.55 cpd（安全上限 0.73 cpd 以下） */
  spiralCyclePx: 64,
  /** 点滅上限周波数 (Hz) */
  maxFlashHz: 3.0,
  /** 0.1 Hz 共鳴呼吸周期 (ms): 吸気 4,000ms + 呼気 6,000ms */
  breathingPeriodMs: 10000,
  inhaleMs: 4000,
  exhaleMs: 6000,
  /** 埋め込み語直前ポーズ (ms) */
  embeddedPauseMs: 350,
  /** 混乱法・再構造化ポーズ (ms) */
  confusionPauseMs: 1200,
} as const;

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function blendHexOverBg(
  fgHex: string,
  alpha: number,
  bgHex: string = HYPNO_SAFETY_TOKENS.bgSafeHex
): [number, number, number] {
  const [fr, fg, fb] = hexToRgb(fgHex);
  const [br, bg, bb] = hexToRgb(bgHex);
  return [
    Math.round(fr * alpha + br * (1 - alpha)),
    Math.round(fg * alpha + bg * (1 - alpha)),
    Math.round(fb * alpha + bb * (1 - alpha)),
  ];
}

export function computeRelativeLuminance(rgb: [number, number, number]): number {
  const normalize = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const [r, g, b] = rgb.map(normalize);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function computeRedRatio(rgb: [number, number, number]): number {
  const [r, g, b] = rgb;
  const sum = r + g + b;
  return sum === 0 ? 0 : r / sum;
}

export function computeCpdAtPhoneDistance(cyclePx: number): number {
  // 視距離 35cm, 論理幅 390px (6.8cm) -> 約 35.1 CSS px/deg
  const pxPerDeg = 35.1;
  return pxPerDeg / cyclePx;
}

export interface EricksonSegment {
  type: 'text' | 'embedded' | 'pause';
  value: string;
  pauseMs?: number;
}

/**
 * [[埋め込み語]] と {{pause:ms}} をパースするエリクソン言語パーサー
 */
export function parseEricksonText(input: string): EricksonSegment[] {
  const segments: EricksonSegment[] = [];
  const regex = /\[\[([^\]]+)\]\]|\{\{pause:(\d+)\}\}/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        value: input.slice(lastIndex, match.index),
      });
    }
    if (match[1] !== undefined) {
      segments.push({
        type: 'embedded',
        value: match[1],
        pauseMs: HYPNO_SAFETY_TOKENS.embeddedPauseMs,
      });
    } else if (match[2] !== undefined) {
      segments.push({
        type: 'pause',
        value: '',
        pauseMs: Math.min(5000, Math.max(200, Number(match[2]))),
      });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({
      type: 'text',
      value: input.slice(lastIndex),
    });
  }

  return segments;
}
