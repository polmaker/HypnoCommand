import { DEFAULT_ROULETTE_ITEMS } from '@/constants/presets';
import { ReactionItem, RoomState, SyncEvent } from '@/types/hypno';

export function createInitialRoomState(roomId: string): RoomState {
  return {
    roomId,
    phase: 'waiting',
    peers: [],
    roles: {
      S: null,
      M: null,
    },
    rouletteItems: DEFAULT_ROULETTE_ITEMS,
    rouletteSpin: {
      isSpinning: false,
      targetIndex: null,
      startedAt: null,
      spinId: null,
      resultItem: null,
    },
    currentCommand: null,
    commandHistory: [],
    reactions: [],
    mediaItems: [],
    limitGauge: 15,
    activePack: 'standard',
    locks: {
      giveUpLockedUntil: null,
      reactionLockedUntil: null,
    },
    lastPunishPulse: null,
    trance: {
      active: false,
      message: '',
      startedAt: null,
      expiresAt: null,
    },
    lastSubliminal: null,
    obedienceCheck: null,
    failedCheckCount: 0,
    metronome: {
      active: false,
      bpm: 80,
    },
    automation: {
      autoHypno: false,
      autoBreak: false,
    },
    mindFlood: {
      active: false,
      words: [],
    },
    repeatChallenge: null,
    holdGate: {
      active: false,
      beggedCount: 0,
      promptText: '',
    },
    escalation: {
      active: false,
      stage: 1,
      startedAt: null,
    },
    soundboard: [],
    remoteAudio: null,
    lastBell: null,
    activity: {
      S: { typing: false, recording: false, updatedAt: null },
      M: {
        typing: false,
        recording: false,
        holdingGiveUp: false,
        muted: false,
        reducedMotion: false,
        updatedAt: null,
      },
    },
    tease: {
      forcePositive: false,
      nagMonitor: false,
      nagIntervalSec: 15,
      lastSubmissiveActionAt: Date.now(),
    },
    lastCutin: null,
    sabotageCount: 0,
    finishCountdown: {
      id: null,
      active: false,
      status: 'idle',
      durationSec: 15,
      startedAt: null,
      expiresAt: null,
      pausedRemainingMs: null,
      fakeOnZero: false,
      pleaCount: 0,
      message: '0秒でイっていいよ♡',
    },
    stats: {
      startedAt: null,
      endedAt: null,
      commandCount: 0,
      reactionCount: 0,
      topReaction: null,
      winner: null,
    },
    lastFlashAt: null,
  };
}

function computeTopReaction(reactions: ReactionItem[]): string | null {
  if (reactions.length === 0) return null;
  const counts = new Map<string, number>();
  for (const r of reactions) {
    counts.set(r.label, (counts.get(r.label) ?? 0) + 1);
  }
  let topLabel: string | null = null;
  let maxCount = 0;
  for (const [label, count] of counts.entries()) {
    if (count > maxCount) {
      maxCount = count;
      topLabel = label;
    }
  }
  return topLabel;
}

