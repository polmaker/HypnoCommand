'use client';

import React, { useEffect, useState } from 'react';
import {
  Clock,
  Crown,
  History,
  LogOut,
  MessageSquareHeart,
  Send,
  Sparkles,
} from 'lucide-react';
import { TIMER_OPTIONS } from '@/constants/presets';
import { LimitGauge } from '@/components/hypno/LimitGauge';
import { RouletteWheel } from '@/components/hypno/RouletteWheel';
import { MediaReceiverCard } from '@/components/room/MediaReceiverCard';
import { RoomState, RouletteItem } from '@/types/hypno';

interface DominantViewProps {
  state: RoomState;
  onSendCommand: (text: string, durationSec?: number) => void;
  onSpinRoulette: () => void;
  onUpdateRouletteItems: (items: RouletteItem[]) => void;
  onCloseRoom: () => void;
}

function useRemainingSeconds(expiresAt?: number): number | null {
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!expiresAt) return;
    const id = setInterval(() => {
      setNow(Date.now());
    }, 250);
    return () => clearInterval(id);
  }, [expiresAt]);

  if (!expiresAt) return null;
  return Math.max(0, Math.ceil((expiresAt - now) / 1000));
}

export function DominantView({
  state,
  onSendCommand,
  onSpinRoulette,
  onUpdateRouletteItems,
  onCloseRoom,
}: DominantViewProps) {
  const [commandText, setCommandText] = useState('');
  const [timerSec, setTimerSec] = useState<number>(30);
  const remainingSec = useRemainingSeconds(state.currentCommand?.expiresAt);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commandText.trim()) return;
    onSendCommand(commandText.trim(), timerSec);
    setCommandText('');
  };

  return (
    <div
      className="relative z-10 w-full max-w-5xl mx-auto px-4 py-4 pb-10 space-y-4"
      data-testid="dominant-view"
    >
      {/* ヘッダー */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-[#FF1E8A]/20 border border-[#FF1E8A]/40 text-[#FF1E8A]">
            <Crown className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-base sm:text-lg font-black text-white neon-text">
              指示する側（S）
            </h1>
            <p className="text-xs text-purple-300/75">
              命令を下し、相手の反応を支配してください
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCloseRoom}
          className="px-3 py-1.5 rounded-lg bg-black/50 hover:bg-black/75 border border-white/15 text-xs text-purple-200 hover:text-white flex items-center gap-1.5 transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          部屋を閉じる
        </button>
      </header>

      {/* 限界ゲージ */}
      <LimitGauge value={state.limitGauge} />

      {/* 自由テキスト指示フォーム */}
      <form
        onSubmit={handleSubmit}
        className="glass-panel rounded-2xl p-4 space-y-3"
      >
        <div className="flex items-center justify-between">
          <label
            htmlFor="command-input"
            className="text-xs sm:text-sm font-bold text-pink-200 flex items-center gap-1.5"
          >
            <Sparkles className="w-4 h-4 text-[#FF1E8A]" />
            自由テキスト指示を送る
          </label>
          {state.currentCommand && (
            <span className="text-xs text-purple-300/80 flex items-center gap-1">
              現在発動中:{' '}
              <strong className="text-white max-w-[140px] sm:max-w-[240px] truncate inline-block align-bottom">
                {state.currentCommand.text}
              </strong>
              {remainingSec !== null && (
                <span className="font-mono text-[#FF4DA6] ml-1">
                  ({remainingSec}s)
                </span>
              )}
            </span>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            id="command-input"
            type="text"
            value={commandText}
            onChange={(e) => setCommandText(e.target.value)}
            placeholder="例：そのまま30秒間じっと我慢して…"
            data-testid="command-input"
            className="flex-1 rounded-xl bg-black/60 border border-[#FF1E8A]/35 px-4 py-3 text-sm text-white placeholder:text-purple-300/40 focus:outline-none focus:border-[#FF1E8A]"
          />

          <div className="flex items-center gap-2">
            <div className="relative flex items-center">
              <Clock className="w-4 h-4 text-purple-300 absolute left-3 pointer-events-none" />
              <select
                value={timerSec}
                onChange={(e) => setTimerSec(Number(e.target.value))}
                data-testid="command-timer-select"
                aria-label="制限時間"
                className="rounded-xl bg-black/60 border border-purple-400/35 pl-9 pr-3 py-3 text-xs sm:text-sm text-white focus:outline-none focus:border-[#FF1E8A] cursor-pointer"
              >
                {TIMER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#140A1F]">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={!commandText.trim()}
              data-testid="send-command-btn"
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-[#FF1E8A] to-[#E0115F] hover:brightness-110 disabled:opacity-40 text-white text-sm font-bold flex items-center gap-1.5 shadow-[0_0_16px_rgba(255,30,138,0.4)] transition cursor-pointer"
            >
              <Send className="w-4 h-4" />
              送信
            </button>
          </div>
        </div>
      </form>

      {/* メイン2カラム：ルーレット & 相手モニタリング */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <RouletteWheel
          items={state.rouletteItems}
          spinState={state.rouletteSpin}
          editable={true}
          onSpin={onSpinRoulette}
          onUpdateItems={onUpdateRouletteItems}
        />

        <div className="space-y-4">
          {/* 受信メディア（音声・写真） */}
          {state.mediaItems.length > 0 && (
            <div className="glass-panel rounded-2xl p-4 space-y-3">
              <h3 className="text-xs sm:text-sm font-bold text-pink-200 uppercase tracking-wider">
                受信した音声・写真 ({state.mediaItems.length})
              </h3>
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {state.mediaItems.map((item) => (
                  <MediaReceiverCard key={item.id} item={item} />
                ))}
              </div>
            </div>
          )}

          {/* リアクションタイムライン */}
          <div className="glass-panel rounded-2xl p-4 space-y-3">
            <h3 className="text-xs sm:text-sm font-bold text-purple-200 flex items-center gap-1.5">
              <MessageSquareHeart className="w-4 h-4 text-[#FF1E8A]" />
              相手のリアクション・タイムライン ({state.reactions.length})
            </h3>

            {state.reactions.length === 0 ? (
              <p className="text-xs text-purple-300/60 py-6 text-center">
                相手がリアクションを選択するとここにリアルタイム表示されます
              </p>
            ) : (
              <div
                className="space-y-2 max-h-72 overflow-y-auto pr-1"
                data-testid="reaction-timeline"
              >
                {state.reactions.map((r) => {
                  const badgeClass =
                    r.level === 'limit'
                      ? 'border-rose-500/45 bg-rose-500/15 text-rose-200'
                      : r.level === 'shaken'
                        ? 'border-[#FF1E8A]/45 bg-[#FF1E8A]/15 text-pink-200'
                        : 'border-purple-400/40 bg-purple-500/15 text-purple-200';
                  const time = new Date(r.createdAt).toLocaleTimeString('ja-JP', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  });

                  return (
                    <div
                      key={r.id}
                      className={`rounded-xl border px-3 py-2.5 text-xs sm:text-sm ${badgeClass}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{r.label}</span>
                        <span className="font-mono text-[11px] opacity-70">
                          {time}
                        </span>
                      </div>
                      {r.note && (
                        <p className="mt-1 text-xs text-white/90 bg-black/30 rounded-lg px-2.5 py-1.5">
                          「{r.note}」
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 下した命令履歴 */}
          {state.commandHistory.length > 0 && (
            <div className="glass-panel rounded-2xl p-4 space-y-2.5">
              <h3 className="text-xs font-bold text-purple-300/85 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                指示ログ ({state.commandHistory.length})
              </h3>
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {state.commandHistory.map((cmd) => (
                  <div
                    key={cmd.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-black/40 border border-white/10 px-3 py-1.5 text-xs"
                  >
                    <span className="text-white truncate">{cmd.text}</span>
                    <span className="shrink-0 font-mono text-[11px] text-purple-300/70">
                      {cmd.durationSec ? `${cmd.durationSec}s` : '自由'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
