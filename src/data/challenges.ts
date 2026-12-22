import { ChallengeCard, KitId } from '../types/moduwood';

export const LEVEL_META: Record<1 | 2 | 3, { label: string; short: string; stars: string }> = {
  1: { label: 'L1 入门', short: '入门', stars: '★' },
  2: { label: 'L2 进阶', short: '进阶', stars: '★★' },
  3: { label: 'L3 挑战', short: '挑战', stars: '★★★' },
};

/**
 * 28 official 1:1 wooden block challenge cards on the 8×6 tray (24×18cm, 1u = 3×3×3cm).
 * - kit1 (启蒙探索套, 20块, 4种构型: cube_1u×8, bar_2u×4, tri_half×4, cyl_1u×4): 12 cards (S1–S2)
 * - kit2 (全龄成长套, 45块, 全8种构型: +bar_3u×4, cyl_2u×3, wedge_1u×4, tile_half×4): 16 cards (S3–S4)
 * All bounding boxes stay within w <= 6u (18cm) and h <= 5u (15cm) for guaranteed 1:1 A4 printing.
 */
export const CHALLENGES_BY_KIT: Record<KitId, ChallengeCard[]> = {
  // ==================== 启蒙探索套：2–4 岁（12 张 · S1–S2） ====================
  kit1: [
    {
      id: 'k1_01',
      kitId: 'kit1',
      level: 1,
      title: '两个方块变长条',
      mathConcept: '1 + 1 = 2 等长守恒',
      desc: '用 2 个「1u 立方体」严丝合缝填满 2×1（6cm）长槽，不用整根 2u 长方体，感受 1 + 1 = 2。',
      parentPrompt: '让孩子拿一根 2u 长条靠在拼好的两个 3cm 方块旁边比一比：“不用数，它们是不是一样长？”',
      targetPoly: [
        [3, 2],
        [5, 2],
        [5, 3],
        [3, 3],
      ],
      targetArea: 2,
      hintLines: [[[4, 2], [4, 3]]],
      solutionPieces: [
        { type: 'cube_1u', x: 3, y: 2, rot: 0 },
        { type: 'cube_1u', x: 4, y: 2, rot: 0 },
      ],
      checkExtra: (ps) =>
        ps.some((p) => p.type === 'bar_2u')
          ? { ok: false, msg: '试试拿掉整根 2u 长方体，用 2 个 1u 立方体拼出同样长度！' }
          : { ok: true, msg: '太棒了！2 个 3cm 立方体刚好等于 1 根 6cm（2u）长方体！' },
    },
    {
      id: 'k1_02',
      kitId: 'kit1',
      level: 1,
      title: '两片三角合一体',
      mathConcept: '0.5 + 0.5 = 1 一半直觉',
      desc: '把 2 个「对角三角柱」互嵌进 1×1（3×3cm）方格内，感受“一半 + 一半 = 完整 1u”。',
      parentPrompt: '问问孩子：“把一块正方形饼干斜着切一刀，这两块三角合起来还是原来的饼干吗？”',
      targetPoly: [
        [3, 2],
        [4, 2],
        [4, 3],
        [3, 3],
      ],
      targetArea: 1,
      hintLines: [[[3, 3], [4, 2]]],
      solutionPieces: [
        { type: 'tri_half', x: 3, y: 2, rot: 0 },
        { type: 'tri_half', x: 3, y: 2, rot: 180 },
      ],
      checkExtra: (ps) =>
        ps.filter((p) => p.type === 'tri_half').length < 2
          ? { ok: false, msg: '请用 2 个「对角三角柱」拼成一个完整的 1u 正方形哦！' }
          : { ok: true, msg: '成功合体！0.5u + 0.5u = 1u，这就是“一半”的秘密！' },
    },
    {
      id: 'k1_03',
      kitId: 'kit1',
      level: 1,
      title: '小羊滚木桥（3u）',
      mathConcept: '曲面与平面等长组合',
      desc: '铺满 3×1（9cm）小木桥，要求至少放入 1 个「1u 圆柱体」，感受圆柱与方块共享 3cm 模数！',
      parentPrompt: '拿出实体 1u 圆柱和 1u 立方体并排比一比：“虽然圆柱圆圆的会滚动，但它的直径和方块边长都是 3cm！”',
      targetPoly: [
        [2, 2],
        [5, 2],
        [5, 3],
        [2, 3],
      ],
      targetArea: 3,
      hintLines: [
        [[4, 2], [4, 3]],
      ],
      solutionPieces: [
        { type: 'bar_2u', x: 2, y: 2, rot: 0 },
        { type: 'cyl_1u', x: 4, y: 2, rot: 0 },
      ],
      checkExtra: (ps) =>
        !ps.some((p) => p.type === 'cyl_1u')
          ? { ok: false, msg: '记得放进至少 1 个圆圆的「1u 圆柱体」做小桥圆木桩哦！' }
          : { ok: true, msg: '小羊顺利过桥！2u 长条 + 1u 圆柱刚好铺满 9cm（3u）桥面！' },
    },
    {
      id: 'k1_04',
      kitId: 'kit1',
      level: 1,
      title: '拼出 12cm 小火车',
      mathConcept: '4 的加法分解',
      desc: '用 2u 长方体、1u 立方体或 1u 圆柱体接力拼出 4×1（12cm）小火车，体验 4 = 2+2 或 2+1+1！',
      parentPrompt: '拼完后可以继续问：“除了你刚才的拼法，还能换另一种积木组合搭出一样长的小火车吗？”',
      targetPoly: [
        [2, 2],
        [6, 2],
        [6, 3],
        [2, 3],
      ],
      targetArea: 4,
      hintLines: [[[4, 2], [4, 3]]],
      solutionPieces: [
        { type: 'bar_2u', x: 2, y: 2, rot: 0 },
        { type: 'bar_2u', x: 4, y: 2, rot: 0 },
      ],
      checkExtra: (ps) =>
        ps.length < 2
          ? { ok: false, msg: '请用 2 块以上的积木接力拼满 4u 小火车！' }
          : { ok: true, msg: '小火车发车！你用多块积木搭出了 4u（12cm）等长！' },
    },
    {
      id: 'k1_05',
      kitId: 'kit1',
      level: 1,
      title: '认识 4u 小广场',
      mathConcept: '2×2 正方形面积守恒',
      desc: '用 2u 长方体或 1u 小块铺满 2×2（6×6cm）正方形广场，体会“细长 4u”与“方形 4u”一样大。',
      parentPrompt: '引导孩子对比刚才的 4×1 小火车和现在的 2×2 广场：“形状变了，用的积木总量还是 4u 吗？”',
      targetPoly: [
        [3, 2],
        [5, 2],
        [5, 4],
        [3, 4],
      ],
      targetArea: 4,
      hintLines: [[[3, 3], [5, 3]]],
      solutionPieces: [
        { type: 'bar_2u', x: 3, y: 2, rot: 0 },
        { type: 'bar_2u', x: 3, y: 3, rot: 0 },
      ],
      checkExtra: () => ({ ok: true, msg: '完美铺满 4u 广场！同样大小的正方形有好多种拼法。' }),
    },
    {
      id: 'k1_06',
      kitId: 'kit1',
      level: 2,
      title: '守恒与“一半”',
      mathConcept: '混合形状面积守恒',
      desc: '铺满 2×2 正方形（4u），要求至少使用 2 个「对角三角柱」参与拼合！',
      parentPrompt: '可以让孩子先摆 3 个 1u 方块留出一个空角，再问：“这最后 1 格空位，需要几个小三角来填满？”',
      targetPoly: [
        [3, 2],
        [5, 2],
        [5, 4],
        [3, 4],
      ],
      targetArea: 4,
      hintLines: [
        [[4, 2], [4, 4]],
        [[3, 3], [5, 3]],
        [[4, 4], [5, 3]],
      ],
      solutionPieces: [
        { type: 'bar_2u', x: 3, y: 2, rot: 0 },
        { type: 'cube_1u', x: 3, y: 3, rot: 0 },
        { type: 'tri_half', x: 4, y: 3, rot: 0 },
        { type: 'tri_half', x: 4, y: 3, rot: 180 },
      ],
      checkExtra: (ps) =>
        ps.filter((p) => p.type === 'tri_half').length < 2
          ? { ok: false, msg: '面积够了，请至少换入 2 个对角三角柱！' }
          : { ok: true, msg: '面积守恒达成！三角柱与方块混拼同样等于 4u！' },
    },
    {
      id: 'k1_07',
      kitId: 'kit1',
      level: 2,
      title: '圆柱双柱拱门（4u）',
      mathConcept: '对称圆柱结构',
      desc: '铺满 U 形拱门框架（共 4u），要求左右两根立柱脚下各放 1 个「1u 圆柱体」！',
      parentPrompt: '让孩子观察左右对称：“左边 1 根圆木柱，右边 1 根圆木柱，顶上架一根 2u 横梁！”',
      targetPoly: [
        [3, 1],
        [5, 1],
        [5, 3],
        [3, 3],
      ],
      targetArea: 4,
      hintLines: [
        [[3, 2], [5, 2]],
        [[4, 2], [4, 3]],
      ],
      solutionPieces: [
        { type: 'bar_2u', x: 3, y: 1, rot: 0 },
        { type: 'cyl_1u', x: 3, y: 2, rot: 0 },
        { type: 'cyl_1u', x: 4, y: 2, rot: 0 },
      ],
      checkExtra: (ps) =>
        ps.filter((p) => p.type === 'cyl_1u').length < 2
          ? { ok: false, msg: '请放入至少 2 个「1u 圆柱体」做对称圆木柱！' }
          : { ok: true, msg: '稳固的圆柱小门搭好啦！2u 横梁 + 2 个 1u 圆柱 = 4u！' },
    },
    {
      id: 'k1_08',
      kitId: 'kit1',
      level: 2,
      title: '构造大直角三角形',
      mathConcept: '相似三角形拼组',
      desc: '利用「对角三角柱」与「1u 立方体」，精准拼出虚线内的 2u 等腰直角大三角形。',
      parentPrompt: '启发观察：“先看看直角角落放什么最稳？两条斜边上应该放哪一种积木？”',
      targetPoly: [
        [3, 2],
        [5, 2],
        [3, 4],
      ],
      targetArea: 2,
      hintLines: [
        [[4, 2], [4, 3]],
        [[3, 3], [4, 3]],
      ],
      solutionPieces: [
        { type: 'cube_1u', x: 3, y: 2, rot: 0 },
        { type: 'tri_half', x: 4, y: 2, rot: 0 },
        { type: 'tri_half', x: 3, y: 3, rot: 0 },
      ],
      checkExtra: () => ({ ok: true, msg: '几何直觉满分！2 个小三角 + 1 个立方体 = 大直角三角形！' }),
    },
    {
      id: 'k1_09',
      kitId: 'kit1',
      level: 2,
      title: '小船梯形（4u）',
      mathConcept: '对称斜坡与梯形',
      desc: '拼出两边 45° 斜坡的小船梯形（上底 3u、下底 5u、高 1u），体会斜边如何收口。',
      parentPrompt: '数一数：“船头和船尾各是一个半格三角，合起来刚好是 1 格，加上船身 3 格一共是几格？”',
      targetPoly: [
        [2, 2],
        [5, 2],
        [6, 3],
        [1, 3],
      ],
      targetArea: 4,
      hintLines: [
        [[2, 2], [2, 3]],
        [[5, 2], [5, 3]],
      ],
      solutionPieces: [
        { type: 'tri_half', x: 1, y: 2, rot: 180 },
        { type: 'bar_2u', x: 2, y: 2, rot: 0 },
        { type: 'cube_1u', x: 4, y: 2, rot: 0 },
        { type: 'tri_half', x: 5, y: 2, rot: 270 },
      ],
      checkExtra: () => ({ ok: true, msg: '漂亮的小船梯形！两头各一个 0.5u 三角，加中间 3u = 4u！' }),
    },
    {
      id: 'k1_10',
      kitId: 'kit1',
      level: 2,
      title: '6u 积木小花园',
      mathConcept: '6 的组合拆分',
      desc: '严丝合缝铺满 3×2 矩形（6u），要求至少包含 1 根 2u 长方体、1 个 1u 圆柱体和 2 个三角柱。',
      parentPrompt: '鼓励孩子先把 2u 长条和圆柱放好，再数一数还剩几格空地需要用三角填补。',
      targetPoly: [
        [2, 2],
        [5, 2],
        [5, 4],
        [2, 4],
      ],
      targetArea: 6,
      hintLines: [
        [[4, 2], [4, 4]],
        [[2, 3], [5, 3]],
      ],
      solutionPieces: [
        { type: 'bar_2u', x: 2, y: 2, rot: 0 },
        { type: 'bar_2u', x: 2, y: 3, rot: 0 },
        { type: 'tri_half', x: 4, y: 2, rot: 0 },
        { type: 'tri_half', x: 4, y: 2, rot: 180 },
        { type: 'cyl_1u', x: 4, y: 3, rot: 0 },
      ],
      checkExtra: (ps) => {
        if (!ps.some((p) => p.type === 'bar_2u')) return { ok: false, msg: '请至少放入 1 根 2u 长方体哦！' };
        if (!ps.some((p) => p.type === 'cyl_1u')) return { ok: false, msg: '请至少放入 1 个 1u 圆柱体做花园小石墩！' };
        if (ps.filter((p) => p.type === 'tri_half').length < 2)
          return { ok: false, msg: '请至少使用 2 个对角三角柱哦！' };
        return { ok: true, msg: '6u 小花园铺好啦，圆木、长条与三角柱完美协作！' };
      },
    },
    {
      id: 'k1_11',
      kitId: 'kit1',
      level: 3,
      title: '双倍广场（8u）',
      mathConcept: '2 倍面积与三角代换',
      desc: '铺满 4×2 大矩形（8u），要求至少用到 4 个「对角三角柱」来替代 2 个立方体！',
      parentPrompt: '引导思考：“2 个小三角能凑出 1 个方块，那 4 个小三角可以变出几个方块呢？”',
      targetPoly: [
        [2, 2],
        [6, 2],
        [6, 4],
        [2, 4],
      ],
      targetArea: 8,
      hintLines: [
        [[4, 2], [4, 4]],
        [[2, 3], [6, 3]],
      ],
      solutionPieces: [
        { type: 'bar_2u', x: 2, y: 2, rot: 0 },
        { type: 'bar_2u', x: 2, y: 3, rot: 0 },
        { type: 'bar_2u', x: 4, y: 2, rot: 0 },
        { type: 'tri_half', x: 4, y: 3, rot: 0 },
        { type: 'tri_half', x: 4, y: 3, rot: 180 },
        { type: 'tri_half', x: 5, y: 3, rot: 0 },
        { type: 'tri_half', x: 5, y: 3, rot: 180 },
      ],
      checkExtra: (ps) =>
        ps.filter((p) => p.type === 'tri_half').length < 4
          ? { ok: false, msg: '请再多用一些三角柱，达到至少 4 个对角三角柱！' }
          : { ok: true, msg: '太厉害了！4 个 0.5u 三角刚好代换了 2u 面积！' },
    },
    {
      id: 'k1_12',
      kitId: 'kit1',
      level: 3,
      title: '斜边平行四边形',
      mathConcept: '斜向图形与割补直觉',
      desc: '拼出倾斜的 4u 平行四边形！观察左右斜边是如何用 4 个对角三角柱和 2 个方块对齐的。',
      parentPrompt: '如果觉得难，可以先点开「分割线」提示，让孩子先把中间两个方块站稳，再给左右装上斜角。',
      targetPoly: [
        [4, 2],
        [6, 2],
        [4, 4],
        [2, 4],
      ],
      targetArea: 4,
      hintLines: [
        [[4, 2], [4, 4]],
        [[3, 3], [5, 3]],
      ],
      solutionPieces: [
        { type: 'tri_half', x: 3, y: 2, rot: 180 },
        { type: 'cube_1u', x: 4, y: 2, rot: 0 },
        { type: 'tri_half', x: 5, y: 2, rot: 0 },
        { type: 'tri_half', x: 2, y: 3, rot: 180 },
        { type: 'cube_1u', x: 3, y: 3, rot: 0 },
        { type: 'tri_half', x: 4, y: 3, rot: 0 },
      ],
      checkExtra: () => ({ ok: true, msg: '高阶几何解锁！斜着的平行四边形面积也是稳稳的 4u！' }),
    },
  ],

  // ==================== 全龄成长套：2–6 岁全阶段进阶（16 张 · S3–S4） ====================
  kit2: [
    {
      id: 'k2_01',
      kitId: 'kit2',
      level: 1,
      title: '认识“3”的分解',
      mathConcept: '3 的拆分与 1/3 基元',
      desc: '不用整根 3u 长方体，用其他积木组合填满 3×1（9cm）区域，体会 3 = 2+1 或 1+1+1。',
      parentPrompt: '问孩子：“如果 3 格长条里已经放了一根 2 格长条，剩下的空位刚好装得下谁？”',
      targetPoly: [
        [2, 2],
        [5, 2],
        [5, 3],
        [2, 3],
      ],
      targetArea: 3,
      hintLines: [[[4, 2], [4, 3]]],
      solutionPieces: [
        { type: 'bar_2u', x: 2, y: 2, rot: 0 },
        { type: 'cube_1u', x: 4, y: 2, rot: 0 },
      ],
      checkExtra: (ps) =>
        ps.some((p) => p.type === 'bar_3u')
          ? { ok: false, msg: '试试不用整根 3u 长方体，把它拆开来拼！' }
          : { ok: true, msg: '解锁 3 的分解！这是学习 1/3 和 6 等分的基础。' },
    },
    {
      id: 'k2_02',
      kitId: 'kit2',
      level: 1,
      title: '圆柱接力双倍长（4u）',
      mathConcept: '2u 圆柱 = 2 × 1u 圆柱',
      desc: '用「2u 圆柱体」和「1u 圆柱体」共同铺满 4×1（12cm）滚木轨道，体验 2 + 1 + 1 = 4！',
      parentPrompt: '对比 1 根 2u 长圆柱和 2 颗 1u 短圆柱：“把两颗短圆柱头尾接在一起，是不是刚好等于一根长圆柱？”',
      targetPoly: [
        [2, 2],
        [6, 2],
        [6, 3],
        [2, 3],
      ],
      targetArea: 4,
      hintLines: [
        [[4, 2], [4, 3]],
        [[5, 2], [5, 3]],
      ],
      solutionPieces: [
        { type: 'cyl_2u', x: 2, y: 2, rot: 0 },
        { type: 'cyl_1u', x: 4, y: 2, rot: 0 },
        { type: 'cyl_1u', x: 5, y: 2, rot: 0 },
      ],
      checkExtra: (ps) => {
        if (!ps.some((p) => p.type === 'cyl_2u')) return { ok: false, msg: '请放入至少 1 根「2u 圆柱体」哦！' };
        if (!ps.some((p) => p.type === 'cyl_1u')) return { ok: false, msg: '再搭配至少 1 颗「1u 圆柱体」一起接力！' };
        return { ok: true, msg: '滚木轨道拼好啦！2u 长圆柱与 2 个 1u 圆柱长度完美一致！' };
      },
    },
    {
      id: 'k2_03',
      kitId: 'kit2',
      level: 1,
      title: '斜切楔形复原术',
      mathConcept: '斜切 1u = 立方体 1u',
      desc: '用 2 个「2u 斜切楔形」互嵌，严丝合缝拼回一块完整的 2×1（6×3cm）长方体！',
      parentPrompt: '对比 1 个 1u 方块和 1 个斜切楔形：“长长尖尖的楔形和方方块块，谁的体积更大？其实一模一样大！”',
      targetPoly: [
        [3, 2],
        [5, 2],
        [5, 3],
        [3, 3],
      ],
      targetArea: 2,
      hintLines: [[[3, 3], [5, 2]]],
      solutionPieces: [
        { type: 'wedge_1u', x: 3, y: 2, rot: 0 },
        { type: 'wedge_1u', x: 3, y: 2, rot: 180 },
      ],
      checkExtra: (ps) =>
        ps.filter((p) => p.type === 'wedge_1u').length < 2
          ? { ok: false, msg: '请使用 2 个「2u 斜切楔形」拼出这块 2u 长方体！' }
          : { ok: true, msg: '复原成功！每个 2u 斜切楔形的体积正好等于 1 个 3cm 立方体！' },
    },
    {
      id: 'k2_04',
      kitId: 'kit2',
      level: 1,
      title: '凑五小尺子（5u）',
      mathConcept: '5 的补数 3+2 = 2+2+1',
      desc: '铺满 5×1（15cm）长槽！实木最长只有 3u，看看怎样用 3u、2u 或 1u 优雅凑出 5u！',
      parentPrompt: '问孩子：“最长木条是 3u，先放进一根 3u 后，剩下的空位刚好需要多长的木条？”（3 + 2 = 5）',
      targetPoly: [
        [1, 2],
        [6, 2],
        [6, 3],
        [1, 3],
      ],
      targetArea: 5,
      hintLines: [[[4, 2], [4, 3]]],
      solutionPieces: [
        { type: 'bar_3u', x: 1, y: 2, rot: 0 },
        { type: 'bar_2u', x: 4, y: 2, rot: 0 },
      ],
      checkExtra: () => ({ ok: true, msg: '凑 5 成功！3u + 2u = 5u（15cm），换 2+2+1 也可以哦！' }),
    },
    {
      id: 'k2_05',
      kitId: 'kit2',
      level: 1,
      title: '6u 的两等分与三等分',
      mathConcept: '6 的因数与等分',
      desc: '铺满 3×2 区域（6u），至少使用 2 种不同型号的积木来体验等分组合。',
      parentPrompt: '引导发现：“6 既可以横着分成 2 排 3u（每人一半），也能竖着分成 3 排 2u（每人 1/3）！”',
      targetPoly: [
        [2, 2],
        [5, 2],
        [5, 4],
        [2, 4],
      ],
      targetArea: 6,
      hintLines: [[[2, 3], [5, 3]]],
      solutionPieces: [
        { type: 'bar_3u', x: 2, y: 2, rot: 0 },
        { type: 'bar_2u', x: 2, y: 3, rot: 0 },
        { type: 'cube_1u', x: 4, y: 3, rot: 0 },
      ],
      checkExtra: (ps) =>
        new Set(ps.map((p) => p.type)).size < 2
          ? { ok: false, msg: '请混合至少 2 种不同形状的积木来铺满 6u 哦！' }
          : { ok: true, msg: '很棒！6u 既可以分成 2 个 3u，也可以分成 3 个 2u！' },
    },
    {
      id: 'k2_06',
      kitId: 'kit2',
      level: 2,
      title: '缓坡等腰大三角（2u）',
      mathConcept: '轴对称与镜像变换',
      desc: '把 2 个「2u 斜切楔形」背靠背拼接，构造底边 4u、高 1u 的宽阔等腰三角形！',
      parentPrompt: '提示孩子使用底部的「镜像」按钮，观察左右两片楔形像照镜子一样对称合拢。',
      targetPoly: [
        [4, 2],
        [6, 3],
        [2, 3],
      ],
      targetArea: 2,
      hintLines: [[[4, 2], [4, 3]]],
      solutionPieces: [
        { type: 'wedge_1u', x: 2, y: 2, rot: 180 },
        { type: 'wedge_1u', x: 4, y: 2, rot: 180, flip: true },
      ],
      checkExtra: () => ({ ok: true, msg: '镜像拼形成功！观察两个直角楔形如何拼出轴对称大三角！' }),
    },
    {
      id: 'k2_07',
      kitId: 'kit2',
      level: 2,
      title: '3u 铁路小火车（6u）',
      mathConcept: '3 + 2 + 1 = 6 连续相加',
      desc: '铺满 6×1（18cm）超长铁轨，要求同时用到「3u 长方体」「2u 圆柱体」和「1u 圆柱体」！',
      parentPrompt: '让孩子按长度排排队：“3u 最长、2u 居中、1u 最短，3 + 2 + 1 合起来刚好是 6u（18cm）！”',
      targetPoly: [
        [1, 2],
        [7, 2],
        [7, 3],
        [1, 3],
      ],
      targetArea: 6,
      hintLines: [
        [[4, 2], [4, 3]],
        [[6, 2], [6, 3]],
      ],
      solutionPieces: [
        { type: 'bar_3u', x: 1, y: 2, rot: 0 },
        { type: 'cyl_2u', x: 4, y: 2, rot: 0 },
        { type: 'cyl_1u', x: 6, y: 2, rot: 0 },
      ],
      checkExtra: (ps) => {
        if (!ps.some((p) => p.type === 'bar_3u')) return { ok: false, msg: '请放入 1 根 3u 樱桃木长方体做车头！' };
        if (!ps.some((p) => p.type === 'cyl_2u')) return { ok: false, msg: '请放入 1 根 2u 圆柱体做油罐车厢！' };
        if (!ps.some((p) => p.type === 'cyl_1u')) return { ok: false, msg: '请放入 1 颗 1u 圆柱体做车尾！' };
        return { ok: true, msg: '鸣笛发车！3 + 2 + 1 = 6u（18cm）铁路列车组装完毕！' };
      },
    },
    {
      id: 'k2_08',
      kitId: 'kit2',
      level: 2,
      title: '九宫格面积（9u）',
      mathConcept: '3 × 3 平方数认知',
      desc: '铺满 3×3 正方形（9u），要求必须用到至少 1 根「3u 长方体」与 2 个斜切块（三角或楔形）。',
      parentPrompt: '让孩子看看 3×3 正方形每排有几格、一共有几排，体会“三个 3 合起来是 9”。',
      targetPoly: [
        [2, 1],
        [5, 1],
        [5, 4],
        [2, 4],
      ],
      targetArea: 9,
      hintLines: [
        [[2, 2], [5, 2]],
        [[2, 3], [5, 3]],
      ],
      solutionPieces: [
        { type: 'bar_3u', x: 2, y: 1, rot: 0 },
        { type: 'bar_2u', x: 2, y: 2, rot: 0 },
        { type: 'tri_half', x: 4, y: 2, rot: 0 },
        { type: 'tri_half', x: 4, y: 2, rot: 180 },
        { type: 'bar_3u', x: 2, y: 3, rot: 0 },
      ],
      checkExtra: (ps) => {
        const has3 = ps.some((p) => p.type === 'bar_3u');
        const cuts = ps.filter((p) => p.type === 'tri_half' || p.type === 'wedge_1u').length;
        if (!has3) return { ok: false, msg: '请放入至少 1 根 3u 长方体！' };
        if (cuts < 2) return { ok: false, msg: '请再加入至少 2 个斜切块（对角三角柱或斜切楔形）！' };
        return { ok: true, msg: '9u 九宫格达成！3×3 的平面面积感清晰建立！' };
      },
    },
    {
      id: 'k2_09',
      kitId: 'kit2',
      level: 2,
      title: '长斜平行四边形（4u）',
      mathConcept: '割补法求平行四边形面积',
      desc: '用 2 个「2u 斜切楔形」做左右斜角，中间嵌入 2u 长条或圆柱，拼出 4u 长斜平行四边形！',
      parentPrompt: '问孩子：“如果把左边的楔形挪到最右边扣上去，它是不是就变成一个 4×1 的大长条了？”',
      targetPoly: [
        [3, 2],
        [7, 2],
        [5, 3],
        [1, 3],
      ],
      targetArea: 4,
      hintLines: [
        [[3, 2], [3, 3]],
        [[5, 2], [5, 3]],
      ],
      solutionPieces: [
        { type: 'wedge_1u', x: 1, y: 2, rot: 180 },
        { type: 'bar_2u', x: 3, y: 2, rot: 0 },
        { type: 'wedge_1u', x: 5, y: 2, rot: 0 },
      ],
      checkExtra: () => ({ ok: true, msg: '巧妙利用 2:1 斜角！这正是割补法求平行四边形面积的雏形！' }),
    },
    {
      id: 'k2_10',
      kitId: 'kit2',
      level: 2,
      title: '十格阵锚点（10u）',
      mathConcept: '满十结构与 5+5=10',
      desc: '铺满 5×2 十格阵（10u），要求至少使用 5 块积木，探索两排凑 5 合体变 10 的秘密！',
      parentPrompt: '告诉孩子这个 5×2 框就是数学里的“十格阵”，每排都是 3+2=5，两排合起来就是 10！',
      targetPoly: [
        [1, 2],
        [6, 2],
        [6, 4],
        [1, 4],
      ],
      targetArea: 10,
      hintLines: [
        [[1, 3], [6, 3]],
        [[4, 2], [4, 4]],
      ],
      solutionPieces: [
        { type: 'bar_3u', x: 1, y: 2, rot: 0 },
        { type: 'bar_2u', x: 4, y: 2, rot: 0 },
        { type: 'bar_2u', x: 1, y: 3, rot: 0 },
        { type: 'bar_2u', x: 3, y: 3, rot: 0 },
        { type: 'cube_1u', x: 5, y: 3, rot: 0 },
      ],
      checkExtra: (ps) =>
        ps.length < 5
          ? { ok: false, msg: '请使用至少 5 块积木组合出 10u，尝试更丰富的拆分！' }
          : { ok: true, msg: '10u 十格阵满格！5 + 5 = 10，十进制核心锚点建立！' },
    },
    {
      id: 'k2_11',
      kitId: 'kit2',
      level: 2,
      title: '阶梯方程（10u）',
      mathConcept: '高斯求和 1+2+3+4=10',
      desc: '拼出 1+2+3+4 = 10u 的经典四层递增阶梯！体会高斯求和的视觉直觉。',
      parentPrompt: '问孩子：“最上面 1 格和最下面 4 格合起来是 5，中间 2 格和 3 格合起来也是 5，一共是多少？”',
      targetPoly: [
        [2, 1],
        [3, 1],
        [3, 2],
        [4, 2],
        [4, 3],
        [5, 3],
        [5, 4],
        [6, 4],
        [6, 5],
        [2, 5],
      ],
      targetArea: 10,
      hintLines: [
        [[2, 2], [3, 2]],
        [[2, 3], [4, 3]],
        [[2, 4], [5, 4]],
      ],
      solutionPieces: [
        { type: 'cube_1u', x: 2, y: 1, rot: 0 },
        { type: 'bar_2u', x: 2, y: 2, rot: 0 },
        { type: 'bar_3u', x: 2, y: 3, rot: 0 },
        { type: 'bar_2u', x: 2, y: 4, rot: 0 },
        { type: 'bar_2u', x: 4, y: 4, rot: 0 },
      ],
      checkExtra: () => ({ ok: true, msg: '1 + 2 + 3 + 4 = 10u！经典的三角形数可视化！' }),
    },
    {
      id: 'k2_12',
      kitId: 'kit2',
      level: 3,
      title: '12u 分数大广场',
      mathConcept: '12 的多等分（1/2, 1/3, 1/4）',
      desc: '12 能被 2、3、4、6 整除！综合运用 3u、2u、圆柱或斜切块，严丝合缝铺满 4×3（12u）大广场。',
      parentPrompt: '和孩子玩分蛋糕游戏：“把 12 格平分给 4 个人，每人正好一根 3u 长条！平分给 6 个人呢？”',
      targetPoly: [
        [2, 1],
        [6, 1],
        [6, 4],
        [2, 4],
      ],
      targetArea: 12,
      hintLines: [
        [[2, 2], [6, 2]],
        [[2, 3], [6, 3]],
      ],
      solutionPieces: [
        { type: 'bar_3u', x: 2, y: 1, rot: 0 },
        { type: 'cube_1u', x: 5, y: 1, rot: 0 },
        { type: 'bar_2u', x: 2, y: 2, rot: 0 },
        { type: 'cyl_2u', x: 4, y: 2, rot: 0 },
        { type: 'bar_3u', x: 2, y: 3, rot: 0 },
        { type: 'cyl_1u', x: 5, y: 3, rot: 0 },
      ],
      checkExtra: (ps) =>
        ps.length < 5
          ? { ok: false, msg: '请使用至少 5 块积木铺满 12u 大广场！' }
          : { ok: true, msg: '12u 超级广场达成！1/2 是 6u，1/3 是 4u，1/4 是 3u！' },
    },
    {
      id: 'k2_13',
      kitId: 'kit2',
      level: 3,
      title: '几何钻石菱形（4u）',
      mathConcept: '四象限中心对称',
      desc: '用全部 4 个「2u 斜切楔形」（合理旋转与镜像），拼出完美对称的 4u 钻石菱形！',
      parentPrompt: '引导孩子先拼出上半边的大三角，再镜像翻出下半边，感受上下左右的完美对称。',
      targetPoly: [
        [4, 2],
        [6, 3],
        [4, 4],
        [2, 3],
      ],
      targetArea: 4,
      hintLines: [
        [[4, 2], [4, 4]],
        [[2, 3], [6, 3]],
      ],
      solutionPieces: [
        { type: 'wedge_1u', x: 2, y: 2, rot: 180 },
        { type: 'wedge_1u', x: 4, y: 2, rot: 180, flip: true },
        { type: 'wedge_1u', x: 2, y: 3, rot: 0, flip: true },
        { type: 'wedge_1u', x: 4, y: 3, rot: 0 },
      ],
      checkExtra: () => ({ ok: true, msg: '惊艳的钻石菱形！四个 1u 直角楔形拼出 4u 对称菱形！' }),
    },
    {
      id: 'k2_14',
      kitId: 'kit2',
      level: 3,
      title: '高速桥梯形（4u）',
      mathConcept: '梯形面积视觉直觉',
      desc: '上底 2u、下底 6u、高 1u 的宽梯形（面积 4u），左右两端用 2u 斜切楔形、中间架 2u 桥面！',
      parentPrompt: '先放中间的 2u 桥面，再装左右两个 1u 斜坡，问孩子：“2 + 1 + 1 一共是多少？”',
      targetPoly: [
        [3, 2],
        [5, 2],
        [7, 3],
        [1, 3],
      ],
      targetArea: 4,
      hintLines: [
        [[3, 2], [3, 3]],
        [[5, 2], [5, 3]],
      ],
      solutionPieces: [
        { type: 'wedge_1u', x: 1, y: 2, rot: 180 },
        { type: 'bar_2u', x: 3, y: 2, rot: 0 },
        { type: 'wedge_1u', x: 5, y: 2, rot: 180, flip: true },
      ],
      checkExtra: () => ({ ok: true, msg: '梯形面积 = (2+6)×1÷2 = 4u，用积木一眼就能看懂！' }),
    },
    {
      id: 'k2_15',
      kitId: 'kit2',
      level: 3,
      title: '原木小房子（12u）',
      mathConcept: '复合图形拆解与轴对称',
      desc: '把 4u 尖屋顶三角形和 8u 底层墙面严丝合缝拼成一座 12u 温馨原木屋！',
      parentPrompt: '把大任务拆成两步问孩子：“我们先盖 4×2 方形墙壁，再盖尖尖的屋顶，哪一部分更大？”',
      targetPoly: [
        [4, 1],
        [6, 3],
        [6, 5],
        [2, 5],
        [2, 3],
      ],
      targetArea: 12,
      hintLines: [
        [[2, 3], [6, 3]],
        [[4, 1], [4, 5]],
      ],
      solutionPieces: [
        { type: 'tri_half', x: 3, y: 1, rot: 180 },
        { type: 'tri_half', x: 4, y: 1, rot: 270 },
        { type: 'tri_half', x: 2, y: 2, rot: 180 },
        { type: 'bar_2u', x: 3, y: 2, rot: 0 },
        { type: 'tri_half', x: 5, y: 2, rot: 270 },
        { type: 'bar_2u', x: 2, y: 3, rot: 0 },
        { type: 'bar_2u', x: 4, y: 3, rot: 0 },
        { type: 'bar_3u', x: 2, y: 4, rot: 0 },
        { type: 'cube_1u', x: 5, y: 4, rot: 0 },
      ],
      checkExtra: () => ({ ok: true, msg: '原木小屋落成！4u 屋顶 + 8u 墙壁 = 12u 完美收官！' }),
    },
    {
      id: 'k2_16',
      kitId: 'kit2',
      level: 3,
      title: '八边形对称广场（14u）',
      mathConcept: '整体减部分 16 - 2 = 14',
      desc: '4×4（16u）正方形切去四个 0.5u 小角 = 14u 八边形！用对称拼法严丝合缝铺满它。',
      parentPrompt: '问孩子：“如果把切掉的 4 个小三角收集起来，能拼成几个完整小方块？”（2 个！）',
      targetPoly: [
        [3, 1],
        [5, 1],
        [6, 2],
        [6, 4],
        [5, 5],
        [3, 5],
        [2, 4],
        [2, 2],
      ],
      targetArea: 14,
      hintLines: [
        [[3, 1], [3, 5]],
        [[5, 1], [5, 5]],
        [[2, 2], [6, 2]],
        [[2, 4], [6, 4]],
      ],
      solutionPieces: [
        { type: 'tri_half', x: 2, y: 1, rot: 180 },
        { type: 'bar_2u', x: 3, y: 1, rot: 0 },
        { type: 'tri_half', x: 5, y: 1, rot: 270 },
        { type: 'bar_2u', x: 2, y: 2, rot: 90 },
        { type: 'bar_2u', x: 3, y: 2, rot: 0 },
        { type: 'bar_2u', x: 3, y: 3, rot: 0 },
        { type: 'bar_2u', x: 5, y: 2, rot: 90 },
        { type: 'tri_half', x: 2, y: 4, rot: 90 },
        { type: 'bar_2u', x: 3, y: 4, rot: 0 },
        { type: 'tri_half', x: 5, y: 4, rot: 0 },
      ],
      checkExtra: () => ({ ok: true, msg: '16 - 4×0.5 = 14u！这正是“减法求面积”的经典几何思想！' }),
    },
  ],
};

export function getAllChallenges(): ChallengeCard[] {
  return [...CHALLENGES_BY_KIT.kit1, ...CHALLENGES_BY_KIT.kit2];
}
