import { AgeGroup, KitId, KitSpec, PieceDef, PieceType, WoodType } from '../types/moduwood';

/** Physical tray dimensions in 1u = 3×3×3cm units (24×18cm tray = 8×6u) */
export const TRAY_W = 8;
export const TRAY_H = 6;
export const UNIT_MM = 30;
export const UNIT_CM = 3;

export const WOOD_META: Record<
  WoodType,
  { label: string; fill: string; stroke: string; grain: string; hex3d: number }
> = {
  beech: {
    label: '松木原木',
    fill: '#ECD2A4',
    stroke: '#B58D59',
    grain: '#D8B682',
    hex3d: 0xecd2a4,
  },
  maple: {
    label: '松木原木',
    fill: '#ECD2A4',
    stroke: '#B58D59',
    grain: '#D8B682',
    hex3d: 0xecd2a4,
  },
  cherry: {
    label: '松木原木',
    fill: '#ECD2A4',
    stroke: '#B58D59',
    grain: '#D8B682',
    hex3d: 0xecd2a4,
  },
  walnut: {
    label: '松木原木',
    fill: '#ECD2A4',
    stroke: '#B58D59',
    grain: '#D8B682',
    hex3d: 0xecd2a4,
  },
};

/** Parent-child communication hint for substituting "单位" with everyday words */
export const UNIT_COMMUNICATION_TIP =
  '亲子沟通小贴士：可以把“单位”自由换成“元”“步”“颗”等生活词（例如购物题中，1 单位方块 = 1 元，2 单位长条 = 2 元）。';

