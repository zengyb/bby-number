import { PIECE_DEFS } from '../data/kits';
import { CpaPhase, PieceType, StageId } from '../types/moduwood';

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function sumPieces(pieces: PieceType[]): number {
  return Math.round(pieces.reduce((s, p) => s + PIECE_DEFS[p].volume, 0) * 10) / 10;
}

/* ==================== M1: 数与数量（瞬时识数 / 等比例比大小 / 数量守恒） ==================== */
export interface M1Question {
  id: string;
  subMode: 'subitize' | 'compare' | 'conservation';
  cpa: CpaPhase;
  title: string;
  questionText: string;
  // subitize
  subitizeCount?: number;
  subitizeGroups?: number[];
  subitizeLayout?: 'row' | 'cluster' | 'split';
  numericOptions?: number[];
  // compare
  leftPieces?: PieceType[];
  rightPieces?: PieceType[];
  leftTotal?: number;
  rightTotal?: number;
  compareAnswer?: '>' | '=' | '<';
  // conservation
  topCount?: number;
  bottomCount?: number;
  topSpread?: 'tight' | 'wide';
  bottomSpread?: 'tight' | 'wide';
  conservationAnswer?: 'equal' | 'top' | 'bottom';
  explanation: string;
  parentPrompt: string;
  observeTip: string;
}

const COMPARE_BUNDLES: Record<StageId, PieceType[][]> = {
  S1: [
    ['cube_1u'],
    ['cyl_1u'],
    ['cube_1u', 'cube_1u'],
    ['bar_2u'],
    ['cube_1u', 'cube_1u', 'cube_1u'],
    ['bar_2u', 'cube_1u'],
    ['bar_2u', 'cyl_1u'],
  ],
  S2: [
    ['cube_1u', 'cube_1u'],
    ['bar_2u'],
    ['tri_half', 'tri_half'],
    ['cyl_1u', 'cyl_1u'],
    ['cube_1u', 'bar_2u'],
    ['cyl_1u', 'bar_2u'],
    ['bar_2u', 'bar_2u'],
    ['bar_2u', 'cube_1u', 'cube_1u'],
    ['cube_1u', 'cube_1u', 'cyl_1u'],
  ],
  S3: [
    ['bar_3u'],
    ['bar_2u', 'cube_1u'],
    ['cyl_2u', 'cyl_1u'],
    ['bar_2u', 'bar_2u'],
    ['bar_3u', 'tri_half', 'tri_half'],
    ['cyl_2u', 'bar_2u'],
    ['bar_3u', 'bar_2u'],
    ['bar_3u', 'cyl_2u'],
    ['bar_2u', 'bar_2u', 'cube_1u'],
    ['bar_3u', 'bar_3u'],
    ['bar_2u', 'bar_2u', 'bar_2u'],
  ],
  S4: [
    ['bar_3u', 'bar_2u'],
    ['bar_3u', 'cyl_2u'],
    ['bar_2u', 'bar_2u', 'tri_half', 'tri_half'],
    ['bar_3u', 'wedge_1u', 'tri_half'],
    ['bar_3u', 'bar_3u'],
    ['cyl_2u', 'cyl_2u', 'bar_2u'],
    ['bar_3u', 'bar_2u', 'cube_1u'],
    ['bar_3u', 'bar_3u', 'cube_1u'],
    ['bar_3u', 'bar_2u', 'bar_2u'],
    ['bar_3u', 'bar_3u', 'bar_2u'],
    ['bar_3u', 'bar_3u', 'cyl_2u'],
    ['bar_3u', 'bar_3u', 'bar_3u'],
    ['bar_3u', 'bar_2u', 'wedge_1u', 'tri_half'],
  ],
};

export function generateM1Question(stage: StageId, prevId?: string): M1Question {
  const roll = Math.random();
  const mode: M1Question['subMode'] =
    stage === 'S1'
      ? roll < 0.52
        ? 'subitize'
        : roll < 0.85
        ? 'compare'
        : 'conservation'
      : stage === 'S2'
      ? roll < 0.38
        ? 'subitize'
        : roll < 0.72
        ? 'compare'
        : 'conservation'
      : stage === 'S3'
      ? roll < 0.3
        ? 'subitize'
        : roll < 0.72
        ? 'compare'
        : 'conservation'
      : roll < 0.25
      ? 'subitize'
      : roll < 0.78
      ? 'compare'
      : 'conservation';

  if (mode === 'subitize') {
    const presets: Record<StageId, Array<{ count: number; groups: number[]; layout: 'row' | 'cluster' | 'split' }>> = {
      S1: [
        { count: 1, groups: [1], layout: 'cluster' },
        { count: 2, groups: [2], layout: 'row' },
        { count: 3, groups: [3], layout: 'cluster' },
        { count: 2, groups: [1, 1], layout: 'split' },
        { count: 3, groups: [2, 1], layout: 'cluster' },
      ],
      S2: [
        { count: 3, groups: [3], layout: 'cluster' },
        { count: 4, groups: [2, 2], layout: 'cluster' },
        { count: 4, groups: [3, 1], layout: 'split' },
        { count: 5, groups: [3, 2], layout: 'split' },
        { count: 5, groups: [4, 1], layout: 'cluster' },
      ],
      S3: [
        { count: 5, groups: [3, 2], layout: 'split' },
        { count: 6, groups: [3, 3], layout: 'split' },
        { count: 6, groups: [4, 2], layout: 'split' },
        { count: 7, groups: [4, 3], layout: 'split' },
        { count: 8, groups: [4, 4], layout: 'split' },
      ],
      S4: [
        { count: 7, groups: [5, 2], layout: 'split' },
        { count: 8, groups: [5, 3], layout: 'split' },
        { count: 9, groups: [5, 4], layout: 'split' },
        { count: 10, groups: [5, 5], layout: 'split' },
        { count: 9, groups: [4, 5], layout: 'split' },
      ],
    };
    const chosen = pickRandom(presets[stage]);
    const count = chosen.count;
    const pool = [count - 2, count - 1, count + 1, count + 2].filter((n) => n >= 1 && n <= 12 && n !== count);
    const numericOptions = shuffle([count, ...shuffle(pool).slice(0, 3)]).sort((a, b) => a - b);
    const id = `m1_sub_${stage}_${count}_${chosen.groups.join('-')}_${Math.random().toString(36).slice(2, 5)}`;
    if (id === prevId) return generateM1Question(stage);

    return {
      id,
      subMode: 'subitize',
      cpa: stage === 'S1' ? 'C' : 'P',
      title: '瞬时识数（Subitizing）',
      questionText: '不用手指逐个点数，眼睛看一眼：托盘里一共有几块 3cm 实木方块？',
      subitizeCount: count,
      subitizeGroups: chosen.groups,
      subitizeLayout: chosen.layout,
      numericOptions,
      explanation:
        chosen.groups.length > 1
          ? `把积木分组一眼看：左边 ${chosen.groups[0]} 块 + 右边 ${chosen.groups[1]} 块 = 一共 ${count} 块！`
          : `一共是 ${count} 块原木方块，看一眼就能记住它的样子！`,
      parentPrompt:
        stage === 'S1'
          ? '“不着急数数，先看一眼告诉妈妈有几块？如果开启 3 秒闪卡会更好玩哦！”'
          : '“试着把它们在脑海里分成两小群（比如先看 3 块再看 2 块），合起来一共是几块？”',
      observeTip: '观察孩子是否能“整体看群”直接报数，而非从第 1 块开始逐一点数。',
    };
  }

  if (mode === 'conservation') {
    const countPool = stage === 'S1' ? [2, 3] : stage === 'S2' ? [3, 4, 5] : stage === 'S3' ? [5, 6, 7] : [6, 7, 8];
    const base = pickRandom(countPool);
    const isActuallyEqual = Math.random() < 0.65;
    let topCount = base;
    let bottomCount = base;
    if (!isActuallyEqual) {
      if (Math.random() < 0.5) topCount = base + 1;
      else bottomCount = base + 1;
    }
    const topSpread: 'tight' | 'wide' = Math.random() < 0.5 ? 'tight' : 'wide';
    const bottomSpread: 'tight' | 'wide' = topSpread === 'tight' ? 'wide' : 'tight';
    const conservationAnswer: 'equal' | 'top' | 'bottom' =
      topCount === bottomCount ? 'equal' : topCount > bottomCount ? 'top' : 'bottom';

    const id = `m1_cons_${stage}_${topCount}_${bottomCount}_${topSpread}_${Math.random().toString(36).slice(2, 5)}`;
    if (id === prevId) return generateM1Question(stage);

    return {
      id,
      subMode: 'conservation',
      cpa: 'P',
      title: '皮亚杰数量守恒大考验',
      questionText: '仔细看上下两排 1 单位积木，有的排得紧、有的拉得宽——它们的总数一样多吗？',
      topCount,
      bottomCount,
      topSpread,
      bottomSpread,
      conservationAnswer,
      explanation:
        conservationAnswer === 'equal'
          ? `上排有 ${topCount} 块，下排也有 ${bottomCount} 块！虽然拉宽后看起来更长，但只要没有添减积木，总数始终守恒不变。`
          : `上排有 ${topCount} 块，下排有 ${bottomCount} 块，所以是${conservationAnswer === 'top' ? '上排' : '下排'}更多（不能只看排得长不长哦）！`,
      parentPrompt: '“别被队形的长短骗啦！摆得松散的这一排，真的比挤在一起的那一排数量更多吗？”',
      observeTip: '若孩子坚持“拉长的一排更多”，说明仍在皮亚杰前运算直观期，用实体积木上下一一对齐即可破除错觉。',
    };
  }

  // Proportional Compare mode (all strictly 3cm scale, max 3u piece, including cylinders!)
  const pool = COMPARE_BUNDLES[stage];
  const wantEqual = Math.random() < 0.4;
  let leftPieces: PieceType[] = pool[0];
  let rightPieces: PieceType[] = pool[1];

  for (let attempt = 0; attempt < 40; attempt++) {
    const a = pickRandom(pool);
    const b = pickRandom(pool);
    if (a.join(',') === b.join(',')) continue;
    const sumA = sumPieces(a);
    const sumB = sumPieces(b);
    if (wantEqual) {
      if (Math.abs(sumA - sumB) < 0.01) {
        leftPieces = a;
        rightPieces = b;
        break;
      }
    } else {
      const diff = Math.abs(sumA - sumB);
      const maxDiff = stage === 'S1' ? 2.5 : stage === 'S2' ? 2 : 2;
      if (diff >= 0.5 && diff <= maxDiff) {
        leftPieces = a;
        rightPieces = b;
        break;
      }
    }
  }

  const leftTotal = sumPieces(leftPieces);
  const rightTotal = sumPieces(rightPieces);
  const compareAnswer: '>' | '=' | '<' =
    Math.abs(leftTotal - rightTotal) < 0.01 ? '=' : leftTotal > rightTotal ? '>' : '<';
  const id = `m1_cmp_${stage}_${leftPieces.join('-')}_${rightPieces.join('-')}_${Math.random().toString(36).slice(2, 5)}`;
  if (id === prevId) return generateM1Question(stage);

  return {
    id,
    subMode: 'compare',
    cpa: stage === 'S4' ? 'A' : 'P',
    title: '等比例视觉量感比大小',
    questionText: '两侧积木已按 1 单位 = 3cm 严格等比例呈现，一眼判断哪一盘总单位数更大？',
    leftPieces,
    rightPieces,
    leftTotal,
    rightTotal,
    compareAnswer,
    explanation:
      compareAnswer === '='
        ? `左边合计 ${leftTotal} 单位，右边也是 ${rightTotal} 单位，不同形状（方块/长条/圆柱）也能拼出完全一样的总量！`
        : compareAnswer === '>'
        ? `左边 ${leftTotal} 单位 大于右边 ${rightTotal} 单位，多出 ${Math.round((leftTotal - rightTotal) * 10) / 10} 单位。`
        : `左边 ${leftTotal} 单位 小于右边 ${rightTotal} 单位，右边多出 ${Math.round((rightTotal - leftTotal) * 10) / 10} 单位。`,
    parentPrompt:
      compareAnswer === '='
        ? '“在脑海里把长条、圆柱和方块互相换一换，左右两盘是不是偷偷一样多？”'
        : '“把两边一样长的积木先抵消掉，一眼看看哪边多出来一块？”',
    observeTip: '观察孩子是否能利用等比例直觉和“等量抵消”判断，而非逐格慢数。',
  };
}

/* ==================== M2: 增减与运算（小兔子分篮子分解 + 抱抱羊小铺买单/找零） ==================== */
export interface M2Question {
  id: string;
  subMode: 'basket' | 'shop';
  cpa: CpaPhase;
  title: string;
  story: string;
  basketTotal?: number;
  targetWays?: number;
  shopItemName?: string;
  shopItemPrice?: number;
  paidPieces?: PieceType[];
  shopGoal?: 'pay_more' | 'change';
  shopAnswer?: PieceType;
  shopOptions?: PieceType[];
  explanation: string;
  parentPrompt: string;
  observeTip: string;
}

