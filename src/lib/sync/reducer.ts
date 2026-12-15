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

    default:
      return state;
  }
}