export function applySyncEvent(state: RoomState, event: SyncEvent): RoomState {
  switch (event.type) {
    case 'PEER_JOIN': {
      const exists = state.peers.some((p) => p.peerId === event.peer.peerId);
      if (exists) return state;
      return {
        ...state,
        peers: [...state.peers, event.peer],
      };
    }

    case 'PEER_LEAVE': {
      const nextPeers = state.peers.filter((p) => p.peerId !== event.peerId);
      const nextRoles = { ...state.roles };
      if (state.phase === 'waiting') {
        if (nextRoles.S === event.peerId) nextRoles.S = null;
        if (nextRoles.M === event.peerId) nextRoles.M = null;
      }
      return {
        ...state,
        peers: nextPeers,
        roles: nextRoles,
      };
    }

    case 'SYNC_STATE': {
      return event.state;
    }

    case 'SELECT_ROLE': {
      const { peerId, role } = event;
      const nextRoles = { ...state.roles };

      if (role === 'S') {
        if (nextRoles.S && nextRoles.S !== peerId) return state;
        if (nextRoles.M === peerId) nextRoles.M = null;
        nextRoles.S = peerId;
      } else if (role === 'M') {
        if (nextRoles.M && nextRoles.M !== peerId) return state;
        if (nextRoles.S === peerId) nextRoles.S = null;
        nextRoles.M = peerId;
      } else {
        if (nextRoles.S === peerId) nextRoles.S = null;
        if (nextRoles.M === peerId) nextRoles.M = null;
      }

      return {
        ...state,
        roles: nextRoles,
      };
    }

    case 'START_GAME': {
      if (!state.roles.S || !state.roles.M) return state;
      return {
        ...state,
        phase: 'playing',
        currentCommand: null,
        commandHistory: [],
        reactions: [],
        mediaItems: [],
        limitGauge: 15,
        locks: {
          giveUpLockedUntil: null,
          reactionLockedUntil: null,
        },
        lastPunishPulse: null,
        trance: {
          active: false,
          message: '',
          startedAt: null,
          expiresAt: null,
        },
        lastSubliminal: null,
        obedienceCheck: null,
        failedCheckCount: 0,
        metronome: {
          active: false,
          bpm: 80,
        },
        automation: {
          autoHypno: false,
          autoBreak: false,
        },
        mindFlood: {
          active: false,
          words: [],
        },
        repeatChallenge: null,
        holdGate: {
          active: false,
          beggedCount: 0,
          promptText: '',
        },
        escalation: {
          active: false,
          stage: 1,
          startedAt: null,
        },
        remoteAudio: null,
        lastBell: null,
        activity: {
          S: { typing: false, recording: false, updatedAt: null },
          M: {
            typing: false,
            recording: false,
            holdingGiveUp: false,
            muted: false,
            reducedMotion: false,
            updatedAt: null,
          },
        },
        tease: {
          forcePositive: false,
          nagMonitor: false,
          nagIntervalSec: 15,
          lastSubmissiveActionAt: Date.now(),
        },
        lastCutin: null,
        sabotageCount: 0,
        finishCountdown: {
          id: null,
          active: false,
          status: 'idle',
          durationSec: 15,
          startedAt: null,
          expiresAt: null,
          pausedRemainingMs: null,
          fakeOnZero: false,
          pleaCount: 0,
          message: '0秒でイっていいよ♡',
        },
        rouletteSpin: {
          isSpinning: false,
          targetIndex: null,
          startedAt: null,
          spinId: null,
          resultItem: null,
        },
        stats: {
          startedAt: Date.now(),
          endedAt: null,
          commandCount: 0,
          reactionCount: 0,
          topReaction: null,
          winner: null,
        },
        lastFlashAt: Date.now(),
      };
    }

    case 'SEND_COMMAND': {
      if (state.commandHistory.some((c) => c.id === event.command.id)) {
        return state;
      }
      return {
        ...state,
        currentCommand: event.command,
        commandHistory: [event.command, ...state.commandHistory],
        stats: {
          ...state.stats,
          commandCount: state.stats.commandCount + 1,
        },
        lastFlashAt: event.command.createdAt,
      };
    }

    case 'CLEAR_COMMAND': {
      if (!state.currentCommand || state.currentCommand.id !== event.commandId) {
        return state;
      }
      if (event.completedBy === 'M') {
        const doneId = `cmd-done-${event.commandId}`;
        const alreadyReported = state.reactions.some((r) => r.id === doneId);
        const doneReaction: ReactionItem = {
          id: doneId,
          label: `指示完了: 「${state.currentCommand.text}」`,
          level: 'calm',
          createdAt: event.clearedAt,
        };
        const nextReactions = alreadyReported
          ? state.reactions
          : [doneReaction, ...state.reactions];
        return {
          ...state,
          currentCommand: null,
          reactions: nextReactions,
          stats: {
            ...state.stats,
            reactionCount: nextReactions.length,
            topReaction: computeTopReaction(nextReactions),
          },
        };
      }
      return {
        ...state,
        currentCommand: null,
      };
    }

    case 'UPDATE_ROULETTE_ITEMS': {
      return {
        ...state,
        rouletteItems: event.items,
      };
    }

    case 'SPIN_ROULETTE': {
      return {
        ...state,
        rouletteSpin: {
          isSpinning: true,
          targetIndex: event.targetIndex,
          startedAt: event.startedAt,
          spinId: event.spinId,
          resultItem: event.resultItem,
        },
        lastCutin: event.cutin ?? state.lastCutin,
        lastFlashAt: event.startedAt,
      };
    }

    case 'FINISH_ROULETTE': {
      const alreadyApplied = state.commandHistory.some(
        (c) => c.id === event.command.id
      );
      return {
        ...state,
        rouletteSpin: {
          ...state.rouletteSpin,
          isSpinning: false,
        },
        currentCommand: alreadyApplied ? state.currentCommand : event.command,
        commandHistory: alreadyApplied
          ? state.commandHistory
          : [event.command, ...state.commandHistory],
        stats: alreadyApplied
          ? state.stats
          : {
              ...state.stats,
              commandCount: state.stats.commandCount + 1,
            },
        lastFlashAt: event.command.createdAt,
      };
    }

    case 'SEND_REACTION': {
      if (state.reactions.some((r) => r.id === event.reaction.id)) {
        return state;
      }
      const nextReactions = [event.reaction, ...state.reactions];
      return {
        ...state,
        reactions: nextReactions,
        limitGauge: Math.max(0, Math.min(100, event.nextGauge)),
        tease: {
          ...state.tease,
          lastSubmissiveActionAt: event.reaction.createdAt,
        },
        stats: {
          ...state.stats,
          reactionCount: nextReactions.length,
          topReaction: computeTopReaction(nextReactions),
        },
      };
    }

    case 'SEND_MEDIA': {
      if (state.mediaItems.some((m) => m.id === event.media.id)) {
        return state;
      }
      return {
        ...state,
        mediaItems: [event.media, ...state.mediaItems],
        tease: {
          ...state.tease,
          lastSubmissiveActionAt: event.media.createdAt,
        },
      };
    }

    case 'GIVE_UP': {
      return {
        ...state,
        phase: 'result',
        limitGauge: 100,
        rouletteSpin: {
          ...state.rouletteSpin,
          isSpinning: false,
        },
        stats: {
          ...state.stats,
          endedAt: event.endedAt,
          winner: 'S',
        },
        lastFlashAt: event.endedAt,
      };
    }

    case 'RESTART_GAME': {
      const nextRoles = event.swapRoles
        ? { S: state.roles.M, M: state.roles.S }
        : { ...state.roles };
      return {
        ...state,
        phase: 'playing',
        roles: nextRoles,
        currentCommand: null,
        commandHistory: [],
        reactions: [],
        mediaItems: [],
        limitGauge: 15,
        locks: {
          giveUpLockedUntil: null,
          reactionLockedUntil: null,
        },
        lastPunishPulse: null,
        trance: {
          active: false,
          message: '',
          startedAt: null,
          expiresAt: null,
        },
        lastSubliminal: null,
        obedienceCheck: null,
        failedCheckCount: 0,
        metronome: {
          active: false,
          bpm: 80,
        },
        automation: {
          autoHypno: false,
          autoBreak: false,
        },
        mindFlood: {
          active: false,
          words: [],
        },
        repeatChallenge: null,
        holdGate: {
          active: false,
          beggedCount: 0,
          promptText: '',
        },
        escalation: {
          active: false,
          stage: 1,
          startedAt: null,
        },
        remoteAudio: null,
        lastBell: null,
        activity: {
          S: { typing: false, recording: false, updatedAt: null },
          M: {
            typing: false,
            recording: false,
            holdingGiveUp: false,
            muted: false,
            reducedMotion: false,
            updatedAt: null,
          },
        },
        tease: {
          forcePositive: false,
          nagMonitor: false,
          nagIntervalSec: 15,
          lastSubmissiveActionAt: Date.now(),
        },
        lastCutin: null,
        sabotageCount: 0,
        finishCountdown: {
          id: null,
          active: false,
          status: 'idle',
          durationSec: 15,
          startedAt: null,
          expiresAt: null,
          pausedRemainingMs: null,
          fakeOnZero: false,
          pleaCount: 0,
          message: '0秒でイっていいよ♡',
        },
        rouletteSpin: {
          isSpinning: false,
          targetIndex: null,
          startedAt: null,
          spinId: null,
          resultItem: null,
        },
        stats: {
          startedAt: Date.now(),
          endedAt: null,
          commandCount: 0,
          reactionCount: 0,
          topReaction: null,
          winner: null,
        },
        lastFlashAt: Date.now(),
      };
    }

    case 'CLOSE_ROOM': {
      return state;
    }

    case 'LOAD_ROULETTE_PACK': {
      return {
        ...state,
        activePack: event.packId,
        rouletteItems: event.items,
      };
    }

    case 'TRIGGER_PUNISH_PULSE': {
      return {
        ...state,
        lastPunishPulse: event.pulse,
        lastFlashAt: event.pulse.createdAt,
        limitGauge: Math.min(98, state.limitGauge + (event.pulse.intensity === 'intense' ? 6 : 3)),
      };
    }

    case 'SET_LOCK': {
      return {
        ...state,
        locks: {
          ...state.locks,
          ...(event.target === 'giveUp'
            ? { giveUpLockedUntil: event.until }
            : { reactionLockedUntil: event.until }),
        },
      };
    }

    case 'TRIGGER_TRANCE': {
      return {
        ...state,
        trance: {
          active: true,
          message: event.message,
          startedAt: event.startedAt,
          expiresAt: event.startedAt + event.durationSec * 1000,
        },
        lastFlashAt: event.startedAt,
      };
    }

    case 'END_TRANCE': {
      return {
        ...state,
        trance: {
          active: false,
          message: '',
          startedAt: null,
          expiresAt: null,
        },
      };
    }

    case 'TRIGGER_SUBLIMINAL': {
      return {
        ...state,
        lastSubliminal: event.burst,
      };
    }

    case 'SEND_OBEDIENCE_CHECK': {
      return {
        ...state,
        obedienceCheck: event.check,
        lastFlashAt: Date.now(),
      };
    }

    case 'RESPOND_OBEDIENCE_CHECK': {
      if (
        !state.obedienceCheck ||
        state.obedienceCheck.id !== event.checkId ||
        state.obedienceCheck.status !== 'pending'
      ) {
        return state;
      }
      const passedReaction: ReactionItem = {
        id: `check-pass-${event.checkId}`,
        label: `服従チェック応答: ${state.obedienceCheck.requiredLabel}`,
        level: 'calm',
        createdAt: event.respondedAt,
      };
      const nextReactions = [passedReaction, ...state.reactions];
      return {
        ...state,
        obedienceCheck: {
          ...state.obedienceCheck,
          status: 'passed',
        },
        reactions: nextReactions,
        stats: {
          ...state.stats,
          reactionCount: nextReactions.length,
          topReaction: computeTopReaction(nextReactions),
        },
      };
    }

    case 'FAIL_OBEDIENCE_CHECK': {
      if (
        !state.obedienceCheck ||
        state.obedienceCheck.id !== event.checkId ||
        state.obedienceCheck.status !== 'pending'
      ) {
        return state;
      }
      const failedReaction: ReactionItem = {
        id: `check-fail-${event.checkId}`,
        label: '【命令不履行】制限時間切れ',
        level: 'limit',
        createdAt: event.failedAt,
      };
      const nextReactions = [failedReaction, ...state.reactions];
      return {
        ...state,
        obedienceCheck: {
          ...state.obedienceCheck,
          status: 'failed',
        },
        failedCheckCount: state.failedCheckCount + 1,
        limitGauge: Math.min(98, state.limitGauge + 15),
        reactions: nextReactions,
        lastFlashAt: event.failedAt,
        stats: {
          ...state.stats,
          reactionCount: nextReactions.length,
          topReaction: computeTopReaction(nextReactions),
        },
      };
    }

    case 'SET_METRONOME': {
      return {
        ...state,
        metronome: {
          active: event.active,
          bpm: Math.max(40, Math.min(300, event.bpm)),
        },
      };
    }

    case 'SET_AUTOMATION': {
      return {
        ...state,
        automation: {
          autoHypno: event.autoHypno,
          autoBreak: event.autoBreak,
        },
      };
    }

    case 'SET_MIND_FLOOD': {
      return {
        ...state,
        mindFlood: {
          active: event.active,
          words: event.words,
        },
      };
    }

    case 'SEND_REPEAT_CHALLENGE': {
      return {
        ...state,
        repeatChallenge: event.challenge,
        lastFlashAt: Date.now(),
      };
    }

    case 'PASS_REPEAT_CHALLENGE': {
      if (
        !state.repeatChallenge ||
        state.repeatChallenge.id !== event.challengeId ||
        state.repeatChallenge.status !== 'pending'
      ) {
        return state;
      }
      const r: ReactionItem = {
        id: `repeat-pass-${event.challengeId}`,
        label: `復唱完了: 「${state.repeatChallenge.targetPhrase}」`,
        level: 'shaken',
        createdAt: event.passedAt,
      };
      const nextReactions = [r, ...state.reactions];
      return {
        ...state,
        repeatChallenge: { ...state.repeatChallenge, status: 'passed' },
        reactions: nextReactions,
        stats: {
          ...state.stats,
          reactionCount: nextReactions.length,
          topReaction: computeTopReaction(nextReactions),
        },
      };
    }

    case 'FAIL_REPEAT_CHALLENGE': {
      if (
        !state.repeatChallenge ||
        state.repeatChallenge.id !== event.challengeId ||
        state.repeatChallenge.status !== 'pending'
      ) {
        return state;
      }
      const r: ReactionItem = {
        id: `repeat-fail-${event.challengeId}`,
        label: '【復唱失敗】時間切れペナルティ',
        level: 'limit',
        createdAt: event.failedAt,
      };
      const nextReactions = [r, ...state.reactions];
      return {
        ...state,
        repeatChallenge: { ...state.repeatChallenge, status: 'failed' },
        limitGauge: Math.min(98, state.limitGauge + 15),
        reactions: nextReactions,
        lastFlashAt: event.failedAt,
        stats: {
          ...state.stats,
          reactionCount: nextReactions.length,
          topReaction: computeTopReaction(nextReactions),
        },
      };
    }

    case 'SET_HOLD_GATE': {
      return {
        ...state,
        holdGate: {
          active: event.active,
          beggedCount: 0,
          promptText: event.promptText,
        },
        lastFlashAt: event.active ? Date.now() : state.lastFlashAt,
      };
    }

    case 'BEG_HOLD_GATE': {
      if (!state.holdGate.active) return state;
      const nextCount = state.holdGate.beggedCount + 1;
      const r: ReactionItem = {
        id: `beg-${event.beggedAt}-${nextCount}`,
        label: `おねだり (${nextCount}回目): 許してください…`,
        level: 'limit',
        createdAt: event.beggedAt,
      };
      const nextReactions = [r, ...state.reactions];
      return {
        ...state,
        holdGate: {
          ...state.holdGate,
          beggedCount: nextCount,
        },
        reactions: nextReactions,
        stats: {
          ...state.stats,
          reactionCount: nextReactions.length,
          topReaction: computeTopReaction(nextReactions),
        },
      };
    }

    case 'APPROVE_HOLD_GATE': {
      return {
        ...state,
        holdGate: {
          active: false,
          beggedCount: 0,
          promptText: '',
        },
        lastFlashAt: event.approvedAt,
      };
    }

    case 'SET_ESCALATION': {
      return {
        ...state,
        escalation: {
          active: event.active,
          stage: event.stage,
          startedAt: event.startedAt,
        },
      };
    }

    case 'TRIGGER_BELL': {
      return {
        ...state,
        lastBell: event.bell,
      };
    }

    case 'ADD_SOUNDBOARD_CLIP': {
      if (state.soundboard.some((c) => c.id === event.clip.id)) return state;
      return {
        ...state,
        soundboard: [...state.soundboard, event.clip],
      };
    }

    case 'REMOVE_SOUNDBOARD_CLIP': {
      return {
        ...state,
        soundboard: state.soundboard.filter((c) => c.id !== event.clipId),
      };
    }

    case 'SET_REMOTE_AUDIO': {
      return {
        ...state,
        remoteAudio: event.trigger,
      };
    }

    case 'UPDATE_ACTIVITY': {
      return {
        ...state,
        activity: {
          ...state.activity,
          [event.role]: {
            ...state.activity[event.role],
            ...event.patch,
            updatedAt: event.updatedAt,
          },
        },
      };
    }

    case 'MODIFY_COMMAND_TIMER': {
      if (!state.currentCommand) return state;
      const cmd = state.currentCommand;
      if (event.action === 'extend') {
        const deltaMs = (event.deltaSec ?? 15) * 1000;
        const baseExp =
          cmd.pausedRemainingMs != null
            ? undefined
            : Math.max(event.now, cmd.expiresAt ?? event.now) + deltaMs;
        const nextPaused =
          cmd.pausedRemainingMs != null
            ? cmd.pausedRemainingMs + deltaMs
            : null;
        return {
          ...state,
          currentCommand: {
            ...cmd,
            durationSec: (cmd.durationSec ?? 0) + (event.deltaSec ?? 15),
            expiresAt: baseExp ?? cmd.expiresAt,
            pausedRemainingMs: nextPaused,
          },
          lastCutin: event.cutin,
          lastFlashAt: event.now,
        };
      }
      // toggle_freeze
      if (cmd.pausedRemainingMs != null) {
        return {
          ...state,
          currentCommand: {
            ...cmd,
            expiresAt: event.now + Math.max(1000, cmd.pausedRemainingMs),
            pausedRemainingMs: null,
          },
          lastCutin: event.cutin,
          lastFlashAt: event.now,
        };
      }
      const remMs = cmd.expiresAt
        ? Math.max(1000, cmd.expiresAt - event.now)
        : 15000;
      return {
        ...state,
        currentCommand: {
          ...cmd,
          pausedRemainingMs: remMs,
        },
        lastCutin: event.cutin,
        lastFlashAt: event.now,
      };
    }

    case 'SET_TEASE_MODE': {
      return {
        ...state,
        tease: {
          ...state.tease,
          forcePositive: event.forcePositive,
          nagMonitor: event.nagMonitor,
          lastSubmissiveActionAt: event.now,
        },
      };
    }

    case 'TRIGGER_FAKE_APPROVE': {
      if (!state.holdGate.active) return state;
      return {
        ...state,
        holdGate: {
          ...state.holdGate,
          beggedCount: 0,
        },
        lastCutin: event.cutin,
        lastFlashAt: event.cutin.createdAt,
      };
    }

    case 'SABOTAGE_GIVEUP': {
      return {
        ...state,
        locks: {
          ...state.locks,
          giveUpLockedUntil: event.lockUntil,
        },
        activity: {
          ...state.activity,
          M: {
            ...state.activity.M,
            holdingGiveUp: false,
          },
        },
        sabotageCount: state.sabotageCount + 1,
        limitGauge: Math.min(98, state.limitGauge + 8),
        lastCutin: event.cutin,
        lastFlashAt: event.cutin.createdAt,
      };
    }

    case 'TRIGGER_NAG_PENALTY': {
      const r: ReactionItem = {
        id: `nag-${event.cutin.id}`,
        label: '【無反応ペナルティ】黙ってサボりました…',
        level: 'limit',
        createdAt: event.cutin.createdAt,
      };
      const nextReactions = [r, ...state.reactions];
      return {
        ...state,
        limitGauge: Math.min(98, state.limitGauge + 8),
        reactions: nextReactions,
        tease: {
          ...state.tease,
          lastSubmissiveActionAt: event.cutin.createdAt,
        },
        lastCutin: event.cutin,
        lastFlashAt: event.cutin.createdAt,
        stats: {
          ...state.stats,
          reactionCount: nextReactions.length,
          topReaction: computeTopReaction(nextReactions),
        },
      };
    }

    case 'TRIGGER_CUTIN': {
      return {
        ...state,
        lastCutin: event.cutin,
      };
    }

    case 'START_FINISH_COUNTDOWN': {
      return {
        ...state,
        finishCountdown: {
          id: event.id,
          active: true,
          status: 'counting',
          durationSec: event.durationSec,
          startedAt: event.startedAt,
          expiresAt: event.startedAt + event.durationSec * 1000,
          pausedRemainingMs: null,
          fakeOnZero: event.fakeOnZero,
          pleaCount: 0,
          message: event.message,
        },
        lastFlashAt: event.startedAt,
      };
    }

    case 'CONTROL_FINISH_COUNTDOWN': {
      const fc = state.finishCountdown;
      if (!fc.active && event.action !== 'dismiss') return state;

      if (event.action === 'abort') {
        const r: ReactionItem = {
          id: `fc-abort-${event.now}`,
          label: '【寸止め中断】フィニッシュ許可が取り消されました…',
          level: 'limit',
          createdAt: event.now,
        };
        const nextReactions = [r, ...state.reactions];
        return {
          ...state,
          finishCountdown: {
            ...fc,
            active: false,
            status: 'idle',
            expiresAt: null,
            pausedRemainingMs: null,
          },
          reactions: nextReactions,
          lastCutin: event.cutin ?? state.lastCutin,
          lastFlashAt: event.now,
          stats: {
            ...state.stats,
            reactionCount: nextReactions.length,
            topReaction: computeTopReaction(nextReactions),
          },
        };
      }

      if (event.action === 'rewind') {
        const deltaMs = (event.deltaSec ?? 10) * 1000;
        if (fc.status === 'frozen' && fc.pausedRemainingMs != null) {
          return {
            ...state,
            finishCountdown: {
              ...fc,
              durationSec: fc.durationSec + (event.deltaSec ?? 10),
              pausedRemainingMs: fc.pausedRemainingMs + deltaMs,
            },
            lastCutin: event.cutin ?? state.lastCutin,
            lastFlashAt: event.now,
          };
        }
        const nextExpires = Math.max(event.now, fc.expiresAt ?? event.now) + deltaMs;
        return {
          ...state,
          finishCountdown: {
            ...fc,
            status: 'counting',
            durationSec: fc.durationSec + (event.deltaSec ?? 10),
            expiresAt: nextExpires,
          },
          lastCutin: event.cutin ?? state.lastCutin,
          lastFlashAt: event.now,
        };
      }

      if (event.action === 'toggle_freeze') {
        if (fc.status === 'frozen') {
          const rem = Math.max(1000, fc.pausedRemainingMs ?? 3000);
          return {
            ...state,
            finishCountdown: {
              ...fc,
              status: 'counting',
              expiresAt: event.now + rem,
              pausedRemainingMs: null,
            },
            lastCutin: event.cutin ?? state.lastCutin,
            lastFlashAt: event.now,
          };
        }
        const rem = Math.max(1000, (fc.expiresAt ?? event.now) - event.now);
        return {
          ...state,
          finishCountdown: {
            ...fc,
            status: 'frozen',
            pausedRemainingMs: rem,
          },
          lastCutin: event.cutin ?? state.lastCutin,
          lastFlashAt: event.now,
        };
      }

      if (event.action === 'toggle_fake') {
        return {
          ...state,
          finishCountdown: {
            ...fc,
            fakeOnZero: !fc.fakeOnZero,
          },
        };
      }

      if (event.action === 'grant_now') {
        return {
          ...state,
          finishCountdown: {
            ...fc,
            status: 'granted',
            expiresAt: event.now,
            pausedRemainingMs: null,
            fakeOnZero: false,
          },
          lastFlashAt: event.now,
        };
      }

      if (event.action === 'resolve_zero') {
        if (fc.status !== 'counting') return state;
        if (fc.fakeOnZero) {
          // 0秒フェイク裏切り発動！+10秒やり直し（フェイクは1回発動したらOFFに戻す）
          const restartSec = 10;
          return {
            ...state,
            finishCountdown: {
              ...fc,
              status: 'counting',
              durationSec: restartSec,
              expiresAt: event.now + restartSec * 1000 + 1800,
              pausedRemainingMs: null,
              fakeOnZero: false,
            },
            lastCutin: event.cutin ?? state.lastCutin,
            lastFlashAt: event.now,
          };
        }
        return {
          ...state,
          finishCountdown: {
            ...fc,
            status: 'granted',
            expiresAt: event.now,
            pausedRemainingMs: null,
          },
          lastFlashAt: event.now,
        };
      }

      if (event.action === 'plea') {
        const nextCount = fc.pleaCount + 1;
        const r: ReactionItem = {
          id: `fc-plea-${event.now}-${nextCount}`,
          label: `フィニッシュ懇願 (${nextCount}回目): お願い、止めないで…♡`,
          level: 'limit',
          createdAt: event.now,
        };
        const nextReactions = [r, ...state.reactions];
        return {
          ...state,
          finishCountdown: {
            ...fc,
            pleaCount: nextCount,
          },
          tease: {
            ...state.tease,
            lastSubmissiveActionAt: event.now,
          },
          reactions: nextReactions,
          stats: {
            ...state.stats,
            reactionCount: nextReactions.length,
            topReaction: computeTopReaction(nextReactions),
          },
        };
      }

      // dismiss
      const doneReaction: ReactionItem = {
        id: `fc-done-${event.now}`,
        label: '【フィニッシュ完了♡】許可ありがとうございました…！',
        level: 'limit',
        createdAt: event.now,
      };
      const nextReactions =
        fc.status === 'granted'
          ? [doneReaction, ...state.reactions]
          : state.reactions;
      return {
        ...state,
        finishCountdown: {
          ...fc,
          active: false,
          status: 'idle',
          expiresAt: null,
          pausedRemainingMs: null,
        },
        reactions: nextReactions,
        stats: {
          ...state.stats,
          reactionCount: nextReactions.length,
          topReaction: computeTopReaction(nextReactions),
        },
      };
    }

    default:
      return state;
  }
}
