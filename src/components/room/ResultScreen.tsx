'use client';

import React from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  Clock,
  Crown,
  LogOut,
  MessageSquareHeart,
  RefreshCw,
  Repeat,
  Trophy,
} from 'lucide-react';
import { Role, RoomState } from '@/types/hypno';

interface ResultScreenProps {
  myRole: Role | null;
  state: RoomState;
  onRestart: (swapRoles: boolean) => void;
  onCloseRoom: () => void;
}

function formatDuration(startedAt: number | null, endedAt: number | null): string {
  if (!startedAt || !endedAt) return '0秒';
  const sec = Math.max(1, Math.floor((endedAt - startedAt) / 1000));
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return min > 0 ? `${min}分${rem}秒` : `${rem}秒`;
}

function computeResultTitle(state: RoomState): string {
  if (state.activePack === 'pet_shame') return '従順なペット調教完了';
  if (state.mediaItems.length >= 2) return '恥ずかしい報告の虜';
  if (state.stats.commandCount >= 5) return '命令中毒の服従者';
  const sec =
    state.stats.startedAt && state.stats.endedAt
      ? (state.stats.endedAt - state.stats.startedAt) / 1000
      : 0;
  if (sec >= 120) return '鉄壁の我慢強さ';
  return '完全敗北の虜';
}

export function ResultScreen({
  myRole,
  state,
  onRestart,
  onCloseRoom,
}: ResultScreenProps) {
  const isDominantWin = myRole === 'S';
  const enduranceTime = formatDuration(state.stats.startedAt, state.stats.endedAt);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.45 }}
      data-testid="result-screen"
      className="relative z-10 w-full max-w-lg mx-auto px-4 py-8 flex flex-col items-center gap-6"
    >
      {/* 勝敗バッジ */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-br from-[#FF1E8A] to-[#9D00FF] shadow-[0_0_34px_rgba(255,30,138,0.65)]">
          {isDominantWin ? (
            <Trophy className="w-10 h-10 text-white" />
          ) : (
            <Crown className="w-10 h-10 text-white" />
          )}
        </div>

        <p className="text-xs font-bold tracking-[0.25em] uppercase text-[#FF4DA6]">
          GAME OVER / 限界到達
        </p>

        <h1 className="text-3xl sm:text-4xl font-black text-white neon-text">
          {isDominantWin ? 'あなたの完全勝利！' : '我慢の限界に到達…'}
        </h1>

        <p className="text-sm text-purple-200/80">
          {isDominantWin
            ? '相手はあなたの命令に耐えきれずギブアップしました。'
            : '指示する側の勝利です。よく耐えました！'}
        </p>
      </div>

      {/* セッション統計 */}
      <div className="w-full glass-panel rounded-2xl p-5 space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-wider text-purple-300">
          セッション統計
        </h2>

        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl bg-black/50 border border-white/10 p-3">
            <Clock className="w-4 h-4 text-[#FF4DA6] mx-auto mb-1" />
            <p className="text-xs text-purple-300/75">我慢時間</p>
            <p className="text-base sm:text-lg font-bold text-white font-mono mt-0.5">
              {enduranceTime}
            </p>
          </div>

          <div className="rounded-xl bg-black/50 border border-white/10 p-3">
            <Crown className="w-4 h-4 text-[#FF1E8A] mx-auto mb-1" />
            <p className="text-xs text-purple-300/75">指示数</p>
            <p className="text-base sm:text-lg font-bold text-white font-mono mt-0.5">
              {state.stats.commandCount}
            </p>
          </div>

          <div className="rounded-xl bg-black/50 border border-white/10 p-3">
            <MessageSquareHeart className="w-4 h-4 text-purple-300 mx-auto mb-1" />
            <p className="text-xs text-purple-300/75">リアクション</p>
            <p className="text-base sm:text-lg font-bold text-white font-mono mt-0.5">
              {state.stats.reactionCount}
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-black/40 border border-[#FF1E8A]/25 px-4 py-3 flex items-center justify-between text-sm">
          <span className="text-purple-200/80">最多リアクション</span>
          <span className="font-bold text-[#FF4DA6]">
            {state.stats.topReaction ?? 'なし'}
          </span>
        </div>

        <div
          data-testid="result-title-badge"
          className="rounded-xl bg-gradient-to-r from-[#FF1E8A]/20 to-[#9D00FF]/20 border border-[#FF1E8A]/45 px-4 py-3 flex items-center justify-between text-sm"
        >
          <span className="text-pink-200 flex items-center gap-1.5 font-semibold">
            <Award className="w-4 h-4 text-[#FF1E8A]" />
            獲得称号
          </span>
          <span className="font-black text-white neon-text">
            {computeResultTitle(state)}
          </span>
        </div>
      </div>

      {/* アクションボタン */}
      <div className="w-full flex flex-col gap-3">
        <button
          type="button"
          onClick={() => onRestart(true)}
          data-testid="swap-restart-btn"
          className="w-full py-3.5 rounded-xl font-bold text-white bg-gradient-to-r from-[#FF1E8A] via-[#E0115F] to-[#9D00FF] shadow-[0_0_20px_rgba(255,30,138,0.45)] hover:brightness-110 transition flex items-center justify-center gap-2 cursor-pointer"
        >
          <Repeat className="w-5 h-5" />
          役割を交代してもう一回
        </button>

        <button
          type="button"
          onClick={() => onRestart(false)}
          data-testid="same-restart-btn"
          className="w-full py-3 rounded-xl font-bold text-pink-100 bg-[#FF1E8A]/15 hover:bg-[#FF1E8A]/25 border border-[#FF1E8A]/45 transition flex items-center justify-center gap-2 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          同じ役割で再戦
        </button>

        <button
          type="button"
          onClick={onCloseRoom}
          data-testid="close-room-btn"
          className="w-full py-3 rounded-xl font-semibold text-purple-300 hover:text-white bg-black/50 hover:bg-black/70 border border-white/15 transition flex items-center justify-center gap-2 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          部屋を閉じる（履歴を完全破棄）
        </button>
      </div>
    </motion.div>
  );
}
