import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  Lightbulb,
  MessageCircle,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Tablet,
  Timer,
  Undo2,
} from 'lucide-react';
import { MASTERY_STATUS_META } from '../data/knowledgeGraph';
import { PIECE_DEFS } from '../data/kits';
import {
  PieceType,
  QuestionMasteryRecord,
  StructuredQuestion,
} from '../types/moduwood';
import { playWoodSound } from '../utils/audio';
import { TowerViewKind } from '../utils/gameGenerators';
import {
  VariationParamValue,
  applyQuestionVariation,
  getQuestionVariationMeta,
  randomizeQuestionVariation,
} from '../utils/questionVariations';
import { isStackedLengthCompare } from '../utils/questionSanitizer';
import { MeasuredObjectStageGraphic } from './MeasuredObjectSvg';
import { ProportionalBlock, computeSharedUnitPx } from './ProportionalBlock';
import { Tower3DVerifier } from './Tower3DVerifier';
import { UnitTipPopover } from './UnitTipPopover';

interface StructuredQuestionPlayerProps {
  question: StructuredQuestion;
  questionIndex: number;
  totalInPool: number;
  mastery?: QuestionMasteryRecord;
  soundEnabled: boolean;
  autoVariationNonce?: number;
  onAttemptResult: (
    question: StructuredQuestion,
    isCorrect: boolean,
    usedHint: boolean,
  ) => void;
  onNextQuestion: () => void;
  onPrintQuestion?: (question: StructuredQuestion) => void;
  onOpenPadQuestion?: (question: StructuredQuestion) => void;
}

/* ==================== Reusable Crisp Wooden Visual Helpers ==================== */

const WoodUnitCube: React.FC<{ size?: number; highlight?: boolean; dashed?: boolean }> = ({
  size = 38,
  highlight = false,
  dashed = false,
}) => (
  <svg width={size} height={size} viewBox="0 0 40 40" className="shrink-0">
    {dashed ? (
      <rect
        x="4"
        y="4"
        width="32"
        height="32"
        rx="6"
        fill="#FAF6EF"
        stroke="#D4B792"
        strokeWidth="2"
        strokeDasharray="4 3"
      />
    ) : (
      <>
        <rect
          x="3"
          y="3"
          width="34"
          height="34"
          rx="6"
          fill={highlight ? '#F5C4A8' : '#E7CBA1'}
          stroke={highlight ? '#E85334' : '#B58958'}
          strokeWidth={highlight ? 2.2 : 1.6}
        />
        <path d="M7 13 Q20 11 33 13" stroke="#CFA977" strokeWidth="1" fill="none" opacity="0.65" />
        <path d="M7 26 Q20 28 33 26" stroke="#CFA977" strokeWidth="1" fill="none" opacity="0.55" />
      </>
    )}
  </svg>
);

const IsometricTowerSvg: React.FC<{ heights: number[][]; ask?: TowerViewKind }> = ({
  heights,
  ask,
}) => {
  const rows = heights.length;
  const cols = heights[0]?.length || 2;
  const maxH = Math.max(1, ...heights.flat());

  const dx = cols >= 3 ? 28 : 32;
  const dy = cols >= 3 ? 15 : 17;
  const dz = cols >= 3 ? 26 : 28;
  const originX = 175 - ((cols - rows) * dx) / 2;
  const originY = 122 + (maxH >= 3 ? 14 : 4);

  const cubes: Array<{ r: number; c: number; z: number; key: string }> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const h = heights[r][c] || 0;
      for (let z = 0; z < h; z++) {
        cubes.push({ r, c, z, key: `${r}-${c}-${z}` });
      }
    }
  }
  cubes.sort((a, b) => a.r + a.c - (b.r + b.c) || a.z - b.z);

  const iso = (r: number, c: number, z: number) => ({
    x: originX + (c - r) * dx,
    y: originY + (c + r) * dy - z * dz,
  });

  const pBL = iso(0, 0, 0);
  const pBR = iso(0, cols, 0);
  const pFR = iso(rows, cols, 0);
  const pFL = iso(rows, 0, 0);

  const frontMid = { x: (pFL.x + pFR.x) / 2, y: (pFL.y + pFR.y) / 2 };
  const leftMid = { x: (pBL.x + pFL.x) / 2, y: (pBL.y + pFL.y) / 2 };
  const rightMid = { x: (pBR.x + pFR.x) / 2, y: (pBR.y + pFR.y) / 2 };
  const topCenter = {
    x: (pBL.x + pFR.x) / 2,
    y: Math.min(pBL.y, originY - maxH * dz),
  };

  return (
    <svg viewBox="0 0 350 250" className="w-full max-w-[360px] h-auto mx-auto">
      <defs>
        <marker
          id="sq-sight-arrow"
          markerWidth="8"
          markerHeight="8"
          refX="6"
          refY="4"
          orient="auto"
        >
          <path d="M 0 1 L 7 4 L 0 7 Z" fill="#E85334" />
        </marker>
      </defs>

      <polygon
        points={`${pBL.x},${pBL.y} ${pBR.x},${pBR.y} ${pFR.x},${pFR.y} ${pFL.x},${pFL.y}`}
        fill="#F3ECE0"
        stroke="#CBBBA3"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      <g stroke="#DDD0BC" strokeWidth="1">
        {Array.from({ length: cols - 1 }, (_, i) => i + 1).map((c) => {
          const a = iso(0, c, 0);
          const b = iso(rows, c, 0);
          return <line key={`gc-${c}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
        })}
        {Array.from({ length: rows - 1 }, (_, i) => i + 1).map((r) => {
          const a = iso(r, 0, 0);
          const b = iso(r, cols, 0);
          return <line key={`gr-${r}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
        })}
      </g>

      {/* Coral-Red Front Edge Anchor (clean red line only, no noisy label) */}
      <polygon
        points={`${pFL.x},${pFL.y} ${pFR.x},${pFR.y} ${pFR.x},${pFR.y + 8} ${pFL.x},${pFL.y + 8}`}
        fill="#E85334"
        stroke="#B8351B"
        strokeWidth="1"
        strokeLinejoin="round"
      />

      <polygon
        points={`${pFR.x},${pFR.y} ${pBR.x},${pBR.y} ${pBR.x},${pBR.y + 6} ${pFR.x},${pFR.y + 8}`}
        fill="#D5C4AC"
        stroke="#BFA98D"
        strokeWidth="1"
        strokeLinejoin="round"
      />

      {cubes.map(({ r, c, z, key }) => {
        const pTop = iso(r, c, z + 1);
        const topPoly = `${pTop.x},${pTop.y} ${pTop.x + dx},${pTop.y + dy} ${pTop.x},${pTop.y + 2 * dy} ${pTop.x - dx},${pTop.y + dy}`;
        const leftPoly = `${pTop.x - dx},${pTop.y + dy} ${pTop.x},${pTop.y + 2 * dy} ${pTop.x},${pTop.y + 2 * dy + dz} ${pTop.x - dx},${pTop.y + dy + dz}`;
        const rightPoly = `${pTop.x},${pTop.y + 2 * dy} ${pTop.x + dx},${pTop.y + dy} ${pTop.x + dx},${pTop.y + dy + dz} ${pTop.x},${pTop.y + 2 * dy + dz}`;
        return (
          <g key={key}>
            <polygon points={leftPoly} fill="#D5AE7E" stroke="#8C6239" strokeWidth="1.3" strokeLinejoin="round" />
            <polygon points={rightPoly} fill="#C29463" stroke="#8C6239" strokeWidth="1.3" strokeLinejoin="round" />
            <polygon points={topPoly} fill="#EED3A9" stroke="#8C6239" strokeWidth="1.3" strokeLinejoin="round" />
          </g>
        );
      })}

      {ask === 'topview' && (
        <g transform={`translate(${topCenter.x}, ${Math.max(24, topCenter.y - 26)})`}>
          <text x="0" y="6" textAnchor="middle" fontSize="24" aria-label="小鸟俯视">
            🐦
          </text>
        </g>
      )}

      {ask === 'frontview' && (
        <g>
          <rect x={frontMid.x - 60} y="218" width="120" height="24" rx="12" fill="#FEF3F0" stroke="#E85334" strokeWidth="1.2" />
          <text x={frontMid.x} y="234" textAnchor="middle" fontSize="11" fontWeight="700" fill="#C43C20">
            🐑 小羊从正面平视
          </text>
          <line
            x1={frontMid.x - 16}
            y1="215"
            x2={frontMid.x - 2}
            y2={frontMid.y + 12}
            stroke="#E85334"
            strokeWidth="2.5"
            markerEnd="url(#sq-sight-arrow)"
          />
        </g>
      )}

      {ask === 'leftview' && (
        <g>
          <rect x="8" y={leftMid.y - 24} width="106" height="24" rx="12" fill="#FEF3F0" stroke="#E85334" strokeWidth="1.2" />
          <text x="61" y={leftMid.y - 8} textAnchor="middle" fontSize="11" fontWeight="700" fill="#C43C20">
            🐑 小羊左侧平视
          </text>
          <line
            x1="82"
            y1={leftMid.y + 4}
            x2={leftMid.x - 10}
            y2={leftMid.y - 4}
            stroke="#E85334"
            strokeWidth="2.5"
            markerEnd="url(#sq-sight-arrow)"
          />
        </g>
      )}

      {ask === 'rightview' && (
        <g>
          <rect x="236" y={rightMid.y - 24} width="106" height="24" rx="12" fill="#FEF3F0" stroke="#E85334" strokeWidth="1.2" />
          <text x="289" y={rightMid.y - 8} textAnchor="middle" fontSize="11" fontWeight="700" fill="#C43C20">
            🐑 小羊右侧平视
          </text>
          <line
            x1="268"
            y1={rightMid.y + 4}
            x2={rightMid.x + 10}
            y2={rightMid.y - 4}
            stroke="#E85334"
            strokeWidth="2.5"
            markerEnd="url(#sq-sight-arrow)"
          />
        </g>
      )}
    </svg>
  );
};

interface TowerProjectionOption {
  id: string;
  isCorrect: boolean;
  topGrid?: boolean[][];
  bars?: number[];
}

