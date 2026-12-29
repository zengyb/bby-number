import {
  ChallengeCard,
  CpaPhase,
  KitId,
  MathModuleId,
  StageId,
} from '../types/moduwood';
import { CHALLENGES_BY_KIT } from './challenges';

/* ==================== 1. 权威科学理论与教育标准背书 ==================== */
export interface ScientificTheoryItem {
  id: string;
  name: string;
  source: string;
  coreIdea: string;
  productLanding: string;
}

export const SCIENTIFIC_THEORIES: ScientificTheoryItem[] = [
  {
    id: 'guideline_cn',
    name: '《3–6 岁儿童学习与发展指南》与 2022 新课标衔接',
    source: '中国教育部权威发展标准',
    coreIdea: '强调在生活和游戏中感知“数、量及数量关系”与“形状与空间关系”，反对学前机械背算式与超前刷竖式。',
    productLanding: '四大阶段严格对齐《指南》3–6 岁发展指标并自然过渡至小学一年级数感/量感要求，所有练习均立足真实操作与生活情境。',
  },
  {
    id: 'lt2',
    name: '数学学习轨迹（Learning Trajectories, LT²）',
    source: 'Clements & Sarama / 美国国家科学院（NRC）与 NAEYC',
    coreIdea: '儿童对每个数学概念的掌握都是循序渐进的认知阶梯（如从瞬时识数 → 逐一点数 → 基数理解 → 数量守恒 → 灵活分解），且数量、空间、几何、测量并行发展。',
    productLanding: '建立「4 阶段 × 6 大能力模块」知识矩阵，且允许跨阶段自由选学，不把不同能力的发展节奏强行捆绑在同一年龄。',
  },
  {
    id: 'cpa',
    name: 'CPA 具象-图示-抽象教学路径与布鲁纳表征理论',
    source: '新加坡数学核心教学法 / Jerome Bruner',
    coreIdea: '所有数学理解均须经历「Concrete 实物动作表征 → Pictorial 图示模型表征 → Abstract 数字符号表征」三步转化。',
    productLanding: '实体 3cm 大颗粒原木积木（C）→ 1:1 打印任务底图与线上可视化托盘（P）→ 实时数感等式、分解图谱与符号推理（A）。',
  },
  {
    id: 'piaget_montessori',
    name: '皮亚杰认知发展理论 & 蒙台梭利数理教具观',
    source: 'Jean Piaget / Maria Montessori',
    coreIdea: '前运算期与具体运算初期儿童依靠感官与动手操作建构守恒与逻辑结构；统一模数、误差可控的实木教具能让抽象倍数“看得见、摸得着”。',
    productLanding: '全系采用 1 单位 = 3cm 统一实体模数与天然木色，用立方体、1–3 单位 长条、圆柱体与斜切块建立真实量感，且不让颜色绑死单一数字。',
  },
  {
    id: 'vygotsky',
    name: '维果茨基最近发展区（ZPD）与脚手架理论',
    source: 'Lev Vygotsky',
    coreIdea: '最有效的学习发生在“在成人适度支持下刚好能够完成的略高挑战区”，支持应随着孩子熟练逐步撤除。',
    productLanding: '每张任务卡配备 L1–L4 认知递进、常见误区预警与分步家长脚手架提示，并以「接触 → 理解 → 迁移」三级标准观察真正内化。',
  },
];

export const CPA_META: Record<CpaPhase, { short: string; label: string; desc: string }> = {
  C: {
    short: 'C 实物操作',
    label: 'Concrete · 具象实物',
    desc: '动手触摸、移动、拼合原木积木，用身体感官建立直接经验。',
  },
  P: {
    short: 'P 图示模型',
    label: 'Pictorial · 图示表征',
    desc: '借助 1:1 底图轮廓、积木格子、天平与点心切分图看清数学结构。',
  },
  A: {
    short: 'A 符号抽象',
    label: 'Abstract · 符号迁移',
    desc: '将操作经验转化为数字分合、比较符号（>/< /=）与等量逻辑推理。',
  },
};

/* ==================== 2. 六大固定核心数学能力模块 ==================== */
export interface MathModuleMeta {
  id: MathModuleId;
  code: string;
  name: string;
  enName: string;
  shortName: string;
  summary: string;
  keywords: string[];
  labTitle: string;
  labSubtitle: string;
  cpaPath: string;
}

export const MATH_MODULES: MathModuleMeta[] = [
  {
    id: 'M1',
    code: '01',
    name: '数与数量',
    enName: 'Number Sense',
    shortName: '数与数量',
    summary: '超越机械背数，建立瞬时识数（Subitizing）、一一对应、基数理解与数量守恒直觉。',
    keywords: ['瞬时识数', '一一对应', '基数理解', '数量比较', '数量守恒'],
    labTitle: '数与数量实验室',
    labSubtitle: '3秒瞬时识数、一眼比大小与数量守恒判断',
    cpaPath: 'C 实物点抓 → P 视觉群组/闪卡 → A 比较符号 > = <',
  },
  {
    id: 'M2',
    code: '02',
    name: '增减与运算',
    enName: 'Operations',
    shortName: '增减运算',
    summary: '先理解数量增减变化与部分-整体分合，再自然过渡到凑五凑十、补数与情境加减。',
    keywords: ['增减变化', '数量分解', '部分与整体', '凑十补数', '生活买单'],
    labTitle: '增减与运算实验室',
    labSubtitle: '小兔子分篮子探索分解 + 抱抱羊小铺凑整找零',
    cpaPath: 'C 分堆合并 → P 篮子分合图/收银台 → A 分合式与加减逆运算',
  },
  {
    id: 'M3',
    code: '03',
    name: '空间与位置',
    enName: 'Spatial Reasoning',
    shortName: '空间位置',
    summary: '积木相比纯数字卡片的核心优势：建立方位参照、网格定位、旋转想象与三视图视角。',
    keywords: ['上下内外', '前后左右', '网格定位', '空间复制', '三视图观察'],
    labTitle: '空间与位置实验室',
    labSubtitle: '原木网格方位寻宝 + 立体搭塔俯视/正视三视图',
    cpaPath: 'C 实体摆位 → P 网格坐标与立体视角图 → A 相对方位与遮挡推理',
  },
  {
    id: 'M4',
    code: '04',
    name: '几何与结构',
    enName: 'Geometry',
    shortName: '几何结构',
    summary: '从平面图形特征与割补，深入到立体几何分解（如 2 直角三棱柱 = 1 立方体）与公平等分。',
    keywords: ['平面特征', '图形割补', '立体分解', '轴对称', '分数等分'],
    labTitle: '几何与结构实验室',
    labSubtitle: '立体拆解重组（三棱柱/大立方体）+ 公平分蛋糕学分数',
    cpaPath: 'C 三棱柱拼合 → P 对角切割与等分模型 → A 等积替换与 1/2·1/3·1/4',
  },
  {
    id: 'M5',
    code: '05',
    name: '规律与测量',
    enName: 'Patterns & Measurement',
    shortName: '规律测量',
    summary: '拆分为“模式规律”与“统一单位测量”两条主线：发现数列数阵规律，并用积木当尺测量长度面积。',
    keywords: ['AB/ABC规律', '数阵补缺', '统一单位测量', '首尾紧挨', '面积覆盖'],
    labTitle: '规律与测量实验室',
    labSubtitle: '用 1 单位原木尺量小汽车/铅笔 + 数列与九宫格数阵推理',
    cpaPath: 'C 紧挨排积木量长度 → P 标尺对齐图/规律列 → A 差值比较与数列规则',
  },
  {
    id: 'M6',
    code: '06',
    name: '逻辑与推理',
    enName: 'Logic & Reasoning',
    shortName: '逻辑推理',
    summary: '从“玩玩具”跃升为“数学思维”：通过多条件分类、找异类与天平多步等量代换训练严谨推理。',
    keywords: ['多属性分类', '找不同规则', '多步天平代换', '条件判断', '一题多解'],
    labTitle: '逻辑与推理实验室',
    labSubtitle: '多步原木天平未知数代换 + 多条件属性逻辑筛选',
    cpaPath: 'C 实体分类配平 → P 双天平线索图 → A 链式代换与集合排除法',
  },
];

