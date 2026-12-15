'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Keyboard, Send, XCircle } from 'lucide-react';
import { soundEngine } from '@/lib/soundEngine';
import { RepeatChallenge } from '@/types/hypno';

interface RepeatChallengeModalProps {
  challenge: RepeatChallenge | null;
  onPass: (challengeId: string) => void;
  onFail: (challengeId: string) => void;
}

export function RepeatChallengeModal({
  challenge,
  onPass,
  onFail,
}: RepeatChallengeModalProps) {
  const [input, setInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());
  const failedSentRef = useRef<string | null>(null);

  const [lastId, setLastId] = useState<string | null>(null);
  if (challenge && challenge.id !== lastId) {
    setLastId(challenge.id);
    setInput('');
    setErrorMsg(null);
  }

  useEffect(() => {
    if (!challenge || challenge.status !== 'pending') return;

    const id = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= challenge.deadlineAt && failedSentRef.current !== challenge.id) {
        failedSentRef.current = challenge.id;
        soundEngine.playAlert();
        onFail(challenge.id);
      }
    }, 100);

    return () => clearInterval(id);
  }, [challenge, onFail]);

  const isVisible = Boolean(challenge && challenge.status === 'pending');
  const totalMs = challenge ? challenge.durationSec * 1000 : 20000;
  const remainingMs = challenge ? Math.max(0, challenge.deadlineAt - now) : 0;
  const pct = Math.max(0, Math.min(100, (remainingMs / totalMs) * 100));
  const remainingSec = (remainingMs / 1000).toFixed(1);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    soundEngine.unlock();

    if (input.trim() === challenge.targetPhrase.trim()) {
      setErrorMsg(null);
      onPass(challenge.id);
    } else {
      soundEngine.playAlert();
      setErrorMsg('一字一句そのまま入力しなさい！');
      setInput('');
    }
  };

  return (
    <AnimatePresence>
      {isVisible && challenge && (
        <motion.div
          key={challenge.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          data-testid="repeat-challenge-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm px-4"
        >
          <motion.form
            onSubmit={handleSubmit}
            initial={{ scale: 0.92, y: 12 }}
            animate={
              errorMsg
                ? { scale: 1, y: 0, x: [0, -8, 8, -6, 6, 0] }
                : { scale: 1, y: 0, x: 0 }
            }
            className="w-full max-w-sm rounded-2xl border-2 border-[#9D00FF] bg-[#140A1F] p-6 text-center space-y-4 shadow-[0_0_40px_rgba(157,0,255,0.6)]"
          >
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#9D00FF]/20 border border-[#9D00FF]/50 text-xs font-black text-purple-200">
              <Keyboard className="w-4 h-4 text-[#FF4DA6]" />
              思考上書き・強制復唱
            </div>

            <p className="text-xs text-purple-200/80">
              下の言葉をそのまま自分の指で打ち込みなさい
            </p>

            <div
              data-testid="repeat-target-phrase"
              className="rounded-xl bg-black/60 border border-[#FF1E8A]/40 px-4 py-3 text-lg font-black text-white neon-text select-none"
            >
              {challenge.targetPhrase}
            </div>

            <div className="space-y-1">
              <div className="h-2 w-full rounded-full bg-black/70 overflow-hidden border border-white/10">
                <div
                  className="h-full bg-gradient-to-r from-[#9D00FF] to-[#FF1E8A] transition-all duration-100"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="text-xs font-mono text-pink-200">
                残り {remainingSec} 秒
              </p>
            </div>

            {errorMsg && (
              <p
                data-testid="repeat-error-msg"
                className="text-xs font-bold text-rose-400 flex items-center justify-center gap-1"
              >
                <XCircle className="w-3.5 h-3.5" />
                {errorMsg}
              </p>
            )}

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onPaste={(e) => e.preventDefault()}
              placeholder="ここに入力（コピペ禁止）"
              data-testid="repeat-input"
              autoFocus
              className="w-full rounded-xl bg-black/70 border border-purple-400/40 px-3.5 py-2.5 text-sm text-white placeholder:text-purple-300/40 focus:outline-none focus:border-[#FF1E8A]"
            />

            <button
              type="submit"
              data-testid="repeat-submit-btn"
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#9D00FF] to-[#FF1E8A] hover:brightness-110 text-white font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              復唱して服従する
            </button>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
