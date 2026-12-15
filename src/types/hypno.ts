export type Role = 'S' | 'M';

export type RoomPhase = 'waiting' | 'playing' | 'result';

export type ReactionLevel = 'calm' | 'shaken' | 'limit';

export type PresetPackId = 'standard' | 'hard' | 'pet_shame';

export interface PunishPulse {
  id: string;
  intensity: 'normal' | 'intense';
  createdAt: number;
}

export interface LockState {
  giveUpLockedUntil: number | null;
  reactionLockedUntil: number | null;
}

export type AudioOutputMode = 'headphone' | 'speaker';

export interface HypnoTranceState {
  active: boolean;
  message: string;
  startedAt: number | null;
  expiresAt: number | null;
}

export interface SubliminalBurst {
  id: string;
  text: string;
  createdAt: number;
}

export interface ObedienceCheck {
  id: string;
  promptText: string;
  requiredLabel: string;
  durationSec: number;
  deadlineAt: number;
  status: 'pending' | 'passed' | 'failed';
}

export interface MetronomeState {
  active: boolean;
  bpm: number;
}

export interface AutomationState {
  autoHypno: boolean;
  autoBreak: boolean;
}

export interface MindFloodState {
  active: boolean;
  words: string[];
}

export interface RepeatChallenge {
  id: string;
  targetPhrase: string;
  durationSec: number;
  deadlineAt: number;
  status: 'pending' | 'passed' | 'failed';
}

export interface HoldGateState {
  active: boolean;
  beggedCount: number;
  promptText: string;
}

export interface EscalationState {
  active: boolean;
  stage: 1 | 2 | 3 | 4;
  startedAt: number | null;
}

export interface SoundboardClip {
  id: string;
  label: string;
  url: string;
  storagePath?: string;
}

export interface RemoteAudioTrigger {
  triggerId: string;
  url: string;
  label: string;
  loop: boolean;
  active: boolean;
}

export interface BellTrigger {
  id: string;
  variant: 'clear' | 'deep' | 'chime';
  triggeredAt: number;
}

export interface RoleActivityState {
  typing: boolean;
  recording: boolean;
  holdingGiveUp?: boolean;
  muted?: boolean;
  reducedMotion?: boolean;
  updatedAt: number | null;
}

export type PachinkoCutinKind =
  | 'extend'
  | 'freeze'
  | 'unfreeze'
  | 'rewrite'
  | 'fake_approve'
  | 'encore_roulette'
  | 'sabotage_giveup'
  | 'nag_penalty'
  | 'finish_abort'
  | 'finish_rewind'
  | 'finish_fake';

export interface FinishCountdownState {
  id: string | null;
  active: boolean;
  status: 'idle' | 'counting' | 'frozen' | 'granted';
  durationSec: number;
  startedAt: number | null;
  expiresAt: number | null;
  pausedRemainingMs: number | null;
  fakeOnZero: boolean;
  pleaCount: number;
  message: string;
}

export interface PachinkoCutinEvent {
  id: string;
  kind: PachinkoCutinKind;
  headline: string;
  subline?: string;
  createdAt: number;
}

export interface TeaseModeState {
  forcePositive: boolean;
  nagMonitor: boolean;
  nagIntervalSec: number;
  lastSubmissiveActionAt: number;
}

export type SupabaseErrorKind =
  | 'quota_exceeded'
  | 'project_paused'
  | 'storage_error'
  | 'realtime_error'
  | 'rate_limit';

export interface SyncErrorInfo {
  kind: SupabaseErrorKind;
  title: string;
  message: string;
  detail?: string;
  occurredAt: number;
}

export interface RouletteItem {
  id: string;
  title: string;
  description: string;
  durationSec?: number;
}

export interface RouletteSpinState {
  isSpinning: boolean;
  targetIndex: number | null;
  startedAt: number | null;
  spinId: string | null;
  resultItem: RouletteItem | null;
}

export interface CommandItem {
  id: string;
  text: string;
  description?: string;
  source: 'text' | 'roulette';
  durationSec?: number;
  createdAt: number;
  expiresAt?: number;
  pausedRemainingMs?: number | null;
}

export interface ReactionPreset {
  id: string;
  label: string;
  level: ReactionLevel;
  gaugeDelta: number;
}

export interface ReactionItem {
  id: string;
  label: string;
  level: ReactionLevel;
  note?: string;
  createdAt: number;
}

export interface MediaItem {
  id: string;
  kind: 'audio' | 'image';
  url: string;
  storagePath?: string;
  mimeType: string;
  durationSec?: number;
  createdAt: number;
}

export interface PeerInfo {
  peerId: string;
  joinedAt: number;
  isHost?: boolean;
}

export interface SessionStats {
  startedAt: number | null;
  endedAt: number | null;
  commandCount: number;
  reactionCount: number;
  topReaction: string | null;
  winner: 'S' | null;
}

export interface RoomState {
  roomId: string;
  phase: RoomPhase;
  peers: PeerInfo[];
  roles: {
    S: string | null;
    M: string | null;
  };
  rouletteItems: RouletteItem[];
  rouletteSpin: RouletteSpinState;
  currentCommand: CommandItem | null;
  commandHistory: CommandItem[];
  reactions: ReactionItem[];
  mediaItems: MediaItem[];
  /** 0 - 100 の限界度合い */
  limitGauge: number;
  activePack: PresetPackId;
  locks: LockState;
  lastPunishPulse: PunishPulse | null;
  trance: HypnoTranceState;
  lastSubliminal: SubliminalBurst | null;
  obedienceCheck: ObedienceCheck | null;
  failedCheckCount: number;
  metronome: MetronomeState;
  automation: AutomationState;
  mindFlood: MindFloodState;
  repeatChallenge: RepeatChallenge | null;
  holdGate: HoldGateState;
  escalation: EscalationState;
  soundboard: SoundboardClip[];
  remoteAudio: RemoteAudioTrigger | null;
  lastBell: BellTrigger | null;
  activity: {
    S: RoleActivityState;
    M: RoleActivityState;
  };
  tease: TeaseModeState;
  lastCutin: PachinkoCutinEvent | null;
  sabotageCount: number;
  finishCountdown: FinishCountdownState;
  stats: SessionStats;
  /** 演出トリガー用のタイムスタンプ/ID */
  lastFlashAt: number | null;
}

