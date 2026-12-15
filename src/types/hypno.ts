export type Role = 'S' | 'M';

export type RoomPhase = 'waiting' | 'playing' | 'result';

export type ReactionLevel = 'calm' | 'shaken' | 'limit';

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
  | { type: 'UPDATE_ROULETTE_ITEMS'; items: RouletteItem[] }
  | { type: 'SPIN_ROULETTE'; spinId: string; targetIndex: number; startedAt: number; resultItem: RouletteItem }
  | { type: 'FINISH_ROULETTE'; spinId: string; command: CommandItem }
  | { type: 'SEND_REACTION'; reaction: ReactionItem; nextGauge: number }
  | { type: 'SEND_MEDIA'; media: MediaItem }
  | { type: 'GIVE_UP'; endedAt: number }
  | { type: 'RESTART_GAME'; swapRoles: boolean }
  | { type: 'CLOSE_ROOM' };
