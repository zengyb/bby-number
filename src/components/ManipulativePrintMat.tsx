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
  const distinct = Array.from(new Set(filled));
  if (distinct.length >= 3) return 'ABC';
  if (filled.length >= 4 && filled[0] === filled[1] && filled[2] === filled[3]) return 'AABB';
  if (filled[0] === filled[1] && filled[1] !== filled[2]) return 'AAB';
  if (filled[0] !== filled[1] && filled[1] === filled[2]) return 'ABB';
  return 'ABAB';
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
        widthMm: 178,
        heightMm: 76,
      };
    }

    case 'drag_count': {
      const tc = Number(st.targetCount ?? q.success_rule.answer ?? 4);
      const cols = tc <= 5 ? 5 : 5;
      const rows = tc <= 5 ? 1 : 2;
      return {
        matTypeLabel: rows === 2 ? '1:1 十格阵点数垫' : '1:1 五格阵点数垫',
        materialsText: `至少 ${tc + 2} 块 1u 立方体`,
        setupText: `家长摆题：将一堆 1u 方块放在垫板旁，请孩子按目标数「${tc}」一边点数一边把实物积木放进 3×3cm 格子中。`,
        widthMm: cols * UNIT_MM + 16,
        heightMm: rows * UNIT_MM + 24,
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
        heightMm: 86,
      };
    }

    case 'missing_part': {
      const start = Number(st.startCount ?? 2);
      const target = Number(st.targetCount ?? 5);
      const cols = Math.min(6, Math.max(target, 4));
      return {
        matTypeLabel: '1:1 补齐缺口格轨垫',
        materialsText: `${target} 块 1u 立方体`,
        setupText: `家长摆题：先在左侧实线格放入 ${start} 块 1u 方块，右侧 ${target - start} 个虚线空位留空，请孩子添实物积木补齐至 ${target} 块。`,
        widthMm: cols * UNIT_MM + 12,
        heightMm: 62,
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
        setupText: `家长摆题：把 1 块实物方块放在「起点 🐑」格，引导孩子一步一步推动积木绕开水坑到达「终点 🏠」并说出每步方向。`,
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
      const slots = Math.min(6, Math.max(5, seq.length));
      return {
        matTypeLabel: `1:1 ${rule} 规律槽位垫`,
        materialsText: matList,
        setupText: `家长摆题：按「${rule}」规律用实物积木摆出已知格（${preDesc}），将「?」格留空请孩子挑实物积木接续。`,
        widthMm: slots * UNIT_MM + 10,
        heightMm: 62,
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
        heightMm: 68,
      };
    }

    case 'logic_filter': {
      const ruleText = String(st.ruleText || q.instruction);
      return {
        matTypeLabel: '双圈属性分类操作垫',
        materialsText: matList,
        setupText: `家长摆题：将对应形状的实物积木混放一旁，读出筛选条件「${ruleText}」，请孩子亲手分拣进左右两个分类框。`,
        widthMm: 176,
        heightMm: 82,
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
        heightMm: 78,
      };
    }
  }
}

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

    /* 2. conservation_compare: Tight top track vs Wide bottom track (empty 30mm slots) */
    if (type === 'conservation_compare') {
      const topC = Math.min(5, Math.max(3, Number(st.topCount ?? 4)));
      const botC = Math.min(4, Math.max(3, Number(st.bottomCount ?? 4)));
      const topStartX = (w - topC * 30) / 2;
      const botSlotW = 30;
      const botGap = botC > 1 ? Math.min(18, (w - 10 - botC * botSlotW) / (botC - 1)) : 0;
      const botTotalW = botC * botSlotW + (botC - 1) * botGap;
      const botStartX = (w - botTotalW) / 2;

      return (
        <>
          <text x="5" y="7" fontSize="4.2" fontWeight="700" fill={inkMain}>
            上排（紧凑摆放区 · 每格 3×3cm）
          </text>
          {Array.from({ length: topC }).map((_, i) => (
            <rect
              key={`t-${i}`}
              x={topStartX + i * 30}
              y="10"
              width="30"
              height="26"
              rx="2"
              fill={fillSoft}
              stroke={strokeBox}
              strokeWidth="0.7"
            />
          ))}

          <text x="5" y="44" fontSize="4.2" fontWeight="700" fill={inkAccent}>
            下排（拉宽摆放区 · 间隔放大，放实物方块）
          </text>
          {Array.from({ length: botC }).map((_, i) => (
            <rect
              key={`b-${i}`}
              x={botStartX + i * (botSlotW + botGap)}
              y="47"
              width="30"
              height="26"
              rx="2"
              fill={fillAccentSoft}
              stroke={inkAccent}
              strokeWidth="0.7"
              strokeDasharray="2.2 1.8"
            />
          ))}
        </>
      );
    }

    /* 3. drag_count: True 1:1 30x30mm Five-Frame or Ten-Frame */
    if (type === 'drag_count') {
      const tc = Number(st.targetCount ?? question.success_rule.answer ?? 4);
      const rows = tc <= 5 ? 1 : 2;
      const cols = 5;
      const startX = 8;
      const startY = 18;
      return (
        <>
          <text x={w / 2} y="9" textAnchor="middle" fontSize="5.2" fontWeight="800" fill={inkMain}>
            请往 3×3cm 格子里放进正好 {tc} 块 1u 实木方块
          </text>
          <text x={w / 2} y="14.5" textAnchor="middle" fontSize="3.8" fill={inkMuted}>
            一格放一块 · 边放边手口一致大声数出来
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

    /* 4. basket_decompose: Top main tray + 2 big empty baskets + record strip */
    if (type === 'basket_decompose') {
      const total = Number(st.total ?? 5);
      return (
        <>
          <rect x="40" y="3" width="96" height="19" rx="4" fill={fillSoft} stroke={strokeBox} strokeWidth="0.7" />
          <text x="88" y="14.5" textAnchor="middle" fontSize="4.6" fontWeight="700" fill={inkMain}>
            总数出发区（先放 {total} 块 1u 方块，再分入下方两篮）
          </text>

          <line x1="68" y1="22" x2="46" y2="30" stroke={strokeBox} strokeWidth="0.8" />
          <line x1="108" y1="22" x2="130" y2="30" stroke={strokeBox} strokeWidth="0.8" />

          <rect x="4" y="30" width="80" height="42" rx="6" fill="#FFFFFF" stroke={inkAccent} strokeWidth="0.9" />
          <text x="44" y="38" textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkAccent}>
            左边篮子
          </text>

          <rect x="92" y="30" width="80" height="42" rx="6" fill="#FFFFFF" stroke={inkGreen} strokeWidth="0.9" />
          <text x="132" y="38" textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkGreen}>
            右边篮子
          </text>

          <text x="88" y="81" textAnchor="middle" fontSize="4.2" fill={inkMuted}>
            分法记录： [ ___ + ___ = {total} ] · [ ___ + ___ = {total} ] · [ ___ + ___ = {total} ]
          </text>
        </>
      );
    }

    /* 5. missing_part: 1:1 30x30mm solid start slots + dashed missing slots */
    if (type === 'missing_part') {
      const start = Number(st.startCount ?? 2);
      const target = Math.min(6, Number(st.targetCount ?? 5));
      const startX = (w - target * UNIT_MM) / 2;
      return (
        <>
          <text x={w / 2} y="10" textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkMain}>
            左侧实线格先放 {start} 块 · 右侧虚线格添实物补齐至 {target} 块
          </text>
          {Array.from({ length: target }).map((_, i) => {
            const isStart = i < start;
            return (
              <g key={i}>
                <rect
                  x={startX + i * UNIT_MM}
                  y="16"
                  width={UNIT_MM}
                  height={UNIT_MM}
                  fill={isStart ? fillSoft : fillAccentSoft}
                  stroke={isStart ? inkMain : inkAccent}
                  strokeWidth={isStart ? '0.8' : '0.9'}
                  strokeDasharray={isStart ? undefined : '2.5 1.8'}
                />
                <text
                  x={startX + i * UNIT_MM + 15}
                  y="33"
                  textAnchor="middle"
                  fontSize="4.4"
                  fontWeight="700"
                  fill={isStart ? inkMuted : inkAccent}
                >
                  {isStart ? '原有' : '添上'}
                </text>
              </g>
            );
          })}
          <text x={w / 2} y="55" textAnchor="middle" fontSize="4" fill={inkMuted}>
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
          <rect
            x={startX}
            y={startY + gridH}
            width={gridW}
            height="3.2"
            fill={inkAccent}
          />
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

    /* 12. pattern_complete: Exact 30x30mm Empty Slot Track (Parent Setup vs Child Slot) */
    if (type === 'pattern_complete') {
      const seq = (st.sequence as Array<PieceType | null>) || [
        'cube_1u',
        'cyl_1u',
        'cube_1u',
        'cyl_1u',
        null,
      ];
      const shown = seq.slice(0, 6);
      const startX = (w - shown.length * UNIT_MM) / 2;
      const rule = inferPatternRuleLabel(shown);
      return (
        <>
          <text x={w / 2} y="9" textAnchor="middle" fontSize="4.6" fontWeight="700" fill={inkMain}>
            「{rule}」规律操作轨（家长先按浅字摆实物，问号格留给宝宝放积木）
          </text>
          {shown.map((pt, i) => {
            const isBlank = pt === null;
            return (
              <g key={i}>
                <rect
                  x={startX + i * UNIT_MM}
                  y="16"
                  width={UNIT_MM}
                  height={UNIT_MM}
                  fill={isBlank ? fillAccentSoft : '#FFFFFF'}
                  stroke={isBlank ? inkAccent : strokeBox}
                  strokeWidth={isBlank ? '1.1' : '0.7'}
                  strokeDasharray={isBlank ? undefined : '2.2 1.8'}
                />
                <text
                  x={startX + i * UNIT_MM + 15}
                  y="24"
                  textAnchor="middle"
                  fontSize="3.5"
                  fill={inkMuted}
                >
                  第 {i + 1} 格
                </text>
                <text
                  x={startX + i * UNIT_MM + 15}
                  y="36"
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
          <text x={w / 2} y="55" textAnchor="middle" fontSize="3.8" fill={inkMuted}>
            每格 3×3cm（1:1 实寸）· 不印答案积木，请搭配真实木头积木操作
          </text>
        </>
      );
    }

    /* 13. unit_measure: True 1:1 Physical-Scale Object Silhouette + Empty 30mm Measuring Rail */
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
          <line x1={startX} y1="11" x2={startX} y2="62" stroke={inkMain} strokeWidth="1.2" />
          <text x={startX} y="66.5" textAnchor="middle" fontSize="3.8" fontWeight="800" fill={inkMain}>
            0 起点
          </text>

          {/* Right End Alignment Dashed Line */}
          <line
            x1={startX + barW}
            y1="11"
            x2={startX + barW}
            y2="62"
            stroke={inkAccent}
            strokeWidth="1"
            strokeDasharray="2.2 1.8"
          />
          <text
            x={startX + barW}
            y="66.5"
            textAnchor="middle"
            fontSize="3.8"
            fontWeight="700"
            fill={inkAccent}
          >
            终点线
          </text>

          {/* Exact 1:1 Object Silhouette Bar */}
          <rect
            x={startX}
            y="12"
            width={barW}
            height="17"
            rx="4"
            fill={fillSoft}
            stroke={inkMain}
            strokeWidth="0.9"
          />
          <text
            x={startX + barW / 2}
            y="22.5"
            textAnchor="middle"
            fontSize="5"
            fontWeight="800"
            fill={inkMain}
          >
            {obj}（请用实物积木沿下方轨道首尾相接量一量）
          </text>

          {/* Empty 30mm Tall Measuring Rail for Physical 3cm Wood Blocks */}
          <rect
            x={startX}
            y="32"
            width={barW}
            height={UNIT_MM}
            fill="#FFFFFF"
            stroke={strokeBox}
            strokeWidth="0.7"
            strokeDasharray="2.4 2"
          />
          <text
            x={startX + barW / 2}
            y="49"
            textAnchor="middle"
            fontSize="4.2"
            fill={inkMuted}
          >
            1:1 实物摆放测量槽（高 3cm · 紧贴左端 0 起点线排齐）
          </text>
        </>
      );
    }

    /* 14. logic_filter: Two Large Empty Sorting Rings */
    if (type === 'logic_filter') {
      const ruleText = String(st.ruleText || question.instruction);
      return (
        <>
          <rect x="4" y="3" width="168" height="14" rx="4" fill={fillSoft} stroke={strokeBox} strokeWidth="0.6" />
          <text x="88" y="11.5" textAnchor="middle" fontSize="4.4" fontWeight="700" fill={inkMain}>
            筛选规则：{ruleText.slice(0, 34)}
          </text>

          <rect x="4" y="21" width="80" height="56" rx="10" fill={fillGreenSoft} stroke={inkGreen} strokeWidth="1" />
          <text x="44" y="30" textAnchor="middle" fontSize="4.8" fontWeight="800" fill={inkGreen}>
            ✓ 符合条件放这里
          </text>

          <rect x="92" y="21" width="80" height="56" rx="10" fill="#FFFFFF" stroke={strokeBox} strokeWidth="0.9" strokeDasharray="3 2" />
          <text x="132" y="30" textAnchor="middle" fontSize="4.8" fontWeight="700" fill={inkMuted}>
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

    /* 16. single_choice: Hands-on 2-3 Option Physical Verification Mat */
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
    return (
      <>
        <text x={w / 2} y="8.5" textAnchor="middle" fontSize="4.4" fontWeight="700" fill={inkMuted}>
          动手实操验证区（把实木积木放到下方对应方框里试拼比较）
        </text>
        {shownOpts.map((opt, idx) => {
          const x = 4 + idx * (colW + 4);
          return (
            <g key={opt.id}>
              <rect x={x} y="13" width={colW} height="60" rx="5" fill={fillSoft} stroke={strokeBox} strokeWidth="0.8" />
              <text x={x + colW / 2} y="22" textAnchor="middle" fontSize="4.6" fontWeight="800" fill={inkMain}>
                {opt.id}. {opt.label.slice(0, 10)}
              </text>
              <rect
                x={x + 4}
                y="26"
                width={colW - 8}
                height="43"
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
