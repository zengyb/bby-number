import { PIECE_DEFS } from '../data/kits';
import { PieceType, StageId, StructuredQuestion } from '../types/moduwood';
import { TowerViewKind } from './gameGenerators';
import { isStackedLengthCompare } from './questionSanitizer';

export type VariationParamValue = number | string;

export interface VariationControlSpec {
  key: string;
  label: string;
  unit?: string;
  kind: 'number' | 'select';
  min?: number;
  max?: number;
  step?: number;
  options?: Array<{ value: string; label: string }>;
}

export interface QuestionVariationMeta {
  supported: boolean;
  stageSafeSummary: string;
  controls: VariationControlSpec[];
  defaults: Record<string, VariationParamValue>;
}

const PIECE_VOLUME_U: Record<PieceType, number> = {
  cube_1u: 1,
  bar_2u: 2,
  bar_3u: 3,
  tri_half: 0.5,
  cyl_1u: 1,
  cyl_2u: 2,
  wedge_1u: 0.5,
  tile_half: 0.5,
};

function getPieceUnits(pieces: PieceType[]): number {
  return pieces.reduce((sum, pt) => sum + (PIECE_VOLUME_U[pt] ?? 1), 0);
}

function getStageBounds(stage: StageId) {
  switch (stage) {
    case 'S1':
      return {
        label: 'S1 同阶安全范围：数量 1–4 块，简单 ABAB 规律，不跨阶增难',
        countMin: 1,
        countMax: 4,
        decompMin: 3,
        decompMax: 4,
        missingTargetMax: 4,
        measureMaxU: 4,
        towerMaxH: 2,
        patterns: ['ABAB'],
        views: ['frontview', 'topview'] as TowerViewKind[],
      };
    case 'S2':
      return {
        label: 'S2 同阶安全范围：数量 2–6 块，ABAB/AAB/ABB，2×2 积木塔，不跨阶增难',
        countMin: 2,
        countMax: 6,
        decompMin: 4,
        decompMax: 6,
        missingTargetMax: 6,
        measureMaxU: 6,
        towerMaxH: 2,
        patterns: ['ABAB', 'AAB', 'ABB'],
        views: ['frontview', 'topview', 'leftview'] as TowerViewKind[],
      };
    case 'S3':
      return {
        label: 'S3 同阶安全范围：数量 3–8 块，ABC/ABAB，3×3 方位与三视图，不跨阶增难',
        countMin: 3,
        countMax: 8,
        decompMin: 5,
        decompMax: 8,
        missingTargetMax: 8,
        measureMaxU: 8,
        towerMaxH: 3,
        patterns: ['ABAB', 'AAB', 'ABB', 'ABC'],
        views: ['frontview', 'topview', 'leftview', 'rightview'] as TowerViewKind[],
      };
    case 'S4':
    default:
      return {
        label: 'S4 同阶安全范围：数量 4–10 块，多格测量与多视角推理，单块积木 ≤ 3 单位',
        countMin: 4,
        countMax: 10,
        decompMin: 6,
        decompMax: 10,
        missingTargetMax: 10,
        measureMaxU: 9,
        towerMaxH: 3,
        patterns: ['ABC', 'ABBC', 'AABB', 'AAB'],
        views: ['frontview', 'topview', 'leftview', 'rightview'] as TowerViewKind[],
      };
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function inferPatternRule(seq: Array<PieceType | null>): string {
  const filled = seq.filter((p): p is PieceType => Boolean(p));
  if (filled.length < 3) return 'ABAB';
  const distinct = Array.from(new Set(filled));
  if (distinct.length >= 3) return 'ABC';
  if (filled.length >= 4 && filled[0] === filled[1] && filled[2] === filled[3]) return 'AABB';
  if (filled[0] === filled[1] && filled[1] !== filled[2]) return 'AAB';
  if (filled[0] !== filled[1] && filled[1] === filled[2]) return 'ABB';
  return 'ABAB';
}

function buildPatternSequence(
  rule: string,
  palette: PieceType[],
  totalSlots: number,
  blankIndex: number,
): { sequence: Array<PieceType | null>; answer: PieceType } {
  const a = palette[0] || 'cube_1u';
  const b = palette[1] || 'cyl_1u';
  const c = palette[2] || 'tri_half';
  const unit: PieceType[] =
    rule === 'AAB'
      ? [a, a, b]
      : rule === 'ABB'
      ? [a, b, b]
      : rule === 'ABC'
      ? [a, b, c]
      : rule === 'AABB'
      ? [a, a, b, b]
      : rule === 'ABBC'
      ? [a, b, b, c]
      : [a, b];

  const full: PieceType[] = Array.from({ length: totalSlots }, (_, i) => unit[i % unit.length]);
  const safeBlank = clamp(blankIndex, 2, totalSlots - 1);
  const answer = full[safeBlank];
  const sequence = full.map((pt, i) => (i === safeBlank ? null : pt));
  return { sequence, answer };
}

function buildUniqueChoices(answer: number, minVal = 1, maxVal = 18): number[] {
  const set = new Set<number>([answer]);
  const deltas = [-1, 1, -2, 2, 3, -3, 4];
  for (const d of deltas) {
    if (set.size >= 4) break;
    const cand = answer + d;
    if (cand >= minVal && cand <= maxVal) set.add(cand);
  }
  return Array.from(set).sort((x, y) => x - y);
}

const VIEW_LABELS: Record<TowerViewKind, string> = {
  frontview: '正面平视',
  topview: '头顶俯视',
  leftview: '左侧平视',
  rightview: '右侧平视',
  count: '立体拆解数块',
};

const DIR_OPTIONS = [
  { value: 'up', label: '正上方', dr: -1, dc: 0, text: '上面' },
  { value: 'down', label: '正下方', dr: 1, dc: 0, text: '下面' },
  { value: 'left', label: '正左方', dr: 0, dc: -1, text: '左边' },
  { value: 'right', label: '正右方', dr: 0, dc: 1, text: '右边' },
  { value: 'up_left', label: '左上方', dr: -1, dc: -1, text: '左上方' },
  { value: 'up_right', label: '右上方', dr: -1, dc: 1, text: '右上方' },
  { value: 'down_left', label: '左下方', dr: 1, dc: -1, text: '左下方' },
  { value: 'down_right', label: '右下方', dr: 1, dc: 1, text: '右下方' },
];

export function getQuestionVariationMeta(q: StructuredQuestion): QuestionVariationMeta {
  const bounds = getStageBounds(q.stage);
  const st = q.initial_state || {};
  const type = q.interaction.type;

  if (type === 'scale_compare') {
    const stacked = isStackedLengthCompare(q);
    const leftPieces = (st.leftPieces as PieceType[]) || ['cube_1u'];
    const rightPieces = (st.rightPieces as PieceType[]) || ['cube_1u', 'cube_1u'];
    const isUniformCubes =
      leftPieces.every((p) => p === 'cube_1u' || p === 'cyl_1u') &&
      rightPieces.every((p) => p === 'cube_1u' || p === 'cyl_1u');
    if (isUniformCubes) {
      return {
        supported: true,
        stageSafeSummary: bounds.label,
        controls: [
          {
            key: 'leftCount',
            label: stacked ? '上排块数' : '左盘块数',
            unit: '块',
            kind: 'number',
            min: bounds.countMin,
            max: bounds.countMax,
            step: 1,
          },
          {
            key: 'rightCount',
            label: stacked ? '下排块数' : '右盘块数',
            unit: '块',
            kind: 'number',
            min: bounds.countMin,
            max: bounds.countMax,
            step: 1,
          },
        ],
        defaults: {
          leftCount: clamp(leftPieces.length, bounds.countMin, bounds.countMax),
          rightCount: clamp(rightPieces.length, bounds.countMin, bounds.countMax),
        },
      };
    }
    return {
      supported: true,
      stageSafeSummary: bounds.label,
      controls: [
        {
          key: 'swapSides',
          label: stacked ? '上下排对调' : '左右盘对调',
          kind: 'select',
          options: [
            { value: 'normal', label: '原方向' },
            { value: 'swapped', label: stacked ? '上下互换' : '左右互换' },
          ],
        },
        {
          key: 'extraLeftCubes',
          label: stacked ? '上排加减 1 单位块' : '左盘加减 1 单位块',
          unit: '块',
          kind: 'number',
          min: 0,
          max: 2,
          step: 1,
        },
        {
          key: 'extraRightCubes',
          label: stacked ? '下排加减 1 单位块' : '右盘加减 1 单位块',
          unit: '块',
          kind: 'number',
          min: 0,
          max: 2,
          step: 1,
        },
      ],
      defaults: { swapSides: 'normal', extraLeftCubes: 0, extraRightCubes: 0 },
    };
  }

  if (type === 'conservation_compare') {
    const topCount = Number(st.topCount ?? 4);
    const bottomCount = Number(st.bottomCount ?? 4);
    return {
      supported: true,
      stageSafeSummary: bounds.label,
      controls: [
        {
          key: 'topCount',
          label: '上排(紧凑)块数',
          unit: '块',
          kind: 'number',
          min: bounds.countMin,
          max: Math.min(8, bounds.countMax),
          step: 1,
        },
        {
          key: 'bottomCount',
          label: '下排(拉宽)块数',
          unit: '块',
          kind: 'number',
          min: bounds.countMin,
          max: Math.min(8, bounds.countMax),
          step: 1,
        },
      ],
      defaults: {
        topCount: clamp(topCount, bounds.countMin, Math.min(8, bounds.countMax)),
        bottomCount: clamp(bottomCount, bounds.countMin, Math.min(8, bounds.countMax)),
      },
    };
  }

  if (type === 'drag_count') {
    const targetCount = Number(st.targetCount ?? q.success_rule.answer ?? 3);
    return {
      supported: true,
      stageSafeSummary: bounds.label,
      controls: [
        {
          key: 'targetCount',
          label: '目标数量',
          unit: '块',
          kind: 'number',
          min: bounds.countMin,
          max: bounds.countMax,
          step: 1,
        },
      ],
      defaults: { targetCount: clamp(targetCount, bounds.countMin, bounds.countMax) },
    };
  }

  if (type === 'basket_decompose') {
    const total = Number(st.total ?? 5);
    const minPer = Number(st.min_per_basket ?? q.success_rule.min_per_basket ?? 1);
    const maxTotal = bounds.decompMax;
    const minTotal = Math.max(bounds.decompMin, minPer * 2 + 1);
    return {
      supported: true,
      stageSafeSummary: bounds.label,
      controls: [
        {
          key: 'total',
          label: '积木总数',
          unit: '块',
          kind: 'number',
          min: minTotal,
          max: maxTotal,
          step: 1,
        },
      ],
      defaults: { total: clamp(total, minTotal, maxTotal) },
    };
  }

  if (type === 'missing_part') {
    const startCount = Number(st.startCount ?? 2);
    const targetCount = Number(st.targetCount ?? 4);
    return {
      supported: true,
      stageSafeSummary: bounds.label,
      controls: [
        {
          key: 'startCount',
          label: '原有块数',
          unit: '块',
          kind: 'number',
          min: 1,
          max: Math.max(2, bounds.missingTargetMax - 1),
          step: 1,
        },
        {
          key: 'targetCount',
          label: '目标总数',
          unit: '块',
          kind: 'number',
          min: 2,
          max: bounds.missingTargetMax,
          step: 1,
        },
      ],
      defaults: {
        startCount: clamp(startCount, 1, bounds.missingTargetMax - 1),
        targetCount: clamp(targetCount, 2, bounds.missingTargetMax),
      },
    };
  }

  if (type === 'balance_equalize') {
    const leftCount = Number(st.left_count ?? st.leftCount ?? 2);
    const rightCount = Number(st.right_count ?? st.rightCount ?? 6);
    const each = Math.max(2, Math.round((leftCount + rightCount) / 2));
    const moveSteps = Math.max(1, Math.round(Math.abs(rightCount - leftCount) / 2));
    return {
      supported: true,
      stageSafeSummary: bounds.label,
      controls: [
        {
          key: 'targetEach',
          label: '平衡后每边',
          unit: '块',
          kind: 'number',
          min: Math.max(2, bounds.countMin),
          max: Math.min(6, Math.floor(bounds.countMax / 2) + 2),
          step: 1,
        },
        {
          key: 'moveSteps',
          label: '需搬运块数',
          unit: '块',
          kind: 'number',
          min: 1,
          max: q.stage === 'S2' ? 2 : 3,
          step: 1,
        },
        {
          key: 'heavySide',
          label: '较重的一边',
          kind: 'select',
          options: [
            { value: 'right', label: '右篮偏重' },
            { value: 'left', label: '左篮偏重' },
          ],
        },
      ],
      defaults: {
        targetEach: clamp(each, Math.max(2, bounds.countMin), Math.min(6, Math.floor(bounds.countMax / 2) + 2)),
        moveSteps: clamp(moveSteps, 1, q.stage === 'S2' ? 2 : 3),
        heavySide: rightCount >= leftCount ? 'right' : 'left',
      },
    };
  }

  if (type === 'predict_change') {
    const leftCount = Number(st.leftCount ?? 5);
    const rightCount = Number(st.rightCount ?? 4);
    const deltaAmount = Number(st.deltaAmount ?? 2);
    return {
      supported: true,
      stageSafeSummary: bounds.label,
      controls: [
        {
          key: 'leftCount',
          label: '左篮原有',
          unit: '块',
          kind: 'number',
          min: 2,
          max: bounds.countMax - 1,
          step: 1,
        },
        {
          key: 'rightCount',
          label: '右篮原有',
          unit: '块',
          kind: 'number',
          min: 2,
          max: bounds.countMax - 1,
          step: 1,
        },
        {
          key: 'deltaAmount',
          label: '变化块数',
          unit: '块',
          kind: 'number',
          min: -3,
          max: 3,
          step: 1,
        },
      ],
      defaults: {
        leftCount: clamp(leftCount, 2, bounds.countMax - 1),
        rightCount: clamp(rightCount, 2, bounds.countMax - 1),
        deltaAmount: deltaAmount === 0 ? 2 : clamp(deltaAmount, -3, 3),
      },
    };
  }

  if (type === 'grid_position') {
    const ref = (st.reference as { r: number; c: number }) || { r: 1, c: 1 };
    const tr = Number(q.success_rule.row ?? 0);
    const tc = Number(q.success_rule.col ?? 1);
    const dr = Math.sign(tr - ref.r);
    const dc = Math.sign(tc - ref.c);
    const allowDiag = q.stage === 'S3' || q.stage === 'S4';
    const availableDirs = DIR_OPTIONS.filter((d) =>
      allowDiag ? true : d.dr === 0 || d.dc === 0,
    );
    const curDir =
      availableDirs.find((d) => d.dr === dr && d.dc === dc)?.value || availableDirs[0].value;
    return {
      supported: true,
      stageSafeSummary: bounds.label,
      controls: [
        {
          key: 'direction',
          label: '目标方位',
          kind: 'select',
          options: availableDirs.map((d) => ({ value: d.value, label: d.label })),
        },
      ],
      defaults: { direction: curDir },
    };
  }

  if (type === 'tower_views') {
    const ask = (st.ask as TowerViewKind) || 'frontview';
    return {
      supported: true,
      stageSafeSummary: bounds.label,
      controls: [
        {
          key: 'ask',
          label: '观察视角',
          kind: 'select',
          options: bounds.views.map((v) => ({ value: v, label: VIEW_LABELS[v] })),
        },
        {
          key: 'heightDelta',
          label: '塔身高度微调',
          kind: 'select',
          options: [
            { value: 'orig', label: '原塔型' },
            { value: 'mirror', label: '左右镜像' },
            { value: 'boost', label: '局部加高1层' },
          ],
        },
      ],
      defaults: {
        ask: bounds.views.includes(ask) ? ask : bounds.views[0],
        heightDelta: 'orig',
      },
    };
  }

  if (type === 'tower_count') {
    return {
      supported: true,
      stageSafeSummary: bounds.label,
      controls: [
        {
          key: 'extraBlocks',
          label: '塔顶增减块数',
          unit: '块',
          kind: 'number',
          min: 0,
          max: 2,
          step: 1,
        },
        {
          key: 'mirror',
          label: '镜像朝向',
          kind: 'select',
          options: [
            { value: 'orig', label: '原朝向' },
            { value: 'flip', label: '左右镜像' },
          ],
        },
      ],
      defaults: { extraBlocks: 0, mirror: 'orig' },
    };
  }

  if (type === 'pattern_complete') {
    const seq = (st.sequence as Array<PieceType | null>) || [];
    const rule = inferPatternRule(seq);
    const safeRule = bounds.patterns.includes(rule) ? rule : bounds.patterns[0];
    const blankPos = seq.findIndex((x) => x === null);
    const totalLen = Math.max(5, seq.length);
    return {
      supported: true,
      stageSafeSummary: bounds.label,
      controls: [
        {
          key: 'rule',
          label: '规律模板',
          kind: 'select',
          options: bounds.patterns.map((p) => ({ value: p, label: `${p} 规律` })),
        },
        {
          key: 'blankSlot',
          label: '空缺位置',
          unit: '号格',
          kind: 'number',
          min: q.stage === 'S1' ? totalLen : Math.max(3, totalLen - 2),
          max: totalLen,
          step: 1,
        },
      ],
      defaults: {
        rule: safeRule,
        blankSlot: clamp(blankPos >= 0 ? blankPos + 1 : totalLen, 3, totalLen),
      },
    };
  }

  if (type === 'unit_measure') {
    const targetLengthU = Number(st.targetLengthU ?? 4);
    const unitLengthU = Number(st.unitLengthU ?? 1);
    const step = unitLengthU >= 1 ? unitLengthU : 1;
    const minU = Math.max(step * 2, 2);
    const maxU = Math.floor(bounds.measureMaxU / step) * step;
    return {
      supported: true,
      stageSafeSummary: bounds.label,
      controls: [
        {
          key: 'targetLengthU',
          label: '被测物体长度',
          unit: '单位(×3cm)',
          kind: 'number',
          min: minU,
          max: Math.max(minU, maxU),
          step,
        },
      ],
      defaults: { targetLengthU: clamp(targetLengthU, minU, Math.max(minU, maxU)) },
    };
  }

  if (type === 'balance_deduce') {
    const questionLeft = (st.questionLeft as PieceType[]) || ['bar_2u'];
    const canScaleCount = questionLeft.every((p) => p === questionLeft[0]);
    if (canScaleCount) {
      return {
        supported: true,
        stageSafeSummary: bounds.label,
        controls: [
          {
            key: 'leftQty',
            label: '左盘块数',
            unit: '块',
            kind: 'number',
            min: 1,
            max: q.stage === 'S2' ? 3 : 4,
            step: 1,
          },
        ],
        defaults: { leftQty: clamp(questionLeft.length, 1, q.stage === 'S2' ? 3 : 4) },
      };
    }
  }

  return {
    supported: false,
    stageSafeSummary: bounds.label,
    controls: [],
    defaults: {},
  };
}

export function applyQuestionVariation(
  base: StructuredQuestion,
  params: Record<string, VariationParamValue>,
): StructuredQuestion {
  const meta = getQuestionVariationMeta(base);
  if (!meta.supported) return base;

  const st = { ...(base.initial_state || {}) };
  const type = base.interaction.type;
  const bounds = getStageBounds(base.stage);
  const next: StructuredQuestion = {
    ...base,
    initial_state: st,
    success_rule: { ...base.success_rule },
    hint_levels: [...base.hint_levels] as [string, string, string],
    feedback: { ...base.feedback },
  };

  if (type === 'scale_compare') {
    const stacked = isStackedLengthCompare(base);
    if ('leftCount' in params && 'rightCount' in params) {
      const lc = clamp(Number(params.leftCount), bounds.countMin, bounds.countMax);
      const rc = clamp(Number(params.rightCount), bounds.countMin, bounds.countMax);
      const leftType = ((st.leftPieces as PieceType[]) || ['cube_1u'])[0] || 'cube_1u';
      const rightType = ((st.rightPieces as PieceType[]) || ['cube_1u'])[0] || 'cube_1u';
      next.initial_state = {
        ...st,
        leftPieces: Array.from({ length: lc }, () => leftType),
        rightPieces: Array.from({ length: rc }, () => rightType),
      };
      const ans = lc > rc ? 'left' : rc > lc ? 'right' : 'equal';
      next.success_rule = { type: 'exact_choice', answer: ans };
      next.story = stacked
        ? `上排摆了 ${lc} 块，下排摆了 ${rc} 块。`
        : `左盘摆了 ${lc} 块，右盘摆了 ${rc} 块。`;
      next.hint_levels = stacked
        ? [
            `先看上排接起来有 ${lc} 块，再看下排接起来有几块。`,
            '把两排都紧贴左侧起跑线对齐，看看哪一排伸出去更多。',
            ans === 'equal'
              ? `上下两排都是 ${lc} 块，长度刚好一样长！`
              : ans === 'left'
              ? `上排 ${lc} 块比下排 ${rc} 块更长，选「上排更长」吧！`
              : `下排 ${rc} 块比上排 ${lc} 块更长，选「下排更长」吧！`,
          ]
        : [
            `先看看左边盘子里有 ${lc} 块，再看看右边盘子里有几块。`,
            '把两边一对一配成对，看看有没有哪一边多出来。',
            ans === 'equal'
              ? `两边都是 ${lc} 块，合起来一样多哦！`
              : ans === 'left'
              ? `左边 ${lc} 块比右边 ${rc} 块更多，选「左边更大」吧！`
              : `右边 ${rc} 块比左边 ${lc} 块更多，选「右边更大」吧！`,
          ];
      next.feedback = stacked
        ? {
            success:
              ans === 'equal'
                ? `判断真准！上下两排都是 ${lc} 块，刚好一样长！`
                : ans === 'left'
                ? `眼睛真亮！上排 ${lc} 块比下排 ${rc} 块更长！`
                : `眼睛真亮！下排 ${rc} 块比上排 ${lc} 块更长！`,
            invalid: '把上下两排紧贴左侧起跑线对齐，再比比哪一排更长哦。',
          }
        : {
            success:
              ans === 'equal'
                ? `数得真准！左右两盘都是 ${lc} 块，一样多！`
                : ans === 'left'
                ? `答对啦！左盘 ${lc} 块比右盘 ${rc} 块更多！`
                : `答对啦！右盘 ${rc} 块比左盘 ${lc} 块更多！`,
            invalid: '再一对一比一比左右两盘里的积木数量哦。',
          };
      return next;
    }

    const baseLeft = ((st.leftPieces as PieceType[]) || ['cube_1u']).slice();
    const baseRight = ((st.rightPieces as PieceType[]) || ['cube_1u']).slice();
    const swapped = params.swapSides === 'swapped';
    const exL = clamp(Number(params.extraLeftCubes ?? 0), 0, 2);
    const exR = clamp(Number(params.extraRightCubes ?? 0), 0, 2);
    const leftPieces = [...(swapped ? baseRight : baseLeft), ...Array(exL).fill('cube_1u')];
    const rightPieces = [...(swapped ? baseLeft : baseRight), ...Array(exR).fill('cube_1u')];
    const lv = getPieceUnits(leftPieces);
    const rv = getPieceUnits(rightPieces);
    const ans = Math.abs(lv - rv) < 0.01 ? 'equal' : lv > rv ? 'left' : 'right';
    next.initial_state = { ...st, leftPieces, rightPieces };
    next.success_rule = { type: 'exact_choice', answer: ans };
    next.story = stacked
      ? '上下两排各用几块积木首尾接成了一条小路。'
      : '左右两个盘子里各摆着一组不同形状的原木积木。';
    next.hint_levels = stacked
      ? [
          '把上下两排的积木各自首尾相接，分别算算一共有几格长。',
          '记住 1 根 2 单位长条等于 2 格长，3 单位长条等于 3 格长。',
          ans === 'equal'
            ? `上下两排拼起来都是 ${lv} 格长，所以一样长！`
            : ans === 'left'
            ? `上排一共 ${lv} 格长，下排一共 ${rv} 格长，上排更长！`
            : `上排一共 ${lv} 格长，下排一共 ${rv} 格长，下排更长！`,
        ]
      : [
          '先把两盘里长得一模一样的积木在脑海里抵消掉。',
          '记住 1 根 2 单位长条等于 2 块 1 单位方块，3 单位长条等于 3 块 1 单位方块。',
          ans === 'equal'
            ? `两盘折合起来都是 ${lv} 个单位，所以一样大！`
            : ans === 'left'
            ? `左盘折合 ${lv} 格，右盘折合 ${rv} 格，左边更大！`
            : `左盘折合 ${lv} 格，右盘折合 ${rv} 格，右边更大！`,
        ];
    next.feedback = stacked
      ? {
          success:
            ans === 'equal'
              ? `太棒啦！上下两排拼起来都是 ${lv} 个单位长，一样长！`
              : ans === 'left'
              ? `真厉害！上排一共 ${lv} 个单位长，比下排的 ${rv} 个单位更长！`
              : `真厉害！下排一共 ${rv} 个单位长，比上排的 ${lv} 个单位更长！`,
          invalid: '再把长条换算成 1 单位方块，合起来比一比两排总长度哦。',
        }
      : {
          success:
            ans === 'equal'
              ? `判断超准！两盘合起来都是 ${lv} 个单位，一样大！`
              : ans === 'left'
              ? `判断超准！左盘一共 ${lv} 个单位，比右盘的 ${rv} 个单位更大！`
              : `判断超准！右盘一共 ${rv} 个单位，比左盘的 ${lv} 个单位更大！`,
          invalid: '不要只数积木块数，试试按每块的长度合起来再比较哦。',
        };
    return next;
  }

  if (type === 'conservation_compare') {
    const tc = clamp(Number(params.topCount), bounds.countMin, Math.min(8, bounds.countMax));
    const bc = clamp(Number(params.bottomCount), bounds.countMin, Math.min(8, bounds.countMax));
    const ans = tc === bc ? 'same' : tc > bc ? 'top' : 'bottom';
    next.initial_state = { ...st, topCount: tc, bottomCount: bc };
    next.success_rule = { type: 'exact_choice', answer: ans };
    next.story = '上面一排和下面一排各摆着一些积木。';
    next.hint_levels = [
      '不要光看哪排队伍铺得更长，拉宽只是空隙变大哦。',
      `数一数紧挨着的上排有 ${tc} 块，再数一数拉宽的下排有几块。`,
      ans === 'same'
        ? `上排 ${tc} 块、下排也是 ${bc} 块，两排一样多！`
        : ans === 'top'
        ? `上排 ${tc} 块比下排 ${bc} 块多，虽然上排看着短但数量更多！`
        : `下排 ${bc} 块确实比上排 ${tc} 块更多！`,
    ];
    next.feedback = {
      success:
        ans === 'same'
          ? `数量守恒满分！两排都是 ${tc} 块，拉宽不会改变数量！`
          : ans === 'top'
          ? `不被视觉迷惑！上排 ${tc} 块比下排 ${bc} 块更多！`
          : `数得真仔细！下排 ${bc} 块比上排 ${tc} 块更多！`,
      invalid: '不要只看队伍长短，请分别把上下两排一块一块数清楚哦。',
    };
    return next;
  }

  if (type === 'drag_count') {
    const tc = clamp(Number(params.targetCount), bounds.countMin, bounds.countMax);
    next.initial_state = { ...st, targetCount: tc, maxCount: Math.max(tc + 3, 6) };
    next.success_rule = { type: 'exact_count', answer: tc };
    next.story = `抱抱羊准备在托盘里装好 ${tc} 块小积木。`;
    next.instruction = `往托盘里放入正好 ${tc} 块小积木。`;
    next.hint_levels = [
      '放一块、数一个数，做到手口一致不跳数。',
      `数到 ${tc} 就要停手，如果多放了可以点「拿走 1 块」。`,
      `托盘里凑够 ${tc} 块积木就刚好完成任务啦！`,
    ];
    next.feedback = {
      success: `太棒啦！不多不少，托盘里正好放了 ${tc} 块小积木！`,
      invalid: `再从头点着数一数，托盘里一共需要正好 ${tc} 块小积木哦。`,
    };
    return next;
  }

  if (type === 'basket_decompose') {
    const minPer = Number(st.min_per_basket ?? base.success_rule.min_per_basket ?? 1);
    const total = clamp(Number(params.total), Math.max(bounds.decompMin, minPer * 2 + 1), bounds.decompMax);
    const maxPossible = Math.max(1, total - 2 * minPer + 1);
    const baseReq = Number(base.success_rule.required_solution_count ?? 2);
    const req = Math.min(baseReq, maxPossible);
    next.initial_state = {
      ...st,
      total,
      left_count: total,
      right_count: 0,
      min_per_basket: minPer,
    };
    next.success_rule = {
      ...base.success_rule,
      required_solution_count: req,
      min_per_basket: minPer,
    };
    next.story = `一共有 ${total} 块小积木，分进左右两个篮子（每篮至少 ${minPer} 块）。`;
    next.instruction = `找出 ${req} 种不同的分法。`;
    next.hint_levels = [
      `先在左边放 ${total - minPer} 块、右边放 ${minPer} 块，记下第一种分法。`,
      '每次从左篮搬 1 块到右篮，就会变成一种全新的分法！',
      `只要两篮合起来一直是 ${total} 块且每篮不少于 ${minPer} 块，就都是正确分法！`,
    ];
    next.feedback = {
      success: `真厉害！你成功找到了 ${total} 的 ${req} 种不同分法！`,
      invalid: `记得两个篮子合起来必须是 ${total} 块，且每篮至少放 ${minPer} 块，再试试新的分法吧。`,
    };
    return next;
  }

  if (type === 'missing_part') {
    let target = clamp(Number(params.targetCount), 2, bounds.missingTargetMax);
    let start = clamp(Number(params.startCount), 1, target - 1);
    if (start >= target) {
      target = clamp(start + 1, 2, bounds.missingTargetMax);
      start = target - 1;
    }
    const need = target - start;
    next.initial_state = { ...st, startCount: start, targetCount: target };
    next.success_rule = { type: 'exact_add', answer: need };
    next.story = `托盘里已经有 ${start} 块小积木，一共需要凑齐 ${target} 块。`;
    next.instruction = `还需要再添几块积木，才能凑齐 ${target} 块？`;
    next.hint_levels = [
      `盘子里已有 ${start} 块，数一数右边还空着几个虚线格子。`,
      `从 ${start} 接着往后数，每添 1 块就数一个数，直到数到 ${target}。`,
      `${start} 块再添上 ${need} 块，正好凑齐 ${target} 块！`,
    ];
    next.feedback = {
      success: `算得真准！${start} 块再添上 ${need} 块，刚好凑齐 ${target} 块！`,
      invalid: `托盘里原来已有 ${start} 块，数一数还要再添几块才能到 ${target} 块哦。`,
    };
    return next;
  }

  if (type === 'balance_equalize') {
    const targetEach = clamp(Number(params.targetEach), 2, 6);
    const maxMoves = Math.min(targetEach - 1, base.stage === 'S2' ? 2 : 3);
    const moves = clamp(Number(params.moveSteps), 1, Math.max(1, maxMoves));
    const rightHeavy = params.heavySide !== 'left';
    const leftCount = rightHeavy ? targetEach - moves : targetEach + moves;
    const rightCount = rightHeavy ? targetEach + moves : targetEach - moves;
    next.initial_state = {
      ...st,
      left_count: leftCount,
      right_count: rightCount,
      leftCount,
      rightCount,
    };
    next.success_rule = { type: 'equal_baskets', targetEach, answer: targetEach };
    next.story = `左篮有 ${leftCount} 块积木，右篮有 ${rightCount} 块积木。`;
    next.instruction = '移动积木，让两个篮子里的积木一样多。';
    next.hint_levels = [
      `现在${rightHeavy ? '右边' : '左边'}更多，我们要从${rightHeavy ? '右篮往左篮' : '左篮往右篮'}搬。`,
      '每搬过去 1 块，两边的差距就会一下子缩小 2 块哦！',
      `一共搬过去 ${moves} 块后，两边就都是 ${targetEach} 块一样多啦！`,
    ];
    next.feedback = {
      success: `移多补少成功！现在左右两篮都是 ${targetEach} 块，完全平衡啦！`,
      invalid: '两边的数量还不一样多，试试从多的那一篮再搬 1 块过去看看。',
    };
    return next;
  }

  if (type === 'predict_change') {
    const lc = clamp(Number(params.leftCount), 2, bounds.countMax - 1);
    const rc = clamp(Number(params.rightCount), 2, bounds.countMax - 1);
    let delta = clamp(Number(params.deltaAmount), -3, 3);
    if (delta === 0) delta = 1;
    const deltaSide = (st.deltaSide as 'left' | 'right') || 'right';
    if (deltaSide === 'left' && lc + delta < 1) delta = 1;
    if (deltaSide === 'right' && rc + delta < 1) delta = 1;
    const finalL = lc + (deltaSide === 'left' ? delta : 0);
    const finalR = rc + (deltaSide === 'right' ? delta : 0);
    const ans = finalL === finalR ? 'equal' : finalL > finalR ? 'left' : 'right';
    const sideLabel = deltaSide === 'left' ? '左边篮子' : '右边篮子';
    const actLabel = delta > 0 ? `再添上 ${delta} 块` : `拿走 ${Math.abs(delta)} 块`;
    next.initial_state = {
      ...st,
      leftCount: lc,
      rightCount: rc,
      deltaSide,
      deltaAmount: delta,
    };
    next.success_rule = { type: 'exact_choice', answer: ans };
    next.story = `左篮原有 ${lc} 块积木，右篮原有 ${rc} 块积木。`;
    next.instruction = `如果给${sideLabel}${actLabel}，哪边会更多？`;
    next.hint_levels = [
      `先记住现在两边分别是左 ${lc} 块、右 ${rc} 块。`,
      `${sideLabel}${actLabel}之后，会变成 ${deltaSide === 'left' ? finalL : finalR} 块哦。`,
      ans === 'equal'
        ? `变化后两边都是 ${finalL} 块，会变得一样多！`
        : ans === 'left'
        ? `变化后左 ${finalL} 块、右 ${finalR} 块，所以左边会更多！`
        : `变化后左 ${finalL} 块、右 ${finalR} 块，所以右边会更多！`,
    ];
    next.feedback = {
      success:
        ans === 'equal'
          ? `预测太准啦！变化后两边都是 ${finalL} 块，刚好一样多！`
          : ans === 'left'
          ? `预测太准啦！变化后左 ${finalL} 块、右 ${finalR} 块，左边更多！`
          : `预测太准啦！变化后左 ${finalL} 块、右 ${finalR} 块，右边更多！`,
      invalid: `先算算${sideLabel}${actLabel}后会变成几块，再和另一边比较哦。`,
    };
    return next;
  }

  if (type === 'grid_position') {
    const dir = DIR_OPTIONS.find((d) => d.value === params.direction) || DIR_OPTIONS[0];
    const rows = Number(st.rows ?? 3);
    const cols = Number(st.cols ?? 3);
    const ref = (st.reference as { r: number; c: number; label: string; emoji: string }) || {
      r: 1,
      c: 1,
      label: '参照物',
      emoji: '📦',
    };
    const nr = clamp(ref.r + dir.dr, 0, rows - 1);
    const nc = clamp(ref.c + dir.dc, 0, cols - 1);
    next.success_rule = { type: 'target_cell', row: nr, col: nc };
    next.story = `方格盘里已经放好了${ref.label}作为方向参照。`;
    next.instruction = `把积木放到${ref.label}的「${dir.text}」紧挨着的格子里。`;
    next.hint_levels = [
      `先用小手指找到画面里的${ref.label}。`,
      `从${ref.label}出发，往「${dir.text}」方向找紧邻的那一格。`,
      `点一下${ref.label}「${dir.text}」的格子放上积木就可以啦！`,
    ];
    next.feedback = {
      success: `方向感真棒！积木稳稳放在了${ref.label}的「${dir.text}」！`,
      invalid: `再确认一下方向：要找紧挨着${ref.label}「${dir.text}」的那一格哦。`,
    };
    return next;
  }

  if (type === 'tower_views') {
    const baseHeights = ((st.heights as number[][]) || [
      [2, 1],
      [1, 0],
    ]).map((r) => [...r]);
    const ask = (params.ask as TowerViewKind) || (st.ask as TowerViewKind) || 'frontview';
    let heights = baseHeights;
    if (params.heightDelta === 'mirror') {
      heights = baseHeights.map((r) => [...r].reverse());
    } else if (params.heightDelta === 'boost') {
      heights = baseHeights.map((r, ri) =>
        r.map((v, ci) =>
          ri === 0 && ci === 0 ? Math.min(bounds.towerMaxH, v + 1) : v,
        ),
      );
    }
    next.initial_state = { ...st, heights, ask };

    if (ask === 'topview') {
      next.story = '一只小鸟飞到积木塔正上方往下看。';
      next.instruction = '小鸟从正上方看到的俯视图是哪一幅？';
      next.hint_levels = [
        '先看底座的珊瑚红前缘，俯视图的下边对应着正前方。',
        '从正上方往下看只看每个底盘格子有没有积木，不管叠了几层高。',
        '把有积木的格子和空着的格子一一对应起来，就能找出正确俯视图！',
      ];
      next.feedback = {
        success: '方向感满分！快点上方 3D 核对器的「小鸟俯视」亲自验证吧！',
        invalid: '先找到珊瑚红前缘对应的下排位置，再逐格核对哪几格有积木哦。',
      };
    } else if (ask === 'frontview') {
      next.story = '小羊站在积木塔正前方（珊瑚红边）平视这座塔。';
      next.instruction = '小羊从正前方平视看到的视图是哪一幅？';
      next.hint_levels = [
        '先把珊瑚红前缘正对着自己，从左到右一列一列看高度。',
        '同一列里，只要后面有更高的积木，就会从前面露出来哦。',
        '数清每一列最高有几层，就能选出正确的正面平视图！',
      ];
      next.feedback = {
        success: '空间感超棒！快点上方 3D 核对器的「正面平视」亲自验证吧！',
        invalid: '正对着珊瑚红前缘，分别数一数每一列最高能看到几层积木哦。',
      };
    } else if (ask === 'leftview') {
      next.story = '小羊走到积木塔的左侧平视这座塔。';
      next.instruction = '小羊从左侧看到的视图是哪一幅？';
      next.hint_levels = [
        '把自己想象成站在左边的小羊，此时珊瑚红前缘在你的右手边。',
        '分别看左手边（后排）和右手边（前排）各自最高有几层。',
        '把左右两列的最高层数对照选项，就能选出正确的左侧平视图！',
      ];
      next.feedback = {
        success: '空间感超强！快点上方 3D 核对器的「左侧平视」验证你的大脑想象吧！',
        invalid: '先确认珊瑚红前缘在你的右手边，再看看左右两列各最高有几层哦。',
      };
    } else {
      next.story = '小羊走到积木塔的右侧平视这座塔。';
      next.instruction = '小羊从右侧看到的视图是哪一幅？';
      next.hint_levels = [
        '把自己想象成站在右边的小羊，此时珊瑚红前缘在你的左手边。',
        '分别看左手边（前排）和右手边（后排）各自最高有几层。',
        '把左右两列的最高层数对照选项，就能选出正确的右侧平视图！',
      ];
      next.feedback = {
        success: '空间感超强！快点上方 3D 核对器的「右侧平视」验证你的大脑想象吧！',
        invalid: '先确认珊瑚红前缘在你的左手边，再看看左右两列各最高有几层哦。',
      };
    }
    return next;
  }

  if (type === 'tower_count') {
    const baseHeights = ((st.heights as number[][]) || [
      [2, 1],
      [1, 0],
    ]).map((r) => [...r]);
    let heights =
      params.mirror === 'flip' ? baseHeights.map((r) => [...r].reverse()) : baseHeights;
    let extra = clamp(Number(params.extraBlocks ?? 0), 0, 2);
    for (let r = 0; r < heights.length && extra > 0; r++) {
      for (let c = 0; c < heights[r].length && extra > 0; c++) {
        if (heights[r][c] > 0 && heights[r][c] < bounds.towerMaxH) {
          heights[r][c] += 1;
          extra -= 1;
        }
      }
    }
    const total = heights.flat().reduce((a, b) => a + b, 0);
    next.initial_state = {
      ...st,
      heights,
      choices: buildUniqueChoices(total, 2, 16),
    };
    next.success_rule = { type: 'exact_number', answer: total };
    next.story = '小羊用 1 单位小方块搭出了一座立体小塔。';
    next.instruction = '数一数，这座立体积木塔一共用了几块小方块？';
    next.hint_levels = [
      '不要忘了藏在高层积木底下的支撑积木哦！',
      '一层一层数：先数紧贴底板的最底层，再数第二层、第三层。',
      `把每一层加起来，这座积木塔一共用了 ${total} 块 1 单位方块！`,
    ];
    next.feedback = {
      success: `数得太准啦！一共用了 ${total} 块小方块，可以点上方 3D 核对器转一圈看看藏起来的支撑块！`,
      invalid: '小心别漏掉被挡在底下的支撑积木，试试按楼层一层一层数清楚哦。',
    };
    return next;
  }

  if (type === 'pattern_complete') {
    const baseSeq = (st.sequence as Array<PieceType | null>) || [];
    const baseChoices = (st.choices as PieceType[]) || ['cube_1u', 'cyl_1u', 'tri_half'];
    const palette = Array.from(
      new Set([
        ...baseSeq.filter((p): p is PieceType => Boolean(p)),
        ...baseChoices,
        'cube_1u' as PieceType,
        'cyl_1u' as PieceType,
        'tri_half' as PieceType,
      ]),
    );
    const rule = String(params.rule || 'ABAB');
    const totalLen = Math.max(5, baseSeq.length);
    const blankIdx = clamp(Number(params.blankSlot ?? totalLen) - 1, 2, totalLen - 1);
    const { sequence, answer } = buildPatternSequence(rule, palette, totalLen, blankIdx);
    const choices = Array.from(new Set([answer, ...palette.slice(0, 3)])).slice(0, 3);
    next.initial_state = { ...st, sequence, choices };
    next.success_rule = { type: 'exact_choice', answer };
    next.story = `一排积木按规律排成一列，第 ${blankIdx + 1} 格空着。`;
    next.instruction = '问号格里应该放哪一块积木？';
    next.hint_levels = [
      '从左到右把积木形状念出节奏来，听听哪几个是一组重复的。',
      `这排积木是按「${rule}」一组一组循环重复的哦。`,
      `按节奏数到第 ${blankIdx + 1} 格，应该放「${PIECE_DEFS[answer].shortName}」！`,
    ];
    next.feedback = {
      success: `规律小侦探！按「${rule}」循环，第 ${blankIdx + 1} 格正好放「${PIECE_DEFS[answer].shortName}」！`,
      invalid: '从左到右大声念出形状节奏，再听听空位里该接哪一块哦。',
    };
    return next;
  }

  if (type === 'unit_measure') {
    const unitLengthU = Number(st.unitLengthU ?? 1);
    const unitPiece = (st.unitPiece as PieceType) || 'cube_1u';
    const objectName = String(st.objectName || '小汽车');
    const step = unitLengthU >= 1 ? unitLengthU : 1;
    const targetLengthU = clamp(
      Math.round(Number(params.targetLengthU) / step) * step,
      step * 2,
      bounds.measureMaxU,
    );
    const answer = Math.round(targetLengthU / unitLengthU);
    next.initial_state = {
      ...st,
      targetLengthU,
      maxUnits: Math.max(answer + 2, 5),
    };
    next.success_rule = { type: 'exact_units', answer };
    next.story = `用「${PIECE_DEFS[unitPiece].shortName}」量一量这件${objectName}的长度。`;
    next.instruction = `量出${objectName}需要几块「${PIECE_DEFS[unitPiece].shortName}」？`;
    next.hint_levels = [
      '第一块积木一定要紧紧对齐左边的黑色起点线。',
      '一块接一块往右排，直到刚好对齐右边的红色虚线。',
      `刚好排进 ${answer} 块「${PIECE_DEFS[unitPiece].shortName}」就与终点线严丝合缝啦！`,
    ];
    next.feedback = {
      success: `量得真准！这件${objectName}刚好有 ${answer} 块「${PIECE_DEFS[unitPiece].shortName}」那么长！`,
      invalid: '确保积木首尾紧贴、对齐起点线和终点线，再数数一共放了几块哦。',
    };
    return next;
  }

  if (type === 'balance_deduce') {
    const baseLeft = (st.questionLeft as PieceType[]) || ['bar_2u'];
    const baseAnswer = Number(base.success_rule.answer ?? 2);
    const unitPerPiece = baseAnswer / Math.max(1, baseLeft.length);
    const qty = clamp(Number(params.leftQty ?? baseLeft.length), 1, 4);
    const nextAns = Math.round(unitPerPiece * qty);
    const nextLeft = Array.from({ length: qty }, () => baseLeft[0]);
    next.initial_state = {
      ...st,
      questionLeft: nextLeft,
      choices: buildUniqueChoices(nextAns, 1, 16),
    };
    next.success_rule = { type: 'exact_number', answer: nextAns };
    next.story = '观察上面的天平平衡线索，推算下面天平的等量关系。';
    next.instruction = `${qty} 块「${PIECE_DEFS[baseLeft[0]].shortName}」等于几块右边的积木？`;
    next.hint_levels = [
      `先看上面线索，1 块「${PIECE_DEFS[baseLeft[0]].shortName}」能换几块？`,
      `现在左盘摆了 ${qty} 块，把每块换出的数量合在一起数一数。`,
      `每一块换 ${unitPerPiece} 块，${qty} 块一共可以换出 ${nextAns} 块！`,
    ];
    next.feedback = {
      success: `推理小能手！${qty} 块「${PIECE_DEFS[baseLeft[0]].shortName}」正好可以换出 ${nextAns} 块！`,
      invalid: '先看清上方线索里 1 块能换几块，再把多块合起来算哦。',
    };
    return next;
  }

  return next;
}

export function randomizeQuestionVariation(
  base: StructuredQuestion,
  currentParams: Record<string, VariationParamValue>,
): Record<string, VariationParamValue> {
  const meta = getQuestionVariationMeta(base);
  if (!meta.supported) return currentParams;

  const pickInt = (min: number, max: number, step = 1) => {
    const steps = Math.max(0, Math.floor((max - min) / step));
    return min + Math.floor(Math.random() * (steps + 1)) * step;
  };

  for (let attempt = 0; attempt < 6; attempt++) {
    const next: Record<string, VariationParamValue> = {};
    for (const ctrl of meta.controls) {
      if (ctrl.kind === 'select' && ctrl.options && ctrl.options.length > 0) {
        const idx = Math.floor(Math.random() * ctrl.options.length);
        next[ctrl.key] = ctrl.options[idx].value;
      } else if (ctrl.kind === 'number') {
        next[ctrl.key] = pickInt(ctrl.min ?? 1, ctrl.max ?? 5, ctrl.step ?? 1);
      }
    }

    // Keep missing_part strictly valid: startCount < targetCount
    if (base.interaction.type === 'missing_part') {
      const targetCtrl = meta.controls.find((c) => c.key === 'targetCount');
      const tMax = targetCtrl?.max ?? 6;
      const target = pickInt(3, tMax, 1);
      const start = pickInt(1, target - 1, 1);
      next.targetCount = target;
      next.startCount = start;
    }

    // Keep predict_change deltaAmount non-zero
    if (base.interaction.type === 'predict_change' && Number(next.deltaAmount) === 0) {
      next.deltaAmount = Math.random() > 0.5 ? 2 : -1;
    }

    // Ensure at least one parameter actually differs from currentParams
    const changed = meta.controls.some((c) => String(next[c.key]) !== String(currentParams[c.key]));
    if (changed) return next;
  }

  return meta.defaults;
}
