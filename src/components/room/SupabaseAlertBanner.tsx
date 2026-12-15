'use client';

import React from 'react';
import { AlertTriangle, RefreshCw, X } from 'lucide-react';
import { SyncErrorInfo } from '@/types/hypno';

interface SupabaseAlertBannerProps {
  error: SyncErrorInfo | null;
  onDismiss: () => void;
}

export function SupabaseAlertBanner({
  error,
  onDismiss,
}: SupabaseAlertBannerProps) {
  if (!error) return null;

  return (
    <div
      role="alert"
      data-testid="supabase-alert-banner"
      className="relative z-40 mx-auto max-w-3xl px-4 pt-3"
    >
      <div className="rounded-2xl border border-rose-500/60 bg-rose-950/90 backdrop-blur-md px-4 py-3 shadow-[0_0_24px_rgba(244,63,94,0.35)] text-rose-100">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-xs sm:text-sm font-black text-white">
                {error.title}
              </p>
              <p className="text-xs text-rose-200/90 leading-relaxed">
                {error.message}
              </p>
              {error.detail && (
                <p className="text-[11px] font-mono text-rose-300/75">
                  詳細: {error.detail}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              再接続
            </button>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="通知を閉じる"
              className="p-1.5 rounded-lg hover:bg-white/10 text-rose-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
