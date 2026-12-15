'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  diagnoseSupabaseHealth,
  getSupabaseClient,
  isSupabaseConfigured,
} from '@/lib/supabase';
import { cleanupRoomMedia } from '@/lib/media';
import { applySyncEvent, createInitialRoomState } from '@/lib/sync/reducer';
import { ROULETTE_PACKS } from '@/constants/presets';
import {
  CommandItem,
  MediaItem,
  PachinkoCutinEvent,
  PachinkoCutinKind,
  PeerInfo,
  PresetPackId,
  ReactionItem,
  RemoteAudioTrigger,
  Role,
  RoleActivityState,
  RoomState,
  RouletteItem,
  SoundboardClip,
  SyncErrorInfo,
  SyncEvent,
} from '@/types/hypno';

interface WirePacket {
  eventId: string;
  senderPeerId: string;
  event: SyncEvent;
}

function getOrCreatePeerId(roomId: string): string {
  if (typeof window === 'undefined') return 'ssr-peer';
  const key = `hypno_peer_id_${roomId}`;
  let existing = window.sessionStorage.getItem(key);
  if (!existing) {
    existing =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `peer-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    window.sessionStorage.setItem(key, existing);
  }
  return existing;
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function useRoomSync(
  roomId: string,
  options?: { isHost?: boolean; onRoomClosed?: () => void }
) {
  const [peerId] = useState<string>(() => getOrCreatePeerId(roomId));
  const [state, setState] = useState<RoomState>(() =>
    createInitialRoomState(roomId)
  );
  const [connected, setConnected] = useState(() => !isSupabaseConfigured);
  const [syncError, setSyncError] = useState<SyncErrorInfo | null>(null);
  const [syncMode] = useState<'supabase' | 'local'>(() =>
    isSupabaseConfigured ? 'supabase' : 'local'
  );

  const reportSyncError = useCallback((err: SyncErrorInfo) => {
    setSyncError(err);
  }, []);

  const clearSyncError = useCallback(() => {
    setSyncError(null);
  }, []);

  const stateRef = useRef<RoomState>(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const processedIdsRef = useRef<Set<string>>(new Set());
  const bcRef = useRef<BroadcastChannel | null>(null);
  const lastSeqRef = useRef<number>(0);
  const supabaseChannelRef = useRef<ReturnType<
    NonNullable<ReturnType<typeof getSupabaseClient>>['channel']
  > | null>(null);
  const onRoomClosedRef = useRef(options?.onRoomClosed);
  useEffect(() => {
    onRoomClosedRef.current = options?.onRoomClosed;
  }, [options?.onRoomClosed]);

  const sendPacket = useCallback(
    (event: SyncEvent) => {
      const packet: WirePacket = {
        eventId: generateId('evt'),
        senderPeerId: peerId,
        event,
      };
      processedIdsRef.current.add(packet.eventId);

      // 自分のローカル状態に即時反映
      setState((prev) => applySyncEvent(prev, event));

      if (syncMode === 'supabase') {
        supabaseChannelRef.current
          ?.send({
            type: 'broadcast',
            event: 'hypno_event',
            payload: packet,
          })
          .then((res) => {
            if (res === 'rate limited') {
              setSyncError({
                kind: 'rate_limit',
                title: 'Supabase メッセージレート制限',
                message:
                  '短時間の送信上限に達したため同期が遅延しています。少し間隔を空けて操作してください。',
                occurredAt: Date.now(),
              });
            } else if (res === 'error' || res === 'timed out') {
              diagnoseSupabaseHealth(`Broadcast send ${res}`).then(setSyncError);
            }
          })
          .catch(() => {
            diagnoseSupabaseHealth('Broadcast send exception').then(setSyncError);
          });
      } else {
        // BroadcastChannel（同一ブラウザ別タブ即時同期）
        try {
          bcRef.current?.postMessage(packet);
        } catch {
          // ignore
        }
        // ローカルAPIリレー（別コンテキスト・別ウィンドウ間同期）
        fetch('/api/local-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomId, peerId, event: { ...event, _eid: packet.eventId } }),
        }).catch(() => {
          // ignore network errors during unmount
        });
      }
    },
    [peerId, roomId, syncMode]
  );

  const handleIncomingPacket = useCallback(
    (packet: WirePacket) => {
      if (!packet || !packet.event) return;
      if (packet.senderPeerId === peerId) return;
      if (processedIdsRef.current.has(packet.eventId)) return;

      processedIdsRef.current.add(packet.eventId);
      if (processedIdsRef.current.size > 600) {
        const arr = Array.from(processedIdsRef.current).slice(-300);
        processedIdsRef.current = new Set(arr);
      }

      const evt = packet.event;

      if (evt.type === 'REQUEST_STATE') {
        const cur = stateRef.current;
        // すでに役割選択やゲーム進行など共有すべき状態を持っている場合のみ返す
        if (
          cur.roles.S ||
          cur.roles.M ||
          cur.phase !== 'waiting' ||
          cur.commandHistory.length > 0
        ) {
          const syncPacket: WirePacket = {
            eventId: generateId('evt'),
            senderPeerId: peerId,
            event: {
              type: 'SYNC_STATE',
              state: cur,
              toPeerId: evt.fromPeerId,
            },
          };
          if (syncMode === 'supabase') {
            supabaseChannelRef.current?.send({
              type: 'broadcast',
              event: 'hypno_event',
              payload: syncPacket,
            });
          } else {
            try {
              bcRef.current?.postMessage(syncPacket);
            } catch {
              // ignore
            }
            fetch('/api/local-sync', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                roomId,
                peerId,
                event: { ...syncPacket.event, _eid: syncPacket.eventId },
              }),
            }).catch(() => {});
          }
        }
        return;
      }

      if (evt.type === 'SYNC_STATE') {
        if (evt.toPeerId && evt.toPeerId !== peerId) return;
        setState((prev) => {
          const incoming = evt.state;
          const hasSelf = incoming.peers.some((p) => p.peerId === peerId);
          const selfPeer = prev.peers.find((p) => p.peerId === peerId);
          const mergedPeers =
            !hasSelf && selfPeer
              ? [...incoming.peers, selfPeer]
              : incoming.peers;

          // すでに自分が選択したロールがあれば、空の状態で上書きしない
          const mergedRoles = { ...incoming.roles };
          if (prev.roles.S === peerId && !mergedRoles.S) {
            mergedRoles.S = peerId;
          }
          if (prev.roles.M === peerId && !mergedRoles.M) {
            mergedRoles.M = peerId;
          }

          return {
            ...incoming,
            peers: mergedPeers,
            roles: mergedRoles,
          };
        });
        return;
      }

      if (evt.type === 'CLOSE_ROOM') {
        const storagePaths = stateRef.current.mediaItems
          .map((m) => m.storagePath)
          .filter((p): p is string => Boolean(p));
        cleanupRoomMedia(storagePaths);
        onRoomClosedRef.current?.();
        return;
      }

      setState((prev) => applySyncEvent(prev, evt));
    },
    [peerId, roomId, syncMode]
  );

  useEffect(() => {
    const selfPeer: PeerInfo = {
      peerId,
      joinedAt: Date.now(),
      isHost: options?.isHost,
    };

    if (syncMode === 'supabase') {
      const supabase = getSupabaseClient();
      if (!supabase) return;

      const channel = supabase.channel(`hypno-room:${roomId}`, {
        config: {
          broadcast: { self: false },
          presence: { key: peerId },
        },
      });
      supabaseChannelRef.current = channel;

      channel
        .on('broadcast', { event: 'hypno_event' }, ({ payload }) => {
          handleIncomingPacket(payload as WirePacket);
        })
        .on('presence', { event: 'sync' }, () => {
          const presenceState = channel.presenceState<PeerInfo>();
          const activePeers: PeerInfo[] = [];
          for (const key of Object.keys(presenceState)) {
            const entries = presenceState[key];
            if (entries && entries.length > 0) {
              activePeers.push({
                peerId: entries[0].peerId || key,
                joinedAt: entries[0].joinedAt || Date.now(),
                isHost: entries[0].isHost,
              });
            }
          }
          setState((prev) => ({
            ...prev,
            peers: activePeers,
          }));
        })
        .subscribe(async (status, err) => {
          if (status === 'SUBSCRIBED') {
            setConnected(true);
            setSyncError(null);
            await channel.track(selfPeer);
            sendPacket({ type: 'PEER_JOIN', peer: selfPeer });
            sendPacket({ type: 'REQUEST_STATE', fromPeerId: peerId });
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            setConnected(false);
            const diagnosed = await diagnoseSupabaseHealth(err?.message || status);
            setSyncError(diagnosed);
          } else if (status === 'CLOSED') {
            setConnected(false);
          }
        });

      return () => {
        sendPacket({ type: 'PEER_LEAVE', peerId });
        supabase.removeChannel(channel);
        supabaseChannelRef.current = null;
      };
    } else {
      // ローカルフォールバックモード（BroadcastChannel + /api/local-sync）
      let bc: BroadcastChannel | null = null;
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel(`hypno-room-${roomId}`);
        bcRef.current = bc;
        bc.onmessage = (msg) => {
          handleIncomingPacket(msg.data as WirePacket);
        };
      }

      queueMicrotask(() => {
        sendPacket({ type: 'PEER_JOIN', peer: selfPeer });
        sendPacket({ type: 'REQUEST_STATE', fromPeerId: peerId });
      });

      let active = true;
      const poll = async () => {
        if (!active) return;
        try {
          const res = await fetch(
            `/api/local-sync?roomId=${encodeURIComponent(roomId)}&since=${lastSeqRef.current}&peerId=${encodeURIComponent(peerId)}`,
            { cache: 'no-store' }
          );
          if (res.ok) {
            const data = (await res.json()) as {
              seq: number;
              events: Array<{
                seq: number;
                senderPeerId: string;
                event: SyncEvent & { _eid?: string };
              }>;
            };
            if (typeof data.seq === 'number' && data.seq > lastSeqRef.current) {
              lastSeqRef.current = data.seq;
            }
            for (const item of data.events) {
              const eid = item.event._eid || `seq-${item.seq}`;
              handleIncomingPacket({
                eventId: eid,
                senderPeerId: item.senderPeerId,
                event: item.event,
              });
            }
          }
        } catch {
          // ignore transient poll error
        }
      };

      const intervalId = setInterval(poll, 250);

      const handleBeforeUnload = () => {
        sendPacket({ type: 'PEER_LEAVE', peerId });
      };
      window.addEventListener('beforeunload', handleBeforeUnload);

      return () => {
        active = false;
        clearInterval(intervalId);
        window.removeEventListener('beforeunload', handleBeforeUnload);
        sendPacket({ type: 'PEER_LEAVE', peerId });
        bc?.close();
        bcRef.current = null;
      };
    }
  }, [handleIncomingPacket, options?.isHost, peerId, roomId, sendPacket, syncMode]);

  // アクションヘルパー群
  const selectRole = useCallback(
    (role: Role | null) => {
      sendPacket({ type: 'SELECT_ROLE', peerId, role });
    },
    [peerId, sendPacket]
  );

  const startGame = useCallback(() => {
    sendPacket({ type: 'START_GAME' });
  }, [sendPacket]);

  const sendCommand = useCallback(
    (text: string, durationSec?: number) => {
      const now = Date.now();
      const command: CommandItem = {
        id: generateId('cmd'),
        text,
        source: 'text',
        durationSec: durationSec && durationSec > 0 ? durationSec : undefined,
        createdAt: now,
        expiresAt:
          durationSec && durationSec > 0 ? now + durationSec * 1000 : undefined,
      };
      sendPacket({ type: 'SEND_COMMAND', command });
    },
    [sendPacket]
  );

  const clearCommand = useCallback(
    (commandId: string, completedBy?: 'M' | 'S') => {
      sendPacket({
        type: 'CLEAR_COMMAND',
        commandId,
        completedBy,
        clearedAt: Date.now(),
      });
    },
    [sendPacket]
  );

  const updateRouletteItems = useCallback(
    (items: RouletteItem[]) => {
      sendPacket({ type: 'UPDATE_ROULETTE_ITEMS', items });
    },
    [sendPacket]
  );

  const spinRoulette = useCallback(
    (riggedIndex?: number | null, isEncore = false) => {
      const items = stateRef.current.rouletteItems;
      if (items.length === 0 || stateRef.current.rouletteSpin.isSpinning) return;

      const targetIndex =
        typeof riggedIndex === 'number' &&
        riggedIndex >= 0 &&
        riggedIndex < items.length
          ? riggedIndex
          : Math.floor(Math.random() * items.length);
      const resultItem = items[targetIndex];
      const spinId = generateId('spin');
      const startedAt = Date.now();
      const cutin: PachinkoCutinEvent | undefined = isEncore
        ? {
            id: generateId('cutin'),
            kind: 'encore_roulette',
            headline: '擬似連!! 激アツ再回転!!',
            subline: '今のなし♡ まだまだ逃がさないよ',
            createdAt: startedAt,
          }
        : undefined;

      sendPacket({
        type: 'SPIN_ROULETTE',
        spinId,
        targetIndex,
        startedAt,
        resultItem,
        isEncore,
        cutin,
      });

      // ルーレットアニメーション完了時間（3.6秒後）に結果を指示として確定させる
      setTimeout(() => {
        if (
          stateRef.current.rouletteSpin.spinId === spinId &&
          stateRef.current.phase === 'playing'
        ) {
          const now = Date.now();
          const command: CommandItem = {
            id: generateId('cmd'),
            text: resultItem.title,
            description: resultItem.description,
            source: 'roulette',
            durationSec: resultItem.durationSec,
            createdAt: now,
            expiresAt: resultItem.durationSec
              ? now + resultItem.durationSec * 1000
              : undefined,
          };
          sendPacket({ type: 'FINISH_ROULETTE', spinId, command });
        }
      }, 3600);
    },
    [sendPacket]
  );

  const sendReaction = useCallback(
    (label: string, level: ReactionItem['level'], gaugeDelta: number, note?: string) => {
      const reaction: ReactionItem = {
        id: generateId('react'),
        label,
        level,
        note: note?.trim() ? note.trim() : undefined,
        createdAt: Date.now(),
      };
      const nextGauge = Math.max(
        5,
        Math.min(98, stateRef.current.limitGauge + gaugeDelta)
      );
      sendPacket({ type: 'SEND_REACTION', reaction, nextGauge });
    },
    [sendPacket]
  );

  const sendMedia = useCallback(
    (media: Omit<MediaItem, 'id' | 'createdAt'>) => {
      const item: MediaItem = {
        ...media,
        id: generateId('media'),
        createdAt: Date.now(),
      };
      sendPacket({ type: 'SEND_MEDIA', media: item });
    },
    [sendPacket]
  );

  const giveUp = useCallback(() => {
    sendPacket({ type: 'GIVE_UP', endedAt: Date.now() });
  }, [sendPacket]);

  const restartGame = useCallback(
    (swapRoles: boolean) => {
      sendPacket({ type: 'RESTART_GAME', swapRoles });
    },
    [sendPacket]
  );

  const closeRoom = useCallback(async () => {
    const storagePaths = stateRef.current.mediaItems
      .map((m) => m.storagePath)
      .filter((p): p is string => Boolean(p));
    await cleanupRoomMedia(storagePaths);
    sendPacket({ type: 'CLOSE_ROOM' });
    onRoomClosedRef.current?.();
  }, [sendPacket]);

  const loadRoulettePack = useCallback(
    (packId: PresetPackId) => {
      const pack = ROULETTE_PACKS[packId];
      if (!pack) return;
      sendPacket({
        type: 'LOAD_ROULETTE_PACK',
        packId,
        items: pack.items,
      });
    },
    [sendPacket]
  );

  const triggerPunishPulse = useCallback(
    (intensity: 'normal' | 'intense' = 'intense') => {
      sendPacket({
        type: 'TRIGGER_PUNISH_PULSE',
        pulse: {
          id: generateId('pulse'),
          intensity,
          createdAt: Date.now(),
        },
      });
    },
    [sendPacket]
  );

  const setLock = useCallback(
    (target: 'giveUp' | 'reaction', durationSec: number) => {
      const until = durationSec > 0 ? Date.now() + durationSec * 1000 : null;
      sendPacket({ type: 'SET_LOCK', target, until });
    },
    [sendPacket]
  );

  const triggerTrance = useCallback(
    (message = '頭を空っぽにして、ただ見つめなさい', durationSec = 15) => {
      const startedAt = Date.now();
      sendPacket({ type: 'TRIGGER_TRANCE', message, durationSec, startedAt });
    },
    [sendPacket]
  );

  const endTrance = useCallback(() => {
    sendPacket({ type: 'END_TRANCE' });
  }, [sendPacket]);

  const triggerSubliminal = useCallback(
    (text = '逆らえない') => {
      sendPacket({
        type: 'TRIGGER_SUBLIMINAL',
        burst: {
          id: generateId('sub'),
          text,
          createdAt: Date.now(),
        },
      });
    },
    [sendPacket]
  );

  const sendObedienceCheck = useCallback(
    (
      promptText = '今すぐ忠誠を示せ',
      requiredLabel = 'はい、ご主人様',
      durationSec = 5
    ) => {
      const now = Date.now();
      sendPacket({
        type: 'SEND_OBEDIENCE_CHECK',
        check: {
          id: generateId('check'),
          promptText,
          requiredLabel,
          durationSec,
          deadlineAt: now + durationSec * 1000,
          status: 'pending',
        },
      });
    },
    [sendPacket]
  );

  const respondObedienceCheck = useCallback(
    (checkId: string) => {
      sendPacket({
        type: 'RESPOND_OBEDIENCE_CHECK',
        checkId,
        respondedAt: Date.now(),
      });
    },
    [sendPacket]
  );

  const failObedienceCheck = useCallback(
    (checkId: string) => {
      sendPacket({
        type: 'FAIL_OBEDIENCE_CHECK',
        checkId,
        failedAt: Date.now(),
      });
    },
    [sendPacket]
  );

  const setMetronome = useCallback(
    (active: boolean, bpm: number) => {
      sendPacket({ type: 'SET_METRONOME', active, bpm });
    },
    [sendPacket]
  );

  const setAutomation = useCallback(
    (autoHypno: boolean, autoBreak: boolean) => {
      sendPacket({ type: 'SET_AUTOMATION', autoHypno, autoBreak });
    },
    [sendPacket]
  );

  const setMindFlood = useCallback(
    (
      active: boolean,
      words: string[] = [
        '逆らえない',
        '考えるな',
        'もっと深く',
        'ごしゅじんさま',
        '頭が空っぽに',
        'ただ従え',
      ]
    ) => {
      sendPacket({ type: 'SET_MIND_FLOOD', active, words });
    },
    [sendPacket]
  );

  const sendRepeatChallenge = useCallback(
    (targetPhrase = 'わたしはペットです', durationSec = 20) => {
      const now = Date.now();
      sendPacket({
        type: 'SEND_REPEAT_CHALLENGE',
        challenge: {
          id: generateId('repeat'),
          targetPhrase,
          durationSec,
          deadlineAt: now + durationSec * 1000,
          status: 'pending',
        },
      });
    },
    [sendPacket]
  );

  const passRepeatChallenge = useCallback(
    (challengeId: string) => {
      sendPacket({
        type: 'PASS_REPEAT_CHALLENGE',
        challengeId,
        passedAt: Date.now(),
      });
    },
    [sendPacket]
  );

  const failRepeatChallenge = useCallback(
    (challengeId: string) => {
      sendPacket({
        type: 'FAIL_REPEAT_CHALLENGE',
        challengeId,
        failedAt: Date.now(),
      });
    },
    [sendPacket]
  );

  const startHoldGate = useCallback(
    (promptText = 'ご主人様が「よし」と言うまでおあずけです') => {
      sendPacket({ type: 'SET_HOLD_GATE', active: true, promptText });
    },
    [sendPacket]
  );

  const begHoldGate = useCallback(() => {
    sendPacket({ type: 'BEG_HOLD_GATE', beggedAt: Date.now() });
  }, [sendPacket]);

  const approveHoldGate = useCallback(() => {
    sendPacket({ type: 'APPROVE_HOLD_GATE', approvedAt: Date.now() });
  }, [sendPacket]);

  const setEscalation = useCallback(
    (active: boolean, stage: 1 | 2 | 3 | 4 = 1) => {
      sendPacket({
        type: 'SET_ESCALATION',
        active,
        stage,
        startedAt: active ? Date.now() : null,
      });
    },
    [sendPacket]
  );

  const triggerBell = useCallback(
    (variant: 'clear' | 'deep' | 'chime' = 'clear') => {
      sendPacket({
        type: 'TRIGGER_BELL',
        bell: {
          id: generateId('bell'),
          variant,
          triggeredAt: Date.now(),
        },
      });
    },
    [sendPacket]
  );

  const addSoundboardClip = useCallback(
    (clip: Omit<SoundboardClip, 'id'>) => {
      sendPacket({
        type: 'ADD_SOUNDBOARD_CLIP',
        clip: { ...clip, id: generateId('clip') },
      });
    },
    [sendPacket]
  );

  const removeSoundboardClip = useCallback(
    (clipId: string) => {
      sendPacket({ type: 'REMOVE_SOUNDBOARD_CLIP', clipId });
    },
    [sendPacket]
  );

  const playRemoteAudio = useCallback(
    (url: string, label: string, loop = false) => {
      const trigger: RemoteAudioTrigger = {
        triggerId: generateId('raudio'),
        url,
        label,
        loop,
        active: true,
      };
      sendPacket({ type: 'SET_REMOTE_AUDIO', trigger });
    },
    [sendPacket]
  );

  const stopRemoteAudio = useCallback(() => {
    sendPacket({ type: 'SET_REMOTE_AUDIO', trigger: null });
  }, [sendPacket]);

  const updateActivity = useCallback(
    (role: Role, patch: Partial<Omit<RoleActivityState, 'updatedAt'>>) => {
      sendPacket({
        type: 'UPDATE_ACTIVITY',
        role,
        patch,
        updatedAt: Date.now(),
      });
    },
    [sendPacket]
  );

  const modifyCommandTimer = useCallback(
    (action: 'extend' | 'toggle_freeze', deltaSec = 15) => {
      const now = Date.now();
      const isCurrentlyPaused =
        stateRef.current.currentCommand?.pausedRemainingMs != null;
      const cutin: PachinkoCutinEvent =
        action === 'extend'
          ? {
              id: generateId('cutin'),
              kind: 'extend',
              headline: `延長確定 +${deltaSec}秒!!`,
              subline: 'キュイーン♡ まだ終わらせないよ',
              createdAt: now,
            }
          : isCurrentlyPaused
            ? {
                id: generateId('cutin'),
                kind: 'unfreeze',
                headline: '時間再開!!',
                subline: 'さあ、続きを耐えなさい♡',
                createdAt: now,
              }
            : {
                id: generateId('cutin'),
                kind: 'freeze',
                headline: 'TIME FREEZE!!',
                subline: 'ご主人様が許すまで時間は止まったまま♡',
                createdAt: now,
              };
      sendPacket({
        type: 'MODIFY_COMMAND_TIMER',
        action,
        deltaSec,
        now,
        cutin,
      });
    },
    [sendPacket]
  );

  const setTeaseMode = useCallback(
    (forcePositive: boolean, nagMonitor: boolean) => {
      sendPacket({
        type: 'SET_TEASE_MODE',
        forcePositive,
        nagMonitor,
        now: Date.now(),
      });
    },
    [sendPacket]
  );

  const triggerFakeApprove = useCallback(() => {
    const now = Date.now();
    sendPacket({
      type: 'TRIGGER_FAKE_APPROVE',
      cutin: {
        id: generateId('cutin'),
        kind: 'fake_approve',
        headline: 'やっぱりダメ♡ やり直し!!',
        subline: 'おねだり回数リセット！もっと必死に乞いなさい',
        createdAt: now,
      },
    });
  }, [sendPacket]);

  const sabotageGiveUp = useCallback(() => {
    const now = Date.now();
    sendPacket({
      type: 'SABOTAGE_GIVEUP',
      lockUntil: now + 10000,
      cutin: {
        id: generateId('cutin'),
        kind: 'sabotage_giveup',
        headline: 'ギブアップ阻止!!',
        subline: '逃げようとしても無駄♡ 10秒封印！',
        createdAt: now,
      },
    });
  }, [sendPacket]);

  const triggerNagPenalty = useCallback(() => {
    const now = Date.now();
    sendPacket({
      type: 'TRIGGER_NAG_PENALTY',
      cutin: {
        id: generateId('cutin'),
        kind: 'nag_penalty',
        headline: '黙ってるな♡ サボり罰!!',
        subline: '無反応ペナルティ 限界ゲージUP!!',
        createdAt: now,
      },
    });
  }, [sendPacket]);

  const triggerCutin = useCallback(
    (kind: PachinkoCutinKind, headline: string, subline?: string) => {
      sendPacket({
        type: 'TRIGGER_CUTIN',
        cutin: {
          id: generateId('cutin'),
          kind,
          headline,
          subline,
          createdAt: Date.now(),
        },
      });
    },
    [sendPacket]
  );

  const startFinishCountdown = useCallback(
    (
      durationSec = 15,
      fakeOnZero = false,
      message = '0秒でイっていいよ♡ 我慢して数えなさい'
    ) => {
      sendPacket({
        type: 'START_FINISH_COUNTDOWN',
        id: generateId('finish'),
        durationSec,
        fakeOnZero,
        message,
        startedAt: Date.now(),
      });
    },
    [sendPacket]
  );

  const controlFinishCountdown = useCallback(
    (
      action:
        | 'abort'
        | 'rewind'
        | 'toggle_freeze'
        | 'toggle_fake'
        | 'grant_now'
        | 'resolve_zero'
        | 'dismiss'
        | 'plea',
      deltaSec = 10
    ) => {
      const now = Date.now();
      let cutin: PachinkoCutinEvent | undefined;
      if (action === 'abort') {
        cutin = {
          id: generateId('cutin'),
          kind: 'finish_abort',
          headline: 'ダメ♡ 寸止め中断!!',
          subline: '許可は取り消し♡ まだイかせないよ',
          createdAt: now,
        };
      } else if (action === 'rewind') {
        cutin = {
          id: generateId('cutin'),
          kind: 'finish_rewind',
          headline: `まだダメ♡ +${deltaSec}秒巻き戻し!!`,
          subline: 'キュイーン♡ もうちょっと我慢してね',
          createdAt: now,
        };
      } else if (action === 'toggle_freeze') {
        const isFrozen = stateRef.current.finishCountdown.status === 'frozen';
        cutin = isFrozen
          ? {
              id: generateId('cutin'),
              kind: 'unfreeze',
              headline: 'カウント再開!!',
              subline: 'さあ、続きを数えなさい♡',
              createdAt: now,
            }
          : {
              id: generateId('cutin'),
              kind: 'freeze',
              headline: '寸止め FREEZE!!',
              subline: 'ご主人様が再開するまで絶対にイくな♡',
              createdAt: now,
            };
      } else if (action === 'resolve_zero' && stateRef.current.finishCountdown.fakeOnZero) {
        cutin = {
          id: generateId('cutin'),
          kind: 'finish_fake',
          headline: '嘘だよ♡ まだダメ!! やり直し!!',
          subline: '0秒フェイク発動！+10秒やり直し♡',
          createdAt: now,
        };
      }
      sendPacket({
        type: 'CONTROL_FINISH_COUNTDOWN',
        action,
        now,
        deltaSec,
        cutin,
      });
    },
    [sendPacket]
  );

  const myRole: Role | null =
    state.roles.S === peerId ? 'S' : state.roles.M === peerId ? 'M' : null;

  return {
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
  };
}