const SHOP_ITEMS = [
  { name: '原木小火车', emoji: '🚂' },
  { name: '松果小风车', emoji: '🎡' },
  { name: '彩虹铃铛', emoji: '🔔' },
  { name: '木质小陀螺', emoji: '🪀' },
  { name: '森林绘本', emoji: '📘' },
  { name: '小羊玩偶', emoji: '🐑' },
];

/** All single-piece shop answers strictly map to real 1u, 2u, 3u pieces (or 0.5u/1u/2u/3u) */
const SHOP_OPTION_POOL: PieceType[] = ['tri_half', 'cube_1u', 'bar_2u', 'bar_3u'];

function pickShopAnswer(val: number): PieceType {
  if (val <= 0.5) return 'tri_half';
  if (val === 1) return Math.random() < 0.3 ? 'cyl_1u' : 'cube_1u';
  if (val === 2) return Math.random() < 0.3 ? 'cyl_2u' : 'bar_2u';
  return 'bar_3u';
}

function buildShopOptions(answer: PieceType): PieceType[] {
  const ansVol = PIECE_DEFS[answer].volume;
  const basePool: PieceType[] =
    ansVol === 1
      ? ['tri_half', 'bar_2u', 'bar_3u']
      : ansVol === 2
      ? ['tri_half', 'cube_1u', 'bar_3u']
      : ansVol === 3
      ? ['tri_half', 'cube_1u', 'bar_2u']
      : ['cube_1u', 'bar_2u', 'bar_3u'];
  return shuffle([answer, ...basePool.slice(0, 3)]);
}

export function generateM2Question(stage: StageId, prevId?: string): M2Question {
  const useBasket = Math.random() < (stage === 'S1' || stage === 'S2' ? 0.56 : 0.44);

  if (useBasket) {
    const cfgByStage: Record<StageId, Array<{ total: number; targetWays: number }>> = {
      S1: [
        { total: 3, targetWays: 2 },
        { total: 4, targetWays: 2 },
      ],
      S2: [
        { total: 4, targetWays: 2 },
        { total: 5, targetWays: 3 },
      ],
      S3: [
        { total: 6, targetWays: 3 },
        { total: 7, targetWays: 3 },
        { total: 8, targetWays: 3 },
      ],
      S4: [
        { total: 9, targetWays: 4 },
        { total: 10, targetWays: 4 },
      ],
    };
    const cfg = pickRandom(cfgByStage[stage]);
    const id = `m2_basket_${stage}_${cfg.total}_${Math.random().toString(36).slice(2, 5)}`;
    if (id === prevId) return generateM2Question(stage);

    return {
      id,
      subMode: 'basket',
      cpa: stage === 'S1' || stage === 'S2' ? 'P' : 'A',
      title: `小兔子的积木篮 · ${cfg.total} 的分解探索`,
      story: `小兔子有 ${cfg.total} 块 1 单位原木方块，想把它们分到左、右两个小篮子里（每个篮子至少放 1 块）。移动木块，帮它找出 ${cfg.targetWays} 种不同的分法吧！`,
      basketTotal: cfg.total,
      targetWays: cfg.targetWays,
      explanation: `太棒了！无论怎么在两个篮子之间挪动，${cfg.total} 块积木的总数始终不变——这就是“部分 + 部分 = 整体”的数量分解核心！`,
      parentPrompt:
        stage === 'S1' || stage === 'S2'
          ? `“左篮有几块？右篮有几块？合起来还是 ${cfg.total} 块吗？不用背算式，再换一种分法试试！”`
          : `“如果左边多移过来 1 块，右边会少几块呢？看看你能不能有顺序地找出不同分法！”`,
      observeTip: '判断孩子是否明白“左加 1、右减 1，总数不变”的互补关系，这是凑十法与加减逆运算的根基。',
    };
  }

  // Shop checkout / change-making (strictly using max 3u wooden blocks!)
  const item = pickRandom(SHOP_ITEMS);
  if (stage === 'S1') {
    const price = pickRandom([3, 4]);
    const paidFirst: PieceType = price === 3 ? pickRandom(['cube_1u', 'bar_2u']) : pickRandom(['bar_2u', 'cyl_1u']);
    const paidPieces: PieceType[] =
      price === 4 && paidFirst === 'cyl_1u' ? ['bar_2u', 'cyl_1u'] : [paidFirst];
    const paidSum = sumPieces(paidPieces);
    const remain = price - paidSum;
    const answer = pickShopAnswer(remain);
    return {
      id: `m2_shop_s1_${price}_${paidSum}_${Math.random().toString(36).slice(2, 5)}`,
      subMode: 'shop',
      cpa: 'C',
      title: '抱抱羊小铺 · 添上刚刚好',
      story: `买「${item.emoji} ${item.name}」需要 ${price} 元木块，台上已经放了 ${paidSum} 元，再添上哪一块刚好够？`,
      shopItemName: `${item.emoji} ${item.name}`,
      shopItemPrice: price,
      paidPieces,
      shopGoal: 'pay_more',
      shopAnswer: answer,
      shopOptions: buildShopOptions(answer),
      explanation: `${paidSum} 块再添上 ${remain} 块（${PIECE_DEFS[answer].shortName}），刚好变成 ${price} 块！`,
      parentPrompt: `“已经有 ${paidSum} 块啦，我们接着往后数到 ${price}，还需要添几块？”`,
      observeTip: '观察孩子是否会从已有数量“接着数”，而非每次都要重新从 1 开始数。',
    };
  }

  if (stage === 'S2') {
    const price = pickRandom([4, 5]);
    const combos: PieceType[][] =
      price === 4
        ? [['bar_2u'], ['bar_2u', 'cube_1u'], ['cube_1u']]
        : [['bar_2u'], ['bar_2u', 'cube_1u'], ['bar_2u', 'bar_2u'], ['bar_2u', 'cyl_1u']];
    const paidPieces = pickRandom(combos);
    const paidSum = sumPieces(paidPieces);
    const remain = price - paidSum;
    const answer = pickShopAnswer(remain);
    return {
      id: `m2_shop_s2_${price}_${paidSum}_${Math.random().toString(36).slice(2, 5)}`,
      subMode: 'shop',
      cpa: 'P',
      title: `抱抱羊小铺 · 凑 ${price} 买单`,
      story: `选购「${item.emoji} ${item.name}」（标价 ${price} 元），收银台已经放了 ${paidSum} 元木块，还差哪一块凑齐？`,
      shopItemName: `${item.emoji} ${item.name}`,
      shopItemPrice: price,
      paidPieces,
      shopGoal: 'pay_more',
      shopAnswer: answer,
      shopOptions: buildShopOptions(answer),
      explanation: `${paidSum} + ${remain} = ${price}！补上「${PIECE_DEFS[answer].shortName}」刚好买单。`,
      parentPrompt: `“想想 ${price} 可以分成 ${paidSum} 和几呢？”`,
      observeTip: '观察孩子是否能迁移刚刚“分篮子”的分解经验来解决买单补数问题。',
    };
  }

  if (stage === 'S3') {
    const price = pickRandom([8, 10]);
    const combos: PieceType[][] =
      price === 10
        ? [
            ['bar_3u', 'bar_3u', 'cube_1u'], // 7 -> need 3
            ['bar_3u', 'bar_3u', 'bar_2u'], // 8 -> need 2
            ['bar_3u', 'bar_3u', 'cyl_2u'], // 8 -> need 2
            ['bar_3u', 'bar_3u', 'bar_3u'], // 9 -> need 1
            ['bar_3u', 'bar_2u', 'bar_2u'], // 7 -> need 3
          ]
        : [
            ['bar_3u', 'bar_2u'], // 5 -> need 3
            ['bar_3u', 'bar_3u'], // 6 -> need 2
            ['bar_3u', 'cyl_2u', 'cube_1u'], // 6 -> need 2
            ['bar_3u', 'bar_2u', 'bar_2u'], // 7 -> need 1
          ];
    const paidPieces = pickRandom(combos);
    const paidSum = sumPieces(paidPieces);
    const remain = price - paidSum;
    const answer = pickShopAnswer(remain);
    return {
      id: `m2_shop_s3_${price}_${paidSum}_${Math.random().toString(36).slice(2, 5)}`,
      subMode: 'shop',
      cpa: 'A',
      title: `抱抱羊小铺 · 凑 ${price} 好朋友`,
      story: `选购「${item.emoji} ${item.name}」（标价 ${price} 元），台上已有 ${paidSum} 元原木币，还差哪一块刚好凑够 ${price} 元？`,
      shopItemName: `${item.emoji} ${item.name}`,
      shopItemPrice: price,
      paidPieces,
      shopGoal: 'pay_more',
      shopAnswer: answer,
      shopOptions: buildShopOptions(answer),
      explanation: `已付 ${paidSum} 元，${paidSum} + ${remain} = ${price}，选「${PIECE_DEFS[answer].shortName}」刚好结账！`,
      parentPrompt: `“先合起来看台上已有几元，再想 ${paidSum} 和谁是凑 ${price} 的好朋友？”`,
      observeTip: '能脱口说出 10 的补数（如见 7 想 3、见 8 想 2）是幼小衔接运算提速的关键。',
    };
  }

  // S4: 10 元找零（用 3u+3u+2u+2u 凑 10 元实木币，找零 1/2/3 元）或 12 元进阶结账
  const isChange = Math.random() < 0.62;
  if (isChange) {
    const price = pickRandom([7, 8, 9]);
    const change = 10 - price;
    const answer = pickShopAnswer(change);
    return {
      id: `m2_change_s4_${price}_${Math.random().toString(36).slice(2, 5)}`,
      subMode: 'shop',
      cpa: 'A',
      title: '抱抱羊小铺 · 10 元找零小掌柜',
      story: `客人买走标价 ${price} 元的「${item.emoji} ${item.name}」，付给你 10 元原木币（3 单位 + 3 单位 + 2 单位 + 2 单位）。小掌柜要找回哪一块？`,
      shopItemName: `${item.emoji} ${item.name}`,
      shopItemPrice: price,
      paidPieces: ['bar_3u', 'bar_3u', 'bar_2u', 'bar_2u'],
      shopGoal: 'change',
      shopAnswer: answer,
      shopOptions: buildShopOptions(answer),
      explanation: `实付 10 元 − 商品 ${price} 元 = 找零 ${change} 元（因为 ${price} + ${change} = 10），找回「${PIECE_DEFS[answer].shortName}」！`,
      parentPrompt: `“收了 10 元，扣掉 ${price} 元还多收了几元？想想用‘想加算减’怎么更快！”`,
      observeTip: '观察孩子是否能利用“想加算减”逆向思维算出找零，而不必扳着手指倒数。',
    };
  }

  const combos12: PieceType[][] = [
    ['bar_3u', 'bar_3u', 'bar_3u'], // 9 -> need 3
    ['bar_3u', 'bar_3u', 'bar_2u', 'bar_2u'], // 10 -> need 2
    ['bar_3u', 'bar_3u', 'bar_3u', 'bar_2u'], // 11 -> need 1
    ['bar_3u', 'bar_3u', 'cyl_2u', 'cube_1u'], // 9 -> need 3
  ];
  const paidPieces = pickRandom(combos12);
  const paidSum = sumPieces(paidPieces);
  const remain = 12 - paidSum;
  const answer = pickShopAnswer(remain);
  return {
    id: `m2_shop_s4_12_${paidSum}_${Math.random().toString(36).slice(2, 5)}`,
    subMode: 'shop',
    cpa: 'A',
    title: '抱抱羊小铺 · 12 元进阶结账',
    story: `大礼盒「${item.emoji} ${item.name}」标价 12 元，收银台已放 ${paidSum} 元原木币，再补哪一块刚好付齐？`,
    shopItemName: `${item.emoji} ${item.name}`,
    shopItemPrice: 12,
    paidPieces,
    shopGoal: 'pay_more',
    shopAnswer: answer,
    shopOptions: buildShopOptions(answer),
    explanation: `已付 ${paidSum} 元，可以先凑到 10 再加 2：${paidSum} + ${remain} = 12 元！`,
    parentPrompt: `“从 ${paidSum} 到 10 差几？从 10 到 12 又多 2，合起来一共差几元？”`,
    observeTip: '观察孩子是否会以 10 为桥梁拆解计算，而不靠死记硬背。',
  };
}

/* ==================== M3: 空间与位置（网格方位寻宝 + 多角度立体三视图/遮挡计数） ==================== */
export interface GridAnchor {
  row: number;
  col: number;
  icon: 'sheep' | 'wood' | 'star';
  label: string;
}

export type TowerViewKind = 'count' | 'topview' | 'frontview' | 'leftview' | 'rightview';

