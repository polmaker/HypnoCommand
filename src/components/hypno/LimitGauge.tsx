'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { HeartPulse } from 'lucide-react';

interface LimitGaugeProps {
  value: number; // 0 - 100
  compact?: boolean;
}

export function LimitGauge({ value, compact = false }: LimitGaugeProps) {
  const clamped = Math.max(0, Math.min(100, value));

  const status =
    clamped >= 75
      ? {
          label: '限界寸前',
          color: '#FF1E8A',
          gradient: 'from-[#9D00FF] via-[#FF1E8A] to-[#FF0040]',
          beatDuration: 0.55,
        }
      : clamped >= 40
        ? {
            label: '動揺・高揚',
            color: '#FF4DA6',
            gradient: 'from-[#7B2CBF] via-[#E0115F] to-[#FF1E8A]',
            beatDuration: 0.9,
          }
        : {
            label: '余裕あり',
            color: '#9D00FF',
            gradient: 'from-[#4C0082] via-[#7B2CBF] to-[#9D00FF]',
            beatDuration: 1.4,
          };

  return (
    <div
      className={`glass-panel rounded-2xl ${compact ? 'px-3.5 py-2.5' : 'p-4'}`}
      data-testid="limit-gauge"
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <motion.div
            animate={{ scale: [1, 1.24, 1, 1.14, 1] }}
            transition={{
              duration: status.beatDuration,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            style={{ color: status.color }}
          >
            <HeartPulse className="w-5 h-5" />
          </motion.div>
          <span className="text-xs sm:text-sm font-semibold tracking-wider uppercase text-purple-200/90">
            限界ゲージ
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span
            className="text-xs font-medium px-2 py-0.5 rounded-full border"
            style={{
              color: status.color,
              borderColor: `${status.color}55`,
              backgroundColor: `${status.color}1A`,
            }}
          >
            {status.label}
          </span>
          <span className="font-mono text-sm font-bold text-white">
            {Math.round(clamped)}%
          </span>
        </div>
      </div>

      <div className="relative h-3 w-full overflow-hidden rounded-full bg-black/60 border border-white/10">
        <motion.div
          className={`h-full rounded-full bg-gradient-to-r ${status.gradient}`}
          initial={false}
          animate={{ width: `${clamped}%` }}
          transition={{ type: 'spring', stiffness: 120, damping: 18 }}
          style={{
            boxShadow: `0 0 14px ${status.color}`,
          }}
        />
      </div>
    </div>
  );
}
