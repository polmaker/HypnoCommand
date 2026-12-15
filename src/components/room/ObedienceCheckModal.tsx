'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertOctagon, CheckCircle2 } from 'lucide-react';
import { soundEngine } from '@/lib/soundEngine';
import { ObedienceCheck } from '@/types/hypno';

interface ObedienceCheckModalProps {
  check: ObedienceCheck | null;
  onRespond: (checkId: string) => void;
  onFail: (checkId: string) => void;
}

export function ObedienceCheckModal({
  check,
  onRespond,
  onFail,
}: ObedienceCheckModalProps) {
  const [now, setNow] = useState<number>(() => Date.now());
  const failedSentRef = useRef<string | null>(null);

  useEffect(() => {
    if (!check || check.status !== 'pending') return;

    const id = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= check.deadlineAt && failedSentRef.current !== check.id) {
        failedSentRef.current = check.id;
        soundEngine.playAlert();
        onFail(check.id);
      }
    }, 100);

    return () => clearInterval(id);
  }, [check, onFail]);

  const isVisible = Boolean(check && check.status === 'pending');
  const totalMs = check ? check.durationSec * 1000 : 5000;
  const remainingMs = check ? Math.max(0, check.deadlineAt - now) : 0;
  const pct = Math.max(0, Math.min(100, (remainingMs / totalMs) * 100));
  const remainingSec = (remainingMs / 1000).toFixed(1);

  return (
    <AnimatePresence>
      {isVisible && check && (
        <motion.div
          key={check.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          data-testid="obedience-check-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm px-4"
        >
          <motion.div
            initial={{ scale: 0.9, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            className="w-full max-w-sm rounded-2xl border-2 border-[#FF1E8A] bg-[#140A1F] p-6 text-center space-y-4 shadow-[0_0_40px_rgba(255,30,138,0.65)]"
          >
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/50 text-xs font-black text-rose-200 animate-pulse">
              <AlertOctagon className="w-4 h-4 text-rose-400" />
              緊急服従チェック
            </div>

            <p
              className="text-xl font-black text-white neon-text"
              data-testid="obedience-prompt-text"
            >
              {check.promptText}
            </p>

            {/* 残り時間バー */}
            <div className="space-y-1">
              <div className="h-2.5 w-full rounded-full bg-black/70 overflow-hidden border border-white/10">
                <div
                  className="h-full bg-gradient-to-r from-[#FF1E8A] to-rose-500 transition-all duration-100"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="text-xs font-mono text-pink-200">
                残り {remainingSec} 秒以内に応答せよ
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                onRespond(check.id);
              }}
              data-testid="obedience-respond-btn"
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#FF1E8A] to-[#9D00FF] hover:brightness-110 text-white font-black text-base shadow-[0_0_20px_rgba(255,30,138,0.5)] flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
            >
              <CheckCircle2 className="w-5 h-5" />
              {check.requiredLabel}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