export interface M3Question {
  id: string;
  subMode: 'grid' | 'tower3d';
  cpa: CpaPhase;
  title: string;
  instruction: string;
  // grid mode (3x3)
  anchors?: GridAnchor[];
  targetRow?: number;
  targetCol?: number;
  // tower3d mode (heights[row][col]: row 0 = BACK, row R-1 = FRONT coral-red edge; col 0 = LEFT, col C-1 = RIGHT)
  heights?: number[][];
  towerAsk?: TowerViewKind;
  totalCubes?: number;
  countOptions?: number[];
  /** Top-view 2D presence grids (R x C, bottom edge = FRONT coral-red edge) */
  topViewOptions?: boolean[][][];
  topViewAnswerIdx?: number;
  /** Elevation silhouettes for front/left/right view: array of column heights from observer's left -> right */
  elevationOptions?: number[][];
  elevationAnswerIdx?: number;
  elevationMaxH?: number;
  /** Which side of the elevation baseline touches the coral-red Front edge ('bottom' | 'right' | 'left') */
  elevationFrontMarker?: 'bottom' | 'right' | 'left';
  explanation: string;
  parentPrompt: string;
  observeTip: string;
}

/** Exact orthographic column-height profiles matching right-handed 3D cameras */
export function computeFrontProfile(heights: number[][]): number[] {
  const cols = heights[0].length;
  const profile: number[] = [];
  for (let c = 0; c < cols; c++) {
    let maxH = 0;
    for (let r = 0; r < heights.length; r++) {
      if (heights[r][c] > maxH) maxH = heights[r][c];
    }
    profile.push(maxH);
  }
  return profile;
}

/** Standing on LEFT (-x) looking +x: observer's LEFT is BACK (row 0), observer's RIGHT is FRONT (row R-1, coral-red) */
export function computeLeftProfile(heights: number[][]): number[] {
  return heights.map((row) => Math.max(...row));
}

/** Standing on RIGHT (+x) looking -x: observer's LEFT is FRONT (row R-1, coral-red), observer's RIGHT is BACK (row 0) */
export function computeRightProfile(heights: number[][]): number[] {
  return [...heights].reverse().map((row) => Math.max(...row));
}

function buildUniqueElevationOptions(correct: number[], maxH: number): { options: number[][]; answerIdx: number } {
  const correctKey = correct.join(',');
  const candidates = new Map<string, number[]>();

  const tryAdd = (arr: number[]) => {
    const clamped = arr.map((v) => Math.max(0, Math.min(maxH, v)));
    if (clamped.every((v) => v === 0)) return;
    const key = clamped.join(',');
    if (key !== correctKey && !candidates.has(key)) {
      candidates.set(key, clamped);
    }
  };

  // 1. Reversed mirror (most common spatial confusion!)
  tryAdd([...correct].reverse());

  // 2. Single-column height +/- 1 variations
  for (let i = 0; i < correct.length; i++) {
    const plus = [...correct];
    plus[i] = Math.min(maxH, plus[i] + 1);
    tryAdd(plus);

    const minus = [...correct];
    minus[i] = Math.max(0, minus[i] - 1);
    tryAdd(minus);
  }

  // 3. Flattened / uniform fallback
  const maxVal = Math.max(...correct);
  tryAdd(correct.map(() => maxVal));
  tryAdd(correct.map((_, idx) => (idx === 0 ? maxVal : Math.max(1, maxVal - 1))));
  tryAdd(correct.map((_, idx) => (idx === correct.length - 1 ? maxVal : Math.max(1, maxVal - 1))));

  const distractors = shuffle(Array.from(candidates.values())).slice(0, 3);
  const options = shuffle([correct, ...distractors]);
  const answerIdx = options.findIndex((o) => o.join(',') === correctKey);
  return { options, answerIdx };
}

function buildUniqueTopViewOptions(correctGrid: boolean[][]): { options: boolean[][][]; answerIdx: number } {
  const rows = correctGrid.length;
  const cols = correctGrid[0].length;
  const correctKey = JSON.stringify(correctGrid);
  const pool = new Map<string, boolean[][]>();

  const addIfNew = (g: boolean[][]) => {
    if (g.every((row) => row.every((c) => !c))) return;
    const key = JSON.stringify(g);
    if (key !== correctKey && !pool.has(key)) {
      pool.set(key, g);
    }
  };

  // Horizontal mirror, vertical mirror, 180 rotate (classic spatial distractors!)
  addIfNew(correctGrid.map((r) => [...r].reverse()));
  addIfNew([...correctGrid].reverse().map((r) => [...r]));
  addIfNew([...correctGrid].reverse().map((r) => [...r].reverse()));

  // Rotate 90 deg if square
  if (rows === cols) {
    const rot90: boolean[][] = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => correctGrid[rows - 1 - c][r]),
    );
    const rot270: boolean[][] = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => correctGrid[c][cols - 1 - r]),
    );
    addIfNew(rot90);
    addIfNew(rot270);
  }

  // Flip single cells
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const clone = correctGrid.map((row) => [...row]);
      clone[r][c] = !clone[r][c];
      addIfNew(clone);
    }
  }

  const distractors = shuffle(Array.from(pool.values())).slice(0, 3);
  const options = shuffle([correctGrid, ...distractors]);
  const answerIdx = options.findIndex((g) => JSON.stringify(g) === correctKey);
  return { options, answerIdx };
}

