'use client';

import React from 'react';

interface HypnoBackgroundProps {
  /** 0 - 100 の限界度合いに応じて発光強度・脈動を変化 */
  intensity?: number;
  /** 目隠し・視線固定モード等での強調表示 */
  focusMode?: boolean;
  /** 低刺激モード（回転停止） */
  reducedMotion?: boolean;
}

export function HypnoBackground({
  intensity = 20,
  focusMode = false,
  reducedMotion = false,
}: HypnoBackgroundProps) {
  const glowOpacity = Math.min(0.45, 0.14 + (intensity / 100) * 0.28);
  const vignetteStrength =
    intensity >= 60 ? Math.min(0.75, ((intensity - 50) / 50) * 0.65) : 0;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#080A12]"
    >
      {/* ベースグラデーションオーラ（OLEDブラックスミア回避の極暗ネイビー基盤） */}
      <div
        className="absolute inset-0 transition-opacity duration-700"
        style={{
          background: `radial-gradient(circle at 50% 42%, rgba(139, 92, 246, ${glowOpacity * 0.65}) 0%, rgba(34, 211, 238, ${glowOpacity * 0.25}) 32%, rgba(8, 10, 18, 0.96) 76%)`,
        }}
      />

      {/* 限界ゲージ上昇時の穏やかな視界狭窄（ヴィネット） */}
      {vignetteStrength > 0 && (
        <div
          data-testid="stress-vignette"
          className="absolute inset-0 transition-opacity duration-700"
          style={{
            boxShadow: `inset 0 0 130px 40px rgba(224, 17, 95, ${vignetteStrength})`,
          }}
        />
      )}

      {/* 一方向定速回転の低コントラスト同心円SVG（VIMS・パターン・グレア回避） */}
      <div
        className={`absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 transition-transform duration-1000 ${
          focusMode ? 'scale-105 opacity-75' : 'opacity-45'
        }`}
      >
        <svg
          viewBox="0 0 640 640"
          className={`h-[520px] w-[520px] sm:h-[760px] sm:w-[760px] ${
            reducedMotion ? '' : 'animate-hypno-slow'
          }`}
        >
          {/* 空間周期 64px (>= 48px で 0.55 cpd 以下の安全域を維持) */}
          {[64, 128, 192, 256, 304].map((r, idx) => (
            <circle
              key={r}
              cx="320"
              cy="320"
              r={r}
              fill="none"
              stroke={idx % 2 === 0 ? '#22D3EE' : '#8B5CF6'}
              strokeWidth="2"
              strokeDasharray={idx % 2 === 0 ? '28 18' : '16 20'}
              strokeOpacity={idx % 2 === 0 ? 0.35 : 0.45}
            />
          ))}
        </svg>
      </div>
    </div>
  );
}
