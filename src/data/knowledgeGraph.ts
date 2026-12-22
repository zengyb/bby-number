import {
  DocModuleId,
  MathModuleId,
  QuestionDifficulty,
  QuestionInteractionType,
  QuestionMasteryStatus,
  StageId,
} from '../types/moduwood';

export interface KnowledgeNode {
  id: string;
  moduleId: DocModuleId;
  level1: string;
  level2: string;
  level3: string;
}

export const DOC_MODULE_TO_SHORT: Record<DocModuleId, MathModuleId> = {
  M01: 'M1',
  M02: 'M2',
  M03: 'M3',
  M04: 'M4',
  M05: 'M5',
  M06: 'M6',
};

export const SHORT_MODULE_TO_DOC: Record<MathModuleId, DocModuleId> = {
  M1: 'M01',
  M2: 'M02',
  M3: 'M03',
  M4: 'M04',
  M5: 'M05',
  M6: 'M06',
};

export const DOC_MODULE_NAMES: Record<DocModuleId, string> = {
  M01: '数与数量',
  M02: '增减与运算',
  M03: '空间与位置',
  M04: '几何与结构',
  M05: '规律与测量',
  M06: '逻辑与推理',
};

export const STAGE_AGE_REF: Record<StageId, string> = {
  S1: '2–3岁',
  S2: '3–4岁半',
  S3: '4–5岁半',
  S4: '5–6岁',
};

export const DIFFICULTY_META: Record<
  QuestionDifficulty,
  { label: string; desc: string }
> = {
  G1: { label: 'G1 感知体验', desc: '直接观察、匹配与选择' },
  G2: { label: 'G2 操作完成', desc: '通过移动、摆放、组合完成目标' },
  G3: { label: 'G3 关系发现', desc: '发现规律、比较方案与理解关系' },
  G4: { label: 'G4 迁移挑战', desc: '新情境、多条件预测与推理' },
};

export const INTERACTION_LABELS: Record<QuestionInteractionType, string> = {
  scale_compare: '等比例双盘比大小',
  conservation_compare: '数量守恒排队对比',
  drag_count: '按数放入积木',
  basket_decompose: '双篮分合与多解法',
  missing_part: '补齐缺失积木',
  balance_equalize: '移动让两边一样多',
  predict_change: '先猜再操作验证',
  grid_position: '网格方位放积木',
  path_navigation: '小动物路径规划',
  tower_views: '多视角三视图与3D核对',
  tower_count: '立体结构积木拆解',
  pattern_complete: '规律排队补全',
  unit_measure: '单位积木量一量',
  logic_filter: '按条件筛选积木',
  balance_deduce: '原木天平等量代换',
  single_choice: '直观情境单选',
};

export const MASTERY_STATUS_META: Record<
  QuestionMasteryStatus,
  { label: string; colorClass: string; desc: string }
> = {
  not_started: {
    label: '未开始',
    colorClass: 'text-[#8A7968]',
    desc: '尚未尝试本题',
  },
  exploring: {
    label: '探索中',
    colorClass: 'text-[#B26B27]',
    desc: '已尝试操作，继续加油',
  },
  hinted: {
    label: '提示完成',
    colorClass: 'text-[#B26B27]',
    desc: '借助小提示完成，建议稍后独立再试',
  },
  independent: {
    label: '独立完成',
    colorClass: 'text-[#2F6B55]',
    desc: '不看提示独立完成',
  },
  mastered: {
    label: '稳定掌握',
    colorClass: 'text-[#235341]',
    desc: '多次独立完成，掌握稳固',
  },
};

