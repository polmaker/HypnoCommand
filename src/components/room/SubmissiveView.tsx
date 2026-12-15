'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  Headphones,
  HeartHandshake,
  Lock,
  MessageSquarePlus,
  Mic,
  Send,
  Sparkles,
  Speaker,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  REACTION_PRESETS,
  getDegradedReactionLabel,
} from '@/constants/presets';
import { soundEngine } from '@/lib/soundEngine';
import { triggerSafeVibrate, useImmersiveLock } from '@/lib/useImmersiveLock';
import { LimitGauge } from '@/components/hypno/LimitGauge';
import { RouletteWheel } from '@/components/hypno/RouletteWheel';
import { MediaRecorderPanel } from '@/components/room/MediaRecorderPanel';
import { MediaItem, PachinkoCutinKind, ReactionPreset, RoleActivityState, RoomState, SyncErrorInfo } from '@/types/hypno';

const REWRITTEN_POSITIVE_LABELS: Record<string, string> = {
  'react-limit-1': 'まだまだ全然余裕です♡',
  'react-limit-2': 'もっと厳しくしてください♡',
  'react-limit-3': 'もっとめちゃくちゃにして♡',
};

interface SubmissiveViewProps {
  roomId: string;
  state: RoomState;
  reducedMotion?: boolean;
  onToggleReducedMotion?: () => void;
  onSendReaction: (
    label: string,
    level: ReactionPreset['level'],
    gaugeDelta: number,
    note?: string
  ) => void;
  onSendMedia: (media: Omit<MediaItem, 'id' | 'createdAt'>) => void;
  onStorageError?: (err: SyncErrorInfo) => void;
  onCompleteCommand?: (commandId: string) => void;
  onBegHoldGate?: () => void;
  onUpdateActivity?: (patch: Partial<Omit<RoleActivityState, 'updatedAt'>>) => void;
  onTriggerNagPenalty?: () => void;
  onTriggerCutin?: (kind: PachinkoCutinKind, headline: string, subline?: string) => void;
  onGiveUp: () => void;
}

const HOLD_DURATION_MS = 2000;

