'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  Bell,
  Clock,
  Crown,
  Eye,
  Flame,
  History,
  Keyboard,
  Lock,
  LogOut,
  MessageSquareHeart,
  Mic,
  Monitor,
  Music,
  Play,
  Radio,
  Repeat,
  RotateCcw,
  Send,
  ShieldAlert,
  Skull,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { TIMER_OPTIONS } from '@/constants/presets';
import { uploadTempMedia } from '@/lib/media';
import { LimitGauge } from '@/components/hypno/LimitGauge';
import { RouletteWheel } from '@/components/hypno/RouletteWheel';
import { MediaReceiverCard } from '@/components/room/MediaReceiverCard';
import { PresetPackId, RoleActivityState, RoomState, RouletteItem, SoundboardClip } from '@/types/hypno';

interface DominantViewProps {
  roomId: string;
  state: RoomState;
  onSendCommand: (text: string, durationSec?: number) => void;
  onClearCommand: (commandId: string) => void;
  onSpinRoulette: (riggedIndex?: number | null, isEncore?: boolean) => void;
  onUpdateRouletteItems: (items: RouletteItem[]) => void;
  onLoadPack: (packId: PresetPackId) => void;
  onTriggerPunishPulse: (intensity?: 'normal' | 'intense') => void;
  onSetLock: (target: 'giveUp' | 'reaction', durationSec: number) => void;
  onTriggerTrance: (message?: string, durationSec?: number) => void;
  onEndTrance: () => void;
  onTriggerSubliminal: (text: string) => void;
  onSendObedienceCheck: (
    promptText: string,
    requiredLabel: string,
    durationSec: number
  ) => void;
  onSetMetronome: (active: boolean, bpm: number) => void;
  onSetAutomation: (autoHypno: boolean, autoBreak: boolean) => void;
  onSetMindFlood: (active: boolean) => void;
  onSendRepeatChallenge: (targetPhrase: string, durationSec: number) => void;
  onStartHoldGate: (promptText?: string) => void;
  onApproveHoldGate: () => void;
  onSetEscalation: (active: boolean, stage: 1 | 2 | 3 | 4) => void;
  onTriggerBell: (variant: 'clear' | 'deep' | 'chime') => void;
  onAddSoundboardClip: (clip: Omit<SoundboardClip, 'id'>) => void;
  onRemoveSoundboardClip: (clipId: string) => void;
  onPlayRemoteAudio: (url: string, label: string, loop: boolean) => void;
  onStopRemoteAudio: () => void;
  onUpdateActivity?: (patch: Partial<Omit<RoleActivityState, 'updatedAt'>>) => void;
  onModifyCommandTimer?: (action: 'extend' | 'toggle_freeze', deltaSec?: number) => void;
  onSetTeaseMode?: (forcePositive: boolean, nagMonitor: boolean) => void;
  onTriggerFakeApprove?: () => void;
  onSabotageGiveUp?: () => void;
  onStartFinishCountdown?: (
    durationSec: number,
    fakeOnZero: boolean,
    message?: string
  ) => void;
  onControlFinishCountdown?: (
    action:
      | 'abort'
      | 'rewind'
      | 'toggle_freeze'
      | 'toggle_fake'
      | 'grant_now'
      | 'dismiss',
    deltaSec?: number
  ) => void;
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
  roomId,
  state,
  onSendCommand,
  onClearCommand,
  onSpinRoulette,
  onUpdateRouletteItems,
  onLoadPack,
  onTriggerPunishPulse,
  onSetLock,
  onTriggerTrance,
  onEndTrance,
  onTriggerSubliminal,
  onSendObedienceCheck,
  onSetMetronome,
  onSetAutomation,
  onSetMindFlood,
  onSendRepeatChallenge,
  onStartHoldGate,
  onApproveHoldGate,
  onSetEscalation,
  onTriggerBell,
  onAddSoundboardClip,
  onRemoveSoundboardClip,
  onPlayRemoteAudio,
  onStopRemoteAudio,
  onUpdateActivity,
  onModifyCommandTimer,
  onSetTeaseMode,
  onTriggerFakeApprove,
  onSabotageGiveUp,
  onStartFinishCountdown,
  onControlFinishCountdown,
  onCloseRoom,
}: DominantViewProps) {
  const [commandText, setCommandText] = useState('');
  const [timerSec, setTimerSec] = useState<number>(30);
  const [tranceText, setTranceText] = useState('頭を空っぽにして、ただ見つめなさい');
  const [checkPrompt, setCheckPrompt] = useState('今すぐ忠誠を示せ');
  const [checkLabel, setCheckLabel] = useState('はい、ご主人様');
  const [checkDuration, setCheckDuration] = useState(5);
  const [repeatPhrase, setRepeatPhrase] = useState('わたしはペットです');
  const [repeatDuration, setRepeatDuration] = useState(20);
  const [clipLabel, setClipLabel] = useState('甘い吐息');
  const [uploadingClip, setUploadingClip] = useState(false);
  const [finishDuration, setFinishDuration] = useState(15);
  const [finishFakeSetup, setFinishFakeSetup] = useState(false);

  // S側 ライブ音声録音ステート
  const [domRecording, setDomRecording] = useState(false);
  const [domRecordSec, setDomRecordSec] = useState(0);
  const [domAudioUrl, setDomAudioUrl] = useState<string | null>(null);
  const [domAudioBlob, setDomAudioBlob] = useState<Blob | null>(null);
  const [domAudioMime, setDomAudioMime] = useState('audio/webm');
  const [domVoiceError, setDomVoiceError] = useState<string | null>(null);
  const [sendingDomVoice, setSendingDomVoice] = useState(false);
  const domRecorderRef = useRef<MediaRecorder | null>(null);
  const domStreamRef = useRef<MediaStream | null>(null);
  const domChunksRef = useRef<Blob[]>([]);
  const domTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const domRecordSecRef = useRef(0);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingActiveRef = useRef(false);
  const remainingSec = useRemainingSeconds(
    state.currentCommand?.pausedRemainingMs != null
      ? undefined
      : state.currentCommand?.expiresAt
  );
  const isCommandFrozen = state.currentCommand?.pausedRemainingMs != null;
  const displayRemainingSec = isCommandFrozen
    ? Math.ceil((state.currentCommand?.pausedRemainingMs ?? 0) / 1000)
    : remainingSec;
  const hasActiveCommand = Boolean(
    state.currentCommand &&
      (isCommandFrozen || remainingSec === null || remainingSec > 0)
  );
  const giveUpLockRem = useRemainingSeconds(state.locks.giveUpLockedUntil ?? undefined);
  const reactionLockRem = useRemainingSeconds(state.locks.reactionLockedUntil ?? undefined);
  const tranceRem = useRemainingSeconds(
    state.trance.active ? (state.trance.expiresAt ?? undefined) : undefined
  );
  const finishCountRem = useRemainingSeconds(
    state.finishCountdown.active && state.finishCountdown.status === 'counting'
      ? (state.finishCountdown.expiresAt ?? undefined)
      : undefined
  );
  const finishDisplayRem =
    state.finishCountdown.status === 'frozen'
      ? Math.ceil((state.finishCountdown.pausedRemainingMs ?? 0) / 1000)
      : finishCountRem;

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // 自動催眠・サブリミナル差し込みモード (autoHypno)
  useEffect(() => {
    if (!state.automation.autoHypno) return;
    const hypnoWords = [
      '逆らえない',
      'もっと深く',
      '頭が空っぽに',
      '考えるな',
      'ただ従え',
    ];
    const tranceMsgs = [
      '深く沈んで、頭を空っぽにしなさい',
      '画面の渦だけを見つめ続けなさい',
      'もう何も考えられなくなる…',
    ];
    let step = 0;

    const runTick = () => {
      step += 1;
      const cur = stateRef.current;
      if (step % 4 === 0 && !cur.trance.active) {
        const msg = tranceMsgs[Math.floor(Math.random() * tranceMsgs.length)];
        onTriggerTrance(msg, 8);
      } else {
        const word = hypnoWords[Math.floor(Math.random() * hypnoWords.length)];
        onTriggerSubliminal(word);
      }
    };

    const firstTimer = setTimeout(runTick, 1800);
    const intervalId = setInterval(runTick, 4800);
    return () => {
      clearTimeout(firstTimer);
      clearInterval(intervalId);
    };
  }, [state.automation.autoHypno, onTriggerSubliminal, onTriggerTrance]);

  // 自動強制追い込みモード (autoBreak / OVERLOAD)
  useEffect(() => {
    if (!state.automation.autoBreak) return;
    const breakWords = [
      '壊れろ',
      '限界を超えろ',
      '逆らえない',
      'もう戻れない',
      'ごめんなさい',
    ];
    const checkPrompts = [
      { p: '今すぐ忠誠を示せ', l: 'はい、ご主人様' },
      { p: 'まだ耐えられるな？', l: '耐えます…！' },
      { p: '逆らう気力はないはずだ', l: '逆らえません' },
    ];
    let tick = 0;

    const runOverload = () => {
      tick += 1;
      const cur = stateRef.current;
      const mode = tick % 5;

      if (mode === 1) {
        onTriggerPunishPulse('intense');
      } else if (mode === 2) {
        const word = breakWords[Math.floor(Math.random() * breakWords.length)];
        onTriggerSubliminal(word);
      } else if (mode === 3) {
        if (tick % 2 === 0) {
          onSetLock('giveUp', 6);
        } else {
          onSetLock('reaction', 5);
        }
      } else if (mode === 4) {
        if (cur.obedienceCheck?.status !== 'pending') {
          const item = checkPrompts[Math.floor(Math.random() * checkPrompts.length)];
          onSendObedienceCheck(item.p, item.l, 5);
        } else {
          onTriggerPunishPulse('intense');
        }
      } else {
        onTriggerPunishPulse('intense');
        if (cur.metronome.active && cur.metronome.bpm < 300) {
          onSetMetronome(true, Math.min(300, cur.metronome.bpm + 15));
        }
      }
    };

    const firstTimer = setTimeout(runOverload, 1200);
    const intervalId = setInterval(runOverload, 3200);
    return () => {
      clearTimeout(firstTimer);
      clearInterval(intervalId);
    };
  }, [
    state.automation.autoBreak,
    onTriggerPunishPulse,
    onTriggerSubliminal,
    onSetLock,
    onSendObedienceCheck,
    onSetMetronome,
  ]);

  // 4段階自動調教エスカレーション進行 & Stage切替時の演出連動
  const applyEscalationStage = (stage: 1 | 2 | 3 | 4) => {
    if (stage === 1) {
      onTriggerTrance('[[深く息を吐いて]]{{pause:1200}}肩の力を抜きなさい', 12);
    } else if (stage === 2) {
      onSetAutomation(true, false);
      onSetMetronome(true, 100);
    } else if (stage === 3) {
      onSetMindFlood(true);
      onLoadPack('pet_shame');
      onSendRepeatChallenge('わたしはペットです', 20);
    } else if (stage === 4) {
      onSetAutomation(true, true);
      onSetMetronome(true, 240);
    }
  };

  useEffect(() => {
    if (!state.escalation.active) return;
    const id = setInterval(() => {
      const curStage = stateRef.current.escalation.stage;
      if (curStage < 4) {
        const nextStage = (curStage + 1) as 1 | 2 | 3 | 4;
        onSetEscalation(true, nextStage);
        applyEscalationStage(nextStage);
      }
    }, 45000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.escalation.active]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commandText.trim()) return;
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    if (typingActiveRef.current) {
      typingActiveRef.current = false;
      onUpdateActivity?.({ typing: false });
    }
    onSendCommand(commandText.trim(), timerSec);
    setCommandText('');
  };

  const handleCommandInputChange = (val: string) => {
    setCommandText(val);
    if (val.trim()) {
      if (!typingActiveRef.current) {
        typingActiveRef.current = true;
        onUpdateActivity?.({ typing: true });
      }
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => {
        typingActiveRef.current = false;
        onUpdateActivity?.({ typing: false });
      }, 2500);
    } else if (typingActiveRef.current) {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      typingActiveRef.current = false;
      onUpdateActivity?.({ typing: false });
    }
  };

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      if (domTimerRef.current) clearInterval(domTimerRef.current);
      domStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const stopDomStream = () => {
    if (domTimerRef.current) {
      clearInterval(domTimerRef.current);
      domTimerRef.current = null;
    }
    domStreamRef.current?.getTracks().forEach((t) => t.stop());
    domStreamRef.current = null;
  };

  const startDomRecording = async () => {
    setDomVoiceError(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setDomVoiceError('このブラウザはマイク録音に対応していません。');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      domStreamRef.current = stream;
      const candidates = [
        'audio/mp4',
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
      ];
      const picked =
        typeof MediaRecorder !== 'undefined'
          ? candidates.find((m) => MediaRecorder.isTypeSupported(m)) || ''
          : '';
      const recorderOptions: MediaRecorderOptions = picked
        ? { mimeType: picked, audioBitsPerSecond: 128000 }
        : { audioBitsPerSecond: 128000 };
      const recorder = new MediaRecorder(stream, recorderOptions);
      const resolvedMime = recorder.mimeType || picked || 'audio/webm';
      setDomAudioMime(resolvedMime);
      domChunksRef.current = [];
      domRecordSecRef.current = 0;
      setDomRecordSec(0);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          domChunksRef.current.push(e.data);
        }
      };
      recorder.onstop = () => {
        const blob = new Blob(domChunksRef.current, { type: resolvedMime });
        setDomRecording(false);
        onUpdateActivity?.({ recording: false });
        stopDomStream();
        if (blob.size === 0) {
          setDomVoiceError('音声が録音できませんでした。もう一度試してください。');
          return;
        }
        if (domAudioUrl) URL.revokeObjectURL(domAudioUrl);
        setDomAudioBlob(blob);
        setDomAudioUrl(URL.createObjectURL(blob));
      };

      domRecorderRef.current = recorder;
      recorder.start();
      setDomRecording(true);
      onUpdateActivity?.({ recording: true });

      domTimerRef.current = setInterval(() => {
        domRecordSecRef.current += 1;
        setDomRecordSec(domRecordSecRef.current);
        if (domRecordSecRef.current >= 30) {
          recorder.stop();
        }
      }, 1000);
    } catch (err) {
      stopDomStream();
      onUpdateActivity?.({ recording: false });
      setDomVoiceError(
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'マイク権限が拒否されました。ブラウザ設定から許可してください。'
          : 'マイクを起動できませんでした。'
      );
    }
  };

  const stopDomRecording = () => {
    if (
      domRecorderRef.current &&
      domRecorderRef.current.state !== 'inactive'
    ) {
      domRecorderRef.current.stop();
    }
  };

  const resetDomVoice = () => {
    if (domAudioUrl) URL.revokeObjectURL(domAudioUrl);
    setDomAudioUrl(null);
    setDomAudioBlob(null);
    setDomRecordSec(0);
    setDomVoiceError(null);
  };

  const sendDomVoiceToSubmissive = async (loop: boolean) => {
    if (!domAudioBlob || sendingDomVoice) return;
    setSendingDomVoice(true);
    setDomVoiceError(null);
    try {
      const res = await uploadTempMedia(
        roomId,
        domAudioBlob,
        'audio',
        domAudioMime
      );
      if (res.failed || !res.url) {
        setDomVoiceError(`音声の送信に失敗しました（${res.storageError || 'エラー'}）`);
        return;
      }
      onPlayRemoteAudio(res.url, 'ご主人様の声', loop);
    } catch {
      setDomVoiceError('音声の送信に失敗しました。');
    } finally {
      setSendingDomVoice(false);
    }
  };

  const isSubmissiveOnline = Boolean(
    state.roles.M && state.peers.some((p) => p.peerId === state.roles.M)
  );
  const subActivity = state.activity.M;
  const latestReaction = state.reactions[0] ?? null;

  const handleSoundboardFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || uploadingClip) return;
    setUploadingClip(true);
    try {
      const res = await uploadTempMedia(
        roomId,
        file,
        'audio',
        file.type || 'audio/mpeg'
      );
      onAddSoundboardClip({
        label: clipLabel.trim() || file.name.replace(/\.[^.]+$/, ''),
        url: res.url,
        storagePath: res.storagePath,
      });
      setClipLabel('');
    } finally {
      setUploadingClip(false);
      e.target.value = '';
    }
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

      {/* M側ライブモニター（相手が今どうなっているかをリアルタイム表示） */}
      <div
        data-testid="submissive-live-monitor"
        className={`glass-panel rounded-2xl p-3.5 space-y-2.5 border ${
          subActivity.holdingGiveUp
            ? 'border-rose-500 shadow-[0_0_24px_rgba(244,63,94,0.45)]'
            : 'border-purple-400/30'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Monitor className="w-4 h-4 text-[#FF4DA6]" />
            <span className="text-xs font-black text-pink-200">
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
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                subActivity.muted
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                  : 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
              }`}
            >
              {subActivity.muted ? (
                <>
                  <VolumeX className="w-3 h-3" />
                  M側消音中
                </>
              ) : (
                <>
                  <Volume2 className="w-3 h-3" />
                  M側音声ON
                </>
              )}
            </span>
            {subActivity.reducedMotion && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border border-cyan-400/40 bg-cyan-500/15 text-cyan-200">
                低刺激ON
              </span>
            )}
          </div>
        </div>

        {/* M側のリアルタイム行動・危険シグナル */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {subActivity.holdingGiveUp && (
            <div className="inline-flex items-center gap-2">
              <span
                data-testid="m-holding-giveup-alert"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-600/40 border border-rose-400 text-rose-100 font-black animate-pulse"
              >
                ⚠ ギブアップ長押し中！
              </span>
              {onSabotageGiveUp && (
                <button
                  type="button"
                  onClick={onSabotageGiveUp}
                  className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-400 to-rose-500 text-black font-black text-xs cursor-pointer hover:brightness-110"
                >
                  💥 今すぐ妨害！
                </button>
              )}
            </div>
          )}
          {subActivity.recording && (
            <span
              data-testid="m-recording-badge"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FF1E8A]/25 border border-[#FF1E8A]/60 text-pink-100 font-bold animate-pulse"
            >
              <Mic className="w-3.5 h-3.5 text-[#FF4DA6]" />
              M側が声を録音中…
            </span>
          )}
          {subActivity.typing && (
            <span
              data-testid="m-typing-badge"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-600/25 border border-purple-400/50 text-purple-100 font-bold"
            >
              ⌨️ M側が一言を入力中…
            </span>
          )}
          {tranceRem && tranceRem > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-cyan-500/20 border border-cyan-400/45 text-cyan-100 font-bold">
              🌀 トランス中 ({tranceRem}s)
            </span>
          )}
          {state.obedienceCheck?.status === 'pending' && (
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-100 font-bold">
              ⚡ 服従チェック応答待ち
            </span>
          )}
          {state.repeatChallenge?.status === 'pending' && (
            <span className="px-2.5 py-1 rounded-lg bg-purple-500/25 border border-purple-400/50 text-purple-100 font-bold">
              ⌨️ 強制復唱を入力中
            </span>
          )}
          {state.holdGate.active && (
            <span className="px-2.5 py-1 rounded-lg bg-[#FF1E8A]/20 border border-[#FF1E8A]/50 text-pink-100 font-bold">
              🔒 おあずけ中 (おねだり {state.holdGate.beggedCount}回)
            </span>
          )}
          {state.finishCountdown.active && (
            <span className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#FF1E8A]/30 to-amber-500/30 border border-amber-300/60 text-amber-100 font-black">
              🌈 フィニッシュ
              {state.finishCountdown.status === 'granted'
                ? '許可済み！'
                : state.finishCountdown.status === 'frozen'
                  ? `凍結 (${finishDisplayRem ?? 0}s)`
                  : `カウント中 (${finishDisplayRem ?? 0}s)`}
              {state.finishCountdown.pleaCount > 0
                ? ` / 懇願${state.finishCountdown.pleaCount}回`
                : ''}
            </span>
          )}
          {hasActiveCommand && state.currentCommand ? (
            <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-white font-bold truncate max-w-full">
              実行中: 「{state.currentCommand.text}」
              {remainingSec !== null ? ` (${remainingSec}s)` : ''}
            </span>
          ) : (
            !subActivity.holdingGiveUp &&
            !subActivity.recording &&
            !subActivity.typing &&
            !state.holdGate.active &&
            !(tranceRem && tranceRem > 0) && (
              <span className="text-purple-300/70">
                現在の状態：次の指示を待機中
              </span>
            )
          )}
        </div>

        {latestReaction && (
          <div className="rounded-lg bg-black/40 border border-white/10 px-3 py-1.5 text-[11px] text-purple-200/85 flex items-center justify-between gap-2">
            <span className="truncate">
              直近の反応：<strong className="text-white">{latestReaction.label}</strong>
              {latestReaction.note ? ` 「${latestReaction.note}」` : ''}
            </span>
            <span className="font-mono text-[10px] text-purple-300/60 shrink-0">
              {new Date(latestReaction.createdAt).toLocaleTimeString('ja-JP', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>
          </div>
        )}
      </div>

      {/* 追い込み・調教コントロール */}
      <div className="glass-panel rounded-2xl p-3.5 space-y-2.5">
        <p className="text-xs font-bold text-pink-200 flex items-center gap-1.5">
          <Flame className="w-4 h-4 text-[#FF1E8A]" />
          追い込み・強制コントロール
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onTriggerPunishPulse('intense')}
            data-testid="punish-pulse-btn"
            className="px-3 py-2.5 rounded-xl bg-gradient-to-r from-[#FF1E8A]/30 to-rose-600/30 hover:from-[#FF1E8A]/45 hover:to-rose-600/45 border border-[#FF1E8A]/50 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition active:scale-[0.98] cursor-pointer"
          >
            <Flame className="w-4 h-4 text-[#FF4DA6]" />
            追い打ちフラッシュ＆振動
          </button>

          <button
            type="button"
            onClick={() =>
              onSetLock('giveUp', giveUpLockRem && giveUpLockRem > 0 ? 0 : 15)
            }
            data-testid="lock-giveup-btn"
            className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              giveUpLockRem && giveUpLockRem > 0
                ? 'border-rose-400 bg-rose-600/30 text-white'
                : 'border-purple-400/35 bg-black/40 hover:bg-purple-900/30 text-purple-100'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            {giveUpLockRem && giveUpLockRem > 0
              ? `ギブアップ封印中 (${giveUpLockRem}s) 解除`
              : 'ギブアップ封印 (15秒)'}
          </button>

          <button
            type="button"
            onClick={() =>
              onSetLock('reaction', reactionLockRem && reactionLockRem > 0 ? 0 : 10)
            }
            data-testid="lock-reaction-btn"
            className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              reactionLockRem && reactionLockRem > 0
                ? 'border-amber-400 bg-amber-600/30 text-white'
                : 'border-purple-400/35 bg-black/40 hover:bg-purple-900/30 text-purple-100'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            {reactionLockRem && reactionLockRem > 0
              ? `リアクション禁止中 (${reactionLockRem}s) 解除`
              : 'リアクション禁止 (10秒)'}
          </button>
        </div>

        {/* 催眠トランス＆サブリミナル */}
        <div className="border-t border-white/10 pt-2.5 space-y-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (tranceRem && tranceRem > 0) return;
              onTriggerTrance(tranceText, 15);
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              value={tranceText}
              onChange={(e) => setTranceText(e.target.value)}
              placeholder="トランス中の催眠メッセージ（Enterで発動）"
              data-testid="trance-message-input"
              className="flex-1 rounded-lg bg-black/50 border border-purple-400/30 px-3 py-2 text-xs text-white placeholder:text-purple-300/40 focus:outline-none focus:border-[#FF1E8A]"
            />
            {tranceRem && tranceRem > 0 ? (
              <button
                key="end-trance"
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  onEndTrance();
                }}
                data-testid="end-trance-btn"
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                トランス解除 ({tranceRem}s)
              </button>
            ) : (
              <button
                key="trigger-trance"
                type="submit"
                data-testid="trigger-trance-btn"
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#9D00FF] to-[#FF1E8A] hover:brightness-110 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                催眠トランス発動 (15秒)
              </button>
            )}
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-purple-300/80 flex items-center gap-1 mr-1">
              <Zap className="w-3 h-3 text-[#FF4DA6]" />
              サブリミナル:
            </span>
            {['逆らえない', 'もっと深く', '頭が空っぽに', 'ごめんなさい'].map(
              (word) => (
                <button
                  key={word}
                  type="button"
                  onClick={() => onTriggerSubliminal(word)}
                  data-testid={`subliminal-btn-${word}`}
                  className="px-2.5 py-1 rounded-md bg-purple-900/40 hover:bg-[#FF1E8A]/30 border border-purple-400/30 text-[11px] font-bold text-pink-100 transition cursor-pointer"
                >
                  {word}
                </button>
              )
            )}
          </div>
        </div>

        {/* 緊急服従チェック & BPMメトロノーム */}
        <div className="border-t border-white/10 pt-2.5 grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* 緊急服従チェック */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (state.obedienceCheck?.status === 'pending') return;
              onSendObedienceCheck(
                checkPrompt.trim() || '今すぐ忠誠を示せ',
                checkLabel.trim() || 'はい、ご主人様',
                checkDuration
              );
            }}
            className="rounded-xl bg-black/40 border border-purple-400/25 p-3 space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-pink-200 flex items-center gap-1.5">
                <AlertOctagon className="w-3.5 h-3.5 text-[#FF1E8A]" />
                緊急服従チェック
              </span>
              {state.obedienceCheck && (
                <span
                  data-testid="obedience-status-badge"
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                    state.obedienceCheck.status === 'pending'
                      ? 'bg-amber-500/20 text-amber-200'
                      : state.obedienceCheck.status === 'passed'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/25 text-rose-300'
                  }`}
                >
                  {state.obedienceCheck.status === 'pending'
                    ? '応答待ち…'
                    : state.obedienceCheck.status === 'passed'
                      ? '服従成功'
                      : '命令不履行！'}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={checkPrompt}
                onChange={(e) => setCheckPrompt(e.target.value)}
                placeholder="質問・命令"
                data-testid="obedience-prompt-input"
                className="rounded-lg bg-black/60 border border-purple-400/30 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF1E8A]"
              />
              <input
                type="text"
                value={checkLabel}
                onChange={(e) => setCheckLabel(e.target.value)}
                placeholder="応答ボタン文字"
                data-testid="obedience-label-input"
                className="rounded-lg bg-black/60 border border-purple-400/30 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF1E8A]"
              />
            </div>
            <div className="flex items-center gap-2">
              <select
                value={checkDuration}
                onChange={(e) => setCheckDuration(Number(e.target.value))}
                data-testid="obedience-duration-select"
                className="rounded-lg bg-black/60 border border-purple-400/30 px-2.5 py-1.5 text-xs text-white"
              >
                <option value={2}>2秒</option>
                <option value={5}>5秒</option>
                <option value={10}>10秒</option>
              </select>
              <button
                type="submit"
                disabled={state.obedienceCheck?.status === 'pending'}
                data-testid="send-obedience-btn"
                className="flex-1 py-1.5 px-3 rounded-lg bg-[#FF1E8A] hover:bg-[#E0115F] disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
              >
                チェック送信
              </button>
            </div>
          </form>

          {/* BPMリズム連動メトロノーム */}
          <div className="rounded-xl bg-black/40 border border-purple-400/25 p-3 space-y-2 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-purple-200 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[#9D00FF]" />
                リズム強制メトロノーム
              </span>
              <span
                className="font-mono text-xs font-bold text-[#FF4DA6]"
                data-testid="dominant-bpm-value"
              >
                {state.metronome.bpm} BPM
              </span>
            </div>
            <input
              type="range"
              min={40}
              max={300}
              step={5}
              value={state.metronome.bpm}
              onChange={(e) =>
                onSetMetronome(state.metronome.active, Number(e.target.value))
              }
              data-testid="bpm-slider"
              className="w-full accent-[#FF1E8A] cursor-pointer"
            />
            <div className="grid grid-cols-4 gap-1">
              {[80, 140, 220, 300].map((presetBpm) => (
                <button
                  key={presetBpm}
                  type="button"
                  onClick={() => onSetMetronome(state.metronome.active, presetBpm)}
                  data-testid={`bpm-preset-${presetBpm}`}
                  className={`py-1 rounded text-[11px] font-mono font-bold border transition cursor-pointer ${
                    state.metronome.bpm === presetBpm
                      ? 'border-[#FF1E8A] bg-[#FF1E8A]/30 text-white'
                      : 'border-white/10 bg-black/40 text-purple-200/80 hover:border-[#FF1E8A]/50'
                  }`}
                >
                  {presetBpm}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                onSetMetronome(!state.metronome.active, state.metronome.bpm)
              }
              data-testid="toggle-metronome-btn"
              className={`w-full py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                state.metronome.active
                  ? 'border-[#FF1E8A] bg-[#FF1E8A]/30 text-white'
                  : 'border-purple-400/35 bg-black/50 text-purple-200 hover:bg-purple-900/30'
              }`}
            >
              {state.metronome.active ? 'メトロノーム停止' : 'メトロノーム開始'}
            </button>
          </div>
        </div>

        {/* 自動モード（自動催眠 / 自動強制追い込み OVERLOAD / Mind Flood） */}
        <div className="border-t border-white/10 pt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() =>
              onSetAutomation(
                !state.automation.autoHypno,
                state.automation.autoBreak
              )
            }
            data-testid="toggle-auto-hypno-btn"
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
              state.automation.autoHypno
                ? 'border-[#9D00FF] bg-[#9D00FF]/35 text-white shadow-[0_0_16px_rgba(157,0,255,0.45)]'
                : 'border-purple-400/35 bg-black/45 text-purple-100 hover:border-[#9D00FF]'
            }`}
          >
            <span className="flex items-center gap-2">
              <Radio
                className={`w-4 h-4 ${
                  state.automation.autoHypno ? 'text-purple-200 animate-spin' : 'text-purple-300'
                }`}
              />
              自動催眠・サブリミナル差し込み
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-black/40">
              {state.automation.autoHypno ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onSetAutomation(
                state.automation.autoHypno,
                !state.automation.autoBreak
              )
            }
            data-testid="toggle-auto-break-btn"
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
              state.automation.autoBreak
                ? 'border-rose-500 bg-gradient-to-r from-rose-600/45 to-[#FF1E8A]/45 text-white shadow-[0_0_20px_rgba(244,63,94,0.5)] animate-pulse'
                : 'border-rose-500/35 bg-black/45 text-rose-100 hover:border-rose-400'
            }`}
          >
            <span className="flex items-center gap-2">
              <Skull className="w-4 h-4 text-rose-400" />
              自動強制追い込み（OVERLOAD）
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-black/40">
              {state.automation.autoBreak ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSetMindFlood(!state.mindFlood.active)}
            data-testid="toggle-mind-flood-btn"
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
              state.mindFlood.active
                ? 'border-cyan-400 bg-cyan-500/25 text-white shadow-[0_0_16px_rgba(34,211,238,0.4)]'
                : 'border-cyan-400/35 bg-black/45 text-cyan-100 hover:border-cyan-400'
            }`}
          >
            <span className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-cyan-300" />
              思考埋め尽くし (Mind Flood)
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-black/40">
              {state.mindFlood.active ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        {/* 思考上書き・強制復唱チャレンジ送信 */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (state.repeatChallenge?.status === 'pending') return;
            onSendRepeatChallenge(
              repeatPhrase.trim() || 'わたしはペットです',
              repeatDuration
            );
          }}
          className="border-t border-white/10 pt-2.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
        >
          <div className="flex items-center gap-1.5 text-xs font-bold text-purple-200 shrink-0">
            <Keyboard className="w-4 h-4 text-[#9D00FF]" />
            強制復唱:
            {state.repeatChallenge && (
              <span
                data-testid="repeat-status-badge"
                className={`text-[10px] px-2 py-0.5 rounded-full ${
                  state.repeatChallenge.status === 'pending'
                    ? 'bg-amber-500/20 text-amber-200'
                    : state.repeatChallenge.status === 'passed'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {state.repeatChallenge.status === 'pending'
                  ? '入力中…'
                  : state.repeatChallenge.status === 'passed'
                    ? '復唱完了'
                    : '復唱失敗'}
              </span>
            )}
          </div>
          <input
            type="text"
            value={repeatPhrase}
            onChange={(e) => setRepeatPhrase(e.target.value)}
            placeholder="復唱させるフレーズ（Enterで送信）"
            data-testid="repeat-phrase-input"
            className="flex-1 rounded-lg bg-black/60 border border-purple-400/30 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF1E8A]"
          />
          <div className="flex items-center gap-2">
            <select
              value={repeatDuration}
              onChange={(e) => setRepeatDuration(Number(e.target.value))}
              data-testid="repeat-duration-select"
              className="rounded-lg bg-black/60 border border-purple-400/30 px-2.5 py-1.5 text-xs text-white"
            >
              <option value={2}>2秒</option>
              <option value={15}>15秒</option>
              <option value={20}>20秒</option>
              <option value={30}>30秒</option>
            </select>
            <button
              type="submit"
              disabled={state.repeatChallenge?.status === 'pending'}
              data-testid="send-repeat-btn"
              className="px-4 py-1.5 rounded-lg bg-[#9D00FF] hover:brightness-110 disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
            >
              復唱させる
            </button>
          </div>
        </form>

        {/* おあずけ承認ゲート & 4段階自動調教エスカレーション */}
        <div className="border-t border-white/10 pt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* おあずけ承認ゲート */}
          <div className="rounded-xl bg-black/45 border border-pink-400/30 p-3 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-pink-200">おあずけ承認ゲート</p>
              <p className="text-[11px] text-purple-300/75">
                {state.holdGate.active
                  ? `おねだり待ち (回数: ${state.holdGate.beggedCount}回)`
                  : '許可するまで次へ進めなくします'}
              </p>
            </div>
            {state.holdGate.active ? (
              <div className="flex items-center gap-1.5 shrink-0">
                {onTriggerFakeApprove && (
                  <button
                    type="button"
                    onClick={onTriggerFakeApprove}
                    data-testid="fake-approve-btn"
                    className="px-2.5 py-2 rounded-lg bg-gradient-to-r from-amber-400 to-rose-500 hover:brightness-110 text-black text-xs font-black cursor-pointer"
                  >
                    フェイク許可
                  </button>
                )}
                <button
                  type="button"
                  onClick={onApproveHoldGate}
                  data-testid="approve-hold-gate-btn"
                  className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black cursor-pointer"
                >
                  よし、許可する
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onStartHoldGate()}
                data-testid="start-hold-gate-btn"
                className="px-3.5 py-2 rounded-lg bg-[#FF1E8A]/25 hover:bg-[#FF1E8A]/40 border border-[#FF1E8A]/60 text-pink-100 text-xs font-bold shrink-0 cursor-pointer"
              >
                おあずけ発動
              </button>
            )}
          </div>

          {/* 4段階自動調教エスカレーション */}
          <div className="rounded-xl bg-black/45 border border-purple-400/35 p-3 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-purple-200">
                4段階自動調教コース
              </p>
              <p className="text-[11px] text-pink-300/80 font-mono">
                {state.escalation.active
                  ? `進行中: Stage ${state.escalation.stage} / 4`
                  : '導入→深化→崩壊→OVERLOAD'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {state.escalation.active && state.escalation.stage < 4 && (
                <button
                  type="button"
                  onClick={() => {
                    const next = (state.escalation.stage + 1) as 1 | 2 | 3 | 4;
                    onSetEscalation(true, next);
                    applyEscalationStage(next);
                  }}
                  data-testid="next-escalation-stage-btn"
                  className="px-2.5 py-2 rounded-lg bg-purple-600/40 hover:bg-purple-600/60 text-white text-[11px] font-bold cursor-pointer"
                >
                  次Stage
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (state.escalation.active) {
                    onSetEscalation(false, 1);
                    onSetAutomation(false, false);
                    onSetMindFlood(false);
                    onSetMetronome(false, 80);
                  } else {
                    onSetEscalation(true, 1);
                    applyEscalationStage(1);
                  }
                }}
                data-testid="toggle-escalation-btn"
                className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                  state.escalation.active
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-gradient-to-r from-[#9D00FF] to-[#FF1E8A] text-white'
                }`}
              >
                {state.escalation.active ? 'コース停止' : 'コース開始'}
              </button>
            </div>
          </div>
        </div>

          {/* パチンコ脳汁・意地悪ギミックパネル */}
          <div className="border-t border-white/10 pt-2.5 space-y-2">
            <p className="text-[11px] font-black tracking-wider text-amber-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              パチンコ脳汁・意地悪ギミック
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() =>
                  onSetTeaseMode?.(
                    !state.tease.forcePositive,
                    state.tease.nagMonitor
                  )
                }
                data-testid="toggle-force-positive-btn"
                className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
                  state.tease.forcePositive
                    ? 'border-amber-300 bg-gradient-to-r from-[#FF1E8A]/45 to-amber-500/35 text-white shadow-[0_0_16px_rgba(250,204,21,0.45)]'
                    : 'border-purple-400/35 bg-black/45 text-purple-100 hover:border-amber-300/60'
                }`}
              >
                <span>強制ドM変換（言論統制）</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-black/50">
                  {state.tease.forcePositive ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onSetTeaseMode?.(
                    state.tease.forcePositive,
                    !state.tease.nagMonitor
                  )
                }
                data-testid="toggle-nag-monitor-btn"
                className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
                  state.tease.nagMonitor
                    ? 'border-cyan-300 bg-cyan-500/25 text-white shadow-[0_0_16px_rgba(34,211,238,0.4)]'
                    : 'border-purple-400/35 bg-black/45 text-purple-100 hover:border-cyan-300/60'
                }`}
              >
                <span>無反応監視（15秒で罰）</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-black/50">
                  {state.tease.nagMonitor ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onSabotageGiveUp?.()}
                data-testid="sabotage-giveup-btn"
                className="px-3 py-2 rounded-xl border border-rose-400/60 bg-gradient-to-r from-rose-600/35 to-amber-500/25 hover:brightness-110 text-xs font-black text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 text-amber-300" />
                ギブアップ妨害＆10秒封印
              </button>
            </div>

            {/* フィニッシュ許可カウントダウン＆寸止め・意地悪介入パネル */}
            <div
              data-testid="finish-countdown-panel"
              className="rounded-xl bg-black/50 border border-amber-400/45 p-3 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-amber-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#FF4DA6]" />
                  フィニッシュ許可カウントダウン（寸止め・意地悪介入可）
                </span>
                {state.finishCountdown.active && (
                  <span
                    data-testid="finish-dominant-status"
                    className="font-mono text-xs font-black text-white px-2.5 py-0.5 rounded-full bg-[#FF1E8A]/35 border border-amber-300/50"
                  >
                    {state.finishCountdown.status === 'granted'
                      ? '🌈 解放許可済み！'
                      : state.finishCountdown.status === 'frozen'
                        ? `❄ 寸止め停止中 (${finishDisplayRem ?? 0}s)`
                        : `残り ${finishDisplayRem ?? 0}s`}
                    {state.finishCountdown.pleaCount > 0
                      ? ` / 懇願 ${state.finishCountdown.pleaCount}回`
                      : ''}
                  </span>
                )}
              </div>

              {!state.finishCountdown.active ? (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={finishDuration}
                    onChange={(e) => setFinishDuration(Number(e.target.value))}
                    data-testid="finish-duration-select"
                    className="rounded-lg bg-black/60 border border-purple-400/35 px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value={3}>3秒（超速）</option>
                    <option value={10}>10秒</option>
                    <option value={15}>15秒</option>
                    <option value={30}>30秒</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setFinishFakeSetup((v) => !v)}
                    data-testid="finish-fake-setup-toggle"
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                      finishFakeSetup
                        ? 'border-rose-400 bg-rose-600/35 text-rose-100'
                        : 'border-white/15 bg-black/40 text-purple-200/80'
                    }`}
                  >
                    😈 0秒フェイク仕込み: {finishFakeSetup ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onStartFinishCountdown?.(finishDuration, finishFakeSetup)
                    }
                    data-testid="start-finish-countdown-btn"
                    className="flex-1 min-w-[180px] py-2 px-4 rounded-lg bg-gradient-to-r from-[#FF1E8A] via-amber-400 to-cyan-400 hover:brightness-110 text-black text-xs font-black cursor-pointer"
                  >
                    🌈 フィニッシュ許可カウント開始
                  </button>
                </div>
              ) : state.finishCountdown.status === 'granted' ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-emerald-300 font-bold">
                    M側の画面に「イっていいよ♡」の解放演出を表示中です
                  </span>
                  <button
                    type="button"
                    onClick={() => onControlFinishCountdown?.('dismiss')}
                    data-testid="finish-dom-dismiss-btn"
                    className="px-3.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
                  >
                    閉じる
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onControlFinishCountdown?.('abort')}
                    data-testid="finish-abort-btn"
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-black cursor-pointer"
                  >
                    🛑 寸止め中断!!
                  </button>
                  <button
                    type="button"
                    onClick={() => onControlFinishCountdown?.('rewind', 10)}
                    data-testid="finish-rewind-btn"
                    className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-[#FF1E8A] hover:brightness-110 text-black text-xs font-black cursor-pointer"
                  >
                    ⏪ +10秒巻き戻し
                  </button>
                  <button
                    type="button"
                    onClick={() => onControlFinishCountdown?.('toggle_freeze')}
                    data-testid="finish-freeze-btn"
                    className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer ${
                      state.finishCountdown.status === 'frozen'
                        ? 'bg-cyan-400 text-black'
                        : 'bg-cyan-500/25 border border-cyan-400/60 text-cyan-100 hover:bg-cyan-500/40'
                    }`}
                  >
                    {state.finishCountdown.status === 'frozen'
                      ? '▶ カウント再開'
                      : '❄ 寸止めフリーズ'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onControlFinishCountdown?.('toggle_fake')}
                    data-testid="finish-toggle-fake-btn"
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                      state.finishCountdown.fakeOnZero
                        ? 'border-rose-400 bg-rose-600/40 text-white'
                        : 'border-white/15 bg-black/40 text-purple-200'
                    }`}
                  >
                    😈 0秒フェイク: {state.finishCountdown.fakeOnZero ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onControlFinishCountdown?.('grant_now')}
                    data-testid="finish-grant-now-btn"
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black cursor-pointer"
                  >
                    🌈 今すぐ許可
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 鐘の音 & カスタム音声サウンドボード */}
        <div className="border-t border-white/10 pt-2.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onTriggerBell('chime')}
                data-testid="trigger-bell-chime-btn"
                className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-xs font-bold text-amber-100 flex items-center gap-1.5 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                チーン (おりん)
              </button>
              <button
                type="button"
                onClick={() => onTriggerBell('clear')}
                data-testid="trigger-bell-clear-btn"
                className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/45 text-xs font-bold text-cyan-100 flex items-center gap-1.5 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                催眠ベル (528Hz)
              </button>
              <button
                type="button"
                onClick={() => onTriggerBell('deep')}
                data-testid="trigger-bell-deep-btn"
                className="px-3 py-1.5 rounded-lg bg-purple-600/20 hover:bg-purple-600/35 border border-purple-400/45 text-xs font-bold text-purple-100 flex items-center gap-1.5 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                重厚な鐘 (196Hz)
              </button>
            </div>

            {state.remoteAudio?.active && (
              <button
                type="button"
                onClick={onStopRemoteAudio}
                data-testid="stop-remote-audio-btn"
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                相手側の音声停止 ({state.remoteAudio.label})
              </button>
            )}
          </div>

          {/* S側ライブ音声録音（生の声をM側へ届ける） */}
          <div
            data-testid="dominant-voice-recorder"
            className="rounded-xl bg-black/45 border border-[#FF1E8A]/35 p-3 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-pink-200 flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5 text-[#FF1E8A]" />
                S側の生の声を録音してM側へ流す
              </span>
              {domRecording && (
                <span className="text-[11px] font-mono font-bold text-rose-300 animate-pulse">
                  録音中 {domRecordSec}s / 30s
                </span>
              )}
            </div>

            {domVoiceError && (
              <p className="text-xs text-rose-300">{domVoiceError}</p>
            )}

            {!domAudioUrl ? (
              <div className="flex items-center gap-2">
                {!domRecording ? (
                  <button
                    type="button"
                    onClick={startDomRecording}
                    data-testid="dom-start-record-btn"
                    className="w-full py-2 px-3 rounded-lg bg-[#FF1E8A]/25 hover:bg-[#FF1E8A]/40 border border-[#FF1E8A]/60 text-pink-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Mic className="w-3.5 h-3.5 text-[#FF4DA6]" />
                    声を録音する（囁き・音声指示）
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopDomRecording}
                    data-testid="dom-stop-record-btn"
                    className="w-full py-2 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 animate-pulse cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    録音停止 ({domRecordSec}s)
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2" data-testid="dom-audio-preview-box">
                <audio controls src={domAudioUrl} className="w-full h-8" />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={resetDomVoice}
                    className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-purple-200 flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    録り直す
                  </button>
                  <button
                    type="button"
                    disabled={sendingDomVoice}
                    onClick={() => sendDomVoiceToSubmissive(false)}
                    data-testid="dom-play-voice-once-btn"
                    className="flex-1 py-1.5 px-3 rounded-lg bg-[#FF1E8A] hover:bg-[#E0115F] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {sendingDomVoice ? '送信中…' : 'M側で1回流す'}
                  </button>
                  <button
                    type="button"
                    disabled={sendingDomVoice}
                    onClick={() => sendDomVoiceToSubmissive(true)}
                    data-testid="dom-play-voice-loop-btn"
                    className="flex-1 py-1.5 px-3 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Repeat className="w-3.5 h-3.5" />
                    M側でループ再生
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* カスタム音声サウンドボード */}
          <div className="rounded-xl bg-black/45 border border-purple-400/25 p-3 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <span className="text-xs font-bold text-pink-200 flex items-center gap-1.5 shrink-0">
                <Music className="w-3.5 h-3.5 text-[#FF1E8A]" />
                カスタム音声サウンドボード:
              </span>
              <input
                type="text"
                value={clipLabel}
                onChange={(e) => setClipLabel(e.target.value)}
                placeholder="音声ラベル（例：甘い吐息）"
                data-testid="soundboard-label-input"
                className="flex-1 rounded-lg bg-black/60 border border-purple-400/30 px-2.5 py-1.5 text-xs text-white"
              />
              <label className="px-3 py-1.5 rounded-lg bg-[#FF1E8A]/20 hover:bg-[#FF1E8A]/35 border border-[#FF1E8A]/50 text-xs font-bold text-pink-100 flex items-center justify-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploadingClip ? '登録中…' : '音声ファイル追加'}
                <input
                  type="file"
                  accept="audio/*"
                  onChange={handleSoundboardFile}
                  data-testid="soundboard-file-input"
                  className="hidden"
                />
              </label>
            </div>

            {state.soundboard.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1" data-testid="soundboard-list">
                {state.soundboard.map((clip) => (
                  <div
                    key={clip.id}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-purple-950/60 border border-purple-400/35 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-bold text-white">{clip.label}</span>
                    <button
                      type="button"
                      onClick={() => onPlayRemoteAudio(clip.url, clip.label, false)}
                      data-testid={`play-clip-${clip.label}`}
                      title="相手側で1回再生"
                      className="p-1 rounded bg-[#FF1E8A]/30 hover:bg-[#FF1E8A]/50 text-white cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onPlayRemoteAudio(clip.url, clip.label, true)}
                      title="相手側でループ再生"
                      className="p-1 rounded bg-purple-600/40 hover:bg-purple-600/60 text-white cursor-pointer"
                    >
                      <Repeat className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveSoundboardClip(clip.id)}
                      title="削除"
                      className="p-1 text-purple-300/70 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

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
          {hasActiveCommand && state.currentCommand && (
            <span
              data-testid="dominant-active-command"
              className="text-xs text-purple-300/80 flex flex-wrap items-center gap-1.5"
            >
              現在発動中:{' '}
              <strong className="text-white max-w-[140px] sm:max-w-[200px] truncate inline-block align-bottom">
                {state.currentCommand.text}
              </strong>
              {displayRemainingSec !== null && (
                <span
                  className={`font-mono font-bold ${
                    isCommandFrozen ? 'text-cyan-300' : 'text-[#FF4DA6]'
                  }`}
                >
                  ({isCommandFrozen ? `凍結 ${displayRemainingSec}s` : `${displayRemainingSec}s`})
                </span>
              )}
              {onModifyCommandTimer && (
                <>
                  <button
                    type="button"
                    onClick={() => onModifyCommandTimer('extend', 15)}
                    data-testid="extend-command-btn"
                    className="px-2 py-0.5 rounded bg-gradient-to-r from-amber-400/85 to-[#FF1E8A]/85 hover:brightness-110 text-[10px] font-black text-black cursor-pointer"
                  >
                    +15s延長
                  </button>
                  <button
                    type="button"
                    onClick={() => onModifyCommandTimer('toggle_freeze')}
                    data-testid="freeze-command-btn"
                    className={`px-2 py-0.5 rounded text-[10px] font-black cursor-pointer ${
                      isCommandFrozen
                        ? 'bg-cyan-400 text-black'
                        : 'bg-cyan-500/25 border border-cyan-400/50 text-cyan-100 hover:bg-cyan-500/40'
                    }`}
                  >
                    {isCommandFrozen ? '凍結解除' : '時間停止'}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => onClearCommand(state.currentCommand!.id)}
                data-testid="clear-command-btn"
                title="現在の指示をクリア"
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/10 hover:bg-rose-500/30 text-[10px] font-bold text-purple-100 hover:text-white transition cursor-pointer"
              >
                <X className="w-3 h-3" />
                クリア
              </button>
            </span>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            id="command-input"
            type="text"
            value={commandText}
            onChange={(e) => handleCommandInputChange(e.target.value)}
            placeholder="例：そのまま30秒間じっと我慢して…（Enterで送信）"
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
          activePack={state.activePack}
          onSpin={onSpinRoulette}
          onUpdateItems={onUpdateRouletteItems}
          onLoadPack={onLoadPack}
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
                  <MediaReceiverCard
                    key={item.id}
                    item={item}
                    onEchoPlay={onPlayRemoteAudio}
                  />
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
