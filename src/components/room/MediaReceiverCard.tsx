'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, Image as ImageIcon, Repeat, Volume2 } from 'lucide-react';
import { MediaItem } from '@/types/hypno';

interface MediaReceiverCardProps {
  item: MediaItem;
  onEchoPlay?: (url: string, label: string, loop: boolean) => void;
}

export function MediaReceiverCard({ item, onEchoPlay }: MediaReceiverCardProps) {
  const [revealed, setRevealed] = useState(false);

  const timeStr = new Date(item.createdAt).toLocaleTimeString('ja-JP', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  if (item.kind === 'audio') {
    return (
      <div
        data-testid="received-audio-card"
        className="rounded-xl bg-black/50 border border-[#FF1E8A]/30 p-3 space-y-2"
      >
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-[#FF4DA6] flex items-center gap-1.5">
            <Volume2 className="w-4 h-4" />
            ボイスメッセージ
            {item.durationSec ? ` (${item.durationSec}秒)` : ''}
          </span>
          <span className="font-mono text-purple-300/60">{timeStr}</span>
        </div>
        <audio controls src={item.url} className="w-full h-9" />
        {onEchoPlay && (
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onEchoPlay(item.url, 'あなたの声', false)}
              data-testid="echo-audio-btn"
              className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#FF1E8A]/20 hover:bg-[#FF1E8A]/35 border border-[#FF1E8A]/45 text-[11px] font-bold text-pink-100 flex items-center justify-center gap-1 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              相手へ送り返す (1回)
            </button>
            <button
              type="button"
              onClick={() => onEchoPlay(item.url, 'あなたの声', true)}
              data-testid="echo-loop-btn"
              className="flex-1 py-1.5 px-2.5 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-400/45 text-[11px] font-bold text-purple-100 flex items-center justify-center gap-1 cursor-pointer"
            >
              <Repeat className="w-3.5 h-3.5" />
              相手へループ再生
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid="received-photo-card"
      className="rounded-xl bg-black/50 border border-purple-400/35 p-3 space-y-2"
    >
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-purple-300 flex items-center gap-1.5">
          <ImageIcon className="w-4 h-4" />
          写真レポート
        </span>
        <div className="flex items-center gap-2">
          <span className="font-mono text-purple-300/60">{timeStr}</span>
          <button
            type="button"
            onClick={() => setRevealed((v) => !v)}
            className="text-xs px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-purple-100 flex items-center gap-1 cursor-pointer"
          >
            {revealed ? (
              <>
                <EyeOff className="w-3 h-3" />
                隠す
              </>
            ) : (
              <>
                <Eye className="w-3 h-3" />
                表示
              </>
            )}
          </button>
        </div>
      </div>

      <div
        onClick={() => setRevealed((v) => !v)}
        className="relative overflow-hidden rounded-lg bg-black/70 cursor-pointer"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.url}
          alt="相手から送信された写真"
          className={`w-full max-h-60 object-contain transition duration-300 ${
            revealed ? 'blur-0' : 'blur-xl scale-105 opacity-70'
          }`}
        />
        {!revealed && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/35 text-white text-xs font-bold gap-1">
            <Eye className="w-5 h-5 text-[#FF4DA6]" />
            <span>タップして写真を表示</span>
          </div>
        )}
      </div>
    </div>
  );
}
