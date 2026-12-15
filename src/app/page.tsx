'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Eye, Lock, Sparkles, Zap } from 'lucide-react';
import { HypnoBackground } from '@/components/hypno/HypnoBackground';

function generateRoomId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

export default function HomePage() {
  const router = useRouter();
  const [creating, setCreating] = useState(false);

  const handleCreateRoom = () => {
    if (creating) return;
    setCreating(true);
    const roomId = generateRoomId();
    router.push(`/room/${roomId}?host=1`);
  };

  return (
    <main className="relative min-h-dvh flex flex-col items-center justify-center px-4 py-10 overflow-hidden">
      <HypnoBackground intensity={30} />

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="relative z-10 w-full max-w-md flex flex-col items-center text-center gap-7"
      >
        {/* 催眠モチーフエンブレム */}
        <div className="relative flex items-center justify-center w-28 h-28">
          <div className="absolute inset-0 rounded-full border-2 border-[#FF1E8A]/60 animate-ping opacity-25" />
          <div className="absolute inset-2 rounded-full border border-[#9D00FF]/70 animate-hypno-slow" />
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#FF1E8A] via-[#E0115F] to-[#9D00FF] flex items-center justify-center shadow-[0_0_32px_rgba(255,30,138,0.65)]">
            <Eye className="w-10 h-10 text-white" />
          </div>
        </div>

        <div className="space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold tracking-widest uppercase bg-[#FF1E8A]/15 border border-[#FF1E8A]/40 text-pink-200">
            <Sparkles className="w-3.5 h-3.5 text-[#FF1E8A]" />
            1 on 1 Realtime Command Game
          </span>
          <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-white neon-text">
            HypnoCommand
          </h1>
          <p className="text-sm sm:text-base text-purple-200/80 leading-relaxed">
            特定の2人だけがリアルタイムで繋がる。
            <br />
            「指示する側」と「される側」に分かれて遊ぶ、
            <br className="hidden sm:inline" />
            ログイン不要の心理・指令ゲーム。
          </p>
        </div>

        {/* メインCTA */}
        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={handleCreateRoom}
          disabled={creating}
          data-testid="create-room-btn"
          className="w-full py-4 px-6 rounded-2xl font-bold text-lg text-white bg-gradient-to-r from-[#FF1E8A] via-[#E0115F] to-[#9D00FF] shadow-[0_0_28px_rgba(255,30,138,0.55)] hover:brightness-110 transition flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
        >
          <Zap className="w-5 h-5" />
          {creating ? 'ルームを生成中…' : '新しい部屋を作る'}
        </motion.button>

        {/* 特徴カード */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
          <div className="glass-panel rounded-xl p-3.5 space-y-1">
            <p className="text-xs font-bold text-[#FF4DA6] flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" />
              URL共有で即開始
            </p>
            <p className="text-xs text-purple-200/75 leading-relaxed">
              アカウント登録やログインは不要。発行されたURLを相手に送るだけですぐ繋がります。
            </p>
          </div>
          <div className="glass-panel rounded-xl p-3.5 space-y-1">
            <p className="text-xs font-bold text-purple-300 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              履歴は一切保存しない
            </p>
            <p className="text-xs text-purple-200/75 leading-relaxed">
              命令・リアクション・音声や写真はDBに保存されず、部屋を閉じると即座に破棄されます。
            </p>
          </div>
        </div>
      </motion.div>
    </main>
  );
}
