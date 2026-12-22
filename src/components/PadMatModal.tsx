import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, Maximize2, Ruler, Unlock, X } from 'lucide-react';
import { CHALLENGES_BY_KIT, LEVEL_META, getAllChallenges } from '../data/challenges';
import { PIECE_DEFS, TRAY_H, TRAY_W, UNIT_CM, WOOD_META, getKitById } from '../data/kits';
import { KitId, PlacedPiece } from '../types/moduwood';
import { playWoodSound } from '../utils/audio';
import { getPolyBounds, getTransformedPoly } from '../utils/geometry';

interface PadMatModalProps {
  open: boolean;
  initialSource: 'challenge' | 'board';
  initialChallengeId?: string;
  activeKitId: KitId;
  boardPieces: PlacedPiece[];
  savedPxPerCm: number | null;
  soundEnabled: boolean;
  onSavePxPerCm: (val: number) => void;
  onClose: () => void;
  onNotify: (text: string, tone?: 'dark' | 'success' | 'warn') => void;
}

export const PadMatModal: React.FC<PadMatModalProps> = ({
  open,
  initialSource,
  initialChallengeId,
  activeKitId,
  boardPieces,
  savedPxPerCm,
  soundEnabled,
  onSavePxPerCm,
  onClose,
  onNotify,
}) => {
  const probeRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);

  const [source, setSource] = useState<'challenge' | 'board'>(initialSource);
  const [compactFrame, setCompactFrame] = useState(true);
  const [showHints, setShowHints] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [locked, setLocked] = useState(false);
  const [showCalib, setShowCalib] = useState(false);

  const [estimatedPxPerCm, setEstimatedPxPerCm] = useState(37.8);
  const [pxPerCm, setPxPerCm] = useState(savedPxPerCm ?? 37.8);
  const [challengeIdx, setChallengeIdx] = useState(0);

  const kitChallenges = useMemo(() => {
    if (initialChallengeId) {
      const found = getAllChallenges().find((c) => c.id === initialChallengeId);
      if (found) return CHALLENGES_BY_KIT[found.kitId] || CHALLENGES_BY_KIT[activeKitId];
    }
    return CHALLENGES_BY_KIT[activeKitId] || CHALLENGES_BY_KIT.kit1;
  }, [activeKitId, initialChallengeId]);

  useEffect(() => {
    if (!open) return;
    setSource(initialSource);
    setLocked(false);
    if (initialChallengeId) {
      const idx = kitChallenges.findIndex((c) => c.id === initialChallengeId);
      if (idx >= 0) setChallengeIdx(idx);
    }
    if (probeRef.current) {
      const w = probeRef.current.getBoundingClientRect().width;
      if (w > 150 && w < 900) {
        const est = Math.round((w / 10) * 10) / 10;
        setEstimatedPxPerCm(est);
        if (savedPxPerCm === null) {
          setPxPerCm(est);
          setShowCalib(true);
        }
      }
    }
  }, [open, initialSource, initialChallengeId, kitChallenges, savedPxPerCm]);

  if (!open) return null;

  const ch = kitChallenges[challengeIdx % kitChallenges.length] || kitChallenges[0];
  const kit = getKitById(ch.kitId);
  const pxPerU = pxPerCm * UNIT_CM;

  let minX = 0;
  let minY = 0;
  let maxX = TRAY_W;
  let maxY = TRAY_H;

  if (source === 'challenge' && compactFrame) {
    const b = getPolyBounds(ch.targetPoly);
    minX = Math.max(0, Math.floor(b.minX) - 0.5);
    minY = Math.max(0, Math.floor(b.minY) - 0.5);
    maxX = Math.min(TRAY_W, Math.ceil(b.maxX) + 0.5);
    maxY = Math.min(TRAY_H, Math.ceil(b.maxY) + 0.5);
  } else if (source === 'board' && compactFrame && boardPieces.length > 0) {
    let bx1 = Infinity;
    let by1 = Infinity;
    let bx2 = -Infinity;
    let by2 = -Infinity;
    for (const p of boardPieces) {
      const pb = getPolyBounds(getTransformedPoly(p.type, p.x, p.y, p.rot, p.flip));
      bx1 = Math.min(bx1, pb.minX);
      by1 = Math.min(by1, pb.minY);
      bx2 = Math.max(bx2, pb.maxX);
      by2 = Math.max(by2, pb.maxY);
    }
    minX = Math.max(0, Math.floor(bx1) - 0.5);
    minY = Math.max(0, Math.floor(by1) - 0.5);
    maxX = Math.min(TRAY_W, Math.ceil(bx2) + 0.5);
    maxY = Math.min(TRAY_H, Math.ceil(by2) + 0.5);
  }

  const viewW = Math.max(1, maxX - minX);
  const viewH = Math.max(1, maxY - minY);
  const pixelW = Math.round(viewW * pxPerU);
  const pixelH = Math.round(viewH * pxPerU);

  const handleToggleFullscreen = () => {
    try {
      if (!document.fullscreenElement) {
        overlayRef.current?.requestFullscreen?.().catch(() => {
          onNotify('当前窗口已铺满视口显示');
        });
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch {
      onNotify('当前窗口已铺满视口显示');
    }
  };

  const applyScale = (nextPxPerCm: number) => {
    const clamped = Math.max(20, Math.min(80, Math.round(nextPxPerCm * 10) / 10));
    setPxPerCm(clamped);
    onSavePxPerCm(clamped);
  };

  const base3cmPx = estimatedPxPerCm * UNIT_CM;
  const candidateMultipliers = [0.76, 0.86, 0.96, 1.04, 1.14, 1.26, 1.4];

  return (
    <div ref={overlayRef} className="fixed inset-0 z-50 pad-matte-surface flex flex-col overflow-hidden no-print">
      {/* Hidden 10cm CSS Probe */}
      <div
        ref={probeRef}
        style={{
          position: 'fixed',
          left: '-9999px',
          top: '-9999px',
          width: '10cm',
          height: '1cm',
          pointerEvents: 'none',
          visibility: 'hidden',
        }}
      />

      {/* Top HUD Bar (hidden when touch-locked) */}
      {!locked && (
        <div className="shrink-0 bg-white/95 border-b border-[#E6DFD3] px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 z-20">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#FAF8F5] hover:bg-[#EFE9DF] text-[#2D2118] border border-[#E6DFD3] shrink-0"
            >
              ← 退出垫板
            </button>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold text-[#2D2118] truncate">
                {source === 'challenge' ? `${ch.title} · ${LEVEL_META[ch.level].label}` : '当前托盘 1:1 对照垫板'}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#2F6B55]">
                1u (3.0cm) = {pxPerU.toFixed(1)}px · {kit.ageRange}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex p-0.5 rounded-xl bg-[#EFE9DF] text-xs">
              <button
                type="button"
                onClick={() => setSource('challenge')}
                className={`px-2.5 py-1 rounded-lg ${
                  source === 'challenge' ? 'bg-white text-[#2D2118] font-semibold shadow-xs' : 'text-[#6B5B4E]'
                }`}
              >
                任务卡
              </button>
              <button
                type="button"
                onClick={() => setSource('board')}
                className={`px-2.5 py-1 rounded-lg ${
                  source === 'board' ? 'bg-white text-[#2D2118] font-semibold shadow-xs' : 'text-[#6B5B4E]'
                }`}
              >
                当前托盘
              </button>
            </div>

            {source === 'challenge' && (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  aria-label="上一题"
                  onClick={() => setChallengeIdx((i) => (i - 1 + kitChallenges.length) % kitChallenges.length)}
                  className="w-8 h-8 rounded-xl bg-[#FAF8F5] border border-[#E6DFD3] flex items-center justify-center text-[#2D2118]"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono tabular-nums text-[#6B5B4E] px-1">
                  {(challengeIdx % kitChallenges.length) + 1}/{kitChallenges.length}
                </span>
                <button
                  type="button"
                  aria-label="下一题"
                  onClick={() => setChallengeIdx((i) => (i + 1) % kitChallenges.length)}
                  className="w-8 h-8 rounded-xl bg-[#FAF8F5] border border-[#E6DFD3] flex items-center justify-center text-[#2D2118]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowHints((v) => !v)}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border ${
                showHints
                  ? 'bg-[#FDF1E8] border-[#B8642B] text-[#B8642B]'
                  : 'bg-white border-[#E6DFD3] text-[#6B5B4E]'
              }`}
            >
              分割线
            </button>
            <button
              type="button"
              onClick={() => setShowSolution((v) => !v)}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border ${
                showSolution
                  ? 'bg-[#EDF5F1] border-[#2F6B55] text-[#2F6B55]'
                  : 'bg-white border-[#E6DFD3] text-[#6B5B4E]'
              }`}
            >
              参考块
            </button>
            <button
              type="button"
              onClick={() => setShowCalib(true)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#FDF1E8] border border-[#EBC7AE] text-[#B8642B] inline-flex items-center gap-1"
            >
              <Ruler className="w-3.5 h-3.5" />
              1:1 校准
            </button>
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white border border-[#E6DFD3] text-[#2D2118] inline-flex items-center gap-1"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              全屏
            </button>
            <button
              type="button"
              onClick={() => {
                setLocked(true);
                onNotify('已防误触锁定，可直接将实体原木积木盖在屏幕上', 'success');
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#2F6B55] text-white inline-flex items-center gap-1"
            >
              <Lock className="w-3.5 h-3.5" />
              防误触锁定
            </button>
          </div>
        </div>
      )}

      {/* Touch-Lock Floating Unlock Button */}
      {locked && (
        <div className="fixed top-3 right-3 z-30 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLocked(false)}
            className="px-4 py-2 rounded-full bg-white text-[#2D2118] border border-[#D8CBB8] text-xs font-bold shadow-md inline-flex items-center gap-1.5"
          >
            <Unlock className="w-3.5 h-3.5" />
            解锁菜单
          </button>
        </div>
      )}

      {/* Center 1:1 Physical Mat Stage */}
      <div className="flex-1 overflow-auto p-4 sm:p-8 flex">
        <div className="m-auto flex flex-col items-center gap-4">
          <p className="max-w-lg text-center text-xs sm:text-sm text-[#5E4E41] px-4 py-2 rounded-xl bg-white/90 border border-[#E6DFD3]">
            {source === 'challenge'
              ? ch.desc
              : boardPieces.length > 0
              ? '把实体原木积木直接叠放在下方 1:1 轮廓上，复刻你在托盘里摆出的图形。'
              : '当前托盘为空，可先切换「任务卡」使用官方题库。'}
          </p>

          <div
            className="bg-[#FDFBF8] rounded-3xl border-[3px] border-[#C6A782] shadow-[0_14px_40px_rgba(45,33,24,0.1)] shrink-0"
            style={{ padding: `${Math.max(10, Math.round(pxPerCm * 0.4))}px` }}
          >
            <svg
              viewBox={`${minX} ${minY} ${viewW} ${viewH}`}
              style={{ width: `${pixelW}px`, height: `${pixelH}px` }}
              className="block"
            >
              {Array.from(
                { length: Math.floor(maxX) - Math.ceil(minX) + 1 },
                (_, i) => Math.ceil(minX) + i,
              ).map((x) => (
                <line
                  key={`px-${x}`}
                  x1={x}
                  y1={minY}
                  x2={x}
                  y2={maxY}
                  stroke="#E4D8C7"
                  strokeWidth={0.025}
                  strokeDasharray="0.08 0.08"
                />
              ))}
              {Array.from(
                { length: Math.floor(maxY) - Math.ceil(minY) + 1 },
                (_, i) => Math.ceil(minY) + i,
              ).map((y) => (
                <line
                  key={`py-${y}`}
                  x1={minX}
                  y1={y}
                  x2={maxX}
                  y2={y}
                  stroke="#E4D8C7"
                  strokeWidth={0.025}
                  strokeDasharray="0.08 0.08"
                />
              ))}

              {source === 'challenge' ? (
                <>
                  <polygon
                    points={ch.targetPoly.map((p) => p.join(',')).join(' ')}
                    fill="rgba(232, 83, 52, 0.13)"
                    stroke="#E85334"
                    strokeWidth={0.075}
                    strokeLinejoin="round"
                  />
                  {showHints &&
                    ch.hintLines.map(([p1, p2], idx) => (
                      <line
                        key={`ph-${idx}`}
                        x1={p1[0]}
                        y1={p1[1]}
                        x2={p2[0]}
                        y2={p2[1]}
                        stroke="#E85334"
                        strokeWidth={0.04}
                        strokeDasharray="0.12 0.09"
                      />
                    ))}
                  {showSolution &&
                    ch.solutionPieces.map((sp, idx) => {
                      const def = PIECE_DEFS[sp.type];
                      const poly = getTransformedPoly(sp.type, sp.x, sp.y, sp.rot || 0, Boolean(sp.flip));
                      const pb = getPolyBounds(poly);
                      if (def.shapeKind === 'circle') {
                        return (
                          <circle
                            key={`ps-${idx}`}
                            cx={(pb.minX + pb.maxX) / 2}
                            cy={(pb.minY + pb.maxY) / 2}
                            r={0.46}
                            fill={WOOD_META[def.wood].fill}
                            fillOpacity={0.42}
                            stroke="#6E4E34"
                            strokeWidth={0.04}
                          />
                        );
                      }
                      if (def.shapeKind === 'cylinder_bar') {
                        const isHoriz = pb.w >= pb.h;
                        return (
                          <rect
                            key={`ps-${idx}`}
                            x={pb.minX + 0.03}
                            y={pb.minY + 0.03}
                            width={pb.w - 0.06}
                            height={pb.h - 0.06}
                            rx={isHoriz ? 0.22 : 0.45}
                            ry={isHoriz ? 0.45 : 0.22}
                            fill={WOOD_META[def.wood].fill}
                            fillOpacity={0.42}
                            stroke="#6E4E34"
                            strokeWidth={0.04}
                          />
                        );
                      }
                      return (
                        <polygon
                          key={`ps-${idx}`}
                          points={poly.map((v) => v.join(',')).join(' ')}
                          fill={WOOD_META[def.wood].fill}
                          fillOpacity={0.42}
                          stroke="#6E4E34"
                          strokeWidth={0.04}
                          strokeLinejoin="round"
                        />
                      );
                    })}
                </>
              ) : (
                boardPieces.map((p) => {
                  const def = PIECE_DEFS[p.type];
                  const poly = getTransformedPoly(p.type, p.x, p.y, p.rot, p.flip);
                  const pb = getPolyBounds(poly);
                  const fillVal = showSolution ? WOOD_META[def.wood].fill : 'rgba(184, 100, 43, 0.1)';
                  const fillOp = showSolution ? 0.45 : 1;
                  if (def.shapeKind === 'circle') {
                    return (
                      <circle
                        key={p.uid}
                        cx={(pb.minX + pb.maxX) / 2}
                        cy={(pb.minY + pb.maxY) / 2}
                        r={0.46}
                        fill={fillVal}
                        fillOpacity={fillOp}
                        stroke="#2D2118"
                        strokeWidth={0.055}
                      />
                    );
                  }
                  if (def.shapeKind === 'cylinder_bar') {
                    const isHoriz = pb.w >= pb.h;
                    return (
                      <rect
                        key={p.uid}
                        x={pb.minX + 0.03}
                        y={pb.minY + 0.03}
                        width={pb.w - 0.06}
                        height={pb.h - 0.06}
                        rx={isHoriz ? 0.22 : 0.45}
                        ry={isHoriz ? 0.45 : 0.22}
                        fill={fillVal}
                        fillOpacity={fillOp}
                        stroke="#2D2118"
                        strokeWidth={0.055}
                      />
                    );
                  }
                  return (
                    <polygon
                      key={p.uid}
                      points={poly.map((v) => v.join(',')).join(' ')}
                      fill={fillVal}
                      fillOpacity={fillOp}
                      stroke="#2D2118"
                      strokeWidth={0.055}
                      strokeLinejoin="round"
                    />
                  );
                })
              )}
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-[#6B5B4E]">
            <span className="font-mono tabular-nums">
              区域实寸：{(viewW * UNIT_CM).toFixed(1)}cm × {(viewH * UNIT_CM).toFixed(1)}cm
            </span>
            <button
              type="button"
              onClick={() => setCompactFrame((v) => !v)}
              className="underline hover:text-[#2D2118]"
            >
              {compactFrame ? '展开为完整 24×18cm 木盒框' : '切回紧凑任务区'}
            </button>
          </div>
        </div>
      </div>

      {/* 3-Second Real Cube Calibration Modal */}
      {showCalib && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FAF8F5] rounded-2xl border border-[#DFD5C5] max-w-2xl w-full shadow-2xl overflow-hidden my-auto">
            <div className="px-5 py-4 bg-white border-b border-[#EFE9DF] flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#2D2118]">3 秒校准屏幕为实体 1:1 比例</h3>
                <p className="text-xs text-[#6B5B4E] mt-0.5">
                  拿一块 3×3×3cm 实体立方体直接放屏幕上比对点选，校准结果会自动保存。
                </p>
              </div>
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setShowCalib(false)}
                className="w-8 h-8 rounded-full hover:bg-[#F3EFE8] flex items-center justify-center text-[#6B5B4E]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="p-4 rounded-xl bg-white border border-[#E6DFD3]">
                <div className="text-xs font-bold text-[#2D2118] mb-3">
                  步骤 1：点选与 3cm 实体立方体底面完全重合的那一格
                </div>
                <div className="flex flex-wrap items-end justify-center gap-3">
                  {candidateMultipliers.map((m, idx) => {
                    const sizePx = Math.round(base3cmPx * m);
                    const isClosest = Math.abs(sizePx - pxPerU) <= 5;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          applyScale(sizePx / UNIT_CM);
                          playWoodSound('snap', soundEnabled);
                        }}
                        className={`flex flex-col items-center gap-1 p-2 rounded-xl border-2 transition ${
                          isClosest ? 'border-[#2F6B55] bg-[#EDF5F1]' : 'border-transparent bg-[#FAF8F5]'
                        }`}
                      >
                        <div
                          style={{ width: `${sizePx}px`, height: `${sizePx}px` }}
                          className="rounded-lg bg-[#E6C491] border-2 border-[#8E6243] flex flex-col items-center justify-center font-mono text-[10px] font-bold text-[#2D2118]"
                        >
                          <span>#{idx + 1}</span>
                        </div>
                        <span className="text-[10px] font-mono tabular-nums text-[#6B5B4E]">
                          {sizePx}px
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white border border-[#E6DFD3] space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#2D2118]">步骤 2：毫米级微调复核</span>
                  <button
                    type="button"
                    onClick={() => applyScale(estimatedPxPerCm)}
                    className="text-[#B8642B] font-medium hover:underline"
                  >
                    恢复系统估算
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => applyScale(pxPerCm - 0.5)}
                    className="w-9 h-9 rounded-xl bg-[#FAF8F5] border border-[#E6DFD3] font-bold text-[#2D2118]"
                  >
                    −
                  </button>
                  <div className="flex-1">
                    <input
                      type="range"
                      min={24}
                      max={72}
                      step={0.2}
                      value={pxPerCm}
                      onChange={(e) => applyScale(parseFloat(e.target.value))}
                      className="w-full accent-[#2F6B55]"
                    />
                    <div className="text-center text-[11px] font-mono tabular-nums text-[#6B5B4E]">
                      1cm = {pxPerCm.toFixed(1)}px · 3cm 积木 = {pxPerU.toFixed(1)}px
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => applyScale(pxPerCm + 0.5)}
                    className="w-9 h-9 rounded-xl bg-[#FAF8F5] border border-[#E6DFD3] font-bold text-[#2D2118]"
                  >
                    ＋
                  </button>
                </div>

                <div className="p-4 rounded-xl bg-[#FAF8F5] border border-dashed border-[#D6CBB8] flex flex-col items-center gap-3 overflow-x-auto">
                  <div className="flex items-end gap-4">
                    <div
                      style={{ width: `${pxPerU}px`, height: `${pxPerU}px` }}
                      className="rounded-lg bg-[#E6C491]/60 border-2 border-[#2D2118] flex items-center justify-center text-[10px] font-mono font-bold text-[#2D2118]"
                    >
                      3×3cm
                    </div>
                    <div
                      style={{ width: `${pxPerU * 2}px`, height: `${pxPerU}px` }}
                      className="rounded-lg bg-[#E6C491]/40 border-2 border-dashed border-[#6E4E34] flex items-center justify-center text-[10px] font-mono font-bold text-[#6E4E34]"
                    >
                      6×3cm
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-white border-t border-[#EFE9DF] flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onSavePxPerCm(pxPerCm);
                  setShowCalib(false);
                  playWoodSound('success', soundEnabled);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#2F6B55] hover:bg-[#235341] text-white text-xs font-semibold"
              >
                确认 1:1 比例并开始使用
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