export function SubmissiveView({
  roomId,
  state,
  reducedMotion = false,
  onToggleReducedMotion,
  onSendReaction,
  onSendMedia,
  onStorageError,
  onCompleteCommand,
  onBegHoldGate,
  onUpdateActivity,
  onTriggerNagPenalty,
  onTriggerCutin,
  onGiveUp,
}: SubmissiveViewProps) {
  const [note, setNote] = useState('');
  const [now, setNow] = useState<number>(() => Date.now());
  const [sentFeedback, setSentFeedback] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [audioOutputMode, setAudioOutputMode] = useState<'headphone' | 'speaker'>('headphone');
  const [audioInterrupted, setAudioInterrupted] = useState(false);
  const [endedAudioTriggerId, setEndedAudioTriggerId] = useState<string | null>(null);

  // 画面スリープ防止（Screen Wake Lock API）
  useImmersiveLock(true);

  useEffect(() => {
    return soundEngine.onInterruptedChange((interrupted) => {
      setAudioInterrupted(interrupted);
    });
  }, []);

  // 長押しギブアップ用ステート
  const [holdProgress, setHoldProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const [dodgedBtnId, setDodgedBtnId] = useState<string | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const holdStartRef = useRef<number>(0);
  const gaveUpRef = useRef(false);
  const lastNagTriggerAtRef = useRef<number>(0);
  const noteTypingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noteTypingActiveRef = useRef(false);

  const expiresAt = state.currentCommand?.expiresAt;
  const isCommandFrozen = state.currentCommand?.pausedRemainingMs != null;
  const hasActiveLock = Boolean(
    state.locks.giveUpLockedUntil || state.locks.reactionLockedUntil
  );
  useEffect(() => {
    if (!expiresAt && !hasActiveLock && !state.tease.nagMonitor) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (state.tease.nagMonitor) {
        const deadline =
          state.tease.lastSubmissiveActionAt +
          state.tease.nagIntervalSec * 1000;
        if (
          t >= deadline &&
          lastNagTriggerAtRef.current !== state.tease.lastSubmissiveActionAt
        ) {
          lastNagTriggerAtRef.current = state.tease.lastSubmissiveActionAt;
          onTriggerNagPenalty?.();
        }
      }
    }, 250);
    return () => clearInterval(id);
  }, [
    expiresAt,
    hasActiveLock,
    state.tease.nagMonitor,
    state.tease.lastSubmissiveActionAt,
    state.tease.nagIntervalSec,
    onTriggerNagPenalty,
  ]);

  const isCommandExpired = Boolean(
    !isCommandFrozen && expiresAt && now >= expiresAt
  );
  const activeCommand =
    state.currentCommand && !isCommandExpired ? state.currentCommand : null;
  const remainingSec = activeCommand
    ? isCommandFrozen
      ? Math.max(1, Math.ceil((activeCommand.pausedRemainingMs ?? 0) / 1000))
      : activeCommand.expiresAt
        ? Math.max(0, Math.ceil((activeCommand.expiresAt - now) / 1000))
        : null
    : null;
  const commandProgressPct =
    activeCommand && activeCommand.durationSec
      ? isCommandFrozen
        ? Math.max(
            0,
            Math.min(
              100,
              ((activeCommand.pausedRemainingMs ?? 0) /
                (activeCommand.durationSec * 1000)) *
                100
            )
          )
        : activeCommand.expiresAt
          ? Math.max(
              0,
              Math.min(
                100,
                ((activeCommand.expiresAt - now) /
                  (activeCommand.durationSec * 1000)) *
                  100
              )
            )
          : null
      : null;
  const nagRemainingSec = state.tease.nagMonitor
    ? Math.max(
        0,
        Math.ceil(
          (state.tease.lastSubmissiveActionAt +
            state.tease.nagIntervalSec * 1000 -
            now) /
            1000
        )
      )
    : null;
  const giveUpLockSec = state.locks.giveUpLockedUntil
    ? Math.max(0, Math.ceil((state.locks.giveUpLockedUntil - now) / 1000))
    : 0;
  const reactionLockSec = state.locks.reactionLockedUntil
    ? Math.max(0, Math.ceil((state.locks.reactionLockedUntil - now) / 1000))
    : 0;
  const isGiveUpLocked = giveUpLockSec > 0;
  const isReactionLocked = reactionLockSec > 0;
  const isHighStress = state.limitGauge >= 75;
  const activeTaskCount =
    (activeCommand ? 1 : 0) +
    (state.holdGate.active ? 1 : 0) +
    (state.metronome.active ? 1 : 0);
  const showRemoteAudio = Boolean(
    state.remoteAudio?.active &&
      state.remoteAudio.triggerId !== endedAudioTriggerId
  );

  // 心拍音の定期再生（限界ゲージ連動）
  useEffect(() => {
    const intervalMs =
      state.limitGauge >= 75 ? 600 : state.limitGauge >= 40 ? 950 : 1450;
    const id = setInterval(() => {
      soundEngine.playHeartbeat(state.limitGauge / 100);
    }, intervalMs);
    return () => clearInterval(id);
  }, [state.limitGauge]);

  // 残り5秒以下のカウントダウン電子音
  const prevBeepSecRef = useRef<number | null>(null);
  useEffect(() => {
    if (
      remainingSec !== null &&
      remainingSec > 0 &&
      remainingSec <= 5 &&
      prevBeepSecRef.current !== remainingSec
    ) {
      prevBeepSecRef.current = remainingSec;
      soundEngine.playCountdownBeep(remainingSec <= 2);
    }
  }, [remainingSec]);

  // 追い打ちパルス受信時の警告音
  const prevPulseIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (
      state.lastPunishPulse &&
      state.lastPunishPulse.id !== prevPulseIdRef.current
    ) {
      prevPulseIdRef.current = state.lastPunishPulse.id;
      soundEngine.playAlert();
    }
  }, [state.lastPunishPulse]);

  // メトロノーム同期クリック音（BPM変更時も音を止めないシームレススケジューラ）
  const [beatTick, setBeatTick] = useState(0);
  const bpmRef = useRef(state.metronome.bpm);
  useEffect(() => {
    bpmRef.current = state.metronome.bpm;
  }, [state.metronome.bpm]);

  useEffect(() => {
    if (!state.metronome.active) return;
    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let count = 0;

    const scheduleNext = () => {
      if (cancelled) return;
      count += 1;
      setBeatTick(count);
      const safeBpm = Math.max(40, Math.min(300, bpmRef.current));
      soundEngine.playMetronomeClick(count % 4 === 1, safeBpm);
      if (safeBpm >= 180 && count % 2 === 1) {
        triggerSafeVibrate(15);
      }
      const delay = Math.max(200, Math.round(60000 / safeBpm));
      timerId = setTimeout(scheduleNext, delay);
    };

    scheduleNext();
    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [state.metronome.active]);

  // 新規コマンド受信時の催眠アンカー音（倍音チャイム）
  const prevCmdIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (
      state.currentCommand &&
      state.currentCommand.id !== prevCmdIdRef.current
    ) {
      prevCmdIdRef.current = state.currentCommand.id;
      soundEngine.playHypnoAnchor('command');
    }
  }, [state.currentCommand]);

  // トランス発動時のアンカー音
  const prevTranceStartRef = useRef<number | null>(null);
  useEffect(() => {
    if (
      state.trance.active &&
      state.trance.startedAt &&
      state.trance.startedAt !== prevTranceStartRef.current
    ) {
      prevTranceStartRef.current = state.trance.startedAt;
      soundEngine.playHypnoAnchor('trance');
    }
  }, [state.trance.active, state.trance.startedAt]);

  // 鐘の音トリガー再生
  const prevBellIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (state.lastBell && state.lastBell.id !== prevBellIdRef.current) {
      prevBellIdRef.current = state.lastBell.id;
      soundEngine.playHypnoBell(state.lastBell.variant);
    }
  }, [state.lastBell]);

  // カスタム音声 / エコー送り返し再生
  const remoteAudioElRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    if (!state.remoteAudio || !state.remoteAudio.active) {
      if (remoteAudioElRef.current) {
        remoteAudioElRef.current.pause();
        remoteAudioElRef.current = null;
      }
      return;
    }

    if (remoteAudioElRef.current) {
      remoteAudioElRef.current.pause();
    }

    const triggerId = state.remoteAudio.triggerId;
    const audio = new Audio(state.remoteAudio.url);
    audio.loop = state.remoteAudio.loop;
    audio.volume = 0.9;
    audio.onended = () => {
      if (!audio.loop && audio.currentTime > 0.2) {
        setEndedAudioTriggerId(triggerId);
      }
    };
    remoteAudioElRef.current = audio;
    if (!muted) {
      audio.play().catch(() => {
        // ブラウザ自動再生ポリシーでブロックされた場合でもUIインジケーターから再生可能
      });
    }

    return () => {
      audio.onended = null;
      audio.pause();
    };
  }, [state.remoteAudio, muted]);

  const toggleMute = () => {
    soundEngine.unlock();
    const next = !muted;
    soundEngine.setMuted(next);
    setMuted(next);
    onUpdateActivity?.({ muted: next });
  };

  const toggleOutputMode = () => {
    soundEngine.unlock();
    const next = audioOutputMode === 'headphone' ? 'speaker' : 'headphone';
    soundEngine.setOutputMode(next);
    setAudioOutputMode(next);
  };

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) clearInterval(holdTimerRef.current);
      if (noteTypingTimerRef.current) clearTimeout(noteTypingTimerRef.current);
    };
  }, []);

  const startHold = () => {
    if (gaveUpRef.current || isGiveUpLocked) return;
    setIsHolding(true);
    onUpdateActivity?.({ holdingGiveUp: true });
    holdStartRef.current = Date.now();
    setHoldProgress(0);

    if (holdTimerRef.current) clearInterval(holdTimerRef.current);
    holdTimerRef.current = setInterval(() => {
      const elapsed = Date.now() - holdStartRef.current;
      const pct = Math.min(100, (elapsed / HOLD_DURATION_MS) * 100);
      setHoldProgress(pct);
      if (elapsed >= HOLD_DURATION_MS) {
        if (holdTimerRef.current) clearInterval(holdTimerRef.current);
        holdTimerRef.current = null;
        gaveUpRef.current = true;
        setIsHolding(false);
        onUpdateActivity?.({ holdingGiveUp: false });
        onGiveUp();
      }
    }, 40);
  };

  const cancelHold = () => {
    if (holdTimerRef.current) {
      clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (isHolding) {
      onUpdateActivity?.({ holdingGiveUp: false });
    }
    setIsHolding(false);
    setHoldProgress(0);
  };

  const handleNoteChange = (val: string) => {
    setNote(val);
    if (val.trim()) {
      if (!noteTypingActiveRef.current) {
        noteTypingActiveRef.current = true;
        onUpdateActivity?.({ typing: true });
      }
      if (noteTypingTimerRef.current) clearTimeout(noteTypingTimerRef.current);
      noteTypingTimerRef.current = setTimeout(() => {
        noteTypingActiveRef.current = false;
        onUpdateActivity?.({ typing: false });
      }, 2500);
    } else if (noteTypingActiveRef.current) {
      if (noteTypingTimerRef.current) clearTimeout(noteTypingTimerRef.current);
      noteTypingActiveRef.current = false;
      onUpdateActivity?.({ typing: false });
    }
  };

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim() || isReactionLocked) return;
    soundEngine.unlock();
    triggerSafeVibrate(20);
    if (noteTypingTimerRef.current) clearTimeout(noteTypingTimerRef.current);
    if (noteTypingActiveRef.current) {
      noteTypingActiveRef.current = false;
      onUpdateActivity?.({ typing: false });
    }
    const text = note.trim();
    onSendReaction('一言報告', 'shaken', 8, text);
    setNote('');
    setSentFeedback(text);
    setTimeout(() => setSentFeedback(null), 1600);
  };

  const isDominantOnline = Boolean(
    state.roles.S && state.peers.some((p) => p.peerId === state.roles.S)
  );
  const domActivity = state.activity.S;

  // ギブアップ妨害を受けたら進行中の長押しタイマーを即時強制停止
  useEffect(() => {
    if (state.sabotageCount > 0 && holdTimerRef.current) {
      clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, [state.sabotageCount]);

  const effectiveHoldProgress = isGiveUpLocked ? 0 : holdProgress;
  const effectiveIsHolding = isGiveUpLocked ? false : isHolding;

  const handleTapReaction = (preset: ReactionPreset, displayLabel: string) => {
    soundEngine.unlock();
    triggerSafeVibrate(20);
    let finalLabel = displayLabel;
    if (state.tease.forcePositive && preset.level === 'limit') {
      finalLabel =
        REWRITTEN_POSITIVE_LABELS[preset.id] || 'もっと厳しくしてください♡';
      onTriggerCutin?.(
        'rewrite',
        '本音に変換♡',
        `「${displayLabel}」→「${finalLabel}」`
      );
    }
    onSendReaction(finalLabel, preset.level, preset.gaugeDelta, note);
    setNote('');
    setSentFeedback(finalLabel);
    setTimeout(() => setSentFeedback(null), 1600);
  };

  return (
    <motion.div
      key={state.lastPunishPulse?.id ?? 'submissive-root'}
      initial={state.lastPunishPulse ? { x: 0 } : false}
      animate={
        state.lastPunishPulse
          ? { x: [0, -10, 10, -8, 8, -4, 4, 0] }
          : { x: 0 }
      }
      transition={{ duration: 0.45 }}
      className={`relative z-10 w-full max-w-xl mx-auto px-4 py-4 pb-28 space-y-4 ${
        state.automation.autoBreak
          ? 'ring-2 ring-inset ring-rose-500/70 shadow-[inset_0_0_40px_rgba(255,0,64,0.25)]'
          : ''
      }`}
      data-testid="submissive-view"
    >
      {/* 自動モード発動インジケーター */}
      {(state.automation.autoBreak ||
        state.automation.autoHypno ||
        state.escalation.active) && (
        <div className="flex flex-wrap items-center gap-2">
          {state.escalation.active && (
            <span
              data-testid="escalation-stage-badge"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#9D00FF]/40 to-[#FF1E8A]/40 border border-[#FF1E8A]/70 text-[11px] font-black text-white"
            >
              調教コース Stage {state.escalation.stage} / 4
            </span>
          )}
          {state.automation.autoBreak && (
            <span
              data-testid="auto-break-badge"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-600/30 border border-rose-400/70 text-[11px] font-black text-rose-100 animate-pulse"
            >
              AUTO OVERLOAD 発動中
            </span>
          )}
          {state.automation.autoHypno && (
            <span
              data-testid="auto-hypno-badge"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#9D00FF]/30 border border-purple-400/70 text-[11px] font-black text-purple-100 animate-pulse"
            >
              AUTO HYPNO 発動中
            </span>
          )}
        </div>
      )}
      {/* ヘッダー */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-[#9D00FF]/25 border border-[#9D00FF]/50 text-purple-200">
            <HeartHandshake className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-base sm:text-lg font-black text-white neon-text">
              される側（M）
            </h1>
            <p className="text-xs text-purple-300/75">
              指示に従い、今の状態を報告してください
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {onToggleReducedMotion && (
            <button
              type="button"
              onClick={() => {
                onToggleReducedMotion();
                onUpdateActivity?.({ reducedMotion: !reducedMotion });
              }}
              data-testid="toggle-reduced-motion-btn"
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                reducedMotion
                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                  : 'border-white/15 bg-black/50 text-purple-200/75'
              }`}
            >
              {reducedMotion ? '低刺激ON' : '低刺激'}
            </button>
          )}

          <button
            type="button"
            onClick={toggleOutputMode}
            data-testid="toggle-audio-mode-btn"
            title={
              audioOutputMode === 'headphone'
                ? 'ヘッドホン（バイノーラル）モード'
                : 'スピーカー（アイソクロニック）モード'
            }
            className="px-2.5 py-1.5 rounded-lg border border-purple-400/40 bg-purple-600/20 text-purple-100 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
          >
            {audioOutputMode === 'headphone' ? (
              <>
                <Headphones className="w-3.5 h-3.5 text-cyan-300" />
                <span className="hidden sm:inline">バイノーラル</span>
              </>
            ) : (
              <>
                <Speaker className="w-3.5 h-3.5 text-pink-300" />
                <span className="hidden sm:inline">スピーカー</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={toggleMute}
            data-testid="toggle-sound-btn"
            aria-label={muted ? 'サウンドを有効化' : 'サウンドをミュート'}
            className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              muted
                ? 'border-white/15 bg-black/50 text-purple-300/70'
                : 'border-[#FF1E8A]/45 bg-[#FF1E8A]/15 text-pink-200'
            }`}
          >
            {muted ? (
              <>
                <VolumeX className="w-3.5 h-3.5" />
                消音
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5" />
                効果音ON
              </>
            )}
          </button>
        </div>
      </header>

      {/* iOS Safari AudioContext interrupted 復帰バナー */}
      {audioInterrupted && !muted && (
        <button
          type="button"
          onClick={() => {
            soundEngine.unlock();
            setAudioInterrupted(false);
          }}
          data-testid="resume-audio-btn"
          className="w-full py-2 px-3 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-bold text-center cursor-pointer"
        >
          音声が一時停止しました — タップして再開
        </button>
      )}

      {/* ご主人様（S）の生気・リアルタイム気配バー */}
      <div
        data-testid="dominant-presence-bar"
        className={`rounded-xl px-3.5 py-2 border flex items-center justify-between gap-2 text-xs transition ${
          domActivity.recording
            ? 'bg-[#FF1E8A]/20 border-[#FF1E8A] text-pink-100 shadow-[0_0_18px_rgba(255,30,138,0.4)]'
            : domActivity.typing
              ? 'bg-purple-600/20 border-purple-400/60 text-purple-100'
              : 'bg-black/45 border-white/10 text-purple-200/85'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {domActivity.recording ? (
            <>
              <Mic className="w-3.5 h-3.5 text-[#FF4DA6] animate-pulse shrink-0" />
              <span className="font-bold truncate">
                ご主人様があなたへ声を吹き込んでいます…
              </span>
            </>
          ) : domActivity.typing ? (
            <>
              <Sparkles className="w-3.5 h-3.5 text-[#FF4DA6] animate-pulse shrink-0" />
              <span className="font-bold truncate">
                ご主人様が命令を打っています…
              </span>
            </>
          ) : isDominantOnline ? (
            <>
              <Eye className="w-3.5 h-3.5 text-[#FF4DA6] shrink-0" />
              <span className="font-medium truncate">
                ご主人様があなたを見ています
              </span>
            </>
          ) : (
            <span className="text-purple-300/60 truncate">
              ご主人様の接続を待っています…
            </span>
          )}
        </div>
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            domActivity.recording
              ? 'bg-rose-400 animate-ping'
              : isDominantOnline
                ? 'bg-[#FF1E8A] animate-pulse'
                : 'bg-slate-500'
          }`}
        />
      </div>

      {/* 限界ゲージ */}
      <LimitGauge value={state.limitGauge} compact />

      {/* リモート音声（カスタム音声／エコー送り返し）再生中インジケーター */}
      {showRemoteAudio && state.remoteAudio && (
        <div
          data-testid="remote-audio-indicator"
          className="glass-panel rounded-xl px-4 py-2.5 flex items-center justify-between border border-[#FF1E8A]/50"
        >
          <span className="text-xs font-bold text-pink-100 flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-[#FF1E8A] animate-pulse" />
            音声再生中: {state.remoteAudio.label}
            {state.remoteAudio.loop ? ' (ループ)' : ''}
          </span>
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              remoteAudioElRef.current?.play().catch(() => {});
            }}
            className="text-[11px] px-2.5 py-1 rounded bg-[#FF1E8A]/25 text-pink-100 font-bold cursor-pointer"
          >
            再生
          </button>
        </div>
      )}

      {/* ルーレット回転中は同期ホイールを大きく表示 */}
      <AnimatePresence>
        {state.rouletteSpin.isSpinning && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            data-testid="submissive-roulette-sync"
          >
            <RouletteWheel
              items={state.rouletteItems}
              spinState={state.rouletteSpin}
              editable={false}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* 無反応監視タイマーバー */}
      {state.tease.nagMonitor && nagRemainingSec !== null && (
        <div
          data-testid="nag-monitor-bar"
          className={`rounded-xl px-4 py-2 border flex items-center justify-between text-xs font-bold ${
            nagRemainingSec <= 5
              ? 'bg-rose-600/30 border-rose-400 text-rose-100 animate-pulse'
              : 'bg-cyan-500/15 border-cyan-400/50 text-cyan-100'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5" />
            無反応監視中：黙っているとペナルティ！
          </span>
          <span className="font-mono font-black">
            残り {nagRemainingSec}s
          </span>
        </div>
      )}

      {/* いまやること（アクティブなタスクのみ表示・完了済みは自動削除） */}
      <section className="space-y-3" data-testid="active-tasks-section">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-black tracking-wider uppercase text-pink-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#FF1E8A]" />
            いまやること
          </h2>
          <span
            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
              activeTaskCount > 0
                ? 'border-[#FF1E8A]/60 bg-[#FF1E8A]/20 text-pink-100'
                : 'border-white/15 bg-black/40 text-purple-300/70'
            }`}
          >
            {activeTaskCount > 0 ? `進行中 ${activeTaskCount}件` : '待機中'}
          </span>
        </div>

        {/* おあずけ承認ゲート */}
        {state.holdGate.active && (
          <div
            data-testid="hold-gate-panel"
            className="glass-panel rounded-2xl border-2 border-[#FF1E8A] p-4 text-center space-y-3 shadow-[0_0_24px_rgba(255,30,138,0.4)]"
          >
            <p className="text-xs font-black tracking-widest uppercase text-[#FF4DA6]">
              HOLD GATE — おあずけ中
            </p>
            <p className="text-sm font-bold text-white">
              {state.holdGate.promptText}
            </p>
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                triggerSafeVibrate(25);
                onBegHoldGate?.();
              }}
              data-testid="beg-hold-gate-btn"
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#FF1E8A] to-[#9D00FF] hover:brightness-110 active:scale-[0.98] text-white font-black text-sm cursor-pointer"
            >
              おねだりする（{state.holdGate.beggedCount}回目）
            </button>
          </div>
        )}

        {/* 実行中の指示カード（期限切れ・完了時は自動削除） */}
        <AnimatePresence mode="wait">
          {activeCommand ? (
            <motion.div
              key={activeCommand.id}
              initial={{ opacity: 0.6, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="glass-panel neon-glow rounded-2xl border-2 border-[#FF1E8A]/65 p-5 text-center space-y-3"
              data-testid="current-command-card"
            >
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FF1E8A]/20 border border-[#FF1E8A]/50 text-xs font-bold text-[#FF4DA6]">
                <Sparkles className="w-3.5 h-3.5" />
                {activeCommand.source === 'roulette'
                  ? 'ルーレット命令（実行中）'
                  : '現在の命令（実行中）'}
              </div>

              <p
                className={`text-xl sm:text-2xl font-black text-white leading-snug neon-text ${
                  isHighStress ? 'glitch-text' : ''
                }`}
                data-testid="current-command-text"
              >
                {activeCommand.text}
              </p>

              {activeCommand.description && (
                <p className="text-xs sm:text-sm text-purple-200/85">
                  {activeCommand.description}
                </p>
              )}

              {remainingSec !== null ? (
                <div className="space-y-2 pt-1">
                  <div
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-black/60 border ${
                      isCommandFrozen
                        ? 'border-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.45)]'
                        : 'border-[#FF1E8A]/45'
                    }`}
                    data-testid="command-countdown"
                  >
                    <Clock
                      className={`w-4 h-4 ${
                        isCommandFrozen
                          ? 'text-cyan-300'
                          : remainingSec <= 5
                            ? 'text-rose-400 animate-ping'
                            : 'text-[#FF1E8A]'
                      }`}
                    />
                    <span
                      className={`font-mono text-2xl font-black ${
                        isCommandFrozen ? 'text-cyan-200' : 'text-white'
                      }`}
                    >
                      {isCommandFrozen ? `❄ ${remainingSec}s (停止中)` : `${remainingSec}s`}
                    </span>
                  </div>
                  {commandProgressPct !== null && (
                    <div className="h-1.5 w-full rounded-full bg-black/60 overflow-hidden border border-white/10">
                      <div
                        className={`h-full transition-all duration-200 ${
                          isCommandFrozen
                            ? 'bg-gradient-to-r from-cyan-400 to-sky-200'
                            : 'bg-gradient-to-r from-[#FF1E8A] to-[#9D00FF]'
                        }`}
                        style={{ width: `${commandProgressPct}%` }}
                      />
                    </div>
                  )}
                </div>
              ) : (
                onCompleteCommand && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.unlock();
                        triggerSafeVibrate(20);
                        onCompleteCommand(activeCommand.id);
                      }}
                      data-testid="complete-command-btn"
                      className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/60 text-emerald-100 text-xs sm:text-sm font-black transition active:scale-[0.98] cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                      完了した（報告して消す）
                    </button>
                  </div>
                )
              )}
            </motion.div>
          ) : activeTaskCount === 0 && !state.rouletteSpin.isSpinning ? (
            <motion.div
              key="waiting-cmd"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="glass-panel rounded-2xl border border-white/10 px-4 py-5 text-center"
              data-testid="waiting-command-card"
            >
              <p className="text-sm font-bold text-purple-200/80">
                次の指示を待っています…
              </p>
              <p className="text-[11px] text-purple-300/60 mt-1">
                新しい命令が届くとここに表示されます
              </p>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* メトロノーム同期インジケーター */}
        {state.metronome.active && (
          <div
            data-testid="submissive-metronome-bar"
            className="glass-panel rounded-xl px-4 py-2.5 flex items-center justify-between border border-[#FF1E8A]/45"
          >
            <div className="flex items-center gap-2.5">
              <motion.div
                key={beatTick}
                initial={{ scale: 1.45 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.18 }}
                className="w-4 h-4 rounded-full bg-[#FF1E8A] shadow-[0_0_12px_#FF1E8A]"
              />
              <span className="text-xs font-bold text-pink-100 flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-[#FF4DA6]" />
                このリズムに合わせて動いて
              </span>
            </div>
            <span
              className="font-mono text-sm font-black text-[#FF4DA6]"
              data-testid="submissive-bpm-value"
            >
              {state.metronome.bpm} BPM
            </span>
          </div>
        )}
      </section>

      {/* クイック・リアクション選択肢 */}
      <div className="glass-panel rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-xs sm:text-sm font-bold text-pink-200 uppercase tracking-wider">
              クイック・リアクション
            </h2>
            {state.tease.forcePositive && (
              <span
                data-testid="force-positive-badge"
                className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/60 text-[10px] font-black text-amber-200"
              >
                言論統制ON
              </span>
            )}
          </div>
          {isReactionLocked ? (
            <span
              data-testid="reaction-lock-badge"
              className="text-xs font-bold text-amber-300 flex items-center gap-1"
            >
              <Lock className="w-3.5 h-3.5" />
              禁止中 ({reactionLockSec}s)
            </span>
          ) : sentFeedback ? (
            <span className="text-xs font-bold text-emerald-300">
              「{sentFeedback}」を送信！
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {REACTION_PRESETS.map((preset) => {
            const displayLabel = getDegradedReactionLabel(
              preset,
              state.limitGauge,
              state.activePack
            );
            const toneClass =
              preset.level === 'limit'
                ? 'border-rose-500/45 bg-rose-500/15 hover:bg-rose-500/30 text-rose-100'
                : preset.level === 'shaken'
                  ? 'border-[#FF1E8A]/45 bg-[#FF1E8A]/15 hover:bg-[#FF1E8A]/30 text-pink-100'
                  : 'border-purple-400/40 bg-purple-600/15 hover:bg-purple-600/30 text-purple-100';

            const isDodgeTarget =
              state.tease.forcePositive && preset.level === 'limit';
            return (
              <button
                key={preset.id}
                type="button"
                disabled={isReactionLocked}
                onMouseEnter={() => {
                  if (isDodgeTarget) {
                    setDodgedBtnId((prev) =>
                      prev === preset.id ? null : preset.id
                    );
                  }
                }}
                onClick={() => handleTapReaction(preset, displayLabel)}
                data-testid={`reaction-btn-${preset.id}`}
                style={
                  isDodgeTarget && dodgedBtnId === preset.id && !reducedMotion
                    ? { transform: 'translate(8px, -3px)' }
                    : undefined
                }
                className={`rounded-xl border px-3 py-3 text-xs sm:text-sm font-bold transition active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${toneClass}`}
              >
                {displayLabel}
              </button>
            );
          })}
        </div>

        {/* 任意の一言メモ（Enterで送信可能） */}
        <form onSubmit={handleSubmitNote} className="flex items-center gap-2 pt-1">
          <MessageSquarePlus className="w-4 h-4 text-purple-300/70 shrink-0" />
          <input
            type="text"
            value={note}
            disabled={isReactionLocked}
            onChange={(e) => handleNoteChange(e.target.value)}
            maxLength={60}
            placeholder="短い一言を入力（Enterで即送信）"
            data-testid="reaction-note-input"
            className="flex-1 rounded-lg bg-black/50 border border-purple-400/30 px-3 py-2 text-xs text-white placeholder:text-purple-300/40 focus:outline-none focus:border-[#FF1E8A] disabled:opacity-40"
          />
          {note.trim() && (
            <button
              type="submit"
              disabled={isReactionLocked}
              data-testid="send-note-btn"
              className="p-2 rounded-lg bg-[#FF1E8A] text-white cursor-pointer disabled:opacity-40"
              aria-label="一言を送信"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          )}
        </form>
      </div>

      {/* 音声録音・写真送信パネル */}
      <MediaRecorderPanel
        roomId={roomId}
        onSendMedia={onSendMedia}
        onStorageError={onStorageError}
        onRecordingChange={(rec) => onUpdateActivity?.({ recording: rec })}
      />

      {/* 画面下部固定：長押しギブアップボタン */}
      <div className="fixed bottom-0 inset-x-0 z-30 p-3 bg-gradient-to-t from-[#0A0510] via-[#0A0510]/95 to-transparent">
        <div className="max-w-xl mx-auto">
          <button
            type="button"
            disabled={isGiveUpLocked}
            onPointerDown={startHold}
            onPointerUp={cancelHold}
            onPointerLeave={cancelHold}
            onPointerCancel={cancelHold}
            data-testid="giveup-hold-btn"
            className="relative w-full overflow-hidden rounded-2xl border-2 border-rose-500/70 bg-rose-950/70 py-3.5 px-5 text-white font-black text-sm sm:text-base shadow-[0_0_24px_rgba(244,63,94,0.35)] select-none cursor-pointer active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {/* プログレスバー背景 */}
            <div
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#FF1E8A] to-rose-600 transition-none"
              style={{ width: `${effectiveHoldProgress}%` }}
            />
            <span className="relative z-10 flex items-center justify-center gap-2">
              {isGiveUpLocked ? (
                <>
                  <Lock className="w-5 h-5 text-rose-300" />
                  {`ギブアップ封印中…耐えて (${giveUpLockSec}s)`}
                </>
              ) : (
                <>
                  <AlertTriangle className="w-5 h-5 text-rose-300" />
                  {effectiveIsHolding
                    ? `そのまま長押し… (${Math.round(effectiveHoldProgress)}%)`
                    : '我慢の限界（2秒長押しでギブアップ）'}
                </>
              )}
            </span>
          </button>
        </div>
      </div>
    </motion.div>
  );
}
