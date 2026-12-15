'use client';

import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  Eye,
  Heart,
  Lock,
  Mic,
  Monitor,
  Pin,
  PinOff,
  Smartphone,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { RoomState } from '@/types/hypno';

interface SubmissiveLiveMonitorProps {
  state: RoomState;
  isSubmissiveOnline: boolean;
  hasActiveCommand: boolean;
  isCommandFrozen: boolean;
  displayRemainingSec: number | null;
  tranceRem: number | null;
  finishDisplayRem: number | null;
  giveUpLockRem: number | null;
  reactionLockRem: number | null;
  onSabotageGiveUp?: () => void;
  onEndTrance: () => void;
  onApproveHoldGate: () => void;
  onTriggerFakeApprove?: () => void;
  onModifyCommandTimer?: (action: 'extend' | 'toggle_freeze', deltaSec?: number) => void;
  onClearCommand: (commandId: string) => void;
  onControlFinishCountdown?: (
    action: 'abort' | 'rewind' | 'toggle_freeze' | 'grant_now',
    deltaSec?: number
  ) => void;
  onStopRemoteAudio: () => void;
}

const BELL_LABELS: Record<'chime' | 'clear' | 'deep', string> = {
  chime: 'チーン (おりん)',
  clear: '催眠ベル (528Hz)',
  deep: '重厚な鐘 (196Hz)',
};

