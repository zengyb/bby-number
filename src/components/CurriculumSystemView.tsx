import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Info,
  MessageCircle,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import {
  CPA_META,
  CURRICULUM_SKILL_NODES,
  DEVELOPMENTAL_STAGES,
  MATH_MODULES,
  MATH_MODULE_MAP,
  SCIENTIFIC_THEORIES,
  STAGE_MAP,
} from '../data/curriculum';
import { getKitById } from '../data/kits';
import {
  KitId,
  KitSpec,
  LabPlayMode,
  MasteryLevel,
  MathModuleId,
  StageId,
} from '../types/moduwood';

interface CurriculumSystemViewProps {
  activeStageId: StageId;
  onChangeStage: (stage: StageId) => void;
  abilityRatings: Record<string, MasteryLevel>;
  onJumpToLab: (moduleId: MathModuleId, stageId: StageId, preferredMode?: LabPlayMode) => void;
  onJumpToSandbox: (kitId: KitId) => void;
  onOpenArchive: () => void;
  shopEnabled?: boolean;
  shopKits?: KitSpec[];
  onOpenShopDrawer: (focusKitId?: KitId) => void;
}

const MASTERY_SHORT: Record<MasteryLevel, { label: string; cls: string }> = {
  none: { label: '未评估', cls: 'text-[#8A7968]' },
  L1: { label: 'L1 接触', cls: 'text-[#B26B27] font-semibold' },
  L2: { label: 'L2 理解', cls: 'text-[#2F6B55] font-semibold' },
  L3: { label: 'L3 迁移', cls: 'text-[#E85334] font-bold' },
};

