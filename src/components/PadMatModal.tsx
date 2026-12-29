import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Blocks,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Lock,
  Maximize2,
  RotateCw,
  Ruler,
  Sparkles,
  Tablet,
  Unlock,
  X,
} from 'lucide-react';
import { LEVEL_META, getAllChallenges } from '../data/challenges';
import { DEVELOPMENTAL_STAGES, MATH_MODULES, STAGE_MAP } from '../data/curriculum';
import { KITS, PIECE_DEFS, TRAY_H, TRAY_W, UNIT_CM, WOOD_META, getKitById } from '../data/kits';
import {
  DocModuleId,
  KitId,
  PlacedPiece,
  StageId,
  StructuredQuestion,
} from '../types/moduwood';
import { playWoodSound } from '../utils/audio';
import { getPolyBounds, getTransformedPoly } from '../utils/geometry';
import { ManipulativePrintMatSvg, getManipulativeMatInfo } from './ManipulativePrintMat';

type PadSource = 'question' | 'challenge' | 'board';

interface PadMatModalProps {
  open: boolean;
  initialSource: PadSource;
  initialChallengeId?: string;
  initialQuestion?: StructuredQuestion;
  questions: StructuredQuestion[];
  activeKitId: KitId;
  activeStageId: StageId;
  boardPieces: PlacedPiece[];
  savedPxPerCm: number | null;
  soundEnabled: boolean;
  onSavePxPerCm: (val: number) => void;
  onClose: () => void;
  onNotify: (text: string, tone?: 'dark' | 'success' | 'warn') => void;
}

interface DevicePreset {
  id: string;
  label: string;
  desc: string;
  pxPerCm: number;
}

interface DetectedDevice {
  presetId: string;
  label: string;
  pxPerCm: number;
  screenInfo: string;
  isTouchTablet: boolean;
}

const DEVICE_PRESETS: DevicePreset[] = [
  { id: 'ipad_std', label: 'iPad / Air / Pro (10–13寸)', desc: '264 PPI · 约 52.0 px/cm', pxPerCm: 52.0 },
  { id: 'ipad_mini', label: 'iPad mini (8.3寸)', desc: '326 PPI · 约 64.2 px/cm', pxPerCm: 64.2 },
  { id: 'android_11', label: '安卓平板 (10–11寸)', desc: '常见 2.5K/2.8K · 约 46.5 px/cm', pxPerCm: 46.5 },
  { id: 'android_12', label: '安卓大屏平板 (12–13寸)', desc: '常见大屏 · 约 42.5 px/cm', pxPerCm: 42.5 },
  { id: 'mac_retina', label: 'MacBook 视网膜屏', desc: '13–14寸 · 约 50.4 px/cm', pxPerCm: 50.4 },
  { id: 'laptop_std', label: '普通笔记本 / 显示器', desc: '按浏览器实测估算', pxPerCm: 37.8 },
];

const DOC_MODULE_LABELS: Record<DocModuleId, string> = {
  M01: '数与数量',
  M02: '分解与组成',
  M03: '空间与方位',
  M04: '几何与结构',
  M05: '规律与测量',
  M06: '逻辑与推理',
};