function buildTowerOptions(heights: number[][], ask: TowerViewKind): TowerProjectionOption[] {
  const rows = heights.length;
  const cols = heights[0]?.length || 2;

  if (ask === 'topview') {
    const correctGrid = heights.map((r) => r.map((v) => v > 0));
    const sig = (g: boolean[][]) => g.map((r) => r.map((v) => (v ? '1' : '0')).join('')).join('|');
    const seen = new Set<string>([sig(correctGrid)]);
    const opts: TowerProjectionOption[] = [{ id: 'opt-0', isCorrect: true, topGrid: correctGrid }];

    const candidates: boolean[][][] = [
      // 90° clockwise rotation (common misconception!)
      Array.from({ length: cols }, (_, r) =>
        Array.from({ length: rows }, (_, c) => correctGrid[rows - 1 - c][r]),
      ),
      // Horizontal mirror
      correctGrid.map((r) => [...r].reverse()),
      // Vertical mirror
      [...correctGrid].reverse().map((r) => [...r]),
      // Toggle one cell
      correctGrid.map((r, ri) => r.map((v, ci) => (ri === 0 && ci === 0 ? !v : v))),
      correctGrid.map((r, ri) => r.map((v, ci) => (ri === rows - 1 && ci === cols - 1 ? !v : v))),
    ];
    for (const cand of candidates) {
      if (opts.length >= 4) break;
      const s = sig(cand);
      if (!seen.has(s) && cand.flat().some(Boolean)) {
        seen.add(s);
        opts.push({ id: `opt-${opts.length}`, isCorrect: false, topGrid: cand });
      }
    }
    // Deterministic stable shuffle by grid sum
    const rot = (heights.flat().reduce((a, b) => a + b, 0) + 1) % opts.length;
    return [...opts.slice(rot), ...opts.slice(0, rot)];
  }

  let correctBars: number[] = [];
  if (ask === 'frontview') {
    correctBars = Array.from({ length: cols }, (_, c) =>
      Math.max(...heights.map((r) => r[c] || 0)),
    );
  } else if (ask === 'leftview') {
    correctBars = heights.map((r) => Math.max(...r));
  } else {
    correctBars = [...heights].reverse().map((r) => Math.max(...r));
  }

  const seen = new Set<string>([correctBars.join(',')]);
  const opts: TowerProjectionOption[] = [{ id: 'opt-0', isCorrect: true, bars: correctBars }];
  const variants: number[][] = [
    [...correctBars].reverse(),
    correctBars.map((v, i) => (i === 0 ? Math.max(1, v - 1) : v + 1)),
    correctBars.map((v, i) => (i === correctBars.length - 1 ? v + 1 : Math.max(0, v - 1))),
    correctBars.map((v) => Math.max(1, v)),
    [Math.max(1, correctBars[0] || 1), Math.max(1, (correctBars[1] || 1) + 1)],
  ];
  for (const v of variants) {
    if (opts.length >= 4) break;
    const key = v.join(',');
    if (!seen.has(key) && v.every((n) => n >= 0 && n <= 4)) {
      seen.add(key);
      opts.push({ id: `opt-${opts.length}`, isCorrect: false, bars: v });
    }
  }
  const rot = (heights.flat().reduce((a, b) => a + b, 0) + 2) % opts.length;
  return [...opts.slice(rot), ...opts.slice(0, rot)];
}

/* ==================== Main Player Component ==================== */