export function generateM3Question(stage: StageId, prevId?: string): M3Question {
  const useTower =
    stage === 'S1'
      ? false
      : stage === 'S2'
      ? Math.random() < 0.35
      : stage === 'S3'
      ? Math.random() < 0.62
      : Math.random() < 0.78;

  if (!useTower) {
    interface GridScenario {
      stage: StageId[];
      title: string;
      instruction: string;
      anchors: GridAnchor[];
      targetRow: number;
      targetCol: number;
      explanation: string;
      parentPrompt: string;
      observeTip: string;
    }

    const scenarios: GridScenario[] = [
      {
        stage: ['S1', 'S2'],
        title: '上下方位寻宝',
        instruction: '点一点：把原木积木放到 🐑 小羊「正上面」的格子里！',
        anchors: [{ row: 1, col: 1, icon: 'sheep', label: '小羊' }],
        targetRow: 0,
        targetCol: 1,
        explanation: '小羊在第 2 排中间，它正上面紧挨着的格子就是第 1 排中间！',
        parentPrompt: '“先用小手指着小羊，再往头顶上面走一格，是哪一个空位？”',
        observeTip: '不依赖大人手指提示，孩子能听懂“正上面”并准确点击相邻格。',
      },
      {
        stage: ['S1', 'S2'],
        title: '上下方位寻宝',
        instruction: '点一点：把原木积木放到 🐑 小羊「正下面」的格子里！',
        anchors: [{ row: 1, col: 1, icon: 'sheep', label: '小羊' }],
        targetRow: 2,
        targetCol: 1,
        explanation: '小羊脚底下紧挨着的正下方格子在第 3 排中间。',
        parentPrompt: '“小羊站在这里，它的脚下面那一格在哪里？”',
        observeTip: '能稳定区分“上面”和“下面”两个垂直方向。',
      },
      {
        stage: ['S1', 'S2'],
        title: '夹在中间的位置',
        instruction: '点一点：把原木积木放到 🐑 小羊和 🧱 木块的「正中间」！',
        anchors: [
          { row: 1, col: 0, icon: 'sheep', label: '小羊' },
          { row: 1, col: 2, icon: 'wood', label: '木块' },
        ],
        targetRow: 1,
        targetCol: 1,
        explanation: '左边是小羊，右边是木块，夹在它们正中间的格子就是中心格！',
        parentPrompt: '“左边一位朋友，右边一位朋友，谁坐在它们两个的中间？”',
        observeTip: '理解“中间/之间”需要同时参照两个边界物体。',
      },
      {
        stage: ['S2', 'S3'],
        title: '左右紧挨定位',
        instruction: '点一点：把积木放到 🐑 小羊「右边紧挨着」的格子里！',
        anchors: [{ row: 1, col: 1, icon: 'sheep', label: '小羊' }],
        targetRow: 1,
        targetCol: 2,
        explanation: '面向屏幕时，右手方向就是右边，紧挨小羊的右侧是第 2 排第 3 格。',
        parentPrompt: '“举起你拿勺子的右手（或确认右边），顺着小羊往右移一格！”',
        observeTip: '注意：左右方位较晚成熟，若混淆属正常现象，多结合身体右手动作辅助即可。',
      },
      {
        stage: ['S2', 'S3'],
        title: '左右紧挨定位',
        instruction: '点一点：把积木放到 🐑 小羊「左边紧挨着」的格子里！',
        anchors: [{ row: 1, col: 1, icon: 'sheep', label: '小羊' }],
        targetRow: 1,
        targetCol: 0,
        explanation: '紧挨小羊左侧的是第 2 排第 1 格。',
        parentPrompt: '“先伸出左手，看看小羊左边紧挨着的是哪一个空格？”',
        observeTip: '观察孩子是否能区分“左边”与“右边”而不再反复试错。',
      },
      {
        stage: ['S2', 'S3'],
        title: '上下夹心位置',
        instruction: '点一点：把积木放到 🐑 小羊和 ⭐ 星星「竖排的正中间」！',
        anchors: [
          { row: 0, col: 1, icon: 'sheep', label: '小羊' },
          { row: 2, col: 1, icon: 'star', label: '星星' },
        ],
        targetRow: 1,
        targetCol: 1,
        explanation: '上面是小羊，下面是星星，夹在它们竖排中间的就是正中心格子。',
        parentPrompt: '“小羊在最上面，星星在最下面，谁夹在它们中间？”',
        observeTip: '能在纵向（竖排）关系中同样识别“中间”概念。',
      },
      {
        stage: ['S3', 'S4'],
        title: '两步空间路径导航',
        instruction: '从 🐑 小羊出发：先往「上」走 1 格，再往「右」走 1 格，点出终点！',
        anchors: [{ row: 2, col: 0, icon: 'sheep', label: '起点小羊' }],
        targetRow: 1,
        targetCol: 1,
        explanation: '起点在左下角，往上走 1 格到左中，再往右走 1 格就到达正中心！',
        parentPrompt: '“用手指当小脚丫，按顺序先往上跳一步停住，再往右跳一步！”',
        observeTip: '考察两步空间位移指令的执行能力，是早期编程与坐标系思维雏形。',
      },
      {
        stage: ['S3', 'S4'],
        title: '对角线方位定位',
        instruction: '点一点：找出 🐑 小羊「左上方」斜角紧挨着的格子！',
        anchors: [{ row: 1, col: 1, icon: 'sheep', label: '小羊' }],
        targetRow: 0,
        targetCol: 0,
        explanation: '既在上面、又在左边的斜对角格子，就是左上角第 1 排第 1 格。',
        parentPrompt: '“把‘左上方’拆成两句话：先往上走一格，再往左走一格！”',
        observeTip: '能将复合方位词（左上/右下）分解为两个基础方向组合。',
      },
      {
        stage: ['S4'],
        title: '双条件网格坐标定位',
        instruction: '同时满足两个条件：在 🐑 小羊的「正右边」，且在 ⭐ 星星的「正下方」！',
        anchors: [
          { row: 2, col: 1, icon: 'sheep', label: '小羊' },
          { row: 1, col: 2, icon: 'star', label: '星星' },
        ],
        targetRow: 2,
        targetCol: 2,
        explanation: '小羊正右边只有右下角 1 格，同时它也刚好在星星正下方，两条件交点唯一！',
        parentPrompt: '“先找出小羊右边是哪一格，再检查它是不是刚好在星星正下面？”',
        observeTip: '能同时满足行列双坐标约束，具备二维坐标交叉定位能力。',
      },
      {
        stage: ['S4'],
        title: '三步空间路径导航',
        instruction: '从 🐑 小羊出发：先往「右」走 2 格，再往「下」走 1 格，终点在哪？',
        anchors: [{ row: 0, col: 0, icon: 'sheep', label: '起点小羊' }],
        targetRow: 1,
        targetCol: 2,
        explanation: '左上角往右 2 格到达右上角，再往下 1 格就是第 2 排最右侧！',
        parentPrompt: '“先不急着点，闭眼在脑子里走一遍：右、右、下，落在哪一排哪一列？”',
        observeTip: '能在脑海里完成多步心理位移（Mental Navigation）而不依赖手指比划。',
      },
    ];

    const matched = scenarios.filter((s) => s.stage.includes(stage));
    const chosen = pickRandom(matched);
    const id = `m3_grid_${stage}_${chosen.targetRow}_${chosen.targetCol}_${Math.random().toString(36).slice(2, 5)}`;
    if (id === prevId && matched.length > 1) return generateM3Question(stage);

    return {
      id,
      subMode: 'grid',
      cpa: stage === 'S1' ? 'C' : 'P',
      title: chosen.title,
      instruction: chosen.instruction,
      anchors: chosen.anchors,
      targetRow: chosen.targetRow,
      targetCol: chosen.targetCol,
      explanation: chosen.explanation,
      parentPrompt: chosen.parentPrompt,
      observeTip: chosen.observeTip,
    };
  }

  // ==================== Multi-Angle 3-View & Hidden-Cube Tower Challenges ====================
  // heights[row][col]: row 0 = BACK, row R-1 = FRONT (coral-red edge); col 0 = LEFT, col C-1 = RIGHT
  const towerPresets: Array<{
    stage: StageId[];
    heights: number[][];
    ask: TowerViewKind;
    hint: string;
  }> = [
    // --- Count with hidden base cubes (S2–S4) ---
    {
      stage: ['S2', 'S3'],
      heights: [
        [2, 1],
        [1, 0],
      ],
      ask: 'count',
      hint: '后排左侧叠了 2 层（藏着底部 1 块），其余两处各 1 块，共 4 块！',
    },
    {
      stage: ['S2', 'S3'],
      heights: [
        [2, 0],
        [1, 1],
      ],
      ask: 'count',
      hint: '后面高柱有 2 块，前面并排有 2 块，合起来共 4 块！',
    },
    {
      stage: ['S3', 'S4'],
      heights: [
        [3, 1],
        [1, 1],
      ],
      ask: 'count',
      hint: '最高柱子有 3 块（底层 2 块被部分遮挡），加上另外 3 块单层底座，共 6 块！',
    },
    {
      stage: ['S4'],
      heights: [
        [3, 2],
        [2, 1],
      ],
      ask: 'count',
      hint: '分层数最清晰：第一层铺满 4 块 + 第二层 3 块 + 顶层 1 块 = 共 8 块！',
    },

    // --- Top view (Bird overhead, aligned with Coral-Red Front edge at bottom) ---
    {
      stage: ['S2', 'S3'],
      heights: [
        [2, 1],
        [1, 0],
      ],
      ask: 'topview',
      hint: '对照珊瑚红前缘：小鸟面向前缘从正上方往下看，只有前排右侧是空地！',
    },
    {
      stage: ['S2', 'S3'],
      heights: [
        [1, 2],
        [0, 1],
      ],
      ask: 'topview',
      hint: '对照珊瑚红前缘：前排左侧空着，其余 3 个格子都有积木覆盖！',
    },
    {
      stage: ['S3', 'S4'],
      heights: [
        [2, 0, 1],
        [1, 2, 0],
      ],
      ask: 'topview',
      hint: '看清底部珊瑚红前缘：后排中间空着、前排最右侧空着，形成错落 4 格轮廓！',
    },
    {
      stage: ['S4'],
      heights: [
        [0, 2, 1],
        [2, 1, 0],
      ],
      ask: 'topview',
      hint: '后排最左侧和前排最右侧是空的，答题后点开 3D「小鸟俯视」即可一眼核对！',
    },

    // --- Front view (Sheep standing in front of Coral-Red Front edge, looking back) ---
    {
      stage: ['S3', 'S4'],
      heights: [
        [2, 1],
        [1, 0],
      ],
      ask: 'frontview',
      hint: '小羊站在珊瑚红前缘正前方平视：左列最高 2 层，右列最高 1 层！',
    },
    {
      stage: ['S3', 'S4'],
      heights: [
        [1, 3],
        [2, 1],
      ],
      ask: 'frontview',
      hint: '从正前方平视看每列最高处：左列最高 2 层，右列后排高达 3 层，呈现「左 2 右 3」！',
    },
    {
      stage: ['S3', 'S4'],
      heights: [
        [2, 0, 1],
        [1, 1, 3],
      ],
      ask: 'frontview',
      hint: '从正前方看三列最高高度：左列 2 层、中间 1 层、右列 3 层！',
    },
    {
      stage: ['S4'],
      heights: [
        [3, 2, 0],
        [1, 0, 2],
      ],
      ask: 'frontview',
      hint: '别漏掉被遮挡的后排高柱：左列最高 3 层、中列 2 层、右列 2 层！',
    },

    // --- Left view (Sheep standing on the LEFT side looking right; Back on left -> Front coral edge on right) ---
    {
      stage: ['S3', 'S4'],
      heights: [
        [2, 1],
        [1, 0],
      ],
      ask: 'leftview',
      hint: '小羊站在左侧往右平视：左手边是后排（最高 2 层），右手边靠近珊瑚红前缘是前排（最高 1 层）！',
    },
    {
      stage: ['S3', 'S4'],
      heights: [
        [1, 1],
        [3, 2],
      ],
      ask: 'leftview',
      hint: '从左侧平视：左手边后排最高 1 层，右手边珊瑚红前缘那排高达 3 层！',
    },
    {
      stage: ['S4'],
      heights: [
        [2, 3],
        [1, 2],
      ],
      ask: 'leftview',
      hint: '从左侧看两排的最高峰：后排（左）最高达 3 层，前排（右·前缘）最高达 2 层！',
    },

    // --- Right view (Sheep standing on the RIGHT side looking left; Front coral edge on left -> Back on right) ---
    {
      stage: ['S3', 'S4'],
      heights: [
        [2, 1],
        [1, 0],
      ],
      ask: 'rightview',
      hint: '小羊站在右侧往左平视：左手边靠近珊瑚红前缘是前排（最高 1 层），右手边是后排（最高 2 层）！',
    },
    {
      stage: ['S4'],
      heights: [
        [3, 1],
        [1, 2],
      ],
      ask: 'rightview',
      hint: '从右侧平视：左手边前排（前缘）最高 2 层，右手边后排最高达 3 层！',
    },
    {
      stage: ['S4'],
      heights: [
        [1, 0],
        [2, 3],
      ],
      ask: 'rightview',
      hint: '从右侧平视：左手边靠近珊瑚红前缘的前排高达 3 层，右手边后排只有 1 层！',
    },
  ];

  const matched = towerPresets.filter((t) => t.stage.includes(stage));
  const chosen = pickRandom(matched);
  const totalCubes = chosen.heights.flat().reduce((a, b) => a + b, 0);
  const maxH = Math.max(2, ...chosen.heights.flat());
  const id = `m3_tower_${stage}_${chosen.ask}_${chosen.heights.flat().join('')}_${Math.random().toString(36).slice(2, 5)}`;
  if (id === prevId && matched.length > 1) return generateM3Question(stage);

  if (chosen.ask === 'count') {
    const distractors = [totalCubes - 2, totalCubes - 1, totalCubes + 1, totalCubes + 2].filter(
      (n) => n >= 2 && n !== totalCubes,
    );
    return {
      id,
      subMode: 'tower3d',
      cpa: 'P',
      title: '立体搭塔 · 遮挡方块计数',
      instruction: '这座立体积木塔一共用了几块 3cm 正方体？（提示：上层方块下面一定藏着支撑底座！）',
      heights: chosen.heights,
      towerAsk: 'count',
      totalCubes,
      countOptions: shuffle([totalCubes, ...shuffle(distractors).slice(0, 3)]).sort((a, b) => a - b),
      explanation: chosen.hint,
      parentPrompt: '“一层一层来数最不会漏：先数贴地第一层铺了几块，再数第二层、第三层！答完还能转动 3D 检查哦。”',
      observeTip: '关键看孩子是否意识到“高处方块不会悬空，下面藏着看不见的支撑块”。',
    };
  }

  if (chosen.ask === 'topview') {
    const correctGrid: boolean[][] = chosen.heights.map((row) => row.map((h) => h > 0));
    const { options, answerIdx } = buildUniqueTopViewOptions(correctGrid);
    return {
      id,
      subMode: 'tower3d',
      cpa: stage === 'S2' ? 'P' : 'A',
      title: '立体三视图 · 🐦 小鸟正上方俯视',
      instruction: '小鸟面向「珊瑚红前缘」飞到积木塔正上方往下看（俯视图），看到的占地轮廓是哪一张？',
      heights: chosen.heights,
      towerAsk: 'topview',
      totalCubes,
      topViewOptions: options,
      topViewAnswerIdx: answerIdx,
      explanation: chosen.hint,
      parentPrompt: '“先对齐选项底部的珊瑚红前缘边！不管柱子叠几层，从头顶往下看都只占 1 格，先找哪个位置是空的。”',
      observeTip: '消除 90° 偏移歧义后，考察三维实体到二维俯视平面的精准投影转化。',
    };
  }

  if (chosen.ask === 'frontview') {
    const profile = computeFrontProfile(chosen.heights);
    const { options, answerIdx } = buildUniqueElevationOptions(profile, maxH);
    return {
      id,
      subMode: 'tower3d',
      cpa: 'A',
      title: '立体三视图 · 🐑 小羊正前方平视',
      instruction: '小羊站在「珊瑚红前缘」正前方平视积木塔（正视图），看到的剪影轮廓是哪一张？',
      heights: chosen.heights,
      towerAsk: 'frontview',
      totalCubes,
      elevationOptions: options,
      elevationAnswerIdx: answerIdx,
      elevationMaxH: maxH,
      elevationFrontMarker: 'bottom',
      explanation: chosen.hint,
      parentPrompt: '“顺着小羊的箭头从正面平视过去：左边这一列最高有几层？右边这一列最高有几层？”',
      observeTip: '理解正视图只保留“每一列能看到的最高高度”，前后重叠的矮块会被挡住。',
    };
  }

  if (chosen.ask === 'leftview') {
    const profile = computeLeftProfile(chosen.heights);
    const { options, answerIdx } = buildUniqueElevationOptions(profile, maxH);
    return {
      id,
      subMode: 'tower3d',
      cpa: 'A',
      title: '立体三视图 · 🐑 小羊左侧平视',
      instruction: '小羊走到积木塔「左边」顺着箭头往右平视（左侧视图，注意右端为珊瑚红前缘），看到的是哪一张？',
      heights: chosen.heights,
      towerAsk: 'leftview',
      totalCubes,
      elevationOptions: options,
      elevationAnswerIdx: answerIdx,
      elevationMaxH: maxH,
      elevationFrontMarker: 'right',
      explanation: chosen.hint,
      parentPrompt: '“把自己想象成站在左边的小羊：你的左手边是后排、右手边是珊瑚红前缘那一排！”',
      observeTip: '考察非正面侧视角的心理旋转（Mental Rotation），答完务必让孩子体验 3D 一键切左侧视角核对！',
    };
  }

  // rightview
  const profile = computeRightProfile(chosen.heights);
  const { options, answerIdx } = buildUniqueElevationOptions(profile, maxH);
  return {
    id,
    subMode: 'tower3d',
    cpa: 'A',
    title: '立体三视图 · 🐑 小羊右侧平视',
    instruction: '小羊走到积木塔「右边」顺着箭头往左平视（右侧视图，注意左端为珊瑚红前缘），看到的是哪一张？',
    heights: chosen.heights,
    towerAsk: 'rightview',
    totalCubes,
    elevationOptions: options,
    elevationAnswerIdx: answerIdx,
    elevationMaxH: maxH,
    elevationFrontMarker: 'left',
    explanation: chosen.hint,
    parentPrompt: '“想象自己站在右边朝左看：左手边紧挨珊瑚红前缘，右手边是后排！答完用 3D 旋转验证。”',
    observeTip: '左右侧视图是空间想象的黄金试金石，通过 3D 旋转核对能迅速突破镜像混淆。',
  };
}

/* ==================== M4: 几何与结构（立体几何拆解实验 + 公平分蛋糕分数） ==================== */
export interface M4Question {
  id: string;
  subMode: 'decomp' | 'cake';
  cpa: CpaPhase;
  title: string;
  story: string;
  decompDiagram?:
    | 'tri_to_cube'
    | 'two_cubes_bar'
    | 'big_cube_8'
    | 'big_cube_missing'
    | 'flat4_to_tri'
    | 'bar3_split';
  decompMissingCount?: number;
  decompOptions?: Array<{ id: string; label: string; subLabel: string; piece?: PieceType }>;
  decompAnswerId?: string;
  cakeTotalU?: number;
  friendsCount?: number;
  fractionLabel?: string;
  cakeAnswer?: PieceType;
  cakeOptions?: PieceType[];
  explanation: string;
  parentPrompt: string;
  observeTip: string;
}

