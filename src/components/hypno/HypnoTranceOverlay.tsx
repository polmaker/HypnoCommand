'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye } from 'lucide-react';
import { soundEngine } from '@/lib/soundEngine';
import { HypnoTranceState } from '@/types/hypno';

interface HypnoTranceOverlayProps {
  trance: HypnoTranceState;
}

export function HypnoTranceOverlay({ trance }: HypnoTranceOverlayProps) {
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!trance.active || !trance.expiresAt) {
      soundEngine.stopDrone();
      return;
    }

    soundEngine.startDrone();
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (trance.expiresAt && t >= trance.expiresAt) {
        soundEngine.stopDrone();
      }
    }, 250);

    return () => {
      clearInterval(id);
      soundEngine.stopDrone();
    };
  }, [trance.active, trance.expiresAt]);

  const remainingSec =
    trance.active && trance.expiresAt
      ? Math.max(0, Math.ceil((trance.expiresAt - now) / 1000))
      : 0;

  const isVisible = trance.active && remainingSec > 0;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key={trance.startedAt ?? 'trance'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          data-testid="hypno-trance-overlay"
          className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#06020B]/95 backdrop-blur-md px-6 text-center select-none"
        >
          {/* 回転スパイラル SVG */}
          <div className="relative flex items-center justify-center w-72 h-72 sm:w-96 sm:h-96">
            <svg
              viewBox="0 0 300 300"
              className="w-full h-full animate-hypno-slow opacity-85"
            >
              {[25, 45, 65, 85, 105, 125, 142].map((r, i) => (
                <circle
                  key={r}
                  cx="150"
                  cy="150"
                  r={r}
                  fill="none"
                  stroke={i % 2 === 0 ? '#FF1E8A' : '#9D00FF'}
                  strokeWidth={i % 2 === 0 ? '3' : '2'}
                  strokeDasharray="18 10"
                />
              ))}
            </svg>

            {/* 呼吸ガイドリング */}
            <motion.div
              animate={{ scale: [0.75, 1.15, 0.75], opacity: [0.5, 0.9, 0.5] }}
              transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute w-32 h-32 rounded-full border-2 border-[#FF4DA6] bg-[#FF1E8A]/15 flex items-center justify-center shadow-[0_0_40px_rgba(255,30,138,0.6)]"
            >
              <Eye className="w-10 h-10 text-white" />
            </motion.div>
          </div>

          <div className="mt-6 space-y-3 max-w-md">
            <p className="text-xs font-bold tracking-[0.25em] uppercase text-[#FF4DA6]">
              HYPNO TRANCE MODE
            </p>
            <p
              className="text-2xl sm:text-3xl font-black text-white neon-text leading-snug"
              data-testid="trance-message"
            >
              {trance.message}
            </p>
            <p className="text-sm font-mono text-purple-200/80">
              残り {remainingSec} 秒 — 画面を見つめ続けてください
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
