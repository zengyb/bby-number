import React from 'react';
import { PIECE_DEFS, UNIT_MM } from '../data/kits';
import { PieceType, StructuredQuestion } from '../types/moduwood';
import { isStackedLengthCompare } from '../utils/questionSanitizer';
import { MeasuredObjectIllustration } from './MeasuredObjectSvg';

export interface ManipulativeMatInfo {
  setupText: string;
  materialsText: string;
  matTypeLabel: string;
  /** Physical bounding dimensions in mm for true 1:1 scale */
  widthMm: number;
  heightMm: number;
}

function summarizePieces(pieces: PieceType[]): string {
  const counts = new Map<PieceType, number>();
  pieces.forEach((p) => counts.set(p, (counts.get(p) || 0) + 1));
  return Array.from(counts.entries())
    .map(([pt, n]) => `${n} 块${PIECE_DEFS[pt]?.shortName || pt}`)
    .join(' + ');
}

function getPieceSpanU(pt: PieceType): number {
  return pt === 'bar_3u' ? 3 : pt === 'bar_2u' || pt === 'cyl_2u' || pt === 'wedge_1u' ? 2 : 1;
}

function inferPatternRuleLabel(seq: Array<PieceType | null>): string {
  const filled = seq.filter((p): p is PieceType => Boolean(p));
  if (filled.length < 3) return 'ABAB';
  if (
    seq.length >= 4 &&
    seq[0] &&
    seq[1] &&
    seq[2] &&
    seq[3] &&
    seq[0] !== seq[1] &&
    seq[1] === seq[2] &&
    seq[2] !== seq[3] &&
    seq[0] !== seq[3]
  ) {
    return 'ABBC';
  }
  const distinct = Array.from(new Set(filled));
  if (distinct.length >= 3) return 'ABC';
  if (filled.length >= 4 && filled[0] === filled[1] && filled[2] === filled[3]) return 'AABB';
  if (filled[0] === filled[1] && filled[1] !== filled[2]) return 'AAB';
  if (filled[0] !== filled[1] && filled[1] === filled[2]) return 'ABB';
  return 'ABAB';
}

/**
 * Split SVG label text into up to `maxLines` lines based on visual width units
 * (CJK = 1.0, ASCII/digits = 0.58) so labels never truncate mid-phrase.
 */
function wrapSvgText(text: string, maxUnitsPerLine: number, maxLines = 2): string[] {
  const clean = text.trim();
  if (!clean) return [''];

  const charUnits = (ch: string) =>
    /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(ch) ? 1.0 : 0.58;
  const measure = (s: string) => {
    let sum = 0;
    for (const ch of s) sum += charUnits(ch);
    return sum;
  };

  if (measure(clean) <= maxUnitsPerLine) return [clean];

  const lines: string[] = [];
  let remaining = clean;

  for (let lineIdx = 0; lineIdx < maxLines; lineIdx++) {
    if (!remaining) break;
    if (lineIdx === maxLines - 1) {
      if (measure(remaining) <= maxUnitsPerLine + 0.5) {
        lines.push(remaining);
      } else {
        let acc = '';
        let u = 0;
        for (const ch of remaining) {
          const cu = charUnits(ch);
          if (u + cu > maxUnitsPerLine - 0.8) break;
          acc += ch;
          u += cu;
        }
        lines.push(`${acc.trimEnd()}…`);
      }
      break;
    }

    let cutIdx = 0;
    let u = 0;
    let lastGoodBreak = -1;
    for (let i = 0; i < remaining.length; i++) {
      const ch = remaining[i];
      const cu = charUnits(ch);
      if (u + cu > maxUnitsPerLine) break;
      u += cu;
      cutIdx = i + 1;
      if (ch === ' ' || ch === '、' || ch === '，' || ch === '：' || ch === '+' || ch === '）') {
        lastGoodBreak = i + 1;
      }
    }

    const splitAt =
      lastGoodBreak >= Math.floor(cutIdx * 0.55) ? lastGoodBreak : Math.max(1, cutIdx);
    lines.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }

  return lines.length > 0 ? lines : [clean];
}

const VIEW_CN: Record<string, string> = {
  frontview: '正面（站在红边前平视）',
  topview: '头顶俯视（从正上方往下看）',
  leftview: '左侧平视',
  rightview: '右侧平视',
};

const VIEW_SHORT_CN: Record<string, string> = {
  frontview: '正面视图',
  topview: '头顶俯视图',
  leftview: '左侧视图',
  rightview: '右侧视图',
};

interface PrintTowerViewOption {
  id: string;
  isCorrect: boolean;
  topGrid?: boolean[][];
  bars?: number[];
}

