'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Mic,
  RotateCcw,
  Send,
  Square,
  X,
} from 'lucide-react';
import { uploadTempMedia } from '@/lib/media';
import { MediaItem, SyncErrorInfo } from '@/types/hypno';

interface MediaRecorderPanelProps {
  roomId: string;
  onSendMedia: (media: Omit<MediaItem, 'id' | 'createdAt'>) => void;
  onStorageError?: (err: SyncErrorInfo) => void;
  onRecordingChange?: (recording: boolean) => void;
}

const MAX_AUDIO_SEC = 30;

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/mp4',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

export function MediaRecorderPanel({
  roomId,
  onSendMedia,
  onStorageError,
  onRecordingChange,
}: MediaRecorderPanelProps) {
  // 音声録音ステート
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioMime, setAudioMime] = useState<string>('audio/webm');
  const [audioError, setAudioError] = useState<string | null>(null);
  const [sendingAudio, setSendingAudio] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordSecRef = useRef(0);

  // 写真プレビューステート
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [sendingImage, setSendingImage] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopStream = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const startRecording = async () => {
    setAudioError(null);
    setMediaNotice(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setAudioError('このブラウザはマイク録音に対応していません。');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      streamRef.current = stream;

      const mime = pickSupportedAudioMime();
      const recorderOptions: MediaRecorderOptions = mime
        ? { mimeType: mime, audioBitsPerSecond: 128000 }
        : { audioBitsPerSecond: 128000 };
      const recorder = new MediaRecorder(stream, recorderOptions);

      const resolvedMime = recorder.mimeType || mime || 'audio/webm';
      setAudioMime(resolvedMime);
      chunksRef.current = [];
      recordSecRef.current = 0;
      setRecordSec(0);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: resolvedMime });
        setRecording(false);
        onRecordingChange?.(false);
        stopStream();
        if (blob.size === 0) {
          setAudioError('音声データが取得できませんでした。もう一度録音してください。');
          return;
        }
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        const url = URL.createObjectURL(blob);
        setAudioBlob(blob);
        setAudioUrl(url);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      onRecordingChange?.(true);

      timerRef.current = setInterval(() => {
        recordSecRef.current += 1;
        setRecordSec(recordSecRef.current);
        if (recordSecRef.current >= MAX_AUDIO_SEC) {
          recorder.stop();
        }
      }, 1000);
    } catch (err) {
      stopStream();
      const message =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'マイクのアクセス権限が拒否されました。ブラウザの設定からマイクを許可してください。'
          : 'マイクを起動できませんでした。デバイスが接続されているか確認してください。';
      setAudioError(message);
    }
  };

  const stopRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
  };

  const resetAudio = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioBlob(null);
    setAudioUrl(null);
    setRecordSec(0);
    setAudioError(null);
  };

  const handleSendAudio = async () => {
    if (!audioBlob || sendingAudio) return;
    setSendingAudio(true);
    try {
      const uploaded = await uploadTempMedia(
        roomId,
        audioBlob,
        'audio',
        audioMime
      );
      if (uploaded.storageError) {
        onStorageError?.({
          kind: uploaded.isQuotaOrLimitError ? 'quota_exceeded' : 'storage_error',
          title: uploaded.isQuotaOrLimitError
            ? 'Supabase Storage 容量・制限超過'
            : 'Supabase Storage アップロード失敗',
          message:
            '音声の一時保存に失敗しました（無料枠の容量/転送量上限または接続障害の可能性があります）。',
          detail: uploaded.storageError,
          occurredAt: Date.now(),
        });
      }
      if (uploaded.failed || !uploaded.url) {
        setAudioError(`音声の送信に失敗しました（${uploaded.storageError || 'アップロードエラー'}）`);
        return;
      }
      onSendMedia({
        kind: 'audio',
        url: uploaded.url,
        storagePath: uploaded.storagePath,
        mimeType: uploaded.mimeType || audioMime,
        durationSec: Math.max(1, recordSec),
      });
      resetAudio();
      setMediaNotice('ボイスメッセージを送信しました');
      setTimeout(() => setMediaNotice(null), 2500);
    } catch {
      setAudioError('音声の送信に失敗しました。');
    } finally {
      setSendingAudio(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setImageFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
    setMediaNotice(null);
  };

  const cancelImage = () => {
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setImageFile(null);
    setImagePreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSendImage = async () => {
    if (!imageFile || sendingImage) return;
    setSendingImage(true);
    try {
      const uploaded = await uploadTempMedia(
        roomId,
        imageFile,
        'image',
        imageFile.type || 'image/jpeg'
      );
      if (uploaded.storageError) {
        onStorageError?.({
          kind: uploaded.isQuotaOrLimitError ? 'quota_exceeded' : 'storage_error',
          title: uploaded.isQuotaOrLimitError
            ? 'Supabase Storage 容量・制限超過'
            : 'Supabase Storage アップロード失敗',
          message:
            '写真の一時保存に失敗しました（無料枠の容量/転送量上限または接続障害の可能性があります）。',
          detail: uploaded.storageError,
          occurredAt: Date.now(),
        });
      }
      if (uploaded.failed || !uploaded.url) {
        setAudioError(`写真の送信に失敗しました（${uploaded.storageError || 'アップロードエラー'}）`);
        return;
      }
      onSendMedia({
        kind: 'image',
        url: uploaded.url,
        storagePath: uploaded.storagePath,
        mimeType: uploaded.mimeType || imageFile.type || 'image/jpeg',
      });
      cancelImage();
      setMediaNotice('写真を送信しました');
      setTimeout(() => setMediaNotice(null), 2500);
    } catch {
      setAudioError('写真の送信に失敗しました。');
    } finally {
      setSendingImage(false);
    }
  };

  return (
    <div
      className="glass-panel rounded-2xl p-4 space-y-3"
      data-testid="media-recorder-panel"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-xs sm:text-sm font-bold text-pink-200 uppercase tracking-wider">
          音声・写真で報告する
        </h3>
        {mediaNotice && (
          <span className="text-xs text-emerald-300 font-medium">
            {mediaNotice}
          </span>
        )}
      </div>

      {audioError && (
        <div
          role="alert"
          data-testid="media-error-alert"
          className="rounded-xl bg-rose-950/60 border border-rose-500/40 px-3 py-2 text-xs text-rose-200 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
          <span>{audioError}</span>
        </div>
      )}

      {/* 音声録音コントロール */}
      {!audioUrl ? (
        <div className="flex flex-wrap items-center gap-2.5">
          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              data-testid="start-record-btn"
              className="flex-1 min-w-[140px] py-2.5 px-4 rounded-xl bg-[#FF1E8A]/20 hover:bg-[#FF1E8A]/30 border border-[#FF1E8A]/50 text-pink-100 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Mic className="w-4 h-4 text-[#FF1E8A]" />
              声を録音する (最大{MAX_AUDIO_SEC}秒)
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              data-testid="stop-record-btn"
              className="flex-1 min-w-[140px] py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 animate-pulse cursor-pointer"
            >
              <Square className="w-4 h-4 fill-current" />
              録音停止 ({recordSec}s / {MAX_AUDIO_SEC}s)
            </button>
          )}

          <label className="flex-1 min-w-[130px] py-2.5 px-4 rounded-xl bg-purple-600/20 hover:bg-purple-600/35 border border-purple-400/40 text-purple-100 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer">
            <Camera className="w-4 h-4 text-purple-300" />
            写真を送る
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              data-testid="photo-file-input"
              className="hidden"
            />
          </label>
        </div>
      ) : (
        <div
          className="rounded-xl bg-black/50 border border-[#FF1E8A]/35 p-3 space-y-2.5"
          data-testid="audio-preview-box"
        >
          <p className="text-xs text-pink-200 font-medium">
            録音プレビュー ({recordSec}秒)
          </p>
          <audio controls src={audioUrl} className="w-full h-9" />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetAudio}
              className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-purple-200 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              録り直す
            </button>
            <button
              type="button"
              onClick={handleSendAudio}
              disabled={sendingAudio}
              data-testid="send-audio-btn"
              className="flex-1 py-2 rounded-lg bg-[#FF1E8A] hover:bg-[#E0115F] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {sendingAudio ? '送信中…' : 'この音声を送信'}
            </button>
          </div>
        </div>
      )}

      {/* 写真送信前のプレビュー確認ステップ */}
      {imagePreviewUrl && (
        <div
          className="rounded-xl bg-black/60 border border-purple-400/40 p-3 space-y-2.5"
          data-testid="photo-preview-box"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-purple-200">
              送信前の写真確認
            </p>
            <button
              type="button"
              onClick={cancelImage}
              aria-label="キャンセル"
              className="p-1 text-purple-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imagePreviewUrl}
            alt="送信プレビュー"
            className="w-full max-h-56 object-contain rounded-lg bg-black/50"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cancelImage}
              className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-purple-200 cursor-pointer"
            >
              キャンセル
            </button>
            <button
              type="button"
              onClick={handleSendImage}
              disabled={sendingImage}
              data-testid="confirm-send-photo-btn"
              className="flex-1 py-2 rounded-lg bg-gradient-to-r from-[#FF1E8A] to-[#9D00FF] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {sendingImage ? '送信中…' : 'この写真を送信する'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