export const CurriculumSystemView: React.FC<CurriculumSystemViewProps> = ({
  activeStageId,
  onChangeStage,
  abilityRatings,
  onJumpToLab,
  onJumpToSandbox,
  onOpenArchive,
  shopEnabled = false,
  shopKits,
  onOpenShopDrawer,
}) => {
  const [moduleFilter, setModuleFilter] = useState<'all' | MathModuleId>('all');
  const [showTheories, setShowTheories] = useState(true);

  const stageMeta = STAGE_MAP[activeStageId];
  const fallbackKit = getKitById(stageMeta.recommendedKitId);
  const configuredKit = shopKits?.find((k) => k.id === stageMeta.recommendedKitId);
  const recommendedKit = configuredKit
    ? { ...fallbackKit, ...configuredKit, inventory: fallbackKit.inventory }
    : fallbackKit;

  const stageNodes = useMemo(
    () => CURRICULUM_SKILL_NODES.filter((n) => n.stageId === activeStageId),
    [activeStageId],
  );

  const filteredNodes = useMemo(
    () =>
      moduleFilter === 'all'
        ? stageNodes
        : stageNodes.filter((n) => n.moduleId === moduleFilter),
    [stageNodes, moduleFilter],
  );

  const ratedCount = stageNodes.filter((n) => (abilityRatings[n.id] || 'none') !== 'none').length;

  return (
    <div className="space-y-6">
      {/* Editorial Hero Positioning */}
      <section className="p-5 sm:p-6 rounded-2xl bg-white border border-[#E6DFD3] space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="text-xs font-bold text-[#E85334]">
              科学早期数学启蒙方案 · 4 大成长阶段 × 6 大数学能力
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#2D2118] tracking-tight">
              不是搭积木，而是用积木理解数学
            </h1>
            <p className="text-xs sm:text-sm text-[#6B5B4E] leading-relaxed">
              结合中国教育部《3–6 岁儿童学习与发展指南》、2022 数学新课标衔接、美国 NRC/NAEYC 早期数学框架与新加坡 CPA 教学路径，将数量、运算、空间、几何、规律测量与逻辑推理拆解为可动手、可观察、可追踪的阶梯式学习体系。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenArchive}
              className="px-4 py-2.5 rounded-xl bg-[#2D2118] hover:bg-[#1E1610] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              去记录能力成长档案（{ratedCount}/{stageNodes.length}）
            </button>
          </div>
        </div>

        {/* CPA 3-Step Visual Teaching Path */}
        <div className="pt-3 border-t border-[#EFE9DF] grid grid-cols-1 md:grid-cols-3 gap-3">
          {(['C', 'P', 'A'] as const).map((phase, idx) => {
            const meta = CPA_META[phase];
            return (
              <div
                key={phase}
                className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] flex items-start gap-3"
              >
                <span
                  className={`w-8 h-8 rounded-lg font-mono font-extrabold text-sm flex items-center justify-center shrink-0 ${
                    idx === 0
                      ? 'bg-[#2D2118] text-white'
                      : idx === 1
                      ? 'bg-[#FEF3F0] text-[#E85334] border border-[#F6D0C5]'
                      : 'bg-[#EDF5F1] text-[#2F6B55] border border-[#C5DDD2]'
                  }`}
                >
                  {phase}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#2D2118]">{meta.label}</div>
                  <p className="text-[11.5px] text-[#6B5B4E] mt-0.5 leading-relaxed">{meta.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Five Authoritative Theories Showcase (Collapsible for clean scanning) */}
      <section className="rounded-2xl bg-white border border-[#E6DFD3] overflow-hidden">
        <div className="px-5 py-3.5 bg-[#FAF8F5] border-b border-[#EFE9DF] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#2F6B55]" />
            <h2 className="text-sm font-bold text-[#2D2118]">五大教育理论与权威课程标准依据</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowTheories((v) => !v)}
            className="text-xs font-semibold text-[#6B5B4E] hover:text-[#2D2118]"
          >
            {showTheories ? '收起理论详情' : '展开理论详情'}
          </button>
        </div>

        {showTheories && (
          <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {SCIENTIFIC_THEORIES.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-[#FCFAF7] border border-[#EAE2D6] flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold text-[#2F6B55]">{item.source}</div>
                  <h3 className="text-xs sm:text-sm font-extrabold text-[#2D2118] leading-snug">
                    {item.name}
                  </h3>
                  <p className="text-xs text-[#5E4E41] leading-relaxed">{item.coreIdea}</p>
                </div>
                <div className="pt-2 border-t border-[#EFE9DF] text-[11px] text-[#6B5B4E] leading-relaxed">
                  <strong className="text-[#C43C20]">在抱抱羊的落地：</strong>
                  {item.productLanding}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Interactive S1-S4 × M1-M6 Curriculum Knowledge Map */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#2D2118] flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#E85334]" />
              <span>四大成长阶段 × 六大模块课程知识图谱</span>
            </h2>
            <p className="text-xs text-[#6B5B4E] mt-0.5">
              每个孩子在不同模块上的发育节奏天然不同，以下年龄区间仅为认知参考，可随时自由跨阶段选学。
            </p>
          </div>
        </div>

        {/* 4 Scientific Developmental Stage Selector Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {DEVELOPMENTAL_STAGES.map((st) => {
            const active = st.id === activeStageId;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onChangeStage(st.id)}
                className={`p-3.5 rounded-2xl border text-left transition-all ${
                  active
                    ? 'bg-white border-[#E85334] shadow-[0_4px_16px_rgba(232,83,52,0.08)]'
                    : 'bg-white/80 border-[#E6DFD3] hover:bg-white hover:border-[#CFC4B4]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-xs font-mono font-bold ${
                      active ? 'text-[#E85334]' : 'text-[#8A7968]'
                    }`}
                  >
                    {st.id} · {st.order}
                  </span>
                  <span className="text-[11px] text-[#6B5B4E]">{st.ageRef}</span>
                </div>
                <div className="text-sm font-extrabold text-[#2D2118] mt-1">{st.name}</div>
                <div className="text-[11px] text-[#6B5B4E] mt-1 line-clamp-2 leading-snug">
                  {st.tagline}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Stage Detailed Overview + Module Weight Allocation + Parent Coaching */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E6DFD3] space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div className="space-y-1.5 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono font-bold text-[#E85334]">
                  {stageMeta.id} · {stageMeta.ageRef}
                </span>
                <span aria-hidden="true" className="text-[#C6B8A3]">
                  |
                </span>
                <span className="text-[#2F6B55] font-semibold">{stageMeta.authorityAlign}</span>
              </div>
              <h3 className="text-base sm:text-lg font-extrabold text-[#2D2118]">
                {stageMeta.name} — 阶段核心培养重点
              </h3>
              <p className="text-xs sm:text-sm text-[#5E4E41] leading-relaxed">{stageMeta.dailyRoutine}</p>
              <div className="pt-1 flex items-start gap-1.5 text-[11.5px] text-[#6B5B4E]">
                <ShieldCheck className="w-4 h-4 text-[#2F6B55] shrink-0 mt-0.5" />
                <span>{stageMeta.safetyNote}</span>
              </div>
            </div>

            {/* Recommended Kit Card */}
            <div className="lg:w-[270px] p-3.5 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-2 shrink-0">
              <div className="text-[11px] font-semibold text-[#6B5B4E]">本阶段推荐实木教具</div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-extrabold text-[#2D2118]">{recommendedKit.name}</span>
                <span className="text-xs font-mono text-[#6B5B4E]">{recommendedKit.totalCount} 块</span>
              </div>
              <p className="text-[11px] text-[#6B5B4E] leading-snug">{recommendedKit.tagline}</p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onJumpToSandbox(recommendedKit.id)}
                  className="flex-1 py-2 px-2.5 rounded-lg bg-[#2D2118] hover:bg-[#1E1610] text-white text-xs font-semibold"
                >
                  去自由拼搭试玩
                </button>
                {shopEnabled && (
                  <button
                    type="button"
                    onClick={() => onOpenShopDrawer(recommendedKit.id)}
                    className="py-2 px-2.5 rounded-lg bg-white border border-[#DFD5C5] hover:border-[#E85334] text-[#2D2118] text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 text-[#E85334]" />
                    套装详情
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Suggested 6-Module Attention Weight Bar */}
          <div className="pt-3 border-t border-[#EFE9DF] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#2D2118]">本阶段六大模块建议练习比重（参考分配）</span>
              <span className="text-[11px] text-[#8A7968]">点击下方任意模块可筛选对应知识点</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {MATH_MODULES.map((m) => {
                const w = stageMeta.moduleWeights[m.id];
                const isSelected = moduleFilter === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setModuleFilter(isSelected ? 'all' : m.id)}
                    className={`p-2.5 rounded-xl border text-left transition-colors ${
                      isSelected
                        ? 'bg-[#FEF6F3] border-[#E85334]'
                        : 'bg-[#FAF8F5] border-[#EAE2D6] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[#2D2118]">{m.name}</span>
                      <span className="font-mono font-bold text-[#E85334]">{w}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#E8E0D4] overflow-hidden mt-1.5">
                      <div className="h-full bg-[#E85334] rounded-full" style={{ width: `${Math.min(100, w * 2.8)}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3 Concrete Coaching Scripts for Parents */}
          <div className="pt-3 border-t border-[#EFE9DF] space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#2D2118]">
              <MessageCircle className="w-3.5 h-3.5 text-[#E85334]" />
              <span>本阶段高频亲子伴学话术（照着这样问）</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {stageMeta.coachingScripts.map((sc, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-[#FCFAF7] border border-[#EAE2D6] space-y-1"
                >
                  <div className="text-[11px] font-semibold text-[#6B5B4E]">{sc.scene}</div>
                  <div className="text-xs font-bold text-[#2D2118] leading-relaxed">{sc.say}</div>
                  <div className="text-[11px] text-[#2F6B55] leading-snug">{sc.why}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Module Filter Strip + Skill Nodes Matrix */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setModuleFilter('all')}
                className={`shrink-0 px-3 py-1.5 rounded-lg text-xs border transition-colors ${
                  moduleFilter === 'all'
                    ? 'bg-[#2D2118] text-white border-[#2D2118] font-semibold'
                    : 'bg-white text-[#6B5B4E] border-[#E6DFD3]'
                }`}
              >
                全部模块（{stageNodes.length} 项）
              </button>
              {MATH_MODULES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setModuleFilter(m.id)}
                  className={`shrink-0 px-3 py-1.5 rounded-lg text-xs border transition-colors ${
                    moduleFilter === m.id
                      ? 'bg-[#E85334] text-white border-[#E85334] font-semibold'
                      : 'bg-white text-[#6B5B4E] border-[#E6DFD3] hover:text-[#2D2118]'
                  }`}
                >
                  {m.code} {m.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredNodes.map((node) => {
              const mod = MATH_MODULE_MAP[node.moduleId];
              const rating = abilityRatings[node.id] || 'none';
              const ratingMeta = MASTERY_SHORT[rating];
              return (
                <article
                  key={node.id}
                  className="p-4 rounded-2xl bg-white border border-[#E6DFD3] flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 text-[#6B5B4E]">
                        <span className="font-bold text-[#C43C20]">
                          {mod.code} {mod.name}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#2F6B55] font-semibold">{CPA_META[node.cpa].short}</span>
                      </div>
                      <span className={`text-[11px] ${ratingMeta.cls}`}>档案：{ratingMeta.label}</span>
                    </div>

                    <div>
                      <h4 className="text-sm font-extrabold text-[#2D2118]">{node.topic}</h4>
                      <p className="text-xs text-[#5E4E41] mt-0.5 leading-relaxed">{node.goal}</p>
                    </div>

                    <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-[#EFE9DF] space-y-1 text-[11px] text-[#5E4E41] leading-snug">
                      <div>
                        <strong className="text-[#2D2118]">前置能力：</strong>
                        {node.prerequisite}
                      </div>
                      <div>
                        <strong className="text-[#2D2118]">L1 入门：</strong>
                        {node.l1Task}
                      </div>
                      <div>
                        <strong className="text-[#C43C20]">L4 迁移：</strong>
                        {node.l4Challenge}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-[#F1EBE1] flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#6B5B4E] truncate">
                      判断：{node.observeTip}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onJumpToLab(
                          node.moduleId,
                          node.stageId,
                          node.recommendedAction === 'workshop' ? 'blocks' : 'interactive',
                        )
                      }
                      className="shrink-0 px-3 py-1.5 rounded-lg bg-[#FEF3F0] hover:bg-[#E85334] text-[#C43C20] hover:text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                    >
                      {node.recommendedAction === 'workshop' ? '去实验室拼搭' : '去实验室练'}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Transparent Scientific Boundaries Card */}
      <section className="p-4 sm:p-5 rounded-2xl bg-[#FAF8F5] border border-[#E6DFD3] flex items-start gap-3">
        <Info className="w-5 h-5 text-[#2F6B55] shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs text-[#5E4E41] leading-relaxed">
          <div className="font-bold text-[#2D2118] flex items-center gap-1.5">
            <span>科学启蒙使用边界说明</span>
            <Sparkles className="w-3.5 h-3.5 text-[#E85334]" />
          </div>
          <p>
            1. <strong>年龄不是硬门槛：</strong>同一个孩子可能“数感已达 S3、空间仍在 S2”，请优先根据孩子实际操作状态跨阶段选学。
            2. <strong>颜色不锁死数字：</strong>天然原木色用于辅助分类与观察结构，但数量、长度与几何关系均独立于颜色表达，避免孩子形成单一颜色依赖。
            3. <strong>线上练习不能替代家长观察：</strong>线上题库可提供即时图示互动，但孩子是否“真正理解而非碰巧点对”，仍需家长通过实体操作与《能力成长档案》中的 L1/L2/L3 标准共同陪伴判断。
          </p>
        </div>
      </section>
    </div>
  );
};
