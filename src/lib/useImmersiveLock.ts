'use client';

import { useCallback, useEffect, useRef } from 'react';

/** OS差異吸収型 触覚フィードバックラッパー（iOS非対応環境での例外防止） */
export function triggerSafeVibrate(pattern: number | number[] = 20): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore
    }
  }
}

/** 画面スリープ防止（Screen Wake Lock API）と visibilitychange 再取得管理 */
export function useImmersiveLock(enabled: boolean) {
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  const requestLock = useCallback(async () => {
    if (!enabled) return;
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    if (sentinelRef.current && !sentinelRef.current.released) return;

    try {
      sentinelRef.current = await navigator.wakeLock.request('screen');
    } catch {
      // iOS でユーザー操作外またはバッテリー節約モード時は無視
    }
  }, [enabled]);

  const releaseLock = useCallback(async () => {
    if (sentinelRef.current && !sentinelRef.current.released) {
      try {
        await sentinelRef.current.release();
      } catch {
        // ignore
      }
    }
    sentinelRef.current = null;
  }, []);

  useEffect(() => {
    if (!enabled) {
      releaseLock();
      return;
    }

    requestLock();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        requestLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      releaseLock();
    };
  }, [enabled, releaseLock, requestLock]);

  return { requestLock, releaseLock };
}
