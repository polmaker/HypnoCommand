'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface FlashOverlayProps {
  triggerAt: number | null;
  variant?: 'command' | 'intense' | 'gameover';
  reducedMotion?: boolean;
}

export function FlashOverlay({
  triggerAt,
  variant = 'command',
  reducedMotion = false,
}: FlashOverlayProps) {
  if (reducedMotion) return null;

  const isIntense = variant === 'intense';
  const isGameOver = variant === 'gameover';

  return (
    <AnimatePresence>
      {triggerAt !== null && (
        <motion.div
          key={triggerAt}
          initial={{ opacity: isIntense ? 0.55 : 0.45 }}
          animate={
            isIntense
              ? { opacity: [0.55, 0.15, 0.45, 0] } // 3Hz未満・安全輝度差の2段パルス
              : { opacity: 0 }
          }
          exit={{ opacity: 0 }}
          transition={{
            duration: isGameOver ? 0.95 : isIntense ? 0.85 : 0.45,
            ease: [0.37, 0, 0.63, 1],
          }}
          className="pointer-events-none fixed inset-0 z-50"
          style={{
            background: isGameOver
              ? 'radial-gradient(circle, rgba(255,30,138,0.65) 0%, rgba(139,92,246,0.4) 60%, transparent 100%)'
              : isIntense
                ? 'radial-gradient(circle, rgba(255,30,138,0.5) 0%, rgba(139,92,246,0.3) 55%, transparent 100%)'
                : 'radial-gradient(circle, rgba(34,211,238,0.28) 0%, rgba(139,92,246,0.22) 60%, transparent 100%)',
          }}
        />
      )}
    </AnimatePresence>
  );
}
