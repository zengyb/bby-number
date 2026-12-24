import React from 'react';
import { PIECE_DEFS, UNIT_MM } from '../data/kits';
import { PieceType, StructuredQuestion } from '../types/moduwood';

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

function inferPatternRuleLabel(seq: Array<PieceType | null>): string {
  const filled = seq.filter((p): p is PieceType => Boolean(p));
  if (filled.length < 3) return 'ABAB';
  // Check 4-beat ABBC pattern explicitly before generic distinct >= 3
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
 * (CJK = 1.0, ASCII/digits = 0.56) so labels never truncate mid-phrase.
 */
function wrapSvgText(text: string, maxUnitsPerLine: number, maxLines = 2): string[] {
  const clean = text.trim();
  if (!clean) return [''];

  const charUnits = (ch: string) => (/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(ch) ? 1.0 : 0.58);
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

    const splitAt = lastGoodBreak >= Math.floor(cutIdx * 0.55) ? lastGoodBreak : Math.max(1, cutIdx);
    lines.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }

  return lines.length > 0 ? lines : [clean];
}

const VIEW_CN: Record<string, string> = {
  frontview: '正面（站在珊瑚红边前平视）',
  topview: '头顶俯视（从正上方往下看）',
  leftview: '左侧平视',
  rightview: '右侧平视',
};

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
      : '1u 立方体等常见实木积木';

  switch (type) {
    case 'scale_compare': {
      const lp = (st.leftPieces as PieceType[]) || ['cube_1u'];
      const rp = (st.rightPieces as PieceType[]) || ['cube_1u', 'cube_1u'];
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
        materialsText: `${tc + bc} 块 1u 立方体`,
        setupText: `家长摆题：上排紧凑格子依次放 ${tc} 块 1u 方块，下排拉宽格子依次放 ${bc} 块 1u 方块，引导孩子不受长度迷惑判断多少。`,
        widthMm: 188,
        heightMm: 84,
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
        materialsText: `至少 ${tc + 2} 块 1u 立方体`,
        setupText: isDotOnly
          ? `家长摆题：将一堆 1u 方块放在垫板旁，请孩子先数上方点阵卡片（共 ${tc} 个圆点），再一边点数一边把同样多的实物积木放进 3×3cm 格子中。`
          : `家长摆题：将一堆 1u 方块放在垫板旁，请孩子按目标数「${tc}」一边点数一边把实物积木放进 3×3cm 格子中。`,
        widthMm: cols * UNIT_MM + 16,
        heightMm: rows * UNIT_MM + 24 + cardExtraH,
      };
    }

    case 'basket_decompose': {
      const total = Number(st.total ?? 5);
      const minPer = Number(st.min_per_basket ?? q.success_rule.min_per_basket ?? 1);
      const req = Number(q.success_rule.required_solution_count ?? 2);
      return {
        matTypeLabel: '双篮分合实操垫',
        materialsText: `${total} 块 1u 立方体`,
        setupText: `家长摆题：先将 ${total} 块 1u 方块全放在上方总盘，请孩子分进左右两篮（每篮至少 ${minPer} 块），找出 ${req} 种分法并口述或记录。`,
        widthMm: 176,
        heightMm: 102,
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
        materialsText: `${target} 块 1u 立方体`,
        setupText: `家长摆题：先在实线「原有」格放入 ${start} 块 1u 方块，${target - start} 个虚线「添上」空位留空，请孩子添实物积木补齐至 ${target} 块。`,
        widthMm: cols * UNIT_MM + 16,
        heightMm: rows * UNIT_MM + 28,
      };
    }

    case 'balance_equalize': {
      const lc = Number(st.left_count ?? st.leftCount ?? 2);
      const rc = Number(st.right_count ?? st.rightCount ?? 6);
      return {
        matTypeLabel: '移多补少天平垫',
        materialsText: `${lc + rc} 块 1u 立方体`,
        setupText: `家长摆题：左盘放 ${lc} 块、右盘放 ${rc} 块 1u 方块，请孩子亲自从多的一边搬积木到少的一边，直到两边一样多。`,
        widthMm: 176,
        heightMm: 82,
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
        materialsText: `${lc + rc + Math.max(0, delta)} 块 1u 立方体`,
        setupText: `家长摆题：先在左盘放 ${lc} 块、右盘放 ${rc} 块，先让孩子猜「若给${side}${act}谁更多」，说完再动手操作验证。`,
        widthMm: 176,
        heightMm: 80,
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
        materialsText: '1 块 1u 立方体（或小摆件作参照物）',
        setupText: `家长摆题：将参照积木放在标有「${ref.label}」的 3×3cm 格内，按题目口令请孩子把另一块实物积木放到指定方位格。`,
        widthMm: cols * UNIT_MM + 16,
        heightMm: rows * UNIT_MM + 18,
      };
    }

    case 'path_navigation': {
      const rows = Number(st.rows ?? 3);
      const cols = Number(st.cols ?? 4);
      return {
        matTypeLabel: `1:1 ${rows}×${cols} 路径棋盘垫`,
        materialsText: '1 块 1u 立方体（当抱抱羊棋子）+ 蓝/灰块当障碍',
        setupText: `家长摆题：把 1 块实物方块放在「起点」格，引导孩子一步一步推动积木绕开障碍到达「终点」并说出每步方向。`,
        widthMm: cols * UNIT_MM + 14,
        heightMm: rows * UNIT_MM + 18,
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
      return {
        matTypeLabel: `1:1 ${rows}×${cols} 立体搭塔底板`,
        materialsText: `${total} 块 1u 立方体`,
        setupText:
          type === 'tower_views'
            ? `家长摆题：照底板格子里的层数提示（${matrixDesc}）搭出实物积木塔，请孩子从「${VIEW_CN[ask] || '正面'}」观察并描述轮廓。`
            : `家长摆题：照底板层数（${matrixDesc}）搭好实物塔，请孩子先目测猜总块数，再逐层拆开验证共 ${total} 块。`,
        widthMm: cols * UNIT_MM + 56,
        heightMm: rows * UNIT_MM + 44,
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
        setupText: `家长摆题：按「${rule}」规律用实物积木摆出已知格（${preDesc}），将「?」格留空请孩子挑实物积木接续。`,
        widthMm: Math.max(cols, 4) * UNIT_MM + 16,
        heightMm: useTwoRows ? 2 * UNIT_MM + 34 : 62,
      };
    }

    case 'unit_measure': {
      const obj = String(st.objectName || '小汽车');
      const targetU = Number(st.targetLengthU ?? 4);
      const unitPiece = (st.unitPiece as PieceType) || 'cube_1u';
      const unitU = Number(st.unitLengthU ?? 1);
      const clampedU = Math.min(6, Math.max(2, targetU));
      return {
        matTypeLabel: `1:1 实寸测量轨道（${targetU * 3}cm）`,
        materialsText: `${Math.ceil(targetU / unitU) + 1} 块${PIECE_DEFS[unitPiece]?.shortName || '1u 方块'}`,
        setupText: `家长摆题：把实物「${PIECE_DEFS[unitPiece]?.shortName || '1u 方块'}」递给孩子，请他紧贴左端 0 起点线首尾相接摆在下方轨道内量出${obj}的长度。`,
        widthMm: clampedU * UNIT_MM + 16,
        heightMm: 78,
      };
    }

    case 'logic_filter': {
      const ruleText = String(st.ruleText || q.instruction);
      const wrapped = wrapSvgText(`筛选规则：${ruleText}`, 34, 2);
      return {
        matTypeLabel: '双圈属性分类操作垫',
        materialsText: matList,
        setupText: `家长摆题：将对应形状的实物积木混放一旁，读出筛选条件「${ruleText}」，请孩子亲手分拣进左右两个分类框。`,
        widthMm: 176,
        heightMm: wrapped.length > 1 ? 87 : 82,
      };
    }

    case 'balance_deduce': {
      const rules = (st.rules as Array<{ note: string }>) || [];
      const clueSummary = rules.map((r) => r.note).join('；') || '按题目线索摆放';
      return {
        matTypeLabel: '两层天平等量代换垫',
        materialsText: matList,
        setupText: `家长摆题：在上排线索天平摆出「${clueSummary}」，下排左盘放目标积木，请孩子用实物积木动手代换验证右盘数量。`,
        widthMm: 176,
        heightMm: 84,
      };
    }

    case 'single_choice':
    default: {
      const opts = (st.options as Array<{ label: string }>) || [];
      const optNames = opts
        .slice(0, 3)
        .map((o) => o.label)
        .join(' / ');
      return {
        matTypeLabel: '实物探索操作工作垫',
        materialsText: matList,
        setupText: `家长摆题：给孩子提供对应实木积木，在工作垫的空框内动手试拼/验证（${optNames || '不同方案'}），操作后再口头说出结论。`,
        widthMm: 176,
        heightMm: 80,
      };
    }
  }
}