export const MATH_MODULE_MAP: Record<MathModuleId, MathModuleMeta> = {
  M1: MATH_MODULES[0],
  M2: MATH_MODULES[1],
  M3: MATH_MODULES[2],
  M4: MATH_MODULES[3],
  M5: MATH_MODULES[4],
  M6: MATH_MODULES[5],
};

/* ==================== 3. 四大权威科学成长阶段（S1–S4） ==================== */
export interface DevelopmentalStageMeta {
  id: StageId;
  order: string;
  name: string;
  ageRef: string;
  authorityAlign: string;
  tagline: string;
  keywords: string[];
  recommendedKitId: KitId;
  safetyNote: string;
  dailyRoutine: string;
  moduleWeights: Record<MathModuleId, number>; // percentage suggestion summing to 100
  coachingScripts: Array<{
    scene: string;
    say: string;
    why: string;
  }>;
}

export const DEVELOPMENTAL_STAGES: DevelopmentalStageMeta[] = [
  {
    id: 'S1',
    order: '阶段一',
    name: '感知萌芽期',
    ageRef: '约 2.5–3.5 岁',
    authorityAlign: '对齐《指南》3 岁前萌芽 & LT² 感知阶段',
    tagline: '不急着认数字符号，先通过看、抓、摆、放感知 1–3 小数量、明显多少与基础方位。',
    keywords: ['瞬时识数 1–3', '一一对应', '上下内外前后', '单属性分类'],
    recommendedKitId: 'kit1',
    safetyNote: '低龄实体操作全部采用 3cm 防吞咽大颗粒原木（1 单位/2 单位 基础块、三角柱与 1 单位圆柱），家长全程陪伴观察。',
    dailyRoutine: '建议每次 8–10 分钟：玩 2 题「M1 瞬时识数」+ 1 题「M3 网格方位」，配合 3–5 块实体积木做“拿一块、数一个”的亲子互动。',
    moduleWeights: { M1: 30, M2: 10, M3: 25, M4: 15, M5: 10, M6: 10 },
    coachingScripts: [
      {
        scene: '孩子拿积木给小动物分点心时',
        say: '“一只小羊拿一块木块，另一只小羊也拿一块，刚刚好每只小羊都有吗？”',
        why: '建立“一一对应”是孩子理解数数与一样多的最底层基础。',
      },
      {
        scene: '只看 2 块或 3 块积木时',
        say: '“不用手指头点，眼睛看一眼，告诉妈妈这里有几块？”',
        why: '在 1–3 范围内启蒙瞬时识数（Subitizing），比机械从 1 背到 20 更有价值。',
      },
      {
        scene: '摆放积木到盒子内外或上下时',
        say: '“把小方块放到长条的上面，再把它藏到长条后面试试看！”',
        why: '用身体动作和空间语言建立最初的空间参照系。',
      },
    ],
  },
  {
    id: 'S2',
    order: '阶段二',
    name: '数量建构期',
    ageRef: '约 3.5–4.5 岁',
    authorityAlign: '对齐《指南》3–4 岁核心指标 & 4–5 岁初期',
    tagline: '理解“最后一个数代表总数（基数）”，掌握 5 以内实物分合、比较多少与基础图形拼合。',
    keywords: ['1–5 基数与守恒', '5 的多种分法', 'AB/AAB 规律', '两片拼方与圆柱'],
    recommendedKitId: 'kit1',
    safetyNote: '此阶段使用 3cm 标准立方体、2 单位长条、对角三角柱与 1 单位圆柱体，通过真实拼合体验“两个一半是一整个”与曲面滚动。',
    dailyRoutine: '建议每次 12 分钟：在「M2 小兔子分篮子」里探索 5 的分法，再打印 1 张 L1/L2 纸质底图让孩子用实体积木填满。',
    moduleWeights: { M1: 25, M2: 15, M3: 20, M4: 15, M5: 15, M6: 10 },
    coachingScripts: [
      {
        scene: '孩子把 5 块积木分到两个篮子后',
        say: '“左边 2 块、右边 3 块，合起来还是 5 块吗？如果不把木块拿走，还能换一种分法吗？”',
        why: '不要求背诵 2+3=5，先让眼睛相信“分法变了、总数守恒不变”。',
      },
      {
        scene: '两堆积木一排摆得松、一排摆得紧时',
        say: '“看起来这一排长一点，但真的是这一排积木更多吗？我们一一对齐比一比！”',
        why: '突破皮亚杰前运算期“以长短代多少”的经典认知误区，建立数量守恒。',
      },
      {
        scene: '用两片直角三棱柱拼方块时',
        say: '“这两片斜斜的木块转一转靠在一起，变成什么形状啦？一片是方块的一半吗？”',
        why: '把几何组合与 1/2 等分直觉融为一体。',
      },
    ],
  },
  {
    id: 'S3',
    order: '阶段三',
    name: '关系分解期',
    ageRef: '约 4.5–5.5 岁',
    authorityAlign: '对齐《指南》4–5 岁核心指标 & 5–6 岁初期',
    tagline: '从单个数量走向“数学关系”：玩透 10 以内分合补数、积木单位测量、图形割补与对称结构。',
    keywords: ['10 以内分合凑十', '积木单位测量', '左右与对称', '图形割补'],
    recommendedKitId: 'kit2',
    safetyNote: '升级使用全龄成长套（含 3 单位长方体、2 单位长圆柱、斜切楔形与 1.5cm 半高薄片），重点引导孩子用完整语言说出自己的思考过程。',
    dailyRoutine: '建议每次 15 分钟：轮换玩「M5 原木尺测量」「M3 多角度三视图」与「M4 几何切分」，周末结合 1:1 底图挑战 L2–L3 任务卡。',
    moduleWeights: { M1: 20, M2: 20, M3: 15, M4: 20, M5: 15, M6: 10 },
    coachingScripts: [
      {
        scene: '用 1 单位原木方块测量小汽车长度时',
        say: '“为什么每一块 3cm 积木要首尾紧挨着、不能留缝隙也不能重叠？”',
        why: '这是小学测量单位教学的核心原理，提前在动手操作中自然悟透。',
      },
      {
        scene: '做凑 10 买单或补数齐平时',
        say: '“一共要 10 元，台上已经有 6 元了，不用从头数，想想 6 和谁是凑 10 好朋友？”',
        why: '从逐一加减升级为基于十进制锚点的补数直觉。',
      },
      {
        scene: '探索多条件分类或对称结构时',
        say: '“你是按照什么秘密规则把它们分成两队的？换一种规则还能怎么分？”',
        why: '训练多属性归类与思维灵活性。',
      },
    ],
  },
  {
    id: 'S4',
    order: '阶段四',
    name: '抽象迁移期',
    ageRef: '约 5.5–7 岁 · 幼小衔接',
    authorityAlign: '对齐《指南》5–6 岁 & 2022 课标第一学段衔接',
    tagline: '打通具体操作与抽象思维：熟练运用加减逆运算、多步天平代换、多角度立体三视图与多条件问题解决。',
    keywords: ['多策略运算与找零', '多步天平代换', '俯/正/侧三视图', '一题多解'],
    recommendedKitId: 'kit2',
    safetyNote: '鼓励孩子当“小老师”，用自由拼搭设计原创图形并导出 1:1 底图反过来考家长，完成高阶输出迁移。',
    dailyRoutine: '建议每次 15–20 分钟：挑战「M6 多步天平推理」「M3 多角度三视图与 3D 核对」与「M2 小铺找零」，每周用能力成长档案复盘一次迁移情况。',
    moduleWeights: { M1: 15, M2: 20, M3: 15, M4: 20, M5: 15, M6: 15 },
    coachingScripts: [
      {
        scene: '解两步原木天平代换题时',
        say: '“我们先不急着算答案，第一步可以把 3 单位长条换成什么？第二步再换成什么？”',
        why: '用直观的实物替换孕育中学代数方程的“等量代换”底层思维。',
      },
      {
        scene: '观察立体积木塔并判断俯视/正视/侧视图时',
        say: '“先看清珊瑚红前缘在哪一侧，再顺着小羊或小鸟的箭头方向想象看到的轮廓，答完点开 3D 旋转验证！”',
        why: '发展三维空间表征与心理旋转能力，这是高年级立体几何的关键预测指标。',
      },
      {
        scene: '孩子解出一道开放拼搭题后',
        say: '“你已经找到了一种完美拼法！如果不让用 3 单位长条，还能想出第二种不一样的方法吗？”',
        why: '让孩子体会“数学问题常有多种合法解法，但每种都必须满足条件约束”。',
      },
    ],
  },
];

