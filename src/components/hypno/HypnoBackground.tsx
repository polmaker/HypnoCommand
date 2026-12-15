'use client';

import React from 'react';

interface HypnoBackgroundProps {
  /** 0 - 100 の限界度合いに応じて発光強度・脈動を変化 */
  intensity?: number;
  /** 目隠し・視線固定モード等での強調表示 */
  focusMode?: boolean;
}

export function HypnoBackground({
  intensity = 20,
  focusMode = false,
}: HypnoBackgroundProps) {
  const glowOpacity = Math.min(0.55, 0.14 + (intensity / 100) * 0.36);
  const vignetteStrength = intensity >= 60 ? Math.min(0.82, ((intensity - 50) / 50) * 0.75) : 0;
  const highStress = intensity >= 75;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* ベースグラデーションオーラ */}
      <div
        className="absolute inset-0 transition-opacity duration-700"
        style={{
          background: `radial-gradient(circle at 50% 42%, rgba(255, 30, 138, ${glowOpacity}) 0%, rgba(157, 0, 255, ${glowOpacity * 0.65}) 35%, rgba(10, 5, 16, 0.96) 76%)`,
        }}
      />

      {/* 限界ゲージ上昇時の視界狭窄（紅紫ヴィネット） */}
      {vignetteStrength > 0 && (
        <div
          data-testid="stress-vignette"
          className={`absolute inset-0 transition-opacity duration-500 ${
            highStress ? 'animate-pulse' : ''
          }`}
          style={{
            boxShadow: `inset 0 0 120px 35px rgba(224, 17, 95, ${vignetteStrength})`,
          }}
        />
      )}

      {/* 75%以上で微細な走査線オーバーレイ */}
      {highStress && (
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255, 30, 138, 0.18) 3px)',
          }}
        />
      )}

      {/* 催眠波紋リング */}
      <div className="absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2">
        <div
          className="h-[340px] w-[340px] sm:h-[520px] sm:w-[520px] rounded-full border border-[#FF1E8A]/25 animate-hypno-ripple"
          style={{ animationDelay: '0s' }}
        />
        <div
          className="absolute inset-0 rounded-full border border-[#9D00FF]/25 animate-hypno-ripple"
          style={{ animationDelay: '1.8s' }}
        />
        <div
          className="absolute inset-0 rounded-full border border-[#E0115F]/20 animate-hypno-ripple"
          style={{ animationDelay: '3.6s' }}
        />
      </div>

      {/* 回転する同心円SVG */}
      <div
        className={`absolute left-1/2 top-[42%] -translate-x-1/2 -translate-y-1/2 transition-transform duration-1000 ${
          focusMode ? 'scale-110 opacity-80' : 'opacity-45'
        }`}
      >
        <svg
          viewBox="0 0 600 600"
          className="h-[520px] w-[520px] sm:h-[760px] sm:w-[760px] animate-hypno-slow"
        >
          {[45, 85, 125, 165, 205, 245, 285].map((r, idx) => (
            <circle
              key={r}
              cx="300"
              cy="300"
              r={r}
              fill="none"
              stroke={idx % 2 === 0 ? '#FF1E8A' : '#9D00FF'}
              strokeWidth={idx % 2 === 0 ? '1.4' : '1'}
              strokeDasharray={idx % 3 === 0 ? '10 8' : idx % 2 === 0 ? '24 12' : '4 10'}
              strokeOpacity={0.38 - idx * 0.035}
            />
          ))}
        </svg>

        <svg
          viewBox="0 0 400 400"
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[320px] w-[320px] sm:h-[460px] sm:w-[460px] animate-hypno-reverse"
        >
          {[40, 80, 120, 160].map((r, idx) => (
            <circle
              key={r}
              cx="200"
              cy="200"
              r={r}
              fill="none"
              stroke="#FF4DA6"
              strokeWidth="1"
              strokeDasharray="6 14"
              strokeOpacity={0.3 - idx * 0.05}
            />
          ))}
        </svg>
      </div>
    </div>
  );
}