export const KNOWLEDGE_GRAPH: KnowledgeNode[] = [
  // M01 数与数量
  { id: 'M01-01', moduleId: 'M01', level1: '数量感知', level2: '多与少', level3: '感知明显数量差异' },
  { id: 'M01-02', moduleId: 'M01', level1: '数量感知', level2: '多与少', level3: '感知数量接近的两组' },
  { id: 'M01-03', moduleId: 'M01', level1: '数量感知', level2: '一样多', level3: '通过观察判断数量相同' },
  { id: 'M01-04', moduleId: 'M01', level1: '数量感知', level2: '数量对应', level3: '建立一一对应关系' },
  { id: 'M01-05', moduleId: 'M01', level1: '数量感知', level2: '数量变化', level3: '感知增加和减少后的数量变化' },
  { id: 'M01-06', moduleId: 'M01', level1: '计数能力', level2: '数词认知', level3: '理解数词与具体数量的联系' },
  { id: 'M01-07', moduleId: 'M01', level1: '计数能力', level2: '顺序计数', level3: '按稳定顺序进行计数' },
  { id: 'M01-08', moduleId: 'M01', level1: '计数能力', level2: '一一对应计数', level3: '每个物体只计数一次' },
  { id: 'M01-09', moduleId: 'M01', level1: '计数能力', level2: '基数理解', level3: '理解最后一个数词代表总数' },
  { id: 'M01-10', moduleId: 'M01', level1: '数量比较', level2: '大小比较', level3: '判断哪一组数量更多' },
  { id: 'M01-11', moduleId: 'M01', level1: '数量比较', level2: '大小比较', level3: '判断哪一组数量更少' },
  { id: 'M01-12', moduleId: 'M01', level1: '数量比较', level2: '相等判断', level3: '判断两组数量是否相等' },
  { id: 'M01-13', moduleId: 'M01', level1: '数量比较', level2: '数量排序', level3: '将多个数量按从少到多排列' },
  { id: 'M01-14', moduleId: 'M01', level1: '数量表示', level2: '实物表示', level3: '根据目标数量摆放积木' },
  { id: 'M01-15', moduleId: 'M01', level1: '数量表示', level2: '图形表示', level3: '理解实物与点阵数量对应' },
  { id: 'M01-16', moduleId: 'M01', level1: '数量表示', level2: '数字符号', level3: '建立数字符号与数量的联系' },
  { id: 'M01-17', moduleId: 'M01', level1: '数量结构', level2: '数量守恒体验', level3: '通过重新排列感知数量不变' },
  { id: 'M01-18', moduleId: 'M01', level1: '数量结构', level2: '数量估计', level3: '对小数量进行直观估计' },

  // M02 增减与运算
  { id: 'M02-01', moduleId: 'M02', level1: '数量变化', level2: '增加体验', level3: '感知增加一个物体' },
  { id: 'M02-02', moduleId: 'M02', level1: '数量变化', level2: '增加体验', level3: '感知连续增加多个物体' },
  { id: 'M02-03', moduleId: 'M02', level1: '数量变化', level2: '减少体验', level3: '感知减少一个物体' },
  { id: 'M02-04', moduleId: 'M02', level1: '数量变化', level2: '减少体验', level3: '感知连续减少多个物体' },
  { id: 'M02-05', moduleId: 'M02', level1: '数量变化', level2: '变化结果', level3: '判断增加或减少后的数量' },
  { id: 'M02-06', moduleId: 'M02', level1: '数量变化', level2: '变化过程', level3: '根据结果回顾变化过程' },
  { id: 'M02-07', moduleId: 'M02', level1: '数的组成', level2: '整体与部分', level3: '感知部分组成整体' },
  { id: 'M02-08', moduleId: 'M02', level1: '数的组成', level2: '两部分组合', level3: '两组数量合并' },
  { id: 'M02-09', moduleId: 'M02', level1: '数的分解', level2: '两部分分解', level3: '将整体分成两部分' },
  { id: 'M02-10', moduleId: 'M02', level1: '数的分解', level2: '多种分解', level3: '探索同一数量的不同分法' },
  { id: 'M02-11', moduleId: 'M02', level1: '数的分解', level2: '缺失部分', level3: '已知整体和一部分，寻找另一部分' },
  { id: 'M02-12', moduleId: 'M02', level1: '数量关系', level2: '部分与整体', level3: '理解整体大于或等于部分' },
  { id: 'M02-13', moduleId: 'M02', level1: '数量关系', level2: '互补关系', level3: '两部分合起来保持总量不变' },
  { id: 'M02-14', moduleId: 'M02', level1: '数量关系', level2: '等量变化', level3: '一边增加、另一边减少，总量保持不变' },
  { id: 'M02-15', moduleId: 'M02', level1: '初步运算', level2: '加法情境', level3: '理解合并产生的数量变化' },
  { id: 'M02-16', moduleId: 'M02', level1: '初步运算', level2: '减法情境', level3: '理解移走产生的数量变化' },
  { id: 'M02-17', moduleId: 'M02', level1: '初步运算', level2: '逆向推理', level3: '根据最终数量推测缺少的数量' },
  { id: 'M02-18', moduleId: 'M02', level1: '初步运算', level2: '多步变化', level3: '理解连续增加或减少的结果' },

  // M03 空间与位置
  { id: 'M03-01', moduleId: 'M03', level1: '基本方位', level2: '上下关系', level3: '判断上面与下面' },
  { id: 'M03-02', moduleId: 'M03', level1: '基本方位', level2: '前后关系', level3: '判断前面与后面' },
  { id: 'M03-03', moduleId: 'M03', level1: '基本方位', level2: '左右关系', level3: '判断左右位置' },
  { id: 'M03-04', moduleId: 'M03', level1: '基本方位', level2: '里外关系', level3: '判断内部与外部' },
  { id: 'M03-05', moduleId: 'M03', level1: '基本方位', level2: '远近关系', level3: '判断物体远近' },
  { id: 'M03-06', moduleId: 'M03', level1: '相对位置', level2: '物体间关系', level3: '判断A在B的什么位置' },
  { id: 'M03-07', moduleId: 'M03', level1: '相对位置', level2: '多物体关系', level3: '描述多个物体之间的位置' },
  { id: 'M03-08', moduleId: 'M03', level1: '空间操作', level2: '移动操作', level3: '将物体移动到指定位置' },
  { id: 'M03-09', moduleId: 'M03', level1: '空间操作', level2: '位置调整', level3: '调整物体之间的相对位置' },
  { id: 'M03-10', moduleId: 'M03', level1: '空间方向', level2: '朝向识别', level3: '识别物体朝向' },
  { id: 'M03-11', moduleId: 'M03', level1: '空间方向', level2: '方向变化', level3: '改变物体朝向' },
  { id: 'M03-12', moduleId: 'M03', level1: '空间路径', level2: '路径识别', level3: '识别简单移动路线' },
  { id: 'M03-13', moduleId: 'M03', level1: '空间路径', level2: '路径执行', level3: '按照指令完成移动' },
  { id: 'M03-14', moduleId: 'M03', level1: '空间路径', level2: '路径规划', level3: '规划到达目标位置的路线' },
  { id: 'M03-15', moduleId: 'M03', level1: '空间可视化', level2: '结构观察', level3: '识别结构的局部位置' },
  { id: 'M03-16', moduleId: 'M03', level1: '空间可视化', level2: '视角变化', level3: '理解同一结构不同视角' },
  { id: 'M03-17', moduleId: 'M03', level1: '空间可视化', level2: '位置预测', level3: '预测移动后的空间位置' },

  // M04 几何与结构
  { id: 'M04-01', moduleId: 'M04', level1: '形状认知', level2: '基本形状', level3: '识别正方形、圆形、三角形' },
  { id: 'M04-02', moduleId: 'M04', level1: '形状认知', level2: '形状分类', level3: '根据形状进行分类' },
  { id: 'M04-03', moduleId: 'M04', level1: '形状认知', level2: '属性识别', level3: '感知边、角和曲线' },
  { id: 'M04-04', moduleId: 'M04', level1: '形状认知', level2: '属性比较', level3: '比较不同形状的特征' },
  { id: 'M04-05', moduleId: 'M04', level1: '平面组合', level2: '图形拼合', level3: '将多个图形拼成目标形状' },
  { id: 'M04-06', moduleId: 'M04', level1: '平面组合', level2: '图形分解', level3: '将整体图形拆分成部分' },
  { id: 'M04-07', moduleId: 'M04', level1: '平面组合', level2: '多种拼法', level3: '探索不同图形组合方式' },
  { id: 'M04-08', moduleId: 'M04', level1: '平面组合', level2: '图形补全', level3: '根据缺失部分补齐图形' },
  { id: 'M04-09', moduleId: 'M04', level1: '立体认知', level2: '基本立体形状', level3: '识别正方体、长方体、圆柱体' },
  { id: 'M04-10', moduleId: 'M04', level1: '立体认知', level2: '立体属性', level3: '观察面、棱、曲面等直观特征' },
  { id: 'M04-11', moduleId: 'M04', level1: '立体组合', level2: '立体拼搭', level3: '使用积木组合立体结构' },
  { id: 'M04-12', moduleId: 'M04', level1: '立体组合', level2: '立体分解', level3: '将立体结构拆分为组成部分' },
  { id: 'M04-13', moduleId: 'M04', level1: '立体组合', level2: '互补组合', level3: '理解两个互补部件组成整体' },
  { id: 'M04-14', moduleId: 'M04', level1: '立体组合', level2: '多种组合', level3: '探索不同积木组合方式' },
  { id: 'M04-15', moduleId: 'M04', level1: '结构理解', level2: '结构复制', level3: '根据示例复制结构' },
  { id: 'M04-16', moduleId: 'M04', level1: '结构理解', level2: '层级结构', level3: '理解结构的上下层次' },
  { id: 'M04-17', moduleId: 'M04', level1: '结构理解', level2: '稳定性体验', level3: '观察结构是否容易倾倒' },
  { id: 'M04-18', moduleId: 'M04', level1: '结构理解', level2: '结构优化', level3: '调整积木使结构更稳定' },
  { id: 'M04-19', moduleId: 'M04', level1: '二维与三维', level2: '图形与实物对应', level3: '将平面图形与积木表面联系' },
  { id: 'M04-20', moduleId: 'M04', level1: '二维与三维', level2: '视图理解', level3: '观察立体结构的不同视角' },

  // M05 规律与测量
  { id: 'M05-01', moduleId: 'M05', level1: '规律认知', level2: '重复发现', level3: '发现相同元素重复出现' },
  { id: 'M05-02', moduleId: 'M05', level1: '规律认知', level2: '颜色规律', level3: '识别颜色交替规律' },
  { id: 'M05-03', moduleId: 'M05', level1: '规律认知', level2: '形状规律', level3: '识别形状交替规律' },
  { id: 'M05-04', moduleId: 'M05', level1: '规律认知', level2: '数量规律', level3: '识别数量变化规律' },
  { id: 'M05-05', moduleId: 'M05', level1: '规律认知', level2: '多属性规律', level3: '识别颜色和形状组合规律' },
  { id: 'M05-06', moduleId: 'M05', level1: '规律操作', level2: '规律复制', level3: '按示例复制规律' },
  { id: 'M05-07', moduleId: 'M05', level1: '规律操作', level2: '规律延续', level3: '根据已有规律继续排列' },
  { id: 'M05-08', moduleId: 'M05', level1: '规律操作', level2: '规律补全', level3: '补充缺失的元素' },
  { id: 'M05-09', moduleId: 'M05', level1: '规律操作', level2: '规律创造', level3: '根据指定规则创造排列' },
  { id: 'M05-10', moduleId: 'M05', level1: '规律推理', level2: '规律预测', level3: '预测下一个元素' },
  { id: 'M05-11', moduleId: 'M05', level1: '长度比较', level2: '长短比较', level3: '比较两个物体的长度' },
  { id: 'M05-12', moduleId: 'M05', level1: '长度比较', level2: '高矮比较', level3: '比较两个结构的高度' },
  { id: 'M05-13', moduleId: 'M05', level1: '大小比较', level2: '大小关系', level3: '比较不同积木的大小' },
  { id: 'M05-14', moduleId: 'M05', level1: '单位测量', level2: '单位认识', level3: '理解使用相同单位进行测量' },
  { id: 'M05-15', moduleId: 'M05', level1: '单位测量', level2: '重复测量', level3: '使用单位积木测量长度' },
  { id: 'M05-16', moduleId: 'M05', level1: '测量比较', level2: '测量结果比较', level3: '比较不同测量结果' },
  { id: 'M05-17', moduleId: 'M05', level1: '面积体验', level2: '覆盖比较', level3: '通过积木或平面片覆盖区域' },
  { id: 'M05-18', moduleId: 'M05', level1: '体积体验', level2: '空间占用', level3: '感知不同结构占用空间的差异' },
  { id: 'M05-19', moduleId: 'M05', level1: '变化规律', level2: '递增变化', level3: '感知数量或长度逐步增加' },
  { id: 'M05-20', moduleId: 'M05', level1: '变化规律', level2: '递减变化', level3: '感知数量或长度逐步减少' },

  // M06 逻辑与推理
  { id: 'M06-01', moduleId: 'M06', level1: '分类认知', level2: '单一属性分类', level3: '按颜色分类' },
  { id: 'M06-02', moduleId: 'M06', level1: '分类认知', level2: '单一属性分类', level3: '按形状分类' },
  { id: 'M06-03', moduleId: 'M06', level1: '分类认知', level2: '单一属性分类', level3: '按大小分类' },
  { id: 'M06-04', moduleId: 'M06', level1: '分类认知', level2: '多属性分类', level3: '同时考虑颜色和形状' },
  { id: 'M06-05', moduleId: 'M06', level1: '分类认知', level2: '分类标准变化', level3: '根据不同标准重新分类' },
  { id: 'M06-06', moduleId: 'M06', level1: '特征比较', level2: '相同与不同', level3: '找出相同特征' },
  { id: 'M06-07', moduleId: 'M06', level1: '特征比较', level2: '相同与不同', level3: '找出不同特征' },
  { id: 'M06-08', moduleId: 'M06', level1: '规则理解', level2: '单一规则', level3: '理解一个操作条件' },
  { id: 'M06-09', moduleId: 'M06', level1: '规则理解', level2: '规则执行', level3: '根据规则完成操作' },
  { id: 'M06-10', moduleId: 'M06', level1: '条件判断', level2: '单条件判断', level3: '判断是否符合一个条件' },
  { id: 'M06-11', moduleId: 'M06', level1: '条件判断', level2: '多条件判断', level3: '同时满足两个条件' },
  { id: 'M06-12', moduleId: 'M06', level1: '条件判断', level2: '排除条件', level3: '排除不符合条件的方案' },
  { id: 'M06-13', moduleId: 'M06', level1: '简单推理', level2: '条件推断', level3: '根据已知条件寻找答案' },
  { id: 'M06-14', moduleId: 'M06', level1: '简单推理', level2: '结果反推', level3: '根据结果反推可能条件' },
  { id: 'M06-15', moduleId: 'M06', level1: '简单推理', level2: '顺序推理', level3: '根据操作顺序推断结果' },
  { id: 'M06-16', moduleId: 'M06', level1: '简单推理', level2: '方案比较', level3: '比较多个方案是否满足要求' },
  { id: 'M06-17', moduleId: 'M06', level1: '问题解决', level2: '单步问题', level3: '使用一个操作解决问题' },
  { id: 'M06-18', moduleId: 'M06', level1: '问题解决', level2: '多步问题', level3: '通过多个步骤完成任务' },
  { id: 'M06-19', moduleId: 'M06', level1: '问题解决', level2: '综合挑战', level3: '综合多个知识点解决问题' },
  { id: 'M06-20', moduleId: 'M06', level1: '问题解决', level2: '策略优化', level3: '寻找更简洁或更合适的方案' },
];

export const KNOWLEDGE_MAP: Record<string, KnowledgeNode> = Object.fromEntries(
  KNOWLEDGE_GRAPH.map((node) => [node.id, node]),
);

export function getKnowledgeByModule(moduleId: DocModuleId): KnowledgeNode[] {
  return KNOWLEDGE_GRAPH.filter((n) => n.moduleId === moduleId);
}