export const STAGE_MAP: Record<StageId, DevelopmentalStageMeta> = {
  S1: DEVELOPMENTAL_STAGES[0],
  S2: DEVELOPMENTAL_STAGES[1],
  S3: DEVELOPMENTAL_STAGES[2],
  S4: DEVELOPMENTAL_STAGES[3],
};

export function kitIdToDefaultStage(kitId: KitId): StageId {
  if (kitId === 'kit1') return 'S2';
  return 'S3';
}

/* ==================== 4. 完整课程知识图谱 & 儿童能力评估观察项（4阶段 × 6模块） ==================== */
export interface CurriculumSkillNode {
  id: string;
  stageId: StageId;
  moduleId: MathModuleId;
  topic: string;
  goal: string;
  prerequisite: string;
  cpa: CpaPhase;
  observeTip: string; // How parent judges L2/L3 mastery
  l1Task: string;
  l4Challenge: string;
  recommendedAction: 'lab' | 'workshop';
}

export const CURRICULUM_SKILL_NODES: CurriculumSkillNode[] = [
  // ==================== S1 · 感知萌芽期 (约 2.5–3.5 岁) ====================
  {
    id: 'S1_M1_1',
    stageId: 'S1',
    moduleId: 'M1',
    topic: '1–3 瞬时识数（Subitizing）',
    goal: '不必逐一点数，眼睛看一眼即可说出 1、2、3 块积木的数量。',
    prerequisite: '能区分“一个”与“很多”。',
    cpa: 'C',
    observeTip: '随机摆出 1–3 块积木（换不同朝向），孩子 2 秒内能准确说出数量。',
    l1Task: '拿 1 块和 2 块积木给孩子看并同时报数。',
    l4Challenge: '遮住 3 块积木闪现 2 秒，不用数直接说出有几块。',
    recommendedAction: 'lab',
  },
  {
    id: 'S1_M1_2',
    stageId: 'S1',
    moduleId: 'M1',
    topic: '手口一致与一一对应',
    goal: '做到“拿一块说一个数”，并能给每只小动物正好配 1 块积木。',
    prerequisite: '能跟随大人点数 1–3。',
    cpa: 'C',
    observeTip: '给 3 只玩偶分积木时，不重复也不漏分。',
    l1Task: '家长示范摆 1 只小羊配 1 块积木。',
    l4Challenge: '玩偶数量变多或排成弯队，仍能一一配齐。',
    recommendedAction: 'lab',
  },
  {
    id: 'S1_M1_3',
    stageId: 'S1',
    moduleId: 'M1',
    topic: '明显的多与少感知',
    goal: '直观分辨两堆差异明显的积木哪边多、哪边少。',
    prerequisite: '感知集合概念。',
    cpa: 'P',
    observeTip: '面对 1 块与 4 块、2 块与 5 块时能立刻指出哪盘更多。',
    l1Task: '左右手各放 1 块和 4 块让孩子挑选多的一边。',
    l4Challenge: '换成大小不同的积木块数比较，仍能按块数分辨多少。',
    recommendedAction: 'lab',
  },
  {
    id: 'S1_M2_1',
    stageId: 'S1',
    moduleId: 'M2',
    topic: '增加 1 个与减少 1 个',
    goal: '在实物操作中感受“添上 1 块变多了、拿走 1 块变少了”。',
    prerequisite: '识别 1–3 数量。',
    cpa: 'C',
    observeTip: '原有 2 块添 1 块知道变成 3 块，拿走 1 块知道变回 2 块。',
    l1Task: '在孩子注视下往盘里放 1 块或拿走 1 块。',
    l4Challenge: '小兔子原有 3 块，藏走 1 块后能猜出还剩几块。',
    recommendedAction: 'lab',
  },
  {
    id: 'S1_M2_2',
    stageId: 'S1',
    moduleId: 'M2',
    topic: '两小堆合并感知',
    goal: '把 1 块和 2 块推到一起，直观体会“合起来总数变大”。',
    prerequisite: '理解增加 1 个。',
    cpa: 'C',
    observeTip: '合并两堆小木块后能数出合起来一共有几块。',
    l1Task: '双手把左右两块积木推到盘子中间靠在一起。',
    l4Challenge: '用生活故事表达“小羊拿 2 块，妈妈又给 1 块，一共 3 块”。',
    recommendedAction: 'lab',
  },
  {
    id: 'S1_M3_1',
    stageId: 'S1',
    moduleId: 'M3',
    topic: '上下与内外空间方位',
    goal: '准确听懂并执行“放在上面/下面、放进盒里/拿到盒外”。',
    prerequisite: '日常身体空间感知。',
    cpa: 'C',
    observeTip: '不靠大人手势指点，单听口头指令即可放到正确上下/内外位置。',
    l1Task: '把小方块放到大扁块上面或放进收纳盘里。',
    l4Challenge: '说出某块积木在另一块积木的上面还是下面。',
    recommendedAction: 'lab',
  },
  {
    id: 'S1_M3_2',
    stageId: 'S1',
    moduleId: 'M3',
    topic: '前后空间方位',
    goal: '能把积木放到小动物或参照物的前面或后面。',
    prerequisite: '理解上下与内外。',
    cpa: 'P',
    observeTip: '面对网格图时能准确区分参照物的前方与后方。',
    l1Task: '把积木摆在小羊正面方向当小桌子。',
    l4Challenge: '根据连续两步口令摆放前后队列。',
    recommendedAction: 'lab',
  },
  {
    id: 'S1_M4_1',
    stageId: 'S1',
    moduleId: 'M4',
    topic: '方形、长条与三角形识别',
    goal: '按外观形状匹配正方块、长方条与三角块。',
    prerequisite: '视觉形状辨认。',
    cpa: 'C',
    observeTip: '从混合积木中准确挑出所有三角形或正方块。',
    l1Task: '把相同形状的原木块配对放在一起。',
    l4Challenge: '把积木转个角度斜放后，仍能认出是三角形或正方形。',
    recommendedAction: 'workshop',
  },
  {
    id: 'S1_M4_2',
    stageId: 'S1',
    moduleId: 'M4',
    topic: '两块积木简单拼合',
    goal: '动手把两块 1 单位方块靠齐拼成一根长条，体验组合变化。',
    prerequisite: '基本抓握与对齐能力。',
    cpa: 'C',
    observeTip: '能独立把两块积木边对边对齐，无明显错位。',
    l1Task: '自由把两块方块靠在一起变成小火车。',
    l4Challenge: '把拼好的 2 块与一根 2 单位长条靠在一起比一比是否一样长。',
    recommendedAction: 'workshop',
  },
  {
    id: 'S1_M5_1',
    stageId: 'S1',
    moduleId: 'M5',
    topic: '长短与高矮直观感知',
    goal: '将两根木条或两座积木塔并排比较，指出谁更长/更高。',
    prerequisite: '感知物体大小差异。',
    cpa: 'C',
    observeTip: '比较时开始知道把底端对齐再看另一端。',
    l1Task: '把 1 单位方块和 3 单位长条并排放在桌面对比。',
    l4Challenge: '搭一座比家长更高的积木塔。',
    recommendedAction: 'lab',
  },
  {
    id: 'S1_M5_2',
    stageId: 'S1',
    moduleId: 'M5',
    topic: '简单交替重复感知',
    goal: '感受“浅色、深色、浅色、深色”的节拍交替。',
    prerequisite: '能分辨两种不同木色或形状。',
    cpa: 'P',
    observeTip: '在家长摆好前 4 块后，能接上第 5 块正确的积木。',
    l1Task: '跟着念“方块、长条、方块、长条”一起排队。',
    l4Challenge: '换两种新积木自己摆出交替小火车。',
    recommendedAction: 'lab',
  },
  {
    id: 'S1_M6_1',
    stageId: 'S1',
    moduleId: 'M6',
    topic: '单一属性分类（木色或形状）',
    goal: '按木色深浅或按形状把散落积木分成两堆。',
    prerequisite: '能辨认基础颜色与形状。',
    cpa: 'C',
    observeTip: '分类过程中不中途换标准，能把同一类归在一起。',
    l1Task: '把所有带斜面的积木挑出来放一边。',
    l4Challenge: '找出混在一堆方块里的那一块三角形“小捣蛋”。',
    recommendedAction: 'lab',
  },

  // ==================== S2 · 数量建构期 (约 3.5–4.5 岁) ====================
  {
    id: 'S2_M1_1',
    stageId: 'S2',
    moduleId: 'M1',
    topic: '1–5 基数理解与扩至 10 点数',
    goal: '明白数到最后一个数字就代表整堆的总数，不再重新从头数。',
    prerequisite: '能手口一致点数 1–3。',
    cpa: 'C',
    observeTip: '数完 5 块后问“一共有几块”，能直接回答“5 块”而非重数一遍。',
    l1Task: '按指令从盒中准确取出 4 块或 5 块积木。',
    l4Challenge: '随意打乱这 5 块的队形后，不重数也知道还是 5 块。',
    recommendedAction: 'lab',
  },
  {
    id: 'S2_M1_2',
    stageId: 'S2',
    moduleId: 'M1',
    topic: '一样多与数量比较',
    goal: '能用一一对应或整体量感判断两盘积木“更多、更少、一样多”。',
    prerequisite: '理解明显多与少。',
    cpa: 'P',
    observeTip: '两盘形状不同但总面积相等时（如 2 单位对 1 单位+1 单位）能判断一样多。',
    l1Task: '把两组积木上下对齐排成两行比多少。',
    l4Challenge: '不数数，一眼比出不同组合的两盘原木谁更大。',
    recommendedAction: 'lab',
  },
  {
    id: 'S2_M2_1',
    stageId: 'S2',
    moduleId: 'M2',
    topic: '5 以内数量分解（小兔子分篮子）',
    goal: '把 3、4、5 块积木分成两部分，发现同一个总数有多种分法。',
    prerequisite: '掌握 1–5 基数概念。',
    cpa: 'P',
    observeTip: '能独立摆出 5 的至少 2 种分法（如 1+4 和 2+3）并明白总数不变。',
    l1Task: '把 5 块积木随意分进左右两个小篮子并数各几块。',
    l4Challenge: '不重复不遗漏地找出 5 的全部 4 种分篮方法。',
    recommendedAction: 'lab',
  },
  {
    id: 'S2_M2_2',
    stageId: 'S2',
    moduleId: 'M2',
    topic: '5 以内实物增减与凑五',
    goal: '在买单或装车故事中完成 5 以内添补或拿走操作。',
    prerequisite: '感知增加 1 个和减少 1 个。',
    cpa: 'P',
    observeTip: '已有 3 块想凑到 5 块时，能准确拿出 2 块补齐。',
    l1Task: '根据故事情节往托盘里放入或拿走指定块数。',
    l4Challenge: '抱抱羊小铺买 5 元玩具，已知付了 2 元，直接挑出 3 元木块。',
    recommendedAction: 'lab',
  },
  {
    id: 'S2_M3_1',
    stageId: 'S2',
    moduleId: 'M3',
    topic: '旁边、中间与一层结构复制',
    goal: '理解“紧挨旁边”“两块之间”，并照着图卡复制简单一层造型。',
    prerequisite: '掌握上下内外前后。',
    cpa: 'P',
    observeTip: '对照 3–4 块积木的平面图示，能准确复刻出相同位置关系。',
    l1Task: '把 3 单位长条放进两块小方块的中间。',
    l4Challenge: '看一眼 3 块积木的队列，盖住后再靠记忆搭出来。',
    recommendedAction: 'lab',
  },
  {
    id: 'S2_M4_1',
    stageId: 'S2',
    moduleId: 'M4',
    topic: '两片相同图形拼成整体（0.5+0.5=1）',
    goal: '用两个等腰直角三棱柱斜边互嵌拼成一个标准正方形/立方体。',
    prerequisite: '能识别正方形和三角形。',
    cpa: 'C',
    observeTip: '通过旋转调整方向，独立把两片三棱柱拼合成严丝合缝的立方体。',
    l1Task: '把两片三棱柱分开观察再贴在一起。',
    l4Challenge: '在 1:1 纸质底图上用三棱柱和方块混合填满 4 单位正方形。',
    recommendedAction: 'workshop',
  },
  {
    id: 'S2_M4_2',
    stageId: 'S2',
    moduleId: 'M4',
    topic: '平面图形分类与一半感知',
    goal: '按直边/斜边分类图形，并理解把蛋糕平均切给 2 人每人得 1/2。',
    prerequisite: '识别基本形状。',
    cpa: 'P',
    observeTip: '能指认出平分 2 份后每一半必须一样大。',
    l1Task: '把长条蛋糕从正中间切开分成相等两份。',
    l4Challenge: '判断两种切法哪一种才是公平的一半（1/2）。',
    recommendedAction: 'lab',
  },
  {
    id: 'S2_M5_1',
    stageId: 'S2',
    moduleId: 'M5',
    topic: 'AB 与 AAB 节拍规律接龙',
    goal: '识别两拍或三拍重复规律并补全缺失的积木。',
    prerequisite: '简单交替感知。',
    cpa: 'P',
    observeTip: '能口头说出“两块一样的、一块不一样的”循环节并正确接龙。',
    l1Task: '接续已排好的 ABAB 积木队列。',
    l4Challenge: '自己创造一条 AAB 规律队让家长猜下一块。',
    recommendedAction: 'lab',
  },
  {
    id: 'S2_M5_2',
    stageId: 'S2',
    moduleId: 'M5',
    topic: '直接比较两座塔与长度差感知',
    goal: '将两根长条或两座塔对齐底端，看出高出或短了 1–2 块。',
    prerequisite: '感知明显长短高矮。',
    cpa: 'C',
    observeTip: '懂得把起点对齐再比长短，知道给矮塔添几块就一样高。',
    l1Task: '把 1 单位、2 单位和 3 单位长条左端对齐比长短。',
    l4Challenge: '用积木补齐短的那一根让两根一样长。',
    recommendedAction: 'lab',
  },
  {
    id: 'S2_M6_1',
    stageId: 'S2',
    moduleId: 'M6',
    topic: '单步等量替换与找不同',
    goal: '理解“1 根 2 单位长条可以换成 2 颗 1 单位方块”，并能找出不合群积木。',
    prerequisite: '单一属性分类与 1–5 计数。',
    cpa: 'P',
    observeTip: '在单步天平题中能把 1 根长条替换成 2 颗小方块算出总数。',
    l1Task: '用天平线索验证 1 根 2 单位刚好平 2 颗 1 单位。',
    l4Challenge: '面对 1 根 2 单位加 1 颗 1 单位，能不靠摆实物直接说出等于 3 颗 1 单位。',
    recommendedAction: 'lab',
  },

  // ==================== S3 · 关系分解期 (约 4.5–5.5 岁) ====================
  {
    id: 'S3_M1_1',
    stageId: 'S3',
    moduleId: 'M1',
    topic: '1–10 有序数数与数量守恒',
    goal: '10 以内数数不重不漏，深刻理解“排列形状或疏密变化不改变数量”。',
    prerequisite: '掌握 1–5 基数理解。',
    cpa: 'P',
    observeTip: '面对 6 块摆成宽排与 6 块堆成方块，能坚定说出一样多并解释原因。',
    l1Task: '将 6 块积木先排长队、再拼矩形，对比前后块数。',
    l4Challenge: '不用逐个点数，一眼判断两盘不同排列组合的面积大小关系。',
    recommendedAction: 'lab',
  },
  {
    id: 'S3_M1_2',
    stageId: 'S3',
    moduleId: 'M1',
    topic: '快速识数与相差多少',
    goal: '一眼识别 1–5 不同排列，并能说出两组积木“相差几块”。',
    prerequisite: '能比较更多与更少。',
    cpa: 'P',
    observeTip: '不再只说“左边多”，能准确说出“左边比右边多 2 块”。',
    l1Task: '将 5 块与 3 块并排一一对齐，数出多出来的部分。',
    l4Challenge: '闪卡模式下快速估出两盘积木的差值。',
    recommendedAction: 'lab',
  },
  {
    id: 'S3_M2_1',
    stageId: 'S3',
    moduleId: 'M2',
    topic: '10 以内分解组合与凑十补数',
    goal: '熟练掌握 6–10 的多种分合与“凑十好朋友”（如 6+4=10、7+3=10）。',
    prerequisite: '掌握 5 以内数量分解。',
    cpa: 'A',
    observeTip: '在 10 元买单或 10 格木槽中，看到 7 能快速想到差 3。',
    l1Task: '用 8 块或 10 块原木在双篮子里尝试多种分法。',
    l4Challenge: '抱抱羊小铺 10 元凑整买单，看已付组合直接选出补数木块。',
    recommendedAction: 'lab',
  },
  {
    id: 'S3_M2_2',
    stageId: 'S3',
    moduleId: 'M2',
    topic: '部分与整体及加减逆向联系',
    goal: '体会“部分 + 部分 = 整体”与“整体 − 部分 = 另一部分”的对应关系。',
    prerequisite: '掌握 5 以内增减变化。',
    cpa: 'A',
    observeTip: '知道 4+3=7 时，也能顺势推出 7 拿走 3 剩下 4。',
    l1Task: '拼满 6 单位区域后拿走其中一根 2 单位，观察剩余空位。',
    l4Challenge: '连续经历先添再拿的混合情境，准确算出最后数量。',
    recommendedAction: 'lab',
  },
  {
    id: 'S3_M3_1',
    stageId: 'S3',
    moduleId: 'M3',
    topic: '左右相对位置与网格定位',
    goal: '在 3×3 或 4×4 网格中准确执行“左边、右边、斜上方、中间”定位指令。',
    prerequisite: '掌握上下前后旁边。',
    cpa: 'P',
    observeTip: '不混淆自身左右，能按两步相对位置指令精准点击目标格。',
    l1Task: '找出中心积木正上方与右侧紧挨的格子。',
    l4Challenge: '根据“在小羊左边 1 格且在方块下方”双条件精准定位。',
    recommendedAction: 'lab',
  },
  {
    id: 'S3_M3_2',
    stageId: 'S3',
    moduleId: 'M3',
    topic: '图形旋转 90°/180° 与空间对称',
    goal: '明白积木旋转或镜像后仍是同一形状，并能补全左右对称结构。',
    prerequisite: '能复制一层简单结构。',
    cpa: 'P',
    observeTip: '在工坊中能主动旋转/镜像楔形或三角块使斜边精准咬合。',
    l1Task: '把斜切楔形旋转 90° 和 180° 观察轮廓变化。',
    l4Challenge: '完成左右轴对称任务底图，左右两侧积木一一镜像呼应。',
    recommendedAction: 'workshop',
  },
  {
    id: 'S3_M4_1',
    stageId: 'S3',
    moduleId: 'M4',
    topic: '图形特征、割补与 1/2·1/3·1/4 等分',
    goal: '观察多边形边角特征，用割补思路理解平行四边形/梯形及基础分数等分。',
    prerequisite: '掌握两片三角拼正方形。',
    cpa: 'P',
    observeTip: '能把 6 单位或 8 单位整体公平分成 3 份（1/3）或 4 份（1/4）并选出对应木块。',
    l1Task: '用不同积木组合铺满 8 单位大扁板。',
    l4Challenge: '通过移动斜角把平行四边形在脑海中“割补”成长方形。',
    recommendedAction: 'lab',
  },
  {
    id: 'S3_M5_1',
    stageId: 'S3',
    moduleId: 'M5',
    topic: '用统一积木单位测量长度与面积覆盖',
    goal: '用 1 单位原木方块紧挨排列测量物品长度，并比较不同区域谁的覆盖面积更大。',
    prerequisite: '会底端对齐直接比较长短。',
    cpa: 'P',
    observeTip: '理解测量必须“单位统一、起点对齐、首尾紧挨无空隙”。',
    l1Task: '数出小汽车旁边紧挨排了几块 1 单位原木方块。',
    l4Challenge: '量出两件物品各自有几块积木长，并说出长出几块。',
    recommendedAction: 'lab',
  },
  {
    id: 'S3_M5_2',
    stageId: 'S3',
    moduleId: 'M5',
    topic: 'ABC 循环、递增数列与 3×3 九宫格',
    goal: '发现三拍循环、每次加减 1 单位的阶梯规律及 3×3 每行每列不重复规则。',
    prerequisite: '掌握 AB/AAB 规律。',
    cpa: 'P',
    observeTip: '能独立说出空位处为什么放这一块，而不靠碰运气蒙选。',
    l1Task: '补全 1 单位→2 单位→3 单位→4 单位→? 递增积木楼梯。',
    l4Challenge: '完成 3×3 原木数独九宫格补缺。',
    recommendedAction: 'lab',
  },
  {
    id: 'S3_M6_1',
    stageId: 'S3',
    moduleId: 'M6',
    topic: '双步天平代换与多属性分类',
    goal: '结合两条平衡线索推算等量关系，或同时按木色+形状两个条件筛选积木。',
    prerequisite: '能完成单步等量替换。',
    cpa: 'A',
    observeTip: '能按“先换中间量、再换目标量”两步口述推理过程。',
    l1Task: '同时满足“长度大于 1 单位”且“不是圆柱”的积木筛选。',
    l4Challenge: '从 1 扁块 = 2 长条、1 长条 = 2 方块推出 1 扁块 + 1 长条等于几颗方块。',
    recommendedAction: 'lab',
  },

  // ==================== S4 · 抽象迁移期 (约 5.5–7 岁 · 幼小衔接) ====================
  {
    id: 'S4_M1_1',
    stageId: 'S4',
    moduleId: 'M1',
    topic: '10–20 数量估计与多组排序',
    goal: '借助 5 单位/10 单位组合锚点快速估计 10 以上组合数量，并支持倒数、跳数与排序。',
    prerequisite: '熟练掌握 10 以内数数与守恒。',
    cpa: 'A',
    observeTip: '面对多块 3 单位/2 单位组合能利用 5/10 锚点一眼估出总量大小。',
    l1Task: '用 3 单位+2 单位凑成 5 单位，再凑两排建立 10 单位视觉标杆。',
    l4Challenge: '3 秒闪卡精准判断 6–10 单位之间仅差 半单位 或 1 单位的两盘大小。',
    recommendedAction: 'lab',
  },
  {
    id: 'S4_M2_1',
    stageId: 'S4',
    moduleId: 'M2',
    topic: '10–20 多策略加减与 10 元找零',
    goal: '灵活运用凑十法、交换律（3+2=2+3）与加减互逆完成小铺找零和 12+ 结账。',
    prerequisite: '熟练掌握 10 以内分合补数。',
    cpa: 'A',
    observeTip: '面对“商品 7 元、实付 10 元”能迅速用 7+3=10 算出找零 3 元。',
    l1Task: '用两根 5 单位标尺模拟 10 元付账与找零。',
    l4Challenge: '不用掰手指，用两种不同策略口算 12 元多块结账。',
    recommendedAction: 'lab',
  },
  {
    id: 'S4_M3_1',
    stageId: 'S4',
    moduleId: 'M3',
    topic: '多角度立体三视图（俯/正/左右侧视）与 3D 核对',
    goal: '从正上方、正前方与左右两侧观察立体积木塔，精准判断二维投影轮廓并数清隐藏底座。',
    prerequisite: '理解平面定位与旋转。',
    cpa: 'P',
    observeTip: '看清珊瑚红前缘与角色箭头后，能独立选出对应方向视图，并在 3D 核对器中旋转验证。',
    l1Task: '在三视图答题后的 3D 核对器中依次切换俯视、正视、左右侧视观察。',
    l4Challenge: '不看实物，直接判断复杂多层积木塔的左侧视与右侧视图轮廓。',
    recommendedAction: 'lab',
  },
  {
    id: 'S4_M4_1',
    stageId: 'S4',
    moduleId: 'M4',
    topic: '立体几何分解（三棱柱组立方体 / 8块大立方体）',
    goal: '理解 2 个全等直角三棱柱可拼成立方体、8 个小立方体组成 2×2×2 大立方体及等积变形。',
    prerequisite: '掌握平面图形割补。',
    cpa: 'C',
    observeTip: '能解释“为什么改变立体组合方式，总块数/体积并没有改变”。',
    l1Task: '在 3D 演示中观察 2×2×2 大立方体的上下两层结构。',
    l4Challenge: '不看参考图独立推断大立方体缺几块或用半高薄片组合等体积立体。',
    recommendedAction: 'workshop',
  },
  {
    id: 'S4_M4_2',
    stageId: 'S4',
    moduleId: 'M4',
    topic: '复合多边形面积与分数迁移',
    goal: '用“大框减切角”的逆向思维求不规则图形面积，灵活处理 12 单位的 1/3、1/4 等分。',
    prerequisite: '掌握基础 1/2、1/4 概念。',
    cpa: 'A',
    observeTip: '能口述“4×4=16 格切掉 4 个半格等于 14 格”之类的减法面积思路。',
    l1Task: '挑战工坊 L3 八边形或梯形对称底图。',
    l4Challenge: '自由设计原创对称图案并导出 1:1 底图考考家长。',
    recommendedAction: 'workshop',
  },
  {
    id: 'S4_M5_1',
    stageId: 'S4',
    moduleId: 'M5',
    topic: '等和数阵、倍增数列与差值测量',
    goal: '推导每行等和的 3×3 数阵规律、翻倍数列（0.5→1→2→4→8），并用统一单位记录长度差。',
    prerequisite: '掌握 ABC 规律与基础单位测量。',
    cpa: 'A',
    observeTip: '先从前两排总结出每排固定总和，再倒推第三排缺失块。',
    l1Task: '用积木测量两件物品并记录相差几块单位长度。',
    l4Challenge: '独立破解“两两凑 6”或“3×3 等和数阵”高阶规律题。',
    recommendedAction: 'lab',
  },
  {
    id: 'S4_M6_1',
    stageId: 'S4',
    moduleId: 'M6',
    topic: '链式方程代换与多条件一题多解',
    goal: '结合多组等量线索求解未知组合，并在多约束条件下探索同一目标的多种合法解法。',
    prerequisite: '掌握双步天平替换与多属性分类。',
    cpa: 'A',
    observeTip: '遇到新问题能主动列出条件清单逐条检查，并能给出至少两种合理解法。',
    l1Task: '解出含 3 条线索的复合天平推理题。',
    l4Challenge: '在同时满足 3 个限制条件的筛选或搭建挑战中一次过关。',
    recommendedAction: 'lab',
  },
];