export function SubmissiveLiveMonitor({
  state,
  isSubmissiveOnline,
  hasActiveCommand,
  isCommandFrozen,
  displayRemainingSec,
  tranceRem,
  finishDisplayRem,
  giveUpLockRem,
  reactionLockRem,
  onSabotageGiveUp,
  onEndTrance,
  onApproveHoldGate,
  onTriggerFakeApprove,
  onModifyCommandTimer,
  onClearCommand,
  onControlFinishCountdown,
  onStopRemoteAudio,
}: SubmissiveLiveMonitorProps) {
  const [sticky, setSticky] = useState(false);
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  const subActivity = state.activity.M;
  const isTranceActive = Boolean(tranceRem && tranceRem > 0);
  const isFinishActive = state.finishCountdown.active;
  const isObediencePending = state.obedienceCheck?.status === 'pending';
  const isRepeatPending = state.repeatChallenge?.status === 'pending';
  const recentReactions = state.reactions.slice(0, 2);

  // メンタル段階（限界ゲージ連動）
  const mentalStage =
    state.limitGauge >= 90
      ? { label: '崩壊・ペット化', cls: 'text-rose-200 bg-rose-600/35 border-rose-400/60' }
      : state.limitGauge >= 70
        ? { label: '限界寸前', cls: 'text-pink-100 bg-[#FF1E8A]/30 border-[#FF1E8A]/60' }
        : state.limitGauge >= 40
          ? { label: '動揺・高揚', cls: 'text-purple-100 bg-purple-600/30 border-purple-400/50' }
          : { label: 'まだ余裕', cls: 'text-slate-200 bg-white/10 border-white/20' };

  // M側で今鳴っている音のリストを構築
  const heartbeatDesc =
    state.limitGauge >= 75
      ? '心拍音：高速ドキドキ (100 BPM)'
      : state.limitGauge >= 40
        ? '心拍音：中速 (63 BPM)'
        : '心拍音：ゆったり (41 BPM)';

  const recentBell =
    state.lastBell && now - state.lastBell.triggeredAt < 5000
      ? BELL_LABELS[state.lastBell.variant]
      : null;
  const recentCutin =
    state.lastCutin && now - state.lastCutin.createdAt < 4000
      ? state.lastCutin.headline
      : null;

  // ミニスマホ画面の最前面レイヤー判定
  const screenMode:
    | 'finish'
    | 'trance'
    | 'obedience'
    | 'repeat'
    | 'roulette'
    | 'normal' = isFinishActive
    ? 'finish'
    : isTranceActive
      ? 'trance'
      : isObediencePending
        ? 'obedience'
        : isRepeatPending
          ? 'repeat'
          : state.rouletteSpin.isSpinning
            ? 'roulette'
            : 'normal';

  const screenModeLabel =
    screenMode === 'finish'
      ? state.finishCountdown.status === 'granted'
        ? '🌈 フィニッシュ解放画面'
        : state.finishCountdown.status === 'frozen'
          ? '❄ フィニッシュ寸止め凍結中'
          : '🔥 フィニッシュカウント中'
      : screenMode === 'trance'
        ? '🌀 催眠トランス全画面中'
        : screenMode === 'obedience'
          ? '⚡ 緊急服従チェック表示中'
          : screenMode === 'repeat'
            ? '⌨️ 強制復唱モーダル表示中'
            : screenMode === 'roulette'
              ? '🎰 ルーレット回転中'
              : hasActiveCommand
                ? '🎯 命令実行画面'
                : state.holdGate.active
                  ? '🔒 おあずけ画面'
                  : '💤 待機画面';

  return (
    <div
      data-testid="submissive-live-monitor"
      className={`glass-panel rounded-2xl p-3.5 space-y-3 border transition ${
        sticky ? 'sticky top-2 z-30 backdrop-blur-xl bg-[#0D0716]/95' : ''
      } ${
        subActivity.holdingGiveUp
          ? 'border-rose-500 shadow-[0_0_28px_rgba(244,63,94,0.55)]'
          : 'border-purple-400/35'
      }`}
    >
      {/* ヘッダー行 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Monitor className="w-4 h-4 text-[#FF4DA6]" />
          <span className="text-xs sm:text-sm font-black text-pink-200">
            M側ライブモニター
          </span>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
              isSubmissiveOnline
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                : 'border-rose-400/50 bg-rose-500/15 text-rose-200'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isSubmissiveOnline ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
              }`}
            />
            {isSubmissiveOnline ? '接続中' : 'オフライン'}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${mentalStage.cls}`}
          >
            状態: {mentalStage.label} ({state.limitGauge}%)
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {subActivity.reducedMotion && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border border-cyan-400/40 bg-cyan-500/15 text-cyan-200">
              低刺激ON
            </span>
          )}
          <button
            type="button"
            onClick={() => setSticky((v) => !v)}
            data-testid="toggle-sticky-monitor-btn"
            className={`px-2 py-1 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer transition ${
              sticky
                ? 'border-[#FF1E8A] bg-[#FF1E8A]/25 text-white'
                : 'border-white/15 bg-black/40 text-purple-200 hover:border-purple-400'
            }`}
          >
            {sticky ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
            {sticky ? '固定解除' : '上部に固定'}
          </button>
        </div>
      </div>

      {/* メイン2カラム：左＝M側ミニスマホ画面プレビュー / 右＝鳴っている音＋行動＆クイック介入 */}
      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-3 items-stretch">
        {/* 左：M側の「いまの画面」ミニ・ライブプレビュー */}
        <div
          data-testid="m-screen-preview"
          className={`relative rounded-2xl border-2 p-2.5 flex flex-col justify-between min-h-[175px] overflow-hidden ${
            state.automation.autoBreak
              ? 'border-rose-500 bg-[#140510] shadow-[inset_0_0_20px_rgba(244,63,94,0.45)]'
              : screenMode === 'trance'
                ? 'border-cyan-400/70 bg-[#070B18]'
                : screenMode === 'finish'
                  ? 'border-amber-300 bg-[#15081E]'
                  : 'border-purple-400/45 bg-[#0B0613]'
          }`}
        >
          {/* スマホ上部バー */}
          <div className="flex items-center justify-between text-[10px] text-purple-200/80 border-b border-white/10 pb-1 mb-1.5">
            <span className="flex items-center gap-1 font-bold truncate">
              <Smartphone className="w-3 h-3 text-[#FF4DA6] shrink-0" />
              M側の画面
            </span>
            <span className="text-[9px] font-mono text-pink-300 shrink-0">
              {state.limitGauge}%
            </span>
          </div>

          {/* Mind Flood 背景演出プレビュー */}
          {state.mindFlood.active && screenMode === 'normal' && (
            <div className="absolute inset-x-2 top-8 bottom-7 pointer-events-none opacity-25 flex flex-wrap gap-1 items-center justify-center text-[9px] font-black text-cyan-300 overflow-hidden">
              <span>逆らえない</span>
              <span>もっと深く</span>
              <span>考えるな</span>
              <span>ただ従え</span>
            </div>
          )}

          {/* 中央：M側の画面に今いちばん大きく出ているもの */}
          <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-1 py-1.5 gap-1">
            <span className="text-[10px] font-black text-amber-200">
              {screenModeLabel}
            </span>

            {screenMode === 'finish' && (
              <>
                <span className="font-mono text-3xl font-black text-white leading-none">
                  {state.finishCountdown.status === 'granted'
                    ? 'イって♡'
                    : state.finishCountdown.status === 'frozen'
                      ? `❄${finishDisplayRem ?? 0}`
                      : finishDisplayRem ?? 0}
                </span>
                {state.finishCountdown.fakeOnZero && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-600/40 text-rose-100 font-bold">
                    😈 0秒フェイク待機
                  </span>
                )}
              </>
            )}

            {screenMode === 'trance' && (
              <>
                <div className="w-10 h-10 rounded-full border-2 border-dashed border-cyan-300/80 flex items-center justify-center animate-spin">
                  <Eye className="w-4 h-4 text-cyan-200" />
                </div>
                <p className="text-[10px] text-cyan-100 line-clamp-2 leading-tight">
                  {state.trance.message}
                </p>
                <span className="font-mono text-[10px] text-cyan-300">
                  残り {tranceRem}s
                </span>
              </>
            )}

            {screenMode === 'obedience' && state.obedienceCheck && (
              <div className="w-full rounded-lg bg-rose-950/80 border border-[#FF1E8A] p-1.5 space-y-1">
                <p className="text-[10px] font-black text-white line-clamp-2">
                  {state.obedienceCheck.promptText}
                </p>
                <span className="inline-block px-2 py-0.5 rounded bg-[#FF1E8A] text-[9px] font-bold text-white">
                  {state.obedienceCheck.requiredLabel}
                </span>
              </div>
            )}

            {screenMode === 'repeat' && state.repeatChallenge && (
              <div className="w-full rounded-lg bg-purple-950/80 border border-[#9D00FF] p-1.5 space-y-1">
                <p className="text-[10px] font-black text-white line-clamp-2">
                  「{state.repeatChallenge.targetPhrase}」
                </p>
                <span className="text-[9px] text-purple-200">入力中…</span>
              </div>
            )}

            {screenMode === 'roulette' && (
              <div className="w-10 h-10 rounded-full border-4 border-[#FF1E8A] border-t-amber-300 animate-spin" />
            )}

            {screenMode === 'normal' && (
              <div className="w-full space-y-1">
                {state.holdGate.active && (
                  <div className="rounded-lg bg-[#FF1E8A]/25 border border-[#FF1E8A] px-1.5 py-1 text-[10px] font-black text-pink-100">
                    🔒 おあずけ中 ({state.holdGate.beggedCount}回)
                  </div>
                )}
                {hasActiveCommand && state.currentCommand ? (
                  <div className="rounded-lg bg-white/10 border border-[#FF1E8A]/50 px-2 py-1.5 space-y-0.5">
                    <p className="text-[11px] font-black text-white line-clamp-2 leading-tight">
                      {state.currentCommand.text}
                    </p>
                    {displayRemainingSec !== null && (
                      <p className="font-mono text-[10px] font-bold text-[#FF4DA6]">
                        {isCommandFrozen
                          ? `❄ ${displayRemainingSec}s 停止`
                          : `残り ${displayRemainingSec}s`}
                      </p>
                    )}
                  </div>
                ) : (
                  !state.holdGate.active && (
                    <p className="text-[10px] text-purple-300/65 py-2">
                      次の指示を待機中…
                    </p>
                  )
                )}
              </div>
            )}

            {/* カットイン直近プレビュー */}
            {recentCutin && (
              <div className="absolute inset-x-1 bottom-1 rounded-md bg-gradient-to-r from-[#FF1E8A] via-amber-400 to-cyan-400 px-1.5 py-0.5 text-[9px] font-black text-black truncate shadow">
                ✨ {recentCutin}
              </div>
            )}
          </div>

          {/* スマホ下部：ギブアップボタン状態 */}
          <div
            className={`mt-1.5 rounded-md px-2 py-0.5 text-center text-[9px] font-black ${
              subActivity.holdingGiveUp
                ? 'bg-rose-600 text-white animate-pulse'
                : giveUpLockRem && giveUpLockRem > 0
                  ? 'bg-rose-950/80 border border-rose-400/50 text-rose-200'
                  : 'bg-white/5 text-purple-300/60'
            }`}
          >
            {subActivity.holdingGiveUp
              ? '⚠ ギブアップ長押し中！'
              : giveUpLockRem && giveUpLockRem > 0
                ? `🔒 ギブアップ封印 (${giveUpLockRem}s)`
                : 'ギブアップ待機'}
          </div>
        </div>

        {/* 右：今鳴っている音 ＋ リアルタイム行動・クイック介入・直近反応 */}
        <div className="flex flex-col justify-between gap-2.5 min-w-0">
          {/* 1. M側で今鳴っている音（ライブ音響モニター） */}
          <div
            data-testid="m-audio-monitor"
            className={`rounded-xl p-2.5 border space-y-1.5 ${
              subActivity.muted
                ? 'bg-amber-950/40 border-amber-400/60'
                : 'bg-black/45 border-cyan-400/30'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black flex items-center gap-1.5 text-cyan-200">
                {subActivity.muted ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-amber-300" />
                    <span className="text-amber-200">
                      M側は消音中（音が聞こえていません！）
                    </span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-cyan-300 animate-pulse" />
                    M側で今鳴っている音
                  </>
                )}
              </span>
              {state.remoteAudio?.active && (
                <button
                  type="button"
                  onClick={onStopRemoteAudio}
                  className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Square className="w-2.5 h-2.5 fill-current" />
                  音声停止
                </button>
              )}
            </div>

            {!subActivity.muted && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-400/35 text-rose-100 font-bold">
                  <Heart className="w-3 h-3 text-rose-400 animate-pulse" />
                  {heartbeatDesc}
                </span>

                {state.metronome.active && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FF1E8A]/25 border border-[#FF1E8A]/60 text-pink-100 font-bold">
                    <Activity className="w-3 h-3 text-[#FF4DA6]" />
                    メトロノーム {state.metronome.bpm} BPM
                  </span>
                )}

                {isTranceActive && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/50 text-cyan-100 font-bold">
                    🌀 バイノーラル＋ピンクノイズ
                  </span>
                )}

                {state.remoteAudio?.active && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/25 border border-amber-300/60 text-amber-100 font-black animate-pulse">
                    🎙️ 再生中: {state.remoteAudio.label}
                    {state.remoteAudio.loop ? ' (ループ)' : ''}
                  </span>
                )}

                {recentBell && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/50 text-amber-100 font-bold">
                    <Bell className="w-3 h-3" />
                    鳴動: {recentBell}
                  </span>
                )}

                {recentCutin && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-500/25 border border-purple-300/50 text-purple-100 font-bold">
                    <Sparkles className="w-3 h-3 text-amber-300" />
                    演出SE: {recentCutin}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* 2. リアルタイム行動・発動中効果・クイック介入ボタン */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {subActivity.holdingGiveUp && (
              <div className="inline-flex items-center gap-1.5">
                <span
                  data-testid="m-holding-giveup-alert"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600/45 border border-rose-400 text-rose-100 font-black animate-pulse"
                >
                  ⚠ ギブアップ長押し中！
                </span>
                {onSabotageGiveUp && (
                  <button
                    type="button"
                    onClick={onSabotageGiveUp}
                    className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-400 to-rose-500 text-black font-black text-xs cursor-pointer"
                  >
                    💥 妨害する！
                  </button>
                )}
              </div>
            )}

            {subActivity.recording && (
              <span
                data-testid="m-recording-badge"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FF1E8A]/25 border border-[#FF1E8A]/60 text-pink-100 font-bold animate-pulse"
              >
                <Mic className="w-3.5 h-3.5 text-[#FF4DA6]" />
                M側が声を録音中…
              </span>
            )}

            {subActivity.typing && (
              <span
                data-testid="m-typing-badge"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-600/25 border border-purple-400/50 text-purple-100 font-bold"
              >
                ⌨️ M側が一言を入力中…
              </span>
            )}

            {reactionLockRem && reactionLockRem > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/45 text-amber-100 text-[11px] font-bold">
                <Lock className="w-3 h-3" />
                リアクション禁止 ({reactionLockRem}s)
              </span>
            ) : null}

            {state.tease.forcePositive && (
              <span className="px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/50 text-amber-100 text-[11px] font-bold">
                言論統制ON
              </span>
            )}
            {state.tease.nagMonitor && (
              <span className="px-2 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/50 text-cyan-100 text-[11px] font-bold">
                無反応監視ON
              </span>
            )}
            {state.automation.autoBreak && (
              <span className="px-2 py-0.5 rounded-md bg-rose-600/30 border border-rose-400/60 text-rose-100 text-[11px] font-bold">
                OVERLOAD中
              </span>
            )}
            {state.automation.autoHypno && (
              <span className="px-2 py-0.5 rounded-md bg-purple-600/30 border border-purple-400/60 text-purple-100 text-[11px] font-bold">
                AUTO HYPNO中
              </span>
            )}

            {/* コンテキスト別クイック介入ボタン */}
            {isFinishActive &&
              state.finishCountdown.status !== 'granted' &&
              onControlFinishCountdown && (
                <div className="inline-flex items-center gap-1 ml-auto">
                  <button
                    type="button"
                    onClick={() => onControlFinishCountdown('abort')}
                    className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-black cursor-pointer"
                  >
                    🛑 中断
                  </button>
                  <button
                    type="button"
                    onClick={() => onControlFinishCountdown('rewind', 10)}
                    className="px-2 py-0.5 rounded bg-amber-400 text-black text-[10px] font-black cursor-pointer"
                  >
                    ⏪ +10s
                  </button>
                  <button
                    type="button"
                    onClick={() => onControlFinishCountdown('toggle_freeze')}
                    className="px-2 py-0.5 rounded bg-cyan-400 text-black text-[10px] font-black cursor-pointer"
                  >
                    {state.finishCountdown.status === 'frozen' ? '▶ 再開' : '❄ 停止'}
                  </button>
                </div>
              )}

            {!isFinishActive && isTranceActive && (
              <button
                type="button"
                onClick={onEndTrance}
                className="ml-auto px-2.5 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold cursor-pointer"
              >
                トランス解除 ({tranceRem}s)
              </button>
            )}

            {!isFinishActive && !isTranceActive && state.holdGate.active && (
              <div className="inline-flex items-center gap-1 ml-auto">
                {onTriggerFakeApprove && (
                  <button
                    type="button"
                    onClick={onTriggerFakeApprove}
                    className="px-2 py-0.5 rounded bg-amber-400 text-black text-[10px] font-black cursor-pointer"
                  >
                    フェイク許可
                  </button>
                )}
                <button
                  type="button"
                  onClick={onApproveHoldGate}
                  className="px-2 py-0.5 rounded bg-emerald-500 text-black text-[10px] font-black cursor-pointer"
                >
                  許可する
                </button>
              </div>
            )}

            {!isFinishActive &&
              !isTranceActive &&
              !state.holdGate.active &&
              hasActiveCommand &&
              state.currentCommand && (
                <div className="inline-flex items-center gap-1 ml-auto">
                  {onModifyCommandTimer && (
                    <>
                      <button
                        type="button"
                        onClick={() => onModifyCommandTimer('extend', 15)}
                        className="px-2 py-0.5 rounded bg-amber-400/90 text-black text-[10px] font-black cursor-pointer"
                      >
                        +15s
                      </button>
                      <button
                        type="button"
                        onClick={() => onModifyCommandTimer('toggle_freeze')}
                        className="px-2 py-0.5 rounded bg-cyan-400/90 text-black text-[10px] font-black cursor-pointer"
                      >
                        {isCommandFrozen ? '再開' : '停止'}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onClearCommand(state.currentCommand!.id)}
                    className="px-2 py-0.5 rounded bg-white/15 text-white text-[10px] font-bold cursor-pointer"
                  >
                    クリア
                  </button>
                </div>
              )}
          </div>

          {/* 3. 直近の反応（最新2件＋経過秒数） */}
          <div className="rounded-xl bg-black/40 border border-white/10 px-3 py-2 space-y-1">
            {recentReactions.length === 0 ? (
              <p className="text-[11px] text-purple-300/60">
                まだM側からの反応はありません
              </p>
            ) : (
              recentReactions.map((r, idx) => {
                const agoSec = Math.max(0, Math.floor((now - r.createdAt) / 1000));
                const agoText =
                  agoSec < 60 ? `${agoSec}秒前` : `${Math.floor(agoSec / 60)}分前`;
                return (
                  <div
                    key={r.id}
                    className={`flex items-center justify-between gap-2 text-[11px] ${
                      idx === 0 ? 'text-white font-bold' : 'text-purple-200/70'
                    }`}
                  >
                    <span className="truncate flex items-center gap-1">
                      <Zap className="w-3 h-3 text-[#FF4DA6] shrink-0" />
                      {r.label}
                      {r.note ? ` 「${r.note}」` : ''}
                    </span>
                    <span className="font-mono text-[10px] text-purple-300/65 shrink-0">
                      {agoText}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
