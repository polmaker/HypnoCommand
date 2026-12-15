'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { MindFloodState } from '@/types/hypno';

interface MindFloodOverlayProps {
  mindFlood: MindFloodState;
  reducedMotion?: boolean;
}

const SLOTS = [
  { top: '12%', left: '8%', rotate: -6, size: 'text-xl sm:text-2xl', dur: 3.1, delay: 0 },
  { top: '22%', right: '10%', rotate: 5, size: 'text-2xl sm:text-3xl', dur: 3.6, delay: 0.7 },
  { top: '44%', left: '6%', rotate: 4, size: 'text-lg sm:text-xl', dur: 2.9, delay: 1.3 },
  { top: '56%', right: '8%', rotate: -5, size: 'text-2xl sm:text-3xl', dur: 3.4, delay: 0.4 },
  { top: '72%', left: '14%', rotate: -4, size: 'text-xl sm:text-2xl', dur: 3.8, delay: 1.8 },
  { top: '80%', right: '14%', rotate: 6, size: 'text-lg sm:text-xl', dur: 3.2, delay: 1.0 },
];

export function MindFloodOverlay({
  mindFlood,
  reducedMotion = false,
}: MindFloodOverlayProps) {
  if (!mindFlood.active || mindFlood.words.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      data-testid="mind-flood-overlay"
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
    >
      {SLOTS.map((slot, idx) => {
        const word = mindFlood.words[idx % mindFlood.words.length];
        return (
          <motion.div
            key={`${idx}-${word}`}
            className={`absolute font-black tracking-wider ${slot.size} ${
              idx % 2 === 0 ? 'text-[#FF4DA6]/60' : 'text-[#67E8F9]/55'
            }`}
            style={{
              top: slot.top,
              left: slot.left,
              right: slot.right,
              transform: `rotate(${slot.rotate}deg)`,
              textShadow: '0 0 18px rgba(255, 30, 138, 0.45)',
            }}
            animate={
              reducedMotion
                ? { opacity: 0.35 }
                : { opacity: [0.08, 0.65, 0.08], scale: [0.96, 1.04, 0.96] }
            }
            transition={{
              duration: slot.dur,
              delay: slot.delay,
              repeat: Infinity,
              ease: [0.37, 0, 0.63, 1],
            }}
          >
            {word}
          </motion.div>
        );
      })}
    </div>
  );
}