function buildPrintTowerViewOptions(heights: number[][], ask: string): PrintTowerViewOption[] {
  const rows = heights.length;
  const cols = heights[0]?.length || 2;
  const sum = heights.flat().reduce((a, b) => a + b, 0);

  if (ask === 'topview') {
    const correctGrid = heights.map((r) => r.map((v) => v > 0));
    const sig = (g: boolean[][]) => g.map((r) => r.map((v) => (v ? '1' : '0')).join('')).join('|');
    const seen = new Set<string>([sig(correctGrid)]);
    const opts: PrintTowerViewOption[] = [{ id: 'opt-0', isCorrect: true, topGrid: correctGrid }];

    const candidates: boolean[][][] = [];
    // Keep same rows x cols dimensions so shape alone doesn't give away the answer
    if (rows === cols) {
      candidates.push(
        Array.from({ length: rows }, (_, r) =>
          Array.from({ length: cols }, (_, c) => correctGrid[rows - 1 - c][r]),
        ),
      );
    }
    candidates.push(
      // Vertical mirror (front/back swap — very common child misconception)
      [...correctGrid].reverse().map((r) => [...r]),
      // Horizontal mirror (left/right swap)
      correctGrid.map((r) => [...r].reverse()),
      // Toggle one cell variants
      correctGrid.map((r, ri) => r.map((v, ci) => (ri === 0 && ci === 0 ? !v : v))),
      correctGrid.map((r, ri) => r.map((v, ci) => (ri === rows - 1 && ci === cols - 1 ? !v : v))),
      correctGrid.map((r, ri) => r.map((v, ci) => (ri === 0 && ci === cols - 1 ? !v : v))),
      correctGrid.map((r, ri) => r.map((v, ci) => (ri === rows - 1 && ci === 0 ? !v : v))),
    );

    for (const cand of candidates) {
      if (opts.length >= 3) break;
      const s = sig(cand);
      if (!seen.has(s) && cand.flat().some(Boolean)) {
        seen.add(s);
        opts.push({ id: `opt-${opts.length}`, isCorrect: false, topGrid: cand });
      }
    }

    const rot = (sum + 1) % opts.length;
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
  const opts: PrintTowerViewOption[] = [{ id: 'opt-0', isCorrect: true, bars: correctBars }];
  const variants: number[][] = [
    [...correctBars].reverse(),
    correctBars.map((v, i) => (i === 0 ? Math.max(1, v - 1) : Math.min(3, v + 1))),
    correctBars.map((v, i) => (i === correctBars.length - 1 ? Math.min(3, v + 1) : Math.max(1, v - 1))),
    correctBars.map((v, i) => (i === 0 ? Math.min(3, v + 1) : v)),
    correctBars.map((v, i) => (i === correctBars.length - 1 ? Math.max(1, v - 1) : Math.min(3, v + 1))),
    correctBars.map((v) => Math.max(1, v)),
  ];

  for (const v of variants) {
    if (opts.length >= 3) break;
    const key = v.join(',');
    if (!seen.has(key) && v.every((n) => n >= 0 && n <= 4) && v.some((n) => n > 0)) {
      seen.add(key);
      opts.push({ id: `opt-${opts.length}`, isCorrect: false, bars: v });
    }
  }

  const askOffset = ask === 'frontview' ? 1 : ask === 'leftview' ? 2 : 0;
  const rot = (sum + askOffset) % opts.length;
  return [...opts.slice(rot), ...opts.slice(0, rot)];
}

function buildPrintTowerCountChoices(total: number, rawChoices: unknown): number[] {
  const nums = new Set<number>();
  if (Array.isArray(rawChoices)) {
    for (const item of rawChoices) {
      const n = Number(item);
      if (Number.isFinite(n) && n > 0) nums.add(Math.round(n));
    }
  }
  nums.add(total);
  const fallbacks = [total - 1, total + 1, total + 2, total - 2, total + 3];
  for (const n of fallbacks) {
    if (nums.size >= 4) break;
    if (n > 0) nums.add(n);
  }
  return Array.from(nums)
    .sort((a, b) => a - b)
    .slice(0, 4);
}

type SingleChoiceVariant =
  | 'distance_houses'
  | 'compare_roads'
  | 'stability_towers'
  | 'pier_stability'
  | 'tri_merge'
  | 'bridge_combos'
  | 'complement_pairs'
  | 'odd_one_out'
  | 'rule_breaker'
  | 'house_designs'
  | 'measure_predict'
  | 'order_deduce'
  | 'design_5u_cyl'
  | 'generic';

function resolveSingleChoiceVariant(q: StructuredQuestion): SingleChoiceVariant {
  const st = q.initial_state || {};
  const vk = String(st.visualKind || '');
  if (vk === 'distance_houses') return 'distance_houses';
  if (vk === 'compare_roads') return 'compare_roads';
  if (vk === 'stability_towers') return 'stability_towers';
  if (vk === 'tri_merge') return 'tri_merge';
  if (vk === 'bridge_combos') return 'bridge_combos';
  if (vk === 'complement_pairs') return 'complement_pairs';
  if (vk === 'odd_one_out') return 'odd_one_out';
  if (vk === 'rule_breaker') return 'rule_breaker';
  if (vk === 'house_designs') return 'house_designs';

  if (q.question_id === 'M04-S3-0005' || q.title.includes('桥墩')) return 'pier_stability';
  if (q.question_id === 'M05-S4-0006' || q.title.includes('不量直接猜')) return 'measure_predict';
  if (q.question_id === 'M06-S3-0005' || q.title.includes('排队顺序推理')) return 'order_deduce';
  if (q.question_id === 'M06-S4-0006' || q.title.includes('总长 5 单位')) return 'design_5u_cyl';
  return 'generic';
}

export function getManipulativeMatInfo(q: StructuredQuestion): ManipulativeMatInfo {
  const st = q.initial_state || {};
  const type = q.interaction.type;

  const matList =
    q.materials && q.materials.length > 0
      ? q.materials
          .map((m) => {
            const name = m.piece_type ? PIECE_DEFS[m.piece_type]?.shortName || m.piece_type : '实木积木';
            return `${m.count} 块${name}`;
          })
          .join('、')
      : '1 单位方块等常见实木积木';

  switch (type) {
    case 'scale_compare': {
      const lp = (st.leftPieces as PieceType[]) || ['cube_1u'];
      const rp = (st.rightPieces as PieceType[]) || ['cube_1u', 'cube_1u'];
      if (isStackedLengthCompare(q)) {
        const sumW = (arr: PieceType[]) => arr.reduce((acc, pt) => acc + getPieceSpanU(pt), 0);
        const maxU = Math.max(sumW(lp), sumW(rp));
        const trackUnits = Math.min(6, Math.max(5, Math.ceil(maxU)));
        const trackW = trackUnits * UNIT_MM;
        return {
          matTypeLabel: '1:1 长龙比长短双轨垫',
          materialsText: `${summarizePieces(lp)}（上排）；${summarizePieces(rp)}（下排）`,
          setupText: `家长摆题：上排紧贴左侧起跑线首尾相接摆出「${summarizePieces(lp)}」，下排同样从起跑线摆出「${summarizePieces(rp)}」，请孩子直接对比哪一排更长。`,
          widthMm: trackW + 10,
          heightMm: 96,
        };
      }
      return {
        matTypeLabel: '双盘实物对比垫',
        materialsText: `${summarizePieces(lp)}（左盘）；${summarizePieces(rp)}（右盘）`,
        setupText: `家长摆题：在左盘放入「${summarizePieces(lp)}」，右盘放入「${summarizePieces(rp)}」，请孩子不用纸笔、直接观察比大小。`,
        widthMm: 176,
        heightMm: 78,
      };
    }

    case 'conservation_compare': {
      const tc = Number(st.topCount ?? 4);
      const bc = Number(st.bottomCount ?? 4);
      return {
        matTypeLabel: '1:1 数量守恒双轨垫',
        materialsText: `${tc + bc} 块 1 单位方块`,
        setupText: `家长摆题：上排紧凑格放 ${tc} 块 1 单位方块，下排拉宽格放 ${bc} 块 1 单位方块，引导孩子不受队伍长短迷惑判断多少。`,
        widthMm: 188,
        heightMm: 82,
      };
    }

    case 'drag_count': {
      const tc = Number(st.targetCount ?? q.success_rule.answer ?? 4);
      const displayMode = String(st.displayMode || 'number');
      const cols = 5;
      const rows = tc <= 5 ? 1 : 2;
      const hasVisualCard =
        displayMode === 'dots_only' ||
        displayMode === 'dots' ||
        displayMode === 'number_and_dots' ||
        displayMode === 'blocks';
      const cardExtraH = hasVisualCard ? (tc <= 5 ? 24 : 30) : 0;
      const isDotOnly = displayMode === 'dots_only' || displayMode === 'dots';
      return {
        matTypeLabel: isDotOnly
          ? rows === 2
            ? '1:1 点阵十格点数垫'
            : '1:1 点阵五格点数垫'
          : rows === 2
          ? '1:1 十格阵点数垫'
          : '1:1 五格阵点数垫',
        materialsText: `至少 ${tc + 2} 块 1 单位方块`,
        setupText: isDotOnly
          ? `家长摆题：将一堆 1 单位方块放在垫板旁，请孩子先数上方点阵卡片（共 ${tc} 个圆点），再边数边把同样多的积木放进 3×3cm 格子中。`
          : `家长摆题：将一堆 1 单位方块放在垫板旁，请孩子按目标数「${tc}」一边点数一边把积木放进 3×3cm 格子中。`,
        widthMm: cols * UNIT_MM + 16,
        heightMm: rows * UNIT_MM + 20 + cardExtraH,
      };
    }

    case 'basket_decompose': {
      const total = Number(st.total ?? 5);
      const minPer = Number(st.min_per_basket ?? q.success_rule.min_per_basket ?? 1);
      const req = Number(q.success_rule.required_solution_count ?? 2);
      return {
        matTypeLabel: '双篮分合实操垫',
        materialsText: `${total} 块 1 单位方块`,
        setupText: `家长摆题：先将 ${total} 块 1 单位方块放在上方总盘，请孩子分进左右两篮（每篮至少 ${minPer} 块），找出 ${req} 种分法并口述或记录。`,
        widthMm: 176,
        heightMm: 100,
      };
    }

    case 'missing_part': {
      const start = Number(st.startCount ?? 2);
      const target = Math.min(10, Math.max(start + 1, Number(st.targetCount ?? 5)));
      const useTwoRows = target > 6;
      const cols = useTwoRows ? 5 : Math.max(target, 4);
      const rows = useTwoRows ? 2 : 1;
      return {
        matTypeLabel: useTwoRows ? '1:1 凑十补缺格阵垫' : '1:1 补齐缺口格轨垫',
        materialsText: `${target} 块 1 单位方块`,
        setupText: `家长摆题：先在实线「原有」格放入 ${start} 块 1 单位方块，${target - start} 个虚线空位留空，请孩子添积木补齐至 ${target} 块。`,
        widthMm: cols * UNIT_MM + 16,
        heightMm: rows * UNIT_MM + 20,
      };
    }

    case 'balance_equalize': {
      const lc = Number(st.left_count ?? st.leftCount ?? 2);
      const rc = Number(st.right_count ?? st.rightCount ?? 6);
      return {
        matTypeLabel: '移多补少天平垫',
        materialsText: `${lc + rc} 块 1 单位方块`,
        setupText: `家长摆题：左盘放 ${lc} 块、右盘放 ${rc} 块 1 单位方块，请孩子从多的一边搬到少的一边，直到两边一样多。`,
        widthMm: 176,
        heightMm: 80,
      };
    }

    case 'predict_change': {
      const lc = Number(st.leftCount ?? 5);
      const rc = Number(st.rightCount ?? 4);
      const side = String(st.deltaSide || 'right') === 'left' ? '左盘' : '右盘';
      const delta = Number(st.deltaAmount ?? 2);
      const act = delta >= 0 ? `再添 ${delta} 块` : `拿走 ${Math.abs(delta)} 块`;
      return {
        matTypeLabel: '预测增减双盘垫',
        materialsText: `${lc + rc + Math.max(0, delta)} 块 1 单位方块`,
        setupText: `家长摆题：先在左盘放 ${lc} 块、右盘放 ${rc} 块，先让孩子猜「若给${side}${act}谁更多」，说完再动手操作验证。`,
        widthMm: 176,
        heightMm: 78,
      };
    }

    case 'grid_position': {
      const rows = Number(st.rows ?? 3);
      const cols = Number(st.cols ?? 3);
      const ref = (st.reference as { r: number; c: number; label: string }) || {
        r: 1,
        c: 1,
        label: '参照物',
      };
      return {
        matTypeLabel: `1:1 ${rows}×${cols} 方位坐标垫`,
        materialsText: '2 块 1 单位方块（其中 1 块作参照物）',
        setupText: `家长摆题：将参照积木放在标有「${ref.label}」的格内，按题目口令请孩子把另一块积木放到指定方位格。`,
        widthMm: cols * UNIT_MM + 16,
        heightMm: rows * UNIT_MM + 15,
      };
    }

    case 'path_navigation': {
      const rows = Number(st.rows ?? 3);
      const cols = Number(st.cols ?? 4);
      return {
        matTypeLabel: `1:1 ${rows}×${cols} 路径棋盘垫`,
        materialsText: '1 块 1 单位方块（当抱抱羊棋子）',
        setupText: `家长摆题：把 1 块方块放在「起点」格，引导孩子一步步推动绕开水坑到达「终点」并说出每步方向。`,
        widthMm: cols * UNIT_MM + 14,
        heightMm: rows * UNIT_MM + 15,
      };
    }

    case 'tower_views':
    case 'tower_count': {
      const heights = (st.heights as number[][]) || [
        [2, 1],
        [1, 0],
      ];
      const rows = heights.length;
      const cols = heights[0]?.length || 2;
      const total = heights.flat().reduce((a, b) => a + b, 0);
      const ask = String(st.ask || 'frontview');
      const matrixDesc = heights.map((r, ri) => `第${ri + 1}排[${r.join(',')}]`).join('、');
      const widthMm = cols >= 3 ? 182 : 162;
      const heightMm = Math.max(rows * UNIT_MM + 36, 96);
      return {
        matTypeLabel:
          type === 'tower_views'
            ? `1:1 ${rows}×${cols} 搭塔底板 · 视图选择卡`
            : `1:1 ${rows}×${cols} 搭塔底板 · 数块选择卡`,
        materialsText: `${total} 块 1 单位方块`,
        setupText:
          type === 'tower_views'
            ? `家长摆题：照底板层数（${matrixDesc}）搭出积木塔，请孩子从「${VIEW_CN[ask] || '正面'}」观察并在右侧圈出对应视图。`
            : `家长摆题：照底板层数（${matrixDesc}）搭好积木塔，请孩子先目测并在右侧圈出总块数，再逐层拆开点数验证。`,
        widthMm,
        heightMm,
      };
    }

    case 'pattern_complete': {
      const seq = (st.sequence as Array<PieceType | null>) || [];
      const rule = inferPatternRuleLabel(seq);
      const preDesc = seq
        .map((pt, i) => (pt ? `${i + 1}:${PIECE_DEFS[pt]?.shortName || pt}` : `${i + 1}:留空`))
        .join(' → ');
      const useTwoRows = seq.length > 6;
      const cols = useTwoRows ? Math.ceil(seq.length / 2) : Math.max(5, seq.length);
      return {
        matTypeLabel: `1:1 ${rule} 规律槽位垫`,
        materialsText: matList,
        setupText: `家长摆题：按已知格摆出实物（${preDesc}），将「?」格留空请孩子挑积木接续。`,
        widthMm: Math.max(cols, 4) * UNIT_MM + 16,
        heightMm: useTwoRows ? 2 * UNIT_MM + 24 : 52,
      };
    }

    case 'unit_measure': {
      const obj = String(st.objectName || '小汽车');
      const targetU = Number(st.targetLengthU ?? 4);
      const unitPiece = (st.unitPiece as PieceType) || 'cube_1u';
      const unitU = Number(st.unitLengthU ?? 1);
      const clampedU = Math.min(6, Math.max(2, targetU));
      return {
        matTypeLabel: '1:1 实寸测量垫',
        materialsText: `${Math.ceil(targetU / unitU) + 1} 块${PIECE_DEFS[unitPiece]?.shortName || '1 单位方块'}`,
        setupText: `家长摆题：把实物「${PIECE_DEFS[unitPiece]?.shortName || '1 单位方块'}」递给孩子，紧贴左侧黑线首尾相接摆在下方槽内量出${obj}的长度。`,
        widthMm: clampedU * UNIT_MM + 16,
        heightMm: 72,
      };
    }

    case 'logic_filter': {
      const ruleText = String(st.ruleText || q.instruction);
      const wrapped = wrapSvgText(`筛选规则：${ruleText}`, 34, 2);
      return {
        matTypeLabel: '双圈属性分类垫',
        materialsText: matList,
        setupText: `家长摆题：将对应积木混放一旁，读出筛选条件「${ruleText}」，请孩子亲手分拣进左右两框。`,
        widthMm: 176,
        heightMm: wrapped.length > 1 ? 85 : 80,
      };
    }

    case 'balance_deduce': {
      const rules = (st.rules as Array<{ note: string }>) || [];
      const clueSummary = rules.map((r) => r.note).join('；') || '按题目线索摆放';
      return {
        matTypeLabel: '两层天平等量代换垫',
        materialsText: matList,
        setupText: `家长摆题：在上排线索区摆出「${clueSummary}」，下排左盘放目标积木，请孩子动手代换验证右盘数量。`,
        widthMm: 176,
        heightMm: 82,
      };
    }

    case 'single_choice':
    default: {
      const variant = resolveSingleChoiceVariant(q);
      switch (variant) {
        case 'distance_houses':
          return {
            matTypeLabel: '1:1 远近小路实操垫',
            materialsText: '11 块 1 单位方块（或 6 块轮流铺路）',
            setupText:
              '家长摆题：让孩子把 1 单位方块紧贴左侧起点线铺满三条小路，直观比较哪座小屋离小羊最近、哪座最远。',
            widthMm: 186,
            heightMm: 126,
          };

        case 'compare_roads':
          return {
            matTypeLabel: '1:1 小路长短比对垫',
            materialsText: '2 根 2 单位长条 + 1 根 3 单位长条',
            setupText:
              '家长摆题：给孩子 2 根 2 单位长条和 1 根 3 单位长条，请他紧贴左端起跑线分别摆进上、下两条实寸轨道，直观比长短。',
            widthMm: 176,
            heightMm: 92,
          };

        case 'stability_towers':
          return {
            matTypeLabel: '小塔稳固性实操图',
            materialsText: '1 块 1 单位方块 + 1 根 2 单位长条 + 1 块 1 单位圆柱 + 1 片半单位三角',
            setupText:
              '家长摆题：照图中 A、B、C 三种搭法，让孩子亲手用实木积木逐一搭一搭、轻吹一口气，发现哪种底座最稳。',
            widthMm: 176,
            heightMm: 88,
          };

        case 'pier_stability':
          return {
            matTypeLabel: '桥墩稳固性实操图',
            materialsText: '1 根 3 单位长条 + 2 块 1 单位方块 + 2 片半单位三角 + 1 根 2 单位长圆柱',
            setupText:
              '家长摆题：照图用 3 单位长条当桥面，分别试搭 A、B、C 三种桥墩，感受平面支撑与尖角/圆滚面的区别。',
            widthMm: 176,
            heightMm: 88,
          };

        case 'tri_merge':
          return {
            matTypeLabel: '1:1 双三角合体拼图垫',
            materialsText: '2 片半单位三角',
            setupText:
              '家长摆题：递给孩子 2 片半单位三角，请他在上方 3×3cm 方框里把斜边贴在一起，看看拼成了下方哪一种形状。',
            widthMm: 176,
            heightMm: 86,
          };

        case 'bridge_combos': {
          const targetU = Number(st.targetU ?? 3);
          return {
            matTypeLabel: `1:1 ${targetU} 单位拼桥比对垫`,
            materialsText: matList,
            setupText: `家长摆题：先按下方 A、B、C 清单挑出各组积木，轮流放进上方 ${targetU} 单位（${targetU * 3}cm）小桥比对槽内验证长短。`,
            widthMm: 176,
            heightMm: 92,
          };
        }

        case 'complement_pairs':
          return {
            matTypeLabel: '1:1 互补拼合验证垫',
            materialsText: '2 块 1 单位斜切块 + 2 片半单位三角 + 1 块 1 单位圆柱',
            setupText:
              '家长摆题：把下方 A、B、C 三对积木轮流放进上方 6×3cm（2 单位）目标框内试拼，看看哪一对严丝合缝。',
            widthMm: 176,
            heightMm: 92,
          };

        case 'odd_one_out':
          return {
            matTypeLabel: '1:1 找不同观察垫',
            materialsText: '3 块 1 单位方块 + 1 块 1 单位圆柱',
            setupText:
              '家长摆题：按格子浅字把 3 块 1 单位方块和 1 块 1 单位圆柱摆在 4 个 3×3cm 格内，请孩子摸一摸、找一找谁不一样。',
            widthMm: 176,
            heightMm: 60,
          };

        case 'rule_breaker':
          return {
            matTypeLabel: '1:1 规律排错队列垫',
            materialsText: '3 块 1 单位方块 + 1 块 1 单位圆柱 + 1 片半单位三角',
            setupText:
              '家长摆题：按格子浅字依次摆上 5 块实木积木，请孩子读出节奏并找出没有遵守排队规则的那一块。',
            widthMm: 176,
            heightMm: 60,
          };

        case 'house_designs':
          return {
            matTypeLabel: '小小设计师方案图',
            materialsText: '半单位三角 + 1 单位方块 + 1 单位圆柱 + 2 单位长条',
            setupText:
              '家长摆题：读出上方 3 条设计要求，让孩子照下方 A、B、C 三座结构图逐条核对或用实木搭一搭。',
            widthMm: 176,
            heightMm: 98,
          };

        case 'measure_predict':
          return {
            matTypeLabel: '1:1 换尺预测验证垫',
            materialsText: '3 根 2 单位长条（可辅以 6 块 1 单位方块）',
            setupText:
              '家长摆题：先不放积木，让孩子根据线索猜需要几根 2 单位长条，再把真实 2 单位长条铺进 18cm 轨道内验证。',
            widthMm: 188,
            heightMm: 92,
          };

        case 'order_deduce':
          return {
            matTypeLabel: '1:1 排队推理实操垫',
            materialsText: '1 块 1 单位方块 + 1 块 1 单位圆柱 + 1 片半单位三角',
            setupText:
              '家长摆题：把 3 块积木放在垫板旁，念出上方两条线索，让孩子亲手把积木摆进第 1–3 名格子里推理顺序。',
            widthMm: 176,
            heightMm: 86,
          };

        case 'design_5u_cyl':
          return {
            matTypeLabel: '1:1 综合设计检验垫',
            materialsText: '1 根 3 单位长条 + 1 根 2 单位长条 + 1 根 2 单位长圆柱',
            setupText:
              '家长摆题：读出上方两条设计要求，让孩子把下方 A、B、C 三组积木放进 15cm（5 单位）检验槽核对总长与圆柱条件。',
            widthMm: 182,
            heightMm: 102,
          };

        case 'generic':
        default: {
          const opts = (st.options as Array<{ label: string }>) || [];
          const optNames = opts
            .slice(0, 3)
            .map((o) => o.label)
            .join(' / ');
          return {
            matTypeLabel: '实物探索操作垫',
            materialsText: matList,
            setupText: `家长摆题：给孩子提供对应实木积木，在下方空框内动手试拼比较（${optNames || '不同方案'}），操作后再口头说出结论。`,
            widthMm: 176,
            heightMm: 78,
          };
        }
      }
    }
  }
}

interface ManipulativePrintMatSvgProps {
  question: StructuredQuestion;
  theme: 'color' | 'bw';
  /** 'true-1to1' outputs exact mm width/height for @media print; 'calibrated-pad' outputs exact px using calibrated pxPerCm */
  renderMode: 'true-1to1' | 'compact-print' | 'screen-preview' | 'calibrated-pad';
  compactScale?: number;
  pxPerCm?: number;
}

/**
 * Pure structural 1:1 physical manipulative SVG mat (1 unit = 30mm).
 * Strictly avoids printing answer spoilers so children always discover through real 3cm wooden blocks!
 */
export const ManipulativePrintMatSvg: React.FC<ManipulativePrintMatSvgProps> = ({
  question,
  theme,
  renderMode,
  compactScale = 0.72,
  pxPerCm = 37.8,
}) => {
  const info = getManipulativeMatInfo(question);
  const st = question.initial_state || {};
  const type = question.interaction.type;
  const isColor = theme === 'color';

  const inkMain = isColor ? '#2D2118' : '#181410';
  const inkAccent = isColor ? '#E85334' : '#181410';
  const inkGreen = isColor ? '#2F6B55' : '#333333';
  const inkMuted = isColor ? '#8A7968' : '#666666';
  const strokeBox = isColor ? '#C9B398' : '#4A443E';
  const fillSoft = isColor ? '#FAF6EE' : '#F8F7F5';
  const fillAccentSoft = isColor ? '#FEF4F1' : '#F2F1EE';
  const fillGreenSoft = isColor ? '#EFF7F3' : '#F2F1EE';

  const woodFill = (_pt: PieceType) => {
    if (!isColor) {
      return '#EAE8E4';
    }
    return '#ECD2A4';
  };

  /** Draw a proportional miniature wooden block icon at (x, y) with 1 unit = `u` mm. Returns width used. */
  const renderMiniPiece = (pt: PieceType, x: number, y: number, u: number, key: string) => {
    const fill = woodFill(pt);
    if (pt === 'cyl_1u') {
      return (
        <g key={key}>
          <circle cx={x + u / 2} cy={y + u / 2} r={u * 0.46} fill={fill} stroke={inkMain} strokeWidth="0.65" />
          <circle cx={x + u / 2} cy={y + u / 2} r={u * 0.24} fill="none" stroke={inkMuted} strokeWidth="0.4" />
        </g>
      );
    }
    if (pt === 'cyl_2u') {
      return (
        <g key={key}>
          <rect x={x} y={y + u * 0.08} width={u * 2} height={u * 0.84} rx={u * 0.36} fill={fill} stroke={inkMain} strokeWidth="0.65" />
          <ellipse cx={x + u * 1.76} cy={y + u * 0.5} rx={u * 0.16} ry={u * 0.36} fill="none" stroke={inkMain} strokeWidth="0.45" />
        </g>
      );
    }
    if (pt === 'tri_half') {
      return (
        <polygon
          key={key}
          points={`${x},${y + u} ${x},${y} ${x + u},${y + u}`}
          fill={fill}
          stroke={inkMain}
          strokeWidth="0.65"
          strokeLinejoin="round"
        />
      );
    }
    if (pt === 'wedge_1u') {
      return (
        <polygon
          key={key}
          points={`${x},${y + u} ${x},${y} ${x + u * 2},${y + u}`}
          fill={fill}
          stroke={inkMain}
          strokeWidth="0.65"
          strokeLinejoin="round"
        />
      );
    }
    const span = pt === 'bar_3u' ? 3 : pt === 'bar_2u' ? 2 : 1;
    return (
      <g key={key}>
        <rect x={x} y={y} width={u * span} height={u} rx="0.9" fill={fill} stroke={inkMain} strokeWidth="0.65" />
        {span > 1 &&
          Array.from({ length: span - 1 }).map((_, si) => (
            <line
              key={`${key}-s-${si}`}
              x1={x + (si + 1) * u}
              y1={y + 0.8}
              x2={x + (si + 1) * u}
              y2={y + u - 0.8}
              stroke={inkMain}
              strokeOpacity="0.35"
              strokeWidth="0.4"
              strokeDasharray="1.2 1"
            />
          ))}
      </g>
    );
  };

  const pieceUnitSpan = (pt: PieceType) =>
    pt === 'bar_3u' ? 3 : pt === 'bar_2u' || pt === 'cyl_2u' || pt === 'wedge_1u' ? 2 : 1;

  /** Render a centered horizontal strip of miniature wooden block icons */
  const renderPieceRow = (pieces: PieceType[], centerX: number, topY: number, u: number, gap = 2.2) => {
    const totalW =
      pieces.reduce((acc, p) => acc + pieceUnitSpan(p) * u, 0) +
      Math.max(0, pieces.length - 1) * gap;
    let curX = centerX - totalW / 2;
    return pieces.map((pt, idx) => {
      const el = renderMiniPiece(pt, curX, topY, u, `mp-${idx}`);
      curX += pieceUnitSpan(pt) * u + gap;
      return el;
    });
  };

  const w = info.widthMm;
  const h = info.heightMm;

  const pxPerMm = pxPerCm / 10;

  const svgStyle: React.CSSProperties =
    renderMode === 'true-1to1'
      ? { width: `${w.toFixed(1)}mm`, height: `${h.toFixed(1)}mm`, display: 'block' }
      : renderMode === 'calibrated-pad'
      ? {
          width: `${Math.round(w * pxPerMm)}px`,
          height: `${Math.round(h * pxPerMm)}px`,
          display: 'block',
        }
      : renderMode === 'compact-print'
      ? {
          width: `${(w * compactScale).toFixed(1)}mm`,
          height: `${(h * compactScale).toFixed(1)}mm`,
          maxWidth: '100%',
          display: 'block',
        }
      : {
          width: '100%',
          maxWidth: `${Math.round(w * 2.15)}px`,
          height: 'auto',
          maxHeight: '100%',
          display: 'block',
        };

  const renderContent = () => {
    /* 1. scale_compare */
    if (type === 'scale_compare') {
      if (isStackedLengthCompare(question)) {
        const lp = (st.leftPieces as PieceType[]) || ['cube_1u'];
        const rp = (st.rightPieces as PieceType[]) || ['cube_1u', 'cube_1u'];
        const sumW = (arr: PieceType[]) => arr.reduce((acc, pt) => acc + getPieceSpanU(pt), 0);
        const maxU = Math.max(sumW(lp), sumW(rp));
        const trackUnits = Math.min(6, Math.max(5, Math.ceil(maxU)));
        const trackW = trackUnits * UNIT_MM;
        const startX = 6;
        const topY = 12;
        const botY = 56;
        return (
          <>
            <text x={startX + 1} y={topY - 3.5} fontSize="4.2" fontWeight="700" fill={inkMain}>
              上排长龙（紧贴起跑线，头尾相接摆积木）
            </text>
            <rect
              x={startX}
              y={topY}
              width={trackW}
              height={UNIT_MM}
              rx="1.2"
              fill={fillSoft}
              stroke={strokeBox}
              strokeWidth="0.7"
              strokeDasharray="2.5 2"
            />
            <text
              x={startX + trackW / 2}
              y={topY + UNIT_MM / 2 + 1.5}
              textAnchor="middle"
              fontSize="3.8"
              fill={inkMuted}
            >
              1:1 实寸空白摆放槽（高 3cm）
            </text>

            <text
              x={startX + trackW / 2}
              y={topY + UNIT_MM + 6.5}
              textAnchor="middle"
              fontSize="3.6"
              fontWeight="600"
              fill={inkAccent}
            >
              左端对齐 · 摆完直接比哪排更长
            </text>

            <text x={startX + 1} y={botY - 3.5} fontSize="4.2" fontWeight="700" fill={inkMain}>
              下排长龙（紧贴起跑线，头尾相接摆积木）
            </text>
            <rect
              x={startX}
              y={botY}
              width={trackW}
              height={UNIT_MM}
              rx="1.2"
              fill={fillSoft}
              stroke={strokeBox}
              strokeWidth="0.7"
              strokeDasharray="2.5 2"
            />
            <text
              x={startX + trackW / 2}
              y={botY + UNIT_MM / 2 + 1.5}
              textAnchor="middle"
              fontSize="3.8"
              fill={inkMuted}
            >
              1:1 实寸空白摆放槽（高 3cm）
            </text>

            {/* Continuous shared left start baseline across both equal-length rails */}
            <line
              x1={startX}
              y1={topY - 1.5}
              x2={startX}
              y2={botY + UNIT_MM + 1.5}
              stroke={inkMain}
              strokeWidth="1.25"
            />
            <text x={startX} y={botY + UNIT_MM + 6.5} fontSize="3.6" fontWeight="700" fill={inkAccent}>
              ▲ 起跑对齐线
            </text>
          </>
        );
      }
      return (
        <>
          <rect x="3" y="4" width="74" height="68" rx="6" fill={fillSoft} stroke={strokeBox} strokeWidth="0.9" />
          <text x="40" y="13" textAnchor="middle" fontSize="5" fontWeight="700" fill={inkMain}>
            左盘
          </text>
          <rect x="8" y="18" width="64" height="48" rx="4" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.6" strokeDasharray="2.5 2" />

          <circle cx="88" cy="39" r="9" fill="#FFFFFF" stroke={inkAccent} strokeWidth="1" />
          <text x="88" y="41.5" textAnchor="middle" fontSize="6.5" fontWeight="800" fill={inkAccent}>
            比
          </text>

          <rect x="99" y="4" width="74" height="68" rx="6" fill={fillSoft} stroke={strokeBox} strokeWidth="0.9" />
          <text x="136" y="13" textAnchor="middle" fontSize="5" fontWeight="700" fill={inkMain}>
            右盘
          </text>
          <rect x="104" y="18" width="64" height="48" rx="4" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.6" strokeDasharray="2.5 2" />
        </>
      );
    }

    /* 2. conservation_compare (No spoiler counts in track headers!) */
    if (type === 'conservation_compare') {
      const topC = Math.min(6, Math.max(2, Number(st.topCount ?? 4)));
      const botC = Math.min(6, Math.max(2, Number(st.bottomCount ?? 4)));
      const topStartX = (w - topC * UNIT_MM) / 2;
      const maxBotGap = botC >= 5 ? 9 : 15;
      const botGap =
        botC > 1 ? Math.max(2, Math.min(maxBotGap, (w - 4 - botC * UNIT_MM) / (botC - 1))) : 0;
      const botTotalW = botC * UNIT_MM + (botC - 1) * botGap;
      const botStartX = (w - botTotalW) / 2;

      return (
        <>
          <text x="4" y="6.5" fontSize="4.2" fontWeight="700" fill={inkMain}>
            上排
          </text>
          {Array.from({ length: topC }).map((_, i) => (
            <rect
              key={`t-${i}`}
              x={topStartX + i * UNIT_MM}
              y="9"
              width={UNIT_MM}
              height={UNIT_MM}
              rx="1.5"
              fill={fillSoft}
              stroke={strokeBox}
              strokeWidth="0.7"
            />
          ))}

          <text x="4" y="46.5" fontSize="4.2" fontWeight="700" fill={inkAccent}>
            下排
          </text>
          {Array.from({ length: botC }).map((_, i) => (
            <rect
              key={`b-${i}`}
              x={botStartX + i * (UNIT_MM + botGap)}
              y="49"
              width={UNIT_MM}
              height={UNIT_MM}
              rx="1.5"
              fill={fillAccentSoft}
              stroke={inkAccent}
              strokeWidth="0.7"
              strokeDasharray="2.2 1.8"
            />
          ))}
        </>
      );
    }

    /* 3. drag_count: Visual Dot/Block/Number Card + True 1:1 30x30mm Five-Frame or Ten-Frame */
    if (type === 'drag_count') {
      const tc = Number(st.targetCount ?? question.success_rule.answer ?? 4);
      const displayMode = String(st.displayMode || 'number');
      const rows = tc <= 5 ? 1 : 2;
      const cols = 5;
      const startX = 8;

      const isDotOnly = displayMode === 'dots_only' || displayMode === 'dots';
      const isNumAndDots = displayMode === 'number_and_dots';
      const isBlocksDemo = displayMode === 'blocks';
      const hasVisualCard = isDotOnly || isNumAndDots || isBlocksDemo;

      const dotRows = tc <= 5 ? 1 : 2;
      const cardH = dotRows === 1 ? 20 : 26;
      const cardY = 3;
      const startY = hasVisualCard ? cardY + cardH + 13 : 13;

      const renderSubitizingItems = (
        areaCenterX: number,
        areaTopY: number,
        areaH: number,
        kind: 'dots' | 'blocks',
      ) => {
        const row1Count = Math.min(5, tc);
        const row2Count = Math.max(0, tc - 5);
        const spacingX = kind === 'dots' ? 10.5 : 11.5;
        const rowGapY = 9.5;
        const firstRowY = row2Count > 0 ? areaTopY + areaH / 2 - rowGapY / 2 : areaTopY + areaH / 2;
        const items: Array<{ cx: number; cy: number }> = [];

        const r1StartX = areaCenterX - ((row1Count - 1) * spacingX) / 2;
        for (let i = 0; i < row1Count; i++) {
          items.push({ cx: r1StartX + i * spacingX, cy: firstRowY });
        }
        if (row2Count > 0) {
          for (let i = 0; i < row2Count; i++) {
            items.push({ cx: r1StartX + i * spacingX, cy: firstRowY + rowGapY });
          }
        }

        return items.map((pt, idx) =>
          kind === 'dots' ? (
            <circle
              key={`dot-${idx}`}
              cx={pt.cx}
              cy={pt.cy}
              r="3.2"
              fill={inkAccent}
              stroke={isColor ? '#C43C20' : inkMain}
              strokeWidth="0.4"
            />
          ) : (
            <g key={`blk-${idx}`}>
              <rect
                x={pt.cx - 4.1}
                y={pt.cy - 4.1}
                width="8.2"
                height="8.2"
                rx="1.2"
                fill={isColor ? '#E8C99B' : '#EAE8E4'}
                stroke={inkMain}
                strokeWidth="0.7"
              />
              <line
                x1={pt.cx - 2.6}
                y1={pt.cy - 2.4}
                x2={pt.cx + 2.6}
                y2={pt.cy - 2.4}
                stroke="#FFFFFF"
                strokeWidth="0.6"
                strokeOpacity="0.7"
              />
            </g>
          ),
        );
      };

      const cardW = isNumAndDots ? 96 : 74;
      const cardX = (w - cardW) / 2;

      return (
        <>
          {hasVisualCard && (
            <g>
              <rect
                x={cardX}
                y={cardY}
                width={cardW}
                height={cardH}
                rx="4"
                fill={fillSoft}
                stroke={inkAccent}
                strokeWidth="0.85"
              />
              <text x={cardX + 4} y={cardY + 5.2} fontSize="3.2" fontWeight="700" fill={inkMuted}>
                {isBlocksDemo ? '示范托盘' : isNumAndDots ? '数字点阵卡' : '点阵卡片'}
              </text>

              {isNumAndDots ? (
                <>
                  <text
                    x={cardX + 16}
                    y={cardY + cardH / 2 + 5}
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="800"
                    fill={inkAccent}
                    fontFamily="monospace"
                  >
                    {tc}
                  </text>
                  <line
                    x1={cardX + 28}
                    y1={cardY + 4}
                    x2={cardX + 28}
                    y2={cardY + cardH - 4}
                    stroke={strokeBox}
                    strokeWidth="0.6"
                    strokeDasharray="1.8 1.5"
                  />
                  {renderSubitizingItems(cardX + 62, cardY + 3, cardH - 3, 'dots')}
                </>
              ) : (
                renderSubitizingItems(
                  w / 2,
                  cardY + 4.5,
                  cardH - 5.5,
                  isBlocksDemo ? 'blocks' : 'dots',
                )
              )}
            </g>
          )}

          <text x={w / 2} y={startY - 4} textAnchor="middle" fontSize="4.6" fontWeight="800" fill={inkMain}>
            {isDotOnly
              ? '按点阵卡片数量，在格内放入同样多的 1 单位方块'
              : isBlocksDemo
              ? '按示范托盘数量，在格内放入同样多的 1 单位方块'
              : `在格内放入正好 ${tc} 块 1 单位方块`}
          </text>

          {Array.from({ length: rows }).map((_, r) =>
            Array.from({ length: cols }).map((__, c) => {
              const idx = r * cols + c + 1;
              return (
                <g key={`${r}-${c}`}>
                  <rect
                    x={startX + c * UNIT_MM}
                    y={startY + r * UNIT_MM}
                    width={UNIT_MM}
                    height={UNIT_MM}
                    fill="#FFFFFF"
                    stroke={inkMain}
                    strokeWidth="0.75"
                  />
                  <text
                    x={startX + c * UNIT_MM + 3}
                    y={startY + r * UNIT_MM + 6}
                    fontSize="3.8"
                    fill={inkMuted}
                    fontFamily="monospace"
                  >
                    {idx}
                  </text>
                </g>
              );
            }),
          )}
        </>
      );
    }

    /* 4. basket_decompose */
    if (type === 'basket_decompose') {
      const total = Number(st.total ?? 5);
      return (
        <>
          <rect x="4" y="3" width="168" height="33" rx="5" fill={fillSoft} stroke={strokeBox} strokeWidth="0.85" />
          <text x="88" y="10" textAnchor="middle" fontSize="4.6" fontWeight="700" fill={inkMain}>
            总数出发区（先放 {total} 块）
          </text>
          <rect
            x="9"
            y="13"
            width="158"
            height="19.5"
            rx="3"
            fill="#FFFFFF"
            stroke={strokeBox}
            strokeWidth="0.55"
            strokeDasharray="2.2 1.8"
          />

          <line x1="60" y1="36" x2="44" y2="44" stroke={strokeBox} strokeWidth="0.85" />
          <line x1="116" y1="36" x2="132" y2="44" stroke={strokeBox} strokeWidth="0.85" />

          <rect x="4" y="44" width="80" height="43" rx="6" fill="#FFFFFF" stroke={inkAccent} strokeWidth="0.9" />
          <text x="44" y="52.5" textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkAccent}>
            左边篮子
          </text>

          <rect x="92" y="44" width="80" height="43" rx="6" fill="#FFFFFF" stroke={inkGreen} strokeWidth="0.9" />
          <text x="132" y="52.5" textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkGreen}>
            右边篮子
          </text>

          <text x="88" y="95.5" textAnchor="middle" fontSize="4.2" fill={inkMuted}>
            分法记录： [ ___ + ___ = {total} ] · [ ___ + ___ = {total} ] · [ ___ + ___ = {total} ]
          </text>
        </>
      );
    }

    /* 5. missing_part */
    if (type === 'missing_part') {
      const start = Number(st.startCount ?? 2);
      const target = Math.min(10, Math.max(start + 1, Number(st.targetCount ?? 5)));
      const useTwoRows = target > 6;
      const cols = useTwoRows ? 5 : target;
      const gridW = cols * UNIT_MM;
      const startX = (w - gridW) / 2;
      const startY = 14;

      return (
        <>
          <text x={w / 2} y="9" textAnchor="middle" fontSize="4.6" fontWeight="700" fill={inkMain}>
            实线格先放 {start} 块 · 虚线格添齐至 {target} 块
          </text>
          {Array.from({ length: target }).map((_, i) => {
            const isStart = i < start;
            const r = useTwoRows ? Math.floor(i / 5) : 0;
            const c = useTwoRows ? i % 5 : i;
            const cx = startX + c * UNIT_MM;
            const cy = startY + r * UNIT_MM;
            return (
              <g key={i}>
                <rect
                  x={cx}
                  y={cy}
                  width={UNIT_MM}
                  height={UNIT_MM}
                  fill={isStart ? fillSoft : fillAccentSoft}
                  stroke={isStart ? inkMain : inkAccent}
                  strokeWidth={isStart ? '0.8' : '0.95'}
                  strokeDasharray={isStart ? undefined : '2.6 1.8'}
                />
                <text x={cx + 2.8} y={cy + 5.8} fontSize="3.4" fill={inkMuted} fontFamily="monospace">
                  {i + 1}
                </text>
                <text
                  x={cx + 15}
                  y={cy + 17.5}
                  textAnchor="middle"
                  fontSize="4.5"
                  fontWeight="700"
                  fill={isStart ? inkMuted : inkAccent}
                >
                  {isStart ? '原有' : '添上'}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    /* 6. balance_equalize */
    if (type === 'balance_equalize') {
      return (
        <>
          <rect x="6" y="5" width="72" height="51" rx="6" fill={fillSoft} stroke={inkMain} strokeWidth="0.9" />
          <text x="42" y="14" textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkMain}>
            左盘
          </text>

          <rect x="98" y="5" width="72" height="51" rx="6" fill={fillSoft} stroke={inkMain} strokeWidth="0.9" />
          <text x="134" y="14" textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkMain}>
            右盘
          </text>

          <line x1="20" y1="62" x2="156" y2="62" stroke={inkAccent} strokeWidth="1.6" />
          <polygon points="88,62 78,76 98,76" fill={fillAccentSoft} stroke={inkAccent} strokeWidth="0.9" />
          <text x="88" y="73" textAnchor="middle" fontSize="4" fontWeight="700" fill={inkAccent}>
            平
          </text>
        </>
      );
    }

    /* 7. predict_change */
    if (type === 'predict_change') {
      const side = String(st.deltaSide || 'right');
      const delta = Number(st.deltaAmount ?? 2);
      const badge = delta >= 0 ? `即将 +${delta} 块` : `即将 -${Math.abs(delta)} 块`;
      return (
        <>
          <rect
            x="4"
            y="6"
            width="72"
            height="64"
            rx="6"
            fill={side === 'left' ? fillAccentSoft : fillSoft}
            stroke={side === 'left' ? inkAccent : strokeBox}
            strokeWidth="0.9"
          />
          <text x="40" y="15" textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkMain}>
            左盘 {side === 'left' ? `（${badge}）` : ''}
          </text>

          <rect x="81" y="25" width="14" height="24" rx="4" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.7" />
          <text x="88" y="39" textAnchor="middle" fontSize="5.2" fontWeight="800" fill={inkAccent}>
            猜
          </text>

          <rect
            x="100"
            y="6"
            width="72"
            height="64"
            rx="6"
            fill={side === 'right' ? fillAccentSoft : fillSoft}
            stroke={side === 'right' ? inkAccent : strokeBox}
            strokeWidth="0.9"
          />
          <text x="136" y="15" textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkMain}>
            右盘 {side === 'right' ? `（${badge}）` : ''}
          </text>
        </>
      );
    }

    /* 8. grid_position */
    if (type === 'grid_position') {
      const rows = Number(st.rows ?? 3);
      const cols = Number(st.cols ?? 3);
      const ref = (st.reference as { r: number; c: number; label: string }) || {
        r: 1,
        c: 1,
        label: '参照物',
      };
      const startX = 8;
      const startY = 10;
      return (
        <>
          <text x={w / 2} y="6.5" textAnchor="middle" fontSize="4.2" fontWeight="700" fill={inkMuted}>
            ↑ 上方
          </text>
          {Array.from({ length: rows }).map((_, r) =>
            Array.from({ length: cols }).map((__, c) => {
              const isRef = r === ref.r && c === ref.c;
              return (
                <g key={`${r}-${c}`}>
                  <rect
                    x={startX + c * UNIT_MM}
                    y={startY + r * UNIT_MM}
                    width={UNIT_MM}
                    height={UNIT_MM}
                    fill={isRef ? fillAccentSoft : '#FFFFFF'}
                    stroke={isRef ? inkAccent : inkMain}
                    strokeWidth={isRef ? '1' : '0.7'}
                  />
                  {isRef && (
                    <text
                      x={startX + c * UNIT_MM + 15}
                      y={startY + r * UNIT_MM + 16.5}
                      textAnchor="middle"
                      fontSize="4.6"
                      fontWeight="800"
                      fill={inkAccent}
                    >
                      {ref.label}
                    </text>
                  )}
                </g>
              );
            }),
          )}
        </>
      );
    }

    /* 9. path_navigation */
    if (type === 'path_navigation') {
      const rows = Number(st.rows ?? 3);
      const cols = Number(st.cols ?? 4);
      const startPt = (st.start as { r: number; c: number }) || { r: rows - 1, c: 0 };
      const goalPt = (st.goal as { r: number; c: number }) || { r: 0, c: cols - 1 };
      const obstacles = (st.obstacles as Array<{ r: number; c: number }>) || [];
      const startX = 7;
      const startY = 10;
      return (
        <>
          <text x={w / 2} y="6.5" textAnchor="middle" fontSize="4.2" fontWeight="700" fill={inkMuted}>
            推动方块从起点绕开水坑到终点
          </text>
          {Array.from({ length: rows }).map((_, r) =>
            Array.from({ length: cols }).map((__, c) => {
              const isStart = r === startPt.r && c === startPt.c;
              const isGoal = r === goalPt.r && c === goalPt.c;
              const isObs = obstacles.some((o) => o.r === r && o.c === c);
              return (
                <g key={`${r}-${c}`}>
                  <rect
                    x={startX + c * UNIT_MM}
                    y={startY + r * UNIT_MM}
                    width={UNIT_MM}
                    height={UNIT_MM}
                    fill={
                      isObs
                        ? '#EAEFF4'
                        : isStart
                        ? fillAccentSoft
                        : isGoal
                        ? fillGreenSoft
                        : '#FFFFFF'
                    }
                    stroke={inkMain}
                    strokeWidth="0.7"
                  />
                  {isStart && (
                    <text
                      x={startX + c * UNIT_MM + 15}
                      y={startY + r * UNIT_MM + 17}
                      textAnchor="middle"
                      fontSize="5"
                      fontWeight="800"
                      fill={inkAccent}
                    >
                      起点
                    </text>
                  )}
                  {isGoal && (
                    <text
                      x={startX + c * UNIT_MM + 15}
                      y={startY + r * UNIT_MM + 17}
                      textAnchor="middle"
                      fontSize="5"
                      fontWeight="800"
                      fill={inkGreen}
                    >
                      终点
                    </text>
                  )}
                  {isObs && (
                    <>
                      <line
                        x1={startX + c * UNIT_MM + 4}
                        y1={startY + r * UNIT_MM + 4}
                        x2={startX + c * UNIT_MM + 26}
                        y2={startY + r * UNIT_MM + 26}
                        stroke={inkMuted}
                        strokeWidth="0.6"
                      />
                      <line
                        x1={startX + c * UNIT_MM + 26}
                        y1={startY + r * UNIT_MM + 4}
                        x2={startX + c * UNIT_MM + 4}
                        y2={startY + r * UNIT_MM + 26}
                        stroke={inkMuted}
                        strokeWidth="0.6"
                      />
                      <text
                        x={startX + c * UNIT_MM + 15}
                        y={startY + r * UNIT_MM + 17}
                        textAnchor="middle"
                        fontSize="4.2"
                        fontWeight="700"
                        fill={inkMuted}
                      >
                        水坑
                      </text>
                    </>
                  )}
                </g>
              );
            }),
          )}
        </>
      );
    }

    /* 10 & 11. tower_views & tower_count */
    if (type === 'tower_views' || type === 'tower_count') {
      const heights = (st.heights as number[][]) || [
        [2, 1],
        [1, 0],
      ];
      const rows = heights.length;
      const cols = heights[0]?.length || 2;
      const total = heights.flat().reduce((a, b) => a + b, 0);
      const ask = String(st.ask || 'frontview');
      const gridW = cols * UNIT_MM;
      const gridH = rows * UNIT_MM;
      const sidePad = cols >= 3 ? 16.5 : 18;
      const startX = sidePad;
      const startY = Math.round((h - gridH) / 2) - 1;
      const dividerX = startX + gridW + sidePad + (cols >= 3 ? 1.5 : 2);
      const optStartX = dividerX + 4;
      const optColW = w - optStartX - 2;
      const letters = ['A', 'B', 'C', 'D'];
      const badgeFill = isColor ? '#FAF3E8' : '#F2F2F2';
      const blockFill = woodFill('cube_1u');

      const viewOptions =
        type === 'tower_views' ? buildPrintTowerViewOptions(heights, ask) : [];
      const countChoices =
        type === 'tower_count' ? buildPrintTowerCountChoices(total, st.choices) : [];

      return (
        <>
          {/* Left Zone: True 1:1 (30mm x 30mm per cell) Stacking Baseplate */}
          <text
            x={startX + gridW / 2}
            y={startY - 6}
            textAnchor="middle"
            fontSize="4.0"
            fontWeight="700"
            fill={inkMuted}
          >
            ↓ 俯视（按数字叠高方块）
          </text>
          <text
            x={sidePad / 2}
            y={startY + gridH / 2 + 1.3}
            textAnchor="middle"
            fontSize="3.6"
            fontWeight="700"
            fill={inkMuted}
          >
            左视 →
          </text>
          <text
            x={startX + gridW + sidePad / 2}
            y={startY + gridH / 2 + 1.3}
            textAnchor="middle"
            fontSize="3.6"
            fontWeight="700"
            fill={inkMuted}
          >
            ← 右视
          </text>

          {Array.from({ length: rows }).map((_, r) =>
            Array.from({ length: cols }).map((__, c) => {
              const lvl = heights[r][c] || 0;
              return (
                <g key={`${r}-${c}`}>
                  <rect
                    x={startX + c * UNIT_MM}
                    y={startY + r * UNIT_MM}
                    width={UNIT_MM}
                    height={UNIT_MM}
                    fill={lvl > 0 ? fillSoft : '#FFFFFF'}
                    stroke={inkMain}
                    strokeWidth="0.8"
                  />
                  <text
                    x={startX + c * UNIT_MM + 15}
                    y={startY + r * UNIT_MM + 16.8}
                    textAnchor="middle"
                    fontSize="4.5"
                    fill={inkMuted}
                    fontFamily="monospace"
                  >
                    {lvl > 0 ? `叠${lvl}块` : '空'}
                  </text>
                </g>
              );
            }),
          )}

          <rect x={startX} y={startY + gridH} width={gridW} height="3.2" fill={inkAccent} />
          <text
            x={startX + gridW / 2}
            y={startY + gridH + 10}
            textAnchor="middle"
            fontSize="4.4"
            fontWeight="800"
            fill={inkAccent}
          >
            ▲ 正面边
          </text>

          {/* Subtle Vertical Divider */}
          <line
            x1={dividerX}
            y1="5"
            x2={dividerX}
            y2={h - 4}
            stroke={strokeBox}
            strokeWidth="0.6"
            strokeDasharray="2 2"
          />

          {/* Right Zone: Vertical Answer Options with Pencil Selection Rings */}
          {type === 'tower_views' ? (
            <g>
              <text
                x={optStartX + optColW / 2}
                y="8.5"
                textAnchor="middle"
                fontSize="3.8"
                fontWeight="700"
                fill={inkMain}
              >
                圈出「{VIEW_SHORT_CN[ask] || '对应视图'}」
              </text>

              {viewOptions.map((opt, idx) => {
                const cardH = 24.5;
                const cardGap = 3.5;
                const cy = 12.5 + idx * (cardH + cardGap);
                const centerY = cy + cardH / 2;
                const diagLeft = optStartX + 12.5;
                const diagRight = optStartX + optColW - 12.5;
                const diagW = diagRight - diagLeft;
                const diagCenterX = (diagLeft + diagRight) / 2;

                return (
                  <g key={opt.id}>
                    <rect
                      x={optStartX}
                      y={cy}
                      width={optColW}
                      height={cardH}
                      rx="2.6"
                      fill="#FFFFFF"
                      stroke={strokeBox}
                      strokeWidth="0.7"
                    />

                    {/* Option Letter Badge */}
                    <circle
                      cx={optStartX + 6.3}
                      cy={centerY}
                      r="3.7"
                      fill={badgeFill}
                      stroke={strokeBox}
                      strokeWidth="0.55"
                    />
                    <text
                      x={optStartX + 6.3}
                      y={centerY + 1.5}
                      textAnchor="middle"
                      fontSize="4.2"
                      fontWeight="800"
                      fill={inkMain}
                    >
                      {letters[idx]}
                    </text>

                    {/* Orthographic Miniature Diagram */}
                    {opt.topGrid ? (
                      (() => {
                        const gRows = opt.topGrid.length;
                        const gCols = opt.topGrid[0]?.length || 2;
                        const cell = Math.min(6.4, (diagW - 2) / gCols, (cardH - 7.5) / gRows);
                        const gw = gCols * cell;
                        const gh = gRows * cell;
                        const gx = diagCenterX - gw / 2;
                        const gy = cy + (cardH - gh - 2.2) / 2;
                        return (
                          <g>
                            {opt.topGrid.map((rowArr, ri) =>
                              rowArr.map((filled, ci) => (
                                <rect
                                  key={`${ri}-${ci}`}
                                  x={gx + ci * cell}
                                  y={gy + ri * cell}
                                  width={cell}
                                  height={cell}
                                  fill={filled ? blockFill : '#FFFFFF'}
                                  stroke={filled ? inkMain : strokeBox}
                                  strokeWidth={filled ? '0.55' : '0.45'}
                                  strokeDasharray={filled ? undefined : '1.1 0.9'}
                                />
                              )),
                            )}
                            {/* Coral-red front reference edge */}
                            <rect
                              x={gx}
                              y={gy + gh + 0.4}
                              width={gw}
                              height="1.4"
                              rx="0.4"
                              fill={inkAccent}
                            />
                          </g>
                        );
                      })()
                    ) : opt.bars ? (
                      (() => {
                        const bars = opt.bars;
                        const maxBar = Math.max(3, ...bars);
                        const cube = Math.min(5.2, (diagW - 4) / bars.length, (cardH - 6.5) / maxBar);
                        const totalW = bars.length * cube;
                        const bx0 = diagCenterX - totalW / 2;
                        const baseY = cy + cardH - 3.8;
                        return (
                          <g>
                            <line
                              x1={bx0 - 2}
                              y1={baseY}
                              x2={bx0 + totalW + 2}
                              y2={baseY}
                              stroke={inkMain}
                              strokeWidth="0.7"
                              strokeLinecap="round"
                            />
                            {bars.map((bh, bi) =>
                              Array.from({ length: bh }).map((__, lv) => (
                                <rect
                                  key={`${bi}-${lv}`}
                                  x={bx0 + bi * cube}
                                  y={baseY - (lv + 1) * cube}
                                  width={cube}
                                  height={cube}
                                  fill={blockFill}
                                  stroke={inkMain}
                                  strokeWidth="0.55"
                                />
                              )),
                            )}
                            {ask === 'leftview' && (
                              <circle cx={bx0 + totalW + 2.2} cy={baseY} r="1.0" fill={inkAccent} />
                            )}
                            {ask === 'rightview' && (
                              <circle cx={bx0 - 2.2} cy={baseY} r="1.0" fill={inkAccent} />
                            )}
                          </g>
                        );
                      })()
                    ) : null}

                    {/* Pencil Selection Circle */}
                    <circle
                      cx={optStartX + optColW - 6.3}
                      cy={centerY}
                      r="3.2"
                      fill="#FFFFFF"
                      stroke={inkMuted}
                      strokeWidth="0.75"
                    />
                  </g>
                );
              })}
            </g>
          ) : (
            <g>
              <text
                x={optStartX + optColW / 2}
                y="8.5"
                textAnchor="middle"
                fontSize="3.8"
                fontWeight="700"
                fill={inkMain}
              >
                一共几块？（圈一圈）
              </text>

              {countChoices.map((num, idx) => {
                const cardH = 17.5;
                const cardGap = 3.2;
                const cy = 12.5 + idx * (cardH + cardGap);
                const centerY = cy + cardH / 2;

                return (
                  <g key={`cnt-${num}`}>
                    <rect
                      x={optStartX}
                      y={cy}
                      width={optColW}
                      height={cardH}
                      rx="2.6"
                      fill="#FFFFFF"
                      stroke={strokeBox}
                      strokeWidth="0.7"
                    />
                    <circle
                      cx={optStartX + 6.3}
                      cy={centerY}
                      r="3.4"
                      fill={badgeFill}
                      stroke={strokeBox}
                      strokeWidth="0.55"
                    />
                    <text
                      x={optStartX + 6.3}
                      y={centerY + 1.4}
                      textAnchor="middle"
                      fontSize="3.9"
                      fontWeight="800"
                      fill={inkMain}
                    >
                      {letters[idx]}
                    </text>
                    <text
                      x={optStartX + optColW / 2}
                      y={centerY + 2.0}
                      textAnchor="middle"
                      fontSize="5.8"
                      fontWeight="800"
                      fill={inkMain}
                    >
                      {num} 块
                    </text>
                    <circle
                      cx={optStartX + optColW - 6.3}
                      cy={centerY}
                      r="3.1"
                      fill="#FFFFFF"
                      stroke={inkMuted}
                      strokeWidth="0.75"
                    />
                  </g>
                );
              })}
            </g>
          )}
        </>
      );
    }

    /* 12. pattern_complete */
    if (type === 'pattern_complete') {
      const seq = (st.sequence as Array<PieceType | null>) || [
        'cube_1u',
        'cyl_1u',
        'cube_1u',
        'cyl_1u',
        null,
      ];
      const useTwoRows = seq.length > 6;
      const perRow = useTwoRows ? Math.ceil(seq.length / 2) : seq.length;
      const rowGap = 5;
      const startX = (w - perRow * UNIT_MM) / 2;
      const startY = 13;

      return (
        <>
          <text x={w / 2} y="8" textAnchor="middle" fontSize="4.4" fontWeight="700" fill={inkMain}>
            按格摆出已知积木，问号格留给宝宝接续
          </text>
          {seq.map((pt, i) => {
            const isBlank = pt === null;
            const r = useTwoRows ? Math.floor(i / perRow) : 0;
            const c = useTwoRows ? i % perRow : i;
            const cx = startX + c * UNIT_MM;
            const cy = startY + r * (UNIT_MM + rowGap);
            return (
              <g key={i}>
                <rect
                  x={cx}
                  y={cy}
                  width={UNIT_MM}
                  height={UNIT_MM}
                  fill={isBlank ? fillAccentSoft : '#FFFFFF'}
                  stroke={isBlank ? inkAccent : strokeBox}
                  strokeWidth={isBlank ? '1.1' : '0.7'}
                  strokeDasharray={isBlank ? undefined : '2.2 1.8'}
                />
                <text x={cx + 15} y={cy + 8} textAnchor="middle" fontSize="3.5" fill={inkMuted}>
                  第 {i + 1} 格
                </text>
                <text
                  x={cx + 15}
                  y={cy + 20}
                  textAnchor="middle"
                  fontSize={isBlank ? '8' : '3.6'}
                  fontWeight={isBlank ? '800' : '600'}
                  fill={isBlank ? inkAccent : inkMuted}
                >
                  {isBlank ? '?' : PIECE_DEFS[pt]?.shortName || '摆实物'}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    /* 13. unit_measure: Clean, Spoiler-Free 1:1 Vector Object + Empty 30mm Rail (Screenshot 10 fix!) */
    if (type === 'unit_measure') {
      const obj = String(st.objectName || '小汽车');
      const targetU = Number(st.targetLengthU ?? 4);
      const clampedU = Math.min(6, Math.max(2, targetU));
      const barW = clampedU * UNIT_MM;
      const startX = 8;
      return (
        <>
          <text x={startX} y="7" fontSize="4.6" fontWeight="800" fill={inkMain}>
            {obj}
          </text>

          {/* Left Baseline */}
          <line x1={startX} y1="10" x2={startX} y2="69" stroke={inkMain} strokeWidth="1.2" />

          {/* Right Dashed End Line */}
          <line
            x1={startX + barW}
            y1="10"
            x2={startX + barW}
            y2="69"
            stroke={inkAccent}
            strokeWidth="1"
            strokeDasharray="2.2 1.8"
          />

          {/* Exact 1:1 Object Vector Illustration */}
          <MeasuredObjectIllustration
            objectName={obj}
            startX={startX}
            barW={barW}
            isColor={isColor}
            inkMain={inkMain}
            inkAccent={inkAccent}
            inkGreen={inkGreen}
            inkMuted={inkMuted}
            strokeBox={strokeBox}
            fillSoft={fillSoft}
          />

          {/* Clean Empty 30mm Tall Measuring Rail (Zero clutter text inside) */}
          <rect
            x={startX}
            y="39"
            width={barW}
            height={UNIT_MM}
            fill="#FFFFFF"
            stroke={strokeBox}
            strokeWidth="0.75"
            strokeDasharray="2.4 2"
          />
        </>
      );
    }

    /* 14. logic_filter */
    if (type === 'logic_filter') {
      const ruleText = String(st.ruleText || question.instruction);
      const lines = wrapSvgText(`筛选规则：${ruleText}`, 34, 2);
      const bannerH = lines.length > 1 ? 18 : 13;
      const boxY = bannerH + 6;
      return (
        <>
          <rect x="4" y="3" width="168" height={bannerH} rx="4" fill={fillSoft} stroke={strokeBox} strokeWidth="0.6" />
          <text x="88" y={lines.length > 1 ? 9.5 : 11} textAnchor="middle" fontSize="4.2" fontWeight="700" fill={inkMain}>
            {lines.map((line, i) => (
              <tspan key={i} x="88" dy={i === 0 ? 0 : 5.6}>
                {line}
              </tspan>
            ))}
          </text>

          <rect x="4" y={boxY} width="80" height="55" rx="10" fill={fillGreenSoft} stroke={inkGreen} strokeWidth="1" />
          <text x="44" y={boxY + 9} textAnchor="middle" fontSize="4.8" fontWeight="800" fill={inkGreen}>
            ✓ 符合条件
          </text>

          <rect x="92" y={boxY} width="80" height="55" rx="10" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.9" strokeDasharray="3 2" />
          <text x="132" y={boxY + 9} textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkMuted}>
            ✕ 不符合条件
          </text>
        </>
      );
    }

    /* 15. balance_deduce */
    if (type === 'balance_deduce') {
      return (
        <>
          <text x="6" y="7.5" fontSize="4.2" fontWeight="700" fill={inkGreen}>
            上排 · 已知线索区
          </text>
          <rect x="6" y="10.5" width="72" height="27" rx="4" fill={fillSoft} stroke={strokeBox} strokeWidth="0.7" />
          <text x="88" y="26.5" textAnchor="middle" fontSize="7" fontWeight="800" fill={inkGreen}>
            =
          </text>
          <rect x="98" y="10.5" width="72" height="27" rx="4" fill={fillSoft} stroke={strokeBox} strokeWidth="0.7" />

          <text x="6" y="47" fontSize="4.2" fontWeight="700" fill={inkAccent}>
            下排 · 动手代换区
          </text>
          <rect x="6" y="50" width="72" height="27" rx="4" fill="#FFFFFF" stroke={inkMain} strokeWidth="0.9" />
          <text x="88" y="66" textAnchor="middle" fontSize="7" fontWeight="800" fill={inkAccent}>
            =
          </text>
          <rect x="98" y="50" width="72" height="27" rx="4" fill={fillAccentSoft} stroke={inkAccent} strokeWidth="0.9" strokeDasharray="2.5 2" />
          <text x="134" y="65.5" textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkAccent}>
            放实物验证（? 块）
          </text>
        </>
      );
    }

    /* =====================================================================
     * 16. ALL 15 single_choice QUESTIONS — DEDICATED HANDS-ON VISUAL MATS
     * ===================================================================== */
    const variant = resolveSingleChoiceVariant(question);

    /* 16a. distance_houses (M03-S1-0002) */
    if (variant === 'distance_houses') {
      const rawOpts =
        (st.options as Array<{
          id: string;
          label: string;
          distanceSteps?: number;
          color?: string;
        }>) || [];
      const lanes =
        rawOpts.length > 0
          ? rawOpts.slice(0, 3).map((o, idx) => ({
              id: o.id,
              label: o.label,
              steps: Math.min(6, Math.max(1, Number(o.distanceSteps ?? [1, 4, 6][idx] ?? 1))),
              color: isColor ? o.color || ['#E85334', '#2F6B55', '#3B78A8'][idx] : inkMain,
            }))
          : [
              { id: 'A', label: '红屋顶房子', steps: 1, color: isColor ? '#E85334' : inkMain },
              { id: 'B', label: '绿屋顶房子', steps: 4, color: isColor ? '#2F6B55' : inkMain },
              { id: 'C', label: '蓝屋顶房子', steps: 6, color: isColor ? '#3B78A8' : inkMain },
            ];

      const startX = 2;
      const laneYs = [13, 48, 93];

      const renderHouseIcon = (hx: number, hy: number, size: number, roofColor: string) => {
        const half = size / 2;
        const roofH = size * 0.44;
        const bodyH = size * 0.56;
        return (
          <g>
            <polygon
              points={`${hx},${hy + roofH} ${hx + half},${hy} ${hx + size},${hy + roofH}`}
              fill={roofColor}
              stroke={inkMain}
              strokeWidth="0.7"
              strokeLinejoin="round"
            />
            <rect
              x={hx + size * 0.14}
              y={hy + roofH}
              width={size * 0.72}
              height={bodyH}
              rx="1"
              fill="#FFFFFF"
              stroke={inkMain}
              strokeWidth="0.7"
            />
            <rect
              x={hx + size * 0.38}
              y={hy + roofH + bodyH * 0.36}
              width={size * 0.24}
              height={bodyH * 0.64}
              rx="0.6"
              fill={fillSoft}
              stroke={inkMain}
              strokeWidth="0.55"
            />
          </g>
        );
      };

      return (
        <>
          <text x={startX} y="6.8" fontSize="4.2" fontWeight="700" fill={inkMain}>
            小羊起点线（左端对齐 · 铺 1 单位方块比远近）
          </text>
          <line x1={startX} y1="10" x2={startX} y2="124" stroke={inkAccent} strokeWidth="1.2" />

          {lanes.map((lane, idx) => {
            const ly = laneYs[idx] ?? 13 + idx * 38;
            const endX = startX + lane.steps * UNIT_MM;
            const isFullWidth = lane.steps >= 6;
            return (
              <g key={lane.id}>
                {Array.from({ length: lane.steps }).map((_, stepIdx) => {
                  const sx = startX + stepIdx * UNIT_MM;
                  return (
                    <rect
                      key={`${lane.id}-${stepIdx}`}
                      x={sx}
                      y={ly}
                      width={UNIT_MM}
                      height={UNIT_MM}
                      fill={fillSoft}
                      stroke={inkMain}
                      strokeWidth="0.75"
                    />
                  );
                })}

                {isFullWidth ? (
                  <g>
                    {renderHouseIcon(endX - 15, ly - 13.5, 13, lane.color)}
                    <text
                      x={endX - 18}
                      y={ly - 4.8}
                      textAnchor="end"
                      fontSize="4.2"
                      fontWeight="800"
                      fill={lane.color}
                    >
                      {lane.id}. {lane.label}
                    </text>
                    <line x1={endX} y1={ly - 4} x2={endX} y2={ly} stroke={lane.color} strokeWidth="0.9" />
                  </g>
                ) : (
                  <g>
                    {renderHouseIcon(endX + 4, ly + 6, 18, lane.color)}
                    <text x={endX + 25} y={ly + 17} fontSize="4.4" fontWeight="800" fill={lane.color}>
                      {lane.id}. {lane.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </>
      );
    }

    /* 16b. compare_roads (M05-S1-0002 — Screenshot 8!) */
    if (variant === 'compare_roads') {
      const startX = 12;
      const topPieces: PieceType[] = ['bar_2u'];
      const botPieces: PieceType[] = ['bar_3u', 'bar_2u'];
      const topW = 2 * UNIT_MM; // 60mm
      const botW = 5 * UNIT_MM; // 150mm

      return (
        <>
          <text x={startX} y="6.8" fontSize="4.3" fontWeight="700" fill={inkMain}>
            起跑对齐线（按清单把积木摆进两条 1:1 小路比长短）
          </text>

          {/* Continuous Left Start Line */}
          <line x1={startX} y1="10" x2={startX} y2="88" stroke={inkMain} strokeWidth="1.3" />

          {/* Top Road (A): 2 units = 60mm */}
          <text x={startX + 2} y="15.5" fontSize="4" fontWeight="700" fill={inkAccent}>
            A. 上面的小路（摆 1 根 2 单位长条）
          </text>
          <rect
            x={startX}
            y="18"
            width={topW}
            height={UNIT_MM}
            fill={fillSoft}
            stroke={inkMain}
            strokeWidth="0.85"
          />
          <circle cx={startX + topW + 10} cy="33" r="4.2" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.7" />
          <text x={startX + topW + 10} y="34.5" textAnchor="middle" fontSize="4.2" fontWeight="700" fill={inkMuted}>
            A
          </text>

          {/* Bottom Road (B): 3 + 2 = 5 units = 150mm */}
          <text x={startX + 2} y="54.5" fontSize="4" fontWeight="700" fill={inkGreen}>
            B. 下面的小路（摆 1 根 3 单位长条 + 1 根 2 单位长条）
          </text>
          <rect
            x={startX}
            y="57"
            width={botW}
            height={UNIT_MM}
            fill={fillSoft}
            stroke={inkMain}
            strokeWidth="0.85"
          />
          <line
            x1={startX + 3 * UNIT_MM}
            y1="57"
            x2={startX + 3 * UNIT_MM}
            y2={57 + UNIT_MM}
            stroke={strokeBox}
            strokeWidth="0.65"
            strokeDasharray="2.2 1.8"
          />
          <circle cx={startX + botW + 7.5} cy="72" r="4.2" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.7" />
          <text x={startX + botW + 7.5} y="73.5" textAnchor="middle" fontSize="4.2" fontWeight="700" fill={inkMuted}>
            B
          </text>

          {/* Mini piece checklist legend at top-right */}
          <g>
            <rect x="122" y="18" width="50" height="29" rx="3.5" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.6" />
            <text x="147" y="24" textAnchor="middle" fontSize="3.4" fontWeight="700" fill={inkMuted}>
              所需实木积木
            </text>
            {renderPieceRow([...topPieces, ...botPieces], 147, 27, 6.2, 1.8)}
            <text x="147" y="42.5" textAnchor="middle" fontSize="3.1" fill={inkMuted}>
              2 单位长条×2 + 3 单位长条×1
            </text>
          </g>
        </>
      );
    }

    /* 16c. stability_towers (M04-S2-0001 — Screenshot 9!) */
    if (variant === 'stability_towers') {
      const cards = [
        {
          id: 'A',
          title: 'A 号塔',
          list: '横放 1 单位圆柱 + 2 单位长条',
          kind: 'round_bottom',
        },
        {
          id: 'B',
          title: 'B 号塔',
          list: '平放 2 单位长条 + 1 单位方块',
          kind: 'wide_bottom',
        },
        {
          id: 'C',
          title: 'C 号塔',
          list: '尖朝下三角 + 2 单位长条',
          kind: 'pointy_bottom',
        },
      ];
      const colW = 54;
      const gap = 4;
      const startX = 3;

      return (
        <>
          <text x={w / 2} y="7" textAnchor="middle" fontSize="4.3" fontWeight="700" fill={inkMain}>
            照下方三座塔的摆法动手搭一搭，圈出站得最稳的一座
          </text>
          {cards.map((c, idx) => {
            const x = startX + idx * (colW + gap);
            const cx = x + colW / 2;
            const groundY = 58;
            return (
              <g key={c.id}>
                <rect x={x} y="11" width={colW} height="74" rx="5" fill={fillSoft} stroke={strokeBox} strokeWidth="0.8" />
                <text x={cx} y="18.5" textAnchor="middle" fontSize="4.6" fontWeight="800" fill={inkMain}>
                  {c.title}
                </text>

                {/* Diagram canvas */}
                <rect x={x + 4} y="22" width={colW - 8} height="41" rx="3" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.5" />
                {/* Ground line */}
                <line x1={x + 8} y1={groundY} x2={x + colW - 8} y2={groundY} stroke={inkMain} strokeWidth="0.8" />

                {c.kind === 'round_bottom' && (
                  <g>
                    {/* Rolling horizontal cylinder side view */}
                    <circle cx={cx} cy={groundY - 7} r="7" fill={woodFill('cyl_1u')} stroke={inkMain} strokeWidth="0.8" />
                    <circle cx={cx} cy={groundY - 7} r="3.2" fill="none" stroke={inkMuted} strokeWidth="0.45" />
                    {/* 2u bar balanced on top */}
                    <rect x={cx - 15} y={groundY - 23} width="30" height="9" rx="1" fill={woodFill('bar_2u')} stroke={inkMain} strokeWidth="0.8" />
                    <line x1={cx} y1={groundY - 22.5} x2={cx} y2={groundY - 14.5} stroke={inkMain} strokeOpacity="0.3" strokeWidth="0.5" strokeDasharray="1.5 1.2" />
                  </g>
                )}

                {c.kind === 'wide_bottom' && (
                  <g>
                    {/* Flat wide 2u bar on ground */}
                    <rect x={cx - 15} y={groundY - 10} width="30" height="10" rx="1" fill={woodFill('bar_2u')} stroke={inkMain} strokeWidth="0.8" />
                    <line x1={cx} y1={groundY - 9.5} x2={cx} y2={groundY - 0.5} stroke={inkMain} strokeOpacity="0.3" strokeWidth="0.5" strokeDasharray="1.5 1.2" />
                    {/* 1u cube centered on top */}
                    <rect x={cx - 6.5} y={groundY - 23} width="13" height="13" rx="1" fill={woodFill('cube_1u')} stroke={inkMain} strokeWidth="0.8" />
                  </g>
                )}

                {c.kind === 'pointy_bottom' && (
                  <g>
                    {/* Upside-down pointy triangle touching ground */}
                    <polygon
                      points={`${cx},${groundY} ${cx - 8.5},${groundY - 13} ${cx + 8.5},${groundY - 13}`}
                      fill={woodFill('tri_half')}
                      stroke={inkMain}
                      strokeWidth="0.8"
                      strokeLinejoin="round"
                    />
                    {/* 2u bar balanced on top */}
                    <rect x={cx - 15} y={groundY - 22} width="30" height="9" rx="1" fill={woodFill('bar_2u')} stroke={inkMain} strokeWidth="0.8" />
                    <line x1={cx} y1={groundY - 21.5} x2={cx} y2={groundY - 13.5} stroke={inkMain} strokeOpacity="0.3" strokeWidth="0.5" strokeDasharray="1.5 1.2" />
                  </g>
                )}

                {/* Block checklist */}
                <text x={cx} y="70" textAnchor="middle" fontSize="3.2" fontWeight="600" fill={inkMuted}>
                  {c.list}
                </text>

                {/* Circle-answer mark */}
                <circle cx={cx} cy="78.5" r="3.6" fill="#FFFFFF" stroke={inkAccent} strokeWidth="0.7" />
                <text x={cx} y="79.9" textAnchor="middle" fontSize="3.6" fontWeight="700" fill={inkAccent}>
                  {c.id}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    /* 16d. pier_stability (M04-S3-0005) */
    if (variant === 'pier_stability') {
      const cards = [
        { id: 'A', title: 'A. 三角尖朝上', list: '2 片半单位三角 + 3 单位长条', kind: 'tri' },
        { id: 'B', title: 'B. 平底方块墩', list: '2 块 1 单位方块 + 3 单位长条', kind: 'cube' },
        { id: 'C', title: 'C. 躺着圆滚柱', list: '1 根 2 单位长圆柱 + 3 单位长条', kind: 'cyl' },
      ];
      const colW = 54;
      const gap = 4;
      const startX = 3;

      return (
        <>
          <text x={w / 2} y="7" textAnchor="middle" fontSize="4.3" fontWeight="700" fill={inkMain}>
            用 3 单位长条当桥面，照图试搭三种桥墩并圈出最稳的
          </text>
          {cards.map((c, idx) => {
            const x = startX + idx * (colW + gap);
            const cx = x + colW / 2;
            const groundY = 58;
            return (
              <g key={c.id}>
                <rect x={x} y="11" width={colW} height="74" rx="5" fill={fillSoft} stroke={strokeBox} strokeWidth="0.8" />
                <text x={cx} y="18.5" textAnchor="middle" fontSize="4.2" fontWeight="800" fill={inkMain}>
                  {c.title}
                </text>
                <rect x={x + 4} y="22" width={colW - 8} height="41" rx="3" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.5" />
                <line x1={x + 7} y1={groundY} x2={x + colW - 7} y2={groundY} stroke={inkMain} strokeWidth="0.8" />

                {/* Top bridge deck (3u bar) */}
                <rect x={cx - 19} y={groundY - 21} width="38" height="8" rx="1" fill={woodFill('bar_3u')} stroke={inkMain} strokeWidth="0.8" />

                {c.kind === 'tri' && (
                  <g>
                    <polygon points={`${cx - 15},${groundY} ${cx - 10},${groundY - 13} ${cx - 5},${groundY}`} fill={woodFill('tri_half')} stroke={inkMain} strokeWidth="0.75" />
                    <polygon points={`${cx + 5},${groundY} ${cx + 10},${groundY - 13} ${cx + 15},${groundY}`} fill={woodFill('tri_half')} stroke={inkMain} strokeWidth="0.75" />
                  </g>
                )}
                {c.kind === 'cube' && (
                  <g>
                    <rect x={cx - 16} y={groundY - 13} width="11" height="13" rx="0.8" fill={woodFill('cube_1u')} stroke={inkMain} strokeWidth="0.75" />
                    <rect x={cx + 5} y={groundY - 13} width="11" height="13" rx="0.8" fill={woodFill('cube_1u')} stroke={inkMain} strokeWidth="0.75" />
                  </g>
                )}
                {c.kind === 'cyl' && (
                  <g>
                    <circle cx={cx} cy={groundY - 6.5} r="6.5" fill={woodFill('cyl_2u')} stroke={inkMain} strokeWidth="0.75" />
                    <circle cx={cx} cy={groundY - 6.5} r="2.8" fill="none" stroke={inkMuted} strokeWidth="0.45" />
                  </g>
                )}

                <text x={cx} y="70" textAnchor="middle" fontSize="3.1" fontWeight="600" fill={inkMuted}>
                  {c.list}
                </text>
                <circle cx={cx} cy="78.5" r="3.6" fill="#FFFFFF" stroke={inkAccent} strokeWidth="0.7" />
                <text x={cx} y="79.9" textAnchor="middle" fontSize="3.6" fontWeight="700" fill={inkAccent}>
                  {c.id}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    /* 16e. tri_merge (M04-S1-0002) */
    if (variant === 'tri_merge') {
      const boxX = (w - UNIT_MM) / 2;
      const opts = [
        { id: 'A', label: '正方形小方块', pt: 'cube_1u' as PieceType },
        { id: 'B', label: '圆圆小圆柱', pt: 'cyl_1u' as PieceType },
        { id: 'C', label: '3 单位长条', pt: 'bar_3u' as PieceType },
      ];
      return (
        <>
          <text x={w / 2} y="7" textAnchor="middle" fontSize="4.3" fontWeight="700" fill={inkMain}>
            把 2 片半单位三角放进下方 3×3cm 方框里拼一拼
          </text>

          {/* 1:1 30x30mm try-it square outline with faint diagonal */}
          <rect
            x={boxX}
            y="10.5"
            width={UNIT_MM}
            height={UNIT_MM}
            fill={fillSoft}
            stroke={inkAccent}
            strokeWidth="0.95"
            strokeDasharray="2.4 1.8"
          />
          <line
            x1={boxX}
            y1="10.5"
            x2={boxX + UNIT_MM}
            y2={10.5 + UNIT_MM}
            stroke={strokeBox}
            strokeWidth="0.6"
            strokeDasharray="1.8 1.6"
          />

          {/* 3 Clean Shape Cards */}
          {opts.map((opt, idx) => {
            const cw = 52;
            const cx = 6 + idx * 56;
            return (
              <g key={opt.id}>
                <rect x={cx} y="47" width={cw} height="35" rx="4.5" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.75" />
                {renderPieceRow([opt.pt], cx + cw / 2, 52, 8.5)}
                <text x={cx + cw / 2} y="69" textAnchor="middle" fontSize="3.8" fontWeight="700" fill={inkMain}>
                  {opt.id}. {opt.label}
                </text>
                <circle cx={cx + cw / 2} cy="76.5" r="3.2" fill="#FFFFFF" stroke={inkAccent} strokeWidth="0.65" />
              </g>
            );
          })}
        </>
      );
    }

    /* 16f. bridge_combos (M04-S3-0002, M04-S3-0003, M04-S4-0004) */
    if (variant === 'bridge_combos') {
      const targetU = Number(st.targetU ?? 3);
      const slotW = targetU * UNIT_MM; // 90mm for 3u
      const slotX = (w - slotW) / 2;
      const opts = (st.options as Array<{ id: string; label: string; pieces?: PieceType[] }>) || [];
      const shown = opts.slice(0, 3);
      const colW = 54;

      return (
        <>
          <text x={w / 2} y="6.8" textAnchor="middle" fontSize="4.2" fontWeight="700" fill={inkMain}>
            1:1 小桥比对槽（把下方各组积木放进槽内比长短）
          </text>

          {/* 1:1 90x30mm Empty Bridge Comparison Frame */}
          <line x1={slotX} y1="10" x2={slotX} y2="41" stroke={inkMain} strokeWidth="1.2" />
          <line x1={slotX + slotW} y1="10" x2={slotX + slotW} y2="41" stroke={inkAccent} strokeWidth="1" strokeDasharray="2.2 1.8" />
          <rect
            x={slotX}
            y="10.5"
            width={slotW}
            height={UNIT_MM}
            fill={fillSoft}
            stroke={strokeBox}
            strokeWidth="0.75"
            strokeDasharray="2.2 1.8"
          />

          {/* 3 Combo Checklist Cards */}
          {shown.map((opt, idx) => {
            const x = 3 + idx * (colW + 4);
            const cx = x + colW / 2;
            const pcs = opt.pieces || [];
            const desc = pcs.length > 0 ? summarizePieces(pcs) : opt.label;
            const lines = wrapSvgText(desc, 13.5, 2);
            return (
              <g key={opt.id}>
                <rect x={x} y="47" width={colW} height="42" rx="4.5" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.75" />
                <text x={x + 5} y="53.5" fontSize="4.2" fontWeight="800" fill={inkAccent}>
                  {opt.id}
                </text>
                <circle cx={x + colW - 6} cy="52" r="3" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.6" />
                {pcs.length > 0 && renderPieceRow(pcs, cx, 57, 7.2, 1.8)}
                <text x={cx} y={lines.length > 1 ? 74 : 76.5} textAnchor="middle" fontSize="3.4" fontWeight="600" fill={inkMain}>
                  {lines.map((line, li) => (
                    <tspan key={li} x={cx} dy={li === 0 ? 0 : 4.5}>
                      {line}
                    </tspan>
                  ))}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    /* 16g. complement_pairs (M04-S4-0002) */
    if (variant === 'complement_pairs') {
      const slotW = 2 * UNIT_MM; // 60mm
      const slotX = (w - slotW) / 2;
      const pairs: Array<{ id: string; pieces: PieceType[]; text: string }> = [
        { id: 'A', pieces: ['wedge_1u', 'wedge_1u'], text: '2 块 1 单位斜切块' },
        { id: 'B', pieces: ['tri_half', 'tri_half'], text: '2 片半单位三角' },
        { id: 'C', pieces: ['cyl_1u', 'tri_half'], text: '1 单位圆柱 + 半单位三角' },
      ];
      const colW = 54;

      return (
        <>
          <text x={w / 2} y="6.8" textAnchor="middle" fontSize="4.2" fontWeight="700" fill={inkMain}>
            1:1 目标长方体框（把每对积木放进框里试试能不能拼满）
          </text>
          <rect
            x={slotX}
            y="10.5"
            width={slotW}
            height={UNIT_MM}
            fill={fillSoft}
            stroke={inkAccent}
            strokeWidth="0.95"
            strokeDasharray="2.4 1.8"
          />

          {pairs.map((p, idx) => {
            const x = 3 + idx * (colW + 4);
            const cx = x + colW / 2;
            return (
              <g key={p.id}>
                <rect x={x} y="47" width={colW} height="42" rx="4.5" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.75" />
                <text x={x + 5} y="53.5" fontSize="4.2" fontWeight="800" fill={inkAccent}>
                  {p.id}
                </text>
                <circle cx={x + colW - 6} cy="52" r="3" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.6" />
                {renderPieceRow(p.pieces, cx, 57, 7.8, 2.5)}
                <text x={cx} y="76.5" textAnchor="middle" fontSize="3.4" fontWeight="600" fill={inkMain}>
                  {p.text}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    /* 16h. odd_one_out (M06-S1-0002) */
    if (variant === 'odd_one_out') {
      const opts = (st.options as Array<{ id: string; pieceType?: PieceType }>) || [
        { id: 'A', pieceType: 'cube_1u' },
        { id: 'B', pieceType: 'cube_1u' },
        { id: 'C', pieceType: 'cyl_1u' },
        { id: 'D', pieceType: 'cube_1u' },
      ];
      const count = opts.length;
      const gap = 8;
      const totalW = count * UNIT_MM + (count - 1) * gap;
      const startX = (w - totalW) / 2;

      return (
        <>
          <text x={w / 2} y="7.5" textAnchor="middle" fontSize="4.3" fontWeight="700" fill={inkMain}>
            按格子浅字摆上 4 块积木，圈出和大家不一样的一块
          </text>
          {opts.map((opt, idx) => {
            const x = startX + idx * (UNIT_MM + gap);
            const pt = opt.pieceType || 'cube_1u';
            return (
              <g key={opt.id}>
                <rect x={x} y="13" width={UNIT_MM} height={UNIT_MM} rx="1.5" fill={fillSoft} stroke={inkMain} strokeWidth="0.8" />
                <text x={x + 15} y="21" textAnchor="middle" fontSize="3.4" fill={inkMuted}>
                  第 {idx + 1} 块
                </text>
                <text x={x + 15} y="32" textAnchor="middle" fontSize="3.6" fontWeight="600" fill={inkMuted}>
                  {PIECE_DEFS[pt]?.shortName || '积木'}
                </text>
                <circle cx={x + 15} cy="50.5" r="3.6" fill="#FFFFFF" stroke={inkAccent} strokeWidth="0.7" />
                <text x={x + 15} y="51.9" textAnchor="middle" fontSize="3.6" fontWeight="700" fill={inkAccent}>
                  {idx + 1}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    /* 16i. rule_breaker (M06-S2-0002) */
    if (variant === 'rule_breaker') {
      const opts = (st.options as Array<{ id: string; pieceType?: PieceType }>) || [
        { id: '1', pieceType: 'cube_1u' },
        { id: '2', pieceType: 'cyl_1u' },
        { id: '3', pieceType: 'cube_1u' },
        { id: '4', pieceType: 'tri_half' },
        { id: '5', pieceType: 'cube_1u' },
      ];
      const totalW = opts.length * UNIT_MM;
      const startX = (w - totalW) / 2;

      return (
        <>
          <text x={w / 2} y="7.5" textAnchor="middle" fontSize="4.3" fontWeight="700" fill={inkMain}>
            按格子浅字摆出队伍，圈出没有遵守规律的那一位
          </text>
          {opts.map((opt, idx) => {
            const x = startX + idx * UNIT_MM;
            const pt = opt.pieceType || 'cube_1u';
            return (
              <g key={opt.id}>
                <rect x={x} y="13" width={UNIT_MM} height={UNIT_MM} fill="#FFFFFF" stroke={inkMain} strokeWidth="0.8" />
                <text x={x + 15} y="21" textAnchor="middle" fontSize="3.4" fill={inkMuted}>
                  第 {idx + 1} 位
                </text>
                <text x={x + 15} y="32" textAnchor="middle" fontSize="3.6" fontWeight="600" fill={inkMuted}>
                  {PIECE_DEFS[pt]?.shortName || '积木'}
                </text>
                <circle cx={x + 15} cy="50.5" r="3.6" fill="#FFFFFF" stroke={inkAccent} strokeWidth="0.7" />
                <text x={x + 15} y="51.9" textAnchor="middle" fontSize="3.6" fontWeight="700" fill={inkAccent}>
                  {idx + 1}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    /* 16j. house_designs (M06-S4-0001) */
    if (variant === 'house_designs') {
      const constraints = (st.constraints as string[]) || [
        '要求 1：至少有两层高',
        '要求 2：屋顶必须是三角形',
        '要求 3：最底层不能用圆柱体',
      ];
      const opts = (st.options as Array<{
        id: string;
        label: string;
        hasRoof?: string;
        bottom?: string;
      }>) || [
        { id: 'A', label: '方案 A', hasRoof: 'tri', bottom: 'cyl' },
        { id: 'B', label: '方案 B', hasRoof: 'flat', bottom: 'cube' },
        { id: 'C', label: '方案 C', hasRoof: 'tri', bottom: 'bar' },
      ];
      const colW = 54;

      return (
        <>
          {/* Design Requirements Strip */}
          <rect x="3" y="2.5" width="170" height="14" rx="3.5" fill={fillSoft} stroke={strokeBox} strokeWidth="0.65" />
          <text x="88" y="11" textAnchor="middle" fontSize="3.6" fontWeight="700" fill={inkMain}>
            {constraints.join('   ·   ')}
          </text>

          {opts.slice(0, 3).map((opt, idx) => {
            const x = 3 + idx * (colW + 4);
            const cx = x + colW / 2;
            const groundY = 67;
            const roofText = opt.hasRoof === 'tri' ? '半单位三角' : '2 单位长条';
            const botText =
              opt.bottom === 'cyl'
                ? '1 单位圆柱'
                : opt.bottom === 'cube'
                ? '1 单位方块'
                : '2 单位长条';

            return (
              <g key={opt.id}>
                <rect x={x} y="21" width={colW} height="74" rx="5" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.8" />
                <text x={cx} y="28.5" textAnchor="middle" fontSize="4.5" fontWeight="800" fill={inkMain}>
                  {opt.label}
                </text>

                <rect x={x + 5} y="32" width={colW - 10} height="39" rx="3" fill={fillSoft} stroke={strokeBox} strokeWidth="0.45" />
                <line x1={x + 9} y1={groundY} x2={x + colW - 9} y2={groundY} stroke={inkMain} strokeWidth="0.8" />

                {/* Bottom block */}
                {opt.bottom === 'cyl' && (
                  <g>
                    <circle cx={cx} cy={groundY - 7} r="7" fill={woodFill('cyl_1u')} stroke={inkMain} strokeWidth="0.8" />
                    <circle cx={cx} cy={groundY - 7} r="3" fill="none" stroke={inkMuted} strokeWidth="0.4" />
                  </g>
                )}
                {opt.bottom === 'cube' && (
                  <rect x={cx - 7} y={groundY - 14} width="14" height="14" rx="0.8" fill={woodFill('cube_1u')} stroke={inkMain} strokeWidth="0.8" />
                )}
                {opt.bottom !== 'cyl' && opt.bottom !== 'cube' && (
                  <rect x={cx - 14} y={groundY - 12} width="28" height="12" rx="0.8" fill={woodFill('bar_2u')} stroke={inkMain} strokeWidth="0.8" />
                )}

                {/* Top roof block */}
                {opt.hasRoof === 'tri' ? (
                  <polygon
                    points={`${cx - 10},${groundY - (opt.bottom === 'bar' ? 12 : 14)} ${cx},${groundY - (opt.bottom === 'bar' ? 24 : 26)} ${cx + 10},${groundY - (opt.bottom === 'bar' ? 12 : 14)}`}
                    fill={woodFill('tri_half')}
                    stroke={inkMain}
                    strokeWidth="0.8"
                    strokeLinejoin="round"
                  />
                ) : (
                  <rect
                    x={cx - 14}
                    y={groundY - (opt.bottom === 'bar' ? 21 : 23)}
                    width="28"
                    height="9"
                    rx="0.8"
                    fill={woodFill('bar_2u')}
                    stroke={inkMain}
                    strokeWidth="0.8"
                  />
                )}

                <text x={cx} y="79" textAnchor="middle" fontSize="3.2" fontWeight="600" fill={inkMuted}>
                  上：{roofText} / 下：{botText}
                </text>
                <circle cx={cx} cy="88" r="3.5" fill="#FFFFFF" stroke={inkAccent} strokeWidth="0.7" />
                <text x={cx} y="89.4" textAnchor="middle" fontSize="3.5" fontWeight="700" fill={inkAccent}>
                  {opt.id}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    /* 16k. measure_predict (M05-S4-0006) */
    if (variant === 'measure_predict') {
      const barW = 6 * UNIT_MM; // 180mm
      const startX = 4;
      const opts = [
        { id: 'A', label: '2 根 2 单位长条' },
        { id: 'B', label: '3 根 2 单位长条' },
        { id: 'C', label: '6 根 2 单位长条' },
      ];

      return (
        <>
          <rect x="4" y="2.5" width="180" height="14" rx="3.5" fill={fillSoft} stroke={strokeBox} strokeWidth="0.65" />
          <text x="94" y="11" textAnchor="middle" fontSize="3.8" fontWeight="700" fill={inkMain}>
            已知：用 1 单位方块量刚好 6 块   ·   1 根 2 单位长条 = 2 块 1 单位方块
          </text>

          <text x={startX} y="24" fontSize="3.9" fontWeight="700" fill={inkMuted}>
            先猜一猜并圈出答案，再用 2 单位长条铺进下方 1:1 轨道验证
          </text>

          {/* 1:1 180x30mm Empty Verification Rail */}
          <line x1={startX} y1="27" x2={startX} y2="60" stroke={inkMain} strokeWidth="1.2" />
          <line x1={startX + barW} y1="27" x2={startX + barW} y2="60" stroke={inkAccent} strokeWidth="1" strokeDasharray="2.2 1.8" />
          <rect
            x={startX}
            y="28"
            width={barW}
            height={UNIT_MM}
            fill="#FFFFFF"
            stroke={strokeBox}
            strokeWidth="0.75"
            strokeDasharray="2.4 2"
          />

          {/* 3 Clean Guess Options (No spoiler length labels!) */}
          {opts.map((opt, idx) => {
            const x = 4 + idx * 61;
            return (
              <g key={opt.id}>
                <rect x={x} y="67" width="58" height="20" rx="4" fill={fillSoft} stroke={strokeBox} strokeWidth="0.75" />
                <circle cx={x + 8} cy="77" r="3.4" fill="#FFFFFF" stroke={inkAccent} strokeWidth="0.7" />
                <text x={x + 8} y="78.3" textAnchor="middle" fontSize="3.5" fontWeight="700" fill={inkAccent}>
                  {opt.id}
                </text>
                <text x={x + 15} y="78.5" fontSize="4" fontWeight="700" fill={inkMain}>
                  {opt.label}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    /* 16l. order_deduce (M06-S3-0005) */
    if (variant === 'order_deduce') {
      const gap = 10;
      const totalW = 3 * UNIT_MM + 2 * gap;
      const startX = (w - totalW) / 2;
      const labels = ['第 1 名（最前）', '第 2 名', '第 3 名（最后）'];

      return (
        <>
          <rect x="4" y="2.5" width="168" height="19" rx="4" fill={fillSoft} stroke={strokeBox} strokeWidth="0.65" />
          <text x="10" y="9.5" fontSize="3.9" fontWeight="700" fill={inkMain}>
            线索 1：半单位三角排在队伍最后面（第 3 名）
          </text>
          <text x="10" y="17" fontSize="3.9" fontWeight="700" fill={inkMain}>
            线索 2：1 单位方块排在 1 单位圆柱的前面
          </text>

          {/* 3 x 1:1 30x30mm Queue Slots */}
          {labels.map((lbl, idx) => {
            const x = startX + idx * (UNIT_MM + gap);
            return (
              <g key={lbl}>
                <text x={x + 15} y="30" textAnchor="middle" fontSize="3.8" fontWeight="700" fill={idx === 0 ? inkAccent : inkMain}>
                  {lbl}
                </text>
                <rect
                  x={x}
                  y="33"
                  width={UNIT_MM}
                  height={UNIT_MM}
                  rx="1.5"
                  fill={idx === 0 ? fillAccentSoft : '#FFFFFF'}
                  stroke={idx === 0 ? inkAccent : inkMain}
                  strokeWidth={idx === 0 ? '1' : '0.8'}
                />
              </g>
            );
          })}

          {/* Piece Checklist */}
          <text x={w / 2} y="73" textAnchor="middle" fontSize="3.7" fontWeight="700" fill={inkMuted}>
            拿出 3 块实物按线索摆进格子：1 单位方块 · 1 单位圆柱 · 半单位三角
          </text>
          {renderPieceRow(['cube_1u', 'cyl_1u', 'tri_half'], w / 2, 76, 6.5, 4)}
        </>
      );
    }

    /* 16m. design_5u_cyl (M06-S4-0006) */
    if (variant === 'design_5u_cyl') {
      const slotW = 5 * UNIT_MM; // 150mm
      const slotX = (w - slotW) / 2;
      const combos: Array<{ id: string; pieces: PieceType[]; label: string }> = [
        { id: 'A', pieces: ['bar_3u', 'bar_2u'], label: '3 单位长条 + 2 单位长条' },
        { id: 'B', pieces: ['bar_2u', 'cyl_2u'], label: '2 单位长条 + 2 单位圆柱' },
        { id: 'C', pieces: ['bar_3u', 'cyl_2u'], label: '3 单位长条 + 2 单位圆柱' },
      ];
      const colW = 56;

      return (
        <>
          <rect x="4" y="2.5" width="174" height="12.5" rx="3.5" fill={fillSoft} stroke={strokeBox} strokeWidth="0.65" />
          <text x="91" y="10.2" textAnchor="middle" fontSize="3.8" fontWeight="700" fill={inkMain}>
            要求 1：总长度刚好等于 5 单位    ·    要求 2：必须包含至少 1 个圆柱
          </text>

          {/* 1:1 150x30mm Empty Verification Rail */}
          <line x1={slotX} y1="19" x2={slotX} y2="51" stroke={inkMain} strokeWidth="1.2" />
          <line x1={slotX + slotW} y1="19" x2={slotX + slotW} y2="51" stroke={inkAccent} strokeWidth="1" strokeDasharray="2.2 1.8" />
          <rect
            x={slotX}
            y="20"
            width={slotW}
            height={UNIT_MM}
            fill="#FFFFFF"
            stroke={strokeBox}
            strokeWidth="0.75"
            strokeDasharray="2.4 2"
          />

          {/* 3 Candidate Combination Cards (Zero spoiler!) */}
          {combos.map((c, idx) => {
            const x = 4 + idx * (colW + 3);
            const cx = x + colW / 2;
            const lines = wrapSvgText(c.label, 14, 2);
            return (
              <g key={c.id}>
                <rect x={x} y="57" width={colW} height="41" rx="4.5" fill={fillSoft} stroke={strokeBox} strokeWidth="0.75" />
                <text x={x + 5} y="63.5" fontSize="4.2" fontWeight="800" fill={inkAccent}>
                  {c.id}
                </text>
                <circle cx={x + colW - 6} cy="62" r="3" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.6" />
                {renderPieceRow(c.pieces, cx, 67, 6.8, 1.8)}
                <text x={cx} y={lines.length > 1 ? 82.5 : 85} textAnchor="middle" fontSize="3.3" fontWeight="600" fill={inkMain}>
                  {lines.map((line, li) => (
                    <tspan key={li} x={cx} dy={li === 0 ? 0 : 4.4}>
                      {line}
                    </tspan>
                  ))}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    /* 16n. Generic single_choice fallback */
    const opts = (st.options as Array<{ id: string; label: string; pieces?: PieceType[] }>) || [];
    const shownOpts =
      opts.length > 0
        ? opts.slice(0, 3)
        : [
            { id: 'A', label: '方案 A' },
            { id: 'B', label: '方案 B' },
            { id: 'C', label: '方案 C' },
          ];
    const colW = (w - 8 - (shownOpts.length - 1) * 4) / shownOpts.length;
    const maxUnits = shownOpts.length <= 2 ? 15 : 10.2;
    const wrappedOpts = shownOpts.map((o) => wrapSvgText(`${o.id}. ${o.label}`, maxUnits, 2));
    const anyTwoLines = wrappedOpts.some((lines) => lines.length > 1);
    const innerTopY = anyTwoLines ? 28 : 24;
    const innerH = anyTwoLines ? 42 : 46;

    return (
      <>
        <text x={w / 2} y="8" textAnchor="middle" fontSize="4.3" fontWeight="700" fill={inkMuted}>
          动手实操验证区
        </text>
        {shownOpts.map((opt, idx) => {
          const x = 4 + idx * (colW + 4);
          const lines = wrappedOpts[idx];
          return (
            <g key={opt.id}>
              <rect x={x} y="12" width={colW} height="62" rx="5" fill={fillSoft} stroke={strokeBox} strokeWidth="0.8" />
              <text
                x={x + colW / 2}
                y={lines.length > 1 ? 18.5 : 20.5}
                textAnchor="middle"
                fontSize="4.1"
                fontWeight="800"
                fill={inkMain}
              >
                {lines.map((line, li) => (
                  <tspan key={li} x={x + colW / 2} dy={li === 0 ? 0 : 5.4}>
                    {line}
                  </tspan>
                ))}
              </text>
              <rect
                x={x + 4}
                y={innerTopY}
                width={colW - 8}
                height={innerH}
                rx="3"
                fill="#FFFFFF"
                stroke={strokeBox}
                strokeWidth="0.5"
                strokeDasharray="2 1.8"
              />
            </g>
          );
        })}
      </>
    );
  };

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={svgStyle} className="shrink-0">
      {renderContent()}
    </svg>
  );
};