export function generateM4Question(stage: StageId, prevId?: string): M4Question {
  const useDecomp = Math.random() < 0.56;

  if (useDecomp) {
    interface DecompItem {
      stage: StageId[];
      cpa: CpaPhase;
      title: string;
      story: string;
      diagram: M4Question['decompDiagram'];
      missingCount?: number;
      options: Array<{ id: string; label: string; subLabel: string; piece?: PieceType }>;
      answerId: string;
      explanation: string;
      parentPrompt: string;
      observeTip: string;
    }

    const items: DecompItem[] = [
      {
        stage: ['S1', 'S2'],
        cpa: 'C',
        title: '立体实验 1 · 两个方块变长条',
        story: '把 2 块 1 单位方块（各 3cm）紧挨着并排拼在一起，合起来会变成哪一块积木？',
        diagram: 'two_cubes_bar',
        options: [
          { id: 'bar_2u', label: '2 单位长条', subLabel: '2 个单位长（6cm）', piece: 'bar_2u' },
          { id: 'cube_1u', label: '1 单位方块', subLabel: '1 个单位（3cm）', piece: 'cube_1u' },
          { id: 'tri_half', label: '半单位三角', subLabel: '半个单位斜切块', piece: 'tri_half' },
          { id: 'cyl_1u', label: '1 单位圆柱', subLabel: '1 个单位圆滚滚', piece: 'cyl_1u' },
        ],
        answerId: 'bar_2u',
        explanation: '2 块 1 单位方块并排合体，正好严丝合缝变成一根 2 单位长条（6cm）！',
        parentPrompt: '“用实体积木亲手拼一拼，再拿一根 2 单位长条靠上去比比看，是不是一样长？”',
        observeTip: '理解方块与长条之间的倍数结构关系。',
      },
      {
        stage: ['S1', 'S2', 'S3'],
        cpa: 'C',
        title: '立体实验 2 · 神奇的方块拆解',
        story: '把 1 块完整的 1 单位方块沿对角斜着切开，会得到 2 个一模一样的什么积木？',
        diagram: 'tri_to_cube',
        options: [
          { id: 'tri_2', label: '2 块半单位三角', subLabel: '每块占半个单位', piece: 'tri_half' },
          { id: 'bar_2', label: '2 根 2 单位长条', subLabel: '每块占 2 个单位', piece: 'bar_2u' },
          { id: 'cyl_1', label: '2 个 1 单位圆柱', subLabel: '曲面圆柱', piece: 'cyl_1u' },
          { id: 'cube_1', label: '2 块 1 单位方块', subLabel: '每块占 1 个单位', piece: 'cube_1u' },
        ],
        answerId: 'tri_2',
        explanation: '立方体沿对角平面切开，正好得到 2 个全等的对角三角柱；把它们的斜面对在一起，又能变回完整立方体！',
        parentPrompt: '“看看这两块斜斜的木块，它们两个完全一样吗？转一转靠在一起能变回正方体吗？”',
        observeTip: '不要在低龄背诵几何定义，重点看孩子能否直观认出“两个等大三角柱合起来=1个立方体”。',
      },
      {
        stage: ['S3', 'S4'],
        cpa: 'P',
        title: '立体实验 3 · 2×2×2 大立方体',
        story: '想用 3cm 小正方体搭一个「长 2 块、宽 2 块、高 2 层」的实心大立方体，一共需要几颗小正方体？',
        diagram: 'big_cube_8',
        options: [
          { id: '4', label: '4 颗小正方体', subLabel: '只够铺 1 层' },
          { id: '6', label: '6 颗小正方体', subLabel: '顶层还缺 2 颗' },
          { id: '8', label: '8 颗小正方体', subLabel: '下层 4 + 上层 4' },
          { id: '9', label: '9 颗小正方体', subLabel: '会多出 1 颗' },
        ],
        answerId: '8',
        explanation: '底层 2×2 = 4 颗，上面再叠同样一层的 4 颗，4 + 4 = 8 颗小正方体组成一个完美的 2×2×2 大立方体！',
        parentPrompt: '“先数最底下这一层铺了几颗？上面一模一样的一层又要几颗？合起来呢？”',
        observeTip: '理解三维分层结构（每层 4 颗 × 2 层 = 8 颗），这是后续体积直觉的黄金启蒙。',
      },
      {
        stage: ['S3', 'S4'],
        cpa: 'P',
        title: '几何等积替换 · 三角柱铺满 2 单位',
        story: '2 个对角三角柱可以拼成 1 颗 1 单位方块。那么要严丝合缝拼出一根 2 单位长方体，需要几个对角三角柱？',
        diagram: 'flat4_to_tri',
        options: [
          { id: '2', label: '2 个三角柱', subLabel: '拼成 1 单位' },
          { id: '3', label: '3 个三角柱', subLabel: '拼成 1.5 单位' },
          { id: '4', label: '4 个三角柱', subLabel: '拼成 2 单位' },
          { id: '6', label: '6 个三角柱', subLabel: '拼成 3 单位' },
        ],
        answerId: '4',
        explanation: '1 根 2 单位长条 = 2 颗 1 单位方块，每颗方块又能拆成 2 个三角柱，所以一共需要 4 个！',
        parentPrompt: '“先想 2 单位长条里藏着几颗 1 单位方块，再把每颗方块对半切开！”',
        observeTip: '体会“改变组成零件的形状，总面积与总体积依然守恒相等”。',
      },
      {
        stage: ['S4'],
        cpa: 'A',
        title: '立体实验 4 · 大立方体补缺',
        story: '一个完整的 2×2×2 大立方体（共 8 颗）被小羊拿走了顶层的 2 颗，现在还剩下几颗小正方体？',
        diagram: 'big_cube_missing',
        missingCount: 2,
        options: [
          { id: '4', label: '还剩 4 颗', subLabel: '只剩底层' },
          { id: '5', label: '还剩 5 颗', subLabel: '底层 4 + 上层 1' },
          { id: '6', label: '还剩 6 颗', subLabel: '底层 4 + 上层 2' },
          { id: '7', label: '还剩 7 颗', subLabel: '只缺 1 颗' },
        ],
        answerId: '6',
        explanation: '完整大立方体是 8 颗，拿走顶层 2 颗后，底层 4 颗完好 + 顶层还剩 2 颗 = 6 颗（8 − 2 = 6）！',
        parentPrompt: '“底层被盖住的那 4 颗还在吗？顶层本来有 4 颗，缺了 2 颗还剩几颗？”',
        observeTip: '结合立体结构分解与逆向减法思考，验证孩子的空间想象力。',
      },
      {
        stage: ['S3', 'S4'],
        cpa: 'P',
        title: '长度拆解 · 6 单位桥面补缺',
        story: '一条 6 单位（18cm）的木桥轨道，已经铺好了 1 根 3 单位长条和 1 块 1 单位方块，剩下的空位刚好放进哪一块？',
        diagram: 'bar3_split',
        options: [
          { id: 'cube_1u', label: '1 单位方块', subLabel: '1 个单位（3cm）', piece: 'cube_1u' },
          { id: 'bar_2u', label: '2 单位长条', subLabel: '2 个单位（6cm）', piece: 'bar_2u' },
          { id: 'bar_3u', label: '3 单位长条', subLabel: '3 个单位（9cm）', piece: 'bar_3u' },
          { id: 'tri_half', label: '半单位三角', subLabel: '半个单位', piece: 'tri_half' },
        ],
        answerId: 'bar_2u',
        explanation: '总长 6 个单位里已经铺了 3 + 1 = 4 个单位，剩下的空位刚好是 2 个单位（一根 2 单位长条）！',
        parentPrompt: '“整条桥是 6 格，先扣掉 3 格、再扣掉 1 格，还剩几格？”',
        observeTip: '能在脑海里对长度单位做多次拆分与余量推算。',
      },
    ];

    const matched = items.filter((it) => it.stage.includes(stage));
    const chosen = pickRandom(matched);
    const id = `m4_decomp_${stage}_${chosen.diagram}_${Math.random().toString(36).slice(2, 5)}`;
    if (id === prevId && matched.length > 1) return generateM4Question(stage);

    return {
      id,
      subMode: 'decomp',
      cpa: chosen.cpa,
      title: chosen.title,
      story: chosen.story,
      decompDiagram: chosen.diagram,
      decompMissingCount: chosen.missingCount,
      decompOptions: shuffle(chosen.options),
      decompAnswerId: chosen.answerId,
      explanation: chosen.explanation,
      parentPrompt: chosen.parentPrompt,
      observeTip: chosen.observeTip,
    };
  }

  // Fair Cake Fraction Sharing (strictly using valid 0.5u / 1u / 2u / 3u pieces!)
  const cakeScenarios: Array<{
    stage: StageId[];
    totalU: number;
    friends: number;
    fraction: string;
    answer: PieceType;
    distractors: PieceType[];
    story: string;
    parentPrompt: string;
    observeTip: string;
  }> = [
    {
      stage: ['S1', 'S2'],
      totalU: 2,
      friends: 2,
      fraction: '1/2（一半）',
      answer: 'cube_1u',
      distractors: ['tri_half', 'bar_2u', 'bar_3u'],
      story: '2 只小羊一起平分一块 2 单位长条蛋糕，每人拿到的要一样大，应该选哪一块？',
      parentPrompt: '“把 2 格长条蛋糕从正中间切一刀，每只小羊正好分到几格？”',
      observeTip: '理解“公平平分”意味着每一份大小必须完全相同。',
    },
    {
      stage: ['S2'],
      totalU: 1,
      friends: 2,
      fraction: '1/2（半块）',
      answer: 'tri_half',
      distractors: ['cube_1u', 'bar_2u', 'bar_3u'],
      story: '2 只小羊平分一块 1 单位正方形小饼干，沿斜对角对半切开，每人分到哪一块？',
      parentPrompt: '“两片直角三角形拼起来正好是一块正方形饼干，所以每片刚好是一半（1/2）！”',
      observeTip: '能把 半单位三角形和“一半”这一分数概念建立对应。',
    },
    {
      stage: ['S2', 'S3'],
      totalU: 4,
      friends: 2,
      fraction: '1/2',
      answer: 'bar_2u',
      distractors: ['cube_1u', 'bar_3u', 'tri_half'],
      story: '一块 4 单位的方形大蛋糕平均分给 2 个小朋友，每人分到的 1/2 是哪一块？',
      parentPrompt: '“哪两块一模一样的木块拼起来刚好是 4 单位大蛋糕？”',
      observeTip: '理解 4 的一半是 2，建立等分与加倍的双向联系。',
    },
    {
      stage: ['S3'],
      totalU: 4,
      friends: 4,
      fraction: '1/4',
      answer: 'cube_1u',
      distractors: ['tri_half', 'bar_2u', 'bar_3u'],
      story: '一块 4 单位大正方形披萨平均分给 4 只小羊，每只小羊拿到的 1/4 是哪一块？',
      parentPrompt: '“把大正方形横竖各切一刀分成 4 块一样大的，每人拿 1 块是多少？”',
      observeTip: '理解 1/4 表示把整体平均分成 4 份后的其中 1 份。',
    },
    {
      stage: ['S3', 'S4'],
      totalU: 6,
      friends: 3,
      fraction: '1/3',
      answer: 'bar_2u',
      distractors: ['cube_1u', 'bar_3u', 'tri_half'],
      story: '一块 6 单位长条巧克力公平分给 3 位好朋友，每人分到的 1/3 是哪一块？',
      parentPrompt: '“3 根一样长的木块接起来等于 6 单位，想想 2 + 2 + 2 是不是正好 6？”',
      observeTip: '在 3 等分中初步体会乘法/除法分配直觉。',
    },
    {
      stage: ['S3', 'S4'],
      totalU: 6,
      friends: 2,
      fraction: '1/2',
      answer: 'bar_3u',
      distractors: ['cube_1u', 'bar_2u', 'tri_half'],
      story: '一条 6 单位（18cm）的树根蛋糕平均分给 2 只小羊，每只小羊拿到的 1/2 是哪一根？',
      parentPrompt: '“6 格对半切开，3 + 3 = 6，正好是两根 3 单位长条！”',
      observeTip: '体会同样是“1/2”，整体越大（2 单位 → 4 单位 → 6 单位），每份实际大小也会跟着变大。',
    },
    {
      stage: ['S4'],
      totalU: 9,
      friends: 3,
      fraction: '1/3',
      answer: 'bar_3u',
      distractors: ['cube_1u', 'bar_2u', 'tri_half'],
      story: '一块 9 单位（3×3）方形水果派公平分给 3 只小羊，每只小羊分到的 1/3 是哪一块？',
      parentPrompt: '“3 根 3 单位长条并排正好铺满 9 单位九宫格，所以每根就是 1/3！”',
      observeTip: '建立 9 ÷ 3 = 3 的平面面积三等分直觉。',
    },
    {
      stage: ['S4'],
      totalU: 12,
      friends: 4,
      fraction: '1/4',
      answer: 'bar_3u',
      distractors: ['cube_1u', 'bar_2u', 'tri_half'],
      story: '一块 12 单位大生日派平均分给 4 个小家庭，每家分到的 1/4 是哪一块？',
      parentPrompt: '“4 根同样长的木条拼满 12 单位，试着算一算 3 + 3 + 3 + 3！”',
      observeTip: '熟练在 12 以内完成四等分心算与分数表征。',
    },
  ];

  const matched = cakeScenarios.filter((s) => s.stage.includes(stage));
  const chosen = pickRandom(matched);
  const id = `m4_cake_${stage}_${chosen.totalU}_${chosen.friends}_${Math.random().toString(36).slice(2, 5)}`;
  if (id === prevId && matched.length > 1) return generateM4Question(stage);

  return {
    id,
    subMode: 'cake',
    cpa: stage === 'S4' ? 'A' : 'P',
    title: '公平分蛋糕 · 几何等分学分数',
    story: chosen.story,
    cakeTotalU: chosen.totalU,
    friendsCount: chosen.friends,
    fractionLabel: chosen.fraction,
    cakeAnswer: chosen.answer,
    cakeOptions: shuffle([chosen.answer, ...chosen.distractors]),
    explanation: `把 ${chosen.totalU} 单位 平均分成 ${chosen.friends} 份，每份是 ${chosen.fraction}，也就是 ${PIECE_DEFS[chosen.answer].volume} 单位（${PIECE_DEFS[chosen.answer].shortName}）！`,
    parentPrompt: chosen.parentPrompt,
    observeTip: chosen.observeTip,
  };
}