export const StructuredQuestionPlayer: React.FC<StructuredQuestionPlayerProps> = ({
  question: baseQuestion,
  questionIndex,
  totalInPool,
  mastery,
  soundEnabled,
  autoVariationNonce = 0,
  onAttemptResult,
  onNextQuestion,
  onPrintQuestion,
  onOpenPadQuestion,
}) => {
  const variationMeta = useMemo(() => getQuestionVariationMeta(baseQuestion), [baseQuestion]);
  const [variationPanelOpen, setVariationPanelOpen] = useState(false);
  const [variationParams, setVariationParams] = useState<Record<string, VariationParamValue>>(
    () => variationMeta.defaults,
  );
  const [isVaried, setIsVaried] = useState(false);
  const [showInline3D, setShowInline3D] = useState(false);

  // Sync variation defaults when switching questions; auto-vary when entering a new practice round
  useEffect(() => {
    if (autoVariationNonce > 0 && variationMeta.supported) {
      const nextParams = randomizeQuestionVariation(baseQuestion, variationMeta.defaults);
      setVariationParams(nextParams);
      setIsVaried(true);
    } else {
      setVariationParams(variationMeta.defaults);
      setIsVaried(false);
    }
  }, [baseQuestion, baseQuestion.question_id, variationMeta.defaults, variationMeta.supported, autoVariationNonce]);

  const question = useMemo(
    () => (isVaried ? applyQuestionVariation(baseQuestion, variationParams) : baseQuestion),
    [baseQuestion, isVaried, variationParams],
  );

  // Merge any extra stage note (e.g. compareNote) into hints so it ONLY reveals when user clicks "需要小提示"
  const effectiveHints = useMemo(() => {
    const base = [...question.hint_levels];
    const st = question.initial_state || {};
    const extraNote =
      question.interaction.type === 'unit_measure' && st.compareNote
        ? String(st.compareNote).trim()
        : '';
    if (extraNote && !base.some((h) => h.includes(extraNote))) {
      return [extraNote, ...base];
    }
    return base;
  }, [question]);

  const [status, setStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [feedbackText, setFeedbackText] = useState<string>('');
  const [revealedHints, setRevealedHints] = useState<number>(0);

  // Interactive states per question type
  const [flashMode, setFlashMode] = useState(false);
  const [flashHidden, setFlashHidden] = useState(false);
  const [alignedCheck, setAlignedCheck] = useState(false);

  const [placedCount, setPlacedCount] = useState(0);
  const [leftBasket, setLeftBasket] = useState(0);
  const [rightBasket, setRightBasket] = useState(0);
  const [recordedPairs, setRecordedPairs] = useState<string[]>([]);

  const [predictionChoice, setPredictionChoice] = useState<string | null>(null);
  const [predictionAnimated, setPredictionAnimated] = useState(false);

  const [selectedCell, setSelectedCell] = useState<{ r: number; c: number } | null>(null);
  const [pathPos, setPathPos] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const [pathHistory, setPathHistory] = useState<Array<{ r: number; c: number }>>([]);

  const [selectedFilterIds, setSelectedFilterIds] = useState<string[]>([]);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [measuredUnits, setMeasuredUnits] = useState(0);

  const resetLocalStateForQuestion = (q: StructuredQuestion) => {
    const st = q.initial_state || {};
    setStatus('idle');
    setFeedbackText('');
    setRevealedHints(0);
    setFlashHidden(false);
    setAlignedCheck(false);
    setPlacedCount(0);
    setLeftBasket(Number(st.left_count ?? st.leftCount ?? st.total ?? 4));
    setRightBasket(Number(st.right_count ?? st.rightCount ?? 0));
    setRecordedPairs([]);
    setPredictionChoice(null);
    setPredictionAnimated(false);
    setSelectedCell(null);
    const startPt = (st.start as { r: number; c: number } | undefined) || { r: 2, c: 0 };
    setPathPos(startPt);
    setPathHistory([startPt]);
    setSelectedFilterIds([]);
    setSelectedOptionId(null);
    setMeasuredUnits(0);
    setShowInline3D(false);
  };

  // Reset state cleanly whenever question or varied parameters change
  useEffect(() => {
    resetLocalStateForQuestion(question);
  }, [question]);

  // 3-second flash timer for scale_compare
  useEffect(() => {
    if (question.interaction.type !== 'scale_compare' || !flashMode) {
      setFlashHidden(false);
      return;
    }
    setFlashHidden(false);
    const timer = window.setTimeout(() => setFlashHidden(true), 3000);
    return () => window.clearTimeout(timer);
  }, [question, flashMode]);

  const handleUpdateVariationParam = (key: string, value: VariationParamValue) => {
    setVariationParams((prev) => ({ ...prev, [key]: value }));
    setIsVaried(true);
    playWoodSound('rotate', soundEnabled);
  };

  const handleRandomizeVariation = () => {
    if (!variationMeta.supported) return;
    const nextParams = randomizeQuestionVariation(baseQuestion, variationParams);
    setVariationParams(nextParams);
    setIsVaried(true);
    playWoodSound('snap', soundEnabled);
  };

  const handleRestoreOriginal = () => {
    setVariationParams(variationMeta.defaults);
    setIsVaried(false);
    playWoodSound('rotate', soundEnabled);
  };

  const markResult = (ok: boolean, customMsg?: string) => {
    const usedHint = revealedHints > 0;
    if (ok) {
      setStatus('correct');
      setFeedbackText(customMsg || question.feedback.success);
      playWoodSound('success', soundEnabled);
    } else {
      setStatus('wrong');
      setFeedbackText(customMsg || question.feedback.invalid);
      playWoodSound('remove', soundEnabled);
    }
    if (
      question.interaction.type === 'tower_views' ||
      question.interaction.type === 'tower_count'
    ) {
      setShowInline3D(true);
    }
    onAttemptResult(baseQuestion, ok, usedHint);
  };

  const handleRevealNextHint = () => {
    if (revealedHints >= effectiveHints.length) return;
    setRevealedHints((v) => Math.min(effectiveHints.length, v + 1));
    playWoodSound('rotate', soundEnabled);
  };

  const handleResetInteraction = () => {
    resetLocalStateForQuestion(question);
    playWoodSound('rotate', soundEnabled);
  };

  const masteryMeta = MASTERY_STATUS_META[mastery?.status || 'not_started'];

  const towerOptions = useMemo(() => {
    if (question.interaction.type !== 'tower_views') return [];
    const heights = (question.initial_state.heights as number[][]) || [
      [2, 1],
      [1, 0],
    ];
    const ask = (question.initial_state.ask as TowerViewKind) || 'frontview';
    return buildTowerOptions(heights, ask);
  }, [question]);

  const renderInteractionStage = () => {
    const st = question.initial_state || {};
    const type = question.interaction.type;

    /* ---------------- 1. 等比例双盘比大小 / 上下长龙比长短 ---------------- */
    if (type === 'scale_compare') {
      const leftPieces = (st.leftPieces as PieceType[]) || ['cube_1u'];
      const rightPieces = (st.rightPieces as PieceType[]) || ['cube_1u', 'cube_1u'];
      const allowFlash = Boolean(st.allowFlash);
      const stacked = isStackedLengthCompare(question);
      const sharedUnitPx = stacked
        ? Math.min(
            computeSharedUnitPx(leftPieces, { maxWidthPx: 420, defaultUnitPx: 54 }),
            computeSharedUnitPx(rightPieces, { maxWidthPx: 420, defaultUnitPx: 54 }),
          )
        : Math.min(
            computeSharedUnitPx(leftPieces, { maxWidthPx: 250, defaultUnitPx: 44 }),
            computeSharedUnitPx(rightPieces, { maxWidthPx: 250, defaultUnitPx: 44 }),
          );
      const expected = String(question.success_rule.answer || 'equal');

      const choiceButtons = stacked
        ? [
            { id: 'left', label: '上排更长', sub: '上面这排更长' },
            { id: 'equal', label: '一样长', sub: '上下两排等长' },
            { id: 'right', label: '下排更长', sub: '下面这排更长' },
          ]
        : [
            { id: 'left', label: '左边更大', sub: '左边更多' },
            { id: 'equal', label: '一样大', sub: '两边相等' },
            { id: 'right', label: '右边更大', sub: '右边更多' },
          ];

      return (
        <div className="space-y-5">
          {allowFlash && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setFlashMode((v) => !v)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors ${
                  flashMode
                    ? 'bg-[#FEF3F0] border-[#F4C4B7] text-[#C43C20]'
                    : 'bg-white border-[#E6DFD3] text-[#5E4E41] hover:bg-[#FAF8F5]'
                }`}
              >
                <Timer className="w-3.5 h-3.5" />
                {flashMode ? '3 秒闪卡挑战：已开' : '开启 3 秒闪卡挑战'}
              </button>
            </div>
          )}

          {stacked ? (
            <div className="max-w-2xl mx-auto rounded-2xl bg-[#FAF6EE] border border-[#E6DCCE] p-5 sm:p-6">
              <div className="flex items-center justify-between text-xs text-[#7D6C5D] mb-4">
                <span className="font-bold text-[#5E4E41]">左端起跑线对齐 · 首尾相接比长短</span>
                {status === 'correct' && (
                  <span className="px-2 py-0.5 rounded-md bg-[#EDF5F1] text-[#235341] font-bold">
                    {expected === 'left'
                      ? '上排 > 下排'
                      : expected === 'right'
                      ? '下排 > 上排'
                      : '上排 = 下排'}
                  </span>
                )}
              </div>

              <div className="overflow-x-auto pb-1">
                <div className="inline-flex flex-col gap-5 min-w-full">
                  <div className="relative pl-12">
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 text-xs font-bold text-[#6B5B4E]">
                      上排
                    </span>
                    <div className="border-l-[3px] border-[#2D2118] py-2 min-h-[68px] flex items-center">
                      {flashHidden && status === 'idle' ? (
                        <div className="flex items-center gap-2 text-[#8A7968] pl-3">
                          <EyeOff className="w-5 h-5" />
                          <span className="text-xs">3 秒到啦，凭刚才印象选吧</span>
                        </div>
                      ) : (
                        <div className="inline-flex items-end gap-0">
                          {leftPieces.map((pt, i) => (
                            <ProportionalBlock
                              key={`t-${i}`}
                              type={pt}
                              unitPx={sharedUnitPx}
                              flush
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="relative pl-12">
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 text-xs font-bold text-[#6B5B4E]">
                      下排
                    </span>
                    <div className="border-l-[3px] border-[#2D2118] py-2 min-h-[68px] flex items-center">
                      {flashHidden && status === 'idle' ? (
                        <div className="flex items-center gap-2 text-[#8A7968] pl-3">
                          <EyeOff className="w-5 h-5" />
                          <span className="text-xs">3 秒到啦，凭刚才印象选吧</span>
                        </div>
                      ) : (
                        <div className="inline-flex items-end gap-0">
                          {rightPieces.map((pt, i) => (
                            <ProportionalBlock
                              key={`b-${i}`}
                              type={pt}
                              unitPx={sharedUnitPx}
                              flush
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-2 pl-12 text-[11px] font-semibold text-[#C43C20]">
                ▲ 起跑对齐线
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-4 max-w-3xl mx-auto">
              <div className="rounded-2xl bg-[#FAF6EE] border border-[#E6DCCE] p-5 min-h-[152px] flex flex-col items-center justify-between gap-3">
                <span className="text-xs font-bold text-[#6B5B4E]">左边盘子</span>
                {flashHidden && status === 'idle' ? (
                  <div className="flex flex-col items-center gap-1 text-[#8A7968] py-4">
                    <EyeOff className="w-6 h-6" />
                    <span className="text-xs">3 秒到啦，凭刚才印象选吧</span>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-end justify-center gap-3 py-2">
                    {leftPieces.map((pt, i) => (
                      <ProportionalBlock key={`l-${i}`} type={pt} unitPx={sharedUnitPx} />
                    ))}
                  </div>
                )}
                <span className="text-[11px] text-[#8A7968]">真实比例展示</span>
              </div>

              <div className="mx-auto w-11 h-11 rounded-2xl bg-white border border-[#E6DFD3] flex items-center justify-center text-base font-extrabold text-[#6B5B4E]">
                {status === 'correct'
                  ? expected === 'left'
                    ? '>'
                    : expected === 'right'
                    ? '<'
                    : '='
                  : '?'}
              </div>

              <div className="rounded-2xl bg-[#FAF6EE] border border-[#E6DCCE] p-5 min-h-[152px] flex flex-col items-center justify-between gap-3">
                <span className="text-xs font-bold text-[#6B5B4E]">右边盘子</span>
                {flashHidden && status === 'idle' ? (
                  <div className="flex flex-col items-center gap-1 text-[#8A7968] py-4">
                    <EyeOff className="w-6 h-6" />
                    <span className="text-xs">3 秒到啦，凭刚才印象选吧</span>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-end justify-center gap-3 py-2">
                    {rightPieces.map((pt, i) => (
                      <ProportionalBlock key={`r-${i}`} type={pt} unitPx={sharedUnitPx} />
                    ))}
                  </div>
                )}
                <span className="text-[11px] text-[#8A7968]">真实比例展示</span>
              </div>
            </div>
          )}

          {flashHidden && status === 'idle' && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setFlashHidden(false)}
                className="text-xs font-semibold text-[#E85334] inline-flex items-center gap-1 hover:underline"
              >
                <Eye className="w-3.5 h-3.5" />
                再瞄一眼
              </button>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto">
            {choiceButtons.map((btn) => {
              const active = selectedOptionId === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => {
                    setSelectedOptionId(btn.id);
                    markResult(btn.id === expected);
                  }}
                  className={`min-h-[56px] px-3 py-2.5 rounded-2xl border font-bold transition-all ${
                    active && status === 'correct'
                      ? 'bg-[#EDF5F1] border-[#2F6B55] text-[#235341]'
                      : active && status === 'wrong'
                      ? 'bg-[#FEF3F0] border-[#E85334] text-[#C43C20]'
                      : 'bg-white border-[#E2D8C8] hover:border-[#2D2118] text-[#2D2118]'
                  }`}
                >
                  <div className="text-sm">{btn.label}</div>
                  <div className="text-[11px] font-normal text-[#8A7968]">{btn.sub}</div>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    /* ---------------- 2. 皮亚杰数量守恒 (Screenshot 1 Wide Spacing Contrast Fix + Align Animation) ---------------- */
    if (type === 'conservation_compare') {
      const topCount = Number(st.topCount ?? 4);
      const bottomCount = Number(st.bottomCount ?? 4);
      const expected = String(question.success_rule.answer || 'same');

      return (
        <div className="space-y-5 max-w-2xl mx-auto">
          <div className="rounded-2xl bg-[#FAF6EE] border border-[#E6DCCE] p-5 sm:p-6 space-y-5">
            {/* Top Row: Tightly clustered together */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#6B5B4E]">
                <span className="font-bold text-[#2D2118]">上排积木（排得紧紧的）</span>
                {alignedCheck && (
                  <span className="font-mono font-bold text-[#2F6B55]">共 {topCount} 块</span>
                )}
              </div>
              <div className="rounded-xl bg-white border border-[#EAE2D6] px-4 py-4 flex items-center justify-center">
                <div
                  className={`flex items-center transition-all duration-500 ${
                    alignedCheck ? 'gap-5 sm:gap-8' : 'gap-1'
                  }`}
                >
                  {Array.from({ length: topCount }).map((_, i) => (
                    <div key={`top-${i}`} className="flex flex-col items-center">
                      <WoodUnitCube size={40} highlight={alignedCheck} />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Visual 1-to-1 Alignment Guide when verified */}
            {alignedCheck && (
              <div className="flex items-center justify-center text-xs font-semibold text-[#2F6B55] gap-2">
                <span>上下一一对齐啦：上排 {topCount} 块 vs 下排 {bottomCount} 块</span>
              </div>
            )}

            {/* Bottom Row: Dramatically spread wide across full container width! */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#6B5B4E]">
                <span className="font-bold text-[#2D2118]">
                  {alignedCheck ? '下排积木（对齐验证中）' : '下排积木（步子拉得很宽）'}
                </span>
                {alignedCheck && (
                  <span className="font-mono font-bold text-[#2F6B55]">共 {bottomCount} 块</span>
                )}
              </div>
              <div className="rounded-xl bg-white border border-[#EAE2D6] px-4 sm:px-6 py-4 flex items-center justify-center">
                <div
                  className={`flex items-center transition-all duration-500 ${
                    alignedCheck
                      ? 'justify-center gap-5 sm:gap-8'
                      : 'w-full justify-between'
                  }`}
                >
                  {Array.from({ length: bottomCount }).map((_, i) => (
                    <div key={`bot-${i}`} className="flex flex-col items-center">
                      <WoodUnitCube size={40} highlight={alignedCheck} />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {status !== 'idle' && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAlignedCheck((v) => !v);
                    playWoodSound('snap', soundEnabled);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#EDF5F1] hover:bg-[#DFEDE6] border border-[#C5DDD2] text-xs font-bold text-[#235341] inline-flex items-center gap-1.5 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {alignedCheck ? '恢复拉宽队形' : '点我把下排对齐验证一下'}
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto">
            {[
              { id: 'top', label: '上排更多' },
              { id: 'same', label: '一样多' },
              { id: 'bottom', label: '下排更多' },
            ].map((opt) => {
              const active = selectedOptionId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setSelectedOptionId(opt.id);
                    const ok = opt.id === expected;
                    if (ok) setAlignedCheck(true);
                    markResult(ok);
                  }}
                  className={`min-h-[52px] px-3 py-3 rounded-2xl border text-sm font-bold transition-all ${
                    active && status === 'correct'
                      ? 'bg-[#EDF5F1] border-[#2F6B55] text-[#235341]'
                      : active && status === 'wrong'
                      ? 'bg-[#FEF3F0] border-[#E85334] text-[#C43C20]'
                      : 'bg-white border-[#E2D8C8] hover:border-[#2D2118] text-[#2D2118]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    /* ---------------- 3. 按数放入积木 (drag_count) ---------------- */
    if (type === 'drag_count') {
      const targetCount = Number(st.targetCount ?? question.success_rule.answer ?? 3);
      const maxCount = Number(st.maxCount ?? Math.max(8, targetCount + 3));
      const displayMode = String(st.displayMode || 'blocks');

      return (
        <div className="space-y-5 max-w-xl mx-auto">
          {/* Target Reference Card */}
          <div className="rounded-2xl bg-[#FAF6EE] border border-[#E6DCCE] p-4 flex flex-col items-center gap-2.5">
            <span className="text-xs font-bold text-[#6B5B4E]">
              {displayMode === 'blocks'
                ? '小羊的目标示例'
                : displayMode === 'dots_only' || displayMode === 'dots'
                ? '点阵数量卡片'
                : displayMode === 'number'
                ? '目标数字卡片'
                : '目标数量卡片'}
            </span>
            {displayMode === 'blocks' && (
              <div className="flex items-center gap-3">
                {Array.from({ length: targetCount }).map((_, i) => (
                  <WoodUnitCube key={i} size={42} />
                ))}
              </div>
            )}
            {displayMode === 'number' && (
              <div className="px-6 py-2 rounded-xl bg-white border border-[#EAE2D6]">
                <span className="text-4xl font-extrabold font-mono text-[#E85334]">
                  {targetCount}
                </span>
              </div>
            )}
            {displayMode === 'number_and_dots' && (
              <div className="flex items-center gap-5">
                <span className="text-4xl font-extrabold font-mono text-[#E85334]">
                  {targetCount}
                </span>
                <div className="flex items-center gap-2 flex-wrap justify-center">
                  {Array.from({ length: targetCount }).map((_, i) => (
                    <span key={i} className="w-4 h-4 rounded-full bg-[#2D2118]" />
                  ))}
                </div>
              </div>
            )}
            {(displayMode === 'dots_only' || displayMode === 'dots') && (
              <div className="space-y-2 p-3 rounded-xl bg-white border border-[#EAE2D6]">
                <div className="flex items-center gap-2.5">
                  {Array.from({ length: Math.min(5, targetCount) }).map((_, i) => (
                    <span key={`r1-${i}`} className="w-5 h-5 rounded-full bg-[#E85334]" />
                  ))}
                </div>
                {targetCount > 5 && (
                  <div className="flex items-center gap-2.5">
                    {Array.from({ length: targetCount - 5 }).map((_, i) => (
                      <span key={`r2-${i}`} className="w-5 h-5 rounded-full bg-[#2F6B55]" />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Child's Wooden Tray */}
          <div className="rounded-2xl bg-white border-2 border-dashed border-[#D9CBB6] p-5 min-h-[124px] flex flex-col items-center justify-center gap-3">
            <div className="text-xs font-semibold text-[#6B5B4E]">
              你的原木托盘 · 已放 <span className="font-mono font-bold text-[#2D2118]">{placedCount}</span> 块
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 min-h-[46px]">
              {placedCount === 0 ? (
                <span className="text-xs text-[#9C8B7A]">点下方按钮，一块一块放进积木吧</span>
              ) : (
                Array.from({ length: placedCount }).map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    title="点击拿走这一块"
                    onClick={() => {
                      setPlacedCount((c) => Math.max(0, c - 1));
                      playWoodSound('remove', soundEnabled);
                    }}
                    className="hover:scale-95 transition-transform"
                  >
                    <WoodUnitCube size={42} highlight={status === 'correct'} />
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={placedCount >= maxCount}
              onClick={() => {
                setPlacedCount((c) => Math.min(maxCount, c + 1));
                setStatus('idle');
                playWoodSound('snap', soundEnabled);
              }}
              className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#2D2118] hover:bg-[#1E1610] disabled:opacity-40 text-white text-sm font-bold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              放入 1 块积木
            </button>
            <button
              type="button"
              disabled={placedCount <= 0}
              onClick={() => {
                setPlacedCount((c) => Math.max(0, c - 1));
                setStatus('idle');
                playWoodSound('remove', soundEnabled);
              }}
              className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-white hover:bg-[#FAF8F5] disabled:opacity-40 border border-[#E2D8C8] text-[#5E4E41] text-sm font-semibold inline-flex items-center gap-1.5"
            >
              <Minus className="w-4 h-4" />
              拿走 1 块
            </button>
            <button
              type="button"
              onClick={() => markResult(placedCount === targetCount)}
              className="min-h-[48px] px-6 py-2.5 rounded-2xl bg-[#E85334] hover:bg-[#D14225] text-white text-sm font-bold inline-flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              检查一下
            </button>
          </div>
        </div>
      );
    }

    /* ---------------- 4. 双篮分合与多解法记录 (basket_decompose) ---------------- */
    if (type === 'basket_decompose') {
      const total = Number(st.total ?? 5);
      const minPerBasket = Number(
        st.min_per_basket ?? question.success_rule.min_per_basket ?? 1,
      );
      const requiredCount = Number(question.success_rule.required_solution_count ?? 2);

      const handleRecordPair = () => {
        if (leftBasket < minPerBasket || rightBasket < minPerBasket) {
          setStatus('wrong');
          setFeedbackText(
            question.feedback.invalid || `每个篮子至少要放 ${minPerBasket} 块哦！`,
          );
          playWoodSound('remove', soundEnabled);
          return;
        }
        const pairKey = `${leftBasket}+${rightBasket}`;
        if (recordedPairs.includes(pairKey)) {
          setStatus('wrong');
          setFeedbackText(`「左 ${leftBasket} 块、右 ${rightBasket} 块」已经记过啦，再移一移试试新分法！`);
          playWoodSound('remove', soundEnabled);
          return;
        }
        const next = [...recordedPairs, pairKey];
        setRecordedPairs(next);
        playWoodSound('snap', soundEnabled);
        if (next.length >= requiredCount) {
          markResult(true);
        } else {
          setStatus('idle');
          setFeedbackText(
            question.feedback.incomplete ||
              `真棒！已发现第 ${next.length}/${requiredCount} 种分法，继续移动找下一种吧！`,
          );
        }
      };

      return (
        <div className="space-y-5 max-w-2xl mx-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#FAF6EE] border border-[#E6DCCE] p-4 flex flex-col items-center gap-3 min-h-[146px]">
              <div className="w-full flex items-center justify-between text-xs">
                <span className="font-bold text-[#2D2118]">左边篮子</span>
                <span className="font-mono font-bold text-[#E85334]">{leftBasket} 块</span>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 flex-1">
                {Array.from({ length: leftBasket }).map((_, i) => (
                  <WoodUnitCube key={`lb-${i}`} size={38} />
                ))}
                {leftBasket === 0 && <span className="text-xs text-[#9C8B7A]">空篮子</span>}
              </div>
            </div>

            <div className="rounded-2xl bg-[#FAF6EE] border border-[#E6DCCE] p-4 flex flex-col items-center gap-3 min-h-[146px]">
              <div className="w-full flex items-center justify-between text-xs">
                <span className="font-bold text-[#2D2118]">右边篮子</span>
                <span className="font-mono font-bold text-[#2F6B55]">{rightBasket} 块</span>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 flex-1">
                {Array.from({ length: rightBasket }).map((_, i) => (
                  <WoodUnitCube key={`rb-${i}`} size={38} />
                ))}
                {rightBasket === 0 && <span className="text-xs text-[#9C8B7A]">空篮子</span>}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={rightBasket <= 0}
              onClick={() => {
                setRightBasket((r) => r - 1);
                setLeftBasket((l) => l + 1);
                playWoodSound('snap', soundEnabled);
              }}
              className="min-h-[46px] px-4 py-2 rounded-2xl bg-white hover:bg-[#FAF8F5] disabled:opacity-40 border border-[#E2D8C8] text-xs sm:text-sm font-bold text-[#2D2118] inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              移 1 块到左篮
            </button>
            <button
              type="button"
              disabled={leftBasket <= 0}
              onClick={() => {
                setLeftBasket((l) => l - 1);
                setRightBasket((r) => r + 1);
                playWoodSound('snap', soundEnabled);
              }}
              className="min-h-[46px] px-4 py-2 rounded-2xl bg-white hover:bg-[#FAF8F5] disabled:opacity-40 border border-[#E2D8C8] text-xs sm:text-sm font-bold text-[#2D2118] inline-flex items-center gap-1.5"
            >
              移 1 块到右篮
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRecordPair}
              className="min-h-[46px] px-5 py-2 rounded-2xl bg-[#E85334] hover:bg-[#D14225] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              记下这种分法 ({recordedPairs.length}/{requiredCount})
            </button>
          </div>

          {/* Solution Record Shelf */}
          <div className="rounded-xl bg-white border border-[#EAE2D6] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#6B5B4E]">
              总数保持 {total} 块 · 已发现分法：
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {recordedPairs.length === 0 ? (
                <span className="text-[#9C8B7A]">移动积木后点「记下这种分法」</span>
              ) : (
                recordedPairs.map((p) => {
                  const [l, r] = p.split('+');
                  return (
                    <span
                      key={p}
                      className="px-2.5 py-1 rounded-lg bg-[#EDF5F1] text-[#235341] font-mono font-bold"
                    >
                      左 {l} · 右 {r}
                    </span>
                  );
                })
              )}
            </div>
          </div>
        </div>
      );
    }

    /* ---------------- 5. 补齐缺失积木 (missing_part) ---------------- */
    if (type === 'missing_part') {
      const startCount = Number(st.startCount ?? 3);
      const targetCount = Number(st.targetCount ?? 5);
      const needAdd = Number(question.success_rule.answer ?? targetCount - startCount);
      const currentTotal = startCount + placedCount;

      return (
        <div className="space-y-5 max-w-xl mx-auto">
          <div className="rounded-2xl bg-[#FAF6EE] border border-[#E6DCCE] p-5 space-y-3">
            <div className="flex items-center justify-between text-xs text-[#6B5B4E]">
              <span>原有 {startCount} 块 + 新添 {placedCount} 块</span>
              <span className="font-mono font-bold text-[#2D2118]">
                目标一共 {targetCount} 块
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 py-3 bg-white rounded-xl border border-[#EAE2D6] px-4">
              {Array.from({ length: Math.max(targetCount, currentTotal) }).map((_, idx) => {
                if (idx < startCount) {
                  return <WoodUnitCube key={`s-${idx}`} size={44} />;
                }
                if (idx < currentTotal) {
                  return <WoodUnitCube key={`a-${idx}`} size={44} highlight />;
                }
                return <WoodUnitCube key={`e-${idx}`} size={44} dashed />;
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={currentTotal >= targetCount + 2}
              onClick={() => {
                setPlacedCount((c) => c + 1);
                setStatus('idle');
                playWoodSound('snap', soundEnabled);
              }}
              className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#2D2118] hover:bg-[#1E1610] disabled:opacity-40 text-white text-sm font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              放 1 块积木
            </button>
            <button
              type="button"
              disabled={placedCount <= 0}
              onClick={() => {
                setPlacedCount((c) => Math.max(0, c - 1));
                setStatus('idle');
                playWoodSound('remove', soundEnabled);
              }}
              className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-white hover:bg-[#FAF8F5] disabled:opacity-40 border border-[#E2D8C8] text-[#5E4E41] text-sm font-semibold inline-flex items-center gap-1.5"
            >
              <Minus className="w-4 h-4" />
              拿走 1 块
            </button>
            <button
              type="button"
              onClick={() => markResult(placedCount === needAdd)}
              className="min-h-[48px] px-6 py-2.5 rounded-2xl bg-[#E85334] hover:bg-[#D14225] text-white text-sm font-bold inline-flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              放好啦，检查
            </button>
          </div>
        </div>
      );
    }

    /* ---------------- 6. 移多补少平衡 (balance_equalize) ---------------- */
    if (type === 'balance_equalize') {
      const diff = rightBasket - leftBasket;
      const tiltDeg = Math.max(-10, Math.min(10, diff * 2.5));

      return (
        <div className="space-y-5 max-w-2xl mx-auto">
          <div className="rounded-2xl bg-[#FAF6EE] border border-[#E6DCCE] p-5 space-y-4">
            <div className="text-center text-xs font-semibold text-[#6B5B4E]">
              {diff === 0
                ? '✨ 天平完全水平啦！两边一样多！'
                : diff > 0
                ? '右边更重一些，往左边搬一点吧'
                : '左边更重一些，往右边搬一点吧'}
            </div>

            <div
              className="grid grid-cols-2 gap-4 transition-transform duration-300"
              style={{ transform: `rotate(${tiltDeg}deg)` }}
            >
              <div className="rounded-xl bg-white border border-[#E2D8C8] p-4 flex flex-col items-center gap-2 min-h-[120px]">
                <span className="text-xs font-bold text-[#2D2118]">左篮 · {leftBasket} 块</span>
                <div className="flex flex-wrap justify-center gap-2">
                  {Array.from({ length: leftBasket }).map((_, i) => (
                    <WoodUnitCube key={`eql-${i}`} size={34} highlight={diff === 0} />
                  ))}
                </div>
              </div>
              <div className="rounded-xl bg-white border border-[#E2D8C8] p-4 flex flex-col items-center gap-2 min-h-[120px]">
                <span className="text-xs font-bold text-[#2D2118]">右篮 · {rightBasket} 块</span>
                <div className="flex flex-wrap justify-center gap-2">
                  {Array.from({ length: rightBasket }).map((_, i) => (
                    <WoodUnitCube key={`eqr-${i}`} size={34} highlight={diff === 0} />
                  ))}
                </div>
              </div>
            </div>
            <div className="mx-auto w-0 h-0 border-l-[14px] border-l-transparent border-r-[14px] border-r-transparent border-b-[16px] border-b-[#AE804D]" />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={rightBasket <= 0}
              onClick={() => {
                setRightBasket((r) => r - 1);
                setLeftBasket((l) => l + 1);
                setStatus('idle');
                playWoodSound('snap', soundEnabled);
              }}
              className="min-h-[48px] px-4 py-2 rounded-2xl bg-white hover:bg-[#FAF8F5] disabled:opacity-40 border border-[#E2D8C8] text-sm font-bold text-[#2D2118] inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              从右搬 1 块到左
            </button>
            <button
              type="button"
              disabled={leftBasket <= 0}
              onClick={() => {
                setLeftBasket((l) => l - 1);
                setRightBasket((r) => r + 1);
                setStatus('idle');
                playWoodSound('snap', soundEnabled);
              }}
              className="min-h-[48px] px-4 py-2 rounded-2xl bg-white hover:bg-[#FAF8F5] disabled:opacity-40 border border-[#E2D8C8] text-sm font-bold text-[#2D2118] inline-flex items-center gap-1.5"
            >
              从左搬 1 块到右
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => markResult(leftBasket === rightBasket)}
              className="min-h-[48px] px-6 py-2 rounded-2xl bg-[#E85334] hover:bg-[#D14225] text-white text-sm font-bold inline-flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              一样多啦！
            </button>
          </div>
        </div>
      );
    }

    /* ---------------- 7. 先猜再操作验证 (predict_change) ---------------- */
    if (type === 'predict_change') {
      const baseLeft = Number(st.leftCount ?? 5);
      const baseRight = Number(st.rightCount ?? 4);
      const deltaSide = String(st.deltaSide || 'right');
      const deltaAmount = Number(st.deltaAmount ?? 2);
      const rawExpected = String(question.success_rule.answer || 'right');
      const expected = rawExpected === 'same' ? 'equal' : rawExpected;

      const shownLeft = Math.max(
        0,
        baseLeft + (predictionAnimated && deltaSide === 'left' ? deltaAmount : 0),
      );
      const shownRight = Math.max(
        0,
        baseRight + (predictionAnimated && deltaSide === 'right' ? deltaAmount : 0),
      );
      const deltaTag = deltaAmount >= 0 ? `即将 +${deltaAmount} 块` : `即将拿走 ${Math.abs(deltaAmount)} 块`;

      return (
        <div className="space-y-5 max-w-2xl mx-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#FAF6EE] border border-[#E6DCCE] p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#2D2118]">
                  左边篮子 {!predictionAnimated && deltaSide === 'left' ? `（${deltaTag}）` : ''}
                </span>
                <span className="font-mono font-bold text-[#2D2118]">{shownLeft} 块</span>
              </div>
              <div className="flex flex-wrap gap-2 justify-center py-2">
                {Array.from({ length: shownLeft }).map((_, i) => (
                  <WoodUnitCube
                    key={`pl-${i}`}
                    size={36}
                    highlight={
                      (deltaSide === 'left' && deltaAmount > 0 && i >= baseLeft) ||
                      (!predictionAnimated &&
                        deltaSide === 'left' &&
                        deltaAmount < 0 &&
                        i >= baseLeft + deltaAmount)
                    }
                  />
                ))}
                {!predictionAnimated &&
                  deltaSide === 'left' &&
                  deltaAmount > 0 &&
                  Array.from({ length: deltaAmount }).map((_, i) => (
                    <WoodUnitCube key={`pdl-${i}`} size={36} dashed />
                  ))}
              </div>
            </div>

            <div className="rounded-2xl bg-[#FAF6EE] border border-[#E6DCCE] p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#2D2118]">
                  右边篮子 {!predictionAnimated && deltaSide === 'right' ? `（${deltaTag}）` : ''}
                </span>
                <span className="font-mono font-bold text-[#E85334]">{shownRight} 块</span>
              </div>
              <div className="flex flex-wrap gap-2 justify-center py-2">
                {Array.from({ length: shownRight }).map((_, i) => (
                  <WoodUnitCube
                    key={`pr-${i}`}
                    size={36}
                    highlight={
                      (deltaSide === 'right' && deltaAmount > 0 && i >= baseRight) ||
                      (!predictionAnimated &&
                        deltaSide === 'right' &&
                        deltaAmount < 0 &&
                        i >= baseRight + deltaAmount)
                    }
                  />
                ))}
                {!predictionAnimated &&
                  deltaSide === 'right' &&
                  deltaAmount > 0 &&
                  Array.from({ length: deltaAmount }).map((_, i) => (
                    <WoodUnitCube key={`pd-${i}`} size={36} dashed />
                  ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto">
            {[
              { id: 'left', label: '左边会更多' },
              { id: 'equal', label: '两边一样多' },
              { id: 'right', label: '右边会更多' },
            ].map((opt) => {
              const active = predictionChoice === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setPredictionChoice(opt.id);
                    setPredictionAnimated(true);
                    markResult(opt.id === expected);
                  }}
                  className={`min-h-[52px] px-3 py-3 rounded-2xl border text-sm font-bold transition-all ${
                    active && status === 'correct'
                      ? 'bg-[#EDF5F1] border-[#2F6B55] text-[#235341]'
                      : active && status === 'wrong'
                      ? 'bg-[#FEF3F0] border-[#E85334] text-[#C43C20]'
                      : 'bg-white border-[#E2D8C8] hover:border-[#2D2118] text-[#2D2118]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    /* ---------------- 8. 网格方位放积木 (grid_position) ---------------- */
    if (type === 'grid_position') {
      const rows = Number(st.rows ?? 3);
      const cols = Number(st.cols ?? 3);
      const ref = (st.reference as { r: number; c: number; label: string; emoji: string }) || {
        r: 1,
        c: 1,
        label: '参照物',
        emoji: '📦',
      };
      const targetRow = Number(question.success_rule.row ?? 0);
      const targetCol = Number(question.success_rule.col ?? 1);

      return (
        <div className="space-y-4 max-w-md mx-auto">
          <div
            className="grid gap-2.5 p-4 rounded-2xl bg-[#F4EDE1] border border-[#DFD2BE]"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: rows * cols }).map((_, idx) => {
              const r = Math.floor(idx / cols);
              const c = idx % cols;
              const isRef = r === ref.r && c === ref.c;
              const isPicked = selectedCell?.r === r && selectedCell?.c === c;
              const isGoal = r === targetRow && c === targetCol;
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  disabled={isRef}
                  onClick={() => {
                    setSelectedCell({ r, c });
                    markResult(isGoal);
                  }}
                  className={`aspect-square rounded-2xl border-2 flex flex-col items-center justify-center gap-1 transition-all ${
                    isRef
                      ? 'bg-[#FAF6EE] border-[#C9B79D] cursor-default'
                      : isPicked && status === 'correct'
                      ? 'bg-[#EDF5F1] border-[#2F6B55]'
                      : isPicked && status === 'wrong'
                      ? 'bg-[#FEF3F0] border-[#E85334]'
                      : 'bg-white border-[#E5DAC8] hover:border-[#E85334] cursor-pointer'
                  }`}
                >
                  {isRef ? (
                    <>
                      <span className="text-2xl">{ref.emoji}</span>
                      <span className="text-[11px] font-bold text-[#5E4E41]">{ref.label}</span>
                    </>
                  ) : isPicked ? (
                    <WoodUnitCube size={40} highlight={status === 'correct'} />
                  ) : (
                    <span className="text-[11px] text-[#B8A895]">点这里</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    /* ---------------- 9. 路径规划 (path_navigation) ---------------- */
    if (type === 'path_navigation') {
      const rows = Number(st.rows ?? 3);
      const cols = Number(st.cols ?? 4);
      const goal = (st.goal as { r: number; c: number }) || { r: 0, c: 3 };
      const obstacles = (st.obstacles as Array<{ r: number; c: number }>) || [];

      const tryMove = (dr: number, dc: number) => {
        if (status === 'correct') return;
        const nr = pathPos.r + dr;
        const nc = pathPos.c + dc;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) {
          setFeedbackText('前面是草地围栏走不出去了，换个方向吧！');
          playWoodSound('remove', soundEnabled);
          return;
        }
        if (obstacles.some((o) => o.r === nr && o.c === nc)) {
          setFeedbackText('哎呀，前面是大水坑不能踩，绕开它走吧！');
          playWoodSound('remove', soundEnabled);
          return;
        }
        const nextPos = { r: nr, c: nc };
        setPathPos(nextPos);
        setPathHistory((h) => [...h, nextPos]);
        setFeedbackText('');
        playWoodSound('snap', soundEnabled);
        if (nr === goal.r && nc === goal.c) {
          markResult(true);
        }
      };

      const handleUndoStep = () => {
        if (pathHistory.length <= 1 || status === 'correct') return;
        const nextHist = pathHistory.slice(0, -1);
        setPathHistory(nextHist);
        setPathPos(nextHist[nextHist.length - 1]);
        playWoodSound('rotate', soundEnabled);
      };

      return (
        <div className="space-y-4 max-w-lg mx-auto">
          <div
            className="grid gap-2 p-3.5 rounded-2xl bg-[#F4EDE1] border border-[#DFD2BE]"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: rows * cols }).map((_, idx) => {
              const r = Math.floor(idx / cols);
              const c = idx % cols;
              const isSheep = pathPos.r === r && pathPos.c === c;
              const isGoal = goal.r === r && goal.c === c;
              const isObs = obstacles.some((o) => o.r === r && o.c === c);
              const visited = pathHistory.some((h) => h.r === r && h.c === c);
              return (
                <div
                  key={`${r}-${c}`}
                  className={`aspect-square rounded-xl border flex flex-col items-center justify-center text-xs font-bold ${
                    isObs
                      ? 'bg-[#DDEBF4] border-[#9EC3DC] text-[#2D5E7E]'
                      : isSheep
                      ? 'bg-[#FEF3F0] border-[#E85334] text-[#C43C20]'
                      : isGoal
                      ? 'bg-[#EDF5F1] border-[#2F6B55] text-[#235341]'
                      : visited
                      ? 'bg-[#F8EFE2] border-[#DCC8A8] text-[#8A7968]'
                      : 'bg-white border-[#E5DAC8] text-[#B8A895]'
                  }`}
                >
                  {isSheep ? (
                    <span className="text-2xl">🐑</span>
                  ) : isGoal ? (
                    <span className="text-2xl">🏠</span>
                  ) : isObs ? (
                    <>
                      <span className="text-lg">💧</span>
                      <span className="text-[10px]">水坑</span>
                    </>
                  ) : visited ? (
                    <span>·</span>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              aria-label="向上走"
              onClick={() => tryMove(-1, 0)}
              className="w-12 h-12 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#D8CBB8] flex items-center justify-center text-[#2D2118]"
            >
              <ArrowUp className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="向左走"
                onClick={() => tryMove(0, -1)}
                className="w-12 h-12 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#D8CBB8] flex items-center justify-center text-[#2D2118]"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="向下走"
                onClick={() => tryMove(1, 0)}
                className="w-12 h-12 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#D8CBB8] flex items-center justify-center text-[#2D2118]"
              >
                <ArrowDown className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="向右走"
                onClick={() => tryMove(0, 1)}
                className="w-12 h-12 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#D8CBB8] flex items-center justify-center text-[#2D2118]"
              >
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
            <button
              type="button"
              disabled={pathHistory.length <= 1}
              onClick={handleUndoStep}
              className="mt-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#6B5B4E] hover:bg-[#F3ECE0] disabled:opacity-40 inline-flex items-center gap-1"
            >
              <Undo2 className="w-3.5 h-3.5" />
              退回一步
            </button>
          </div>
        </div>
      );
    }

    /* ---------------- 10. 多视角三视图 + 3D 核对器 (tower_views) ---------------- */
    if (type === 'tower_views') {
      const heights = (st.heights as number[][]) || [
        [2, 1],
        [1, 0],
      ];
      const ask = (st.ask as TowerViewKind) || 'frontview';

      return (
        <div className="space-y-5 max-w-2xl mx-auto">
          {status !== 'idle' && showInline3D ? (
            <Tower3DVerifier
              heights={heights}
              targetView={ask}
              onClose={() => setShowInline3D(false)}
            />
          ) : (
            <div className="relative rounded-2xl bg-[#FAF6EE] border border-[#E6DCCE] p-4">
              {status !== 'idle' && (
                <button
                  type="button"
                  onClick={() => setShowInline3D(true)}
                  className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-white hover:bg-[#FAF8F5] border border-[#DFD5C5] text-[11px] font-bold text-[#2D2118] inline-flex items-center gap-1 shadow-xs"
                >
                  <Box className="w-3 h-3 text-[#E85334]" />
                  3D 立体旋转
                </button>
              )}
              <IsometricTowerSvg heights={heights} ask={ask} />
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {towerOptions.map((opt, idx) => {
              const active = selectedOptionId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setSelectedOptionId(opt.id);
                    markResult(opt.isCorrect);
                  }}
                  className={`p-3 rounded-2xl border flex flex-col items-center justify-between gap-2 min-h-[118px] transition-all ${
                    active && status === 'correct'
                      ? 'bg-[#EDF5F1] border-[#2F6B55]'
                      : active && status === 'wrong'
                      ? 'bg-[#FEF3F0] border-[#E85334]'
                      : 'bg-white border-[#E2D8C8] hover:border-[#2D2118]'
                  }`}
                >
                  <span className="text-[11px] font-bold text-[#8A7968]">
                    {String.fromCharCode(65 + idx)}
                  </span>

                  {opt.topGrid ? (
                    <div className="flex flex-col items-center gap-1">
                      <div
                        className="grid gap-1 p-1.5 rounded-lg bg-[#F5EFE6]"
                        style={{
                          gridTemplateColumns: `repeat(${opt.topGrid[0]?.length || 2}, 22px)`,
                        }}
                      >
                        {opt.topGrid.flatMap((row, ri) =>
                          row.map((filled, ci) => (
                            <div
                              key={`${ri}-${ci}`}
                              className={`w-[22px] h-[22px] rounded-sm border ${
                                filled
                                  ? 'bg-[#ECD2A4] border-[#B58D59]'
                                  : 'bg-white/70 border-dashed border-[#D8CBB8]'
                              }`}
                            />
                          )),
                        )}
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[#E85334]" title="珊瑚红前缘" />
                    </div>
                  ) : (
                    <div className="flex items-end gap-1.5 h-[68px] pt-2">
                      {(opt.bars || []).map((h, bi) => (
                        <div key={bi} className="flex flex-col-reverse gap-0.5 items-center">
                          {h === 0 ? (
                            <div className="w-5 h-1 rounded-full bg-[#E5DAC8]" />
                          ) : (
                            Array.from({ length: h }).map((_, zi) => (
                              <div
                                key={zi}
                                className="w-5 h-5 rounded-sm bg-[#ECD2A4] border border-[#B58D59]"
                              />
                            ))
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    /* ---------------- 11. 立体拆解数块 (tower_count) ---------------- */
    if (type === 'tower_count') {
      const heights = (st.heights as number[][]) || [
        [2, 1],
        [1, 0],
      ];
      const choices = (st.choices as number[]) || [3, 4, 5, 6];
      const expected = Number(question.success_rule.answer ?? 4);

      return (
        <div className="space-y-5 max-w-xl mx-auto">
          {status !== 'idle' && showInline3D ? (
            <Tower3DVerifier
              heights={heights}
              targetView="frontview"
              onClose={() => setShowInline3D(false)}
            />
          ) : (
            <div className="relative rounded-2xl bg-[#FAF6EE] border border-[#E6DCCE] p-4">
              {status !== 'idle' && (
                <button
                  type="button"
                  onClick={() => setShowInline3D(true)}
                  className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-white hover:bg-[#FAF8F5] border border-[#DFD5C5] text-[11px] font-bold text-[#2D2118] inline-flex items-center gap-1 shadow-xs"
                >
                  <Box className="w-3 h-3 text-[#E85334]" />
                  3D 立体旋转
                </button>
              )}
              <IsometricTowerSvg heights={heights} />
            </div>
          )}

          <div className="grid grid-cols-4 gap-3">
            {choices.map((n) => {
              const active = selectedOptionId === String(n);
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setSelectedOptionId(String(n));
                    markResult(n === expected);
                  }}
                  className={`min-h-[54px] rounded-2xl border text-lg font-extrabold font-mono transition-all ${
                    active && status === 'correct'
                      ? 'bg-[#EDF5F1] border-[#2F6B55] text-[#235341]'
                      : active && status === 'wrong'
                      ? 'bg-[#FEF3F0] border-[#E85334] text-[#C43C20]'
                      : 'bg-white border-[#E2D8C8] hover:border-[#2D2118] text-[#2D2118]'
                  }`}
                >
                  {n} 块
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    /* ---------------- 12. 规律排队补全 (pattern_complete) ---------------- */
    if (type === 'pattern_complete') {
      const sequence = (st.sequence as Array<PieceType | null>) || [];
      const choices = (st.choices as PieceType[]) || ['cube_1u', 'cyl_1u'];
      const expected = String(question.success_rule.answer || choices[0]);

      return (
        <div className="space-y-5 max-w-2xl mx-auto">
          <div className="rounded-2xl bg-[#FAF6EE] border border-[#E6DCCE] p-5 flex flex-wrap items-center justify-center gap-3">
            {sequence.map((pt, idx) => (
              <div
                key={idx}
                className={`min-w-[66px] min-h-[66px] px-2.5 rounded-2xl border flex items-center justify-center ${
                  pt === null
                    ? 'bg-[#FEF3F0] border-2 border-dashed border-[#E85334]'
                    : 'bg-white border-[#E5DAC8]'
                }`}
              >
                {pt ? (
                  <ProportionalBlock type={pt} unitPx={24} showUnitSeam={false} />
                ) : selectedOptionId && status === 'correct' ? (
                  <ProportionalBlock
                    type={selectedOptionId as PieceType}
                    unitPx={24}
                    showUnitSeam={false}
                  />
                ) : (
                  <span className="text-xl font-extrabold text-[#E85334]">?</span>
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto">
            {choices.map((pt) => {
              const active = selectedOptionId === pt;
              return (
                <button
                  key={pt}
                  type="button"
                  onClick={() => {
                    setSelectedOptionId(pt);
                    markResult(pt === expected);
                  }}
                  className={`p-3 rounded-2xl border flex flex-col items-center justify-center gap-2 min-h-[86px] transition-all ${
                    active && status === 'correct'
                      ? 'bg-[#EDF5F1] border-[#2F6B55]'
                      : active && status === 'wrong'
                      ? 'bg-[#FEF3F0] border-[#E85334]'
                      : 'bg-white border-[#E2D8C8] hover:border-[#2D2118]'
                  }`}
                >
                  <ProportionalBlock type={pt} unitPx={22} showUnitSeam={false} />
                  <span className="text-xs font-bold text-[#2D2118]">{PIECE_DEFS[pt].shortName}</span>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    /* ---------------- 13. 单位积木量一量 (unit_measure) ---------------- */
    if (type === 'unit_measure') {
      const objectName = String(st.objectName || '小汽车');
      const targetLengthU = Number(st.targetLengthU ?? 4);
      const unitPiece = (st.unitPiece as PieceType) || 'cube_1u';
      const unitLengthU = Number(st.unitLengthU ?? 1);
      const maxUnits = Number(st.maxUnits ?? 6);
      const expectedUnits = Number(question.success_rule.answer ?? Math.round(targetLengthU / unitLengthU));
      const unitPx = Math.min(54, Math.floor(330 / Math.max(4, targetLengthU)));
      const targetWidthPx = targetLengthU * unitPx;
      const trackMinW = Math.max(targetWidthPx, maxUnits * unitLengthU * unitPx) + 16;

      return (
        <div className="space-y-5 max-w-2xl mx-auto">
          <div className="rounded-2xl bg-[#FAF6EE] border border-[#E6DCCE] px-5 py-5 overflow-x-auto">
            <div className="w-max mx-auto pl-3 pr-4">
              <div className="text-xs font-bold text-[#5E4E41] mb-2">{objectName}</div>

              {/* Unified Exact-Pixel Measurement Track: continuous left 0-line & exact right dashed finish line */}
              <div className="relative" style={{ minWidth: `${trackMinW}px` }}>
                {/* Left 0-origin continuous vertical baseline */}
                <div
                  className="absolute left-0 top-0 bottom-0 w-[2.5px] bg-[#2D2118] rounded-full z-10 pointer-events-none"
                  aria-hidden="true"
                />

                {/* Right exact target finish dashed line at left === targetWidthPx */}
                <div
                  style={{ left: `${targetWidthPx}px` }}
                  className="absolute top-0 bottom-0 w-0 border-l-2 border-dashed border-[#E85334] z-10 pointer-events-none"
                  aria-hidden="true"
                />

                <div className="space-y-4">
                  {/* Row 1: Exact-width Vector Object Graphic flush with left baseline */}
                  <div className="flex items-end pt-1">
                    <MeasuredObjectStageGraphic
                      objectName={objectName}
                      targetLengthU={targetLengthU}
                      widthPx={targetWidthPx}
                    />
                  </div>

                  {/* Row 2: Edge-to-edge Flush Measuring Blocks (zero horizontal padding, exact pixel match) */}
                  <div className="relative flex items-center" style={{ minHeight: `${unitPx + 8}px` }}>
                    {/* Subtle empty guide rail spanning exact targetWidthPx */}
                    <div
                      style={{ width: `${targetWidthPx}px`, height: `${unitPx}px` }}
                      className="absolute left-0 top-1/2 -translate-y-1/2 rounded-r-md border border-dashed border-[#C9B398] bg-white/55 pointer-events-none"
                    />
                    <div className="relative z-[1] flex items-center gap-0">
                      {Array.from({ length: measuredUnits }).map((_, i) => (
                        <ProportionalBlock
                          key={i}
                          type={unitPiece}
                          unitPx={unitPx}
                          showUnitSeam={false}
                          flush
                        />
                      ))}
                      {measuredUnits === 0 && (
                        <span className="ml-3 text-xs text-[#9C8B7A] whitespace-nowrap">
                          点击下方按钮放入 {PIECE_DEFS[unitPiece].shortName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={measuredUnits >= maxUnits}
              onClick={() => {
                setMeasuredUnits((u) => Math.min(maxUnits, u + 1));
                setStatus('idle');
                playWoodSound('snap', soundEnabled);
              }}
              className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#2D2118] hover:bg-[#1E1610] disabled:opacity-40 text-white text-sm font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              添 1 块 {PIECE_DEFS[unitPiece].shortName}（已放 {measuredUnits}）
            </button>
            <button
              type="button"
              disabled={measuredUnits <= 0}
              onClick={() => {
                setMeasuredUnits((u) => Math.max(0, u - 1));
                setStatus('idle');
                playWoodSound('remove', soundEnabled);
              }}
              className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-white hover:bg-[#FAF8F5] disabled:opacity-40 border border-[#E2D8C8] text-[#5E4E41] text-sm font-semibold inline-flex items-center gap-1.5"
            >
              <Minus className="w-4 h-4" />
              拿走 1 块
            </button>
            <button
              type="button"
              onClick={() => markResult(measuredUnits === expectedUnits)}
              className="min-h-[48px] px-6 py-2.5 rounded-2xl bg-[#E85334] hover:bg-[#D14225] text-white text-sm font-bold inline-flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              量齐啦，检查
            </button>
          </div>
        </div>
      );
    }

    /* ---------------- 14. 多条件属性筛选 (logic_filter) ---------------- */
    if (type === 'logic_filter') {
      const items = (st.items as Array<{ id: string; pieceType: PieceType; label: string }>) || [];
      const ruleText = String(st.ruleText || question.instruction);
      const expectedSet = Array.isArray(question.success_rule.answer)
        ? (question.success_rule.answer as string[])
        : [];

      const toggleId = (id: string) => {
        setStatus('idle');
        setSelectedFilterIds((prev) =>
          prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
        );
        playWoodSound('rotate', soundEnabled);
      };

      const checkFilter = () => {
        const sortedA = [...selectedFilterIds].sort().join(',');
        const sortedB = [...expectedSet].sort().join(',');
        markResult(sortedA === sortedB);
      };

      return (
        <div className="space-y-5 max-w-2xl mx-auto">
          <div className="text-center text-xs sm:text-sm font-bold text-[#2D2118] bg-[#FAF6EE] border border-[#E6DCCE] rounded-xl px-4 py-2.5">
            {ruleText}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {items.map((item) => {
              const picked = selectedFilterIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleId(item.id)}
                  className={`p-3.5 rounded-2xl border-2 flex flex-col items-center justify-between gap-2.5 min-h-[112px] transition-all ${
                    picked
                      ? 'bg-[#FEF3F0] border-[#E85334]'
                      : 'bg-white border-[#E5DAC8] hover:border-[#8E6243]'
                  }`}
                >
                  <div className="flex-1 flex items-center justify-center">
                    <ProportionalBlock type={item.pieceType} unitPx={26} showUnitSeam={false} />
                  </div>
                  <div className="text-xs font-bold text-[#2D2118] inline-flex items-center gap-1">
                    {picked && <Check className="w-3.5 h-3.5 text-[#E85334]" />}
                    <span>{item.label}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={checkFilter}
              className="min-h-[48px] px-7 py-2.5 rounded-2xl bg-[#E85334] hover:bg-[#D14225] text-white text-sm font-bold inline-flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              选好啦，检查一下
            </button>
          </div>
        </div>
      );
    }

    /* ---------------- 15. 原木天平等量代换 (balance_deduce) ---------------- */
    if (type === 'balance_deduce') {
      const rules =
        (st.rules as Array<{ left: PieceType[]; right: PieceType[]; note: string }>) || [];
      const questionLeft = (st.questionLeft as PieceType[]) || ['bar_2u'];
      const targetPiece = (st.targetPiece as PieceType) || 'cube_1u';
      const choices = (st.choices as number[]) || [2, 3, 4, 6];
      const expected = Number(question.success_rule.answer ?? 4);

      return (
        <div className="space-y-5 max-w-2xl mx-auto">
          {/* Known Balance Rules */}
          <div className="space-y-2.5">
            {rules.map((rule, rIdx) => (
              <div
                key={rIdx}
                className="rounded-2xl bg-[#FAF6EE] border border-[#E6DCCE] px-4 py-3 flex flex-wrap items-center justify-center gap-4"
              >
                <div className="flex items-center gap-2">
                  {rule.left.map((pt, i) => (
                    <ProportionalBlock key={`rl-${i}`} type={pt} unitPx={26} showUnitSeam={false} />
                  ))}
                </div>
                <span className="text-lg font-extrabold text-[#2F6B55]">=</span>
                <div className="flex items-center gap-2">
                  {rule.right.map((pt, i) => (
                    <ProportionalBlock key={`rr-${i}`} type={pt} unitPx={26} showUnitSeam={false} />
                  ))}
                </div>
                <span className="text-xs text-[#6B5B4E] w-full text-center">{rule.note}</span>
              </div>
            ))}
          </div>

          {/* Target Question Scale */}
          <div className="rounded-2xl bg-white border-2 border-[#E85334]/35 px-4 py-5 flex flex-wrap items-center justify-center gap-5">
            <div className="flex items-center gap-2">
              {questionLeft.map((pt, i) => (
                <ProportionalBlock key={`ql-${i}`} type={pt} unitPx={28} showUnitSeam={false} />
              ))}
            </div>
            <span className="text-xl font-extrabold text-[#E85334]">=</span>
            <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FEF3F0] border border-dashed border-[#E85334]">
              <span className="text-lg font-extrabold text-[#E85334]">? 块</span>
              <ProportionalBlock type={targetPiece} unitPx={26} showUnitSeam={false} />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3 max-w-lg mx-auto">
            {choices.map((n) => {
              const active = selectedOptionId === String(n);
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setSelectedOptionId(String(n));
                    markResult(n === expected);
                  }}
                  className={`min-h-[54px] rounded-2xl border text-base font-extrabold font-mono transition-all ${
                    active && status === 'correct'
                      ? 'bg-[#EDF5F1] border-[#2F6B55] text-[#235341]'
                      : active && status === 'wrong'
                      ? 'bg-[#FEF3F0] border-[#E85334] text-[#C43C20]'
                      : 'bg-white border-[#E2D8C8] hover:border-[#2D2118] text-[#2D2118]'
                  }`}
                >
                  {n} 块
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    /* ---------------- 16. 直观情境单选 (single_choice) ---------------- */
    const options =
      (st.options as Array<{
        id: string;
        label: string;
        sub?: string;
        pieceType?: PieceType;
        pieces?: PieceType[];
        distanceSteps?: number;
        color?: string;
        desc?: string;
        hasRoof?: string;
        bottom?: string;
      }>) || [];
    const expected = String(question.success_rule.answer || options[0]?.id || 'A');
    const visualKind = String(st.visualKind || '');
    const constraints = (st.constraints as string[] | undefined) || [];

    return (
      <div className="space-y-4 max-w-2xl mx-auto">
        {visualKind === 'tri_merge' && (
          <div className="rounded-2xl bg-[#FAF6EE] border border-[#E6DCCE] p-4 flex items-center justify-center gap-4">
            <ProportionalBlock type="tri_half" unitPx={44} showUnitSeam={false} />
            <span className="text-xl font-extrabold text-[#E85334]">+</span>
            <div className="rotate-180">
              <ProportionalBlock type="tri_half" unitPx={44} showUnitSeam={false} />
            </div>
            <span className="text-xl font-extrabold text-[#6B5B4E]">= ?</span>
          </div>
        )}

        {visualKind === 'bridge_combos' && (
          <div className="rounded-2xl bg-[#FAF6EE] border border-[#E6DCCE] p-4 flex flex-col items-center gap-2">
            <span className="text-xs font-bold text-[#6B5B4E]">目标小桥长度（3 格长）</span>
            <ProportionalBlock type="bar_3u" unitPx={38} />
          </div>
        )}

        {constraints.length > 0 && (
          <div className="rounded-2xl bg-[#FAF6EE] border border-[#E6DCCE] p-4 space-y-1.5 text-xs text-[#2D2118]">
            <div className="font-bold text-[#E85334]">抱抱羊的设计清单：</div>
            {constraints.map((c, i) => (
              <div key={i} className="font-medium">
                {c}
              </div>
            ))}
          </div>
        )}

        {visualKind === 'distance_houses' ? (
          <div className="space-y-2.5">
            <div className="text-[11px] text-[#6B5B4E] text-center">
              三条积木小路左端齐头出发，点击离抱抱羊最近的那座小房子
            </div>
            <div className="space-y-2.5">
              {options.map((opt) => {
                const active = selectedOptionId === opt.id;
                const steps = Math.max(1, opt.distanceSteps || 1);
                const roofColor = opt.color || '#E85334';
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setSelectedOptionId(opt.id);
                      markResult(opt.id === expected);
                    }}
                    className={`w-full px-3.5 py-3 rounded-2xl border-2 text-left flex items-center justify-between gap-3 transition-all ${
                      active && status === 'correct'
                        ? 'bg-[#EDF5F1] border-[#2F6B55]'
                        : active && status === 'wrong'
                        ? 'bg-[#FEF3F0] border-[#E85334]'
                        : 'bg-white border-[#E5DAC8] hover:border-[#2D2118]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 overflow-x-auto py-0.5">
                      {/* Aligned Start Sheep */}
                      <div className="w-9 h-9 rounded-xl bg-[#FAF6EE] border border-[#E6DCCE] flex items-center justify-center text-xl shrink-0">
                        🐑
                      </div>
                      {/* Wooden Block Path (identical 1-unit cubes laid tightly end-to-end) */}
                      <div className="flex items-center gap-0.5 shrink-0">
                        {Array.from({ length: steps }).map((_, idx) => (
                          <div
                            key={idx}
                            className="w-7 h-7 sm:w-8 sm:h-8 rounded-md bg-[#E6C491] border-[1.5px] border-[#AE804D] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] flex items-center justify-center"
                          >
                            <div className="w-3.5 h-0.5 rounded-full bg-[#CFA269]/70" />
                          </div>
                        ))}
                      </div>
                      {/* Colored-Roof House SVG right at the end of the path */}
                      <svg
                        width="38"
                        height="36"
                        viewBox="0 0 38 36"
                        className="shrink-0"
                        aria-label={opt.label}
                      >
                        <polygon
                          points="3,16 19,3 35,16"
                          fill={roofColor}
                          stroke="#2D2118"
                          strokeWidth="1.5"
                          strokeLinejoin="round"
                        />
                        <rect
                          x="7"
                          y="16"
                          width="24"
                          height="17"
                          rx="2"
                          fill="#FFFDF9"
                          stroke="#2D2118"
                          strokeWidth="1.5"
                        />
                        <rect
                          x="15.5"
                          y="22"
                          width="7"
                          height="11"
                          rx="1.5"
                          fill={roofColor}
                          fillOpacity="0.28"
                          stroke="#2D2118"
                          strokeWidth="1.2"
                        />
                      </svg>
                    </div>

                    <div className="text-right shrink-0 pl-2 border-l border-[#F1EBE1]">
                      <div className="text-xs sm:text-sm font-extrabold text-[#2D2118] whitespace-nowrap">
                        {opt.label}
                      </div>
                      {opt.sub && (
                        <div className="text-[11px] text-[#6B5B4E] whitespace-nowrap mt-0.5">
                          {opt.sub}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div
            className={`grid gap-3 ${
              options.length >= 4
                ? 'grid-cols-2 sm:grid-cols-4'
                : options.length === 2
                ? 'grid-cols-1 sm:grid-cols-2'
                : 'grid-cols-1 sm:grid-cols-3'
            }`}
          >
            {options.map((opt) => {
              const active = selectedOptionId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setSelectedOptionId(opt.id);
                    markResult(opt.id === expected);
                  }}
                  className={`p-4 rounded-2xl border-2 text-left flex flex-col items-center justify-between gap-3 transition-all ${
                    active && status === 'correct'
                      ? 'bg-[#EDF5F1] border-[#2F6B55]'
                      : active && status === 'wrong'
                      ? 'bg-[#FEF3F0] border-[#E85334]'
                      : 'bg-white border-[#E5DAC8] hover:border-[#2D2118]'
                  }`}
                >
                  {/* Visual preview per option */}
                  {opt.pieceType && (
                    <div className="py-2 flex items-center justify-center">
                      <ProportionalBlock type={opt.pieceType} unitPx={30} showUnitSeam={false} />
                    </div>
                  )}

                  {opt.pieces && opt.pieces.length > 0 && (
                    <div className="py-2 flex items-center justify-center gap-1 flex-wrap">
                      {opt.pieces.map((p, i) => (
                        <ProportionalBlock key={i} type={p} unitPx={22} showUnitSeam={false} />
                      ))}
                    </div>
                  )}

                  {opt.desc && (
                    <div className="py-2 flex flex-col items-center gap-1">
                      {opt.desc === 'round_bottom' && (
                        <>
                          <ProportionalBlock type="bar_2u" unitPx={24} showUnitSeam={false} />
                          <ProportionalBlock type="cyl_1u" unitPx={24} showUnitSeam={false} />
                        </>
                      )}
                      {opt.desc === 'wide_bottom' && (
                        <>
                          <ProportionalBlock type="cube_1u" unitPx={24} showUnitSeam={false} />
                          <ProportionalBlock type="bar_2u" unitPx={24} showUnitSeam={false} />
                        </>
                      )}
                      {opt.desc === 'pointy_bottom' && (
                        <>
                          <ProportionalBlock type="bar_2u" unitPx={24} showUnitSeam={false} />
                          <div className="rotate-180">
                            <ProportionalBlock type="tri_half" unitPx={24} showUnitSeam={false} />
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {opt.hasRoof && (
                    <div className="py-2 flex flex-col items-center gap-1">
                      <ProportionalBlock
                        type={opt.hasRoof === 'tri' ? 'tri_half' : 'bar_2u'}
                        unitPx={24}
                        showUnitSeam={false}
                      />
                      <ProportionalBlock
                        type={
                          opt.bottom === 'cyl'
                            ? 'cyl_1u'
                            : opt.bottom === 'cube'
                            ? 'cube_1u'
                            : 'bar_2u'
                        }
                        unitPx={24}
                        showUnitSeam={false}
                      />
                    </div>
                  )}

                  <div className="text-center space-y-0.5">
                    <div className="text-sm font-extrabold text-[#2D2118]">{opt.label}</div>
                    {opt.sub && <div className="text-[11px] text-[#6B5B4E]">{opt.sub}</div>}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="p-4 sm:p-6 space-y-6">
      {/* ==================== ZONE 1: 题目展示区 ==================== */}
      <div className="text-center max-w-2xl mx-auto space-y-1.5">
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#6B5B4E]">
          <span className="font-semibold text-[#E85334]">{question.knowledge_name}</span>
          <span aria-hidden="true">·</span>
          <span className={`font-semibold ${masteryMeta.colorClass}`}>{masteryMeta.label}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            第 {questionIndex + 1}/{totalInPool} 题
          </span>
          <UnitTipPopover align="center" />
        </div>

        <p className="text-xs sm:text-sm text-[#6B5B4E]">{question.story}</p>
        <h3 className="text-lg sm:text-xl font-extrabold text-[#2D2118] leading-snug text-balance">
          {question.instruction}
        </h3>
      </div>

      {/* ==================== ZONE 2 & 3: 积木操作区 + 任务操作区 ==================== */}
      <div>{renderInteractionStage()}</div>

      {/* ==================== ZONE 4: 三级渐进提示与操作反馈区 ==================== */}
      <div className="max-w-2xl mx-auto space-y-3">
        {feedbackText && (
          <div
            className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
              status === 'correct'
                ? 'bg-[#EDF5F1] border-[#B7D8C9] text-[#235341]'
                : 'bg-[#FEF3F0] border-[#F4C4B7] text-[#C43C20]'
            }`}
          >
            <div className="flex items-start gap-2 text-xs sm:text-sm font-semibold">
              {status === 'correct' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-[#2F6B55]" />
              ) : (
                <HelpCircle className="w-5 h-5 shrink-0 mt-0.5 text-[#E85334]" />
              )}
              <div>
                <div>{feedbackText}</div>
                {status === 'correct' && (
                  <div className="text-[11px] font-normal mt-0.5 opacity-85">
                    {revealedHints === 0
                      ? '本次未使用提示，记为「独立完成」'
                      : `本次借助了 ${revealedHints} 级提示，记为「提示完成」`}
                  </div>
                )}
              </div>
            </div>

            {status === 'correct' && (
              <button
                type="button"
                onClick={onNextQuestion}
                className="px-4 py-2 rounded-xl bg-[#2F6B55] hover:bg-[#235341] text-white text-xs font-bold whitespace-nowrap"
              >
                下一题 →
              </button>
            )}
          </div>
        )}

        {/* Progressive 3-Tier Hint + Parent Same-Stage Variation + Print Mat Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={revealedHints >= effectiveHints.length}
              onClick={handleRevealNextHint}
              className="px-3.5 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#EFE9DF] disabled:opacity-45 border border-[#E6DFD3] text-xs font-semibold text-[#5E4E41] inline-flex items-center gap-1.5"
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#D97706]" />
              {revealedHints === 0
                ? '需要小提示（第 1 级）'
                : revealedHints < effectiveHints.length
                ? `展开第 ${revealedHints + 1} 级提示`
                : '已展开全部提示'}
            </button>

            <button
              type="button"
              onClick={handleResetInteraction}
              className="px-3 py-2 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#E6DFD3] text-xs font-medium text-[#6B5B4E] inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              重做本题
            </button>

            {variationMeta.supported && (
              <>
                <button
                  type="button"
                  onClick={() => setVariationPanelOpen((v) => !v)}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    variationPanelOpen || isVaried
                      ? 'bg-[#EDF5F1] border-[#B7D8C9] text-[#235341]'
                      : 'bg-white hover:bg-[#FAF8F5] border-[#E6DFD3] text-[#5E4E41]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  家长调参变题{isVaried ? ' · 已改数' : ''}
                </button>

                <button
                  type="button"
                  onClick={handleRandomizeVariation}
                  className="px-3 py-2 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#E6DFD3] text-xs font-semibold text-[#5E4E41] inline-flex items-center gap-1"
                >
                  <Shuffle className="w-3.5 h-3.5 text-[#2F6B55]" />
                  换一组数
                </button>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenPadQuestion && (
              <button
                type="button"
                onClick={() => onOpenPadQuestion(question)}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#E2D8C8] text-xs font-semibold text-[#2D2118] inline-flex items-center gap-1.5"
              >
                <Tablet className="w-3.5 h-3.5 text-[#2F6B55]" />
                Pad 1:1 垫板
              </button>
            )}
            {onPrintQuestion && (
              <button
                type="button"
                onClick={() => onPrintQuestion(question)}
                className="px-3.5 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#EFE9DF] border border-[#E2D8C8] text-xs font-semibold text-[#2D2118] inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5 text-[#E85334]" />
                打印实物垫板
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Parent Same-Stage Parameter Variation Bar */}
        {variationMeta.supported && variationPanelOpen && (
          <div className="rounded-2xl bg-[#F7FBF9] border border-[#CBE0D5] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="text-xs font-extrabold text-[#235341]">
                  家长同阶调参出题（仅改数字/长度/规律，不提高认知难度）
                </div>
                <div className="text-[11px] text-[#5A7569]">
                  {variationMeta.stageSafeSummary}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRandomizeVariation}
                  className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#EDF5F1] border border-[#CBE0D5] text-xs font-semibold text-[#235341] inline-flex items-center gap-1"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  随机换数
                </button>
                {isVaried && (
                  <button
                    type="button"
                    onClick={handleRestoreOriginal}
                    className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#FAF8F5] border border-[#DCE5E0] text-xs font-medium text-[#5E4E41]"
                  >
                    恢复原题
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {variationMeta.controls.map((ctrl) => {
                const val = variationParams[ctrl.key] ?? variationMeta.defaults[ctrl.key];
                if (ctrl.kind === 'number') {
                  const numVal = Number(val);
                  const step = ctrl.step ?? 1;
                  const min = ctrl.min ?? 1;
                  const max = ctrl.max ?? 10;
                  return (
                    <div
                      key={ctrl.key}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-[#DCE8E1]"
                    >
                      <span className="text-xs font-semibold text-[#2D2118] whitespace-nowrap">
                        {ctrl.label}
                      </span>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={numVal <= min}
                          onClick={() => handleUpdateVariationParam(ctrl.key, Math.max(min, numVal - step))}
                          className="w-7 h-7 rounded-lg border border-[#DCE8E1] hover:bg-[#F3F8F5] disabled:opacity-35 flex items-center justify-center text-[#2D2118]"
                          aria-label={`减少${ctrl.label}`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="min-w-[44px] text-center font-mono text-xs font-bold text-[#235341] tabular-nums">
                          {numVal}
                          {ctrl.unit ? ` ${ctrl.unit}` : ''}
                        </span>
                        <button
                          type="button"
                          disabled={numVal >= max}
                          onClick={() => handleUpdateVariationParam(ctrl.key, Math.min(max, numVal + step))}
                          className="w-7 h-7 rounded-lg border border-[#DCE8E1] hover:bg-[#F3F8F5] disabled:opacity-35 flex items-center justify-center text-[#2D2118]"
                          aria-label={`增加${ctrl.label}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={ctrl.key}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-[#DCE8E1]"
                  >
                    <span className="text-xs font-semibold text-[#2D2118] whitespace-nowrap">
                      {ctrl.label}
                    </span>
                    <div className="inline-flex items-center gap-1 flex-wrap">
                      {(ctrl.options || []).map((opt) => {
                        const active = String(val) === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleUpdateVariationParam(ctrl.key, opt.value)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                              active
                                ? 'bg-[#2F6B55] text-white'
                                : 'bg-[#F5F8F6] text-[#4E6359] hover:bg-[#E7F1EC]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {onPrintQuestion && (
              <div className="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2EFE8] text-xs">
                <span className="text-[#5A7569]">
                  调好参数后可直接印出 1:1 实寸空白垫板，搭配家里 3cm 实木积木离线练习。
                </span>
                <button
                  type="button"
                  onClick={() => onPrintQuestion(question)}
                  className="px-3.5 py-1.5 rounded-xl bg-[#2F6B55] hover:bg-[#235341] text-white font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  去打印此实物垫板 →
                </button>
              </div>
            )}
          </div>
        )}

        {revealedHints > 0 && (
          <div className="rounded-2xl bg-[#FFFBF2] border border-[#EFE0BC] p-3.5 space-y-2 text-xs text-[#6B4E1B]">
            {effectiveHints.slice(0, revealedHints).map((hint, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <span className="font-mono font-bold text-[#B26B27] shrink-0">
                  提示 {idx + 1}：
                </span>
                <span>{hint}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ==================== ZONE 5: 家长引导区 ==================== */}
      <div className="max-w-3xl mx-auto pt-2 border-t border-[#F1EBE1] space-y-2.5 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-2xl bg-[#FEF7F5] border border-[#F5DCD5] space-y-1.5">
            <div className="font-bold text-[#C43C20] inline-flex items-center gap-1.5">
              <MessageCircle className="w-3.5 h-3.5" />
              家长可以这样问
            </div>
            <p className="text-[#5E4E41] leading-relaxed">
              {question.parent_guide?.recommended_question ||
                `“你是怎么一步步想出来的？可以指给爸爸妈妈看看吗？”`}
            </p>
            {question.parent_guide?.next_extension && (
              <p className="text-[11px] text-[#8A7968] pt-1 border-t border-[#F5E4DF]">
                生活拓展：{question.parent_guide.next_extension}
              </p>
            )}
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FAF8F5] border border-[#E8E0D3] space-y-1.5">
            <div className="font-bold text-[#2F6B55] inline-flex items-center gap-1.5">
              <Lightbulb className="w-3.5 h-3.5" />
              真理解判断标准
            </div>
            <p className="text-[#5E4E41] leading-relaxed">{question.assessment.mastery_evidence}</p>
            {question.parent_guide?.common_mistake && (
              <p className="text-[11px] text-[#8A7968] pt-1 border-t border-[#EFE9DF]">
                常见误区：{question.parent_guide.common_mistake}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
