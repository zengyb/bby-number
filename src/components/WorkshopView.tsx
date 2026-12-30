import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Copy,
  FlipHorizontal2,
  Grid3X3,
  Layers,
  MoreHorizontal,
  Package,
  Printer,
  RotateCw,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Tablet,
  Trash2,
  X,
} from 'lucide-react';
import { DEMOS_BY_AGE } from '../data/demos';
import { KITS, PIECE_DEFS, PIECE_ORDER, TRAY_H, TRAY_W, WOOD_META, getKitById } from '../data/kits';
import {
  AgeGroup,
  CustomPrintCard,
  KitId,
  KitSpec,
  PieceType,
  PlacedPiece,
  StructuredQuestion,
  ViewDimension,
  WorkshopMode,
} from '../types/moduwood';
import { playWoodSound } from '../utils/audio';
import {
  canPlacePiece,
  computeEquivalencyInsights,
  findFreeSpot,
  getPolyBounds,
  getTransformedPoly,
  packInventoryIntoTray,
} from '../utils/geometry';
import { ProportionalBlock } from './ProportionalBlock';
import { Wood3DViewport } from './Wood3DViewport';

interface WorkshopViewProps {
  activeKitId: KitId;
  onSelectKit: (kitId: KitId) => void;
  soundEnabled: boolean;
  onSaveCustomCard: (card: CustomPrintCard) => void;
  onOpenPadMode: (
    source: 'question' | 'challenge' | 'board',
    challengeId?: string,
    pieces?: PlacedPiece[],
    question?: StructuredQuestion,
  ) => void;
  shopEnabled?: boolean;
  shopKits?: KitSpec[];
  onOpenShopDrawer: (focusKitId?: KitId) => void;
  onNotify: (text: string, tone?: 'dark' | 'success' | 'warn') => void;
  requestedMode?: WorkshopMode | null;
  onConsumeRequest?: () => void;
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

const INITIAL_INTRO_PIECES: PlacedPiece[] = [
  { uid: 1, type: 'bar_2u', x: 1, y: 2, rot: 0, flip: false, z: 0 },
  { uid: 2, type: 'cube_1u', x: 1, y: 3, rot: 0, flip: false, z: 0 },
  { uid: 3, type: 'cube_1u', x: 2, y: 3, rot: 0, flip: false, z: 0 },
  { uid: 4, type: 'cyl_1u', x: 5, y: 2, rot: 0, flip: false, z: 0 },
  { uid: 5, type: 'tri_half', x: 5, y: 3, rot: 0, flip: false, z: 0 },
  { uid: 6, type: 'tri_half', x: 5, y: 3, rot: 180, flip: false, z: 0 },
];

export const WorkshopView: React.FC<WorkshopViewProps> = ({
  activeKitId,
  onSelectKit,
  soundEnabled,
  onSaveCustomCard,
  onOpenPadMode,
  shopEnabled = false,
  shopKits,
  onOpenShopDrawer,
  onNotify,
  requestedMode,
  onConsumeRequest,
}) => {
  const fallbackKit = getKitById(activeKitId);
  const configuredKit = shopKits?.find((k) => k.id === activeKitId);
  const activeKit = configuredKit
    ? { ...fallbackKit, ...configuredKit, inventory: fallbackKit.inventory }
    : fallbackKit;

  const [mode, setMode] = useState<WorkshopMode>('free');
  const [viewDim, setViewDim] = useState<ViewDimension>('2d');
  const [limitByKit, setLimitByKit] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [placedPieces, setPlacedPieces] = useState<PlacedPiece[]>(INITIAL_INTRO_PIECES);
  const [selectedUid, setSelectedUid] = useState<number | null>(null);
  const nextUidRef = useRef<number>(20);

  // Demo state
  const [demoAgeGroup, setDemoAgeGroup] = useState<AgeGroup>(activeKit.ageGroup);
  const [activeDemoId, setActiveDemoId] = useState<string | null>(null);
  const [cameraPreset, setCameraPreset] = useState<{ theta: number; phi: number; radius: number } | null>(null);

  // Save custom printable card modal
  const [showSaveCardModal, setShowSaveCardModal] = useState(false);
  const [customCardTitle, setCustomCardTitle] = useState('');
  const [customCardNote, setCustomCardNote] = useState('');

  // Pointer drag state for 2D SVG tray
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

  // Sync external navigation requests
  useEffect(() => {
    if (!requestedMode) return;
    setMode(requestedMode);
    onConsumeRequest?.();
  }, [requestedMode, onConsumeRequest]);

  // Sync demo age group when kit changes
  useEffect(() => {
    setDemoAgeGroup(activeKit.ageGroup);
  }, [activeKitId, activeKit.ageGroup]);

  const activeInventory = activeKit.inventory;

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

  const activeDemo = useMemo(() => {
    if (!activeDemoId) return null;
    for (const group of Object.values(DEMOS_BY_AGE)) {
      const found = group.find((d) => d.id === activeDemoId);
      if (found) return found;
    }
    return null;
  }, [activeDemoId]);

  // Keyboard shortcuts for desktop users
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showSaveCardModal) return;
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