export const PIECE_DEFS: Record<PieceType, PieceDef> = {
  cube_1u: {
    id: 'cube_1u',
    name: '1 单位方块',
    shortName: '1单位方块',
    dimText: '3×3×3',
    volume: 1,
    heightU: 1,
    wood: 'beech',
    shapeKind: 'poly',
    poly: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    tagline: '3cm 基础方块，代表 1 个单位（沟通时也可说 1 元、1 步）',
  },
  bar_2u: {
    id: 'bar_2u',
    name: '2 单位长条',
    shortName: '2单位长条',
    dimText: '3×3×6',
    volume: 2,
    heightU: 1,
    wood: 'beech',
    shapeKind: 'poly',
    poly: [
      [0, 0],
      [2, 0],
      [2, 1],
      [0, 1],
    ],
    tagline: '等于 2 个单位方块并排，轻松建立 1+1=2 倍数直觉',
  },
  bar_3u: {
    id: 'bar_3u',
    name: '3 单位长条',
    shortName: '3单位长条',
    dimText: '3×3×9',
    volume: 3,
    heightU: 1,
    wood: 'cherry',
    shapeKind: 'poly',
    poly: [
      [0, 0],
      [3, 0],
      [3, 1],
      [0, 1],
    ],
    tagline: '9cm 长条，代表 3 个单位，解锁 3、6、9 拆分与三等分',
  },
  tri_half: {
    id: 'tri_half',
    name: '半单位三角',
    shortName: '半单位三角',
    dimText: '3×3×3斜切',
    volume: 0.5,
    heightU: 1,
    wood: 'cherry',
    shapeKind: 'poly',
    poly: [
      [0, 0],
      [1, 0],
      [0, 1],
    ],
    tagline: '代表半个单位，2 片斜边互嵌刚好拼成 1 个完整单位方块',
  },
  cyl_1u: {
    id: 'cyl_1u',
    name: '1 单位圆柱',
    shortName: '1单位圆柱',
    dimText: 'Ø3×3',
    volume: 1,
    heightU: 1,
    wood: 'maple',
    shapeKind: 'circle',
    poly: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    tagline: '直径与高度均为 3cm（1 个单位），体验“曲面会滚动”',
  },
  cyl_2u: {
    id: 'cyl_2u',
    name: '2 单位长圆柱',
    shortName: '2单位长圆柱',
    dimText: 'Ø3×6',
    volume: 2,
    heightU: 1,
    wood: 'maple',
    shapeKind: 'cylinder_bar',
    poly: [
      [0, 0],
      [2, 0],
      [2, 1],
      [0, 1],
    ],
    tagline: '长 6cm（2 个单位）滚木圆柱，与 2 单位长条等长',
  },
  wedge_1u: {
    id: 'wedge_1u',
    name: '1 单位斜切块',
    shortName: '1单位斜切块',
    dimText: '3×3×6斜切',
    volume: 1,
    heightU: 1,
    wood: 'walnut',
    shapeKind: 'poly',
    poly: [
      [0, 0],
      [2, 0],
      [0, 1],
    ],
    tagline: '2 单位长条斜切一半，单块刚好占 1 个单位，2 块互嵌还原 2 个单位',
  },
  tile_half: {
    id: 'tile_half',
    name: '半单位薄片',
    shortName: '半单位薄片',
    dimText: '1.5×3×3',
    volume: 0.5,
    heightU: 0.5,
    wood: 'walnut',
    shapeKind: 'poly',
    poly: [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    tagline: '1.5cm 半高松木薄片，2 片叠放刚好等于 1 个单位方块高度',
  },
};

export const PIECE_ORDER: PieceType[] = [
  'cube_1u',
  'bar_2u',
  'bar_3u',
  'tri_half',
  'cyl_1u',
  'cyl_2u',
  'wedge_1u',
  'tile_half',
];

export const KITS: KitSpec[] = [
  {
    id: 'kit1',
    name: '启蒙探索套',
    shortName: '启蒙套',
    ageGroup: '3-4',
    ageRange: '2–4 岁',
    stageLabel: '启蒙感知 · S1–S2',
    stageCoverage: '适配 S1–S2 启蒙阶段任务卡',
    tagline: '20 块 3cm 防吞咽大颗粒 · 启蒙基础 4 件套',
    tip: '先用 2 个 1 单位方块拼成 2 单位长条，再摸一摸 1 单位圆柱与半单位三角，沟通时也可把“单位”换成“元”或“步”。',
    priceText: '¥168',
    totalCount: 20,
    highlights: '1/2 单位基础块 + 半单位三角 + 1 单位圆柱 · 20 块大颗粒',
    consumerSummary:
      '专为 2–4 岁启蒙打造，采用 3cm 防吞咽大颗粒实木。配置 1 单位方块、2 单位长条、半单位三角与 1 单位圆柱 4 种核心积木，承接 S1–S2 阶段数数、守恒、一半拼合与平面/曲面认知任务。',
    boxSpec: '含 24×18cm（8×6 单位）原木托盘 · 4 种基础构型 · 共 20 块',
    milestones: [
      '通过 2 个 1 单位方块 = 1 根 2 单位长条，亲手感知 1+1=2 长度守恒',
      '用 2 片半单位三角互嵌成方块，自然启蒙“一半 + 一半 = 1”',
      '引入 1 单位圆柱，对比平面与曲面滚动特征',
    ],
    inventory: {
      cube_1u: 8,
      bar_2u: 4,
      tri_half: 4,
      cyl_1u: 4,
    },
    storeLinks: [
      {
        platform: 'tmall',
        label: '天猫官方旗舰店',
        url: 'https://www.tmall.com/',
        copyCode: '抱抱羊3cm实木数感启蒙探索套20块',
      },
      {
        platform: 'jd',
        label: '京东自营旗舰店',
        url: 'https://www.jd.com/',
        copyCode: '抱抱羊数感启蒙探索套3cm大颗粒',
      },
      {
        platform: 'xiaohongshu',
        label: '小红书官方店铺',
        url: 'https://www.xiaohongshu.com/',
        copyCode: '抱抱羊 启蒙探索套 20块 3cm原木',
      },
    ],
  },
  {
    id: 'kit2',
    name: '全龄成长套',
    shortName: '全龄套',
    ageGroup: '4-6',
    ageRange: '2–6 岁',
    stageLabel: '全龄一步到位 · S1–S4',
    stageCoverage: '覆盖 S1–S4 全阶段全部任务卡',
    tagline: '45 块全 8 种实木构型 · 覆盖 2–6 岁全部 28 张任务卡',
    tip: '全龄套补齐 3 单位长条、2 单位长圆柱、1 单位斜切块与半单位薄片，可尝试一题多解，或切到 3D 观察立体堆叠！',
    priceText: '¥328',
    totalCount: 45,
    highlights: '全 8 种构型（含 3 单位长条、2 单位长圆柱、斜切块、半高薄片）· 45 块',
    consumerSummary:
      '从 2 岁启蒙一路玩到幼小衔接的一步到位方案！在启蒙套基础上补齐 3 单位长条、2 单位长圆柱、1 单位斜切块与半单位薄片并扩充至 45 块，完整解锁 S1–S4 全套几何、分数、测量、规律与 3D 空间任务。',
    boxSpec: '含 24×18cm（8×6 单位）原木双层收纳盘 · 全部 8 种构型 · 共 45 块',
    milestones: [
      '补齐 3 单位松木长条，玩透 3、6、9、12 拆分与三等分',
      '新增 2 单位长圆柱与 1 单位圆柱配套，实现滚木桥与 2 倍等长探究',
      '配备 1 单位斜切块与半单位薄片，打通立体等积与轴对称迁移',
    ],
    inventory: {
      cube_1u: 12,
      bar_2u: 6,
      bar_3u: 4,
      tri_half: 8,
      cyl_1u: 4,
      cyl_2u: 3,
      wedge_1u: 4,
      tile_half: 4,
    },
    storeLinks: [
      {
        platform: 'tmall',
        label: '天猫官方旗舰店（热销主推）',
        url: 'https://www.tmall.com/',
        copyCode: '抱抱羊3cm实木全龄成长套45块八件套',
      },
      {
        platform: 'jd',
        label: '京东自营旗舰店',
        url: 'https://www.jd.com/',
        copyCode: '抱抱羊全龄成长套45块3cm原木',
      },
      {
        platform: 'xiaohongshu',
        label: '小红书官方店铺',
        url: 'https://www.xiaohongshu.com/',
        copyCode: '抱抱羊 全龄成长套 45块 3cm原木',
      },
    ],
  },
];

export function getKitById(kitId: KitId): KitSpec {
  return KITS.find((k) => k.id === kitId) || KITS[0];
}

export function getActiveKitInventory(kitId: KitId): Partial<Record<PieceType, number>> {
  const kit = getKitById(kitId);
  return kit.inventory;
}

export interface AgeGuide {
  age: AgeGroup;
  title: string;
  subtitle: string;
  kitId: KitId;
  summary: string;
  dailyTip: string;
  parentScripts: Array<{ scene: string; say: string; why: string }>;
}

export const AGE_GUIDES: AgeGuide[] = [
  {
    age: '3-4',
    title: '2–4 岁 · 启蒙探索期',
    subtitle: '3cm 大颗粒直觉、1+1=2、一半合体与曲面滚动',
    kitId: 'kit1',
    summary:
      '本阶段不急着背加减口诀，让孩子用 3cm 大颗粒积木“摸”懂大小、相等、一半，以及方块（平平稳稳）和圆柱（会滚动）的区别。',
    dailyTip:
      '建议每次 10 分钟：先玩 2 道「数与数量」互动题，再选 1 张启蒙探索套任务卡，陪孩子用实体木块摆一摆。',
    parentScripts: [
      {
        scene: '孩子把 2 个 1 单位方块放进 2 格长槽时',
        say: '“拿一根 2 单位长条靠在旁边比一比，它们两头是不是一样齐？”',
        why: '用视觉和触觉直接建立 1+1=2 的长度守恒。',
      },
      {
        scene: '对比 1 单位方块和 1 单位圆柱时',
        say: '“把它们轻轻放倒在桌子上推一下，谁会咕噜噜滚走，谁稳稳停在原地？”',
        why: '在真实动作中区分平面与曲面特征，建立最初的立体几何认知。',
      },
      {
        scene: '用两片半单位三角拼成一个方块时',
        say: '“这两片尖尖的小三角转一转贴在一起，变回正方形啦，一片就是半个单位！”',
        why: '直观感知半个 + 半个 = 1 个单位，不靠死记就能理解“一半”。',
      },
    ],
  },
  {
    age: '4-6',
    title: '4–5 岁 · 几何与分数期',
    subtitle: '3 单位拆分、2 单位长圆柱、斜切块与半单位薄片',
    kitId: 'kit2',
    summary:
      '引入全龄成长套里的 3 单位长条、2 单位长圆柱、1 单位斜切块与半单位薄片，让孩子看到“不同形状也能拼出完全一样的总单位数”。',
    dailyTip:
      '建议每次 15 分钟：重点玩「规律测量」与「几何结构」，和孩子玩购物游戏时可以把“1 单位”说成“1 元”。',
    parentScripts: [
      {
        scene: '对比半单位薄片和 1 单位方块时',
        say: '“把两片薄薄的半单位薄片叠在一起，和旁边的 1 单位方块比一比高矮？”',
        why: '从平面面积进阶到三维高度的二等分概念。',
      },
      {
        scene: '玩 3 单位长条拆分时',
        say: '“3 单位长条里放了一根 2 单位长条，剩下的空位刚好放进哪块？换 1 单位圆柱行不行？”',
        why: '自然理解 3 = 2 + 1 与等长代换关系。',
      },
    ],
  },
  {
    age: '5-7',
    title: '5–6 岁 · 空间推理与幼小衔接',
    subtitle: '多角度三视图、多步天平代换与 10 以内分合迁移',
    kitId: 'kit2',
    summary:
      '通过全龄套 45 块完整实木，将平面割补、立体俯视/正视/侧视图、等量代换与一题多解融会贯通，顺利衔接小学一年级核心数感。',
    dailyTip:
      '鼓励孩子在「空间与位置」挑战多角度三视图，并用答题后的 3D 核对器自己验证视角，再在自由拼搭里自创图形考考家长！',
    parentScripts: [
      {
        scene: '做多角度三视图空间题时',
        say: '“先看清底盘红色前边在哪一侧，再把自己想象成小羊站到箭头那里平视过去！”',
        why: '培养以参照物为中心的空间视角转换与心理旋转能力。',
      },
      {
        scene: '用全龄套完成一道开放拼图后',
        say: '“你已经找到一种拼法啦！如果不让用 3 单位长条，还能想出第二种不一样的方法吗？”',
        why: '激发发散式一题多解与条件约束推理。',
      },
    ],
  },
];
