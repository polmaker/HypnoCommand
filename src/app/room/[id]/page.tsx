'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { HypnoBackground } from '@/components/hypno/HypnoBackground';
import { FlashOverlay } from '@/components/hypno/FlashOverlay';
import { HypnoTranceOverlay } from '@/components/hypno/HypnoTranceOverlay';
import { SubliminalOverlay } from '@/components/hypno/SubliminalOverlay';
import { MindFloodOverlay } from '@/components/hypno/MindFloodOverlay';
import { PachinkoCutinOverlay } from '@/components/hypno/PachinkoCutinOverlay';
import { FinishCountdownOverlay } from '@/components/hypno/FinishCountdownOverlay';
import { WaitingLobby } from '@/components/room/WaitingLobby';
import { DominantView } from '@/components/room/DominantView';
import { SubmissiveView } from '@/components/room/SubmissiveView';
import { ObedienceCheckModal } from '@/components/room/ObedienceCheckModal';
import { RepeatChallengeModal } from '@/components/room/RepeatChallengeModal';
import { ResultScreen } from '@/components/room/ResultScreen';
import { SupabaseAlertBanner } from '@/components/room/SupabaseAlertBanner';
import { useRoomSync } from '@/lib/sync/useRoomSync';
import { triggerSafeVibrate } from '@/lib/useImmersiveLock';

function RoomContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();

  const roomId = params?.id || 'default-room';
  const isHost = searchParams.get('host') === '1';
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });

  const {
    peerId,
    myRole,
    state,
    connected,
    syncError,
    reportSyncError,
    clearSyncError,
    syncMode,
    selectRole,
    startGame,
    sendCommand,
    clearCommand,
    updateRouletteItems,
    spinRoulette,
    sendReaction,
    sendMedia,
    giveUp,
    restartGame,
    closeRoom,
    loadRoulettePack,
    triggerPunishPulse,
    setLock,
    triggerTrance,
    endTrance,
    triggerSubliminal,
    sendObedienceCheck,
    respondObedienceCheck,
    failObedienceCheck,
    setMetronome,
    setAutomation,
    setMindFlood,
    sendRepeatChallenge,
    passRepeatChallenge,
    failRepeatChallenge,
    startHoldGate,
    begHoldGate,
    approveHoldGate,
    setEscalation,
    triggerBell,
    addSoundboardClip,
    removeSoundboardClip,
    playRemoteAudio,
    stopRemoteAudio,
    updateActivity,
    modifyCommandTimer,
    setTeaseMode,
    triggerFakeApprove,
    sabotageGiveUp,
    triggerNagPenalty,
    triggerCutin,
    startFinishCountdown,
    controlFinishCountdown,
  } = useRoomSync(roomId, {
    isHost,
    onRoomClosed: () => {
      router.push('/');
    },
  });

  const prevFlashRef = useRef<number | null>(null);
  useEffect(() => {
    if (state.lastFlashAt && state.lastFlashAt !== prevFlashRef.current) {
      prevFlashRef.current = state.lastFlashAt;
      if (state.phase === 'result') {
        triggerSafeVibrate([120, 60, 180]);
      } else {
        triggerSafeVibrate([35, 190, 20]);
      }
    }
  }, [state.lastFlashAt, state.phase]);

  const [now, setNow] = useState<number>(() => Date.now());
  const commandExpiresAt = state.currentCommand?.expiresAt;
  useEffect(() => {
    if (!commandExpiresAt) return;
    const id = setInterval(() => {
      setNow(Date.now());
    }, 500);
    return () => clearInterval(id);
  }, [commandExpiresAt]);

  const isActiveCommand = Boolean(
    state.currentCommand && (!commandExpiresAt || now < commandExpiresAt)
  );
  const isFocusCommand = Boolean(
    isActiveCommand &&
      (state.currentCommand?.text.includes('目隠し') ||
        state.currentCommand?.text.includes('視線'))
  );

  return (
    <main className="relative min-h-dvh w-full overflow-x-clip">
      <HypnoBackground
        intensity={state.limitGauge}
        focusMode={state.phase === 'playing' && isFocusCommand}
        reducedMotion={reducedMotion}
      />
      <FlashOverlay
        triggerAt={state.lastFlashAt}
        reducedMotion={reducedMotion}
        variant={
          state.phase === 'result'
            ? 'gameover'
            : state.lastPunishPulse &&
                state.lastPunishPulse.createdAt === state.lastFlashAt &&
                state.lastPunishPulse.intensity === 'intense'
              ? 'intense'
              : 'command'
        }
      />

      <SupabaseAlertBanner error={syncError} onDismiss={clearSyncError} />

      {state.phase === 'waiting' && (
        <WaitingLobby
          roomId={roomId}
          peerId={peerId}
          myRole={myRole}
          state={state}
          connected={connected}
          syncMode={syncMode}
          onSelectRole={selectRole}
          onStartGame={startGame}
        />
      )}

      {state.phase === 'playing' && myRole === 'S' && (
        <DominantView
          roomId={roomId}
          state={state}
          onSendCommand={sendCommand}
          onClearCommand={(commandId) => clearCommand(commandId, 'S')}
          onSpinRoulette={spinRoulette}
          onUpdateRouletteItems={updateRouletteItems}
          onLoadPack={loadRoulettePack}
          onTriggerPunishPulse={triggerPunishPulse}
          onSetLock={setLock}
          onTriggerTrance={triggerTrance}
          onEndTrance={endTrance}
          onTriggerSubliminal={triggerSubliminal}
          onSendObedienceCheck={sendObedienceCheck}
          onSetMetronome={setMetronome}
          onSetAutomation={setAutomation}
          onSetMindFlood={setMindFlood}
          onSendRepeatChallenge={sendRepeatChallenge}
          onStartHoldGate={startHoldGate}
          onApproveHoldGate={approveHoldGate}
          onSetEscalation={setEscalation}
          onTriggerBell={triggerBell}
          onAddSoundboardClip={addSoundboardClip}
          onRemoveSoundboardClip={removeSoundboardClip}
          onPlayRemoteAudio={playRemoteAudio}
          onStopRemoteAudio={stopRemoteAudio}
          onUpdateActivity={(patch) => updateActivity('S', patch)}
          onModifyCommandTimer={modifyCommandTimer}
          onSetTeaseMode={setTeaseMode}
          onTriggerFakeApprove={triggerFakeApprove}
          onSabotageGiveUp={sabotageGiveUp}
          onStartFinishCountdown={startFinishCountdown}
          onControlFinishCountdown={controlFinishCountdown}
          onCloseRoom={closeRoom}
        />
      )}

      {state.phase === 'playing' && myRole === 'M' && (
        <>
          <HypnoTranceOverlay
            trance={state.trance}
            reducedMotion={reducedMotion}
          />
          <MindFloodOverlay
            mindFlood={state.mindFlood}
            reducedMotion={reducedMotion}
          />
          <SubliminalOverlay burst={state.lastSubliminal} />
          <FinishCountdownOverlay
            countdown={state.finishCountdown}
            reducedMotion={reducedMotion}
            onResolveZero={() => controlFinishCountdown('resolve_zero')}
            onPlea={() => controlFinishCountdown('plea')}
            onDismiss={() => controlFinishCountdown('dismiss')}
          />
          <PachinkoCutinOverlay
            cutin={state.lastCutin}
            reducedMotion={reducedMotion}
          />
          <ObedienceCheckModal
            check={state.obedienceCheck}
            onRespond={respondObedienceCheck}
            onFail={failObedienceCheck}
          />
          <RepeatChallengeModal
            challenge={state.repeatChallenge}
            onPass={passRepeatChallenge}
            onFail={failRepeatChallenge}
          />
          <SubmissiveView
            roomId={roomId}
            state={state}
            reducedMotion={reducedMotion}
            onToggleReducedMotion={() => setReducedMotion((v) => !v)}
            onSendReaction={sendReaction}
            onSendMedia={sendMedia}
            onStorageError={reportSyncError}
            onCompleteCommand={(commandId) => clearCommand(commandId, 'M')}
            onBegHoldGate={begHoldGate}
            onUpdateActivity={(patch) => updateActivity('M', patch)}
            onTriggerNagPenalty={triggerNagPenalty}
            onTriggerCutin={triggerCutin}
            onGiveUp={giveUp}
          />
        </>
      )}

      {state.phase === 'playing' && !myRole && (
        <div className="relative z-10 min-h-dvh flex flex-col items-center justify-center px-4 text-center gap-4">
          <div className="glass-panel rounded-2xl p-6 max-w-sm space-y-3">
            <h2 className="text-lg font-bold text-white">
              ゲームがすでに進行中です
            </h2>
            <p className="text-xs text-purple-200/80">
              このルームはすでに2人の役割が決定して開始されています。トップページから新しい部屋を作成してください。
            </p>
            <button
              type="button"
              onClick={() => router.push('/')}
              className="w-full py-2.5 rounded-xl bg-[#FF1E8A] text-white text-sm font-bold cursor-pointer"
            >
              トップへ戻る
            </button>
          </div>
        </div>
      )}

      {state.phase === 'result' && (
        <ResultScreen
          myRole={myRole}
          state={state}
          onRestart={restartGame}
          onCloseRoom={closeRoom}
        />
      )}
    </main>
  );
}

export default function RoomPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex items-center justify-center bg-[#0A0510] text-pink-300 text-sm">
          ルームへ接続中…
        </div>
      }
    >
      <RoomContent />
    </Suspense>
  );
}
