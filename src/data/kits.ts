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
    label: '欧洲榉木',
    fill: '#E6C491',
    stroke: '#AE804D',
    grain: '#CFA269',
    hex3d: 0xe6c491,
  },
  maple: {
    label: '北美硬枫',
    fill: '#F0DEC0',
    stroke: '#BC9B6C',
    grain: '#DBC199',
    hex3d: 0xf0dec0,
  },
  cherry: {
    label: '美国樱桃木',
    fill: '#CF8558',
    stroke: '#8E4E29',
    grain: '#B46A3E',
    hex3d: 0xcf8558,
  },
  walnut: {
    label: '北美黑胡桃',
    fill: '#75533E',
    stroke: '#4B3224',
    grain: '#5D402F',
    hex3d: 0x75533e,
  },
};

export const PIECE_DEFS: Record<PieceType, PieceDef> = {
  cube_1u: {
    id: 'cube_1u',
    name: '1u 立方体',
    shortName: '1u 方块',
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
    tagline: '3cm 核心基准块，所有长度与数感测量的起点',
  },
  bar_2u: {
    id: 'bar_2u',
    name: '2u 长方体',
    shortName: '2u 长条',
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
    tagline: '等于 2 个 1u 立方体并排，建立 1+1=2 倍数直觉',
  },
  bar_3u: {
    id: 'bar_3u',
    name: '3u 长方体',
    shortName: '3u 长条',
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
    tagline: '实木最长 9cm 基准条，解锁 3、6、9 拆分与 1/3 概念',
  },
  tri_half: {
    id: 'tri_half',
    name: '对角三角柱',
    shortName: '三角 0.5u',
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
    tagline: '2 个对角三角柱斜边互嵌 = 1 个完整 1u 立方体',
  },
  cyl_1u: {
    id: 'cyl_1u',
    name: '1u 圆柱体',
    shortName: '1u 圆柱',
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
    tagline: '直径 3cm、高 3cm 的曲面柱体，体验“曲面会滚动”与 1u 等高',
  },
  cyl_2u: {
    id: 'cyl_2u',
    name: '2u 圆柱体',
    shortName: '2u 长圆柱',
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
    tagline: '直径 3cm、长 6cm 滚木长圆柱，与 2u 长方体等长、适合搭桥墩与滚轮',
  },
  wedge_1u: {
    id: 'wedge_1u',
    name: '2u 斜切楔形',
    shortName: '楔形 1u',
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
    tagline: '2u 长方体斜切一半，2 个互嵌还原 2u，单块面积等于 1u 立方体',
  },
  tile_half: {
    id: 'tile_half',
    name: '1/2 半高薄片',
    shortName: '薄片 0.5u',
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
    tagline: '1.5cm 半高胡桃木薄片，2 片叠放刚好等于 1 块 3cm 立方体高度',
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
    tip: '先用 2 颗 1u 立方体拼成 2u 长条，再摸一摸 1u 圆柱与对角三角柱，让孩子通过手感建立数感与形状认知。',
    priceText: '¥168',
    totalCount: 20,
    highlights: '1u/2u 基础块 + 对角三角 + 1u 圆柱 · 20 块大颗粒',
    consumerSummary:
      '专为 2–4 岁低龄启蒙打造，全部采用 3cm 防吞咽大颗粒实木。配置 1u 立方体、2u 长方体、对角三角柱与 1u 圆柱体 4 种核心构型，完美承接 S1–S2 阶段数数、守恒、一半拼合与“平面 vs 曲面”认知任务卡。',
    boxSpec: '含 24×18cm（8×6u）原木托盘 · 4 种基础构型 · 共 20 块',
    milestones: [
      '通过 2 个 3cm 立方体 = 1 根 6cm 长方体，亲手感知 1+1=2 长度守恒',
      '用 2 个对角三角柱互嵌成正方形，自然启蒙“一半 + 一半 = 1”',
      '引入 Ø3×3cm 实木 1u 圆柱体，对比直面与曲面滚动特征',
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
    tip: '全龄套补齐 3u 长条、2u 长圆柱、斜切楔形与 1.5cm 半高薄片，可尝试同轮廓一题多解，或切到 3D 观察立体堆叠！',
    priceText: '¥328',
    totalCount: 45,
    highlights: '全 8 种构型（含 3u 长条、2u 圆柱、斜切楔形、半高薄片）· 45 块',
    consumerSummary:
      '从 2 岁启蒙一路玩到幼小衔接的一步到位旗舰方案！在启蒙套基础上补齐 3u 樱桃木长条、2u 长圆柱、2u 斜切楔形与 1/2 半高薄片并扩充数量至 45 块，完整解锁 S1–S4 全套几何、分数、测量、规律与 3D 空间任务卡。',
    boxSpec: '含 24×18cm（8×6u）原木双层收纳盘 · 全部 8 种构型 · 共 45 块',
    milestones: [
      '补齐 9cm（3u）樱桃木长条，玩透 3、6、9、12 拆分与 1/3 分数感',
      '新增 Ø3×6cm 2u 长圆柱与 1u 圆柱配套，实现滚木桥、柱廊与 2 倍等长探究',
      '配备 2u 斜切楔形（2:1 斜坡）与 1.5cm 半高薄片，打通立体等积与轴对称迁移',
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
      '本阶段不急着背加减口诀，让孩子用 3cm 大颗粒积木“摸”懂大小、相等、一半，以及立方体（平平稳稳）和圆柱体（会滚动）的区别。',
    dailyTip:
      '建议每次 10 分钟：先玩 2 道「数与数量」互动题，再选 1 张启蒙探索套任务卡，陪孩子打印 1:1 底图用实体木块盖满。',
    parentScripts: [
      {
        scene: '孩子把 2 个 1u 方块放进 2u 格子时',
        say: '“拿一根 2u 长条靠在旁边比一比，它们两头是不是一样齐？”',
        why: '用视觉和触觉直接建立 1+1=2 的长度守恒。',
      },
      {
        scene: '对比 1u 立方体和 1u 圆柱体时',
        say: '“把它们轻轻放倒在桌子上推一下，谁会咕噜噜滚走，谁稳稳停在原地？”',
        why: '在真实动作中区分平面与曲面特征，建立最初的立体几何认知。',
      },
      {
        scene: '用两片三角柱拼成一个方块时',
        say: '“这两块尖尖的小三角转一转贴在一起，变回正方形啦，一片就是一半！”',
        why: '直观感知 0.5 + 0.5 = 1，不靠死记就能理解“一半”。',
      },
    ],
  },
  {
    age: '4-6',
    title: '4–5 岁 · 几何与分数期',
    subtitle: '3u 拆分、2u 长圆柱、斜切楔形与 1.5cm 半高薄片',
    kitId: 'kit2',
    summary:
      '引入全龄成长套里的 3u 樱桃木长条、2u 长圆柱、斜切楔形与 1.5cm 半高薄片，让孩子看到“不同形状也能拼出完全一样的总量”。',
    dailyTip:
      '建议每次 15 分钟：重点玩「规律测量」与「几何结构」，多用 3D 立体视角观察 2 片 1.5cm 薄片叠高等于 1 块 3cm 立方体。',
    parentScripts: [
      {
        scene: '对比 1.5cm 半高薄片和 3cm 立方体时',
        say: '“把两片薄薄的胡桃木叠在一起，和旁边的 3cm 立方体比一比高矮？”',
        why: '从平面面积进阶到三维高度的 1/2 等分概念。',
      },
      {
        scene: '玩 3u 长条与 2u 长圆柱拆分时',
        say: '“3u 长条里放了一根 2u 长条，剩下的空位刚好放进哪块？换 1u 圆柱行不行？”',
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
        say: '“先看看珊瑚红前缘在哪一边，再把自己想象成小羊站到箭头那里平视过去！”',
        why: '培养以参照物为中心的空间视角转换与心理旋转能力。',
      },
      {
        scene: '用全龄套完成一道开放拼图后',
        say: '“你已经找到一种拼法啦！如果不让用 3u 长条，还能想出第二种不一样的方法吗？”',
        why: '激发发散式一题多解与条件约束推理。',
      },
    ],
  },
];
