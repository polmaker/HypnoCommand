'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface FlashOverlayProps {
  triggerAt: number | null;
  variant?: 'command' | 'intense' | 'gameover';
}

export function FlashOverlay({ triggerAt, variant = 'command' }: FlashOverlayProps) {
  const isIntense = variant === 'intense';
  const isGameOver = variant === 'gameover';

  return (
    <AnimatePresence>
      {triggerAt !== null && (
        <motion.div
          key={triggerAt}
          initial={{ opacity: isIntense ? 0.9 : 0.72 }}
          animate={
            isIntense
              ? { opacity: [0.9, 0.1, 0.85, 0.05, 0.65, 0] }
              : { opacity: 0 }
          }
          exit={{ opacity: 0 }}
          transition={{
            duration: isGameOver ? 0.95 : isIntense ? 0.65 : 0.42,
            ease: 'easeOut',
          }}
          className="pointer-events-none fixed inset-0 z-50"
          style={{
            background: isGameOver
              ? 'radial-gradient(circle, rgba(255,30,138,0.85) 0%, rgba(224,17,95,0.5) 55%, rgba(157,0,255,0.4) 100%)'
              : isIntense
                ? 'radial-gradient(circle, rgba(255,0,76,0.8) 0%, rgba(255,30,138,0.55) 50%, rgba(157,0,255,0.35) 100%)'
                : 'radial-gradient(circle, rgba(255,30,138,0.45) 0%, rgba(157,0,255,0.22) 60%, transparent 100%)',
          }}
        />
      )}
    </AnimatePresence>
  );
}
