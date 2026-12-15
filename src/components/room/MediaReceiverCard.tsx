'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, Image as ImageIcon, Volume2 } from 'lucide-react';
import { MediaItem } from '@/types/hypno';

interface MediaReceiverCardProps {
  item: MediaItem;
}

export function MediaReceiverCard({ item }: MediaReceiverCardProps) {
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