  const handleSwitchMode = (nextMode: WorkshopMode) => {
    setMode(nextMode);
    if (nextMode === 'demo') {
      const first = (DEMOS_BY_AGE[demoAgeGroup] || DEMOS_BY_AGE['3-4'])[0];
      if (first) loadDemo(first.id);
    }
  };

  const loadDemo = (demoId: string) => {
    let target = null;
    for (const group of Object.values(DEMOS_BY_AGE)) {
      const found = group.find((d) => d.id === demoId);
      if (found) {
        target = found;
        break;
      }
    }
    if (!target) return;

    setActiveDemoId(target.id);
    setLimitByKit(false);
    setSelectedUid(null);
    const nextPieces: PlacedPiece[] = target.pieces.map((p) => ({
      uid: nextUidRef.current++,
      type: p.type,
      x: p.x,
      y: p.y,
      rot: p.rot || 0,
      flip: Boolean(p.flip),
      z: p.z || 0,
    }));
    setPlacedPieces(nextPieces);
    setViewDim(target.dim === '3D' ? '3d' : '2d');
    if (target.cam) {
      setCameraPreset({ ...target.cam });
    }
    playWoodSound('snap', soundEnabled);
    onNotify(target.toast, 'success');
  };

  const handleSpawnPiece = (type: PieceType) => {
    if (limitByKit && getRemainingCount(type) <= 0) {
      onNotify('当前套装内该积木已全部摆出，可切换“无限探索”或收回一块', 'warn');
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
      onNotify(nextZ > 0 ? `已叠高至 +${nextZ} 层，切到「3D 立体」可侧视观察` : '已放回托盘底层');
    } else {
      onNotify('目标高度层已有积木占领，请先换个位置', 'warn');
    }
  };

