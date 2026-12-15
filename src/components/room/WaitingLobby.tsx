'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Copy,
  Crown,
  HeartHandshake,
  Play,
  Share2,
  Users,
  Wifi,
} from 'lucide-react';
import { Role, RoomState } from '@/types/hypno';

interface WaitingLobbyProps {
  roomId: string;
  peerId: string;
  myRole: Role | null;
  state: RoomState;
  connected: boolean;
  syncMode: 'supabase' | 'local';
  onSelectRole: (role: Role | null) => void;
  onStartGame: () => void;
}

export function WaitingLobby({
  roomId,
  peerId,
  myRole,
  state,
  connected,
  syncMode,
  onSelectRole,
  onStartGame,
}: WaitingLobbyProps) {
  const [copied, setCopied] = useState(false);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/room/${roomId}`
      : `/room/${roomId}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // フォールバック
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'HypnoCommand 招待',
          text: '1対1のリアルタイム指令ゲームに参加しよう',
          url: shareUrl,
        });
        return;
      } catch {
        // user cancelled or unsupported -> fallback to copy
      }
    }
    await handleCopy();
  };

  const peerCount = Math.max(state.peers.length, 1);
  const sTakenByOther = Boolean(state.roles.S && state.roles.S !== peerId);
  const mTakenByOther = Boolean(state.roles.M && state.roles.M !== peerId);
  const readyToStart = Boolean(state.roles.S && state.roles.M);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative z-10 w-full max-w-lg mx-auto px-4 py-6 flex flex-col gap-5"
    >
      {/* ヘッダーステータス */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white neon-text">
            HypnoCommand
          </h1>
          <p className="text-xs text-purple-300/75 font-mono">ROOM: {roomId}</p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
              connected
                ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-400/40 bg-amber-500/10 text-amber-300'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            {syncMode === 'supabase' ? 'Realtime' : 'Local Sync'}
          </span>

          <span
            data-testid="peer-count-badge"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border border-[#FF1E8A]/40 bg-[#FF1E8A]/15 text-pink-200"
          >
            <Users className="w-3.5 h-3.5" />
            {peerCount} / 2 人
          </span>
        </div>
      </div>

      {/* 招待URLパネル */}
      <div className="glass-panel rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold text-pink-200 uppercase tracking-wider">
            相手を招待するURL
          </p>
          {peerCount < 2 && (
            <span className="text-xs text-amber-300/90 animate-pulse">
              相手の入室を待っています…
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={shareUrl}
            data-testid="invite-url-input"
            onClick={(e) => (e.target as HTMLInputElement).select()}
            className="flex-1 min-w-0 rounded-xl bg-black/60 border border-purple-400/30 px-3 py-2.5 text-xs sm:text-sm font-mono text-purple-100 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleCopy}
            data-testid="copy-invite-btn"
            className="shrink-0 px-3.5 py-2.5 rounded-xl bg-[#FF1E8A]/20 hover:bg-[#FF1E8A]/35 border border-[#FF1E8A]/50 text-pink-100 text-xs sm:text-sm font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-300" />
                コピー済
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                コピー
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleShare}
            aria-label="共有"
            className="shrink-0 p-2.5 rounded-xl bg-purple-600/25 hover:bg-purple-600/40 border border-purple-400/40 text-purple-100 transition cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 役割選択 */}
      <div className="space-y-2.5">
        <p className="text-sm font-bold text-white flex items-center justify-between">
          <span>役割を選択してください</span>
          <span className="text-xs font-normal text-purple-300/75">
            ※2人で役割が重複しないよう自動ロックされます
          </span>
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* S側 */}
          <button
            type="button"
            disabled={sTakenByOther}
            onClick={() => onSelectRole(myRole === 'S' ? null : 'S')}
            data-testid="select-role-S"
            className={`relative rounded-2xl p-4 text-left transition border-2 cursor-pointer ${
              myRole === 'S'
                ? 'border-[#FF1E8A] bg-[#FF1E8A]/20 shadow-[0_0_24px_rgba(255,30,138,0.4)]'
                : sTakenByOther
                  ? 'border-white/10 bg-black/40 opacity-50 cursor-not-allowed'
                  : 'border-purple-500/30 bg-[#140A1F]/80 hover:border-[#FF1E8A]/60'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="p-2 rounded-xl bg-[#FF1E8A]/20 text-[#FF1E8A]">
                <Crown className="w-5 h-5" />
              </span>
              {myRole === 'S' && (
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#FF1E8A] text-white">
                  あなた
                </span>
              )}
              {sTakenByOther && (
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-purple-900/80 text-purple-200">
                  相手が選択中
                </span>
              )}
            </div>
            <h2 className="text-base font-bold text-white">指示する側（S）</h2>
            <p className="text-xs text-purple-200/75 mt-1 leading-relaxed">
              テキスト命令やルーレットで指示を出し、相手のリアクションや音声・写真を受け取ります。
            </p>
          </button>

          {/* M側 */}
          <button
            type="button"
            disabled={mTakenByOther}
            onClick={() => onSelectRole(myRole === 'M' ? null : 'M')}
            data-testid="select-role-M"
            className={`relative rounded-2xl p-4 text-left transition border-2 cursor-pointer ${
              myRole === 'M'
                ? 'border-[#9D00FF] bg-[#9D00FF]/25 shadow-[0_0_24px_rgba(157,0,255,0.45)]'
                : mTakenByOther
                  ? 'border-white/10 bg-black/40 opacity-50 cursor-not-allowed'
                  : 'border-purple-500/30 bg-[#140A1F]/80 hover:border-[#9D00FF]/70'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="p-2 rounded-xl bg-[#9D00FF]/25 text-purple-300">
                <HeartHandshake className="w-5 h-5" />
              </span>
              {myRole === 'M' && (
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#9D00FF] text-white">
                  あなた
                </span>
              )}
              {mTakenByOther && (
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-purple-900/80 text-purple-200">
                  相手が選択中
                </span>
              )}
            </div>
            <h2 className="text-base font-bold text-white">される側（M）</h2>
            <p className="text-xs text-purple-200/75 mt-1 leading-relaxed">
              命令に従い、クイックリアクションや音声・写真で状況を報告します。限界ならギブアップ。
            </p>
          </button>
        </div>
      </div>

      {/* ゲーム開始ボタン */}
      <button
        type="button"
        disabled={!readyToStart}
        onClick={onStartGame}
        data-testid="start-game-btn"
        className="w-full py-4 rounded-2xl font-bold text-base sm:text-lg text-white bg-gradient-to-r from-[#FF1E8A] via-[#E0115F] to-[#9D00FF] shadow-[0_0_24px_rgba(255,30,138,0.45)] hover:brightness-110 active:scale-[0.99] disabled:opacity-35 disabled:cursor-not-allowed transition flex items-center justify-center gap-2 cursor-pointer"
      >
        <Play className="w-5 h-5" />
        {readyToStart ? 'ゲームを開始する' : '2人の役割が揃うと開始できます'}
      </button>
    </motion.div>
  );
}
