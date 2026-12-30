import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Lock,
  Palette,
  Printer,
  Scissors,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CHALLENGES_BY_KIT, LEVEL_META, getAllChallenges } from '../data/challenges';
import {
  DEVELOPMENTAL_STAGES,
  MATH_MODULES,
  MATH_MODULE_MAP,
  STAGE_MAP,
  getChallengePedagogy,
} from '../data/curriculum';
import { DOC_MODULE_NAMES, SHORT_MODULE_TO_DOC } from '../data/knowledgeGraph';
import {
  KITS,
  PIECE_DEFS,
  UNIT_CM,
  UNIT_MM,
  getKitById,
} from '../data/kits';
import {
  AuthUser,
  ChallengeCard,
  CustomPrintCard,
  DocModuleId,
  KitId,
  LabPlayMode,
  MathModuleId,
  PrintPurchaseConfig,
  StageId,
  StructuredQuestion,
} from '../types/moduwood';
import {
  canUserPrintCustomCard,
  canUserPrintKitChallenge,
  canUserPrintQuestion,
  isKitChallengeFreeToPrint,
  isPaidMember,
  isQuestionFreeToPrint,
} from '../utils/entitlements';
import { getPolyBounds, getTransformedPoly } from '../utils/geometry';
import {
  ManipulativePrintMatSvg,
  getManipulativeMatInfo,
} from './ManipulativePrintMat';
import { PrintUnlockModal } from './PrintUnlockModal';
import { UnitTipPopover } from './UnitTipPopover';

export interface ReturnToLabContext {
  stage: StageId;
  module: MathModuleId;
  playMode: LabPlayMode;
  questionId?: string;
  challengeId?: string;
  title: string;
}

interface PrintCenterViewProps {
  activeKitId: KitId;
  activeStageId: StageId;
  questions: StructuredQuestion[];
  customCards: CustomPrintCard[];
  preselectedCardId: string | null;
  preselectedQuestion: StructuredQuestion | null;
  onConsumePreselect: () => void;
  onConsumePreselectedQuestion: () => void;
  onDeleteCustomCard: (id: string) => void;
  returnToLabContext?: ReturnToLabContext | null;
  onReturnToLab?: () => void;
  shopEnabled?: boolean;
  printPurchaseConfig?: PrintPurchaseConfig;
  authUser: AuthUser | null;
  onAuthChange: (user: AuthUser) => void;
  onGoToAccount: () => void;
  onOpenShopDrawer: (focusKitId?: KitId) => void;
  onNotify: (text: string, tone?: 'dark' | 'success' | 'warn') => void;
}

type PaperPackingMode = 'a4-true-1to1' | 'a4-compact' | 'a5-single';
type PrintColorTheme = 'color' | 'bw';
type PrintSourceTab = 'modules' | 'official' | 'custom';

interface PrintableItem {
  id: string;
  kind: 'question' | 'challenge' | 'custom';
  title: string;
  ageTag: string;
  levelTag: string;
  moduleTag: string;
  desc: string;
  parentSetupGuide: string;
  parentPrompt: string;
  masteryTip: string;
  targetU: number;
  bounds: { minX: number; minY: number; maxX: number; maxY: number; w: number; h: number };
  matWidthMm?: number;
  matHeightMm?: number;
  matTypeLabel?: string;
  question?: StructuredQuestion;
  challenge?: ChallengeCard;
  custom?: CustomPrintCard;
}

interface SheetRow {
  kind: 'full' | 'half' | 'pair';
  items: PrintableItem[];
  estimatedMm: number;
}

interface PackedSheet {
  paper: 'a4' | 'a5';
  rows: SheetRow[];
}

function toPrintableQuestion(q: StructuredQuestion, customId?: string): PrintableItem {
  const matInfo = getManipulativeMatInfo(q);
  const st = STAGE_MAP[q.stage];
  const wU = +(matInfo.widthMm / UNIT_MM).toFixed(2);
  const hU = +(matInfo.heightMm / UNIT_MM).toFixed(2);
  return {
    id: customId || `q::${q.question_id}`,
    kind: 'question',
    title: q.title,
    ageTag: `${q.stage} · ${st?.ageRef || q.age_reference}`,
    levelTag: matInfo.matTypeLabel,
    moduleTag: `${q.module_id} ${DOC_MODULE_NAMES[q.module_id] || q.module_name}`,
    desc: q.instruction,
    parentSetupGuide: matInfo.setupText,
    parentPrompt:
      q.parent_guide?.recommended_question ||
      '“请用桌上的 3cm 实木积木亲手摆一摆，再把你的发现讲给爸爸妈妈听！”',
    masteryTip: q.assessment.mastery_evidence,
    targetU: Math.max(1, Math.round(wU)),
    bounds: { minX: 0, minY: 0, maxX: wU, maxY: hU, w: wU, h: hU },
    matWidthMm: matInfo.widthMm,
    matHeightMm: matInfo.heightMm,
    matTypeLabel: matInfo.matTypeLabel,
    question: q,
  };
}

function toPrintableChallenge(ch: ChallengeCard): PrintableItem {
  const kit = getKitById(ch.kitId);
  const b = getPolyBounds(ch.targetPoly);
  const ped = getChallengePedagogy(ch);
  const mod = MATH_MODULE_MAP[ped.moduleId];
  const st = STAGE_MAP[ped.stageId];
  return {
    id: ch.id,
    kind: 'challenge',
    title: ch.title,
    ageTag: `${st.id} · ${kit.ageRange}`,
    levelTag: `${LEVEL_META[ch.level].label} ${LEVEL_META[ch.level].stars}`,
    moduleTag: `${mod.code} ${mod.name}`,
    desc: ch.desc,
    parentSetupGuide: `家长摆题：将对应套装的 3cm 实木积木放于一旁，让孩子直接严丝合缝盖满 1:1 轮廓框。`,
    parentPrompt: ch.parentPrompt,
    masteryTip: ped.masteryCriteria[1] || ped.masteryCriteria[0],
    targetU: ch.targetArea,
    bounds: b,
    challenge: ch,
  };
}

function toPrintableCustom(card: CustomPrintCard): PrintableItem {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of card.pieces) {
    const poly = getTransformedPoly(p.type, p.x, p.y, p.rot, p.flip);
    const pb = getPolyBounds(poly);
    minX = Math.min(minX, pb.minX);
    minY = Math.min(minY, pb.minY);
    maxX = Math.max(maxX, pb.maxX);
    maxY = Math.max(maxY, pb.maxY);
  }
  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 4;
    maxY = 4;
  }
  return {
    id: card.id,
    kind: 'custom',
    title: card.title,
    ageTag: '自由创作',
    levelTag: `${card.pieces.length} 块原木`,
    moduleTag: '自创底图',
    desc: card.note,
    parentSetupGuide: `家长摆题：准备 ${card.pieces.length} 块实木积木，请孩子用实物严丝合缝盖满轮廓。`,
    parentPrompt: '试着用实木积木严丝合缝盖住轮廓，看看有没有不同的拼法？',
    masteryTip: '能让孩子说出用了哪几种积木、总单位数是多少，并尝试第二种拼法',
    targetU: card.totalU,
    bounds: { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY },
    custom: card,
  };
}

interface PrintSvgOptions {
  showGrid: boolean;
  showHints: boolean;
  theme: PrintColorTheme;
}

