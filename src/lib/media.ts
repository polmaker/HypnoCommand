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

export function normalizeMimeType(
  mimeType: string,
  kind: 'audio' | 'image'
): string {
  const base = (mimeType || '').split(';')[0].trim().toLowerCase();
  if (base.startsWith(`${kind}/`)) {
    return base;
  }
  return kind === 'audio' ? 'audio/webm' : 'image/jpeg';
}

const MAX_IMAGE_DIMENSION = 1600;
const SKIP_COMPRESS_BYTES = 350 * 1024; // 350KB以下はそのまま送信
const MAX_INLINE_DATAURL_BYTES = 180 * 1024; // WebSocketフォールバック上限

async function compressImageIfNeeded(
  blob: Blob,
  mimeType: string
): Promise<{ blob: Blob; mimeType: string }> {
  if (typeof window === 'undefined' || blob.size <= SKIP_COMPRESS_BYTES) {
    return { blob, mimeType };
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      try {
        let { width, height } = img;
        if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
          const ratio = Math.min(
            MAX_IMAGE_DIMENSION / width,
            MAX_IMAGE_DIMENSION / height
          );
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ blob, mimeType });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (compressed) => {
            if (compressed && compressed.size > 0 && compressed.size < blob.size) {
              resolve({ blob: compressed, mimeType: 'image/jpeg' });
            } else {
              resolve({ blob, mimeType });
            }
          },
          'image/jpeg',
          0.82
        );
      } catch {
        resolve({ blob, mimeType });
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({ blob, mimeType });
    };
    img.src = objectUrl;
  });
}

export interface UploadMediaResult {
  url: string;
  storagePath?: string;
  mimeType?: string;
  storageError?: string;
  isQuotaOrLimitError?: boolean;
  failed?: boolean;
}

export async function uploadTempMedia(
  roomId: string,
  blob: Blob,
  kind: 'audio' | 'image',
  mimeType: string
): Promise<UploadMediaResult> {
  let targetBlob = blob;
  let cleanMime = normalizeMimeType(mimeType, kind);

  if (kind === 'image') {
    const compressed = await compressImageIfNeeded(blob, cleanMime);
    targetBlob = compressed.blob;
    cleanMime = compressed.mimeType;
  }

  const supabase = getSupabaseClient();

  if (isSupabaseConfigured && supabase) {
    const ext = cleanMime.includes('mp4') || cleanMime.includes('m4a')
      ? 'mp4'
      : cleanMime.includes('mpeg') || cleanMime.includes('mp3')
        ? 'mp3'
        : cleanMime.includes('wav')
          ? 'wav'
          : cleanMime.includes('ogg')
            ? 'ogg'
            : cleanMime.includes('webm')
              ? 'webm'
              : cleanMime.includes('png')
                ? 'png'
                : cleanMime.includes('webp')
                  ? 'webp'
                  : kind === 'audio'
                    ? 'webm'
                    : 'jpg';
    const path = `${roomId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from(SUPABASE_MEDIA_BUCKET)
      .upload(path, targetBlob, {
        contentType: cleanMime,
        upsert: false,
      });

    if (!uploadError) {
      const { data } = supabase.storage
        .from(SUPABASE_MEDIA_BUCKET)
        .getPublicUrl(path);
      if (data?.publicUrl) {
        return { url: data.publicUrl, storagePath: path, mimeType: cleanMime };
      }
    }

    const errMsg = uploadError?.message || 'Storage upload failed';
    const statusCode = (uploadError as unknown as { statusCode?: string | number })?.statusCode;
    const isQuota =
      String(statusCode) === '402' ||
      String(statusCode) === '413' ||
      /quota|limit|exceeded|payload|storage|billing|402|413/i.test(errMsg);

    // 小さいファイルのみDataURLフォールバックを許可（大きいファイルはWebSocket上限で落ちるため明確に失敗させる）
    if (targetBlob.size <= MAX_INLINE_DATAURL_BYTES) {
      const dataUrl = await blobToDataUrl(targetBlob);
      return {
        url: dataUrl,
        mimeType: cleanMime,
        storageError: errMsg,
        isQuotaOrLimitError: isQuota,
      };
    }

    return {
      url: '',
      mimeType: cleanMime,
      storageError: errMsg,
      isQuotaOrLimitError: isQuota,
      failed: true,
    };
  }

  // ローカルフォールバック: DataURL に変換（別タブ・別コンテキスト間でも再生・表示可能）
  const dataUrl = await blobToDataUrl(targetBlob);
  return { url: dataUrl, mimeType: cleanMime };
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