/* ==================== 5. 为 45 张工坊任务卡生成标准化教学卡元数据 ==================== */
export interface PedagogicalCardDetail {
  moduleId: MathModuleId;
  stageId: StageId;
  cpa: CpaPhase;
  story: string;
  l1ToL4: {
    L1: string;
    L2: string;
    L3: string;
    L4: string;
  };
  commonMistake: string;
  scaffoldHint: string;
  masteryCriteria: string[];
}

export function getChallengePedagogy(ch: ChallengeCard): PedagogicalCardDetail {
  const concept = ch.mathConcept || '';
  const desc = ch.desc || '';

  // Map to one of the 6 core modules accurately
  let moduleId: MathModuleId = 'M4';
  if (/对称|镜像|轴|方向|位置/.test(concept + ch.title)) {
    moduleId = 'M3';
  } else if (/守恒|等长|计数|凑|加减|阶梯|方程|代换|10|5/.test(concept + ch.title)) {
    moduleId = /阶梯|凑|方程|代换/.test(concept + ch.title) ? 'M2' : 'M1';
  } else if (/规律|测量|面积|铺砖/.test(concept + ch.title)) {
    moduleId = /面积|铺砖/.test(concept + ch.title) ? 'M5' : 'M4';
  } else if (/多解|逻辑|推理|条件/.test(concept + ch.title)) {
    moduleId = 'M6';
  }

  // Map to authoritative S1–S4 developmental stage (2-kit structure)
  let stageId: StageId = 'S2';
  if (ch.kitId === 'kit1') {
    stageId = ch.level === 1 ? 'S1' : 'S2';
  } else {
    stageId = ch.level <= 2 ? 'S3' : 'S4';
  }

  const cpa: CpaPhase = ch.level === 1 ? 'C' : ch.level === 2 ? 'P' : 'A';

  const story =
    ch.level === 1
      ? `抱抱羊要铺好一块 ${ch.targetArea} 个单位的原木小地毯「${ch.title}」，快挑出合适的积木严丝合缝盖满它吧！`
      : ch.level === 2
      ? `森林设计师给抱抱羊出了一道「${ch.title}」图纸（共 ${ch.targetArea} 个单位），需要动脑搭配不同形状才能正好铺平。`
      : `终极挑战来啦！工程师抱抱羊邀请你按规则完成「${ch.title}」（共 ${ch.targetArea} 个单位），看看能否发现隐藏的数学秘密。`;

  const commonMistake = /三角|斜|梯形|菱形|八边形/.test(ch.title + desc)
    ? '孩子常把半单位三角的斜边朝外放导致露出边界，或忽略旋转 90°/180° 才能互嵌拼平。'
    : /圆柱|滚木/.test(ch.title + desc)
    ? '孩子可能误以为圆形底面无法放进方格，其实 1 单位圆柱和 1 单位方块占用的格子大小完全一致。'
    : /只能|至少|不用|不同/.test(desc)
    ? '孩子容易只顾把轮廓填满，忘记任务中“限定块数”或“不使用某块”的条件约束。'
    : '孩子常把积木摆得超过虚线框或留出小缝隙，误以为“大概盖住”就完成了。';

  const scaffoldHint = /三角|斜|梯形|菱形|八边形/.test(ch.title + desc)
    ? '先让孩子把长方形主体铺好，再开启「提示分割线」观察斜角处的三角形方向，鼓励亲手点击「旋转」试一试。'
    : '不要直接替孩子放积木，先指着剩余的空白格子问：“这里还空着几个单位？哪一根积木刚好能填进去？”（沟通时也可把“单位”换成“元”或“步”）';

  const l1ToL4 = {
    L1: `感知探索：先自由拿取几块积木放进 ${ch.targetArea} 个单位虚线框，感受边框大小。`,
    L2: `指令操作：按要求完成精准覆盖（${ch.desc}），不超出也不留缝。`,
    L3: `关系发现：数一数已用积木的总单位数是否刚好等于 ${ch.targetArea} 个单位，说说它们怎么凑成整体。`,
    L4: `迁移挑战：清空托盘，换一种不同的积木组合再拼一遍，也可以把“单位”换成“元”玩购物凑数游戏！`,
  };

  const masteryCriteria = [
    `不超出边界、不留空隙地完成 ${ch.targetArea} 个单位轮廓覆盖`,
    `能用自己的话解释所用积木为什么合起来正好等于 ${ch.targetArea} 个单位`,
    `撤去分割提示线或换到 1:1 实体纸卡上仍能独立复现`,
  ];

  return {
    moduleId,
    stageId,
    cpa,
    story,
    l1ToL4,
    commonMistake,
    scaffoldHint,
    masteryCriteria,
  };
}