const CleanOutlineSvg: React.FC<{
  item: PrintableItem;
  options: PrintSvgOptions;
  scalePxPerU?: number;
  maxWidthU?: number;
}> = ({ item, options, scalePxPerU, maxWidthU = 6.0 }) => {
  const padU = 0.18;
  const rawMinX = item.bounds.minX - padU;
  const rawMinY = item.bounds.minY - padU;
  const rawW = Math.max(1, item.bounds.w + padU * 2);
  const rawH = Math.max(1, item.bounds.h + padU * 2);

  const autoRotate = item.bounds.w > maxWidthU && item.bounds.h <= maxWidthU;
  const finalW = autoRotate ? rawH : rawW;
  const finalH = autoRotate ? rawW : rawH;

  const isScreen = typeof scalePxPerU === 'number';
  const widthStyle = isScreen
    ? `${Math.round(finalW * scalePxPerU)}px`
    : `${(finalW * UNIT_MM).toFixed(2)}mm`;
  const heightStyle = isScreen
    ? `${Math.round(finalH * scalePxPerU)}px`
    : `${(finalH * UNIT_MM).toFixed(2)}mm`;

  const isColor = options.theme === 'color';
  const strokeMain = isColor ? '#E85334' : '#1A1410';
  const fillTarget = isColor ? 'rgba(232, 83, 52, 0.10)' : 'none';
  const hintStroke = isColor ? '#E85334' : '#706860';
  const gridStroke = isColor ? '#E9D9D0' : '#DCD7D0';

  const renderPolygons = () => {
    if (item.kind === 'challenge' && item.challenge) {
      const ch = item.challenge;
      return (
        <>
          <polygon
            points={ch.targetPoly.map((p) => p.join(',')).join(' ')}
            fill={fillTarget}
            stroke={strokeMain}
            strokeWidth={0.052}
            strokeLinejoin="round"
          />
          {options.showHints &&
            ch.hintLines.map(([p1, p2], idx) => (
              <line
                key={`hl-${idx}`}
                x1={p1[0]}
                y1={p1[1]}
                x2={p2[0]}
                y2={p2[1]}
                stroke={hintStroke}
                strokeWidth={0.026}
                strokeDasharray="0.12 0.09"
                strokeOpacity={isColor ? 0.78 : 0.85}
              />
            ))}
        </>
      );
    }

    if (item.kind === 'custom' && item.custom) {
      return (
        <>
          {item.custom.pieces.map((p, idx) => {
            const poly = getTransformedPoly(p.type, p.x, p.y, p.rot, p.flip);
            const pb = getPolyBounds(poly);
            const def = PIECE_DEFS[p.type];
            if (def.shapeKind === 'circle') {
              return (
                <circle
                  key={`cp-${idx}`}
                  cx={(pb.minX + pb.maxX) / 2}
                  cy={(pb.minY + pb.maxY) / 2}
                  r={0.48}
                  fill={fillTarget}
                  stroke={strokeMain}
                  strokeWidth={0.042}
                />
              );
            }
            if (def.shapeKind === 'cylinder_bar') {
              const horiz = pb.w >= pb.h;
              return (
                <rect
                  key={`cp-${idx}`}
                  x={pb.minX + 0.02}
                  y={pb.minY + 0.02}
                  width={pb.w - 0.04}
                  height={pb.h - 0.04}
                  rx={horiz ? 0.18 : pb.w * 0.44}
                  ry={horiz ? pb.h * 0.44 : 0.18}
                  fill={fillTarget}
                  stroke={strokeMain}
                  strokeWidth={0.042}
                />
              );
            }
            return (
              <polygon
                key={`cp-${idx}`}
                points={poly.map((pt) => pt.join(',')).join(' ')}
                fill={fillTarget}
                stroke={strokeMain}
                strokeWidth={0.042}
                strokeLinejoin="round"
              />
            );
          })}
        </>
      );
    }

    return null;
  };

  return (
    <svg
      viewBox={`0 0 ${finalW} ${finalH}`}
      style={{
        width: widthStyle,
        height: heightStyle,
        maxWidth: isScreen ? '100%' : undefined,
        maxHeight: isScreen ? '100%' : undefined,
      }}
      className="block shrink-0"
    >
      <g
        transform={
          autoRotate
            ? `translate(${finalW}, 0) rotate(90) translate(${-rawMinX}, ${-rawMinY})`
            : `translate(${-rawMinX}, ${-rawMinY})`
        }
      >
        {options.showGrid && (
          <g>
            {Array.from(
              { length: Math.ceil(item.bounds.maxX) - Math.floor(item.bounds.minX) + 1 },
              (_, i) => Math.floor(item.bounds.minX) + i,
            ).map((x) => (
              <line
                key={`pgx-${x}`}
                x1={x}
                y1={rawMinY}
                x2={x}
                y2={rawMinY + rawH}
                stroke={gridStroke}
                strokeWidth={0.016}
                strokeDasharray="0.08 0.08"
              />
            ))}
            {Array.from(
              { length: Math.ceil(item.bounds.maxY) - Math.floor(item.bounds.minY) + 1 },
              (_, i) => Math.floor(item.bounds.minY) + i,
            ).map((y) => (
              <line
                key={`pgy-${y}`}
                x1={rawMinX}
                y1={y}
                x2={rawMinX + rawW}
                y2={y}
                stroke={gridStroke}
                strokeWidth={0.016}
                strokeDasharray="0.08 0.08"
              />
            ))}
          </g>
        )}

        {renderPolygons()}
      </g>
    </svg>
  );
};

/**
 * Estimate the true vertical footprint (in mm) of a full-width printable item on A4 (190mm printable width).
 * Ensures two items are only packed onto the same A4 sheet when their combined height fits comfortably
 * inside the A4 usable vertical budget (~274mm after page padding & minimal page-number line).
 */
function estimateItemHeightMm(item: PrintableItem, showParentSetupGuide: boolean): number {
  const descLines = Math.max(1, Math.ceil((item.desc || '').length / 44));
  const headerMm = 13.5 + descLines * 4.4;

  let matMm = 80;
  if (item.kind === 'question') {
    matMm = item.matHeightMm || 80;
  } else {
    const padU = 0.18;
    const rawW = Math.max(1, item.bounds.w + padU * 2);
    const rawH = Math.max(1, item.bounds.h + padU * 2);
    const autoRotate = item.bounds.w > 6.0 && item.bounds.h <= 6.0;
    const finalH = autoRotate ? rawW : rawH;
    matMm = finalH * UNIT_MM;
  }

  let guideMm = 0;
  if (showParentSetupGuide && item.parentSetupGuide) {
    const guideLines = Math.max(1, Math.ceil(item.parentSetupGuide.length / 52));
    guideMm = 4.2 + guideLines * 3.9;
  }

  // Include 5mm vertical breathing room around the graphic
  return Math.ceil(headerMm + matMm + 5 + guideMm);
}

function packItemsIntoSheets(
  items: PrintableItem[],
  mode: PaperPackingMode,
  showParentSetupGuide: boolean,
): PackedSheet[] {
  if (items.length === 0) return [];

  if (mode === 'a5-single') {
    return items.map((item) => ({
      paper: 'a5',
      rows: [{ kind: 'half', items: [item], estimatedMm: estimateItemHeightMm(item, showParentSetupGuide) }],
    }));
  }

  // A4 portrait = 296mm box - 14mm (7mm top/bottom padding) - 7.5mm minimal page-number footer = 274.5mm.
  // Keep a 10.5mm cross-OS font-rendering safety cushion -> 264mm max packed content per page.
  const MAX_A4_CONTENT_MM = 264;
  const ROW_DIVIDER_MM = 7.5;

  if (mode === 'a4-true-1to1') {
    const sheets: PackedSheet[] = [];
    let currentRows: SheetRow[] = [];
    let currentHeightMm = 0;

    for (const item of items) {
      const hMm = estimateItemHeightMm(item, showParentSetupGuide);
      const isSinglePageOnly = hMm > MAX_A4_CONTENT_MM / 2 + 24; // e.g., > 156mm tall -> always solo

      if (currentRows.length === 0) {
        currentRows.push({ kind: isSinglePageOnly ? 'full' : 'half', items: [item], estimatedMm: hMm });
        currentHeightMm = hMm;
        if (isSinglePageOnly) {
          sheets.push({ paper: 'a4', rows: currentRows });
          currentRows = [];
          currentHeightMm = 0;
        }
      } else if (
        currentRows.length === 1 &&
        !isSinglePageOnly &&
        currentHeightMm + ROW_DIVIDER_MM + hMm <= MAX_A4_CONTENT_MM
      ) {
        currentRows.push({ kind: 'half', items: [item], estimatedMm: hMm });
        sheets.push({ paper: 'a4', rows: currentRows });
        currentRows = [];
        currentHeightMm = 0;
      } else {
        // Doesn't safely fit with previous item -> flush previous sheet and start a fresh sheet
        sheets.push({ paper: 'a4', rows: currentRows });
        if (isSinglePageOnly) {
          sheets.push({ paper: 'a4', rows: [{ kind: 'full', items: [item], estimatedMm: hMm }] });
          currentRows = [];
          currentHeightMm = 0;
        } else {
          currentRows = [{ kind: 'half', items: [item], estimatedMm: hMm }];
          currentHeightMm = hMm;
        }
      }
    }

    if (currentRows.length > 0) {
      sheets.push({ paper: 'a4', rows: currentRows });
    }
    return sheets;
  }

  // a4-compact: Pack 2 cards side-by-side per row (up to 4 cards per A4 sheet!) to save paper
  const rows: SheetRow[] = [];
  let pairBuffer: PrintableItem[] = [];
  const flushPairs = () => {
    while (pairBuffer.length >= 2) {
      const a = pairBuffer.shift()!;
      const b = pairBuffer.shift()!;
      rows.push({ kind: 'pair', items: [a, b], estimatedMm: 122 });
    }
  };

  for (const item of items) {
    const canPair =
      item.kind === 'question' || (item.bounds.w <= 2.85 && item.bounds.h <= 3.15);
    if (canPair) {
      pairBuffer.push(item);
      flushPairs();
    } else {
      if (pairBuffer.length > 0) {
        const leftover = pairBuffer.shift()!;
        rows.push({
          kind: 'half',
          items: [leftover],
          estimatedMm: estimateItemHeightMm(leftover, showParentSetupGuide),
        });
      }
      const hMm = estimateItemHeightMm(item, showParentSetupGuide);
      const fitsHalf = hMm <= 130;
      rows.push({ kind: fitsHalf ? 'half' : 'full', items: [item], estimatedMm: hMm });
    }
  }
  if (pairBuffer.length > 0) {
    const leftover = pairBuffer.shift()!;
    rows.push({
      kind: 'half',
      items: [leftover],
      estimatedMm: estimateItemHeightMm(leftover, showParentSetupGuide),
    });
  }

  const sheets: PackedSheet[] = [];
  let rowBuffer: SheetRow[] = [];
  let bufMm = 0;
  for (const row of rows) {
    if (row.kind === 'full') {
      if (rowBuffer.length > 0) {
        sheets.push({ paper: 'a4', rows: rowBuffer });
        rowBuffer = [];
        bufMm = 0;
      }
      sheets.push({ paper: 'a4', rows: [row] });
    } else if (rowBuffer.length === 1 && bufMm + ROW_DIVIDER_MM + row.estimatedMm <= MAX_A4_CONTENT_MM) {
      rowBuffer.push(row);
      sheets.push({ paper: 'a4', rows: rowBuffer });
      rowBuffer = [];
      bufMm = 0;
    } else {
      if (rowBuffer.length > 0) {
        sheets.push({ paper: 'a4', rows: rowBuffer });
      }
      rowBuffer = [row];
      bufMm = row.estimatedMm;
    }
  }
  if (rowBuffer.length > 0) {
    sheets.push({ paper: 'a4', rows: rowBuffer });
  }
  return sheets;
}