/* ==================== M5: 规律与测量（3cm 原木单位尺测量 + 规律接龙与数阵补缺） ==================== */
export interface M5Question {
  id: string;
  subMode: 'measure' | 'sequence' | 'matrix';
  cpa: CpaPhase;
  title: string;
  ruleLabel: string;
  measureItem?: 'car' | 'pencil' | 'train' | 'caterpillar';
  measureItemName?: string;
  measureLength?: number;
  measureStartCube?: number;
  measureTotalRuler?: number;
  measureSecondItemName?: string;
  measureSecondLength?: number;
  measureAsk?: 'length' | 'diff';
  measureAnswerNum?: number;
  measureOptions?: number[];
  sequence?: Array<PieceType | null>;
  matrix?: Array<Array<PieceType | null>>;
  matrixSize?: 2 | 3;
  matrixRowTarget?: number;
  pieceAnswer?: PieceType;
  pieceOptions?: PieceType[];
  explanation: string;
  parentPrompt: string;
  observeTip: string;
}

export function generateM5Question(stage: StageId, prevId?: string): M5Question {
  const roll = Math.random();
  const mode: M5Question['subMode'] =
    roll < 0.45 ? 'measure' : roll < (stage === 'S1' ? 0.95 : 0.74) ? 'sequence' : 'matrix';

  if (mode === 'measure') {
    const items: Array<{ key: 'car' | 'pencil' | 'train' | 'caterpillar'; name: string }> = [
      { key: 'car', name: '原木小汽车' },
      { key: 'pencil', name: '森林彩铅' },
      { key: 'train', name: '积木小火车' },
      { key: 'caterpillar', name: '毛毛虫积木' },
    ];
    const obj = pickRandom(items);

    if (stage === 'S4' && Math.random() < 0.48) {
      const lenA = pickRandom([5, 6, 7]);
      const diff = pickRandom([2, 3]);
      const lenB = Math.max(2, lenA - diff);
      const actualDiff = lenA - lenB;
      const other = pickRandom(items.filter((i) => i.key !== obj.key));
      const pool = [actualDiff - 1, actualDiff + 1, actualDiff + 2, lenA, lenB].filter(
        (n) => n >= 1 && n !== actualDiff,
      );
      return {
        id: `m5_meas_diff_${lenA}_${lenB}_${Math.random().toString(36).slice(2, 5)}`,
        subMode: 'measure',
        cpa: 'A',
        title: '原木单位尺 · 长度差值测量',
        ruleLabel: '用 3cm（1 单位）积木量长度并求差值',
        measureItem: obj.key,
        measureItemName: obj.name,
        measureLength: lenA,
        measureStartCube: 0,
        measureTotalRuler: 8,
        measureSecondItemName: other.name,
        measureSecondLength: lenB,
        measureAsk: 'diff',
        measureAnswerNum: actualDiff,
        measureOptions: shuffle([actualDiff, ...shuffle(Array.from(new Set(pool))).slice(0, 3)]).sort((a, b) => a - b),
        explanation: `${obj.name}占了 ${lenA} 块积木（${lenA * 3}cm），${other.name}占了 ${lenB} 块积木（${lenB * 3}cm），${lenA} − ${lenB} = 多出 ${actualDiff} 块 1 单位积木长！`,
        parentPrompt: '“两件物品左端对齐在同一起点，先分别量出各有几块 3cm 积木长，再数右边多出来几块！”',
        observeTip: '既会用统一单位读数，又能用减法或对齐法准确说出“相差几块”。',
      };
    }

    const shifted = stage === 'S4' && Math.random() < 0.5;
    const startCube = shifted ? pickRandom([1, 2]) : 0;
    const lengthPool = stage === 'S1' ? [2, 3] : stage === 'S2' ? [3, 4, 5] : stage === 'S3' ? [4, 5, 6] : [4, 5, 6];
    const len = pickRandom(lengthPool);
    const totalRuler = Math.max(len + startCube + 1, stage === 'S1' ? 5 : 8);
    const pool = [len - 2, len - 1, len + 1, len + 2, len + startCube].filter(
      (n) => n >= 1 && n <= totalRuler && n !== len,
    );

    return {
      id: `m5_meas_${stage}_${obj.key}_${startCube}_${len}_${Math.random().toString(36).slice(2, 5)}`,
      subMode: 'measure',
      cpa: shifted ? 'A' : 'P',
      title: shifted ? '原木尺进阶 · 非零起点测量' : '原木单位尺 · 用 3cm 积木量长度',
      ruleLabel: shifted ? '注意起点！从第几块开始对？' : '起点对齐 · 首尾紧挨不留缝（1 块 = 3cm）',
      measureItem: obj.key,
      measureItemName: obj.name,
      measureLength: len,
      measureStartCube: startCube,
      measureTotalRuler: totalRuler,
      measureAsk: 'length',
      measureAnswerNum: len,
      measureOptions: shuffle([len, ...shuffle(Array.from(new Set(pool))).slice(0, 3)]).sort((a, b) => a - b),
      explanation: shifted
        ? `仔细看！${obj.name}不是从最左端第 1 块开始放，而是压在第 ${startCube + 1} 块到第 ${startCube + len} 块上方，所以实际长度是 ${len} 块 1 单位积木（${len * 3}cm）！`
        : `${obj.name}左端对齐第 1 块，一直延伸到第 ${len} 块边缘，刚好有 ${len} 块 1 单位积木那么长（3cm × ${len} = ${len * 3}cm）！`,
      parentPrompt: shifted
        ? '“小心陷阱！物品没有从最左边第 1 块开始停，数一数它正下方压着几块 3cm 积木？”'
        : '“把 3cm 积木一块紧挨着一块摆成尺子，问问孩子：为什么中间不能留空隙？”',
      observeTip: shifted
        ? '能克服“只看末端刻度数字”的常见错误，真正数清被物体覆盖的单位段数。'
        : '理解测量的三大原则：统一单位、起点对齐、首尾紧挨无重叠。',
    };
  }

  // Sequence mode (including cylinders, strictly max 3u!)
  if (mode === 'sequence') {
    if (stage === 'S1') {
      const pair = shuffle<PieceType>(['cube_1u', 'bar_2u', 'tri_half', 'cyl_1u']).slice(0, 2);
      const full: PieceType[] = [pair[0], pair[1], pair[0], pair[1], pair[0], pair[1]];
      const missingIndex = pickRandom([4, 5]);
      const answer = full[missingIndex];
      const distractors = shuffle<PieceType>(['cube_1u', 'bar_2u', 'tri_half', 'cyl_1u']).filter((p) => p !== answer);
      return {
        id: `m5_seq_s1_${Date.now()}_${Math.random()}`,
        subMode: 'sequence',
        cpa: 'P',
        title: '原木小火车 · AB 交替规律',
        ruleLabel: 'ABAB 节拍交替',
        sequence: full.map((p, i) => (i === missingIndex ? null : p)),
        pieceAnswer: answer,
        pieceOptions: shuffle([answer, ...distractors.slice(0, 3)]),
        explanation: `按「${PIECE_DEFS[pair[0]].shortName}、${PIECE_DEFS[pair[1]].shortName}」两个一组轮流排队，空位是「${PIECE_DEFS[answer].shortName}」！`,
        parentPrompt: '“拍着手跟着念：一、二、一、二……问号这里轮到谁上场啦？”',
        observeTip: '能识别 2 拍循环核心单元（AB）并向后延续。',
      };
    }

    if (stage === 'S2') {
      const useGrow = Math.random() < 0.42;
      if (useGrow) {
        const full: PieceType[] = ['tri_half', 'cube_1u', 'bar_2u', 'bar_3u'];
        const missingIndex = pickRandom([2, 3]);
        const answer = full[missingIndex];
        return {
          id: `m5_seq_s2_grow_${Date.now()}_${Math.random()}`,
          subMode: 'sequence',
          cpa: 'P',
          title: '原木小楼梯 · 由小到大排序',
          ruleLabel: '半单位 → 1 单位 → 2 单位 → 3 单位依次变大',
          sequence: full.map((p, i) => (i === missingIndex ? null : p)),
          pieceAnswer: answer,
          pieceOptions: shuffle<PieceType>(['tri_half', 'cube_1u', 'bar_2u', 'bar_3u']),
          explanation: '半单位三角 → 1 单位方块 → 2 单位长条 → 3 单位长条，按从小到大顺序排楼梯！',
          parentPrompt: '“像爬楼梯一样一块比一块更大更长，缺掉的那一块是谁？”',
          observeTip: '从重复模式进阶到“大小递增排序规律”（Seriation）。',
        };
      }
      const pair = shuffle<PieceType>(['cube_1u', 'bar_2u', 'tri_half', 'cyl_1u']).slice(0, 2);
      const full: PieceType[] = [pair[0], pair[0], pair[1], pair[0], pair[0], pair[1]];
      const missingIndex = 5;
      const answer = full[missingIndex];
      const distractors = shuffle<PieceType>(['cube_1u', 'bar_2u', 'tri_half', 'cyl_1u', 'bar_3u']).filter(
        (p) => p !== answer,
      );
      return {
        id: `m5_seq_s2_aab_${Date.now()}_${Math.random()}`,
        subMode: 'sequence',
        cpa: 'P',
        title: '三块一组 · AAB 节拍规律',
        ruleLabel: 'AAB 节拍循环',
        sequence: full.map((p, i) => (i === missingIndex ? null : p)),
        pieceAnswer: answer,
        pieceOptions: shuffle([answer, ...distractors.slice(0, 3)]),
        explanation: `每 3 块为一组（两块相同的 + 一块不同的），空位是「${PIECE_DEFS[answer].shortName}」！`,
        parentPrompt: '“先用小手框出前 3 块：一样的、一样的、不一样的！后面也照着念！”',
        observeTip: '能找出 3 拍循环节（AAB），不再把所有规律都当成 AB 交替。',
      };
    }

    if (stage === 'S3') {
      const variant = pickRandom(['abc', 'sym', 'cyl_alt']);
      if (variant === 'abc') {
        const trio = shuffle<PieceType>(['cube_1u', 'bar_2u', 'bar_3u', 'tri_half', 'cyl_1u', 'cyl_2u']).slice(0, 3);
        const full: PieceType[] = [trio[0], trio[1], trio[2], trio[0], trio[1], trio[2]];
        const missingIndex = pickRandom([4, 5]);
        const answer = full[missingIndex];
        const distractors = shuffle<PieceType>(['cube_1u', 'bar_2u', 'bar_3u', 'tri_half', 'cyl_1u', 'cyl_2u']).filter(
          (p) => p !== answer,
        );
        return {
          id: `m5_seq_s3_abc_${Date.now()}_${Math.random()}`,
          subMode: 'sequence',
          cpa: 'P',
          title: '三件套循环队 · ABC',
          ruleLabel: 'ABC 三拍循环',
          sequence: full.map((p, i) => (i === missingIndex ? null : p)),
          pieceAnswer: answer,
          pieceOptions: shuffle([answer, ...distractors.slice(0, 3)]),
          explanation: `每 3 块一轮回，补上「${PIECE_DEFS[answer].shortName}」刚好完整。`,
          parentPrompt: '“从哪一块开始又重新从头排队了？圈出这一组再找缺谁！”',
          observeTip: '能主动划出循环节（Unit of Repeat），是模式规律思维的核心标志。',
        };
      }
      if (variant === 'sym') {
        const trio = shuffle<PieceType>(['cube_1u', 'bar_2u', 'bar_3u', 'cyl_1u', 'cyl_2u', 'wedge_1u']).slice(0, 3);
        const full: PieceType[] = [trio[0], trio[1], trio[2], trio[1], trio[0]];
        const missingIndex = pickRandom([3, 4]);
        const answer = full[missingIndex];
        const distractors = shuffle<PieceType>(['cube_1u', 'bar_2u', 'bar_3u', 'cyl_1u', 'cyl_2u', 'wedge_1u']).filter(
          (p) => p !== answer,
        );
        return {
          id: `m5_seq_s3_sym_${Date.now()}_${Math.random()}`,
          subMode: 'sequence',
          cpa: 'P',
          title: '照镜子对称队列',
          ruleLabel: '中心轴对称',
          sequence: full.map((p, i) => (i === missingIndex ? null : p)),
          pieceAnswer: answer,
          pieceOptions: shuffle([answer, ...distractors.slice(0, 3)]),
          explanation: `以最中间那块为小镜子，左右两边完全镜像对称，空位应放「${PIECE_DEFS[answer].shortName}」！`,
          parentPrompt: '“把中间那块当成一面镜子，左边照过去，右边对称位置是谁？”',
          observeTip: '能发现对称轴并准确找到镜像对应位置。',
        };
      }
      const full: PieceType[] = ['cube_1u', 'cyl_1u', 'bar_2u', 'cyl_2u', 'bar_3u'];
      const missingIndex = pickRandom([2, 3, 4]);
      const answer = full[missingIndex];
      const distractors = shuffle<PieceType>(['cube_1u', 'cyl_1u', 'bar_2u', 'cyl_2u', 'bar_3u']).filter(
        (p) => p !== answer,
      );
      return {
        id: `m5_seq_s3_cyl_${Date.now()}_${Math.random()}`,
        subMode: 'sequence',
        cpa: 'P',
        title: '方圆双维递增队列',
        ruleLabel: '长度 1→1→2→2→3 且方圆交替',
        sequence: full.map((p, i) => (i === missingIndex ? null : p)),
        pieceAnswer: answer,
        pieceOptions: shuffle([answer, ...distractors.slice(0, 3)]),
        explanation: '1 单位方 → 1 单位圆 → 2 单位方 → 2 单位圆 → 3 单位方，同时藏着“方圆交替”和“长度递增”两条规律！',
        parentPrompt: '“既要看是方的还是圆的，又要看长度是 1 单位、2 单位还是 3 单位！”',
        observeTip: '能同时追踪形状和长度两个维度的变化规律。',
      };
    }

    // S4 advanced sequences (strictly max 3u!)
    const variant = pickRandom(['pair4', 'hill', 'mirror_len']);
    if (variant === 'pair4') {
      const full: PieceType[] = ['cube_1u', 'bar_3u', 'bar_2u', 'cyl_2u', 'bar_3u', 'cyl_1u'];
      const missingIndex = 5;
      const answer = full[missingIndex];
      return {
        id: `m5_seq_s4_p4_${Date.now()}_${Math.random()}`,
        subMode: 'sequence',
        cpa: 'A',
        title: '两两凑 4 密码队',
        ruleLabel: '相邻两块合起来都是 4 单位',
        sequence: full.map((p, i) => (i === missingIndex ? null : p)),
        pieceAnswer: answer,
        pieceOptions: shuffle<PieceType>(['cyl_1u', 'bar_2u', 'bar_3u', 'tri_half']),
        explanation: '两两分组：(1 单位+3 单位)=4 单位，(2 单位+2 单位)=4 单位，所以 (3 单位+?)=4 单位，答案是 1 单位圆柱！',
        parentPrompt: '“试试两个两个手拉手相加，看看每一对的和是不是藏着秘密？”',
        observeTip: '能跳出逐项递增思维，发现“分组定和”的复合规律。',
      };
    }
    if (variant === 'hill') {
      const full: PieceType[] = ['cube_1u', 'bar_2u', 'bar_3u', 'bar_2u', 'cube_1u'];
      const missingIndex = pickRandom([2, 3, 4]);
      const answer = full[missingIndex];
      return {
        id: `m5_seq_s4_hill_${Date.now()}_${Math.random()}`,
        subMode: 'sequence',
        cpa: 'A',
        title: '原木山峰数列',
        ruleLabel: '先 +1 单位上山，再 −1 单位下山',
        sequence: full.map((p, i) => (i === missingIndex ? null : p)),
        pieceAnswer: answer,
        pieceOptions: shuffle<PieceType>(['tri_half', 'cube_1u', 'bar_2u', 'bar_3u']),
        explanation: '1 单位 → 2 单位 → 3 单位 → 2 单位 → 1 单位，先一步步爬上 3 单位山顶，再对称下山！',
        parentPrompt: '“先看前面怎么一步步变长，到了最高 3 单位之后又怎样变短？”',
        observeTip: '同时整合了增减变化与镜像对称规律。',
      };
    }
    const full: PieceType[] = ['tri_half', 'cube_1u', 'bar_2u', 'cube_1u', 'tri_half'];
    const missingIndex = pickRandom([2, 3, 4]);
    const answer = full[missingIndex];
    return {
      id: `m5_seq_s4_dbl_${Date.now()}_${Math.random()}`,
      subMode: 'sequence',
      cpa: 'A',
      title: '翻倍再折半魔法队',
      ruleLabel: '0.5 → 1 → 2 → 1 → 0.5（×2 再 ÷2）',
      sequence: full.map((p, i) => (i === missingIndex ? null : p)),
      pieceAnswer: answer,
      pieceOptions: shuffle<PieceType>(['tri_half', 'cube_1u', 'bar_2u', 'bar_3u']),
      explanation: '从 半单位 翻倍到 1 单位、再翻倍到 2 单位，接着折半回 1 单位、半单位！',
      parentPrompt: '“前半段每走一步翻一倍，后半段每走一步切一半！”',
      observeTip: '感知翻倍与折半（×2 / ÷2）的双向对称关系。',
    };
  }

  // Matrix mode
  if (stage === 'S1' || stage === 'S2') {
    const pair = shuffle<PieceType>(['cube_1u', 'bar_2u', 'tri_half', 'cyl_1u']).slice(0, 2);
    const full: PieceType[][] = [
      [pair[0], pair[1]],
      [pair[1], pair[0]],
    ];
    const r = pickRandom([0, 1]);
    const c = pickRandom([0, 1]);
    const answer = full[r][c];
    const distractors = shuffle<PieceType>(['cube_1u', 'bar_2u', 'tri_half', 'cyl_1u', 'bar_3u']).filter(
      (p) => p !== answer,
    );
    return {
      id: `m5_mat2_${Date.now()}_${Math.random()}`,
      subMode: 'matrix',
      cpa: 'P',
      title: '2×2 原木小方阵',
      ruleLabel: '每行每列不重复',
      matrix: full.map((row, ri) => row.map((cell, ci) => (ri === r && ci === c ? null : cell))),
      matrixSize: 2,
      pieceAnswer: answer,
      pieceOptions: shuffle([answer, ...distractors.slice(0, 3)]),
      explanation: `每横排、每竖排都有「${PIECE_DEFS[pair[0]].shortName}」和「${PIECE_DEFS[pair[1]].shortName}」各一块！`,
      parentPrompt: '“横着看这一排已经有了谁？竖着看这一列又缺谁？”',
      observeTip: '入门级二维行列排除推理，适合 3.5–4.5 岁。',
    };
  }

  if (stage === 'S3') {
    const trio = shuffle<PieceType>(['cube_1u', 'bar_2u', 'tri_half', 'bar_3u', 'cyl_1u', 'cyl_2u']).slice(0, 3);
    const full: PieceType[][] = [
      [trio[0], trio[1], trio[2]],
      [trio[1], trio[2], trio[0]],
      [trio[2], trio[0], trio[1]],
    ];
    const r = pickRandom([0, 1, 2]);
    const c = pickRandom([0, 1, 2]);
    const answer = full[r][c];
    const distractors = shuffle<PieceType>(['cube_1u', 'bar_2u', 'tri_half', 'bar_3u', 'cyl_1u', 'cyl_2u']).filter(
      (p) => p !== answer,
    );
    return {
      id: `m5_mat3_lat_${Date.now()}_${Math.random()}`,
      subMode: 'matrix',
      cpa: 'P',
      title: '3×3 原木九宫格数独',
      ruleLabel: '每行每列 3 种积木各出现一次',
      matrix: full.map((row, ri) => row.map((cell, ci) => (ri === r && ci === c ? null : cell))),
      matrixSize: 3,
      pieceAnswer: answer,
      pieceOptions: shuffle([answer, ...distractors.slice(0, 3)]),
      explanation: `九宫格每行每列都集齐 3 种不同原木，问号格缺的是「${PIECE_DEFS[answer].shortName}」！`,
      parentPrompt: '“先看问号所在的这一横排已经有了哪两块，还差哪一块凑齐三兄弟？”',
      observeTip: '能结合行、列双维度检查唯一缺失元素。',
    };
  }

  // S4: 3x3 Sum-Rule Matrix (strictly using 1u/2u/3u blocks & cylinders)
  const sumConfigs: Array<{ target: number; rows: PieceType[][] }> = [
    {
      target: 5,
      rows: [
        ['bar_3u', 'cube_1u', 'cube_1u'],
        ['bar_2u', 'cyl_2u', 'cyl_1u'],
        ['bar_3u', 'cyl_1u', 'cube_1u'],
      ],
    },
    {
      target: 6,
      rows: [
        ['cube_1u', 'bar_2u', 'bar_3u'],
        ['bar_2u', 'cyl_2u', 'bar_2u'],
        ['bar_3u', 'cyl_2u', 'cyl_1u'],
      ],
    },
    {
      target: 7,
      rows: [
        ['bar_3u', 'bar_3u', 'cube_1u'],
        ['bar_3u', 'bar_2u', 'cyl_2u'],
        ['bar_3u', 'bar_3u', 'cyl_1u'],
      ],
    },
  ];
  const cfg = pickRandom(sumConfigs);
  const rows = shuffle(cfg.rows).map((r) => shuffle(r));
  const r = 2;
  const c = pickRandom([0, 1, 2]);
  const answer = rows[r][c];
  const ansVol = PIECE_DEFS[answer].volume;
  const distractors = shuffle<PieceType>(SHOP_OPTION_POOL).filter((p) => PIECE_DEFS[p].volume !== ansVol);
  return {
    id: `m5_mat3_sum_${cfg.target}_${Date.now()}_${Math.random()}`,
    subMode: 'matrix',
    cpa: 'A',
    title: '3×3 等和数阵推理',
    ruleLabel: `每一横排 3 块相加都是 ${cfg.target} 单位`,
    matrix: rows.map((row, ri) => row.map((cell, ci) => (ri === r && ci === c ? null : cell))),
    matrixSize: 3,
    matrixRowTarget: cfg.target,
    pieceAnswer: answer,
    pieceOptions: shuffle([answer, ...distractors.slice(0, 3)]),
    explanation: `前两排每排相加都是 ${cfg.target} 单位；第三排已有 ${cfg.target - ansVol} 单位，所以问号处补 ${ansVol} 单位！`,
    parentPrompt: '“先算一算第一排和第二排分别一共是几 u？找到秘密总数，再推第三排缺几 u！”',
    observeTip: '自主从前两行归纳出“定和规则”，再逆推第三行未知数。',
  };
}

