'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { SubliminalBurst } from '@/types/hypno';

interface SubliminalOverlayProps {
  burst: SubliminalBurst | null;
}

export function SubliminalOverlay({ burst }: SubliminalOverlayProps) {
  if (!burst) return null;

  return (
    <motion.div
      key={burst.id}
      initial={{ opacity: 0.85, scale: 0.92 }}
      animate={{ opacity: 0, scale: 1.15 }}
      transition={{ duration: 0.55, ease: 'easeOut' }}
      data-testid="subliminal-overlay"
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center px-4 text-center"
    >
      <p className="text-4xl sm:text-6xl font-black tracking-wider text-[#FF1E8A] drop-shadow-[0_0_28px_rgba(255,30,138,0.95)]">
        {burst.text}
      </p>
    </motion.div>
  );
}
