import { getSupabaseClient, isSupabaseConfigured, SUPABASE_MEDIA_BUCKET } from '@/lib/supabase';

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to convert blob to DataURL'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

export interface UploadMediaResult {
  url: string;
  storagePath?: string;
  storageError?: string;
  isQuotaOrLimitError?: boolean;
}

export async function uploadTempMedia(
  roomId: string,
  blob: Blob,
  kind: 'audio' | 'image',
  mimeType: string
): Promise<UploadMediaResult> {
  const supabase = getSupabaseClient();

  if (isSupabaseConfigured && supabase) {
    const ext = mimeType.includes('mp4')
      ? 'mp4'
      : mimeType.includes('webm')
        ? 'webm'
        : mimeType.includes('png')
          ? 'png'
          : mimeType.includes('webp')
            ? 'webp'
            : kind === 'audio'
              ? 'webm'
              : 'jpg';
    const path = `${roomId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from(SUPABASE_MEDIA_BUCKET)
      .upload(path, blob, {
        contentType: mimeType,
        upsert: false,
      });

    if (!uploadError) {
      const { data } = supabase.storage
        .from(SUPABASE_MEDIA_BUCKET)
        .getPublicUrl(path);
      if (data?.publicUrl) {
        return { url: data.publicUrl, storagePath: path };
      }
    }

    const errMsg = uploadError?.message || 'Storage upload failed';
    const statusCode = (uploadError as unknown as { statusCode?: string | number })?.statusCode;
    const isQuota =
      String(statusCode) === '402' ||
      String(statusCode) === '413' ||
      /quota|limit|exceeded|payload|storage|billing|402|413/i.test(errMsg);

    // 送信自体はフォールバックで試みるが、Supabase Storage エラーを呼び出し元へ通知する
    const dataUrl = await blobToDataUrl(blob);
    return {
      url: dataUrl,
      storageError: errMsg,
      isQuotaOrLimitError: isQuota,
    };
  }

  // ローカルフォールバック: DataURL に変換（別タブ・別コンテキスト間でも再生・表示可能）
  const dataUrl = await blobToDataUrl(blob);
  return { url: dataUrl };
}

export async function cleanupRoomMedia(storagePaths: string[]): Promise<void> {
  if (storagePaths.length === 0) return;
  const supabase = getSupabaseClient();
  if (!isSupabaseConfigured || !supabase) return;

  try {
    await supabase.storage.from(SUPABASE_MEDIA_BUCKET).remove(storagePaths);
  } catch {
    // クリーンアップ失敗時は無視（TTL削除に委ねる）
  }
}

export function triggerHaptic(pattern: number | number[] = [60, 40, 80]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore
    }
  }
}
