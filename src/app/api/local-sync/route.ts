import { NextRequest, NextResponse } from 'next/server';
import { SyncEvent } from '@/types/hypno';

interface StoredEvent {
  seq: number;
  senderPeerId: string;
  event: SyncEvent;
  timestamp: number;
}

interface LocalRoomBuffer {
  seq: number;
  events: StoredEvent[];
  updatedAt: number;
}

// サーバープロセス内の揮発性メモリのみ（DB永続化なし）
const globalForSync = globalThis as unknown as {
  __hypnoLocalRooms?: Map<string, LocalRoomBuffer>;
};

const localRooms =
  globalForSync.__hypnoLocalRooms ?? new Map<string, LocalRoomBuffer>();
globalForSync.__hypnoLocalRooms = localRooms;

// 2時間以上更新のないルームバッファを自動掃除
function cleanupStaleRooms() {
  const now = Date.now();
  const maxAgeMs = 2 * 60 * 60 * 1000;
  for (const [roomId, buf] of localRooms.entries()) {
    if (now - buf.updatedAt > maxAgeMs) {
      localRooms.delete(roomId);
    }
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const roomId = searchParams.get('roomId');
  const sinceSeq = Number(searchParams.get('since') || '0');
  const peerId = searchParams.get('peerId') || '';

  if (!roomId) {
    return NextResponse.json({ error: 'roomId is required' }, { status: 400 });
  }

  const buf = localRooms.get(roomId);
  if (!buf) {
    return NextResponse.json({ seq: 0, events: [] });
  }

  const events = buf.events.filter(
    (item) => item.seq > sinceSeq && item.senderPeerId !== peerId
  );

  return NextResponse.json({
    seq: buf.seq,
    events,
  });
}

export async function POST(request: NextRequest) {
  cleanupStaleRooms();

  try {
    const body = (await request.json()) as {
      roomId?: string;
      peerId?: string;
      event?: SyncEvent;
    };

    const { roomId, peerId, event } = body;
    if (!roomId || !peerId || !event) {
      return NextResponse.json(
        { error: 'roomId, peerId, and event are required' },
        { status: 400 }
      );
    }

    let buf = localRooms.get(roomId);
    if (!buf) {
      buf = { seq: 0, events: [], updatedAt: Date.now() };
      localRooms.set(roomId, buf);
    }

    buf.seq += 1;
    buf.updatedAt = Date.now();
    buf.events.push({
      seq: buf.seq,
      senderPeerId: peerId,
      event,
      timestamp: Date.now(),
    });

    // 直近150件のみ保持
    if (buf.events.length > 150) {
      buf.events = buf.events.slice(-150);
    }

    // 部屋を閉じるイベントの少し後にメモリ解放できるようフラグ管理（即削除すると相手が受け取れないため直近1件残す）
    if (event.type === 'CLOSE_ROOM') {
      buf.events = buf.events.slice(-1);
    }

    return NextResponse.json({ ok: true, seq: buf.seq });
  } catch {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }
}
