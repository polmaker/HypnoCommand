'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Edit3, Plus, RotateCw, Trash2, X } from 'lucide-react';
import { ROULETTE_COLORS, ROULETTE_PACKS } from '@/constants/presets';
import { PresetPackId, RouletteItem, RouletteSpinState } from '@/types/hypno';

interface RouletteWheelProps {
  items: RouletteItem[];
  spinState: RouletteSpinState;
  editable?: boolean;
  activePack?: PresetPackId;
  onSpin?: (riggedIndex?: number | null, isEncore?: boolean) => void;
  onUpdateItems?: (items: RouletteItem[]) => void;
  onLoadPack?: (packId: PresetPackId) => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    'M',
    cx,
    cy,
    'L',
    start.x,
    start.y,
    'A',
    r,
    r,
    0,
    largeArcFlag,
    0,
    end.x,
    end.y,
    'Z',
  ].join(' ');
}

export function RouletteWheel({
  items,
  spinState,
  editable = false,
  activePack = 'standard',
  onSpin,
  onUpdateItems,
  onLoadPack,
}: RouletteWheelProps) {
  const [rotation, setRotation] = useState(0);
  const [riggedIndex, setRiggedIndex] = useState<number>(-1);
  const lastSpinIdRef = useRef<string | null>(null);
  const [editingOpen, setEditingOpen] = useState(false);

  // 新規項目追加フォーム用
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newDuration, setNewDuration] = useState<string>('30');

  useEffect(() => {
    if (
      spinState.isSpinning &&
      spinState.spinId &&
      spinState.spinId !== lastSpinIdRef.current &&
      spinState.targetIndex !== null &&
      items.length > 0
    ) {
      lastSpinIdRef.current = spinState.spinId;
      const sliceAngle = 360 / items.length;
      const targetCenterAngle =
        spinState.targetIndex * sliceAngle + sliceAngle / 2;
      // 真上(0deg)に targetCenterAngle が来るように回転角を計算
      const targetMod = (360 - targetCenterAngle) % 360;
      setRotation((prev) => {
        const currentMod = ((prev % 360) + 360) % 360;
        const delta = (targetMod - currentMod + 360) % 360;
        return prev + 360 * 5 + delta;
      });
    }
  }, [spinState, items.length]);

  const count = Math.max(items.length, 1);
  const sliceAngle = 360 / count;

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !onUpdateItems) return;
    const durationNum = Number(newDuration);
    const created: RouletteItem = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: newTitle.trim(),
      description: newDesc.trim() || '指示側のカスタム命令',
      durationSec:
        !Number.isNaN(durationNum) && durationNum > 0 ? durationNum : undefined,
    };
    onUpdateItems([...items, created]);
    setNewTitle('');
    setNewDesc('');
    setNewDuration('30');
  };

  const handleDeleteItem = (id: string) => {
    if (!onUpdateItems || items.length <= 2) return;
    onUpdateItems(items.filter((it) => it.id !== id));
  };

  return (
    <div className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col items-center gap-4">
      <div className="w-full flex items-center justify-between">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-[#FF1E8A] shadow-[0_0_8px_#FF1E8A]" />
            催眠命令ルーレット
          </h3>
          <p className="text-xs text-purple-200/70">
            停止したお題がそのまま相手への指示として発動します
          </p>
        </div>

        {editable && (
          <button
            type="button"
            onClick={() => setEditingOpen((v) => !v)}
            disabled={spinState.isSpinning}
            data-testid="toggle-roulette-editor"
            className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-[#FF1E8A]/40 bg-[#FF1E8A]/10 text-pink-200 hover:bg-[#FF1E8A]/20 disabled:opacity-40 transition cursor-pointer"
          >
            {editingOpen ? <X className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
            {editingOpen ? '閉じる' : '項目を編集'}
          </button>
        )}
      </div>

      {/* 盤面コンテナ */}
      <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center">
        {/* ポインター */}
        <div
          aria-hidden="true"
          className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[12px] border-r-[12px] border-t-[20px] border-l-transparent border-r-transparent border-t-[#FF1E8A] drop-shadow-[0_0_10px_#FF1E8A]"
        />

        {/* 外枠ネオンリング */}
        <div className="absolute inset-0 rounded-full border-2 border-[#FF1E8A]/60 shadow-[0_0_26px_rgba(255,30,138,0.35)] pointer-events-none" />

        <motion.div
          className="w-full h-full"
          animate={{ rotate: rotation }}
          transition={{
            duration: spinState.isSpinning ? 3.4 : 0.01,
            ease: [0.12, 0.85, 0.22, 1],
          }}
        >
          <svg viewBox="0 0 300 300" className="w-full h-full overflow-visible">
            {items.map((item, idx) => {
              const startAngle = idx * sliceAngle;
              const endAngle = startAngle + sliceAngle;
              const midAngle = startAngle + sliceAngle / 2;
              const color = ROULETTE_COLORS[idx % ROULETTE_COLORS.length];
              const labelPos = polarToCartesian(150, 150, 96, midAngle);
              const shortLabel =
                item.title.length > 9 ? `${item.title.slice(0, 8)}…` : item.title;

              return (
                <g key={item.id}>
                  <path
                    d={describeArc(150, 150, 145, startAngle, endAngle)}
                    fill={color}
                    fillOpacity={0.88}
                    stroke="#0A0510"
                    strokeWidth="2"
                  />
                  <text
                    x={labelPos.x}
                    y={labelPos.y}
                    fill="#FFFFFF"
                    fontSize="10.5"
                    fontWeight="700"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    transform={`rotate(${midAngle - 90}, ${labelPos.x}, ${labelPos.y})`}
                    style={{
                      textShadow: '0 1px 4px rgba(0,0,0,0.9)',
                    }}
                  >
                    {shortLabel}
                  </text>
                </g>
              );
            })}
            {/* 中央ハブ */}
            <circle
              cx="150"
              cy="150"
              r="24"
              fill="#0A0510"
              stroke="#FF1E8A"
              strokeWidth="3"
            />
            <circle cx="150" cy="150" r="8" fill="#FF1E8A" />
          </svg>
        </motion.div>
      </div>

      {/* 結果表示 / 回転中ステータス */}
      <div className="w-full min-h-[52px] rounded-xl bg-black/50 border border-purple-500/25 px-3.5 py-2.5 text-center flex flex-col justify-center">
        {spinState.isSpinning ? (
          <p className="text-sm font-bold text-[#FF4DA6] animate-pulse">
            運命の命令を選定中…
          </p>
        ) : spinState.resultItem ? (
          <>
            <p className="text-xs text-purple-300/80">直近のルーレット結果</p>
            <p
              className="text-sm sm:text-base font-bold text-white neon-text"
              data-testid="roulette-result-title"
            >
              {spinState.resultItem.title}
            </p>
          </>
        ) : (
          <p className="text-xs text-purple-300/70">
            {editable
              ? '下のボタンでルーレットを回して命令を下します'
              : '指示側がルーレットを回すとここに同期表示されます'}
          </p>
        )}
      </div>

      {editable && (
        <div className="w-full space-y-2">
          <div className="flex items-center gap-2">
            <label
              htmlFor="roulette-rigged-select"
              className="text-[11px] font-bold text-amber-200/90 shrink-0"
            >
              イカサマ確定:
            </label>
            <select
              id="roulette-rigged-select"
              value={riggedIndex < items.length ? riggedIndex : -1}
              onChange={(e) => setRiggedIndex(Number(e.target.value))}
              data-testid="roulette-rigged-select"
              className="flex-1 rounded-lg bg-black/60 border border-amber-400/35 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#FF1E8A]"
            >
              <option value={-1} className="bg-[#140A1F]">
                ランダム（通常抽選）
              </option>
              {items.map((item, idx) => (
                <option key={item.id} value={idx} className="bg-[#140A1F]">
                  ★ {item.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onSpin?.(
                  riggedIndex >= 0 && riggedIndex < items.length
                    ? riggedIndex
                    : null,
                  false
                )
              }
              disabled={spinState.isSpinning || items.length < 2}
              data-testid="spin-roulette-btn"
              className="flex-1 py-3 rounded-xl font-bold text-sm sm:text-base text-white bg-gradient-to-r from-[#FF1E8A] via-[#E0115F] to-[#9D00FF] hover:brightness-110 active:scale-[0.98] disabled:opacity-50 transition flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(255,30,138,0.45)] cursor-pointer"
            >
              <RotateCw
                className={`w-5 h-5 ${spinState.isSpinning ? 'animate-spin' : ''}`}
              />
              {spinState.isSpinning
                ? '回転中…'
                : riggedIndex >= 0 && riggedIndex < items.length
                  ? 'イカサマ確定回転'
                  : 'ルーレットを回す'}
            </button>

            {!spinState.isSpinning && spinState.resultItem && (
              <button
                type="button"
                onClick={() =>
                  onSpin?.(
                    riggedIndex >= 0 && riggedIndex < items.length
                      ? riggedIndex
                      : null,
                    true
                  )
                }
                data-testid="encore-roulette-btn"
                title="今の結果をなかったことにして激アツ再回転！"
                className="px-3.5 py-3 rounded-xl font-black text-xs text-black bg-gradient-to-r from-amber-300 via-yellow-200 to-cyan-300 hover:brightness-110 active:scale-[0.98] shadow-[0_0_16px_rgba(250,204,21,0.5)] cursor-pointer shrink-0"
              >
                今のなし！再回転
              </button>
            )}
          </div>
        </div>
      )}

      {/* 項目編集パネル */}
      {editable && editingOpen && (
        <div
          className="w-full border-t border-white/10 pt-4 space-y-3"
          data-testid="roulette-editor-panel"
        >
          {/* プリセットパック切替 */}
          {onLoadPack && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-pink-200">
                プリセットパックを切り替え
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(ROULETTE_PACKS) as PresetPackId[]).map((packId) => {
                  const pack = ROULETTE_PACKS[packId];
                  const isActive = activePack === packId;
                  return (
                    <button
                      key={packId}
                      type="button"
                      onClick={() => onLoadPack(packId)}
                      data-testid={`pack-btn-${packId}`}
                      className={`rounded-lg px-2 py-2 text-xs font-bold border transition cursor-pointer ${
                        isActive
                          ? 'border-[#FF1E8A] bg-[#FF1E8A]/25 text-white shadow-[0_0_12px_rgba(255,30,138,0.35)]'
                          : 'border-purple-400/25 bg-black/40 text-purple-200/80 hover:border-[#FF1E8A]/50'
                      }`}
                    >
                      <span className="block text-[10px] opacity-75">
                        {pack.badge}
                      </span>
                      {pack.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <form onSubmit={handleAddItem} className="space-y-2">
            <p className="text-xs font-semibold text-pink-200">
              新しいルーレット項目を追加
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="項目名（例：深呼吸キープ）"
                data-testid="roulette-new-title"
                className="sm:col-span-2 rounded-lg bg-black/50 border border-purple-400/30 px-3 py-2 text-sm text-white placeholder:text-purple-300/40 focus:outline-none focus:border-[#FF1E8A]"
              />
              <input
                type="number"
                min={0}
                max={600}
                value={newDuration}
                onChange={(e) => setNewDuration(e.target.value)}
                placeholder="秒数"
                className="rounded-lg bg-black/50 border border-purple-400/30 px-3 py-2 text-sm text-white placeholder:text-purple-300/40 focus:outline-none focus:border-[#FF1E8A]"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="補足説明（任意）"
                className="flex-1 rounded-lg bg-black/50 border border-purple-400/30 px-3 py-2 text-sm text-white placeholder:text-purple-300/40 focus:outline-none focus:border-[#FF1E8A]"
              />
              <button
                type="submit"
                data-testid="roulette-add-btn"
                className="px-4 py-2 rounded-lg bg-[#FF1E8A] hover:bg-[#E0115F] text-white text-sm font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                追加
              </button>
            </div>
          </form>

          <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-white truncate">
                    {item.title}
                    {item.durationSec ? (
                      <span className="ml-1.5 text-pink-300 font-mono">
                        ({item.durationSec}s)
                      </span>
                    ) : null}
                  </p>
                  <p className="text-purple-300/60 truncate">{item.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteItem(item.id)}
                  disabled={items.length <= 2}
                  title={items.length <= 2 ? '最低2項目必要です' : '削除'}
                  className="p-1.5 text-purple-300/70 hover:text-rose-400 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