interface MeasureIllustrationProps {
  objectName: string;
  startX: number;
  barW: number;
  isColor: boolean;
  inkMain: string;
  inkAccent: string;
  inkGreen: string;
  inkMuted: string;
  strokeBox: string;
  fillSoft: string;
}

/**
 * Renders a recognizable, exact-width (from x = startX to x = startX + barW)
 * 1:1 vector illustration of the measured object inside y = 11..37mm.
 */
const MeasuredObjectIllustration: React.FC<MeasureIllustrationProps> = ({
  objectName,
  startX,
  barW,
  isColor,
  inkMain,
  inkAccent,
  inkGreen,
  inkMuted,
  strokeBox,
  fillSoft,
}) => {
  const endX = startX + barW;

  // 1. Bridge / Rainbow Bridge (小桥 / 大桥 / 彩虹)
  if (objectName.includes('桥')) {
    const isRainbow = objectName.includes('彩虹');
    const archCount = barW >= 140 ? 3 : barW >= 95 ? 2 : 1;
    const deckY = isRainbow ? 24.5 : 22;
    const baseY = 36.2;
    const pierW = 6.5;
    const innerStart = startX + pierW;
    const innerSpan = barW - pierW * 2;
    const archStep = innerSpan / archCount;
    const railTopY = deckY - 4.2;
    const postCount = Math.max(4, Math.round(barW / 12));

    const deckFill = isColor ? '#E8C99B' : '#EAE8E4';
    const pierFill = isColor ? '#D9B684' : '#DDDAD4';
    const waterStroke = isColor ? '#6BA3BE' : '#888888';

    return (
      <g>
        {/* Optional Rainbow Arcs spanning the bridge */}
        {isRainbow && (
          <g fill="none">
            <path
              d={`M ${startX + 4} ${deckY} Q ${startX + barW / 2} 6 ${endX - 4} ${deckY}`}
              stroke={isColor ? '#E85334' : '#3A3A3A'}
              strokeWidth="2.1"
              strokeOpacity={isColor ? 0.85 : 0.7}
            />
            <path
              d={`M ${startX + 9} ${deckY} Q ${startX + barW / 2} 9.2 ${endX - 9} ${deckY}`}
              stroke={isColor ? '#F2A93B' : '#777777'}
              strokeWidth="2.0"
              strokeOpacity={isColor ? 0.85 : 0.6}
            />
            <path
              d={`M ${startX + 14} ${deckY} Q ${startX + barW / 2} 12.4 ${endX - 14} ${deckY}`}
              stroke={isColor ? '#4BA37B' : '#AAAAAA'}
              strokeWidth="1.9"
              strokeOpacity={isColor ? 0.85 : 0.6}
            />
          </g>
        )}

        {/* Top Handrail & Balustrade Posts (flush from startX to endX) */}
        <line x1={startX + 0.6} y1={railTopY} x2={endX - 0.6} y2={railTopY} stroke={inkMain} strokeWidth="1.0" strokeLinecap="round" />
        <line x1={startX + 0.6} y1={railTopY + 2.1} x2={endX - 0.6} y2={railTopY + 2.1} stroke={strokeBox} strokeWidth="0.55" />
        {Array.from({ length: postCount + 1 }).map((_, i) => {
          const px = startX + 0.6 + ((barW - 1.2) * i) / postCount;
          return (
            <line
              key={`post-${i}`}
              x1={px}
              y1={railTopY}
              x2={px}
              y2={deckY}
              stroke={inkMain}
              strokeWidth={i === 0 || i === postCount ? '1.1' : '0.65'}
            />
          );
        })}

        {/* Bridge Deck Plank (exact startX to endX) */}
        <rect
          x={startX}
          y={deckY}
          width={barW}
          height="3.4"
          rx="0.6"
          fill={deckFill}
          stroke={inkMain}
          strokeWidth="0.85"
        />

        {/* Bridge Underbody & Arches (exact startX to endX) */}
        <path
          d={(() => {
            let d = `M ${startX} ${deckY + 3.4} L ${endX} ${deckY + 3.4} L ${endX} ${baseY} L ${endX - pierW} ${baseY} `;
            for (let i = archCount - 1; i >= 0; i--) {
              const ax1 = innerStart + i * archStep;
              const ax2 = ax1 + archStep;
              const mid = (ax1 + ax2) / 2;
              const archTop = deckY + 4.8;
              d += `L ${ax2 - 1.8} ${baseY} Q ${mid} ${archTop} ${ax1 + 1.8} ${baseY} L ${ax1} ${baseY} `;
            }
            d += `L ${startX} ${baseY} Z`;
            return d;
          })()}
          fill={pierFill}
          stroke={inkMain}
          strokeWidth="0.8"
          strokeLinejoin="round"
        />

        {/* Gentle water wave ripples under arches */}
        {Array.from({ length: archCount }).map((_, i) => {
          const cx = innerStart + i * archStep + archStep / 2;
          const rw = Math.min(14, archStep * 0.42);
          return (
            <path
              key={`wave-${i}`}
              d={`M ${cx - rw} ${baseY - 0.8} Q ${cx - rw / 2} ${baseY - 2.3} ${cx} ${baseY - 0.8} Q ${cx + rw / 2} ${baseY + 0.7} ${cx + rw} ${baseY - 0.8}`}
              fill="none"
              stroke={waterStroke}
              strokeWidth="0.7"
              strokeLinecap="round"
            />
          );
        })}
      </g>
    );
  }

  // 2. Toy Car (小汽车 / 汽车)
  if (objectName.includes('汽车') || (objectName.includes('车') && !objectName.includes('火车'))) {
    const bodyTop = 21.5;
    const bodyBottom = 32;
    const roofTop = 13;
    const wheelR = 4.6;
    const wheelY = 32.2;
    const wheel1X = startX + barW * 0.22;
    const wheel2X = startX + barW * 0.78;
    const carFill = isColor ? '#F5A487' : '#EAE8E4';
    const cabFill = isColor ? '#FCE6DC' : '#F4F3F0';
    const wheelFill = isColor ? '#3B3028' : '#2A2A2A';

    return (
      <g>
        {/* Cabin roof */}
        <path
          d={`M ${startX + barW * 0.16} ${bodyTop} L ${startX + barW * 0.28} ${roofTop} L ${startX + barW * 0.64} ${roofTop} L ${startX + barW * 0.78} ${bodyTop} Z`}
          fill={cabFill}
          stroke={inkMain}
          strokeWidth="0.85"
          strokeLinejoin="round"
        />
        {/* Side Windows */}
        <path
          d={`M ${startX + barW * 0.21} ${bodyTop - 1.1} L ${startX + barW * 0.3} ${roofTop + 1.5} L ${startX + barW * 0.46} ${roofTop + 1.5} L ${startX + barW * 0.46} ${bodyTop - 1.1} Z`}
          fill="#FFFFFF"
          stroke={inkMain}
          strokeWidth="0.6"
        />
        <path
          d={`M ${startX + barW * 0.49} ${bodyTop - 1.1} L ${startX + barW * 0.49} ${roofTop + 1.5} L ${startX + barW * 0.62} ${roofTop + 1.5} L ${startX + barW * 0.72} ${bodyTop - 1.1} Z`}
          fill="#FFFFFF"
          stroke={inkMain}
          strokeWidth="0.6"
        />

        {/* Exact-width Car Body (bumper to bumper: startX .. endX) */}
        <path
          d={`M ${startX + 1.5} ${bodyTop} L ${endX - 2.5} ${bodyTop} Q ${endX} ${bodyTop} ${endX} ${bodyTop + 3.2} L ${endX} ${bodyBottom - 1.5} Q ${endX} ${bodyBottom} ${endX - 1.8} ${bodyBottom} L ${startX + 1.8} ${bodyBottom} Q ${startX} ${bodyBottom} ${startX} ${bodyBottom - 1.8} L ${startX} ${bodyTop + 2} Q ${startX} ${bodyTop} ${startX + 1.5} ${bodyTop} Z`}
          fill={carFill}
          stroke={inkMain}
          strokeWidth="0.9"
        />

        {/* Rear taillight & Front headlight flush near edges */}
        <rect x={startX + 0.6} y={bodyTop + 2.4} width="2.4" height="3.8" rx="0.6" fill={isColor ? '#D14225' : '#666666'} />
        <rect x={endX - 3.2} y={bodyTop + 2.4} width="2.6" height="3.8" rx="0.8" fill={isColor ? '#FFE07D' : '#FFFFFF'} stroke={inkMain} strokeWidth="0.5" />

        {/* Door line & handle */}
        <line x1={startX + barW * 0.48} y1={bodyTop + 0.5} x2={startX + barW * 0.48} y2={bodyBottom - 0.8} stroke={inkMain} strokeWidth="0.5" strokeOpacity="0.6" />
        <line x1={startX + barW * 0.52} y1={bodyTop + 3.5} x2={startX + barW * 0.57} y2={bodyTop + 3.5} stroke={inkMain} strokeWidth="0.9" strokeLinecap="round" />

        {/* Front & Rear Wheels */}
        {[wheel1X, wheel2X].map((wx, idx) => (
          <g key={`wheel-${idx}`}>
            <circle cx={wx} cy={wheelY} r={wheelR} fill={wheelFill} stroke={inkMain} strokeWidth="0.7" />
            <circle cx={wx} cy={wheelY} r={wheelR * 0.46} fill="#FFFFFF" stroke={inkMain} strokeWidth="0.5" />
          </g>
        ))}
      </g>
    );
  }

  // 3. Pencil (彩色铅笔 / 小铅笔)
  if (objectName.includes('铅笔') || objectName.includes('笔')) {
    const cy = 24.5;
    const halfH = 6.2;
    const topY = cy - halfH;
    const botY = cy + halfH;
    const eraserW = Math.min(9.5, barW * 0.13);
    const ferruleW = Math.min(5.5, barW * 0.08);
    const coneW = Math.min(16, barW * 0.22);
    const tipLeadW = coneW * 0.34;

    const ferruleX = startX + eraserW;
    const barrelX = ferruleX + ferruleW;
    const coneStartX = endX - coneW;
    const leadStartX = endX - tipLeadW;
    const leadHalfH = halfH * (tipLeadW / coneW);

    return (
      <g>
        {/* Eraser flush at startX */}
        <path
          d={`M ${startX + 2.5} ${topY} L ${ferruleX} ${topY} L ${ferruleX} ${botY} L ${startX + 2.5} ${botY} Q ${startX} ${botY} ${startX} ${botY - 2.5} L ${startX} ${topY + 2.5} Q ${startX} ${topY} ${startX + 2.5} ${topY} Z`}
          fill={isColor ? '#F5B5AC' : '#E5E5E5'}
          stroke={inkMain}
          strokeWidth="0.85"
        />

        {/* Metal ferrule */}
        <rect x={ferruleX} y={topY} width={ferruleW} height={halfH * 2} fill={isColor ? '#D9DDE0' : '#D4D4D4'} stroke={inkMain} strokeWidth="0.8" />
        <line x1={ferruleX + ferruleW * 0.35} y1={topY + 0.6} x2={ferruleX + ferruleW * 0.35} y2={botY - 0.6} stroke={inkMuted} strokeWidth="0.5" />
        <line x1={ferruleX + ferruleW * 0.68} y1={topY + 0.6} x2={ferruleX + ferruleW * 0.68} y2={botY - 0.6} stroke={inkMuted} strokeWidth="0.5" />

        {/* Wooden barrel */}
        <rect x={barrelX} y={topY} width={coneStartX - barrelX} height={halfH * 2} fill={isColor ? '#F6D478' : '#F4F3F0'} stroke={inkMain} strokeWidth="0.85" />
        <line x1={barrelX} y1={cy - 2.1} x2={coneStartX} y2={cy - 2.1} stroke={isColor ? '#D4A53C' : '#999999'} strokeWidth="0.55" />
        <line x1={barrelX} y1={cy + 2.1} x2={coneStartX} y2={cy + 2.1} stroke={isColor ? '#D4A53C' : '#999999'} strokeWidth="0.55" />

        {/* Sharpened wood cone */}
        <polygon
          points={`${coneStartX},${topY} ${endX},${cy} ${coneStartX},${botY}`}
          fill={isColor ? '#F4DEC1' : '#FAF9F6'}
          stroke={inkMain}
          strokeWidth="0.85"
          strokeLinejoin="round"
        />

        {/* Graphite tip touching exact endX */}
        <polygon
          points={`${leadStartX},${cy - leadHalfH} ${endX},${cy} ${leadStartX},${cy + leadHalfH}`}
          fill={isColor ? '#3B3028' : '#181410'}
          stroke={inkMain}
          strokeWidth="0.5"
          strokeLinejoin="round"
        />
      </g>
    );
  }

  // 4. Train (小火车)
  if (objectName.includes('火车')) {
    const gap = 3.2;
    const carCount = barW >= 140 ? 2 : 1;
    const locoW = Math.min(46, Math.max(32, barW * 0.34));
    const cowW = 5.5;
    const carsTotalW = barW - locoW - gap;
    const singleCarW = (carsTotalW - gap * (carCount - 1)) / carCount;
    const locoX = startX + carsTotalW + gap;
    const railY = 36.2;
    const wheelR = 3.1;
    const wheelY = railY - wheelR;

    const locoFill = isColor ? '#E87354' : '#DDDAD4';
    const carFill = isColor ? '#7BB69B' : '#EAE8E4';
    const cabFill = isColor ? '#F2B866' : '#F3F2EF';

    return (
      <g>
        {/* Rail line from exact startX to endX */}
        <line x1={startX} y1={railY} x2={endX} y2={railY} stroke={strokeBox} strokeWidth="0.8" />

        {/* Trailing Passenger Carriages starting flush at startX */}
        {Array.from({ length: carCount }).map((_, idx) => {
          const cx = startX + idx * (singleCarW + gap);
          const winCount = Math.max(2, Math.floor((singleCarW - 6) / 11));
          const winStep = (singleCarW - 6) / winCount;
          return (
            <g key={`car-${idx}`}>
              <rect
                x={cx}
                y="18.5"
                width={singleCarW}
                height="14.2"
                rx="1.8"
                fill={carFill}
                stroke={inkMain}
                strokeWidth="0.85"
              />
              {/* Roof overhang */}
              <rect x={cx - 0.4} y="16.8" width={singleCarW + 0.8} height="2.2" rx="0.8" fill={cabFill} stroke={inkMain} strokeWidth="0.65" />
              {/* Windows */}
              {Array.from({ length: winCount }).map((__, wi) => (
                <rect
                  key={`cw-${wi}`}
                  x={cx + 3.5 + wi * winStep}
                  y="21"
                  width={Math.max(4.5, winStep - 3.2)}
                  height="5.8"
                  rx="1"
                  fill="#FFFFFF"
                  stroke={inkMain}
                  strokeWidth="0.55"
                />
              ))}
              {/* Coupler bar to next car/loco */}
              <line x1={cx + singleCarW} y1="29.5" x2={cx + singleCarW + gap} y2="29.5" stroke={inkMain} strokeWidth="1.2" />
              {/* Car wheels */}
              <circle cx={cx + singleCarW * 0.24} cy={wheelY} r={wheelR} fill="#3B3028" stroke={inkMain} strokeWidth="0.6" />
              <circle cx={cx + singleCarW * 0.24} cy={wheelY} r={1.2} fill="#FFFFFF" />
              <circle cx={cx + singleCarW * 0.76} cy={wheelY} r={wheelR} fill="#3B3028" stroke={inkMain} strokeWidth="0.6" />
              <circle cx={cx + singleCarW * 0.76} cy={wheelY} r={1.2} fill="#FFFFFF" />
            </g>
          );
        })}

        {/* Front Locomotive ending with cowcatcher flush at endX */}
        <g>
          {/* Steam puff curls above chimney */}
          <circle cx={endX - cowW - 7} cy="12.2" r="2.2" fill="#FFFFFF" stroke={inkMuted} strokeWidth="0.5" />
          <circle cx={endX - cowW - 11} cy="11.2" r="1.6" fill="#FFFFFF" stroke={inkMuted} strokeWidth="0.45" />
          {/* Chimney */}
          <rect x={endX - cowW - 8.5} y="14.5" width="4.5" height="6.5" rx="0.6" fill={inkMain} />
          {/* Driver Cab */}
          <rect x={locoX} y="15.5" width={locoW * 0.42} height="17.2" rx="1.4" fill={cabFill} stroke={inkMain} strokeWidth="0.85" />
          <rect x={locoX + 2.5} y="18" width={locoW * 0.42 - 5} height="6.2" rx="0.9" fill="#FFFFFF" stroke={inkMain} strokeWidth="0.55" />
          {/* Boiler front */}
          <rect
            x={locoX + locoW * 0.42}
            y="20.2"
            width={locoW * 0.58 - cowW}
            height="12.5"
            rx="1.2"
            fill={locoFill}
            stroke={inkMain}
            strokeWidth="0.85"
          />
          {/* Front Cowcatcher triangle touching exact endX */}
          <polygon
            points={`${endX - cowW},26.8 ${endX},32.7 ${endX - cowW},32.7`}
            fill={isColor ? '#4D3B2E' : '#444444'}
            stroke={inkMain}
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
          {/* Loco wheels */}
          <circle cx={locoX + locoW * 0.22} cy={wheelY - 0.3} r={wheelR + 0.4} fill="#3B3028" stroke={inkMain} strokeWidth="0.6" />
          <circle cx={locoX + locoW * 0.22} cy={wheelY - 0.3} r={1.4} fill="#FFFFFF" />
          <circle cx={locoX + locoW * 0.55} cy={wheelY} r={wheelR} fill="#3B3028" stroke={inkMain} strokeWidth="0.6" />
          <circle cx={locoX + locoW * 0.55} cy={wheelY} r={1.2} fill="#FFFFFF" />
          <circle cx={endX - cowW - 4.2} cy={wheelY} r={wheelR} fill="#3B3028" stroke={inkMain} strokeWidth="0.6" />
          <circle cx={endX - cowW - 4.2} cy={wheelY} r={1.2} fill="#FFFFFF" />
        </g>
      </g>
    );
  }

  // 5. Running Track / Path (运动跑道 / 小路)
  if (objectName.includes('跑道') || objectName.includes('小路')) {
    const trackY = 18.5;
    const trackH = 17.5;
    const trackFill = isColor ? '#E88A6B' : '#EAE8E4';
    const checkerSize = 2.2;
    const checkerRows = Math.floor(trackH / checkerSize);

    return (
      <g>
        {/* Start Flag Pole at exact startX */}
        <line x1={startX + 0.5} y1="11.5" x2={startX + 0.5} y2={trackY} stroke={inkMain} strokeWidth="0.85" />
        <polygon points={`${startX + 0.5},11.5 ${startX + 8.5},13.8 ${startX + 0.5},16.2`} fill={inkGreen} stroke={inkMain} strokeWidth="0.45" />

        {/* Finish Flag Pole at exact endX */}
        <line x1={endX - 0.5} y1="11.5" x2={endX - 0.5} y2={trackY} stroke={inkMain} strokeWidth="0.85" />
        <polygon points={`${endX - 0.5},11.5 ${endX - 8.5},13.8 ${endX - 0.5},16.2`} fill={inkAccent} stroke={inkMain} strokeWidth="0.45" />

        {/* Track Surface Rectangle spanning exact startX to endX */}
        <rect
          x={startX}
          y={trackY}
          width={barW}
          height={trackH}
          rx="1.2"
          fill={trackFill}
          stroke={inkMain}
          strokeWidth="0.85"
        />

        {/* Lane markings */}
        <line x1={startX + 4} y1={trackY + trackH / 3} x2={endX - 5} y2={trackY + trackH / 3} stroke="#FFFFFF" strokeWidth="0.7" strokeDasharray="3.5 2.5" />
        <line x1={startX + 4} y1={trackY + (trackH * 2) / 3} x2={endX - 5} y2={trackY + (trackH * 2) / 3} stroke="#FFFFFF" strokeWidth="0.7" strokeDasharray="3.5 2.5" />

        {/* Lane numbers near start */}
        {['1', '2', '3'].map((num, idx) => (
          <text
            key={num}
            x={startX + 4.2}
            y={trackY + trackH / 6 + idx * (trackH / 3) + 1.4}
            fontSize="3.4"
            fontWeight="700"
            fill={isColor ? '#FFFFFF' : inkMain}
            fontFamily="monospace"
          >
            {num}
          </text>
        ))}

        {/* Direction chevron cues in center */}
        {[0.32, 0.52, 0.72].map((ratio, idx) => {
          const cx = startX + barW * ratio;
          const cy = trackY + trackH / 2;
          return (
            <path
              key={`chev-${idx}`}
              d={`M ${cx - 2} ${cy - 2.2} L ${cx + 1.5} ${cy} L ${cx - 2} ${cy + 2.2}`}
              fill="none"
              stroke={isColor ? '#FFFFFF' : inkMuted}
              strokeWidth="0.7"
              strokeOpacity="0.85"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        })}

        {/* Checkered Finish Band flush against endX */}
        {Array.from({ length: checkerRows }).map((_, r) =>
          [0, 1].map((c) => (
            <rect
              key={`chk-${r}-${c}`}
              x={endX - checkerSize * 2 + c * checkerSize}
              y={trackY + 0.5 + r * checkerSize}
              width={checkerSize}
              height={checkerSize}
              fill={(r + c) % 2 === 0 ? '#1A1410' : '#FFFFFF'}
            />
          )),
        )}
      </g>
    );
  }

  // 6. Generic Fallback: Crafted wooden beam with end caps spanning exact startX..endX
  return (
    <g>
      <rect
        x={startX}
        y="15"
        width={barW}
        height="20"
        rx="2.5"
        fill={fillSoft}
        stroke={inkMain}
        strokeWidth="0.9"
      />
      <rect x={startX} y="15" width="3.5" height="20" rx="1" fill={isColor ? '#E8C99B' : '#DCDAD4'} stroke={inkMain} strokeWidth="0.7" />
      <rect x={endX - 3.5} y="15" width="3.5" height="20" rx="1" fill={isColor ? '#E8C99B' : '#DCDAD4'} stroke={inkMain} strokeWidth="0.7" />
      <text
        x={startX + barW / 2}
        y="26.8"
        textAnchor="middle"
        fontSize="4.8"
        fontWeight="800"
        fill={inkMain}
      >
        {objectName}
      </text>
    </g>
  );
};

interface ManipulativePrintMatSvgProps {
  question: StructuredQuestion;
  theme: 'color' | 'bw';
  /** 'true-1to1' outputs exact mm width/height for @media print; 'screen-preview' fits nicely into preview sheet */
  renderMode: 'true-1to1' | 'compact-print' | 'screen-preview';
  compactScale?: number;
}

/**
 * Pure structural 1:1 physical manipulative SVG mat (1 unit = 30mm).
 * Strictly avoids printing filled answer blocks so children always use real 3cm wooden blocks!
 */
export const ManipulativePrintMatSvg: React.FC<ManipulativePrintMatSvgProps> = ({
  question,
  theme,
  renderMode,
  compactScale = 0.72,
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

  const w = info.widthMm;
  const h = info.heightMm;

  const svgStyle: React.CSSProperties =
    renderMode === 'true-1to1'
      ? { width: `${w.toFixed(1)}mm`, height: `${h.toFixed(1)}mm`, display: 'block' }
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
    /* 1. scale_compare: Two large empty trays + center comparison circle */
    if (type === 'scale_compare') {
      return (
        <>
          <rect x="3" y="4" width="74" height="68" rx="6" fill={fillSoft} stroke={strokeBox} strokeWidth="0.9" />
          <text x="40" y="13" textAnchor="middle" fontSize="5" fontWeight="700" fill={inkMain}>
            左盘（放实物积木）
          </text>
          <rect x="8" y="18" width="64" height="48" rx="4" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.6" strokeDasharray="2.5 2" />

          <circle cx="88" cy="39" r="9" fill="#FFFFFF" stroke={inkAccent} strokeWidth="1" />
          <text x="88" y="41.5" textAnchor="middle" fontSize="6.5" fontWeight="800" fill={inkAccent}>
            比
          </text>

          <rect x="99" y="4" width="74" height="68" rx="6" fill={fillSoft} stroke={strokeBox} strokeWidth="0.9" />
          <text x="136" y="13" textAnchor="middle" fontSize="5" fontWeight="700" fill={inkMain}>
            右盘（放实物积木）
          </text>
          <rect x="104" y="18" width="64" height="48" rx="4" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.6" strokeDasharray="2.5 2" />
        </>
      );
    }

    /* 2. conservation_compare: Full-count Tight top track vs Wide bottom track (exact 30x30mm slots) */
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
            上排（紧凑摆放区 · 共 {topC} 格，每格 3×3cm）
          </text>
          {Array.from({ length: topC }).map((_, i) => (
            <rect
              key={`t-${i}`}
              x={topStartX + i * UNIT_MM}
              y="9.5"
              width={UNIT_MM}
              height={UNIT_MM}
              rx="1.5"
              fill={fillSoft}
              stroke={strokeBox}
              strokeWidth="0.7"
            />
          ))}

          <text x="4" y="47.5" fontSize="4.2" fontWeight="700" fill={inkAccent}>
            下排（拉宽摆放区 · 共 {botC} 格，间隔放大放实物方块）
          </text>
          {Array.from({ length: botC }).map((_, i) => (
            <rect
              key={`b-${i}`}
              x={botStartX + i * (UNIT_MM + botGap)}
              y="50.5"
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
      const startY = hasVisualCard ? cardY + cardH + 17 : 18;

      // Helper to lay out `tc` dots or mini-blocks in classic 5+N subitizing structure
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
          // Align second row left-to-right under row 1 (ten-frame subitizing structure)
          const r2StartX = r1StartX;
          for (let i = 0; i < row2Count; i++) {
            items.push({ cx: r2StartX + i * spacingX, cy: firstRowY + rowGapY });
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
          {/* Optional Visual Card above the 1:1 grid */}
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
              <text
                x={cardX + 4}
                y={cardY + 5.2}
                fontSize="3.2"
                fontWeight="700"
                fill={inkMuted}
              >
                {isBlocksDemo ? '小羊示范托盘' : isNumAndDots ? '数字点阵卡' : '点阵卡片'}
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

          {/* Prompt heading directly above 1:1 grid (never spoiling dots_only / blocks counts!) */}
          <text
            x={w / 2}
            y={startY - 8.5}
            textAnchor="middle"
            fontSize="4.8"
            fontWeight="800"
            fill={inkMain}
          >
            {isDotOnly
              ? '数一数卡片上有几个圆点，往 3×3cm 格子里放进同样多的 1u 方块'
              : isBlocksDemo
              ? '数一数小羊托盘里有几块积木，往 3×3cm 格子里放进同样多的 1u 方块'
              : `请往 3×3cm 格子里放进正好 ${tc} 块 1u 实木方块`}
          </text>
          <text x={w / 2} y={startY - 3} textAnchor="middle" fontSize="3.6" fill={inkMuted}>
            一格放一块 · 边放边手口一致大声数出来
          </text>

          {/* True 1:1 30x30mm Five-Frame / Ten-Frame */}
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

    /* 4. basket_decompose: Full-width generous Top main tray + 2 big empty baskets + record strip */
    if (type === 'basket_decompose') {
      const total = Number(st.total ?? 5);
      return (
        <>
          <rect x="4" y="3" width="168" height="34" rx="5" fill={fillSoft} stroke={strokeBox} strokeWidth="0.85" />
          <text x="88" y="10.5" textAnchor="middle" fontSize="4.6" fontWeight="700" fill={inkMain}>
            总数出发区（先放 {total} 块 1u 方块，再分入下方两篮）
          </text>
          <rect
            x="9"
            y="13.5"
            width="158"
            height="20"
            rx="3"
            fill="#FFFFFF"
            stroke={strokeBox}
            strokeWidth="0.55"
            strokeDasharray="2.2 1.8"
          />

          <line x1="60" y1="37" x2="44" y2="45" stroke={strokeBox} strokeWidth="0.85" />
          <line x1="116" y1="37" x2="132" y2="45" stroke={strokeBox} strokeWidth="0.85" />

          <rect x="4" y="45" width="80" height="44" rx="6" fill="#FFFFFF" stroke={inkAccent} strokeWidth="0.9" />
          <text x="44" y="53.5" textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkAccent}>
            左边篮子
          </text>

          <rect x="92" y="45" width="80" height="44" rx="6" fill="#FFFFFF" stroke={inkGreen} strokeWidth="0.9" />
          <text x="132" y="53.5" textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkGreen}>
            右边篮子
          </text>

          <text x="88" y="97.5" textAnchor="middle" fontSize="4.2" fill={inkMuted}>
            分法记录： [ ___ + ___ = {total} ] · [ ___ + ___ = {total} ] · [ ___ + ___ = {total} ]
          </text>
        </>
      );
    }

    /* 5. missing_part: True 1:1 30x30mm solid start slots + dashed missing slots (supports up to 10 via 2×5 grid!) */
    if (type === 'missing_part') {
      const start = Number(st.startCount ?? 2);
      const target = Math.min(10, Math.max(start + 1, Number(st.targetCount ?? 5)));
      const useTwoRows = target > 6;
      const cols = useTwoRows ? 5 : target;
      const rows = useTwoRows ? 2 : 1;
      const gridW = cols * UNIT_MM;
      const startX = (w - gridW) / 2;
      const startY = 16;

      return (
        <>
          <text x={w / 2} y="10" textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkMain}>
            实线格先放 {start} 块 · 虚线格添实物补齐至 {target} 块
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
                <text
                  x={cx + 2.8}
                  y={cy + 5.8}
                  fontSize="3.4"
                  fill={inkMuted}
                  fontFamily="monospace"
                >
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
          <text x={w / 2} y={startY + rows * UNIT_MM + 8.5} textAnchor="middle" fontSize="4" fill={inkMuted}>
            每格 3×3cm（1:1 实寸）· 摆完数一数一共添了几块
          </text>
        </>
      );
    }

    /* 6. balance_equalize: Physical Balance Scale with 2 Empty Pans */
    if (type === 'balance_equalize') {
      return (
        <>
          <rect x="6" y="6" width="72" height="52" rx="6" fill={fillSoft} stroke={inkMain} strokeWidth="0.9" />
          <text x="42" y="15" textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkMain}>
            左篮托盘（放实物积木）
          </text>

          <rect x="98" y="6" width="72" height="52" rx="6" fill={fillSoft} stroke={inkMain} strokeWidth="0.9" />
          <text x="134" y="15" textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkMain}>
            右篮托盘（放实物积木）
          </text>

          {/* Scale Beam & Fulcrum */}
          <line x1="20" y1="64" x2="156" y2="64" stroke={inkAccent} strokeWidth="1.6" />
          <polygon points="88,64 78,78 98,78" fill={fillAccentSoft} stroke={inkAccent} strokeWidth="0.9" />
          <text x="88" y="75" textAnchor="middle" fontSize="4" fontWeight="700" fill={inkAccent}>
            平
          </text>
        </>
      );
    }

    /* 7. predict_change: Dual trays with change cue arrow */
    if (type === 'predict_change') {
      const side = String(st.deltaSide || 'right');
      const delta = Number(st.deltaAmount ?? 2);
      const badge = delta >= 0 ? `即将 +${delta} 块` : `即将 -${Math.abs(delta)} 块`;
      return (
        <>
          <rect x="4" y="8" width="72" height="62" rx="6" fill={side === 'left' ? fillAccentSoft : fillSoft} stroke={side === 'left' ? inkAccent : strokeBox} strokeWidth="0.9" />
          <text x="40" y="17" textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkMain}>
            左盘 {side === 'left' ? `（${badge}）` : ''}
          </text>

          <rect x="81" y="26" width="14" height="24" rx="4" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.7" />
          <text x="88" y="40" textAnchor="middle" fontSize="5.2" fontWeight="800" fill={inkAccent}>
            猜
          </text>

          <rect x="100" y="8" width="72" height="62" rx="6" fill={side === 'right' ? fillAccentSoft : fillSoft} stroke={side === 'right' ? inkAccent : strokeBox} strokeWidth="0.9" />
          <text x="136" y="17" textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkMain}>
            右盘 {side === 'right' ? `（${badge}）` : ''}
          </text>
        </>
      );
    }

    /* 8. grid_position: Exact 30x30mm per cell coordinate mat */
    if (type === 'grid_position') {
      const rows = Number(st.rows ?? 3);
      const cols = Number(st.cols ?? 3);
      const ref = (st.reference as { r: number; c: number; label: string }) || {
        r: 1,
        c: 1,
        label: '参照物',
      };
      const startX = 8;
      const startY = 12;
      return (
        <>
          <text x={w / 2} y="7.5" textAnchor="middle" fontSize="4.2" fontWeight="700" fill={inkMuted}>
            ↑ 上方 · 按面对纸面方向放置 3×3cm 实木积木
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

    /* 9. path_navigation: Exact 30x30mm maze/path board */
    if (type === 'path_navigation') {
      const rows = Number(st.rows ?? 3);
      const cols = Number(st.cols ?? 4);
      const startPt = (st.start as { r: number; c: number }) || { r: rows - 1, c: 0 };
      const goalPt = (st.goal as { r: number; c: number }) || { r: 0, c: cols - 1 };
      const obstacles = (st.obstacles as Array<{ r: number; c: number }>) || [];
      const startX = 7;
      const startY = 12;
      return (
        <>
          <text x={w / 2} y="7.5" textAnchor="middle" fontSize="4.2" fontWeight="700" fill={inkMuted}>
            1:1 实寸走格棋盘（每格 3×3cm · 推动实木方块从起点走到终点）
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

    /* 10 & 11. tower_views & tower_count: Exact 30x30mm Tower Base Mat with Coral Front Edge */
    if (type === 'tower_views' || type === 'tower_count') {
      const heights = (st.heights as number[][]) || [
        [2, 1],
        [1, 0],
      ];
      const rows = heights.length;
      const cols = heights[0]?.length || 2;
      const gridW = cols * UNIT_MM;
      const gridH = rows * UNIT_MM;
      const startX = 28;
      const startY = 18;
      return (
        <>
          <text x={startX + gridW / 2} y="9" textAnchor="middle" fontSize="4.2" fontWeight="700" fill={inkMuted}>
            ↓ 俯视（从正上方看） · 格子内浅字为家长搭塔层数
          </text>
          <text x="12" y={startY + gridH / 2 + 1.5} textAnchor="middle" fontSize="4.2" fontWeight="700" fill={inkMuted}>
            左视 →
          </text>
          <text
            x={startX + gridW + 14}
            y={startY + gridH / 2 + 1.5}
            textAnchor="middle"
            fontSize="4.2"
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
                    y={startY + r * UNIT_MM + 17}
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

          {/* Coral-Red Front Anchor Edge */}
          <rect x={startX} y={startY + gridH} width={gridW} height="3.2" fill={inkAccent} />
          <text
            x={startX + gridW / 2}
            y={startY + gridH + 11}
            textAnchor="middle"
            fontSize="4.8"
            fontWeight="800"
            fill={inkAccent}
          >
            ▲ 正面基准边（小羊正面平视方向）
          </text>
        </>
      );
    }

    /* 12. pattern_complete: Exact 30x30mm Empty Slot Track (supports 7–8+ slots cleanly in 2 rows) */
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
      const startY = 15;
      const rule = inferPatternRuleLabel(seq);
      const footerY = useTwoRows ? startY + 2 * UNIT_MM + rowGap + 9 : 55;

      return (
        <>
          <text x={w / 2} y="9" textAnchor="middle" fontSize="4.6" fontWeight="700" fill={inkMain}>
            「{rule}」规律操作轨（家长先按浅字摆实物，问号格留给宝宝放积木）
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
                  fontSize={isBlank ? '8' : '4'}
                  fontWeight={isBlank ? '800' : '600'}
                  fill={isBlank ? inkAccent : inkMuted}
                >
                  {isBlank ? '?' : PIECE_DEFS[pt]?.shortName.slice(0, 4) || '摆实物'}
                </text>
              </g>
            );
          })}
          <text x={w / 2} y={footerY} textAnchor="middle" fontSize="3.8" fill={inkMuted}>
            每格 3×3cm（1:1 实寸）· 不印答案积木，请搭配真实木头积木操作
          </text>
        </>
      );
    }

    /* 13. unit_measure: True 1:1 Physical-Scale Object Vector Illustration + Empty 30mm Measuring Rail */
    if (type === 'unit_measure') {
      const obj = String(st.objectName || '小汽车');
      const targetU = Number(st.targetLengthU ?? 4);
      const clampedU = Math.min(6, Math.max(2, targetU));
      const barW = clampedU * UNIT_MM;
      const startX = 8;
      return (
        <>
          <text x={startX} y="7" fontSize="4.4" fontWeight="700" fill={inkMain}>
            被测物体：{obj}（实寸 {clampedU * 3}cm = {clampedU}u）
          </text>

          {/* Left Zero Alignment Line */}
          <line x1={startX} y1="10.5" x2={startX} y2="71.5" stroke={inkMain} strokeWidth="1.2" />
          <text x={startX} y="76" textAnchor="middle" fontSize="3.8" fontWeight="800" fill={inkMain}>
            0 起点
          </text>

          {/* Right End Alignment Dashed Line */}
          <line
            x1={startX + barW}
            y1="10.5"
            x2={startX + barW}
            y2="71.5"
            stroke={inkAccent}
            strokeWidth="1"
            strokeDasharray="2.2 1.8"
          />
          <text
            x={startX + barW}
            y="76"
            textAnchor="middle"
            fontSize="3.8"
            fontWeight="700"
            fill={inkAccent}
          >
            终点线
          </text>

          {/* Exact 1:1 Object Vector Illustration (spans strictly from startX to startX + barW) */}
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

          {/* Empty 30mm Tall Measuring Rail for Physical 3cm Wood Blocks */}
          <rect
            x={startX}
            y="40"
            width={barW}
            height={UNIT_MM}
            fill="#FFFFFF"
            stroke={strokeBox}
            strokeWidth="0.7"
            strokeDasharray="2.4 2"
          />
          <text
            x={startX + barW / 2}
            y="56.8"
            textAnchor="middle"
            fontSize="4.2"
            fill={inkMuted}
          >
            1:1 实物摆放测量槽（高 3cm · 紧贴左端 0 起点线排齐）
          </text>
        </>
      );
    }

    /* 14. logic_filter: Two Large Empty Sorting Rings with wrapped rule text */
    if (type === 'logic_filter') {
      const ruleText = String(st.ruleText || question.instruction);
      const lines = wrapSvgText(`筛选规则：${ruleText}`, 34, 2);
      const bannerH = lines.length > 1 ? 19 : 14;
      const boxY = bannerH + 7;
      return (
        <>
          <rect x="4" y="3" width="168" height={bannerH} rx="4" fill={fillSoft} stroke={strokeBox} strokeWidth="0.6" />
          <text x="88" y={lines.length > 1 ? 10 : 11.5} textAnchor="middle" fontSize="4.2" fontWeight="700" fill={inkMain}>
            {lines.map((line, i) => (
              <tspan key={i} x="88" dy={i === 0 ? 0 : 5.8}>
                {line}
              </tspan>
            ))}
          </text>

          <rect x="4" y={boxY} width="80" height="56" rx="10" fill={fillGreenSoft} stroke={inkGreen} strokeWidth="1" />
          <text x="44" y={boxY + 9} textAnchor="middle" fontSize="4.8" fontWeight="800" fill={inkGreen}>
            ✓ 符合条件放这里
          </text>

          <rect x="92" y={boxY} width="80" height="56" rx="10" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.9" strokeDasharray="3 2" />
          <text x="132" y={boxY + 9} textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkMuted}>
            ✕ 不符合条件放这里
          </text>
        </>
      );
    }

    /* 15. balance_deduce: Two-Row Equivalence Balance Mat */
    if (type === 'balance_deduce') {
      return (
        <>
          <text x="6" y="8" fontSize="4.2" fontWeight="700" fill={inkGreen}>
            上排 · 已知线索区（家长先摆出等量关系实物）
          </text>
          <rect x="6" y="11" width="72" height="28" rx="4" fill={fillSoft} stroke={strokeBox} strokeWidth="0.7" />
          <text x="88" y="27.5" textAnchor="middle" fontSize="7" fontWeight="800" fill={inkGreen}>
            =
          </text>
          <rect x="98" y="11" width="72" height="28" rx="4" fill={fillSoft} stroke={strokeBox} strokeWidth="0.7" />

          <text x="6" y="48" fontSize="4.2" fontWeight="700" fill={inkAccent}>
            下排 · 推理代换区（宝宝动手把实物换一换）
          </text>
          <rect x="6" y="51" width="72" height="28" rx="4" fill="#FFFFFF" stroke={inkMain} strokeWidth="0.9" />
          <text x="88" y="67.5" textAnchor="middle" fontSize="7" fontWeight="800" fill={inkAccent}>
            =
          </text>
          <rect x="98" y="51" width="72" height="28" rx="4" fill={fillAccentSoft} stroke={inkAccent} strokeWidth="0.9" strokeDasharray="2.5 2" />
          <text x="134" y="67" textAnchor="middle" fontSize="5" fontWeight="700" fill={inkAccent}>
            放实物验证（? 块）
          </text>
        </>
      );
    }

    /* 16. single_choice: Hands-on 2-3 Option Physical Verification Mat with clean 2-line wrapping */
    const opts = (st.options as Array<{ id: string; label: string }>) || [];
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
    const innerTopY = anyTwoLines ? 29.5 : 25.5;
    const innerH = anyTwoLines ? 42 : 46;

    return (
      <>
        <text x={w / 2} y="8.5" textAnchor="middle" fontSize="4.4" fontWeight="700" fill={inkMuted}>
          动手实操验证区（把实木积木放到下方对应方框里试拼比较）
        </text>
        {shownOpts.map((opt, idx) => {
          const x = 4 + idx * (colW + 4);
          const lines = wrappedOpts[idx];
          return (
            <g key={opt.id}>
              <rect x={x} y="13" width={colW} height="62" rx="5" fill={fillSoft} stroke={strokeBox} strokeWidth="0.8" />
              <text
                x={x + colW / 2}
                y={lines.length > 1 ? 19.5 : 21.5}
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
