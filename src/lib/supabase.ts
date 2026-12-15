import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { SyncErrorInfo } from '@/types/hypno';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    supabaseAnonKey.length > 10
);

let supabaseClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured || !supabaseUrl || !supabaseAnonKey) {
    return null;
  }
  if (!supabaseClient) {
    supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      realtime: {
        params: {
          eventsPerSecond: 20,
        },
      },
    });
  }
  return supabaseClient;
}

export const SUPABASE_MEDIA_BUCKET =
  process.env.NEXT_PUBLIC_SUPABASE_MEDIA_BUCKET || 'hypno-temp-media';

export async function diagnoseSupabaseHealth(
  rawMessage?: string
): Promise<SyncErrorInfo> {
  const now = Date.now();
  const msg = rawMessage || '';

  if (/402|quota|exceeded|billing|limit/i.test(msg)) {
    return {
      kind: 'quota_exceeded',
      title: 'Supabase 容量・利用上限エラー',
      message:
        'Supabase の無料枠（メッセージ数・転送量・容量）の上限に達した可能性があります。',
      detail: rawMessage,
      occurredAt: now,
    };
  }

  if (/429|rate/i.test(msg)) {
    return {
      kind: 'rate_limit',
      title: 'Supabase 通信レート制限',
      message:
        '短時間に多くの通信が発生したため一時的に制限されました。少し待ってから再試行してください。',
      detail: rawMessage,
      occurredAt: now,
    };
  }

  if (supabaseUrl && supabaseAnonKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(`${supabaseUrl}/rest/v1/`, {
        method: 'GET',
        headers: { apikey: supabaseAnonKey },
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (res.status === 402) {
        return {
          kind: 'quota_exceeded',
          title: 'Supabase 利用上限（402）',
          message:
            'Supabase のクォータ上限（転送量または接続上限）によりサービスが制限されています。',
          detail: `HTTP ${res.status}`,
          occurredAt: now,
        };
      }
      if (res.status === 429) {
        return {
          kind: 'rate_limit',
          title: 'Supabase レート制限（429）',
          message:
            'リクエスト制限に達しました。数秒おいて再接続してください。',
          detail: `HTTP ${res.status}`,
          occurredAt: now,
        };
      }
      if (res.status >= 500) {
        return {
          kind: 'project_paused',
          title: 'Supabase プロジェクト停止または障害',
          message:
            '7日間の無操作によるプロジェクト一時停止（Pause）またはサーバー障害の可能性があります。Supabase ダッシュボードを確認してください。',
          detail: `HTTP ${res.status}`,
          occurredAt: now,
        };
      }
    } catch {
      return {
        kind: 'project_paused',
        title: 'Supabase サーバーへ接続できません',
        message:
          'プロジェクトが一時停止（Pause）中か、ネットワーク接続が遮断されている可能性があります。',
        detail: rawMessage || 'Health check timeout/network error',
        occurredAt: now,
      };
    }
  }

  return {
    kind: 'realtime_error',
    title: 'リアルタイム同期エラー',
    message:
      'Supabase Realtime との接続が切断されました。ページを再読み込みして再接続してください。',
    detail: rawMessage,
    occurredAt: now,
  };
}
