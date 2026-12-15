'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, ShieldCheck, Sun } from 'lucide-react';
import {
  HYPNO_SAFETY_TOKENS,
  parseEricksonText,
} from '@/lib/hypnoSafety';
import { soundEngine } from '@/lib/soundEngine';
import { HypnoTranceState } from '@/types/hypno';

interface HypnoTranceOverlayProps {
  trance: HypnoTranceState;
  reducedMotion?: boolean;
}

export function HypnoTranceOverlay({
  trance,
  reducedMotion = false,
}: HypnoTranceOverlayProps) {
  const [now, setNow] = useState<number>(() => Date.now());
  const [groundingOpen, setGroundingOpen] = useState(false);

  const isActive = Boolean(trance.active && trance.expiresAt);

  useEffect(() => {
    if (!isActive || !trance.expiresAt || groundingOpen) {
      soundEngine.stopDrone();
      return;
    }

    soundEngine.startDrone('induction');
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (trance.expiresAt) {
        const remSec = Math.ceil((trance.expiresAt - t) / 1000);
        if (remSec <= 4 && remSec > 0) {
          soundEngine.sweepTranceBand('emergence');
        } else if (trance.startedAt && t - trance.startedAt > 4000) {
          soundEngine.sweepTranceBand('deepening');
        }
        if (t >= trance.expiresAt) {
          soundEngine.stopDrone();
        }
      }
    }, 200);

    return () => {
      clearInterval(id);
      soundEngine.stopDrone();
    };
  }, [isActive, trance.expiresAt, trance.startedAt, groundingOpen]);

  // 新しいトランスが始まったら緊急グラウンディング表示をリセット
  const [lastStartedAt, setLastStartedAt] = useState<number | null>(null);
  if (trance.startedAt && trance.startedAt !== lastStartedAt) {
    setLastStartedAt(trance.startedAt);
    if (groundingOpen) setGroundingOpen(false);
  }

  const remainingSec =
    isActive && trance.expiresAt
      ? Math.max(0, Math.ceil((trance.expiresAt - now) / 1000))
      : 0;

  const isVisible = isActive && remainingSec > 0 && !groundingOpen;
  const isEmergence = remainingSec > 0 && remainingSec <= 4;

  // 0.1 Hz 共鳴呼吸フェーズ（吸気 4,000ms / 呼気 6,000ms）
  const elapsedInCycle = trance.startedAt
    ? (Math.max(0, now - trance.startedAt) % HYPNO_SAFETY_TOKENS.breathingPeriodMs)
    : 0;
  const isInhale = elapsedInCycle < HYPNO_SAFETY_TOKENS.inhaleMs;
  const breathScale = isInhale
    ? 0.72 + 0.28 * (elapsedInCycle / HYPNO_SAFETY_TOKENS.inhaleMs)
    : 1.0 -
      0.28 *
        ((elapsedInCycle - HYPNO_SAFETY_TOKENS.inhaleMs) /
          HYPNO_SAFETY_TOKENS.exhaleMs);

  const parsedSegments = parseEricksonText(trance.message);

  const handleEmergencyReset = () => {
    soundEngine.stopDrone();
    setGroundingOpen(true);
  };

  return (
    <>
      <AnimatePresence>
        {isVisible && (
          <motion.div
            key={trance.startedAt ?? 'trance'}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.37, 0, 0.63, 1] }}
            data-testid="hypno-trance-overlay"
            className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#080A12]/96 backdrop-blur-md px-6 text-center select-none"
          >
            {/* 0.1 Hz 共鳴呼吸リング + 一方向低速スパイラル */}
            <div className="relative flex items-center justify-center w-72 h-72 sm:w-96 sm:h-96">
              <svg
                viewBox="0 0 320 320"
                className={`w-full h-full opacity-80 ${
                  reducedMotion ? '' : 'animate-hypno-spiral'
                }`}
              >
                {[64, 128, 192, 256].map((d, i) => (
                  <circle
                    key={d}
                    cx="160"
                    cy="160"
                    r={d / 2}
                    fill="none"
                    stroke={
                      isEmergence
                        ? HYPNO_SAFETY_TOKENS.emergenceAmberHex
                        : i % 2 === 0
                          ? HYPNO_SAFETY_TOKENS.spiralCyanHex
                          : HYPNO_SAFETY_TOKENS.spiralVioletHex
                    }
                    strokeWidth="2.5"
                    strokeDasharray="24 14"
                    strokeOpacity={i % 2 === 0 ? 0.35 : 0.45}
                  />
                ))}
              </svg>

              {/* 0.1 Hz 共鳴呼吸ガイドリング (easeInOutSine) */}
              <div
                data-testid="breathing-guide-ring"
                className="absolute w-40 h-40 rounded-full border-2 flex flex-col items-center justify-center transition-transform duration-200 ease-linear"
                style={{
                  transform: `scale(${reducedMotion ? 0.9 : breathScale})`,
                  borderColor: isEmergence
                    ? HYPNO_SAFETY_TOKENS.emergenceAmberHex
                    : HYPNO_SAFETY_TOKENS.breathingRingHex,
                  backgroundColor: isEmergence
                    ? 'rgba(252, 211, 77, 0.12)'
                    : 'rgba(167, 139, 250, 0.12)',
                  boxShadow: isEmergence
                    ? '0 0 32px rgba(252, 211, 77, 0.35)'
                    : '0 0 32px rgba(139, 92, 246, 0.4)',
                }}
              >
                <Eye className="w-8 h-8 text-white/90 mb-1" />
                <span className="text-[11px] font-semibold tracking-wider text-slate-200/85">
                  {isInhale ? '吸って…' : 'ゆっくり吐いて…'}
                </span>
              </div>
            </div>

            {/* 誘導メッセージ（エリクソン埋め込み語強調対応） */}
            <div className="mt-6 space-y-3 max-w-md">
              <p
                className="text-xs font-bold tracking-[0.22em] uppercase"
                style={{
                  color: isEmergence
                    ? HYPNO_SAFETY_TOKENS.emergenceAmberHex
                    : '#67E8F9',
                }}
              >
                {isEmergence ? 'CLEAN EMERGENCE (覚醒移行)' : 'HYPNO TRANCE (0.1Hz 共鳴)'}
              </p>

              <p
                className="text-xl sm:text-2xl font-bold leading-relaxed text-[#CBD5E1]"
                data-testid="trance-message"
              >
                {isEmergence ? (
                  <span style={{ color: '#FCD34D' }}>
                    {`${6 - remainingSec}… ゆっくりと現実の感覚を取り戻します`}
                  </span>
                ) : (
                  parsedSegments.map((seg, idx) =>
                    seg.type === 'embedded' ? (
                      <span
                        key={idx}
                        className="font-black px-1 text-[#67E8F9] drop-shadow-[0_0_12px_rgba(103,232,249,0.7)]"
                      >
                        {seg.value}
                      </span>
                    ) : seg.type === 'pause' ? (
                      <span key={idx} className="inline-block w-3" />
                    ) : (
                      <span key={idx}>{seg.value}</span>
                    )
                  )
                )}
              </p>

              {/* トロクスラー順応を考慮した低コントラスト補助情報 */}
              <p className="text-xs font-mono text-[#94A3B8]/50">
                残り {remainingSec} 秒
              </p>
            </div>

            {/* 常設：緊急グラウンディング導線 */}
            <button
              type="button"
              onClick={handleEmergencyReset}
              data-testid="emergency-grounding-btn"
              className="mt-8 px-4 py-2 rounded-full border border-slate-500/35 bg-black/40 hover:bg-amber-500/20 text-xs text-slate-300/80 hover:text-amber-200 transition cursor-pointer flex items-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              今すぐ戻る（緊急リセット）
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 緊急グラウンディング（安全復帰）モーダル */}
      <AnimatePresence>
        {groundingOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            data-testid="emergency-grounding-screen"
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#181410]/98 px-6 text-center"
          >
            <div className="max-w-sm rounded-2xl border border-amber-400/50 bg-[#221B14] p-6 space-y-4 shadow-[0_0_32px_rgba(252,211,77,0.25)]">
              <Sun className="w-10 h-10 text-[#FCD34D] mx-auto" />
              <h2 className="text-lg font-black text-[#FCD34D]">
                グラウンディング（現実復帰）
              </h2>
              <p className="text-sm text-amber-100/90 leading-relaxed text-left">
                1. 大きく深呼吸をしてください。
                <br />
                2. 足の裏が床に触れている感覚を確かめてください。
                <br />
                3. 周囲にある物を3つ見て、今いる場所を確認してください。
              </p>
              <button
                type="button"
                onClick={() => setGroundingOpen(false)}
                data-testid="close-grounding-btn"
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-sm cursor-pointer"
              >
                落ち着いたので戻る
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
