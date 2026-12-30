import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Box,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  FlipHorizontal2,
  Grid3X3,
  Layers,
  MessageCircle,
  Printer,
  RotateCcw,
  RotateCw,
  Ruler,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Tablet,
  Trash2,
  X,
} from 'lucide-react';
import {
  MATH_MODULE_MAP,
  STAGE_MAP,
  getChallengePedagogy,
} from '../data/curriculum';
import {
  PIECE_DEFS,
  PIECE_ORDER,
  TRAY_H,
  TRAY_W,
  UNIT_CM,
  WOOD_META,
  getKitById,
} from '../data/kits';
import {
  ChallengeCard,
  KitId,
  KitSpec,
  MathModuleId,
  PieceType,
  PlacedPiece,
  StageId,
  StructuredQuestion,
  ViewDimension,
} from '../types/moduwood';
import { playWoodSound } from '../utils/audio';
import {
  canPlacePiece,
  computeEquivalencyInsights,
  evaluateChallengePlacement,
  findFreeSpot,
  getPolyBounds,
  getTransformedPoly,
} from '../utils/geometry';
import { ProportionalBlock } from './ProportionalBlock';
import { UnitTipPopover } from './UnitTipPopover';
import { Wood3DViewport } from './Wood3DViewport';

interface BlockChallengeBoardProps {
  challenges: ChallengeCard[];
  stageId: StageId;
  moduleId: MathModuleId;
  requestedChallengeId?: string | null;
  onConsumeChallengeReq?: () => void;
  soundEnabled: boolean;
  solvedChallengeIds: string[];
  onMarkChallengeSolved: (challengeId: string) => void;
  onPrintChallenge: (challengeId: string) => void;
  onOpenPadMode: (
    source: 'question' | 'challenge' | 'board',
    challengeId?: string,
    pieces?: PlacedPiece[],
    question?: StructuredQuestion,
  ) => void;
  savedPxPerCm?: number | null;
  shopEnabled?: boolean;
  shopKits?: KitSpec[];
  onOpenShopDrawer: (focusKitId?: KitId) => void;
  onNotify: (text: string, tone?: 'dark' | 'success' | 'warn') => void;
}

interface DragState {
  active: boolean;
  pointerId: number | null;
  uid: number | null;
  startSvgX: number;
  startSvgY: number;
  origX: number;
  origY: number;
  origRot: number;
  origFlip: boolean;
  moved: boolean;
  ghostX: number;
  ghostY: number;
  ghostRot: number;
  ghostFlip: boolean;
  ghostValid: boolean;
}