/* ==================== M6: 逻辑与推理（多步原木天平代换 + 多条件属性侦探含圆柱特征） ==================== */
export interface ScaleClue {
  left: PieceType[];
  right: PieceType[];
}

export interface M6Question {
  id: string;
  subMode: 'scale' | 'attribute';
  cpa: CpaPhase;
  title: string;
  clues?: ScaleClue[];
  targetLeft?: PieceType[];
  unitPiece?: PieceType;
  answerCount?: number;
  countOptions?: number[];
  stepHint?: string;
  attrPrompt?: string;
  attrRules?: string[];
  attrCandidates?: PieceType[];
  attrAnswer?: PieceType;
  explanation: string;
  parentPrompt: string;
  observeTip: string;
}

interface ScaleTemplate {
  stage: StageId[];
  clues: ScaleClue[];
  targetLeft: PieceType[];
  unitPiece: PieceType;
  stepHint: string;
  parentPrompt: string;
}

const SCALE_TEMPLATES: ScaleTemplate[] = [
  // S1–S2
  {
    stage: ['S1', 'S2'],
    clues: [{ left: ['bar_2u'], right: ['cube_1u', 'cube_1u'] }],
    targetLeft: ['bar_2u', 'cube_1u'],
    unitPiece: 'cube_1u',
    stepHint: '把 1 根 2 单位长条换成 2 颗小方块，加上旁边 1 颗，一共 3 颗。',
    parentPrompt: '“1 根长条能换 2 颗小方块，再加上 1 颗小方块，一共能换几颗？”',
  },
  {
    stage: ['S1', 'S2'],
    clues: [{ left: ['bar_2u'], right: ['cube_1u', 'cube_1u'] }],
    targetLeft: ['bar_2u', 'bar_2u'],
    unitPiece: 'cube_1u',
    stepHint: '每根 2 单位长条换 2 颗小方块，两根长条就是 2 + 2 = 4 颗。',
    parentPrompt: '“1 根长条换 2 颗方块，2 根长条放上去，右边要放几颗才不会歪？”',
  },
  {
    stage: ['S2'],
    clues: [{ left: ['cube_1u'], right: ['tri_half', 'tri_half'] }],
    targetLeft: ['cube_1u', 'cube_1u'],
    unitPiece: 'tri_half',
    stepHint: '1 颗完整方块等于 2 片三角，2 颗方块就是 4 片三角。',
    parentPrompt: '“每颗方块都能拆成 2 片三角，2 颗方块等于几片三角呀？”',
  },
  {
    stage: ['S2', 'S3'],
    clues: [{ left: ['cyl_2u'], right: ['cyl_1u', 'cyl_1u'] }],
    targetLeft: ['cyl_2u', 'cyl_1u'],
    unitPiece: 'cyl_1u',
    stepHint: '把 1 根 2 单位长圆柱换成 2 颗 1 单位短圆柱，加上旁边 1 颗，一共 3 颗！',
    parentPrompt: '“1 根长圆柱等于 2 颗短圆柱，左盘合起来能换几颗短圆柱？”',
  },
  // S3
  {
    stage: ['S3'],
    clues: [
      { left: ['bar_3u'], right: ['bar_2u', 'cube_1u'] },
      { left: ['bar_2u'], right: ['cube_1u', 'cube_1u'] },
    ],
    targetLeft: ['bar_3u', 'bar_3u'],
    unitPiece: 'cube_1u',
    stepHint: '先推出 1 根 3 单位长条 = 3 颗方块，两根 3 单位长条就是 6 颗方块。',
    parentPrompt: '“先从两条线索里推算出 1 根 3 单位长条等于几颗小方块！”',
  },
  {
    stage: ['S3'],
    clues: [
      { left: ['bar_2u'], right: ['cube_1u', 'cube_1u'] },
      { left: ['cube_1u'], right: ['tri_half', 'tri_half'] },
    ],
    targetLeft: ['bar_2u'],
    unitPiece: 'tri_half',
    stepHint: '1 根 2 单位长条 = 2 颗方块，每颗方块 = 2 片三角，一共 4 片三角。',
    parentPrompt: '“顺着天平一步一步往回推：长条先变方块，方块再变三角！”',
  },
  {
    stage: ['S3'],
    clues: [
      { left: ['bar_3u'], right: ['cyl_2u', 'cyl_1u'] },
      { left: ['cyl_2u'], right: ['cyl_1u', 'cyl_1u'] },
    ],
    targetLeft: ['bar_3u', 'cyl_2u'],
    unitPiece: 'cyl_1u',
    stepHint: '3 单位长条换 3 颗短圆柱，2 单位长圆柱换 2 颗短圆柱，合起来 5 颗！',
    parentPrompt: '“分开换再相加：3 单位长条能换几颗？2 单位长圆柱又能换几颗？”',
  },
  // S4
  {
    stage: ['S4'],
    clues: [
      { left: ['bar_2u'], right: ['cube_1u', 'cube_1u'] },
      { left: ['cube_1u'], right: ['tri_half', 'tri_half'] },
    ],
    targetLeft: ['bar_2u', 'cube_1u'],
    unitPiece: 'tri_half',
    stepHint: '2 单位长条 = 4 片三角，1 单位方块 = 2 片三角，共 6 片三角。',
    parentPrompt: '“全部统一换算成最小的三角片，左盘一共能拆出几片？”',
  },
  {
    stage: ['S4'],
    clues: [
      { left: ['bar_3u'], right: ['bar_2u', 'cube_1u'] },
      { left: ['bar_2u'], right: ['cube_1u', 'cube_1u'] },
      { left: ['cube_1u'], right: ['tile_half', 'tile_half'] },
    ],
    targetLeft: ['bar_3u', 'cube_1u'],
    unitPiece: 'tile_half',
    stepHint: '3 单位长条 = 3 颗方块，加 1 颗方块共 4 颗；每颗方块 = 2 片薄片，一共 8 片！',
    parentPrompt: '“先算出左盘一共等于几颗 1 单位方块，再把每颗方块拆成 2 片半高薄片！”',
  },
  {
    stage: ['S4'],
    clues: [
      { left: ['bar_3u', 'bar_3u'], right: ['bar_2u', 'bar_2u', 'bar_2u'] },
      { left: ['bar_2u'], right: ['wedge_1u', 'wedge_1u'] },
    ],
    targetLeft: ['bar_3u', 'bar_3u', 'bar_3u'],
    unitPiece: 'wedge_1u',
    stepHint: '左盘总单位数 3+3+3 = 9 个单位，每个 1 单位斜切块是 1 个单位，所以需要 9 个！',
    parentPrompt: '“先算 1 根 3 单位长条等于几个斜切块（3 个），再看 3 根一共几个！”',
  },
  {
    stage: ['S4'],
    clues: [
      { left: ['bar_3u', 'cube_1u'], right: ['bar_2u', 'bar_2u'] },
      { left: ['bar_2u'], right: ['cyl_2u'] },
    ],
    targetLeft: ['bar_3u', 'bar_3u'],
    unitPiece: 'cyl_2u',
    stepHint: '左盘总单位数 3 + 3 = 6 个单位，每根 2 单位长圆柱是 2 个单位，需要 3 根！',
    parentPrompt: '“右盘只能放 2 单位长圆柱，几根合起来刚好接住两根 3 单位长条？”',
  },
];

