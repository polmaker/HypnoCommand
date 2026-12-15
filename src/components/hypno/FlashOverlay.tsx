'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface FlashOverlayProps {
  triggerAt: number | null;
  variant?: 'command' | 'gameover';
}

export function FlashOverlay({ triggerAt, variant = 'command' }: FlashOverlayProps) {
  return (
    <AnimatePresence>
      {triggerAt !== null && (
        <motion.div
          key={triggerAt}
          initial={{ opacity: 0.72 }}
          animate={{ opacity: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: variant === 'gameover' ? 0.95 : 0.42, ease: 'easeOut' }}
          className="pointer-events-none fixed inset-0 z-50"
          style={{
            background:
              variant === 'gameover'
                ? 'radial-gradient(circle, rgba(255,30,138,0.85) 0%, rgba(224,17,95,0.5) 55%, rgba(157,0,255,0.4) 100%)'
                : 'radial-gradient(circle, rgba(255,30,138,0.45) 0%, rgba(157,0,255,0.22) 60%, transparent 100%)',
          }}
        />
      )}
    </AnimatePresence>
  );
}