export const PrintCenterView: React.FC<PrintCenterViewProps> = ({
  activeKitId,
  activeStageId,
  questions,
  customCards,
  preselectedCardId,
  preselectedQuestion,
  onConsumePreselect,
  onConsumePreselectedQuestion,
  onDeleteCustomCard,
  shopEnabled = false,
  printPurchaseConfig,
  authUser,
  onAuthChange,
  onGoToAccount,
  onOpenShopDrawer,
  onNotify,
}) => {
  const [sourceTab, setSourceTab] = useState<PrintSourceTab>('modules');
  const [filterStage, setFilterStage] = useState<StageId>(activeStageId);
  const [filterDocModule, setFilterDocModule] = useState<DocModuleId>('M01');
  const [filterKitId, setFilterKitId] = useState<KitId>(activeKitId);

  // Store any parent-varied question handed over directly from Math Lab
  const [variationMap, setVariationMap] = useState<Record<string, StructuredQuestion>>({});

  // Default select first 2 questions of current stage + M01 so preview is immediately rich
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    const initialQs = questions
      .filter((q) => q.enabled !== false && q.stage === activeStageId && q.module_id === 'M01')
      .slice(0, 2)
      .map((q) => `q::${q.question_id}`);
    return initialQs.length > 0 ? initialQs : [CHALLENGES_BY_KIT[activeKitId][0].id];
  });

  // Paper & visual settings (Default: A5 single-card true 1:1 + light parent setup guide ON)
  const [paperMode, setPaperMode] = useState<PaperPackingMode>('a5-single');
  const [printTheme, setPrintTheme] = useState<PrintColorTheme>('color');
  const [showParentSetupGuide, setShowParentSetupGuide] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showHints, setShowHints] = useState(false);

  const [previewPageIdx, setPreviewPageIdx] = useState(0);
  const [showSelectedPanel, setShowSelectedPanel] = useState(false);
  const [unlockModal, setUnlockModal] = useState<{
    open: boolean;
    mode: 'guest_register' | 'upgrade_pro';
    contextLabel?: string;
  }>({ open: false, mode: 'guest_register' });
  const pageBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const isGuest = !authUser;
  const userHasPro = isPaidMember(authUser);

  const isItemPaidOnly = (item: PrintableItem): boolean => {
    if (item.kind === 'question' && item.question) {
      return !isQuestionFreeToPrint(item.question);
    }
    if (item.kind === 'challenge' && item.challenge) {
      return !isKitChallengeFreeToPrint(item.challenge.kitId);
    }
    return false;
  };

  const canUserExportItem = (item: PrintableItem): boolean => {
    if (item.kind === 'question' && item.question) {
      return canUserPrintQuestion(authUser, item.question);
    }
    if (item.kind === 'challenge' && item.challenge) {
      return canUserPrintKitChallenge(authUser, item.challenge.kitId);
    }
    return canUserPrintCustomCard(authUser);
  };

  const openGuestPrompt = (label?: string) => {
    setUnlockModal({ open: true, mode: 'guest_register', contextLabel: label });
  };

  const openUpgradePrompt = (label?: string) => {
    setUnlockModal({ open: true, mode: 'upgrade_pro', contextLabel: label });
  };

  useEffect(() => {
    const activeBtn = pageBtnRefs.current[previewPageIdx];
    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [previewPageIdx]);

  // Consume external jump-to-print for geometric challenge or custom sandbox card
  useEffect(() => {
    if (!preselectedCardId) return;
    const isCustom = customCards.some((c) => c.id === preselectedCardId);
    if (isCustom) {
      setSourceTab('custom');
      setSelectedIds([preselectedCardId]);
      setPreviewPageIdx(0);
    } else {
      const ch = getAllChallenges().find((c) => c.id === preselectedCardId);
      if (ch) {
        setSourceTab('official');
        setFilterKitId(ch.kitId);
        setSelectedIds([ch.id]);
        setPreviewPageIdx(0);
      }
    }
    onConsumePreselect();
  }, [preselectedCardId, customCards, onConsumePreselect]);

  // Consume external jump-to-print for a structured question (including parent-tweaked parameter variation!)
  useEffect(() => {
    if (!preselectedQuestion) return;
    const varId = `var::${preselectedQuestion.question_id}::${Date.now()}`;
    setVariationMap((prev) => ({ ...prev, [varId]: preselectedQuestion }));
    setSourceTab('modules');
    setFilterStage(preselectedQuestion.stage);
    setFilterDocModule(preselectedQuestion.module_id);
    setSelectedIds([varId]);
    setPreviewPageIdx(0);
    onConsumePreselectedQuestion();
  }, [preselectedQuestion, onConsumePreselectedQuestion]);

  const enabledQuestions = useMemo(
    () => questions.filter((q) => q.enabled !== false),
    [questions],
  );

  const allItemsMap = useMemo(() => {
    const map = new Map<string, PrintableItem>();
    enabledQuestions.forEach((q) => {
      const item = toPrintableQuestion(q);
      map.set(item.id, item);
    });
    Object.entries(variationMap).forEach(([varId, q]) => {
      map.set(varId, toPrintableQuestion({ ...q, title: `${q.title}（家长调参版）` }, varId));
    });
    getAllChallenges().forEach((c) => map.set(c.id, toPrintableChallenge(c)));
    customCards.forEach((c) => map.set(c.id, toPrintableCustom(c)));
    return map;
  }, [enabledQuestions, variationMap, customCards]);

  const moduleStageQuestions = useMemo(
    () =>
      enabledQuestions
        .filter((q) => q.stage === filterStage && q.module_id === filterDocModule)
        .map((q) => toPrintableQuestion(q)),
    [enabledQuestions, filterStage, filterDocModule],
  );

  const allStageQuestions = useMemo(
    () => enabledQuestions.filter((q) => q.stage === filterStage).map((q) => toPrintableQuestion(q)),
    [enabledQuestions, filterStage],
  );

  const kitChallenges = useMemo(
    () => (CHALLENGES_BY_KIT[filterKitId] || []).map(toPrintableChallenge),
    [filterKitId],
  );

  const customItems = useMemo(() => customCards.map(toPrintableCustom), [customCards]);

  const selectedItems = useMemo(
    () =>
      selectedIds
        .map((id) => allItemsMap.get(id))
        .filter((x): x is PrintableItem => Boolean(x)),
    [selectedIds, allItemsMap],
  );

  const printSheets = useMemo(
    () => packItemsIntoSheets(selectedItems, paperMode, showParentSetupGuide),
    [selectedItems, paperMode, showParentSetupGuide],
  );

  const itemPageMap = useMemo(() => {
    const map = new Map<string, number>();
    printSheets.forEach((sheet, pageIdx) => {
      sheet.rows.forEach((row) => {
        row.items.forEach((it) => map.set(it.id, pageIdx));
      });
    });
    return map;
  }, [printSheets]);

  useEffect(() => {
    if (printSheets.length === 0) {
      setPreviewPageIdx(0);
    } else if (previewPageIdx >= printSheets.length) {
      setPreviewPageIdx(printSheets.length - 1);
    }
  }, [printSheets.length, previewPageIdx]);

  const authorizedSelectedItems = useMemo(
    () => selectedItems.filter((it) => canUserExportItem(it)),
    [selectedItems, authUser],
  );

  const lockedSelectedItems = useMemo(
    () => selectedItems.filter((it) => !canUserExportItem(it)),
    [selectedItems, authUser],
  );

  const exportablePrintSheets = useMemo(
    () => packItemsIntoSheets(authorizedSelectedItems, paperMode, showParentSetupGuide),
    [authorizedSelectedItems, paperMode, showParentSetupGuide],
  );

  const toggleSelect = (id: string) => {
    const item = allItemsMap.get(id);
    if (item && !selectedIds.includes(id) && !isGuest && !userHasPro && isItemPaidOnly(item)) {
      openUpgradePrompt(item.title);
      return;
    }
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const allModuleSelected =
    moduleStageQuestions.length > 0 &&
    moduleStageQuestions.every((item) => selectedIds.includes(item.id));

  const handleToggleSelectModule = () => {
    if (
      !isGuest &&
      !userHasPro &&
      moduleStageQuestions.some((it) => isItemPaidOnly(it))
    ) {
      openUpgradePrompt(`${filterStage} · ${DOC_MODULE_NAMES[filterDocModule]}`);
      return;
    }
    const ids = moduleStageQuestions.map((i) => i.id);
    if (allModuleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
      onNotify(`已取消勾选 ${filterStage} ${DOC_MODULE_NAMES[filterDocModule]} 垫板`);
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
      onNotify(
        `已全选 ${filterStage} · ${DOC_MODULE_NAMES[filterDocModule]}（${ids.length} 张实物垫板）`,
        'success',
      );
    }
  };

  const allStageSelected =
    allStageQuestions.length > 0 &&
    allStageQuestions.every((item) => selectedIds.includes(item.id));

  const handleToggleSelectWholeStage = () => {
    if (
      !isGuest &&
      !userHasPro &&
      allStageQuestions.some((it) => isItemPaidOnly(it))
    ) {
      openUpgradePrompt(`${filterStage} 全部六大模块`);
      return;
    }
    const ids = allStageQuestions.map((i) => i.id);
    if (allStageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
      onNotify(`已取消勾选 ${filterStage} 全部模块`);
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
      onNotify(`已一键全选 ${filterStage} 全部六大模块（${ids.length} 张垫板）`, 'success');
    }
  };

  const allKitSelected =
    kitChallenges.length > 0 && kitChallenges.every((c) => selectedIds.includes(c.id));

  const handleToggleSelectKit = () => {
    if (!isGuest && !userHasPro && !isKitChallengeFreeToPrint(filterKitId)) {
      const kit = getKitById(filterKitId);
      openUpgradePrompt(`${kit?.name || '进阶套装'} 拼搭轮廓底图`);
      return;
    }
    const kitIds = kitChallenges.map((c) => c.id);
    if (allKitSelected) {
      setSelectedIds((prev) => prev.filter((id) => !kitIds.includes(id)));
      onNotify('已取消勾选当前套装的拼搭底图');
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...kitIds])));
      onNotify(`已全选当前套装 ${kitIds.length} 张几何拼搭卡`, 'success');
    }
  };

  const allCustomSelected =
    customItems.length > 0 && customItems.every((c) => selectedIds.includes(c.id));

  const handleToggleSelectCustom = () => {
    const cIds = customItems.map((c) => c.id);
    if (allCustomSelected) {
      setSelectedIds((prev) => prev.filter((id) => !cIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...cIds])));
    }
  };

  const handleClearAllSelected = () => {
    setSelectedIds([]);
    setPreviewPageIdx(0);
    onNotify('已清空全部已选垫板');
  };

  const handleExportPrint = () => {
    if (isGuest) {
      onNotify('请先注册或登录家长账号后再导出打印文件', 'warn');
      openGuestPrompt();
      return;
    }
    if (selectedItems.length === 0) {
      onNotify('请先在左侧勾选至少 1 张实物垫板或拼搭底图，再导出打印', 'warn');
      return;
    }
    if (!userHasPro && lockedSelectedItems.length > 0) {
      openUpgradePrompt(
        lockedSelectedItems.length === 1
          ? lockedSelectedItems[0].title
          : `${lockedSelectedItems.length} 张付费权益垫板`,
      );
      return;
    }
    window.print();
  };

  const currentPreviewSheet = printSheets[previewPageIdx] || null;
  const printOpts: PrintSvgOptions = { showGrid, showHints, theme: printTheme };
  const isColor = printTheme === 'color';
  const paperLabel =
    paperMode === 'a5-single'
      ? 'A5 纸直打 1:1'
      : paperMode === 'a4-compact'
      ? 'A4 紧凑排版'
      : 'A4 1:1 实寸';

  return (
    <>
      <style>
        {paperMode === 'a5-single'
          ? `@media print { @page { size: A5 landscape; margin: 0; } }`
          : `@media print { @page { size: A4 portrait; margin: 0; } }`}
      </style>

      {/* ==================== SCREEN INTERFACE ==================== */}
      <div className="no-print space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#2D2118] tracking-tight">
              六大模块 · 1:1 实物操作垫板打印中心
            </h1>
            <p className="text-xs sm:text-sm text-[#6B5B4E] mt-1">
              按阶段与模块挑选实物操作垫板，导出打印后搭配 3cm 实木积木即可动手玩耍。
            </p>
          </div>

          <button
            type="button"
            disabled={!isGuest && selectedItems.length === 0}
            onClick={handleExportPrint}
            className={`px-5 py-3 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              isGuest
                ? 'bg-[#DED6C9] hover:bg-[#D4C9B8] text-[#6B5B4E] cursor-pointer'
                : selectedItems.length === 0
                ? 'bg-[#DED6C9] text-[#8E8173] cursor-not-allowed'
                : !userHasPro && lockedSelectedItems.length > 0
                ? 'bg-[#2D2118] hover:bg-[#1E1610] text-white shadow-xs'
                : 'bg-[#E85334] hover:bg-[#D14225] text-white shadow-xs'
            }`}
          >
            {isGuest ? (
              <>
                <Lock className="w-4 h-4" />
                <span>注册后导出打印文件</span>
              </>
            ) : !userHasPro && lockedSelectedItems.length > 0 ? (
              <>
                <Lock className="w-4 h-4 text-[#F69882]" />
                <span>解锁付费权益后导出</span>
              </>
            ) : (
              <>
                <Printer className="w-4 h-4" />
                <span>
                  导出打印文件
                  {printSheets.length > 0
                    ? `（共 ${printSheets.length} 页 ${paperMode === 'a5-single' ? 'A5' : 'A4'}）`
                    : ''}
                </span>
              </>
            )}
          </button>
        </div>

        {/* Clean Single-Line Entitlement Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#E6DFD3] text-xs">
          {isGuest ? (
            <>
              <div className="text-[#5E4E41]">
                <strong className="text-[#2D2118]">游客预览模式</strong>
                <span className="mx-1.5 text-[#C5B9A8]">·</span>
                <span>免费注册后即可打印 S1 全阶段全部题目、S2–S4 数与数量及基础套装底图</span>
              </div>
              <button
                type="button"
                onClick={onGoToAccount}
                className="font-bold text-[#E85334] hover:underline whitespace-nowrap shrink-0"
              >
                去注册 / 登录 →
              </button>
            </>
          ) : userHasPro ? (
            <>
              <div className="text-[#2F6B55] font-semibold inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {authUser.role === 'admin' ? '管理员权限' : '终身打印权益会员'} · 全部 4 阶 6 模块、全套装拼搭底图及后续新题无限次打印
                </span>
              </div>
              <button
                type="button"
                onClick={onGoToAccount}
                className="text-[#6B5B4E] hover:text-[#2D2118] font-medium whitespace-nowrap shrink-0"
              >
                查看账号权益
              </button>
            </>
          ) : (
            <>
              <div className="text-[#5E4E41]">
                <strong className="text-[#2D2118]">免费注册会员</strong>
                <span className="mx-1.5 text-[#C5B9A8]">·</span>
                <span>已享 S1 全套 + 各阶段数与数量 + 基础套装免费打印，其余带锁题卡需兑换解锁</span>
              </div>
              <button
                type="button"
                onClick={() => openUpgradePrompt()}
                className="font-bold text-[#E85334] hover:underline whitespace-nowrap shrink-0"
              >
                兑换码解锁全套 →
              </button>
            </>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Stage × Module Picker & Print Settings (Independent sticky scroll) */}
          <div className="lg:col-span-5 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto bg-white rounded-2xl border border-[#E6DFD3] p-4 space-y-4">
            {/* Source Switcher + Selected Queue Trigger */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex p-1 rounded-xl bg-[#ECE5D9] overflow-x-auto max-w-full">
                <button
                  type="button"
                  onClick={() => setSourceTab('modules')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs whitespace-nowrap transition-colors ${
                    sourceTab === 'modules'
                      ? 'bg-white text-[#2D2118] font-bold shadow-xs'
                      : 'text-[#6B5B4E] font-medium'
                  }`}
                >
                  六大模块垫板（{enabledQuestions.length}）
                </button>
                <button
                  type="button"
                  onClick={() => setSourceTab('official')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs whitespace-nowrap transition-colors ${
                    sourceTab === 'official'
                      ? 'bg-white text-[#2D2118] font-bold shadow-xs'
                      : 'text-[#6B5B4E] font-medium'
                  }`}
                >
                  拼搭轮廓（{getAllChallenges().length}）
                </button>
                <button
                  type="button"
                  onClick={() => setSourceTab('custom')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs whitespace-nowrap transition-colors ${
                    sourceTab === 'custom'
                      ? 'bg-white text-[#2D2118] font-bold shadow-xs'
                      : 'text-[#6B5B4E] font-medium'
                  }`}
                >
                  自创（{customItems.length}）
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowSelectedPanel((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                  selectedItems.length > 0
                    ? 'bg-[#FEF3F0] border-[#F6D0C5] text-[#C43C20]'
                    : 'bg-[#FAF8F5] border-[#E6DFD3] text-[#6B5B4E]'
                }`}
              >
                <span className="font-mono tabular-nums">已选 {selectedItems.length} 张</span>
                {showSelectedPanel ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* Selected Queue Drawer */}
            {showSelectedPanel && (
              <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E6DFD3] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#2D2118]">已选清单（点卡片跳转对应页）</span>
                  {selectedItems.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearAllSelected}
                      className="text-[11px] font-semibold text-[#C43C20] hover:underline"
                    >
                      全部清空
                    </button>
                  )}
                </div>

                {selectedItems.length === 0 ? (
                  <p className="text-xs text-[#8A7B6B] py-2 text-center">当前暂未勾选任何垫板</p>
                ) : (
                  <div className="max-h-[168px] overflow-y-auto space-y-1.5 pr-0.5">
                    {selectedItems.map((it) => {
                      const pageOfItem = itemPageMap.get(it.id) ?? 0;
                      return (
                        <div
                          key={it.id}
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-[#EAE2D6] flex items-center justify-between gap-2 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => setPreviewPageIdx(pageOfItem)}
                            className="flex-1 text-left min-w-0 hover:text-[#E85334] transition-colors"
                          >
                            <div className="font-semibold text-[#2D2118] truncate">{it.title}</div>
                            <div className="text-[10px] font-mono tabular-nums text-[#6B5B4E]">
                              第 {pageOfItem + 1} 页 · {it.moduleTag} · {it.levelTag}
                            </div>
                          </button>
                          <button
                            type="button"
                            aria-label={`移除 ${it.title}`}
                            onClick={() => toggleSelect(it.id)}
                            className="w-7 h-7 rounded-md hover:bg-[#FEF3F0] text-[#8A7B6B] hover:text-[#C43C20] flex items-center justify-center shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Source Tab 1: Six Modules × Four Stages Physical Manipulative Mats */}
            {sourceTab === 'modules' && (
              <div className="space-y-3">
                {/* Stage Selector Row */}
                <div className="grid grid-cols-4 gap-1.5">
                  {DEVELOPMENTAL_STAGES.map((st) => {
                    const active = filterStage === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setFilterStage(st.id)}
                        className={`px-2 py-2 rounded-xl border text-center transition-colors ${
                          active
                            ? 'bg-[#2D2118] text-white border-[#2D2118]'
                            : 'bg-[#FAF8F5] text-[#5E4E41] border-[#E6DFD3] hover:bg-white'
                        }`}
                      >
                        <div className="text-xs font-extrabold">{st.id}</div>
                        <div
                          className={`text-[10px] truncate ${
                            active ? 'text-[#E8DFD2]' : 'text-[#8A7968]'
                          }`}
                        >
                          {st.name}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* 6 Module Filter Grid */}
                <div className="grid grid-cols-3 gap-1.5">
                  {MATH_MODULES.map((mod) => {
                    const docId = SHORT_MODULE_TO_DOC[mod.id];
                    const active = filterDocModule === docId;
                    const countInMod = enabledQuestions.filter(
                      (q) => q.stage === filterStage && q.module_id === docId,
                    ).length;
                    const pickedInMod = enabledQuestions.filter(
                      (q) =>
                        q.stage === filterStage &&
                        q.module_id === docId &&
                        selectedIds.includes(`q::${q.question_id}`),
                    ).length;
                    const modLockedForFree = !userHasPro && filterStage !== 'S1' && docId !== 'M01';
                    return (
                      <button
                        key={docId}
                        type="button"
                        onClick={() => setFilterDocModule(docId)}
                        className={`px-2.5 py-2 rounded-xl border text-left transition-colors ${
                          active
                            ? 'bg-[#FEF3F0] border-[#E85334] text-[#C43C20]'
                            : 'bg-white border-[#E6DFD3] text-[#5E4E41] hover:bg-[#FAF8F5]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                          <span className="truncate inline-flex items-center gap-1">
                            {modLockedForFree && (
                              <Lock className="w-3 h-3 text-[#B59F88] shrink-0" />
                            )}
                            <span className="truncate">{mod.name}</span>
                          </span>
                          <span className="font-mono tabular-nums text-[10px] opacity-80">
                            {pickedInMod > 0 ? `${pickedInMod}/${countInMod}` : countInMod}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Quick Batch Selection Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B5B4E]">
                  <span className="font-semibold text-[#2D2118]">
                    {filterStage} · {DOC_MODULE_NAMES[filterDocModule]}（{moduleStageQuestions.length} 题）
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleToggleSelectModule}
                      className={`font-semibold hover:underline ${
                        allModuleSelected ? 'text-[#C43C20]' : 'text-[#2F6B55]'
                      }`}
                    >
                      {allModuleSelected ? '取消本模块' : '全选本模块'}
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleSelectWholeStage}
                      className={`font-semibold hover:underline ${
                        allStageSelected ? 'text-[#C43C20]' : 'text-[#5E4E41]'
                      }`}
                    >
                      {allStageSelected ? `取消 ${filterStage}` : `全选 ${filterStage}(${allStageQuestions.length})`}
                    </button>
                  </div>
                </div>

                {/* Question Mats List */}
                <div className="space-y-1.5 max-h-[270px] overflow-y-auto pr-1">
                  {moduleStageQuestions.map((item, idx) => {
                    const checked = selectedIds.includes(item.id);
                    const paidOnly = isItemPaidOnly(item);
                    const lockedForFree = !isGuest && !userHasPro && paidOnly;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleSelect(item.id)}
                        className={`w-full px-3 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                          lockedForFree
                            ? 'bg-[#FAF8F5] border-[#E6DFD3] hover:border-[#D7C7B2]'
                            : checked
                            ? 'bg-[#FEF6F3] border-[#E85334]'
                            : 'bg-[#FAF8F5] border-[#E6DFD3] hover:bg-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#2D2118] truncate">
                            {idx + 1}. {item.title}
                          </div>
                          <div className="text-[11px] text-[#6B5B4E] mt-0.5 truncate">
                            {item.matTypeLabel}
                            {paidOnly && !userHasPro && (
                              <span className="text-[#C43C20] font-semibold"> · 付费权益</span>
                            )}
                          </div>
                        </div>
                        {lockedForFree ? (
                          <span className="px-2 py-1 rounded-lg bg-[#FEF3F0] text-[#C43C20] text-[10px] font-bold inline-flex items-center gap-1 shrink-0">
                            <Lock className="w-3 h-3" />
                            解锁
                          </span>
                        ) : (
                          <span
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                              checked
                                ? 'bg-[#E85334] border-[#E85334] text-white'
                                : 'bg-white border-[#CFC5B6]'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5" />}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Source Tab 2: Official Geometric Outlines */}
            {sourceTab === 'official' && (
              <div className="space-y-3">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {KITS.map((kit) => {
                    const kitPaidOnly = !isKitChallengeFreeToPrint(kit.id);
                    return (
                      <button
                        key={kit.id}
                        type="button"
                        onClick={() => setFilterKitId(kit.id)}
                        className={`shrink-0 px-2.5 py-1.5 rounded-lg text-xs border inline-flex items-center gap-1 transition-colors ${
                          filterKitId === kit.id
                            ? 'bg-[#2D2118] text-white border-[#2D2118] font-semibold'
                            : 'bg-[#FAF8F5] text-[#6B5B4E] border-[#E6DFD3]'
                        }`}
                      >
                        {kitPaidOnly && !userHasPro && <Lock className="w-3 h-3 opacity-80" />}
                        <span>{kit.name}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-xs text-[#6B5B4E]">
                  <span>
                    1:1 几何实木拼搭轮廓卡
                    {!isKitChallengeFreeToPrint(filterKitId) && !userHasPro && (
                      <span className="text-[#C43C20] font-semibold"> · 付费权益</span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleSelectKit}
                    className={`font-semibold hover:underline whitespace-nowrap ${
                      allKitSelected ? 'text-[#C43C20]' : 'text-[#2F6B55]'
                    }`}
                  >
                    {allKitSelected ? '取消全选本套' : '全选本套拼搭卡'}
                  </button>
                </div>

                <div className="space-y-1.5 max-h-[290px] overflow-y-auto pr-1">
                  {kitChallenges.map((item, idx) => {
                    const checked = selectedIds.includes(item.id);
                    const paidOnly = isItemPaidOnly(item);
                    const lockedForFree = !isGuest && !userHasPro && paidOnly;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleSelect(item.id)}
                        className={`w-full px-3 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                          lockedForFree
                            ? 'bg-[#FAF8F5] border-[#E6DFD3] hover:border-[#D7C7B2]'
                            : checked
                            ? 'bg-[#FEF6F3] border-[#E85334]'
                            : 'bg-[#FAF8F5] border-[#E6DFD3] hover:bg-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#2D2118] truncate">
                            {idx + 1}. {item.title}
                          </div>
                          <div className="text-[11px] text-[#6B5B4E] mt-0.5 font-mono tabular-nums">
                            {item.ageTag} · {item.targetU} 单位 · {(item.bounds.w * UNIT_CM).toFixed(0)}×
                            {(item.bounds.h * UNIT_CM).toFixed(0)}cm
                          </div>
                        </div>
                        {lockedForFree ? (
                          <span className="px-2 py-1 rounded-lg bg-[#FEF3F0] text-[#C43C20] text-[10px] font-bold inline-flex items-center gap-1 shrink-0">
                            <Lock className="w-3 h-3" />
                            解锁
                          </span>
                        ) : (
                          <span
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                              checked
                                ? 'bg-[#E85334] border-[#E85334] text-white'
                                : 'bg-white border-[#CFC5B6]'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5" />}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Source Tab 3: Custom Sandbox Outlines */}
            {sourceTab === 'custom' && (
              <div className="space-y-2.5">
                {customItems.length === 0 ? (
                  <div className="p-6 rounded-xl bg-[#FAF8F5] border border-dashed border-[#DFD5C5] text-center space-y-1.5">
                    <p className="text-sm font-semibold text-[#2D2118]">还没有自创拼搭底图</p>
                    <p className="text-xs text-[#6B5B4E]">
                      去「自由拼搭」自由拼出图案，点击「生成 1:1 打印卡」即可保存并在这里排版导出。
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between text-xs text-[#6B5B4E]">
                      <span>已保存的自创底图</span>
                      <button
                        type="button"
                        onClick={handleToggleSelectCustom}
                        className={`font-semibold hover:underline ${
                          allCustomSelected ? 'text-[#C43C20]' : 'text-[#2F6B55]'
                        }`}
                      >
                        {allCustomSelected ? '取消全选' : '全选自创'}
                      </button>
                    </div>
                    <div className="space-y-1.5 max-h-[290px] overflow-y-auto pr-1">
                      {customItems.map((item) => {
                        const checked = selectedIds.includes(item.id);
                        return (
                          <div
                            key={item.id}
                            className={`px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                              checked ? 'bg-[#FEF6F3] border-[#E85334]' : 'bg-[#FAF8F5] border-[#E6DFD3]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => toggleSelect(item.id)}
                              className="flex-1 text-left min-w-0"
                            >
                              <div className="text-xs font-bold text-[#2D2118] truncate">{item.title}</div>
                              <div className="text-[11px] text-[#6B5B4E] mt-0.5 font-mono tabular-nums">
                                {item.levelTag} · {item.targetU} 单位 · {(item.bounds.w * UNIT_CM).toFixed(0)}×
                                {(item.bounds.h * UNIT_CM).toFixed(0)}cm
                              </div>
                            </button>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                aria-label="删除自创底图"
                                onClick={() => {
                                  setSelectedIds((prev) => prev.filter((x) => x !== item.id));
                                  onDeleteCustomCard(item.id);
                                }}
                                className="min-w-[32px] min-h-[32px] rounded-lg hover:bg-[#FDF2EE] text-[#A24E37] flex items-center justify-center"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleSelect(item.id)}
                                className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                                  checked
                                    ? 'bg-[#E85334] border-[#E85334] text-white'
                                    : 'bg-white border-[#CFC5B6]'
                                }`}
                              >
                                {checked && <Check className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Layout Scale, Color & Parent Setup Guide Toggles */}
            <div className="pt-3 border-t border-[#EFE9DF] space-y-3.5">
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#2D2118]">
                  <Scissors className="w-3.5 h-3.5 text-[#6B5B4E]" />
                  纸面比例与排版模式
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {(
                    [
                      ['a5-single', 'A5 纸直打', '默认 · 1 卡 1 张 A5 实寸'],
                      ['a4-true-1to1', 'A4 1:1', 'A4 纸实寸 · 3cm 严格对齐'],
                      ['a4-compact', 'A4 紧凑排版', 'A4 每页拼 4 卡省纸'],
                    ] as [PaperPackingMode, string, string][]
                  ).map(([m, title, sub]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setPaperMode(m);
                        setPreviewPageIdx(0);
                      }}
                      className={`p-2 rounded-xl border text-left transition-colors ${
                        paperMode === m
                          ? 'bg-[#2D2118] text-white border-[#2D2118]'
                          : 'bg-[#FAF8F5] text-[#2D2118] border-[#E6DFD3] hover:bg-white'
                      }`}
                    >
                      <div className="text-xs font-bold leading-tight">{title}</div>
                      <div
                        className={`text-[10px] mt-0.5 ${
                          paperMode === m ? 'text-[#E8DFD2]' : 'text-[#6B5B4E]'
                        }`}
                      >
                        {sub}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#2D2118]">
                  <Palette className="w-3.5 h-3.5 text-[#6B5B4E]" />
                  打印色彩
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPrintTheme('color')}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                      printTheme === 'color'
                        ? 'bg-[#FEF3F0] text-[#C43C20] border-[#E85334]'
                        : 'bg-[#FAF8F5] text-[#6B5B4E] border-[#E6DFD3]'
                    }`}
                  >
                    彩色高清
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintTheme('bw')}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                      printTheme === 'bw'
                        ? 'bg-[#2D2118] text-white border-[#2D2118]'
                        : 'bg-[#FAF8F5] text-[#6B5B4E] border-[#E6DFD3]'
                    }`}
                  >
                    黑白省墨
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-[#2D2118] pt-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#2D2118] mb-1">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#6B5B4E]" />
                  纸面辅助设置
                </div>
                <label className="flex items-center justify-between cursor-pointer py-1">
                  <span>在底图边缘印出浅色「家长摆题指引」</span>
                  <input
                    type="checkbox"
                    checked={showParentSetupGuide}
                    onChange={(e) => setShowParentSetupGuide(e.target.checked)}
                    className="w-4 h-4 accent-[#E85334]"
                  />
                </label>
                {sourceTab !== 'modules' && (
                  <>
                    <label className="flex items-center justify-between cursor-pointer py-1">
                      <span>拼搭底图保留 3cm 对齐网格线</span>
                      <input
                        type="checkbox"
                        checked={showGrid}
                        onChange={(e) => setShowGrid(e.target.checked)}
                        className="w-4 h-4 accent-[#E85334]"
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer py-1">
                      <span>拼搭底图印出内部虚线分割提示</span>
                      <input
                        type="checkbox"
                        checked={showHints}
                        onChange={(e) => setShowHints(e.target.checked)}
                        className="w-4 h-4 accent-[#E85334]"
                      />
                    </label>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Live Paginated Paper Preview (Locked in view while scrolling left) */}
          <div className="lg:col-span-7 lg:sticky lg:top-20 bg-[#F3EFE8] rounded-2xl border border-[#E6DFD3] p-4 sm:p-6 flex flex-col items-center gap-4">
            <div className="w-full flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-[#5E4E41]">
                <span className="font-bold text-[#2D2118]">{paperLabel}成品预览</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>{showParentSetupGuide ? '含边缘家长摆题指引' : '纯空白宝宝操作垫'}</span>
              </div>

              {printSheets.length > 0 && (
                <div className="inline-flex items-center gap-1.5 bg-white px-2 py-1 rounded-xl border border-[#E6DFD3]">
                  <button
                    type="button"
                    aria-label="上一页"
                    disabled={previewPageIdx <= 0}
                    onClick={() => setPreviewPageIdx((p) => Math.max(0, p - 1))}
                    className="w-7 h-7 rounded-lg hover:bg-[#FAF8F5] disabled:opacity-30 flex items-center justify-center text-[#2D2118]"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-mono tabular-nums font-bold text-[#2D2118] px-1.5">
                    第 {previewPageIdx + 1} / {printSheets.length} 页
                  </span>
                  <button
                    type="button"
                    aria-label="下一页"
                    disabled={previewPageIdx >= printSheets.length - 1}
                    onClick={() => setPreviewPageIdx((p) => Math.min(printSheets.length - 1, p + 1))}
                    className="w-7 h-7 rounded-lg hover:bg-[#FAF8F5] disabled:opacity-30 flex items-center justify-center text-[#2D2118]"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {printSheets.length > 1 && (
              <div className="w-full overflow-x-auto pb-1">
                <div className="flex items-center gap-1.5 w-max mx-auto px-1">
                  {printSheets.map((_, idx) => (
                    <button
                      key={idx}
                      ref={(el) => {
                        pageBtnRefs.current[idx] = el;
                      }}
                      type="button"
                      onClick={() => setPreviewPageIdx(idx)}
                      className={`shrink-0 min-w-[30px] h-7 px-2 rounded-lg text-xs font-mono tabular-nums border transition-colors ${
                        previewPageIdx === idx
                          ? 'bg-[#E85334] text-white border-[#E85334] font-bold'
                          : 'bg-white text-[#6B5B4E] border-[#E6DFD3] hover:text-[#2D2118]'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Simulated Physical Paper Preview */}
            <div
              className={`w-full bg-white rounded-lg border border-[#DCD4C8] shadow-[0_8px_24px_rgba(45,33,24,0.08)] flex flex-col justify-between transition-all ${
                paperMode === 'a5-single'
                  ? 'max-w-[560px] aspect-[210/148] p-4 sm:p-5'
                  : 'max-w-[490px] aspect-[210/297] p-4 sm:p-5'
              }`}
            >
              {!currentPreviewSheet ? (
                <div className="m-auto text-center space-y-1.5 px-4">
                  <p className="text-sm font-bold text-[#2D2118]">暂未选择打印卡片</p>
                  <p className="text-xs text-[#8A7B6B]">
                    请在左侧按阶段与模块勾选实物垫板，系统会自动按 1:1 实寸排好版面。
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex-1 flex flex-col justify-between gap-2.5 min-h-0">
                    {currentPreviewSheet.rows.map((row, rIdx) => (
                      <div
                        key={rIdx}
                        className={`flex-1 min-h-0 flex flex-col ${
                          rIdx > 0 ? 'pt-2.5 border-t border-dashed border-[#CFC6BA]' : ''
                        }`}
                      >
                        {row.kind === 'pair' ? (
                          <div className="flex-1 grid grid-cols-2 divide-x divide-dashed divide-[#CFC6BA] min-h-0">
                            {row.items.map((item, cIdx) => (
                              <div
                                key={item.id}
                                className={`flex flex-col justify-between min-h-0 ${
                                  cIdx === 0 ? 'pr-2.5' : 'pl-2.5'
                                }`}
                              >
                                <div className="space-y-0.5">
                                  <div className="flex items-center justify-between gap-1 text-[8.5px]">
                                    <span className={`font-bold truncate ${isColor ? 'text-[#E85334]' : 'text-[#4A443E]'}`}>
                                      {item.moduleTag} · {item.ageTag}
                                    </span>
                                  </div>
                                  <div className="text-[10.5px] font-extrabold text-[#1A1410] truncate">
                                    {item.title}
                                  </div>
                                </div>

                                <div className="my-auto py-1 flex items-center justify-center overflow-hidden">
                                  {item.kind === 'question' && item.question ? (
                                    <ManipulativePrintMatSvg
                                      question={item.question}
                                      theme={printTheme}
                                      renderMode="screen-preview"
                                    />
                                  ) : (
                                    <CleanOutlineSvg
                                      item={item}
                                      options={printOpts}
                                      scalePxPerU={24}
                                      maxWidthU={2.8}
                                    />
                                  )}
                                </div>

                                {showParentSetupGuide && (
                                  <p className="text-[8px] text-[#8A7968] leading-tight line-clamp-2 pt-1 border-t border-[#F0EAE2]">
                                    {item.parentSetupGuide}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          row.items.map((item) => (
                            <div key={item.id} className="flex-1 flex flex-col justify-between min-h-0">
                              <div className="space-y-0.5">
                                <div className="flex items-center justify-between gap-2 text-[9.5px]">
                                  <span className={`font-bold ${isColor ? 'text-[#E85334]' : 'text-[#4A443E]'}`}>
                                    抱抱羊 · {item.moduleTag} · {item.ageTag}
                                  </span>
                                  <span className="font-mono text-[#6B5B4E]">{item.levelTag}</span>
                                </div>
                                <h3 className="text-xs sm:text-[13px] font-extrabold text-[#1A1410]">
                                  {item.title}
                                </h3>
                                <p className="text-[10px] text-[#4A4036] leading-snug line-clamp-2">
                                  {item.desc}
                                </p>
                              </div>

                              <div className="my-auto py-1.5 flex items-center justify-center overflow-hidden">
                                {item.kind === 'question' && item.question ? (
                                  <ManipulativePrintMatSvg
                                    question={item.question}
                                    theme={printTheme}
                                    renderMode="screen-preview"
                                  />
                                ) : (
                                  <CleanOutlineSvg
                                    item={item}
                                    options={printOpts}
                                    scalePxPerU={paperMode === 'a5-single' ? 36 : 28}
                                    maxWidthU={6.0}
                                  />
                                )}
                              </div>

                              {showParentSetupGuide && (
                                <div className="text-[9px] text-[#7A6B5D] bg-[#FAF8F5] px-2.5 py-1.5 rounded-md leading-snug border border-[#EFE9DF]">
                                  <div>{item.parentSetupGuide}</div>
                                </div>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Minimal Single-Line Page Number Footer (matches exported PDF) */}
                  <div className="pt-1.5 mt-2 border-t border-[#ECE7DF] flex items-center justify-between gap-2 shrink-0 text-[9px] text-[#8A7E72]">
                    <span>
                      抱抱羊·数感启蒙 ·{' '}
                      {paperMode === 'a4-compact' ? 'A4 紧凑排版操作垫板' : '1:1 实物操作垫板'}
                    </span>
                    <span className="font-mono tabular-nums">
                      第 {previewPageIdx + 1} / {printSheets.length} 页
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Print & Calibration Instructions Banner (strictly consistent with selected paperMode) */}
            <div className="w-full max-w-[560px] rounded-xl bg-white border border-[#E6DFD3] px-3.5 py-2.5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-[#2D2118]">
                    {paperMode === 'a4-compact' ? 'A4 紧凑排版打印说明' : '1:1 实寸打印校验说明'}
                  </span>
                  <UnitTipPopover align="left" />
                </div>
                {shopEnabled && (
                  <button
                    type="button"
                    onClick={() => onOpenShopDrawer(filterKitId)}
                    className="text-xs font-semibold text-[#2D2118] hover:text-[#E85334] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 text-[#E85334]" />
                    选购 3cm 实木积木 →
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[#6B5B4E] leading-relaxed">
                {paperMode === 'a4-compact'
                  ? '当前为 A4 紧凑排版（每页最多 4 张缩略垫板），适合快速预览或离线翻看题卡，非 1:1 实体尺寸；如需将 3cm 实木积木直接摆在纸面上，请切换左侧「A5 纸直打」或「A4 1:1」。'
                  : '1:1 实寸比例为 1 单位 = 30mm（每格 3×3cm）。在浏览器打印或导出 PDF 窗口中，请选择「缩放：实际大小 / 100%」（取消“适合可打印区域”）；印出后把 1 块 1 单位方块放进任意 3×3cm 格内，四边重合即精准。'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ==================== TRUE 1:1 PHYSICAL PRINT DOM (visible ONLY in @media print) ==================== */}
      <div className="print-only-sheet-root">
        {exportablePrintSheets.length === 0 ? (
          <div
            style={{
              padding: '24mm 16mm',
              textAlign: 'center',
              fontSize: '12pt',
              color: '#5E4E41',
            }}
          >
            {isGuest
              ? '请先注册并登录抱抱羊家长账号后再使用 1:1 打印底图功能。'
              : '当前所选底图包含未解锁的付费权益题目，请激活兑换码后导出打印。'}
          </div>
        ) : (
          exportablePrintSheets.map((sheet, pIdx) => {
          const isA5 = sheet.paper === 'a5';
          const pageW = '210mm';
          const pageH = isA5 ? '147.5mm' : '296mm';
          const pagePad = isA5 ? '6.5mm 9mm' : '7mm 10mm';

          return (
            <div
              key={`sheet-${pIdx}`}
              className="print-sheet-page"
              style={{
                width: pageW,
                height: pageH,
                padding: pagePad,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                boxSizing: 'border-box',
                backgroundColor: '#FFFFFF',
              }}
            >
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: sheet.rows.length === 1 ? 'flex-start' : 'space-between',
                  minHeight: 0,
                }}
              >
                {sheet.rows.map((row, rIdx) => (
                  <div
                    key={rIdx}
                    style={{
                      flex: sheet.rows.length === 1 ? '1 1 auto' : `${row.estimatedMm} 0 auto`,
                      display: 'flex',
                      flexDirection: 'column',
                      borderTop: rIdx > 0 ? '0.35mm dashed #C4BBB0' : undefined,
                      paddingTop: rIdx > 0 ? '3.5mm' : undefined,
                      marginTop: rIdx > 0 ? '3.5mm' : undefined,
                      minHeight: 0,
                    }}
                  >
                    {row.kind === 'pair' ? (
                      <div
                        style={{
                          flex: 1,
                          display: 'grid',
                          gridTemplateColumns: '1fr 1fr',
                          minHeight: 0,
                        }}
                      >
                        {row.items.map((item, cIdx) => (
                          <div
                            key={item.id}
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              borderLeft: cIdx > 0 ? '0.35mm dashed #C4BBB0' : undefined,
                              paddingLeft: cIdx > 0 ? '4mm' : undefined,
                              paddingRight: cIdx === 0 ? '4mm' : undefined,
                              boxSizing: 'border-box',
                            }}
                          >
                            <div>
                              <div
                                style={{
                                  fontSize: '7pt',
                                  color: isColor ? '#E85334' : '#4A443E',
                                  fontWeight: 700,
                                }}
                              >
                                抱抱羊 · {item.moduleTag} · {item.ageTag}
                              </div>
                              <div style={{ fontSize: '10pt', fontWeight: 800, color: '#1A1410', marginTop: '0.6mm' }}>
                                {item.title}
                              </div>
                              <div style={{ fontSize: '7.5pt', color: '#4A4036', marginTop: '0.5mm', lineHeight: 1.3 }}>
                                {item.desc}
                              </div>
                            </div>

                            <div
                              style={{
                                flex: 1,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                padding: '1.5mm 0',
                              }}
                            >
                              {item.kind === 'question' && item.question ? (
                                <ManipulativePrintMatSvg
                                  question={item.question}
                                  theme={printTheme}
                                  renderMode="compact-print"
                                  compactScale={0.48}
                                />
                              ) : (
                                <CleanOutlineSvg item={item} options={printOpts} maxWidthU={2.8} />
                              )}
                            </div>

                            {showParentSetupGuide && (
                              <div
                                style={{
                                  fontSize: '6.8pt',
                                  color: '#7A6F64',
                                  lineHeight: 1.3,
                                  borderTop: '0.2mm solid #ECE6DE',
                                  paddingTop: '1.2mm',
                                }}
                              >
                                {item.parentSetupGuide}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      row.items.map((item) => (
                        <div
                          key={item.id}
                          style={{
                            flex: 1,
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            minHeight: 0,
                          }}
                        >
                          <div style={{ flexShrink: 0 }}>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'baseline',
                                gap: '3mm',
                              }}
                            >
                              <div
                                style={{
                                  fontSize: '8pt',
                                  fontWeight: 700,
                                  color: isColor ? '#E85334' : '#4A443E',
                                }}
                              >
                                抱抱羊 · {item.moduleTag} · {item.ageTag}
                              </div>
                              <div style={{ fontSize: '7.5pt', color: '#6B5B4E' }}>{item.levelTag}</div>
                            </div>
                            <div style={{ fontSize: '12pt', fontWeight: 800, color: '#1A1410', marginTop: '0.8mm' }}>
                              {item.title}
                            </div>
                            <div style={{ fontSize: '8.5pt', color: '#4A4036', marginTop: '0.6mm', lineHeight: 1.35 }}>
                              {item.desc}
                            </div>
                          </div>

                          <div
                            style={{
                              flex: 1,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: '1.8mm 0',
                            }}
                          >
                            {item.kind === 'question' && item.question ? (
                              <ManipulativePrintMatSvg
                                question={item.question}
                                theme={printTheme}
                                renderMode="true-1to1"
                              />
                            ) : (
                              <CleanOutlineSvg item={item} options={printOpts} maxWidthU={6.0} />
                            )}
                          </div>

                          {showParentSetupGuide && (
                            <div
                              style={{
                                flexShrink: 0,
                                fontSize: '7.5pt',
                                color: '#786D63',
                                background: isColor ? '#FAF8F5' : '#F6F5F3',
                                padding: '1.5mm 2.6mm',
                                borderRadius: '1.2mm',
                                border: '0.2mm solid #EAE2D6',
                                lineHeight: 1.35,
                              }}
                            >
                              {item.parentSetupGuide}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                ))}
              </div>

              {/* Minimal Single-Line Footer (frees ~30mm per page compared to old 3×3cm calibration box) */}
              <div
                style={{
                  flexShrink: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderTop: '0.2mm solid #E5DFD6',
                  paddingTop: '1.6mm',
                  marginTop: '2.2mm',
                  fontSize: '7pt',
                  color: '#8A7E72',
                }}
              >
                <span>
                  抱抱羊·数感启蒙 ·{' '}
                  {paperMode === 'a4-compact'
                    ? 'A4 紧凑排版操作垫板'
                    : '1:1 实寸实物操作垫板（1 单位 = 30mm）'}
                </span>
                <span style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' }}>
                  第 {pIdx + 1} / {exportablePrintSheets.length} 页
                </span>
              </div>
            </div>
          );
        })
        )}
      </div>

      {/* Registration / Paid Print Unlock Modal */}
      <PrintUnlockModal
        open={unlockModal.open}
        mode={unlockModal.mode}
        contextLabel={unlockModal.contextLabel}
        authUser={authUser}
        purchaseConfig={printPurchaseConfig}
        onClose={() => setUnlockModal((prev) => ({ ...prev, open: false }))}
        onGoToAccount={onGoToAccount}
        onAuthChange={onAuthChange}
        onNotify={onNotify}
      />
    </>
  );
};
