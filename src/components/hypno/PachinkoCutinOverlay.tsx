'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Zap } from 'lucide-react';
import { soundEngine } from '@/lib/soundEngine';
import { triggerSafeVibrate } from '@/lib/useImmersiveLock';
import { PachinkoCutinEvent } from '@/types/hypno';

interface PachinkoCutinOverlayProps {
  cutin: PachinkoCutinEvent | null;
  reducedMotion?: boolean;
}

export function PachinkoCutinOverlay({
  cutin,
  reducedMotion = false,
}: PachinkoCutinOverlayProps) {
  const [now, setNow] = useState<number>(() => Date.now());
  const playedIdRef = useRef<string | null>(null);
  const fakeSecondPlayedRef = useRef<string | null>(null);

  const isFakeSequence =
    cutin?.kind === 'fake_approve' || cutin?.kind === 'finish_fake';
  const durationMs = isFakeSequence ? 3200 : 2200;

  useEffect(() => {
    if (!cutin) return;
    if (playedIdRef.current !== cutin.id) {
      playedIdRef.current = cutin.id;
      if (
        cutin.kind === 'extend' ||
        cutin.kind === 'finish_rewind' ||
        cutin.kind === 'rewrite' ||
        cutin.kind === 'freeze' ||
        cutin.kind === 'unfreeze'
      ) {
        soundEngine.playPachinkoSe('kyuin');
        triggerSafeVibrate([40, 60, 120]);
      } else if (cutin.kind === 'encore_roulette') {
        soundEngine.playPachinkoSe('reach');
        triggerSafeVibrate([80, 40, 80]);
      } else if (cutin.kind === 'fake_approve' || cutin.kind === 'finish_fake') {
        // 第1段階：一瞬だけ「よし！」のキュイン音
        soundEngine.playPachinkoSe('kyuin');
        triggerSafeVibrate(40);
      } else if (
        cutin.kind === 'sabotage_giveup' ||
        cutin.kind === 'finish_abort'
      ) {
        soundEngine.playPachinkoSe('fakeout');
        triggerSafeVibrate([100, 50, 140]);
      } else if (cutin.kind === 'nag_penalty') {
        soundEngine.playPachinkoSe('siren');
        triggerSafeVibrate([60, 40, 60, 40, 100]);
      }
    }

    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (
        (cutin.kind === 'fake_approve' || cutin.kind === 'finish_fake') &&
        t - cutin.createdAt >= 950 &&
        fakeSecondPlayedRef.current !== cutin.id
      ) {
        fakeSecondPlayedRef.current = cutin.id;
        soundEngine.playPachinkoSe('fakeout');
        triggerSafeVibrate([120, 60, 160]);
      }
    }, 80);

    return () => clearInterval(id);
  }, [cutin]);

  const elapsed = cutin ? Math.max(0, now - cutin.createdAt) : Infinity;
  const isVisible = Boolean(cutin && elapsed < durationMs);

  // フェイク許可の3フェーズ（0-850ms: 緑「よし♡ 解放!!」→ 850-1100ms: プチュン暗転 → 1100ms-: 赤黒裏切り）
  const fakeStage = isFakeSequence
    ? elapsed < 850
      ? 'bait'
      : elapsed < 1100
        ? 'blackout'
        : 'betray'
    : null;

  const isRainbow =
    cutin?.kind === 'extend' ||
    cutin?.kind === 'finish_rewind' ||
    cutin?.kind === 'encore_roulette' ||
    cutin?.kind === 'rewrite' ||
    fakeStage === 'bait';
  const isFreeze = cutin?.kind === 'freeze';

  if (!isVisible || !cutin) return null;

  return (
    <motion.div
      key={cutin.id}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reducedMotion ? 0.2 : 0.12 }}
      data-testid="pachinko-cutin-overlay"
      className={`fixed inset-0 z-50 pointer-events-none flex items-center justify-center px-4 overflow-hidden ${
        fakeStage === 'blackout' ? 'bg-black' : 'bg-black/55 backdrop-blur-[2px]'
      }`}
    >
          {/* 集中線風レインボー／ネオンフラッシュ背景 */}
          {!reducedMotion && fakeStage !== 'blackout' && (
            <div
              className="absolute inset-0 opacity-35 animate-pulse"
              style={{
                background: isRainbow
                  ? 'repeating-conic-gradient(from 0deg, rgba(255,30,138,0.45) 0deg 10deg, rgba(250,204,21,0.4) 10deg 20deg, rgba(34,211,238,0.45) 20deg 30deg, rgba(157,0,255,0.45) 30deg 40deg)'
                  : isFreeze
                    ? 'repeating-conic-gradient(from 0deg, rgba(34,211,238,0.4) 0deg 12deg, rgba(15,23,42,0.2) 12deg 24deg)'
                    : 'repeating-conic-gradient(from 0deg, rgba(244,63,94,0.5) 0deg 12deg, rgba(10,5,16,0.2) 12deg 24deg)',
              }}
            />
          )}

          {fakeStage === 'blackout' ? (
            <p className="relative z-10 text-2xl sm:text-4xl font-black tracking-[0.35em] text-white/90">
              プチュン…
            </p>
          ) : (
            <motion.div
              initial={reducedMotion ? { opacity: 0 } : { scale: 0.45, rotate: -6 }}
              animate={reducedMotion ? { opacity: 1 } : { scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 1.1 }}
              transition={{ type: 'spring', stiffness: 380, damping: 22 }}
              className={`relative z-10 w-full max-w-md rounded-3xl p-[3px] shadow-[0_0_50px_rgba(255,30,138,0.85)] ${
                isRainbow
                  ? 'bg-gradient-to-r from-[#FF1E8A] via-amber-300 via-emerald-300 to-cyan-400'
                  : isFreeze
                    ? 'bg-gradient-to-r from-cyan-400 via-sky-200 to-indigo-500'
                    : 'bg-gradient-to-r from-rose-600 via-[#FF1E8A] to-purple-600'
              }`}
            >
              <div className="rounded-[21px] bg-[#0B0612]/95 px-6 py-6 text-center space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/10 border border-white/25 text-[11px] font-black tracking-widest uppercase text-amber-200">
                  {isRainbow ? (
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  ) : (
                    <Zap className="w-3.5 h-3.5 text-rose-400" />
                  )}
                  {fakeStage === 'bait'
                    ? 'SUPER FEVER — 解放確定!?'
                    : fakeStage === 'betray'
                      ? 'BETRAYAL!! 裏切り復活!!'
                      : isRainbow
                        ? '激アツ確定演出!!'
                        : isFreeze
                          ? 'TIME FREEZE!!'
                          : 'WARNING!! 強制介入!!'}
                </div>

                <p
                  data-testid="pachinko-cutin-headline"
                  className={`text-2xl sm:text-4xl font-black tracking-tight leading-tight ${
                    fakeStage === 'bait'
                      ? 'text-emerald-300 drop-shadow-[0_0_18px_rgba(52,211,153,0.9)]'
                      : isRainbow
                        ? 'bg-gradient-to-r from-amber-200 via-[#FF4DA6] to-cyan-200 bg-clip-text text-transparent drop-shadow-[0_0_18px_rgba(255,30,138,0.85)]'
                        : isFreeze
                          ? 'text-cyan-200 drop-shadow-[0_0_18px_rgba(34,211,238,0.9)]'
                          : 'text-rose-200 drop-shadow-[0_0_18px_rgba(244,63,94,0.95)]'
                  }`}
                >
                  {fakeStage === 'bait' ? 'よし♡ 解放!!' : cutin.headline}
                </p>

                <p className="text-xs sm:text-sm font-bold text-pink-100/90">
                  {fakeStage === 'bait'
                    ? 'よく頑張ったね…解放してあげる♡'
                    : cutin.subline}
                </p>
              </div>
            </motion.div>
          )}
    </motion.div>
  );
}