export const BlockChallengeBoard: React.FC<BlockChallengeBoardProps> = ({
  challenges,
  stageId,
  moduleId,
  requestedChallengeId,
  onConsumeChallengeReq,
  soundEnabled,
  solvedChallengeIds,
  onMarkChallengeSolved,
  onPrintChallenge,
  onOpenPadMode,
  savedPxPerCm = null,
  shopEnabled = false,
  shopKits,
  onOpenShopDrawer,
  onNotify,
}) => {
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [placedPieces, setPlacedPieces] = useState<PlacedPiece[]>([]);
  const [selectedUid, setSelectedUid] = useState<number | null>(null);
  const [viewDim, setViewDim] = useState<ViewDimension>('2d');
  const [showGrid, setShowGrid] = useState(true);
  const [showHint, setShowHint] = useState(false);
  const [limitByKit, setLimitByKit] = useState(true);
  const [showTaskMenu, setShowTaskMenu] = useState(false);
  const [showPedagogyDetail, setShowPedagogyDetail] = useState(true);
  const [mobileAssistOpen, setMobileAssistOpen] = useState(false);
  const [boardScaleMode, setBoardScaleMode] = useState<'real1to1' | 'fit'>(() =>
    savedPxPerCm ? 'real1to1' : 'fit',
  );
  const prevSavedPxRef = useRef<number | null>(savedPxPerCm);

  useEffect(() => {
    if (savedPxPerCm && prevSavedPxRef.current !== savedPxPerCm) {
      setBoardScaleMode('real1to1');
    } else if (!savedPxPerCm) {
      setBoardScaleMode('fit');
    }
    prevSavedPxRef.current = savedPxPerCm;
  }, [savedPxPerCm]);

  const useReal1to1 = Boolean(savedPxPerCm && boardScaleMode === 'real1to1');
  const realBoardW = savedPxPerCm ? Math.round(TRAY_W * UNIT_CM * savedPxPerCm) : 580;
  const realBoardH = savedPxPerCm ? Math.round(TRAY_H * UNIT_CM * savedPxPerCm) : 435;

  const nextUidRef = useRef<number>(10);
  const lastCelebratedRef = useRef<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [drag, setDrag] = useState<DragState>({
    active: false,
    pointerId: null,
    uid: null,
    startSvgX: 0,
    startSvgY: 0,
    origX: 0,
    origY: 0,
    origRot: 0,
    origFlip: false,
    moved: false,
    ghostX: 0,
    ghostY: 0,
    ghostRot: 0,
    ghostFlip: false,
    ghostValid: true,
  });

  // Reset board when stage/module challenge set changes
  useEffect(() => {
    setChallengeIdx(0);
    setPlacedPieces([]);
    setSelectedUid(null);
    setViewDim('2d');
    setShowHint(false);
    setShowTaskMenu(false);
    lastCelebratedRef.current = null;
  }, [stageId, moduleId]);

  // Honor explicit requestedChallengeId if present in current list
  useEffect(() => {
    if (!requestedChallengeId) return;
    const idx = challenges.findIndex((c) => c.id === requestedChallengeId);
    if (idx >= 0) {
      setChallengeIdx(idx);
      setPlacedPieces([]);
      setSelectedUid(null);
      setViewDim('2d');
      lastCelebratedRef.current = null;
    }
    onConsumeChallengeReq?.();
  }, [requestedChallengeId, challenges, onConsumeChallengeReq]);

  const currentChallenge = challenges[Math.min(challengeIdx, Math.max(0, challenges.length - 1))];
  const targetKitId = currentChallenge ? currentChallenge.kitId : STAGE_MAP[stageId].recommendedKitId;
  const fallbackKit = getKitById(targetKitId);
  const configuredKit = shopKits?.find((k) => k.id === targetKitId);
  const requiredKit = configuredKit
    ? { ...fallbackKit, ...configuredKit, inventory: fallbackKit.inventory }
    : fallbackKit;
  const activeInventory = requiredKit.inventory;

  const challengePedagogy = useMemo(
    () => (currentChallenge ? getChallengePedagogy(currentChallenge) : null),
    [currentChallenge],
  );

  const challengeEval = useMemo(() => {
    if (!currentChallenge) {
      return { fillPct: 0, hasOverflow: false, solved: false, feedbackMsg: null };
    }
    return evaluateChallengePlacement(currentChallenge, placedPieces);
  }, [currentChallenge, placedPieces]);

  useEffect(() => {
    if (!currentChallenge) return;
    if (challengeEval.solved) {
      if (lastCelebratedRef.current !== currentChallenge.id) {
        lastCelebratedRef.current = currentChallenge.id;
        onMarkChallengeSolved(currentChallenge.id);
        playWoodSound('success', soundEnabled);
        if (challengeEval.feedbackMsg) {
          onNotify(challengeEval.feedbackMsg, 'success');
        }
      }
    } else {
      if (lastCelebratedRef.current === currentChallenge.id) {
        lastCelebratedRef.current = null;
      }
      if (challengeEval.fillPct >= 98 && !challengeEval.hasOverflow && challengeEval.feedbackMsg) {
        onNotify(challengeEval.feedbackMsg, 'warn');
      }
    }
  }, [challengeEval, currentChallenge, onMarkChallengeSolved, soundEnabled, onNotify]);

  const selectedPiece = useMemo(
    () => placedPieces.find((p) => p.uid === selectedUid) || null,
    [placedPieces, selectedUid],
  );

  const totalU = useMemo(
    () => Math.round(placedPieces.reduce((s, p) => s + PIECE_DEFS[p.type].volume, 0) * 10) / 10,
    [placedPieces],
  );

  const insights = useMemo(() => computeEquivalencyInsights(placedPieces), [placedPieces]);

  const getUsedCount = (type: PieceType) => placedPieces.filter((p) => p.type === type).length;
  const getRemainingCount = (type: PieceType) => (activeInventory[type] || 0) - getUsedCount(type);

  const visiblePieceTypes = useMemo(
    () => PIECE_ORDER.filter((t) => (activeInventory[t] || 0) > 0 || !limitByKit),
    [activeInventory, limitByKit],
  );

  const orderedPieces = useMemo(
    () => [...placedPieces].sort((a, b) => (a.z || 0) - (b.z || 0)),
    [placedPieces],
  );

  const draggingPiece =
    drag.active && drag.uid !== null ? placedPieces.find((p) => p.uid === drag.uid) || null : null;

  const solvedInListCount = useMemo(
    () => challenges.filter((c) => solvedChallengeIds.includes(c.id)).length,
    [challenges, solvedChallengeIds],
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (selectedUid === null) return;
      if (e.key === 'r' || e.key === 'R') {
        handleRotateSelected();
      } else if (e.key === 'f' || e.key === 'F') {
        handleFlipSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleRemoveSelected();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const switchTask = (nextIdx: number) => {
    setChallengeIdx(nextIdx);
    setPlacedPieces([]);
    setSelectedUid(null);
    setShowHint(false);
    setShowTaskMenu(false);
    lastCelebratedRef.current = null;
    playWoodSound('rotate', soundEnabled);
  };

  const handleSpawnPiece = (type: PieceType) => {
    if (limitByKit && getRemainingCount(type) <= 0) {
      onNotify('该积木已全部摆出，可点「无限」或收回一块', 'warn');
      return;
    }
    const spot = findFreeSpot(placedPieces, type, 0, false);
    if (!spot) {
      onNotify('托盘暂时放满啦，先挪动或收回几块积木吧', 'warn');
      return;
    }
    const np: PlacedPiece = {
      uid: nextUidRef.current++,
      type,
      x: spot.x,
      y: spot.y,
      rot: spot.rot,
      flip: spot.flip,
      z: 0,
    };
    setPlacedPieces((prev) => [...prev, np]);
    setSelectedUid(np.uid);
    playWoodSound('snap', soundEnabled);
  };

  const handleRotateSelected = () => {
    if (!selectedPiece) return;
    const nextRot = (selectedPiece.rot + 90) % 360;
    const offsets: [number, number][] = [
      [0, 0],
      [-1, 0],
      [0, -1],
      [1, 0],
      [0, 1],
      [-2, 0],
      [0, -2],
    ];
    for (const [dx, dy] of offsets) {
      if (
        canPlacePiece(
          placedPieces,
          selectedPiece.type,
          selectedPiece.x + dx,
          selectedPiece.y + dy,
          nextRot,
          selectedPiece.flip,
          selectedPiece.uid,
          selectedPiece.z,
        )
      ) {
        setPlacedPieces((prev) =>
          prev.map((p) =>
            p.uid === selectedPiece.uid ? { ...p, x: p.x + dx, y: p.y + dy, rot: nextRot } : p,
          ),
        );
        playWoodSound('rotate', soundEnabled);
        return;
      }
    }
    onNotify('周围空间不够旋转 90°，先往空旷处挪一格试试', 'warn');
  };

  const handleFlipSelected = () => {
    if (!selectedPiece) return;
    const nextFlip = !selectedPiece.flip;
    if (
      canPlacePiece(
        placedPieces,
        selectedPiece.type,
        selectedPiece.x,
        selectedPiece.y,
        selectedPiece.rot,
        nextFlip,
        selectedPiece.uid,
        selectedPiece.z,
      )
    ) {
      setPlacedPieces((prev) =>
        prev.map((p) => (p.uid === selectedPiece.uid ? { ...p, flip: nextFlip } : p)),
      );
      playWoodSound('rotate', soundEnabled);
    } else {
      onNotify('镜像后会与旁边积木重叠，请先移到空位', 'warn');
    }
  };

  const handleStackSelected = () => {
    if (!selectedPiece) return;
    const step = selectedPiece.type === 'tile_half' ? 0.5 : 1;
    let nextZ = Math.round(((selectedPiece.z || 0) + step) * 10) / 10;
    if (nextZ > 2.01) nextZ = 0;

    if (
      canPlacePiece(
        placedPieces,
        selectedPiece.type,
        selectedPiece.x,
        selectedPiece.y,
        selectedPiece.rot,
        selectedPiece.flip,
        selectedPiece.uid,
        nextZ,
      )
    ) {
      setPlacedPieces((prev) =>
        prev.map((p) => (p.uid === selectedPiece.uid ? { ...p, z: nextZ } : p)),
      );
      playWoodSound('rotate', soundEnabled);
      onNotify(nextZ > 0 ? `已叠高至 +${nextZ} 层，切到 3D 可侧视观察` : '已放回底层');
    } else {
      onNotify('目标高度层已有积木占领，请先换个位置', 'warn');
    }
  };

  const handleDuplicateSelected = () => {
    if (!selectedPiece) return;
    if (limitByKit && getRemainingCount(selectedPiece.type) <= 0) {
      onNotify('该型号积木已无剩余', 'warn');
      return;
    }
    if (selectedPiece.type === 'tri_half' || selectedPiece.type === 'wedge_1u') {
      const compRot = (selectedPiece.rot + 180) % 360;
      if (
        canPlacePiece(
          placedPieces,
          selectedPiece.type,
          selectedPiece.x,
          selectedPiece.y,
          compRot,
          selectedPiece.flip,
          null,
          selectedPiece.z,
        )
      ) {
        const np: PlacedPiece = {
          uid: nextUidRef.current++,
          type: selectedPiece.type,
          x: selectedPiece.x,
          y: selectedPiece.y,
          rot: compRot,
          flip: selectedPiece.flip,
          z: selectedPiece.z,
        };
        setPlacedPieces((prev) => [...prev, np]);
        setSelectedUid(np.uid);
        playWoodSound('snap', soundEnabled);
        return;
      }
    }
    const spot = findFreeSpot(placedPieces, selectedPiece.type, selectedPiece.rot, selectedPiece.flip);
    if (!spot) {
      onNotify('托盘空间已满', 'warn');
      return;
    }
    const np: PlacedPiece = {
      uid: nextUidRef.current++,
      type: selectedPiece.type,
      x: spot.x,
      y: spot.y,
      rot: spot.rot,
      flip: spot.flip,
      z: 0,
    };
    setPlacedPieces((prev) => [...prev, np]);
    setSelectedUid(np.uid);
    playWoodSound('snap', soundEnabled);
  };

  const handleRemoveSelected = () => {
    if (selectedUid === null) return;
    setPlacedPieces((prev) => prev.filter((p) => p.uid !== selectedUid));
    setSelectedUid(null);
    playWoodSound('remove', soundEnabled);
  };

  const handleClearTray = () => {
    setPlacedPieces([]);
    setSelectedUid(null);
    lastCelebratedRef.current = null;
    playWoodSound('remove', soundEnabled);
  };

  // Pointer drag handlers for 2D SVG tray
  const clientToSvg = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * TRAY_W,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * TRAY_H,
    };
  };

  const handlePiecePointerDown = (e: React.PointerEvent, piece: PlacedPiece) => {
    e.stopPropagation();
    const svgPt = clientToSvg(e.clientX, e.clientY);
    setSelectedUid(piece.uid);
    setDrag({
      active: true,
      pointerId: e.pointerId,
      uid: piece.uid,
      startSvgX: svgPt.x,
      startSvgY: svgPt.y,
      origX: piece.x,
      origY: piece.y,
      origRot: piece.rot,
      origFlip: piece.flip,
      moved: false,
      ghostX: piece.x,
      ghostY: piece.y,
      ghostRot: piece.rot,
      ghostFlip: piece.flip,
      ghostValid: true,
    });
    try {
      svgRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleTrayPointerMove = (e: React.PointerEvent) => {
    if (!drag.active || drag.pointerId !== e.pointerId || drag.uid === null) return;
    const piece = placedPieces.find((p) => p.uid === drag.uid);
    if (!piece) return;

    const svgPt = clientToSvg(e.clientX, e.clientY);
    const dx = svgPt.x - drag.startSvgX;
    const dy = svgPt.y - drag.startSvgY;
    const moved = drag.moved || Math.hypot(dx, dy) > 0.08;

    const snapX = Math.round(drag.origX + dx);
    const snapY = Math.round(drag.origY + dy);
    let targetRot = drag.origRot;
    const targetFlip = drag.origFlip;
    let valid = canPlacePiece(
      placedPieces,
      piece.type,
      snapX,
      snapY,
      targetRot,
      targetFlip,
      piece.uid,
      piece.z,
    );

    if (!valid && (piece.type === 'tri_half' || piece.type === 'wedge_1u')) {
      const compRot = (targetRot + 180) % 360;
      if (
        canPlacePiece(placedPieces, piece.type, snapX, snapY, compRot, targetFlip, piece.uid, piece.z)
      ) {
        targetRot = compRot;
        valid = true;
      }
    }

    setDrag((prev) => ({
      ...prev,
      moved,
      ghostX: snapX,
      ghostY: snapY,
      ghostRot: targetRot,
      ghostFlip: targetFlip,
      ghostValid: valid,
    }));
  };

  const handleTrayPointerUp = (e: React.PointerEvent) => {
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const piece = placedPieces.find((p) => p.uid === drag.uid);

    if (piece && drag.moved) {
      if (drag.ghostValid) {
        const autoInterlocked = drag.ghostRot !== drag.origRot;
        setPlacedPieces((prev) =>
          prev.map((p) =>
            p.uid === piece.uid
              ? { ...p, x: drag.ghostX, y: drag.ghostY, rot: drag.ghostRot, flip: drag.ghostFlip }
              : p,
          ),
        );
        playWoodSound('snap', soundEnabled);
        if (autoInterlocked) {
          onNotify('已自动旋转 180° 斜边互嵌拼合', 'success');
        }
      } else {
        onNotify('目标位置超出托盘或与其他积木重叠', 'warn');
      }
    }

    try {
      svgRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    setDrag((prev) => ({ ...prev, active: false, pointerId: null, uid: null }));
  };

  if (!currentChallenge) {
    return (
      <div className="p-8 text-center text-sm text-[#6B5B4E]">
        当前阶段暂无实木拼搭卡，可切换其他阶段或体验互动挑战题。
      </div>
    );
  }

  /* ==================== Auxiliary Sidebar Content (Desktop Right Sidebar & Mobile Bottom Sheet) ==================== */
  const renderAuxiliaryContent = () => (
    <div className="space-y-4">
      {/* 1. Primary Utility Actions: 1:1 Print, Pad Mat, Grid Toggle */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => {
            setMobileAssistOpen(false);
            onPrintChallenge(currentChallenge.id);
          }}
          className="w-full py-2.5 px-3.5 rounded-xl bg-[#2D2118] hover:bg-[#1E1610] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
        >
          <Printer className="w-4 h-4 text-[#F69882]" />
          打印此卡 1:1 实体底图
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            className="py-2 px-2.5 rounded-xl bg-white border border-[#E6DFD3] hover:bg-[#FAF8F5] text-[11px] font-medium text-[#5E4E41] inline-flex items-center justify-center gap-1.5"
          >
            <Grid3X3 className="w-3.5 h-3.5 text-[#6B5B4E]" />
            网格：{showGrid ? '开' : '关'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileAssistOpen(false);
              onOpenPadMode('challenge', currentChallenge.id, placedPieces);
            }}
            className="py-2 px-2.5 rounded-xl bg-white border border-[#E6DFD3] hover:bg-[#FAF8F5] text-[11px] font-medium text-[#5E4E41] inline-flex items-center justify-center gap-1.5"
          >
            <Tablet className="w-3.5 h-3.5 text-[#6B5B4E]" />
            Pad 1:1 垫板
          </button>
        </div>
      </div>

      {/* 2. Professional Pedagogy Card (L1-L4, Mistakes, Scaffolding, Mastery Criteria) */}
      {challengePedagogy && (
        <div className="rounded-xl bg-white border border-[#E6DFD3] overflow-hidden">
          <button
            type="button"
            onClick={() => setShowPedagogyDetail((v) => !v)}
            className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border-b border-[#EFE9DF] flex items-center justify-between gap-2 text-xs font-bold text-[#2D2118]"
          >
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-[#2F6B55]" />
              专业教学指导卡
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[#6B5B4E] transition-transform ${
                showPedagogyDetail ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showPedagogyDetail && (
            <div className="p-3.5 space-y-3 text-[11.5px] leading-relaxed text-[#5E4E41]">
              {currentChallenge.parentPrompt && (
                <div className="p-2.5 rounded-lg bg-[#FEF7F5] border border-[#F5DCD5] space-y-0.5">
                  <div className="text-[11px] font-bold text-[#C43C20] inline-flex items-center gap-1">
                    <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                    家长引导
                  </div>
                  <p className="text-[#4A3630]">{currentChallenge.parentPrompt}</p>
                </div>
              )}

              <div>
                <div className="text-[11px] font-bold text-[#2D2118] mb-0.5">情境导入</div>
                <p>{challengePedagogy.story}</p>
              </div>

              <div className="pt-2.5 border-t border-[#F1EBE1] space-y-1.5">
                <div className="text-[11px] font-bold text-[#2D2118]">四级认知递进（同卡玩透）</div>
                <div className="space-y-1">
                  <div>
                    <strong className="font-mono text-[#2D2118]">L1 · </strong>
                    {challengePedagogy.l1ToL4.L1}
                  </div>
                  <div>
                    <strong className="font-mono text-[#2D2118]">L2 · </strong>
                    {challengePedagogy.l1ToL4.L2}
                  </div>
                  <div>
                    <strong className="font-mono text-[#2D2118]">L3 · </strong>
                    {challengePedagogy.l1ToL4.L3}
                  </div>
                  <div>
                    <strong className="font-mono text-[#C43C20]">L4 · </strong>
                    {challengePedagogy.l1ToL4.L4}
                  </div>
                </div>
              </div>

              <div className="pt-2.5 border-t border-[#F1EBE1] space-y-2">
                <div>
                  <span className="font-bold text-[#C43C20]">常见误区：</span>
                  {challengePedagogy.commonMistake}
                </div>
                <div>
                  <span className="font-bold text-[#2F6B55]">分步提示：</span>
                  {challengePedagogy.scaffoldHint}
                </div>
              </div>

              <div className="pt-2.5 border-t border-[#F1EBE1]">
                <div className="text-[11px] font-bold text-[#235341] mb-1">真理解判断标准</div>
                <ul className="list-disc pl-4 space-y-0.5 text-[#2F5B48]">
                  {challengePedagogy.masteryCriteria.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. Compact Live Quantity & Equivalency Insights (Zero bulky empty box) */}
      <div className="p-3.5 rounded-xl bg-white border border-[#E6DFD3] space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-[#2D2118]">盘面数感洞察</span>
          <span className="font-mono tabular-nums text-[11px] text-[#6B5B4E]">
            已摆 {totalU} 单位 / 目标 {currentChallenge.targetArea} 单位
          </span>
        </div>

        {insights.length > 0 ? (
          <div className="space-y-1.5 pt-1">
            {insights.map((ins, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-lg bg-[#FAF8F5] border border-[#EFE9DF] space-y-0.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#2F6B55]">{ins.tag}</span>
                  <span className="text-[11px] font-bold font-mono text-[#2D2118]">{ins.eq}</span>
                </div>
                <p className="text-[11px] text-[#6B5B4E] leading-snug">{ins.desc}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[11px] text-[#8A7968] leading-snug">
            拼合不同积木（如 2 个 1 单位方块对比 2 单位长条，或两片半单位三角互嵌）时，将自动浮现等价关系。
          </p>
        )}
      </div>

      {/* 4. Subtle Physical Kit Conversion Card (Controlled by Backend Shop Config) */}
      {shopEnabled && (
        <div className="p-3.5 rounded-xl bg-[#F5F0E8] border border-[#E6DCCE] space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#2D2118] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#E85334]" />
              配套实体原木积木
            </span>
            <span className="font-mono text-[11px] text-[#6B5B4E]">{requiredKit.priceText}</span>
          </div>
          <p className="text-[11px] text-[#5E4E41] leading-relaxed">
            本关适配「{requiredKit.name}」（{requiredKit.totalCount} 块），可搭配 1:1 纸质底图脱离屏幕护眼玩。
          </p>
          <button
            type="button"
            onClick={() => {
              setMobileAssistOpen(false);
              onOpenShopDrawer(requiredKit.id);
            }}
            className="w-full py-2 px-3 rounded-lg bg-white hover:bg-[#FAF8F5] border border-[#DFD5C5] text-[#2D2118] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#E85334]" />
            查看 {requiredKit.name}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[206px_minmax(0,1fr)_268px] xl:grid-cols-[216px_minmax(0,1fr)_276px] lg:h-[min(760px,calc(100vh-195px))] lg:min-h-[650px] lg:overflow-hidden">
      {/* ==================== DESKTOP LEFT COLUMN: COMPACT PROPORTIONAL BLOCK PALETTE ==================== */}
      <aside className="hidden lg:flex lg:h-full lg:min-h-0 p-3 border-r border-[#EAE3D7] bg-[#FCFAF7] flex-col gap-2.5">
        <div className="flex items-center justify-between gap-1.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <h3 className="text-[13px] font-bold text-[#2D2118] whitespace-nowrap">原木积木仓</h3>
              <UnitTipPopover align="left" />
            </div>
            <p className="text-[10.5px] text-[#6B5B4E] truncate">点击放入中央底盘</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setLimitByKit((v) => !v);
              onNotify(!limitByKit ? '已按本关配套木块限量' : '已切换为无限自由取用');
            }}
            className={`px-2 py-1 rounded-lg text-[10.5px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
              limitByKit ? 'bg-[#2D2118] text-white' : 'bg-[#2F6B55] text-white'
            }`}
          >
            {limitByKit ? '限量' : '无限'}
          </button>
        </div>

        <div className="space-y-1.5 flex-1 min-h-0 overflow-y-auto pr-0.5">
          {visiblePieceTypes.map((type) => {
            const def = PIECE_DEFS[type];
            const total = activeInventory[type] || 0;
            const remain = getRemainingCount(type);
            const disabled = limitByKit && remain <= 0;
            return (
              <button
                key={type}
                type="button"
                disabled={disabled}
                onClick={() => handleSpawnPiece(type)}
                className={`w-full flex items-center gap-2 p-1.5 rounded-xl border text-left transition-all ${
                  disabled
                    ? 'bg-[#F5F1EB] border-[#E9E2D7] opacity-40 cursor-not-allowed'
                    : 'bg-white border-[#E6DFD3] hover:border-[#8E6243] active:scale-[0.98] cursor-pointer'
                }`}
              >
                <div className="w-[46px] h-[30px] flex items-center justify-center shrink-0">
                  <ProportionalBlock type={type} unitPx={11.5} showUnitSeam={false} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11.5px] font-bold text-[#2D2118] truncate">{def.shortName}</span>
                    <span className="text-[10.5px] font-mono tabular-nums text-[#6B5B4E] shrink-0">
                      {limitByKit ? `${remain}/${total}` : '∞'}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono tabular-nums text-[#8A7968] truncate">
                    {def.dimText}cm · {def.volume === 0.5 ? '半单位' : `${def.volume} 单位`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* ==================== CENTER COLUMN: FOCUSED BOARD HERO ==================== */}
      <div className="lg:h-full lg:min-h-0 lg:overflow-y-auto p-3 sm:p-5 flex flex-col items-center bg-[#F8F4ED]/65">
        {/* Minimal Focused Task Header Above Board (Only 2 Clean Rows) */}
        <div className="w-full max-w-[660px] mb-3 space-y-2.5">
          {/* Row 1: Compact Task Switcher + Progress + Quick View Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Compact Prev / Dropdown Selector / Next */}
            <div className="relative flex items-center gap-1 min-w-0">
              <button
                type="button"
                aria-label="上一关"
                disabled={challenges.length <= 1}
                onClick={() => switchTask((challengeIdx - 1 + challenges.length) % challenges.length)}
                className="min-w-[34px] min-h-[34px] rounded-lg border border-[#E6DFD3] bg-white hover:bg-[#FAF8F5] disabled:opacity-40 flex items-center justify-center text-[#2D2118]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setShowTaskMenu((v) => !v)}
                className="min-h-[34px] px-3 rounded-lg border border-[#E6DFD3] bg-white hover:bg-[#FAF8F5] inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-[#2D2118] max-w-[230px] sm:max-w-[290px]"
              >
                <span className="font-mono text-xs text-[#E85334] shrink-0">
                  {challengeIdx + 1}/{challenges.length}
                </span>
                <span className="truncate">{currentChallenge.title}</span>
                {solvedChallengeIds.includes(currentChallenge.id) && (
                  <Check className="w-3.5 h-3.5 text-[#2F6B55] shrink-0" />
                )}
                <ChevronDown className="w-3.5 h-3.5 text-[#8A7968] shrink-0" />
              </button>

              <button
                type="button"
                aria-label="下一关"
                disabled={challenges.length <= 1}
                onClick={() => switchTask((challengeIdx + 1) % challenges.length)}
                className="min-w-[34px] min-h-[34px] rounded-lg border border-[#E6DFD3] bg-white hover:bg-[#FAF8F5] disabled:opacity-40 flex items-center justify-center text-[#2D2118]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              {/* Lightweight Task Selector Popover */}
              {showTaskMenu && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setShowTaskMenu(false)} />
                  <div className="absolute left-0 top-10 z-30 w-72 max-h-72 overflow-y-auto bg-white rounded-xl border border-[#E6DFD3] shadow-xl p-1.5 space-y-1">
                    <div className="px-2.5 py-1.5 flex items-center justify-between text-[11px] text-[#6B5B4E] border-b border-[#F1EBE1]">
                      <span>
                        {STAGE_MAP[stageId].id} · {MATH_MODULE_MAP[moduleId].name}拼搭任务
                      </span>
                      <span className="font-mono text-[#2F6B55] font-semibold">
                        已通 {solvedInListCount}/{challenges.length}
                      </span>
                    </div>
                    {challenges.map((item, idx) => {
                      const active = idx === challengeIdx;
                      const done = solvedChallengeIds.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => switchTask(idx)}
                          className={`w-full px-2.5 py-2 rounded-lg text-left flex items-center justify-between gap-2 text-xs transition-colors ${
                            active
                              ? 'bg-[#FEF3F0] text-[#C43C20] font-bold'
                              : 'hover:bg-[#FAF8F5] text-[#2D2118]'
                          }`}
                        >
                          <span className="truncate">
                            <span className="font-mono mr-1.5 opacity-70">#{idx + 1}</span>
                            {item.title}
                          </span>
                          <span className="shrink-0 flex items-center gap-1.5 text-[11px] font-mono">
                            <span className="text-[#8A7968]">{item.targetArea} 单位</span>
                            {done && <Check className="w-3.5 h-3.5 text-[#2F6B55]" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Right: Quiet Coverage Status + Hint + 2D/3D + Mobile Assist Drawer Trigger */}
            <div className="flex items-center gap-1.5">
              <span
                className={`text-xs font-mono tabular-nums font-semibold ${
                  challengeEval.solved
                    ? 'text-[#2F6B55]'
                    : challengeEval.hasOverflow && challengeEval.fillPct >= 85
                    ? 'text-[#C43C20]'
                    : 'text-[#6B5B4E]'
                }`}
              >
                {challengeEval.solved
                  ? '✓ 已通关'
                  : challengeEval.hasOverflow && challengeEval.fillPct >= 85
                  ? `${challengeEval.fillPct}% 超框`
                  : `${challengeEval.fillPct}%`}
              </span>

              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap inline-flex items-center gap-1 ${
                  showHint
                    ? 'bg-[#FEF3F0] border-[#F4C4B7] text-[#C43C20]'
                    : 'bg-white border-[#E6DFD3] text-[#5E4E41] hover:bg-[#FAF8F5]'
                }`}
              >
                <Eye className="w-3 h-3" />
                分割线
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!savedPxPerCm) {
                    onNotify('请先在 Pad 1:1 垫板完成实物尺寸校准，校准后底盘将自动按 1:1 实物大小展示');
                    onOpenPadMode('challenge', currentChallenge.id, placedPieces);
                    return;
                  }
                  setBoardScaleMode((m) => (m === 'real1to1' ? 'fit' : 'real1to1'));
                }}
                title={
                  savedPxPerCm
                    ? useReal1to1
                      ? '当前按已校准 1:1 实物尺寸显示，点击切回适配屏幕'
                      : '点击切换为已校准 1:1 实物尺寸'
                    : '尚未校准屏幕实物尺寸，点击前往校准'
                }
                className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap inline-flex items-center gap-1 ${
                  useReal1to1
                    ? 'bg-[#EDF5F1] border-[#2F6B55] text-[#2F6B55]'
                    : 'bg-white border-[#E6DFD3] text-[#5E4E41] hover:bg-[#FAF8F5]'
                }`}
              >
                <Ruler className="w-3 h-3" />
                {useReal1to1 ? '1:1 实物' : '适配屏幕'}
              </button>

              <button
                type="button"
                onClick={() => setViewDim((d) => (d === '2d' ? '3d' : '2d'))}
                className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap inline-flex items-center gap-1 ${
                  viewDim === '3d'
                    ? 'bg-[#2D2118] border-[#2D2118] text-white'
                    : 'bg-white border-[#E6DFD3] text-[#5E4E41] hover:bg-[#FAF8F5]'
                }`}
              >
                <Box className="w-3 h-3" />
                {viewDim === '2d' ? '3D' : '2D'}
              </button>

              {/* Mobile-only Drawer Trigger for Auxiliary Tools, Pedagogy & Print */}
              <button
                type="button"
                onClick={() => setMobileAssistOpen(true)}
                className="lg:hidden px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#2D2118] text-white inline-flex items-center gap-1 whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3 h-3 text-[#F69882]" />
                教学·打印
              </button>
            </div>
          </div>

          {/* Row 2: Compact Core Task Prompt (parent guidance moved to right pedagogy card) */}
          <div className="px-3 py-2 rounded-xl bg-white border border-[#E6DFD3] space-y-1.5">
            <div className="text-xs sm:text-[13px] text-[#2D2118] font-medium leading-snug">
              <span className="font-bold text-[#E85334] mr-1.5">任务</span>
              {currentChallenge.desc}
            </div>

            {challengeEval.solved && (
              <div className="pt-2 border-t border-[#D8E9E1] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#2F6B55]">
                  🎉 通关成功！再试试打印 1:1 底图用实体积木摆一遍
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onPrintChallenge(currentChallenge.id)}
                    className="font-semibold text-[#2D2118] hover:underline whitespace-nowrap"
                  >
                    打印 1:1 底图
                  </button>
                  {challenges.length > 1 && (
                    <button
                      type="button"
                      onClick={() => switchTask((challengeIdx + 1) % challenges.length)}
                      className="px-2.5 py-1 rounded-lg bg-[#E85334] text-white font-semibold hover:bg-[#D14225] whitespace-nowrap"
                    >
                      下一关 →
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ==================== CENTERED 2D WOODEN TRAY / 3D VIEWPORT ==================== */}
        {viewDim === '2d' ? (
          <div className={useReal1to1 ? 'w-full overflow-x-auto pb-1 flex' : 'w-full max-w-[660px]'}>
            <div
              className={`wood-frame-surface p-2.5 sm:p-3.5 rounded-2xl ${
                useReal1to1 ? 'm-auto shrink-0' : 'w-full'
              }`}
            >
              <div className="flex items-center justify-between gap-2 px-1 mb-1.5 text-[11px] text-[#5B4531]">
                <span className="font-mono tabular-nums">
                  原木底盘 · 24×18cm（8×6 格）
                  {useReal1to1 && savedPxPerCm ? ` · 1:1 实寸（${savedPxPerCm.toFixed(1)}px/cm）` : ''}
                </span>
                <span className="hidden sm:inline">拖拽吸附 · 双三角靠近自动互嵌</span>
              </div>

              <div
                className={`tray-recess rounded-xl overflow-hidden ${
                  useReal1to1 ? 'shrink-0' : 'w-full aspect-[8/6]'
                }`}
                style={useReal1to1 ? { width: `${realBoardW}px`, height: `${realBoardH}px` } : undefined}
              >
                <svg
                  ref={svgRef}
                  viewBox={`0 0 ${TRAY_W} ${TRAY_H}`}
                  style={useReal1to1 ? { width: `${realBoardW}px`, height: `${realBoardH}px` } : undefined}
                  className={
                    useReal1to1
                      ? 'block touch-none select-none'
                      : 'w-full h-full block touch-none select-none'
                  }
                  onPointerDown={() => setSelectedUid(null)}
                  onPointerMove={handleTrayPointerMove}
                  onPointerUp={handleTrayPointerUp}
                  onPointerCancel={handleTrayPointerUp}
                >
                {showGrid && (
                  <g>
                    {Array.from({ length: TRAY_W - 1 }, (_, i) => i + 1).map((x) => (
                      <line
                        key={`gx-${x}`}
                        x1={x}
                        y1={0}
                        x2={x}
                        y2={TRAY_H}
                        stroke="#DCD0BC"
                        strokeWidth={0.025}
                        strokeDasharray={x === TRAY_W / 2 ? undefined : '0.09 0.09'}
                        strokeOpacity={x === TRAY_W / 2 ? 0.85 : 0.7}
                      />
                    ))}
                    {Array.from({ length: TRAY_H - 1 }, (_, i) => i + 1).map((y) => (
                      <line
                        key={`gy-${y}`}
                        x1={0}
                        y1={y}
                        x2={TRAY_W}
                        y2={y}
                        stroke="#DCD0BC"
                        strokeWidth={0.025}
                        strokeDasharray={y === TRAY_H / 2 ? undefined : '0.09 0.09'}
                        strokeOpacity={y === TRAY_H / 2 ? 0.85 : 0.7}
                      />
                    ))}
                  </g>
                )}

                {/* High-Visibility Target Zone */}
                {(() => {
                  const tb = getPolyBounds(currentChallenge.targetPoly);
                  const cx = (tb.minX + tb.maxX) / 2;
                  const cy = (tb.minY + tb.maxY) / 2;
                  const pts = currentChallenge.targetPoly.map((p) => p.join(',')).join(' ');
                  return (
                    <g>
                      <defs>
                        <pattern
                          id="lab-challenge-hatch"
                          width="0.35"
                          height="0.35"
                          patternTransform="rotate(45 0 0)"
                          patternUnits="userSpaceOnUse"
                        >
                          <line
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="0.35"
                            stroke={challengeEval.solved ? '#2F6B55' : '#E85334'}
                            strokeWidth="0.06"
                            strokeOpacity={challengeEval.solved ? 0.16 : 0.22}
                          />
                        </pattern>
                      </defs>
                      <polygon
                        points={pts}
                        fill={challengeEval.solved ? 'rgba(47, 107, 85, 0.16)' : 'rgba(232, 83, 52, 0.15)'}
                        stroke={challengeEval.solved ? 'rgba(47, 107, 85, 0.24)' : 'rgba(232, 83, 52, 0.26)'}
                        strokeWidth={0.18}
                        strokeLinejoin="round"
                      />
                      <polygon points={pts} fill="url(#lab-challenge-hatch)" pointerEvents="none" />
                      <polygon
                        points={pts}
                        fill="none"
                        stroke={challengeEval.solved ? '#2F6B55' : '#E85334'}
                        strokeWidth={0.095}
                        strokeDasharray="0.22 0.13"
                        strokeLinejoin="round"
                      />
                      {placedPieces.length === 0 && tb.w >= 1.8 && tb.h >= 0.9 && (
                        <text
                          x={cx}
                          y={cy + 0.1}
                          textAnchor="middle"
                          fontSize={tb.w < 2.6 ? 0.25 : 0.31}
                          fontWeight={700}
                          fill="#C43C20"
                          fillOpacity={0.85}
                          pointerEvents="none"
                        >
                          放积木盖满这里
                        </text>
                      )}
                      {showHint &&
                        currentChallenge.hintLines.map(([p1, p2], idx) => (
                          <line
                            key={`hint-${idx}`}
                            x1={p1[0]}
                            y1={p1[1]}
                            x2={p2[0]}
                            y2={p2[1]}
                            stroke="#E85334"
                            strokeWidth={0.045}
                            strokeDasharray="0.11 0.08"
                            strokeOpacity={0.85}
                          />
                        ))}
                    </g>
                  );
                })()}

                {/* Placed Pieces */}
                <g>
                  {orderedPieces.map((piece) => {
                    const def = PIECE_DEFS[piece.type];
                    const wood = WOOD_META[def.wood];
                    const zLevel = piece.z || 0;
                    const isDragging = drag.active && drag.uid === piece.uid;
                    const isSelected = selectedUid === piece.uid;
                    const poly = getTransformedPoly(piece.type, piece.x, piece.y, piece.rot, piece.flip);
                    const ptsStr = poly.map((p) => p.join(',')).join(' ');
                    const b = getPolyBounds(poly);
                    const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
                    const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
                    const fontSize = Math.min(b.w, b.h) < 1.1 && poly.length === 3 ? 0.22 : 0.27;
                    const shadowTx = (0.05 + zLevel * 0.03).toFixed(3);
                    const shadowTy = (0.07 + zLevel * 0.04).toFixed(3);
                    const isCircle = def.shapeKind === 'circle';
                    const isCylBar = def.shapeKind === 'cylinder_bar';
                    const cylHorizontal = b.w >= b.h;
                    const cylRx = cylHorizontal ? 0.2 : b.w * 0.44;
                    const cylRy = cylHorizontal ? b.h * 0.44 : 0.2;

                    return (
                      <g
                        key={piece.uid}
                        className="cursor-grab active:cursor-grabbing"
                        opacity={isDragging ? 0.3 : 1}
                        transform={
                          zLevel > 0
                            ? `translate(${(-0.045 * zLevel).toFixed(3)}, ${(-0.06 * zLevel).toFixed(3)})`
                            : undefined
                        }
                        onPointerDown={(e) => handlePiecePointerDown(e, piece)}
                      >
                        {isCircle ? (
                          <>
                            <circle
                              cx={cx}
                              cy={cy}
                              r={0.475}
                              fill="#2D2118"
                              fillOpacity={zLevel > 0 ? 0.22 : 0.13}
                              transform={`translate(${shadowTx}, ${shadowTy})`}
                            />
                            <circle
                              cx={cx}
                              cy={cy}
                              r={0.475}
                              fill={wood.fill}
                              stroke={wood.stroke}
                              strokeWidth={0.045}
                            />
                            <circle
                              cx={cx}
                              cy={cy}
                              r={0.34}
                              fill="none"
                              stroke={wood.stroke}
                              strokeOpacity={0.28}
                              strokeWidth={0.025}
                            />
                            <circle
                              cx={cx}
                              cy={cy}
                              r={0.445}
                              fill="none"
                              stroke="#FFFFFF"
                              strokeOpacity={0.35}
                              strokeWidth={0.022}
                            />
                          </>
                        ) : isCylBar ? (
                          <>
                            <rect
                              x={b.minX + 0.03}
                              y={b.minY + 0.03}
                              width={b.w - 0.06}
                              height={b.h - 0.06}
                              rx={cylRx}
                              ry={cylRy}
                              fill="#2D2118"
                              fillOpacity={zLevel > 0 ? 0.22 : 0.13}
                              transform={`translate(${shadowTx}, ${shadowTy})`}
                            />
                            <rect
                              x={b.minX + 0.03}
                              y={b.minY + 0.03}
                              width={b.w - 0.06}
                              height={b.h - 0.06}
                              rx={cylRx}
                              ry={cylRy}
                              fill={wood.fill}
                              stroke={wood.stroke}
                              strokeWidth={0.045}
                            />
                            {cylHorizontal ? (
                              <line
                                x1={b.minX + 0.22}
                                y1={b.minY + b.h * 0.3}
                                x2={b.maxX - 0.22}
                                y2={b.minY + b.h * 0.3}
                                stroke="#FFFFFF"
                                strokeOpacity={0.42}
                                strokeWidth={0.09}
                                strokeLinecap="round"
                                pointerEvents="none"
                              />
                            ) : (
                              <line
                                x1={b.minX + b.w * 0.3}
                                y1={b.minY + 0.22}
                                x2={b.minX + b.w * 0.3}
                                y2={b.maxY - 0.22}
                                stroke="#FFFFFF"
                                strokeOpacity={0.42}
                                strokeWidth={0.09}
                                strokeLinecap="round"
                                pointerEvents="none"
                              />
                            )}
                          </>
                        ) : (
                          <>
                            <polygon
                              points={ptsStr}
                              fill="#2D2118"
                              fillOpacity={zLevel > 0 ? 0.22 : 0.13}
                              transform={`translate(${shadowTx}, ${shadowTy})`}
                            />
                            <polygon
                              points={ptsStr}
                              fill={wood.fill}
                              stroke={wood.stroke}
                              strokeWidth={0.045}
                              strokeLinejoin="round"
                            />
                            <polygon
                              points={ptsStr}
                              fill="none"
                              stroke="#FFFFFF"
                              strokeOpacity={0.35}
                              strokeWidth={0.025}
                              strokeLinejoin="round"
                            />
                          </>
                        )}

                        <text
                          x={cx}
                          y={cy + fontSize * 0.35}
                          textAnchor="middle"
                          fontSize={fontSize}
                          fontFamily="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
                          fontWeight={600}
                          fill="#2D2118"
                          fillOpacity={0.84}
                          pointerEvents="none"
                        >
                          {zLevel > 0 ? `${def.volume === 0.5 ? '半' : def.volume}↑` : `${def.volume === 0.5 ? '半' : def.volume}`}
                        </text>

                        {isSelected && !isDragging &&
                          (isCircle ? (
                            <circle
                              cx={cx}
                              cy={cy}
                              r={0.475}
                              fill="none"
                              stroke="#E85334"
                              strokeWidth={0.08}
                              pointerEvents="none"
                            />
                          ) : isCylBar ? (
                            <rect
                              x={b.minX + 0.03}
                              y={b.minY + 0.03}
                              width={b.w - 0.06}
                              height={b.h - 0.06}
                              rx={cylRx}
                              ry={cylRy}
                              fill="none"
                              stroke="#E85334"
                              strokeWidth={0.08}
                              pointerEvents="none"
                            />
                          ) : (
                            <polygon
                              points={ptsStr}
                              fill="none"
                              stroke="#E85334"
                              strokeWidth={0.08}
                              strokeLinejoin="round"
                              pointerEvents="none"
                            />
                          ))}
                      </g>
                    );
                  })}
                </g>

                {draggingPiece &&
                  (() => {
                    const gDef = PIECE_DEFS[draggingPiece.type];
                    const gPoly = getTransformedPoly(
                      draggingPiece.type,
                      drag.ghostX,
                      drag.ghostY,
                      drag.ghostRot,
                      drag.ghostFlip,
                    );
                    const gb = getPolyBounds(gPoly);
                    const gFill = drag.ghostValid ? WOOD_META[gDef.wood].fill : '#C93B3B';
                    const gStroke = drag.ghostValid ? '#2F6B55' : '#B91C1C';
                    const gDash = drag.ghostValid ? undefined : '0.14 0.1';
                    if (gDef.shapeKind === 'circle') {
                      return (
                        <circle
                          cx={(gb.minX + gb.maxX) / 2}
                          cy={(gb.minY + gb.maxY) / 2}
                          r={0.475}
                          fill={gFill}
                          fillOpacity={drag.ghostValid ? 0.62 : 0.3}
                          stroke={gStroke}
                          strokeWidth={0.06}
                          strokeDasharray={gDash}
                          pointerEvents="none"
                        />
                      );
                    }
                    if (gDef.shapeKind === 'cylinder_bar') {
                      const horiz = gb.w >= gb.h;
                      return (
                        <rect
                          x={gb.minX + 0.03}
                          y={gb.minY + 0.03}
                          width={gb.w - 0.06}
                          height={gb.h - 0.06}
                          rx={horiz ? 0.2 : gb.w * 0.44}
                          ry={horiz ? gb.h * 0.44 : 0.2}
                          fill={gFill}
                          fillOpacity={drag.ghostValid ? 0.62 : 0.3}
                          stroke={gStroke}
                          strokeWidth={0.06}
                          strokeDasharray={gDash}
                          pointerEvents="none"
                        />
                      );
                    }
                    return (
                      <polygon
                        points={gPoly.map((p) => p.join(',')).join(' ')}
                        fill={gFill}
                        fillOpacity={drag.ghostValid ? 0.62 : 0.3}
                        stroke={gStroke}
                        strokeWidth={0.06}
                        strokeDasharray={gDash}
                        strokeLinejoin="round"
                        pointerEvents="none"
                      />
                    );
                  })()}
              </svg>
            </div>

            <div className="flex items-center justify-between px-1 mt-1.5 text-[11px] font-mono tabular-nums text-[#6B5B4E]">
              <span>
                目标 {currentChallenge.targetArea} 单位 · 已摆 {totalU} 单位（{placedPieces.length} 块）
              </span>
              <span>1 单位 = 3cm</span>
            </div>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-[660px]">
            <Wood3DViewport
              pieces={placedPieces}
              cameraPreset={null}
              targetPoly={currentChallenge.targetPoly}
              hintLines={currentChallenge.hintLines}
              showHint={showHint}
            />
          </div>
        )}

        {/* ==================== PIECE MANIPULATION BAR ==================== */}
        <div className="w-full max-w-[660px] mt-2.5 px-3 py-2 rounded-2xl bg-white border border-[#E6DFD3] flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[#6B5B4E] min-w-0 truncate">
            {selectedPiece ? (
              <span>
                <strong className="text-[#2D2118]">{PIECE_DEFS[selectedPiece.type].shortName}</strong>
                <span className="font-mono tabular-nums ml-1.5">
                  {PIECE_DEFS[selectedPiece.type].volume === 0.5
                    ? '半个单位'
                    : `${PIECE_DEFS[selectedPiece.type].volume} 个单位`}
                </span>
              </span>
            ) : (
              <span>点选托盘中积木可旋转或镜像</span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <div
              className={`flex items-center gap-1.5 transition-opacity ${
                selectedPiece ? 'opacity-100' : 'opacity-35 pointer-events-none'
              }`}
            >
              <button
                type="button"
                onClick={handleRotateSelected}
                className="min-h-[38px] px-2.5 rounded-xl bg-[#FAF8F5] hover:bg-[#EFE9DF] border border-[#E6DFD3] text-xs font-semibold text-[#2D2118] inline-flex items-center gap-1 whitespace-nowrap"
              >
                <RotateCw className="w-3.5 h-3.5" />
                旋转
              </button>
              <button
                type="button"
                onClick={handleFlipSelected}
                className="min-h-[38px] px-2.5 rounded-xl bg-[#FAF8F5] hover:bg-[#EFE9DF] border border-[#E6DFD3] text-xs font-semibold text-[#2D2118] inline-flex items-center gap-1 whitespace-nowrap"
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                镜像
              </button>
              <button
                type="button"
                onClick={handleStackSelected}
                className="hidden sm:inline-flex min-h-[38px] px-2.5 rounded-xl bg-[#EDF5F1] hover:bg-[#DFEDE6] border border-[#C5DDD2] text-xs font-semibold text-[#2F6B55] items-center gap-1 whitespace-nowrap"
              >
                <Layers className="w-3.5 h-3.5" />
                叠层
              </button>
              <button
                type="button"
                aria-label="复制积木"
                onClick={handleDuplicateSelected}
                className="min-h-[38px] min-w-[38px] px-2 rounded-xl bg-[#FAF8F5] hover:bg-[#EFE9DF] border border-[#E6DFD3] text-[#2D2118] inline-flex items-center justify-center"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="收回积木"
                onClick={handleRemoveSelected}
                className="min-h-[38px] min-w-[38px] px-2 rounded-xl bg-[#FDF2EE] hover:bg-[#F9E2DA] border border-[#F0CFC4] text-[#A24E37] inline-flex items-center justify-center"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {placedPieces.length > 0 && (
              <button
                type="button"
                aria-label="清空托盘"
                onClick={handleClearTray}
                className="min-h-[38px] px-2.5 rounded-xl bg-[#FAF8F5] hover:bg-[#EFE9DF] border border-[#E6DFD3] text-[11px] font-semibold text-[#6B5B4E] inline-flex items-center gap-1 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                重来
              </button>
            )}
          </div>
        </div>

        {/* ==================== MOBILE-ONLY HORIZONTAL THUMB BLOCK TRAY ==================== */}
        <div className="lg:hidden w-full max-w-[580px] mt-3 space-y-1.5">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-xs font-bold text-[#2D2118]">点选积木放入底盘</span>
            <button
              type="button"
              onClick={() => setLimitByKit((v) => !v)}
              className="text-[11px] font-semibold text-[#2F6B55]"
            >
              {limitByKit ? '按关限量' : '无限探索'}
            </button>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {visiblePieceTypes.map((type) => {
              const def = PIECE_DEFS[type];
              const total = activeInventory[type] || 0;
              const remain = getRemainingCount(type);
              const disabled = limitByKit && remain <= 0;
              return (
                <button
                  key={type}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleSpawnPiece(type)}
                  className={`shrink-0 min-w-[82px] px-2.5 py-2 rounded-xl border flex flex-col items-center justify-between gap-1 transition-all ${
                    disabled
                      ? 'bg-[#F5F1EB] border-[#EAE3D7] opacity-40'
                      : 'bg-white border-[#E6DFD3] active:scale-95'
                  }`}
                >
                  <div className="h-[30px] flex items-center justify-center">
                    <ProportionalBlock type={type} unitPx={13} showUnitSeam={false} />
                  </div>
                  <span className="text-[11px] font-semibold text-[#2D2118] whitespace-nowrap">
                    {def.shortName}
                  </span>
                  <span className="text-[10px] font-mono tabular-nums text-[#6B5B4E]">
                    {limitByKit ? `余 ${remain}/${total}` : def.volume === 0.5 ? '半单位' : `${def.volume} 单位`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ==================== DESKTOP RIGHT COLUMN: FIXED-HEIGHT INTERNAL SCROLL SIDEBAR ==================== */}
      <aside className="hidden lg:flex lg:flex-col lg:h-full lg:min-h-0 border-l border-[#EAE3D7] bg-[#FCFAF7]">
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5">{renderAuxiliaryContent()}</div>
      </aside>

      {/* ==================== MOBILE SLIDE-UP DRAWER FOR AUXILIARY INFO ==================== */}
      {mobileAssistOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end">
          <div
            className="absolute inset-0 bg-black/45 backdrop-blur-[1px]"
            onClick={() => setMobileAssistOpen(false)}
          />
          <div className="relative bg-[#FAF8F5] rounded-t-3xl border-t border-[#E6DFD3] max-h-[84vh] flex flex-col shadow-2xl">
            <div className="px-5 py-3.5 bg-white rounded-t-3xl border-b border-[#EFE9DF] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-[#2D2118]">教学指导 · 1:1 打印与数感洞察</h3>
                <p className="text-[11px] text-[#6B5B4E] mt-0.5">
                  当前关卡：{currentChallenge.title}（{currentChallenge.targetArea} 个单位）
                </p>
              </div>
              <button
                type="button"
                aria-label="关闭抽屉"
                onClick={() => setMobileAssistOpen(false)}
                className="min-w-[36px] min-h-[36px] rounded-full hover:bg-[#F3EFE8] flex items-center justify-center text-[#6B5B4E]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto pb-8">{renderAuxiliaryContent()}</div>
          </div>
        </div>
      )}
    </div>
  );
};