export function generateM6Question(stage: StageId, prevId?: string): M6Question {
  const useAttribute = Math.random() < (stage === 'S1' ? 0.62 : stage === 'S2' ? 0.5 : 0.45);

  if (useAttribute) {
    interface AttrScenario {
      stage: StageId[];
      cpa: CpaPhase;
      title: string;
      prompt: string;
      rules: string[];
      candidates: PieceType[];
      answer: PieceType;
      explanation: string;
      parentPrompt: string;
      observeTip: string;
    }

    const scenarios: AttrScenario[] = [
      {
        stage: ['S1', 'S2'],
        cpa: 'C',
        title: '滚一滚小侦探 · 曲面 vs 平面',
        prompt: '把下面 4 块实木轻推一下，哪 1 块拥有「圆圆的曲面」，放倒后可以咕噜噜滚起来？',
        rules: ['找出唯一有光滑曲面、能滚动的圆柱体积木'],
        candidates: ['cube_1u', 'bar_2u', 'tri_half', 'cyl_1u'],
        answer: 'cyl_1u',
        explanation: '立方体、长方体和三角柱全都是平平的面，只有「1 单位圆柱体」拥有圆润曲面能滚动！',
        parentPrompt: '“拿一块实体圆柱和方块在桌上滚一滚，问孩子：为什么只有它能滚起来？”',
        observeTip: '通过真实物理特性区分“曲面体（圆柱）”与“多面体（棱柱）”。',
      },
      {
        stage: ['S1', 'S2'],
        cpa: 'C',
        title: '找异类小侦探 · 单一属性分类',
        prompt: '下面 4 块原木中，有 3 块都是四四方方或圆润的，哪 1 块是「带尖尖斜边的小捣蛋」？',
        rules: ['观察边缘形状：找出唯一只有 3 条直边、带斜边的三角形积木'],
        candidates: ['cube_1u', 'bar_2u', 'cyl_1u', 'tri_half'],
        answer: 'tri_half',
        explanation: '另外 3 块都没有 45° 斜角，只有「对角三角柱」有 3 条边和 1 条斜边！',
        parentPrompt: '“看一看它们的边缘，哪一块长得尖尖的、和大家不一样？”',
        observeTip: '能在混合选项中抓住单一形状属性把异类挑出来。',
      },
      {
        stage: ['S2', 'S3'],
        cpa: 'P',
        title: '双条件逻辑筛查 · 找长圆柱',
        prompt: '帮抱抱羊找出「唯一同时满足 2 个条件」的神秘原木块！',
        rules: ['条件 1：拥有光滑曲面，放倒后会滚动', '条件 2：长度和 2 单位长方体一样长（6cm）'],
        candidates: ['bar_2u', 'cyl_1u', 'cyl_2u', 'bar_3u'],
        answer: 'cyl_2u',
        explanation: '会滚动的有 1 单位圆柱和 2 单位圆柱；长度为 6cm（2 单位）的只有「2 单位长圆柱」！',
        parentPrompt: '“先用第 1 个条件把方方正正的排掉，再用第 2 个条件比比两根圆柱谁更长！”',
        observeTip: '掌握“逐条排除法”，同时满足形状（曲面）与长度（2 单位）两个独立条件。',
      },
      {
        stage: ['S3', 'S4'],
        cpa: 'A',
        title: '双条件排除推理 · 找斜切楔形',
        prompt: '神秘积木藏在下面 4 块之中，请根据两条线索把它抓出来！',
        rules: ['线索 1：大小正好是 1 个单位', '线索 2：它带有斜边（不是正正方方的方块，也不是圆柱）'],
        candidates: ['cube_1u', 'tri_half', 'wedge_1u', 'cyl_1u'],
        answer: 'wedge_1u',
        explanation: '1 个单位的有方块、圆柱和斜切块；带斜边的只有半单位三角和 1 单位斜切块——同时满足两条的只有「1 单位斜切块」！',
        parentPrompt: '“同时满足‘1 个单位’和‘有斜边’，试着把不符合的积木一个个划掉！”',
        observeTip: '考察交集思维（A 且 B），能区分“符合一条”与“全部符合”。',
      },
      {
        stage: ['S3', 'S4'],
        cpa: 'A',
        title: '三条件侦探 · 找最长大块',
        prompt: '请同时检查下面 3 条严格线索，锁定唯一一块目标积木！',
        rules: ['线索 1：它没有曲面（不是圆柱）', '线索 2：所有面都是平平的直面（没有斜边）', '线索 3：它是整套积木里最长的一根（3 个单位）'],
        candidates: ['bar_2u', 'bar_3u', 'tri_half', 'cyl_2u'],
        answer: 'bar_3u',
        explanation: '排除曲面圆柱与带斜边的三角，再比较长度，唯一全平面且长 3 个单位的就是「3 单位长条」！',
        parentPrompt: '“当一次小侦探！读一条线索就排除一批嫌疑木块，最后剩下的就是真相！”',
        observeTip: '在多约束条件下系统化排除，培养严谨的逻辑验证习惯。',
      },
      {
        stage: ['S4'],
        cpa: 'A',
        title: '三条件侦探 · 找半高薄片',
        prompt: '根据以下 3 条线索，推理出抱抱羊藏起来的究竟是哪一块积木？',
        rules: ['线索 1：所有面都是平平的直面（没有斜边）', '线索 2：只有半个单位大小', '线索 3：两片叠起来刚好和 1 单位方块一样高'],
        candidates: ['tile_half', 'wedge_1u', 'tri_half', 'cube_1u'],
        answer: 'tile_half',
        explanation: '排除带斜边的斜切块和三角块，同时满足半个单位且叠高还原方块的正是「半单位薄片」！',
        parentPrompt: '“结合直面特征、半个单位大小与高度叠放线索，三条都对得上的是哪一块？”',
        observeTip: '将几何特征、半单位概念与三维高度特征综合运用，体现高阶迁移能力。',
      },
    ];

    const matched = scenarios.filter((s) => s.stage.includes(stage));
    const chosen = pickRandom(matched);
    const id = `m6_attr_${stage}_${chosen.answer}_${Math.random().toString(36).slice(2, 5)}`;
    if (id === prevId && matched.length > 1) return generateM6Question(stage);

    return {
      id,
      subMode: 'attribute',
      cpa: chosen.cpa,
      title: chosen.title,
      attrPrompt: chosen.prompt,
      attrRules: chosen.rules,
      attrCandidates: shuffle(chosen.candidates),
      attrAnswer: chosen.answer,
      explanation: chosen.explanation,
      parentPrompt: chosen.parentPrompt,
      observeTip: chosen.observeTip,
    };
  }

  // Balance scale deduction
  const candidates = SCALE_TEMPLATES.filter((t) => t.stage.includes(stage));
  const chosen = pickRandom(candidates);
  const targetVal = sumPieces(chosen.targetLeft);
  const unitVal = PIECE_DEFS[chosen.unitPiece].volume;
  const answerCount = Math.round(targetVal / unitVal);
  const distractorPool = [answerCount - 2, answerCount - 1, answerCount + 1, answerCount + 2, answerCount + 3].filter(
    (n) => n >= 1 && n !== answerCount,
  );
  const id = `m6_scale_${stage}_${chosen.targetLeft.join('-')}_${chosen.unitPiece}_${Math.random().toString(36).slice(2, 5)}`;
  if (id === prevId && candidates.length > 1) return generateM6Question(stage);

  return {
    id,
    subMode: 'scale',
    cpa: stage === 'S1' || stage === 'S2' ? 'P' : 'A',
    title: '原木天平 · 等量代换推理',
    clues: chosen.clues,
    targetLeft: chosen.targetLeft,
    unitPiece: chosen.unitPiece,
    answerCount,
    countOptions: shuffle([answerCount, ...shuffle(distractorPool).slice(0, 3)]).sort((a, b) => a - b),
    stepHint: chosen.stepHint,
    explanation: `左盘总单位数 ${targetVal} 个单位，每块「${PIECE_DEFS[chosen.unitPiece].shortName}」是 ${unitVal} 个单位，所以右盘需要 ${answerCount} 块才能完全平衡！`,
    parentPrompt: chosen.parentPrompt,
    observeTip: '听听孩子能否口述“先用谁换成谁”的步骤，这代表真正掌握了等量代换思维。',
  };
}