/* ==================== 6. 按「成长阶段 × 六大模块」编排实木拼搭任务卡 ==================== */

const CHALLENGE_BY_ID: Record<string, ChallengeCard> = Object.values(CHALLENGES_BY_KIT)
  .flat()
  .reduce<Record<string, ChallengeCard>>((acc, ch) => {
    acc[ch.id] = ch;
    return acc;
  }, {});

/**
 * 28 张 3cm 实木拼搭闯关任务卡统一收归至 4 阶段 × 6 模块体系：
 * - S1–S2 精准匹配「启蒙探索套（kit1）」的 4 种基础构型（含 1u 圆柱）
 * - S3–S4 全面解锁「全龄成长套（kit2）」的全部 8 种构型（含 3u 长方体、2u 圆柱、楔形与半高薄片）
 */
export const STAGE_MODULE_CHALLENGE_IDS: Record<StageId, Record<MathModuleId, string[]>> = {
  S1: {
    M1: ['k1_01', 'k1_05'],
    M2: ['k1_01', 'k1_04'],
    M3: ['k1_02', 'k1_07'],
    M4: ['k1_01', 'k1_02', 'k1_03', 'k1_05'],
    M5: ['k1_03', 'k1_04'],
    M6: ['k1_01', 'k1_03'],
  },
  S2: {
    M1: ['k1_05', 'k1_06'],
    M2: ['k1_04', 'k1_10'],
    M3: ['k1_07', 'k1_09'],
    M4: ['k1_06', 'k1_07', 'k1_08', 'k1_09', 'k1_10', 'k1_11'],
    M5: ['k1_10', 'k1_11'],
    M6: ['k1_06', 'k1_11'],
  },
  S3: {
    M1: ['k2_02', 'k2_08'],
    M2: ['k2_01', 'k2_04', 'k2_05'],
    M3: ['k1_12', 'k2_06'],
    M4: ['k2_01', 'k2_02', 'k2_03', 'k2_05', 'k2_06', 'k2_07', 'k2_08', 'k2_09'],
    M5: ['k2_04', 'k2_07', 'k2_08'],
    M6: ['k2_03', 'k2_05'],
  },
  S4: {
    M1: ['k2_10', 'k2_12'],
    M2: ['k2_10', 'k2_11', 'k2_12'],
    M3: ['k2_13', 'k2_15', 'k2_16'],
    M4: ['k2_10', 'k2_11', 'k2_12', 'k2_13', 'k2_14', 'k2_15', 'k2_16'],
    M5: ['k2_11', 'k2_12', 'k2_14'],
    M6: ['k2_10', 'k2_13', 'k2_16'],
  },
};

export function getStageModuleChallenges(stageId: StageId, moduleId: MathModuleId): ChallengeCard[] {
  const ids = STAGE_MODULE_CHALLENGE_IDS[stageId]?.[moduleId] || [];
  return ids.map((id) => CHALLENGE_BY_ID[id]).filter(Boolean);
}

export function getStageModuleChallengeIds(stageId: StageId, moduleId: MathModuleId): string[] {
  return STAGE_MODULE_CHALLENGE_IDS[stageId]?.[moduleId] || [];
}

export function getStageUniqueChallengeIds(stageId: StageId): string[] {
  const byMod = STAGE_MODULE_CHALLENGE_IDS[stageId];
  if (!byMod) return [];
  const set = new Set<string>();
  Object.values(byMod).forEach((ids) => ids.forEach((id) => set.add(id)));
  return Array.from(set);
}

export function getChallengeById(challengeId: string): ChallengeCard | undefined {
  return CHALLENGE_BY_ID[challengeId];
}

