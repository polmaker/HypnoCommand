'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Flame, Heart, ShieldCheck, Snowflake, Sparkles } from 'lucide-react';
import { soundEngine } from '@/lib/soundEngine';
import { triggerSafeVibrate } from '@/lib/useImmersiveLock';
import { FinishCountdownState } from '@/types/hypno';

interface FinishCountdownOverlayProps {
  countdown: FinishCountdownState;
  reducedMotion?: boolean;
  onResolveZero: () => void;
  onPlea: () => void;
  onDismiss: () => void;
}

export function FinishCountdownOverlay({
  countdown,
  reducedMotion = false,
  onResolveZero,
  onPlea,
  onDismiss,
}: FinishCountdownOverlayProps) {
  const [now, setNow] = useState<number>(() => Date.now());
  const resolvedExpiresRef = useRef<number | null>(null);
  const lastBeepSecRef = useRef<number | null>(null);
  const fanfareIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!countdown.active) return;

    if (
      countdown.status === 'granted' &&
      countdown.id &&
      fanfareIdRef.current !== countdown.id
    ) {
      fanfareIdRef.current = countdown.id;
      soundEngine.playPachinkoSe('fanfare');
      triggerSafeVibrate([80, 50, 120, 50, 200]);
    }

    if (countdown.status !== 'counting' || !countdown.expiresAt) return;

    const targetExp = countdown.expiresAt;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      const remSec = Math.max(0, Math.ceil((targetExp - t) / 1000));
      if (remSec > 0 && remSec <= 10 && lastBeepSecRef.current !== remSec) {
        lastBeepSecRef.current = remSec;
        soundEngine.playCountdownBeep(remSec <= 3);
        if (remSec <= 3) {
          triggerSafeVibrate(30);
        }
      }
      if (t >= targetExp && resolvedExpiresRef.current !== targetExp) {
        resolvedExpiresRef.current = targetExp;
        onResolveZero();
      }
    }, 100);

    return () => clearInterval(id);
  }, [countdown.active, countdown.status, countdown.expiresAt, countdown.id, onResolveZero]);

  if (!countdown.active || countdown.status === 'idle') return null;

  const isFrozen = countdown.status === 'frozen';
  const isGranted = countdown.status === 'granted';
  const remainingMs = isGranted
    ? 0
    : isFrozen
      ? Math.max(1000, countdown.pausedRemainingMs ?? 1000)
      : countdown.expiresAt
        ? Math.max(0, countdown.expiresAt - now)
        : 0;
  const remainingSec = Math.ceil(remainingMs / 1000);
  const totalMs = Math.max(1000, countdown.durationSec * 1000);
  const progressPct = Math.max(0, Math.min(100, (remainingMs / totalMs) * 100));
  const isClimax = !isFrozen && !isGranted && remainingSec <= 3 && remainingSec > 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      data-testid="finish-countdown-overlay"
      className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#080510]/94 backdrop-blur-md px-5 text-center select-none overflow-hidden"
    >
      {/* パチンコ風背景グラデーション */}
      {!reducedMotion && (isGranted || isClimax) && (
        <div
          className="absolute inset-0 opacity-30 animate-pulse pointer-events-none"
          style={{
            background:
              'repeating-conic-gradient(from 0deg, rgba(255,30,138,0.45) 0deg 12deg, rgba(250,204,21,0.4) 12deg 24deg, rgba(34,211,238,0.4) 24deg 36deg)',
          }}
        />
      )}

      <div
        className={`relative z-10 w-full max-w-md rounded-3xl p-[3px] shadow-[0_0_50px_rgba(255,30,138,0.65)] ${
          isGranted
            ? 'bg-gradient-to-r from-[#FF1E8A] via-amber-300 via-emerald-300 to-cyan-400'
            : isFrozen
              ? 'bg-gradient-to-r from-cyan-400 via-sky-200 to-indigo-500'
              : isClimax
                ? 'bg-gradient-to-r from-amber-300 via-[#FF1E8A] to-cyan-300'
                : 'bg-gradient-to-r from-[#FF1E8A] to-[#9D00FF]'
        }`}
      >
        <div className="rounded-[21px] bg-[#0B0612]/95 px-6 py-7 space-y-5">
          {/* ステータスバッジ */}
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-black tracking-widest uppercase text-amber-200">
            {isGranted ? (
              <>
                <Sparkles className="w-4 h-4 text-amber-300" />
                FINISH 許可!!
              </>
            ) : isFrozen ? (
              <>
                <Snowflake className="w-4 h-4 text-cyan-300" />
                寸止め FREEZE 中!!
              </>
            ) : (
              <>
                <Flame className="w-4 h-4 text-[#FF4DA6]" />
                FINISH COUNTDOWN
              </>
            )}
          </div>

          {isGranted ? (
            <div className="space-y-4">
              <motion.p
                initial={reducedMotion ? false : { scale: 0.6 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                data-testid="finish-granted-headline"
                className="text-3xl sm:text-5xl font-black bg-gradient-to-r from-amber-200 via-[#FF4DA6] to-cyan-200 bg-clip-text text-transparent drop-shadow-[0_0_24px_rgba(255,30,138,0.9)]"
              >
                イっていいよ♡
              </motion.p>
              <p className="text-sm font-bold text-pink-100">
                ご主人様からのフィニッシュ許可が下りました！
              </p>
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  triggerSafeVibrate(40);
                  onDismiss();
                }}
                data-testid="finish-dismiss-btn"
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#FF1E8A] via-amber-400 to-cyan-400 hover:brightness-110 text-black font-black text-base shadow-[0_0_24px_rgba(255,30,138,0.6)] flex items-center justify-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-5 h-5" />
                イきました♡（報告して閉じる）
              </button>
            </div>
          ) : (
            <>
              <p className="text-sm font-bold text-pink-100">
                {isFrozen
                  ? 'ご主人様が再開するまで絶対にイくな♡'
                  : countdown.message}
              </p>

              {/* 特大カウント数字 */}
              <motion.div
                key={remainingSec}
                initial={reducedMotion ? false : { scale: 1.25 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.16 }}
                data-testid="finish-countdown-number"
                className={`font-mono text-7xl sm:text-8xl font-black leading-none ${
                  isFrozen
                    ? 'text-cyan-200 drop-shadow-[0_0_24px_rgba(34,211,238,0.85)]'
                    : isClimax
                      ? 'bg-gradient-to-r from-amber-200 via-[#FF4DA6] to-cyan-200 bg-clip-text text-transparent drop-shadow-[0_0_24px_rgba(255,30,138,0.95)]'
                      : 'text-white neon-text'
                }`}
              >
                {remainingSec}
              </motion.div>

              {/* プログレスバー */}
              <div className="h-2.5 w-full rounded-full bg-black/70 overflow-hidden border border-white/15">
                <div
                  className={`h-full transition-all duration-100 ${
                    isFrozen
                      ? 'bg-gradient-to-r from-cyan-400 to-sky-200'
                      : 'bg-gradient-to-r from-[#FF1E8A] via-amber-300 to-cyan-300'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {/* M側おねだり連打ボタン */}
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  triggerSafeVibrate(20);
                  onPlea();
                }}
                data-testid="finish-plea-btn"
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#FF1E8A]/85 to-[#9D00FF]/85 hover:brightness-110 active:scale-[0.98] text-white font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Heart className="w-4 h-4 fill-current" />
                お願い、止めないで…♡（{countdown.pleaCount}回）
              </button>
            </>
          )}
        </div>
      </div>

      {/* 安全復帰導線 */}
      {!isGranted && (
        <button
          type="button"
          onClick={onDismiss}
          data-testid="finish-safe-exit-btn"
          className="relative z-10 mt-6 px-4 py-1.5 rounded-full border border-slate-500/35 bg-black/45 hover:bg-amber-500/20 text-[11px] text-slate-300/75 hover:text-amber-200 transition flex items-center gap-1.5 cursor-pointer"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          安全中断して閉じる
        </button>
      )}
    </motion.div>
  );
}