export type SyncEvent =
  | { type: 'PEER_JOIN'; peer: PeerInfo }
  | { type: 'PEER_LEAVE'; peerId: string }
  | { type: 'REQUEST_STATE'; fromPeerId: string }
  | { type: 'SYNC_STATE'; state: RoomState; toPeerId?: string }
  | { type: 'SELECT_ROLE'; peerId: string; role: Role | null }
  | { type: 'START_GAME' }
  | { type: 'SEND_COMMAND'; command: CommandItem }
  | {
      type: 'CLEAR_COMMAND';
      commandId: string;
      completedBy?: 'M' | 'S';
      clearedAt: number;
    }
  | { type: 'UPDATE_ROULETTE_ITEMS'; items: RouletteItem[] }
  | {
      type: 'SPIN_ROULETTE';
      spinId: string;
      targetIndex: number;
      startedAt: number;
      resultItem: RouletteItem;
      isEncore?: boolean;
      cutin?: PachinkoCutinEvent;
    }
  | { type: 'FINISH_ROULETTE'; spinId: string; command: CommandItem }
  | { type: 'SEND_REACTION'; reaction: ReactionItem; nextGauge: number }
  | { type: 'SEND_MEDIA'; media: MediaItem }
  | { type: 'GIVE_UP'; endedAt: number }
  | { type: 'RESTART_GAME'; swapRoles: boolean }
  | { type: 'CLOSE_ROOM' }
  | { type: 'LOAD_ROULETTE_PACK'; packId: PresetPackId; items: RouletteItem[] }
  | { type: 'TRIGGER_PUNISH_PULSE'; pulse: PunishPulse }
  | { type: 'SET_LOCK'; target: 'giveUp' | 'reaction'; until: number | null }
  | { type: 'TRIGGER_TRANCE'; message: string; durationSec: number; startedAt: number }
  | { type: 'END_TRANCE' }
  | { type: 'TRIGGER_SUBLIMINAL'; burst: SubliminalBurst }
  | { type: 'SEND_OBEDIENCE_CHECK'; check: ObedienceCheck }
  | { type: 'RESPOND_OBEDIENCE_CHECK'; checkId: string; respondedAt: number }
  | { type: 'FAIL_OBEDIENCE_CHECK'; checkId: string; failedAt: number }
  | { type: 'SET_METRONOME'; active: boolean; bpm: number }
  | { type: 'SET_AUTOMATION'; autoHypno: boolean; autoBreak: boolean }
  | { type: 'SET_MIND_FLOOD'; active: boolean; words: string[] }
  | { type: 'SEND_REPEAT_CHALLENGE'; challenge: RepeatChallenge }
  | { type: 'PASS_REPEAT_CHALLENGE'; challengeId: string; passedAt: number }
  | { type: 'FAIL_REPEAT_CHALLENGE'; challengeId: string; failedAt: number }
  | { type: 'SET_HOLD_GATE'; active: boolean; promptText: string }
  | { type: 'BEG_HOLD_GATE'; beggedAt: number }
  | { type: 'APPROVE_HOLD_GATE'; approvedAt: number }
  | { type: 'SET_ESCALATION'; active: boolean; stage: 1 | 2 | 3 | 4; startedAt: number | null }
  | { type: 'TRIGGER_BELL'; bell: BellTrigger }
  | { type: 'ADD_SOUNDBOARD_CLIP'; clip: SoundboardClip }
  | { type: 'REMOVE_SOUNDBOARD_CLIP'; clipId: string }
  | { type: 'SET_REMOTE_AUDIO'; trigger: RemoteAudioTrigger | null }
  | {
      type: 'UPDATE_ACTIVITY';
      role: Role;
      patch: Partial<Omit<RoleActivityState, 'updatedAt'>>;
      updatedAt: number;
    }
  | {
      type: 'MODIFY_COMMAND_TIMER';
      action: 'extend' | 'toggle_freeze';
      deltaSec?: number;
      now: number;
      cutin: PachinkoCutinEvent;
    }
  | {
      type: 'SET_TEASE_MODE';
      forcePositive: boolean;
      nagMonitor: boolean;
      now: number;
    }
  | {
      type: 'TRIGGER_FAKE_APPROVE';
      cutin: PachinkoCutinEvent;
    }
  | {
      type: 'SABOTAGE_GIVEUP';
      lockUntil: number;
      cutin: PachinkoCutinEvent;
    }
  | {
      type: 'TRIGGER_NAG_PENALTY';
      cutin: PachinkoCutinEvent;
    }
  | {
      type: 'TRIGGER_CUTIN';
      cutin: PachinkoCutinEvent;
    }
  | {
      type: 'START_FINISH_COUNTDOWN';
      id: string;
      durationSec: number;
      fakeOnZero: boolean;
      message: string;
      startedAt: number;
    }
  | {
      type: 'CONTROL_FINISH_COUNTDOWN';
      action:
        | 'abort'
        | 'rewind'
        | 'toggle_freeze'
        | 'toggle_fake'
        | 'grant_now'
        | 'resolve_zero'
        | 'dismiss'
        | 'plea';
      now: number;
      deltaSec?: number;
      cutin?: PachinkoCutinEvent;
    };