  const handleDuplicateSelected = () => {
    if (!selectedPiece) return;
    if (limitByKit && getRemainingCount(selectedPiece.type) <= 0) {
      onNotify('当前套装内该型号积木已无剩余', 'warn');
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

  const handlePackTray = () => {
    setLimitByKit(true);
    const res = packInventoryIntoTray(activeInventory, nextUidRef.current);
    nextUidRef.current = res.nextUid;
    setPlacedPieces(res.pieces);
    setSelectedUid(null);
    playWoodSound('success', soundEnabled);
    onNotify(
      res.unplaced === 0
        ? `已将当前套装 ${res.pieces.length} 块原木积木整齐归位`
        : `已归位 ${res.pieces.length} 块，剩余 ${res.unplaced} 块可叠放顶层`,
      'success',
    );
    setShowToolsMenu(false);
  };

  const handleClearTray = () => {
    setPlacedPieces([]);
    setSelectedUid(null);
    playWoodSound('remove', soundEnabled);
    setShowToolsMenu(false);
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
    let valid = canPlacePiece(placedPieces, piece.type, snapX, snapY, targetRot, targetFlip, piece.uid, piece.z);

    if (!valid && (piece.type === 'tri_half' || piece.type === 'wedge_1u')) {
      const compRot = (targetRot + 180) % 360;
      if (canPlacePiece(placedPieces, piece.type, snapX, snapY, compRot, targetFlip, piece.uid, piece.z)) {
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

  // Save free-build creation as 1:1 A4 printable task card
  const handleConfirmSaveCustomCard = () => {
    const basePieces = placedPieces.filter((p) => (p.z || 0) < 0.01);
    if (basePieces.length === 0) {
      onNotify('请先在托盘底面摆出图形再生成 1:1 底图', 'warn');
      return;
    }
    const cleanTitle = customCardTitle.trim() || `我的原木创意图 (${totalU} 单位)`;
    const card: CustomPrintCard = {
      id: `custom_${Date.now()}`,
      title: cleanTitle,
      note: customCardNote.trim() || `试着用实木积木严丝合缝铺满这个 ${totalU} 单位轮廓吧！`,
      createdAt: Date.now(),
      kitId: activeKitId,
      totalU,
      pieces: basePieces.map((p) => ({
        type: p.type,
        x: p.x,
        y: p.y,
        rot: p.rot,
        flip: p.flip,
      })),
    };
    onSaveCustomCard(card);
    setShowSaveCardModal(false);
    setCustomCardTitle('');
    setCustomCardNote('');
    playWoodSound('success', soundEnabled);
  };

  const orderedPieces = useMemo(
    () => [...placedPieces].sort((a, b) => (a.z || 0) - (b.z || 0)),
    [placedPieces],
  );

  const draggingPiece = drag.active && drag.uid !== null ? placedPieces.find((p) => p.uid === drag.uid) || null : null;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact Age-Kit Selector Strip (consumer-friendly, single-line scannable) */}
      <section aria-label="选择适龄套装">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 text-xs text-[#6B5B4E]">
            <span className="font-semibold text-[#2D2118]">当前体验套装</span>
            <span aria-hidden="true">·</span>
            <span>{activeKit.ageRange}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{activeKit.totalCount} 块</span>
          </div>
          {shopEnabled && (
            <button
              type="button"
              onClick={() => onOpenShopDrawer(activeKitId)}
              className="text-xs font-semibold text-[#E85334] hover:text-[#D14225] transition-colors whitespace-nowrap shrink-0"
            >
              查看套装详情与对比 →
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {KITS.map((kit) => {
            const active = kit.id === activeKitId;
            return (
              <button
                key={kit.id}
                type="button"
                onClick={() => {
                  onSelectKit(kit.id);
                  setPlacedPieces([]);
                  setSelectedUid(null);
                  playWoodSound('rotate', soundEnabled);
                }}
                className={`text-left px-4 py-2.5 rounded-xl border transition-all ${
                  active
                    ? 'bg-white border-[#2D2118] shadow-[0_2px_10px_rgba(45,33,24,0.08)]'
                    : 'bg-white/75 border-[#E6DFD3] hover:border-[#CBBBA3] hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-sm font-bold text-[#2D2118] truncate">{kit.name}</span>
                  <span className="text-[11px] font-mono tabular-nums text-[#6B5B4E] shrink-0">
                    {kit.totalCount}块
                  </span>
                </div>
                <div className="text-[11px] text-[#6B5B4E] mt-0.5 truncate">
                  {kit.ageRange} · {kit.stageLabel}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Interactive Workbench */}
      <section className="bg-white rounded-2xl border border-[#E6DFD3] shadow-[0_6px_24px_rgba(45,33,24,0.04)] overflow-hidden">
        {/* Workbench Toolbar */}
        <div className="px-3 sm:px-5 py-2.5 bg-[#FAF8F5] border-b border-[#E6DFD3] flex flex-wrap items-center justify-between gap-2">
          {/* Play Mode Tabs: Free Creation & 3D Equivalency Demo */}
          <div className="inline-flex p-1 rounded-xl bg-[#ECE5D9]">
            {(
              [
                ['free', '自由创作'],
                ['demo', '3D 等价演示'],
              ] as [WorkshopMode, string][]
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => handleSwitchMode(m)}
                className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap transition-colors ${
                  mode === m
                    ? 'bg-white text-[#2D2118] font-semibold shadow-xs'
                    : 'text-[#6B5B4E] font-medium hover:text-[#2D2118]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Right controls: 2D/3D + Print Creation + Mobile Insights + More Tools */}
          <div className="flex items-center gap-1.5">
            <div className="inline-flex p-1 rounded-xl bg-[#ECE5D9]">
              <button
                type="button"
                onClick={() => setViewDim('2d')}
                className={`px-2.5 py-1.5 rounded-lg text-xs whitespace-nowrap transition-colors ${
                  viewDim === '2d'
                    ? 'bg-white text-[#2D2118] font-semibold shadow-xs'
                    : 'text-[#6B5B4E] font-medium hover:text-[#2D2118]'
                }`}
              >
                2D 托盘
              </button>
              <button
                type="button"
                onClick={() => setViewDim('3d')}
                className={`px-2.5 py-1.5 rounded-lg text-xs whitespace-nowrap transition-colors inline-flex items-center gap-1 ${
                  viewDim === '3d'
                    ? 'bg-white text-[#2D2118] font-semibold shadow-xs'
                    : 'text-[#6B5B4E] font-medium hover:text-[#2D2118]'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                3D
              </button>
            </div>

            {mode === 'free' && (
              <button
                type="button"
                onClick={() => {
                  if (placedPieces.length === 0) {
                    onNotify('先在托盘里拼出图案，再一键转成 1:1 打印任务卡', 'warn');
                    return;
                  }
                  setShowSaveCardModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#E85334] text-white hover:bg-[#D14225] transition-colors whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">生成 1:1 打印卡</span>
                <span className="sm:hidden">转打印卡</span>
              </button>
            )}

            {/* Mobile-only drawer button for Live Insights */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden min-h-[38px] px-2.5 rounded-xl border border-[#E6DFD3] bg-white text-[#2D2118] hover:bg-[#F3EFE8] inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#E85334]" />
              洞察
              {insights.length > 0 && (
                <span className="font-mono text-[10px] text-[#2F6B55]">({insights.length})</span>
              )}
            </button>

            {/* Secondary Tools Dropdown (Grid / Pack / Clear / Demoted Pad Mat) */}
            <div className="relative">
              <button
                type="button"
                aria-label="更多工坊工具"
                onClick={() => setShowToolsMenu((v) => !v)}
                className="min-w-[38px] min-h-[38px] px-2.5 rounded-xl border border-[#E6DFD3] bg-white text-[#2D2118] hover:bg-[#F3EFE8] inline-flex items-center justify-center gap-1 text-xs font-medium transition-colors"
              >
                <MoreHorizontal className="w-4 h-4" />
                <span className="hidden md:inline">工具</span>
              </button>

              {showToolsMenu && (
                <>
                  <div className="fixed inset-0 z-20" onClick={() => setShowToolsMenu(false)} />
                  <div className="absolute right-0 mt-1.5 w-52 bg-white rounded-xl border border-[#E6DFD3] shadow-lg py-1.5 z-30 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setShowGrid((v) => !v);
                        setShowToolsMenu(false);
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-[#FAF8F5] flex items-center justify-between text-[#2D2118]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Grid3X3 className="w-3.5 h-3.5 text-[#6B5B4E]" />
                        网格辅助线
                      </span>
                      <span className="text-[11px] font-semibold text-[#2F6B55]">
                        {showGrid ? '已开启' : '已关闭'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handlePackTray}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-[#FAF8F5] flex items-center gap-2 text-[#2D2118]"
                    >
                      <Package className="w-3.5 h-3.5 text-[#6B5B4E]" />
                      一键整齐收纳
                    </button>
                    <button
                      type="button"
                      onClick={handleClearTray}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-[#FAF8F5] flex items-center gap-2 text-[#A24E37]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      清空托盘
                    </button>
                    <div className="my-1 border-t border-[#EEE7DC]" />
                    <button
                      type="button"
                      onClick={() => {
                        setShowToolsMenu(false);
                        onOpenPadMode('board', undefined, placedPieces);
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-[#FAF8F5] flex items-center gap-2 text-[#6B5B4E]"
                    >
                      <Tablet className="w-3.5 h-3.5" />
                      <span>Pad 1:1 电子垫板（大屏）</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* 3-Column Desktop / Stacked Mobile-First Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Desktop Left Column: Block Palette (hidden on mobile; mobile gets horizontal thumb tray below canvas) */}
          <aside className="hidden lg:flex lg:col-span-3 p-4 border-r border-[#EAE3D7] bg-[#FCFAF7] flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#2D2118]">原木积木仓</h2>
                <p className="text-xs text-[#6B5B4E] mt-0.5">点击积木放入托盘</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLimitByKit((v) => !v);
                  onNotify(!limitByKit ? '已切换为按当前套装块数限制' : '已切换为无限自由探索');
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  limitByKit
                    ? 'bg-[#2D2118] text-white'
                    : 'bg-[#2F6B55] text-white'
                }`}
              >
                {limitByKit ? '按套装限量' : '无限探索'}
              </button>
            </div>

            <div className="space-y-2 max-h-[470px] overflow-y-auto pr-1">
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
                    className={`w-full flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all ${
                      disabled
                        ? 'bg-[#F5F1EB] border-[#E9E2D7] opacity-45 cursor-not-allowed'
                        : 'bg-white border-[#E6DFD3] hover:border-[#8E6243] active:scale-[0.98] cursor-pointer'
                    }`}
                  >
                    <div className="w-12 h-9 flex items-center justify-center shrink-0">
                      <ProportionalBlock type={type} unitPx={13} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-[#2D2118] truncate">{def.name}</span>
                        <span className="text-[11px] font-mono tabular-nums text-[#6B5B4E] shrink-0">
                          {limitByKit ? `${remain}/${total}` : '∞'}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[#83705E]">
                        {def.dimText}cm · {def.volume === 0.5 ? '半单位' : `${def.volume} 单位`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-auto pt-3 border-t border-[#EAE3D7] text-xs text-[#6B5B4E] leading-relaxed">
              <div className="font-semibold text-[#2D2118] mb-1">亲子玩搭小贴士</div>
              <p>{activeKit.tip}</p>
            </div>
          </aside>

          {/* Center Column: Interactive 2D/3D Stage + Mobile Thumb Controls */}
          <div className="lg:col-span-6 p-3 sm:p-5 flex flex-col items-center bg-[#F8F4ED]/60">

            {/* Equivalency Demo Mode Banner */}
            {mode === 'demo' && (
              <div className="w-full max-w-[600px] mb-3 p-3.5 rounded-2xl bg-white border border-[#E6DFD3] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#2D2118]">分龄数感等价演示</span>
                  <div className="inline-flex p-0.5 rounded-lg bg-[#F3EFE8]">
                    {(['3-4', '4-6', '5-7'] as AgeGroup[]).map((ag) => (
                      <button
                        key={ag}
                        type="button"
                        onClick={() => {
                          setDemoAgeGroup(ag);
                          const first = DEMOS_BY_AGE[ag][0];
                          if (first) loadDemo(first.id);
                        }}
                        className={`px-2.5 py-1 rounded-md text-[11px] whitespace-nowrap transition-colors ${
                          demoAgeGroup === ag
                            ? 'bg-white text-[#2D2118] font-semibold shadow-xs'
                            : 'text-[#6B5B4E] font-medium'
                        }`}
                      >
                        {ag} 岁
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(DEMOS_BY_AGE[demoAgeGroup] || []).map((demo) => {
                    const isCur = activeDemoId === demo.id;
                    return (
                      <button
                        key={demo.id}
                        type="button"
                        onClick={() => loadDemo(demo.id)}
                        className={`p-2.5 rounded-xl text-left border transition-colors ${
                          isCur
                            ? 'bg-[#EDF5F1] border-[#2F6B55]'
                            : 'bg-[#FAF8F5] border-[#E6DFD3] hover:bg-[#F3EFE8]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#2D2118] truncate">{demo.title}</span>
                          <span className="text-[10px] font-mono font-semibold text-[#2F6B55] shrink-0">
                            {demo.dim}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#6B5B4E] mt-0.5 truncate">{demo.subtitle}</p>
                      </button>
                    );
                  })}
                </div>
                {activeDemo && (
                  <p className="text-xs text-[#5E4E41] pt-2 border-t border-[#F1EBE1] leading-relaxed">
                    家长引导：{activeDemo.parentPrompt}
                  </p>
                )}
              </div>
            )}

            {/* 2D Wooden Tray or 3D Viewport */}
            {viewDim === '2d' ? (
              <div className="wood-frame-surface w-full max-w-[600px] p-2.5 sm:p-3.5 rounded-2xl">
                <div className="flex items-center justify-between px-1 mb-1.5 text-[11px] text-[#5B4531]">
                  <span className="font-mono tabular-nums">原木底盘 · 24×18cm（8×6 格）</span>
                  <span className="hidden sm:inline">拖拽吸附 · 双三角靠近自动互嵌</span>
                </div>

                <div className="tray-recess rounded-xl overflow-hidden w-full aspect-[8/6]">
                  <svg
                    ref={svgRef}
                    viewBox={`0 0 ${TRAY_W} ${TRAY_H}`}
                    className="w-full h-full block touch-none select-none"
                    onPointerDown={() => setSelectedUid(null)}
                    onPointerMove={handleTrayPointerMove}
                    onPointerUp={handleTrayPointerUp}
                    onPointerCancel={handleTrayPointerUp}
                  >
                    {/* Grid layer */}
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

                    {/* Placed wood pieces */}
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
                              zLevel > 0 ? `translate(${(-0.045 * zLevel).toFixed(3)}, ${(-0.06 * zLevel).toFixed(3)})` : undefined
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

                    {/* Dragging ghost preview */}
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
                  <span>已摆 {totalU} 单位 · 共 {placedPieces.length} 块</span>
                  <span>1 单位 = 3cm</span>
                </div>
              </div>
            ) : (
              <Wood3DViewport pieces={placedPieces} cameraPreset={cameraPreset} />
            )}

            {/* Selected Piece Manipulation Bar (>=44px mobile touch targets) */}
            <div className="w-full max-w-[600px] mt-3 px-3 py-2 rounded-2xl bg-white border border-[#E6DFD3] flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-[#6B5B4E] min-w-0 truncate">
                {selectedPiece ? (
                  <span>
                    <strong className="text-[#2D2118]">{PIECE_DEFS[selectedPiece.type].name}</strong>
                    <span className="font-mono tabular-nums ml-1.5">
                      {PIECE_DEFS[selectedPiece.type].volume === 0.5 ? '半单位' : `${PIECE_DEFS[selectedPiece.type].volume} 单位`}
                      {selectedPiece.z > 0 ? ` · 叠高+${selectedPiece.z}` : ''}
                    </span>
                  </span>
                ) : (
                  <span>轻点托盘内积木可选中旋转、镜像或叠层</span>
                )}
              </div>

              <div
                className={`flex items-center gap-1.5 transition-opacity ${
                  selectedPiece ? 'opacity-100' : 'opacity-35 pointer-events-none'
                }`}
              >
                <button
                  type="button"
                  onClick={handleRotateSelected}
                  className="min-h-[40px] px-2.5 rounded-xl bg-[#FAF8F5] hover:bg-[#EFE9DF] border border-[#E6DFD3] text-xs font-semibold text-[#2D2118] inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  旋转
                </button>
                <button
                  type="button"
                  onClick={handleFlipSelected}
                  className="min-h-[40px] px-2.5 rounded-xl bg-[#FAF8F5] hover:bg-[#EFE9DF] border border-[#E6DFD3] text-xs font-semibold text-[#2D2118] inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                  镜像
                </button>
                <button
                  type="button"
                  onClick={handleStackSelected}
                  className="min-h-[40px] px-2.5 rounded-xl bg-[#EDF5F1] hover:bg-[#DFEDE6] border border-[#C5DDD2] text-xs font-semibold text-[#2F6B55] inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Layers className="w-3.5 h-3.5" />
                  叠层
                </button>
                <button
                  type="button"
                  aria-label="复制积木"
                  onClick={handleDuplicateSelected}
                  className="min-h-[40px] min-w-[40px] px-2 rounded-xl bg-[#FAF8F5] hover:bg-[#EFE9DF] border border-[#E6DFD3] text-[#2D2118] inline-flex items-center justify-center"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="收回积木"
                  onClick={handleRemoveSelected}
                  className="min-h-[40px] min-w-[40px] px-2 rounded-xl bg-[#FDF2EE] hover:bg-[#F9E2DA] border border-[#F0CFC4] text-[#A24E37] inline-flex items-center justify-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Mobile-Only Horizontal Thumb Block Tray */}
            <div className="lg:hidden w-full max-w-[600px] mt-3 space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-xs font-bold text-[#2D2118]">点选积木放入托盘</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLimitByKit((v) => !v)}
                    className="text-[11px] font-semibold text-[#2F6B55]"
                  >
                    {limitByKit ? '按套装限量' : '无限探索'}
                  </button>
                </div>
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
                      className={`shrink-0 w-[86px] p-2 rounded-xl border flex flex-col items-center gap-1 transition-all ${
                        disabled
                          ? 'bg-[#F5F1EB] border-[#EAE3D7] opacity-45'
                          : 'bg-white border-[#E6DFD3] active:scale-95'
                      }`}
                    >
                      <div className="h-9 flex items-center justify-center">
                        <ProportionalBlock type={type} unitPx={13} />
                      </div>
                      <span className="text-[11px] font-semibold text-[#2D2118] truncate w-full text-center">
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

          {/* Desktop Right Column: Compact Live Insights + Subtle Kit Bridge (Mobile moves to bottom sheet drawer) */}
          <aside className="hidden lg:flex lg:col-span-3 p-4 border-l border-[#EAE3D7] bg-[#FCFAF7] flex-col gap-3.5">
            <div>
              <h2 className="text-sm font-bold text-[#2D2118]">盘面数感洞察</h2>
              <p className="text-xs text-[#6B5B4E] mt-0.5">实时发现数量与几何等价关系</p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-3 rounded-xl bg-white border border-[#E6DFD3]">
                <div className="text-[11px] text-[#6B5B4E]">当前总单位数</div>
                <div className="text-lg font-extrabold font-mono tabular-nums text-[#2D2118] mt-0.5">
                  {totalU}
                  <span className="text-xs font-semibold ml-1 text-[#6B5B4E]">单位</span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white border border-[#E6DFD3]">
                <div className="text-[11px] text-[#6B5B4E]">托盘占用</div>
                <div className="text-lg font-extrabold font-mono tabular-nums text-[#2F6B55] mt-0.5">
                  {Math.min(100, Math.round((totalU / (TRAY_W * TRAY_H)) * 100))}%
                </div>
              </div>
            </div>

            <div className="flex-1 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#2D2118]">已发现等价关系</span>
                <span className="font-mono tabular-nums text-[#6B5B4E]">{insights.length} 项</span>
              </div>

              {insights.length === 0 ? (
                <p className="text-xs text-[#7D6C5D] leading-relaxed">
                  放 2 个 1 单位方块与 1 根 2 单位长条，或拼合两片半单位三角，即可自动浮现等价关系（也可把“单位”换成“元”玩凑钱）。
                </p>
              ) : (
                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-0.5">
                  {insights.map((ins, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-white border border-[#E6DFD3]">
                      <div className="text-[11px] font-semibold text-[#2F6B55]">{ins.tag}</div>
                      <div className="text-xs font-bold font-mono tabular-nums text-[#2D2118] mt-0.5">
                        {ins.eq}
                      </div>
                      <p className="text-[11px] text-[#6B5B4E] mt-0.5 leading-snug">{ins.desc}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Subtle Consumer Conversion Card (only shown when Shop is enabled in admin config) */}
            {shopEnabled && (
              <div className="mt-auto p-3.5 rounded-xl bg-[#F3EFE8] border border-[#E4DACB] space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#2D2118]">
                  <Sparkles className="w-3.5 h-3.5 text-[#E85334]" />
                  搭配实体原木与 1:1 底图
                </div>
                <p className="text-[11px] text-[#5E4E41] leading-relaxed">
                  {activeKit.name}（{activeKit.totalCount} 块天然实木）可直接配合您自创打印的 1:1 纸质底图护眼玩耍。
                </p>
                <button
                  type="button"
                  onClick={() => onOpenShopDrawer(activeKitId)}
                  className="w-full py-2 px-3 rounded-lg bg-[#2D2118] hover:bg-[#1E1610] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  查看 {activeKit.name} ({activeKit.priceText})
                </button>
              </div>
            )}
          </aside>
        </div>
      </section>

      {/* Mobile Slide-Up Insights Drawer */}
      {mobileDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative bg-[#FAF8F5] rounded-t-3xl border-t border-[#E6DFD3] shadow-2xl max-h-[78vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 bg-white border-b border-[#EFE9DF] flex items-center justify-between">
              <span className="text-sm font-bold text-[#2D2118]">盘面数感洞察</span>
              <button
                type="button"
                aria-label="关闭抽屉"
                onClick={() => setMobileDrawerOpen(false)}
                className="min-w-[36px] min-h-[36px] rounded-full hover:bg-[#F3EFE8] flex items-center justify-center text-[#5E4E41]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-3.5">
              <div className="grid grid-cols-2 gap-2">
                <div className="p-3 rounded-xl bg-white border border-[#E6DFD3]">
                  <div className="text-[11px] text-[#6B5B4E]">当前总单位数</div>
                  <div className="text-lg font-extrabold font-mono tabular-nums text-[#2D2118]">
                    {totalU} 单位
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white border border-[#E6DFD3]">
                  <div className="text-[11px] text-[#6B5B4E]">托盘占用</div>
                  <div className="text-lg font-extrabold font-mono tabular-nums text-[#2F6B55]">
                    {Math.min(100, Math.round((totalU / (TRAY_W * TRAY_H)) * 100))}%
                  </div>
                </div>
              </div>

              {insights.length === 0 ? (
                <p className="text-xs text-[#7D6C5D] leading-relaxed">
                  放 2 个 1 单位方块与 1 根 2 单位长条，或拼合两片半单位三角，即可自动识别盘面数学关系。
                </p>
              ) : (
                <div className="space-y-2">
                  {insights.map((ins, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-white border border-[#E6DFD3]">
                      <div className="text-[11px] font-semibold text-[#2F6B55]">{ins.tag}</div>
                      <div className="text-xs font-bold font-mono text-[#2D2118] mt-0.5">{ins.eq}</div>
                      <p className="text-[11px] text-[#6B5B4E] mt-0.5">{ins.desc}</p>
                    </div>
                  ))}
                </div>
              )}

              {shopEnabled && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    onOpenShopDrawer(activeKitId);
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#2D2118] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  查看实体套装 {activeKit.name} ({activeKit.priceText})
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Save Free-Build Creation as 1:1 Printable Card Modal */}
      {showSaveCardModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-[#E6DFD3] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EFE9DF] flex items-center justify-between">
              <h3 className="text-base font-bold text-[#2D2118]">保存为 1:1 A4 打印底图</h3>
              <button
                type="button"
                aria-label="关闭"
                onClick={() => setShowSaveCardModal(false)}
                className="min-w-[36px] min-h-[36px] rounded-full hover:bg-[#F3EFE8] flex items-center justify-center text-[#6B5B4E]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-[#6B5B4E] leading-relaxed">
                系统将按 1 单位 = 3cm 真实物理比例排版到纯净 A4 白纸上，保存后自动前往打印中心预览并打印。
              </p>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#2D2118]" htmlFor="custom-card-title">
                  任务卡名称
                </label>
                <input
                  id="custom-card-title"
                  type="text"
                  value={customCardTitle}
                  onChange={(e) => setCustomCardTitle(e.target.value)}
                  placeholder={`例如：乐乐设计的原木小城堡 (${totalU} 单位)`}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] bg-[#FAF8F5] text-sm text-[#2D2118] focus:outline-none focus:border-[#2F6B55]"
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {['我的创意小屋', '对称花朵', '小恐龙拼图', '考考爸爸妈妈'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCustomCardTitle(preset)}
                      className="px-2.5 py-1 rounded-lg bg-[#F3EFE8] hover:bg-[#E8E0D2] text-[11px] text-[#5E4E41]"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#2D2118]" htmlFor="custom-card-note">
                  一句话任务提示（选填，将印在纸张顶部）
                </label>
                <input
                  id="custom-card-note"
                  type="text"
                  value={customCardNote}
                  onChange={(e) => setCustomCardNote(e.target.value)}
                  placeholder="例如：用至少 4 块实木积木严丝合缝铺满这个图案"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] bg-[#FAF8F5] text-sm text-[#2D2118] focus:outline-none focus:border-[#2F6B55]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSaveCardModal(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[#6B5B4E] hover:bg-[#F3EFE8]"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSaveCustomCard}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#E85334] hover:bg-[#D14225] text-white inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  保存并前往打印中心
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