function detectCurrentDevice(fallbackEstPxPerCm: number): DetectedDevice {
  if (typeof window === 'undefined') {
    return {
      presetId: 'laptop_std',
      label: '普通笔记本 / 显示器',
      pxPerCm: fallbackEstPxPerCm,
      screenInfo: '标准屏幕',
      isTouchTablet: false,
    };
  }

  const sw = Math.round(window.screen.width || window.innerWidth);
  const sh = Math.round(window.screen.height || window.innerHeight);
  const longSide = Math.max(sw, sh);
  const shortSide = Math.min(sw, sh);
  const dpr = Math.round((window.devicePixelRatio || 1) * 100) / 100;
  const ua = navigator.userAgent || '';
  const touchPoints = navigator.maxTouchPoints || 0;
  const isIPad = /iPad/i.test(ua) || (/Macintosh/i.test(ua) && touchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isTouchDevice = touchPoints > 0 || isIPad || isAndroid || /Mobile|Tablet/i.test(ua);
  const isTouchTablet = isIPad || (isTouchDevice && shortSide >= 600);
  const screenInfo = `${longSide}×${shortSide} · DPR ${dpr}`;

  if (isIPad) {
    if (longSide <= 1140 && shortSide <= 760 && longSide >= 1024) {
      if (shortSide <= 750 && longSide >= 1120) {
        return {
          presetId: 'ipad_mini',
          label: 'iPad mini (8.3寸)',
          pxPerCm: 64.2,
          screenInfo,
          isTouchTablet: true,
        };
      }
    }
    return {
      presetId: 'ipad_std',
      label: 'iPad / Air / Pro (10–13寸)',
      pxPerCm: 52.0,
      screenInfo,
      isTouchTablet: true,
    };
  }

  if (isAndroid && shortSide >= 600) {
    if (longSide >= 1200) {
      return {
        presetId: 'android_12',
        label: '安卓大屏平板 (12–13寸)',
        pxPerCm: 42.5,
        screenInfo,
        isTouchTablet: true,
      };
    }
    return {
      presetId: 'android_11',
      label: '安卓平板 (10–11寸)',
      pxPerCm: 46.5,
      screenInfo,
      isTouchTablet: true,
    };
  }

  if (/Macintosh/i.test(ua) && dpr >= 2) {
    return {
      presetId: 'mac_retina',
      label: 'MacBook 视网膜屏',
      pxPerCm: 50.4,
      screenInfo,
      isTouchTablet: false,
    };
  }

  return {
    presetId: 'laptop_std',
    label: isTouchDevice ? '触控设备（已估算）' : '笔记本 / 桌面显示器',
    pxPerCm: fallbackEstPxPerCm,
    screenInfo,
    isTouchTablet: isTouchDevice && shortSide >= 560,
  };
}

export const PadMatModal: React.FC<PadMatModalProps> = ({
  open,
  initialSource,
  initialChallengeId,
  initialQuestion,
  questions,
  activeKitId,
  activeStageId,
  boardPieces,
  savedPxPerCm,
  soundEnabled,
  onSavePxPerCm,
  onClose,
  onNotify,
}) => {
  const probeRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);

  const allChallenges = useMemo(() => getAllChallenges(), []);
  const enabledQuestions = useMemo(
    () => questions.filter((q) => q.enabled !== false),
    [questions],
  );

  const [source, setSource] = useState<PadSource>(initialSource);
  const [activeChallengeId, setActiveChallengeId] = useState<string>(
    () => initialChallengeId || allChallenges[0]?.id || '',
  );
  const [activeQuestionId, setActiveQuestionId] = useState<string>(
    () => initialQuestion?.question_id || enabledQuestions[0]?.question_id || '',
  );
  // Preserves live parent-tuned or auto-varied question state when launched from Math Lab
  const [overrideQuestion, setOverrideQuestion] = useState<StructuredQuestion | null>(
    initialQuestion || null,
  );

  const [catalogOpen, setCatalogOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<PadSource>(initialSource);
  const [drawerStageFilter, setDrawerStageFilter] = useState<'ALL' | StageId>(activeStageId);
  const [drawerModuleFilter, setDrawerModuleFilter] = useState<'ALL' | DocModuleId>('ALL');
  const [drawerKitFilter, setDrawerKitFilter] = useState<'ALL' | KitId>('ALL');

  const [compactFrame, setCompactFrame] = useState(true);
  const [showHints, setShowHints] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [locked, setLocked] = useState(false);
  const [showCalib, setShowCalib] = useState(false);

  const [estimatedPxPerCm, setEstimatedPxPerCm] = useState(37.8);
  const [pxPerCm, setPxPerCm] = useState(savedPxPerCm ?? 37.8);
  const [isViewportPortrait, setIsViewportPortrait] = useState(
    () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth,
  );
  const [preferLandscape, setPreferLandscape] = useState(true);

  const detectedDevice = useMemo(
    () => detectCurrentDevice(estimatedPxPerCm),
    [estimatedPxPerCm],
  );

  // Watch viewport orientation changes
  useEffect(() => {
    if (!open) return;
    const updateOrientation = () => {
      setIsViewportPortrait(window.innerHeight > window.innerWidth);
    };
    updateOrientation();
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
    };
  }, [open]);

  // Sync exact current challenge / question immediately on open
  useEffect(() => {
    if (!open) return;
    setSource(initialSource);
    setDrawerTab(initialSource);
    setCatalogOpen(false);
    setLocked(false);
    setPreferLandscape(true);

    if (initialChallengeId && allChallenges.some((c) => c.id === initialChallengeId)) {
      setActiveChallengeId(initialChallengeId);
    } else if (!activeChallengeId && allChallenges[0]) {
      setActiveChallengeId(allChallenges[0].id);
    }

    if (initialQuestion) {
      setActiveQuestionId(initialQuestion.question_id);
      setOverrideQuestion(initialQuestion);
      setDrawerStageFilter(initialQuestion.stage);
      setDrawerModuleFilter(initialQuestion.module_id);
    } else {
      setOverrideQuestion(null);
      if (!activeQuestionId && enabledQuestions[0]) {
        setActiveQuestionId(enabledQuestions[0].question_id);
      }
      setDrawerStageFilter(activeStageId);
      setDrawerModuleFilter('ALL');
    }

    let cssEst = 37.8;
    if (probeRef.current) {
      const w = probeRef.current.getBoundingClientRect().width;
      if (w > 150 && w < 900) {
        cssEst = Math.round((w / 10) * 10) / 10;
        setEstimatedPxPerCm(cssEst);
      }
    }

    const detected = detectCurrentDevice(cssEst);
    if (savedPxPerCm === null) {
      setPxPerCm(detected.pxPerCm);
      setShowCalib(true);
    } else {
      setPxPerCm(savedPxPerCm);
    }

    if (detected.isTouchTablet || window.innerHeight > window.innerWidth) {
      try {
        const ori = window.screen.orientation as ScreenOrientation & {
          lock?: (orientation: string) => Promise<void>;
        };
        ori?.lock?.('landscape')?.catch(() => {});
      } catch {
        // Fallback CSS landscape rotation handles iOS Safari automatically
      }
    }

    return () => {
      try {
        const ori = window.screen.orientation as ScreenOrientation & {
          unlock?: () => void;
        };
        ori?.unlock?.();
      } catch {
        // ignore
      }
    };
  }, [
    open,
    initialSource,
    initialChallengeId,
    initialQuestion,
    allChallenges,
    enabledQuestions,
    activeStageId,
    savedPxPerCm,
  ]);

  // Filtered lists for catalog drawer
  const drawerFilteredQuestions = useMemo(
    () =>
      enabledQuestions.filter((q) => {
        if (drawerStageFilter !== 'ALL' && q.stage !== drawerStageFilter) return false;
        if (drawerModuleFilter !== 'ALL' && q.module_id !== drawerModuleFilter) return false;
        return true;
      }),
    [enabledQuestions, drawerStageFilter, drawerModuleFilter],
  );

  const drawerFilteredChallenges = useMemo(
    () =>
      allChallenges.filter((c) => {
        if (drawerKitFilter !== 'ALL' && c.kitId !== drawerKitFilter) return false;
        return true;
      }),
    [allChallenges, drawerKitFilter],
  );

  if (!open) return null;

  // Resolve current challenge across ALL challenges
  const challengeIdx = Math.max(
    0,
    allChallenges.findIndex((c) => c.id === activeChallengeId),
  );
  const ch = allChallenges[challengeIdx] || allChallenges[0];
  const kit = getKitById(ch?.kitId || activeKitId);

  // Resolve current structured question across ALL enabled questions (honoring live variation override)
  const questionIdx = Math.max(
    0,
    enabledQuestions.findIndex((q) => q.question_id === activeQuestionId),
  );
  const baseCurrentQuestion = enabledQuestions[questionIdx] || enabledQuestions[0] || null;
  const currentQuestion =
    overrideQuestion && baseCurrentQuestion && overrideQuestion.question_id === baseCurrentQuestion.question_id
      ? overrideQuestion
      : baseCurrentQuestion;
  const currentQuestionMatInfo = currentQuestion ? getManipulativeMatInfo(currentQuestion) : null;

  const pxPerU = pxPerCm * UNIT_CM;
  const shouldCssRotateLandscape = preferLandscape && isViewportPortrait;

  // Geometry board / freeboard viewport bounds
  let minX = 0;
  let minY = 0;
  let maxX = TRAY_W;
  let maxY = TRAY_H;

  if (source === 'challenge' && ch && compactFrame) {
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

  const handlePrevItem = () => {
    if (source === 'question' && enabledQuestions.length > 0) {
      const prevIdx = (questionIdx - 1 + enabledQuestions.length) % enabledQuestions.length;
      setOverrideQuestion(null);
      setActiveQuestionId(enabledQuestions[prevIdx].question_id);
      playWoodSound('rotate', soundEnabled);
    } else if (source === 'challenge' && allChallenges.length > 0) {
      const prevIdx = (challengeIdx - 1 + allChallenges.length) % allChallenges.length;
      setActiveChallengeId(allChallenges[prevIdx].id);
      playWoodSound('rotate', soundEnabled);
    }
  };

  const handleNextItem = () => {
    if (source === 'question' && enabledQuestions.length > 0) {
      const nextIdx = (questionIdx + 1) % enabledQuestions.length;
      setOverrideQuestion(null);
      setActiveQuestionId(enabledQuestions[nextIdx].question_id);
      playWoodSound('rotate', soundEnabled);
    } else if (source === 'challenge' && allChallenges.length > 0) {
      const nextIdx = (challengeIdx + 1) % allChallenges.length;
      setActiveChallengeId(allChallenges[nextIdx].id);
      playWoodSound('rotate', soundEnabled);
    }
  };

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
    const clamped = Math.max(20, Math.min(85, Math.round(nextPxPerCm * 10) / 10));
    setPxPerCm(clamped);
    onSavePxPerCm(clamped);
  };

  const handleAutoDetectFit = () => {
    applyScale(detectedDevice.pxPerCm);
    playWoodSound('snap', soundEnabled);
    onNotify(
      `已按「${detectedDevice.label}」自动适配（${detectedDevice.pxPerCm.toFixed(1)} px/cm）`,
      'success',
    );
  };

  // Candidate reference squares centered around detected device's 3cm size
  const base3cmPx = detectedDevice.pxPerCm * UNIT_CM;
  const candidateMultipliers = [0.78, 0.88, 0.94, 1.0, 1.08, 1.18, 1.3];
  const candidateSizesPx = candidateMultipliers.map((m) => Math.round(base3cmPx * m));
  let closestCandidateIdx = 0;
  let minDiff = Infinity;
  candidateSizesPx.forEach((sz, idx) => {
    const diff = Math.abs(sz - pxPerU);
    if (diff < minDiff) {
      minDiff = diff;
      closestCandidateIdx = idx;
    }
  });

  const rotatedStyle: React.CSSProperties = shouldCssRotateLandscape
    ? {
        position: 'fixed',
        top: '50%',
        left: '50%',
        width: '100dvh',
        height: '100dvw',
        transform: 'translate(-50%, -50%) rotate(90deg)',
        transformOrigin: 'center center',
      }
    : {};

  const pagerTitle =
    source === 'question'
      ? currentQuestion?.title || '互动题垫板'
      : source === 'challenge'
      ? ch?.title || '几何拼搭卡'
      : '自由拼搭画布';

  const pagerCountText =
    source === 'question'
      ? `${questionIdx + 1}/${enabledQuestions.length}`
      : source === 'challenge'
      ? `${challengeIdx + 1}/${allChallenges.length}`
      : `${boardPieces.length} 块`;

  return (
    <div
      ref={overlayRef}
      style={rotatedStyle}
      className={`${
        shouldCssRotateLandscape ? 'z-50' : 'fixed inset-0 z-50'
      } pad-matte-surface flex flex-col overflow-hidden no-print`}
    >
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

      {/* ==================== MINIMAL TOP HUD BAR (Pager + Catalog Drawer Trigger) ==================== */}
      {!locked && (
        <div className="shrink-0 bg-white/95 border-b border-[#E6DFD3] px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 z-20">
          {/* Left: Exit + Pop-out Catalog Drawer Trigger */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-[#FAF8F5] hover:bg-[#EFE9DF] text-[#2D2118] border border-[#E6DFD3]"
            >
              ← 退出
            </button>

            <button
              type="button"
              onClick={() => {
                setDrawerTab(source);
                setCatalogOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#2D2118] hover:bg-[#1E1610] text-white inline-flex items-center gap-1.5"
            >
              <List className="w-3.5 h-3.5 text-[#F69882]" />
              题目目录
            </button>
          </div>

          {/* Center: Minimal Prev / Title + Counter / Next Pager */}
          <div className="flex items-center gap-1.5 min-w-0 max-w-full sm:max-w-[440px]">
            {source !== 'board' && (
              <button
                type="button"
                aria-label="上一题"
                onClick={handlePrevItem}
                className="w-8 h-8 rounded-xl bg-[#FAF8F5] hover:bg-[#EFE9DF] border border-[#E6DFD3] flex items-center justify-center text-[#2D2118] shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setDrawerTab(source);
                setCatalogOpen(true);
              }}
              className="px-3 py-1 rounded-xl bg-[#FAF8F5] hover:bg-[#F3ECE0] border border-[#E6DFD3] min-w-0 text-center transition-colors"
            >
              <div className="flex items-center justify-center gap-1.5 text-xs sm:text-sm font-extrabold text-[#2D2118]">
                <span className="font-mono text-[11px] text-[#E85334] shrink-0 tabular-nums">
                  {pagerCountText}
                </span>
                <span className="truncate max-w-[180px] sm:max-w-[260px]">{pagerTitle}</span>
              </div>
              <div className="text-[10px] font-mono tabular-nums text-[#2F6B55]">
                1 单位 (3cm) = {pxPerU.toFixed(1)}px
                {source === 'question' && currentQuestion
                  ? ` · ${currentQuestion.stage} · ${DOC_MODULE_LABELS[currentQuestion.module_id]}`
                  : source === 'challenge' && ch
                  ? ` · ${LEVEL_META[ch.level].label}`
                  : ''}
              </div>
            </button>
            {source !== 'board' && (
              <button
                type="button"
                aria-label="下一题"
                onClick={handleNextItem}
                className="w-8 h-8 rounded-xl bg-[#FAF8F5] hover:bg-[#EFE9DF] border border-[#E6DFD3] flex items-center justify-center text-[#2D2118] shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Right: Compact Utility Controls */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {source === 'challenge' && (
              <>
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
              </>
            )}

            {isViewportPortrait && (
              <button
                type="button"
                onClick={() => setPreferLandscape((v) => !v)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1 ${
                  preferLandscape
                    ? 'bg-[#EDF5F1] border-[#2F6B55] text-[#2F6B55]'
                    : 'bg-white border-[#E6DFD3] text-[#2D2118]'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5" />
                {preferLandscape ? '横屏中' : '切横屏'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowCalib(true)}
              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-[#FDF1E8] border border-[#EBC7AE] text-[#B8642B] inline-flex items-center gap-1"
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
              锁屏
            </button>
          </div>
        </div>
      )}

      {/* Touch-Lock Floating Unlock Button */}
      {locked && (
        <div className="absolute top-3 right-3 z-30 flex items-center gap-2">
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

      {/* ==================== CENTER 1:1 PHYSICAL MAT STAGE ==================== */}
      <div className="flex-1 overflow-auto p-4 sm:p-6 flex">
        <div className="m-auto flex flex-col items-center gap-3.5">
          {source === 'question' && currentQuestion && currentQuestionMatInfo ? (
            <>
              <div className="max-w-2xl text-center space-y-1 px-4 py-2 rounded-xl bg-white/92 border border-[#E6DFD3]">
                <div className="text-[11px] font-bold text-[#E85334]">
                  {currentQuestion.module_id} {DOC_MODULE_LABELS[currentQuestion.module_id]} ·{' '}
                  {currentQuestion.stage} {STAGE_MAP[currentQuestion.stage].name} ·{' '}
                  {currentQuestionMatInfo.matTypeLabel}
                </div>
                <div className="text-sm sm:text-base font-extrabold text-[#2D2118]">
                  {currentQuestion.instruction}
                </div>
              </div>

              <div
                className="bg-white rounded-3xl border-[3px] border-[#C6A782] shadow-[0_14px_40px_rgba(45,33,24,0.1)] shrink-0 flex items-center justify-center"
                style={{ padding: `${Math.max(12, Math.round(pxPerCm * 0.45))}px` }}
              >
                <ManipulativePrintMatSvg
                  question={currentQuestion}
                  theme="color"
                  renderMode="calibrated-pad"
                  pxPerCm={pxPerCm}
                />
              </div>

              <div className="max-w-2xl text-center space-y-1 px-4 py-2 rounded-xl bg-white/85 border border-[#E6DFD3] text-xs text-[#5E4E41]">
                <p>{currentQuestionMatInfo.setupText}</p>
                <p className="text-[11px] font-mono tabular-nums text-[#8A7968]">
                  垫板实寸：{(currentQuestionMatInfo.widthMm / 10).toFixed(1)}cm ×{' '}
                  {(currentQuestionMatInfo.heightMm / 10).toFixed(1)}cm · 1 单位 = 3cm（{pxPerU.toFixed(1)}px）
                </p>
              </div>
            </>
          ) : (
            <>
              <p className="max-w-xl text-center text-xs sm:text-sm text-[#5E4E41] px-4 py-2 rounded-xl bg-white/90 border border-[#E6DFD3]">
                {source === 'challenge' && ch
                  ? ch.desc
                  : boardPieces.length > 0
                  ? '把实体原木积木直接叠放在下方 1:1 轮廓上，复刻你在托盘里摆出的图形。'
                  : '当前托盘为空，可点左上角「题目目录」切换到互动题或几何拼搭卡。'}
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

                  {source === 'challenge' && ch ? (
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
                          const poly = getTransformedPoly(
                            sp.type,
                            sp.x,
                            sp.y,
                            sp.rot || 0,
                            Boolean(sp.flip),
                          );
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
                      const fillVal = showSolution
                        ? WOOD_META[def.wood].fill
                        : 'rgba(184, 100, 43, 0.1)';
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
                  区域实寸：{(viewW * UNIT_CM).toFixed(1)}cm × {(viewH * UNIT_CM).toFixed(1)}cm · {kit.ageRange}
                </span>
                <button
                  type="button"
                  onClick={() => setCompactFrame((v) => !v)}
                  className="underline hover:text-[#2D2118]"
                >
                  {compactFrame ? '展开为完整 24×18cm 木盒框' : '切回紧凑任务区'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ==================== POP-OUT CATALOG DRAWER (All Printable Questions + Geometry Cards + Freeboard) ==================== */}
      {catalogOpen && (
        <div className="absolute inset-0 z-40 flex">
          <div
            className="absolute inset-0 bg-black/35 backdrop-blur-[1px]"
            onClick={() => setCatalogOpen(false)}
          />
          <aside className="relative z-10 w-[340px] sm:w-[400px] max-w-[90%] h-full bg-[#FAF8F5] border-r border-[#DFD5C5] shadow-2xl flex flex-col">
            <div className="px-4 py-3 bg-white border-b border-[#EFE9DF] flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-[#2D2118]">1:1 平板垫板题目目录</h3>
                <p className="text-[11px] text-[#6B5B4E]">
                  与打印中心题库完全同步 · 共 {enabledQuestions.length} 道互动垫板 + {allChallenges.length} 张拼搭卡
                </p>
              </div>
              <button
                type="button"
                aria-label="关闭目录"
                onClick={() => setCatalogOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-[#F3EFE8] flex items-center justify-center text-[#6B5B4E]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 3-Mode Tab Bar */}
            <div className="px-3 py-2.5 bg-white border-b border-[#EFE9DF] grid grid-cols-3 gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setDrawerTab('question')}
                className={`py-1.5 px-2 rounded-xl font-bold inline-flex items-center justify-center gap-1 transition-colors ${
                  drawerTab === 'question'
                    ? 'bg-[#2D2118] text-white'
                    : 'bg-[#FAF8F5] text-[#5E4E41] hover:bg-[#EFE9DF]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                互动题 ({enabledQuestions.length})
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('challenge')}
                className={`py-1.5 px-2 rounded-xl font-bold inline-flex items-center justify-center gap-1 transition-colors ${
                  drawerTab === 'challenge'
                    ? 'bg-[#2D2118] text-white'
                    : 'bg-[#FAF8F5] text-[#5E4E41] hover:bg-[#EFE9DF]'
                }`}
              >
                <Blocks className="w-3.5 h-3.5" />
                拼搭卡 ({allChallenges.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setSource('board');
                  setCatalogOpen(false);
                  playWoodSound('rotate', soundEnabled);
                }}
                className={`py-1.5 px-2 rounded-xl font-bold inline-flex items-center justify-center gap-1 transition-colors ${
                  source === 'board'
                    ? 'bg-[#2F6B55] text-white'
                    : 'bg-[#FAF8F5] text-[#5E4E41] hover:bg-[#EFE9DF]'
                }`}
              >
                自由托盘
              </button>
            </div>

            {/* Filters */}
            {drawerTab === 'question' && (
              <div className="px-3 py-2.5 bg-[#FDFBF8] border-b border-[#EFE9DF] space-y-2">
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setDrawerStageFilter('ALL')}
                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold ${
                      drawerStageFilter === 'ALL'
                        ? 'bg-[#E85334] text-white'
                        : 'bg-white border border-[#E6DFD3] text-[#5E4E41]'
                    }`}
                  >
                    全部阶段
                  </button>
                  {DEVELOPMENTAL_STAGES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setDrawerStageFilter(st.id)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold ${
                        drawerStageFilter === st.id
                          ? 'bg-[#E85334] text-white'
                          : 'bg-white border border-[#E6DFD3] text-[#5E4E41]'
                      }`}
                    >
                      {st.id}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setDrawerModuleFilter('ALL')}
                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold ${
                      drawerModuleFilter === 'ALL'
                        ? 'bg-[#2D2118] text-white'
                        : 'bg-white border border-[#E6DFD3] text-[#5E4E41]'
                    }`}
                  >
                    全部模块
                  </button>
                  {MATH_MODULES.map((m, idx) => {
                    const docId = `M0${idx + 1}` as DocModuleId;
                    return (
                      <button
                        key={docId}
                        type="button"
                        onClick={() => setDrawerModuleFilter(docId)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-semibold ${
                          drawerModuleFilter === docId
                            ? 'bg-[#2D2118] text-white'
                            : 'bg-white border border-[#E6DFD3] text-[#5E4E41]'
                        }`}
                      >
                        {m.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {drawerTab === 'challenge' && (
              <div className="px-3 py-2.5 bg-[#FDFBF8] border-b border-[#EFE9DF] flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setDrawerKitFilter('ALL')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                    drawerKitFilter === 'ALL'
                      ? 'bg-[#E85334] text-white'
                      : 'bg-white border border-[#E6DFD3] text-[#5E4E41]'
                  }`}
                >
                  全部套装
                </button>
                {KITS.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => setDrawerKitFilter(k.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                      drawerKitFilter === k.id
                        ? 'bg-[#E85334] text-white'
                        : 'bg-white border border-[#E6DFD3] text-[#5E4E41]'
                    }`}
                  >
                    {k.shortName}
                  </button>
                ))}
              </div>
            )}

            {/* Scrollable Catalog Items */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-1.5">
              {drawerTab === 'question' ? (
                drawerFilteredQuestions.length > 0 ? (
                  drawerFilteredQuestions.map((q) => {
                    const active = source === 'question' && currentQuestion?.question_id === q.question_id;
                    const matInfo = getManipulativeMatInfo(q);
                    return (
                      <button
                        key={q.question_id}
                        type="button"
                        onClick={() => {
                          setOverrideQuestion(null);
                          setActiveQuestionId(q.question_id);
                          setSource('question');
                          setCatalogOpen(false);
                          playWoodSound('snap', soundEnabled);
                        }}
                        className={`w-full p-2.5 rounded-xl border text-left transition-all ${
                          active
                            ? 'bg-[#FEF3F0] border-[#E85334]'
                            : 'bg-white border-[#E6DFD3] hover:border-[#C6A782]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10.5px]">
                          <span className="font-mono font-bold text-[#E85334]">
                            {q.stage} · {q.module_id} {DOC_MODULE_LABELS[q.module_id]}
                          </span>
                          <span className="text-[#8A7968] shrink-0">{matInfo.matTypeLabel}</span>
                        </div>
                        <div className="text-xs font-bold text-[#2D2118] mt-0.5 line-clamp-1">
                          {q.title}
                        </div>
                      </button>
                    );
                  })
                ) : (
                  <div className="py-8 text-center text-xs text-[#8A7968]">
                    当前筛选条件下暂无题目
                  </div>
                )
              ) : (
                drawerFilteredChallenges.map((item) => {
                  const active = source === 'challenge' && ch?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveChallengeId(item.id);
                        setSource('challenge');
                        setCatalogOpen(false);
                        playWoodSound('snap', soundEnabled);
                      }}
                      className={`w-full p-2.5 rounded-xl border text-left transition-all ${
                        active
                          ? 'bg-[#FEF3F0] border-[#E85334]'
                          : 'bg-white border-[#E6DFD3] hover:border-[#C6A782]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10.5px]">
                        <span className="font-bold text-[#2F6B55]">
                          {getKitById(item.kitId).shortName} · {LEVEL_META[item.level].label}
                        </span>
                        <span className="font-mono text-[#8A7968]">{item.targetArea} 单位</span>
                      </div>
                      <div className="text-xs font-bold text-[#2D2118] mt-0.5">{item.title}</div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      )}

      {/* ==================== 3-SECOND REAL CUBE CALIBRATION MODAL ==================== */}
      {showCalib && (
        <div className="absolute inset-0 z-50 bg-black/45 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-[#FAF8F5] rounded-2xl border border-[#DFD5C5] max-w-2xl w-full shadow-2xl overflow-hidden my-auto">
            <div className="px-5 py-3.5 bg-white border-b border-[#EFE9DF] flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#2D2118]">屏幕 1:1 实寸校准</h3>
                <p className="text-xs text-[#6B5B4E] mt-0.5">
                  校准后，Pad 电子垫板与数学实验室几何拼搭底盘将同步按 1:1 实物尺寸显示。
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

            <div className="p-4 sm:p-5 space-y-3.5 max-h-[72vh] overflow-y-auto">
              {/* Auto-Detect & Device Quick Presets */}
              <div className="p-3.5 rounded-xl bg-white border border-[#E6DFD3] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <Tablet className="w-4 h-4 text-[#2F6B55] shrink-0" />
                    <div>
                      <span className="font-bold text-[#2D2118]">当前识别：{detectedDevice.label}</span>
                      <span className="ml-2 text-[11px] font-mono text-[#6B5B4E]">
                        ({detectedDevice.screenInfo})
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAutoDetectFit}
                    className="px-3 py-1.5 rounded-lg bg-[#2F6B55] hover:bg-[#235341] text-white text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    按当前设备自动适配
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {DEVICE_PRESETS.map((preset) => {
                    const targetPx = preset.id === 'laptop_std' ? estimatedPxPerCm : preset.pxPerCm;
                    const isSelected = Math.abs(pxPerCm - targetPx) < 0.8;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          applyScale(targetPx);
                          playWoodSound('snap', soundEnabled);
                        }}
                        className={`text-left px-3 py-2 rounded-xl border transition ${
                          isSelected
                            ? 'bg-[#EDF5F1] border-[#2F6B55] text-[#2D2118]'
                            : 'bg-[#FAF8F5] border-[#EAE2D6] hover:border-[#C6A782] text-[#5E4E41]'
                        }`}
                      >
                        <div className="text-xs font-bold truncate">{preset.label}</div>
                        <div className="text-[10px] text-[#6B5B4E] mt-0.5">{preset.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 1: Single-Selection Visual Reference Squares */}
              <div className="p-3.5 rounded-xl bg-white border border-[#E6DFD3]">
                <div className="text-xs font-bold text-[#2D2118] mb-2.5">
                  实物比对：把 1 单位方块放到屏幕上，点选大小最接近的一格
                </div>
                <div className="flex flex-wrap items-end justify-center gap-2.5">
                  {candidateSizesPx.map((sizePx, idx) => {
                    const isSelected = idx === closestCandidateIdx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          applyScale(sizePx / UNIT_CM);
                          playWoodSound('snap', soundEnabled);
                        }}
                        className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border-2 transition ${
                          isSelected ? 'border-[#2F6B55] bg-[#EDF5F1]' : 'border-transparent bg-[#FAF8F5]'
                        }`}
                      >
                        <div
                          style={{ width: `${sizePx}px`, height: `${sizePx}px` }}
                          className="rounded-lg bg-[#ECD2A4] border-2 border-[#B58D59] flex flex-col items-center justify-center font-mono text-[10px] font-bold text-[#2D2118]"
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

              {/* Step 2: Fine Slider */}
              <div className="p-3.5 rounded-xl bg-white border border-[#E6DFD3] space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#2D2118]">精细微调</span>
                  <span className="text-[11px] font-mono tabular-nums text-[#6B5B4E]">
                    1cm = {pxPerCm.toFixed(1)}px · 1 单位方块 = {pxPerU.toFixed(1)}px
                  </span>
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
                      max={76}
                      step={0.2}
                      value={pxPerCm}
                      onChange={(e) => applyScale(parseFloat(e.target.value))}
                      className="w-full accent-[#2F6B55]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => applyScale(pxPerCm + 0.5)}
                    className="w-9 h-9 rounded-xl bg-[#FAF8F5] border border-[#E6DFD3] font-bold text-[#2D2118]"
                  >
                    ＋
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-[#FAF8F5] border border-dashed border-[#D6CBB8] flex flex-col items-center gap-2 overflow-x-auto">
                  <div className="flex items-end gap-4">
                    <div
                      style={{ width: `${pxPerU}px`, height: `${pxPerU}px` }}
                      className="rounded-lg bg-[#ECD2A4]/75 border-2 border-[#B58D59] flex items-center justify-center text-[10px] font-mono font-bold text-[#2D2118]"
                    >
                      1 单位
                    </div>
                    <div
                      style={{ width: `${pxPerU * 2}px`, height: `${pxPerU}px` }}
                      className="rounded-lg bg-[#ECD2A4]/50 border-2 border-dashed border-[#B58D59] flex items-center justify-center text-[10px] font-mono font-bold text-[#2D2118]"
                    >
                      2 单位
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 py-3 bg-white border-t border-[#EFE9DF] flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onSavePxPerCm(pxPerCm);
                  setShowCalib(false);
                  playWoodSound('success', soundEnabled);
                }}
                className="px-5 py-2 rounded-xl bg-[#2F6B55] hover:bg-[#235341] text-white text-xs font-semibold"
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
