import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Blocks,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Copy,
  RotateCcw,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  CURRICULUM_SKILL_NODES,
  DEVELOPMENTAL_STAGES,
  MATH_MODULES,
  STAGE_MAP,
  getStageModuleChallengeIds,
  getStageUniqueChallengeIds,
} from '../data/curriculum';
import {
  ChildAgeBand,
  GameStats,
  LabPlayMode,
  MasteryLevel,
  MathModuleId,
  QuestionMasteryRecord,
  StageId,
  StagePracticeMap,
  StructuredQuestion,
} from '../types/moduwood';
import { SHORT_MODULE_TO_DOC } from '../data/knowledgeGraph';
import { copyTextSafe } from '../utils/audio';
import { AGE_BAND_LABELS } from './StageAdvisorModal';

interface AbilityArchiveViewProps {
  activeStageId: StageId;
  childAgeBand: ChildAgeBand | null;
  recommendedStageId: StageId | null;
  onChangeStage: (stage: StageId) => void;
  onOpenStageAdvisor: () => void;
  abilityRatings: Record<string, MasteryLevel>;
  onSetAbilityRating: (skillId: string, level: MasteryLevel) => void;
  onBatchSetAbilityRatings: (updates: Record<string, MasteryLevel>) => void;
  onResetStageRatings: (skillIds: string[]) => void;
  gameStats: GameStats;
  stagePractice: StagePracticeMap;
  solvedChallengeIds: string[];
  questions?: StructuredQuestion[];
  questionMastery?: Record<string, QuestionMasteryRecord>;
  onJumpToLab: (moduleId: MathModuleId, stageId: StageId, preferredMode?: LabPlayMode) => void;
  onNotify: (text: string, tone?: 'dark' | 'success' | 'warn') => void;
}

const MASTERY_OPTIONS: Array<{
  value: MasteryLevel;
  label: string;
  activeCls: string;
}> = [
  { value: 'none', label: '未评估', activeCls: 'bg-[#ECE5D9] text-[#5E4E41] font-semibold' },
  { value: 'L1', label: 'L1 接触', activeCls: 'bg-[#FFF3E3] text-[#A45D18] font-bold border border-[#EFC995]' },
  { value: 'L2', label: 'L2 理解', activeCls: 'bg-[#EDF5F1] text-[#235341] font-bold border border-[#B5D6C7]' },
  { value: 'L3', label: 'L3 迁移', activeCls: 'bg-[#E85334] text-white font-bold' },
];

const MASTERY_SCORE: Record<MasteryLevel, number> = {
  none: 0,
  L1: 1,
  L2: 2,
  L3: 3,
};

const MASTERY_TEXT: Record<MasteryLevel, string> = {
  none: '未评估',
  L1: 'L1 接触（提示下完成）',
  L2: 'L2 理解（独立操作）',
  L3: 'L3 迁移（灵活应用）',
};

const MASTERY_SHORT: Record<MasteryLevel, string> = {
  none: '未评估',
  L1: 'L1 接触',
  L2: 'L2 理解',
  L3: 'L3 迁移',
};

const NEXT_STAGE_MAP: Partial<Record<StageId, StageId>> = {
  S1: 'S2',
  S2: 'S3',
  S3: 'S4',
};

interface ModuleSuggestion {
  level: MasteryLevel;
  statusLabel: string;
  statusTone: 'idle' | 'warm' | 'good' | 'great';
  headline: string;
  detail: string;
}

function evaluateModulePractice(
  attempts: number,
  correct: number,
  solvedCards: number,
  totalCards: number,
): ModuleSuggestion {
  const accuracy = attempts > 0 ? Math.round((correct / attempts) * 100) : null;

  if (attempts === 0 && solvedCards === 0) {
    return {
      level: 'none',
      statusLabel: '待练习',
      statusTone: 'idle',
      headline: '本阶段暂未开始线上练习',
      detail: '前往实验室做几道本阶段互动题或拼搭任务卡，系统将实时生成正确率与评估建议。',
    };
  }

  if (
    (attempts >= 6 && accuracy !== null && accuracy >= 88 && solvedCards >= 1) ||
    (solvedCards >= totalCards && totalCards > 0 && correct >= 3 && (accuracy ?? 100) >= 80)
  ) {
    return {
      level: 'L3',
      statusLabel: '线上表现优异',
      statusTone: 'great',
      headline: '建议观察是否已达「L3 迁移」',
      detail: `本阶段作答 ${correct}/${attempts} 题（正确率 ${accuracy ?? 100}%），实木任务卡已通 ${solvedCards}/${totalCards} 张，可结合生活情境复述确认迁移。`,
    };
  }

  if ((correct >= 3 && accuracy !== null && accuracy >= 75) || solvedCards >= 1) {
    return {
      level: 'L2',
      statusLabel: '线上达标',
      statusTone: 'good',
      headline: '系统建议参考评级：L2 理解',
      detail:
        attempts > 0
          ? `本阶段答对 ${correct}/${attempts} 题（正确率 ${accuracy}%），实木任务卡已通 ${solvedCards}/${totalCards} 张，已具备稳定独立操作能力。`
          : `已独立通关本阶段 ${solvedCards}/${totalCards} 张实木拼搭任务卡，建议再做 2–3 道互动题检验符号迁移。`,
    };
  }

  return {
    level: 'L1',
    statusLabel: '巩固练习中',
    statusTone: 'warm',
    headline: '系统建议参考评级：L1 接触',
    detail: `本阶段已练 ${attempts} 题（答对 ${correct} 题 · 正确率 ${accuracy ?? 0}%），正在熟悉该模块概念，建议配合 3cm 实体积木示范巩固。`,
  };
}

export const AbilityArchiveView: React.FC<AbilityArchiveViewProps> = ({
  activeStageId,
  childAgeBand,
  recommendedStageId,
  onChangeStage,
  onOpenStageAdvisor,
  abilityRatings,
  onSetAbilityRating,
  onBatchSetAbilityRatings,
  onResetStageRatings,
  gameStats,
  stagePractice,
  solvedChallengeIds,
  questions = [],
  questionMastery = {},
  onJumpToLab,
  onNotify,
}) => {
  const [confirmingReset, setConfirmingReset] = useState(false);

  const stageMeta = STAGE_MAP[activeStageId];
  const solvedSet = useMemo(() => new Set(solvedChallengeIds), [solvedChallengeIds]);

  const stageNodes = useMemo(
    () => CURRICULUM_SKILL_NODES.filter((n) => n.stageId === activeStageId),
    [activeStageId],
  );

  // Per-stage unique wooden block task cards
  const stageChallengeSummary = useMemo(() => {
    const uniqueIds = getStageUniqueChallengeIds(activeStageId);
    const solved = uniqueIds.filter((id) => solvedSet.has(id)).length;
    const pct = uniqueIds.length > 0 ? Math.round((solved / uniqueIds.length) * 100) : 0;
    return { solved, total: uniqueIds.length, pct };
  }, [activeStageId, solvedSet]);

  // Parent observation summary for current stage
  const stageSummary = useMemo(() => {
    let rated = 0;
    let l1 = 0;
    let l2 = 0;
    let l3 = 0;
    let earnedPts = 0;
    stageNodes.forEach((n) => {
      const r = abilityRatings[n.id] || 'none';
      earnedPts += MASTERY_SCORE[r];
      if (r !== 'none') rated++;
      if (r === 'L1') l1++;
      if (r === 'L2') l2++;
      if (r === 'L3') l3++;
    });
    const masteryPct =
      stageNodes.length > 0 ? Math.round((earnedPts / (stageNodes.length * 3)) * 100) : 0;
    return { total: stageNodes.length, rated, l1, l2, l3, masteryPct };
  }, [stageNodes, abilityRatings]);

  // Six-module dual-track progress (Real-Time Stage Practice + Stage Block Cards + Parent Observation)
  const moduleProgress = useMemo(() => {
    const stageMap = stagePractice[activeStageId];
    return MATH_MODULES.map((mod) => {
      const nodes = stageNodes.filter((n) => n.moduleId === mod.id);
      const maxPts = Math.max(1, nodes.length * 3);
      const earnedPts = nodes.reduce((sum, n) => sum + MASTERY_SCORE[abilityRatings[n.id] || 'none'], 0);
      const obsPct = Math.round((earnedPts / maxPts) * 100);
      const ratedInMod = nodes.filter((n) => (abilityRatings[n.id] || 'none') !== 'none').length;

      const cell = stageMap?.[mod.id] || { attempts: 0, correct: 0, lastPracticedAt: null };
      const accuracy = cell.attempts > 0 ? Math.round((cell.correct / cell.attempts) * 100) : null;

      const modChallengeIds = getStageModuleChallengeIds(activeStageId, mod.id);
      const modSolvedCards = modChallengeIds.filter((id) => solvedSet.has(id)).length;

      const suggestion = evaluateModulePractice(
        cell.attempts,
        cell.correct,
        modSolvedCards,
        modChallengeIds.length,
      );

      // Live practice readiness score (0..100): 3+ correct with >=75% accuracy or solving cards reaches high readiness
      const practiceRatio = Math.min(1, cell.correct / 4);
      const accFactor = accuracy !== null ? accuracy / 100 : 0;
      const cardRatio = modChallengeIds.length > 0 ? modSolvedCards / modChallengeIds.length : 0;
      const livePracticePct =
        cell.attempts === 0 && modSolvedCards === 0
          ? 0
          : Math.round((practiceRatio * accFactor * 0.7 + cardRatio * 0.3) * 100);

      // Combined module progress bar reflects real practice immediately even before manual rating, and reaches 100% with parent confirmation
      const combinedPct = Math.max(obsPct, Math.min(85, livePracticePct));

      // Count how many nodes in this module would be upgraded if parent clicks "一键采纳建议"
      const upgradableNodes =
        suggestion.level === 'none'
          ? []
          : nodes.filter(
              (n) => MASTERY_SCORE[abilityRatings[n.id] || 'none'] < MASTERY_SCORE[suggestion.level],
            );

      const docModId = SHORT_MODULE_TO_DOC[mod.id];
      const modQuestions = questions.filter(
        (q) => q.enabled !== false && q.stage === activeStageId && q.module_id === docModId,
      );
      let independentCount = 0;
      let hintedCount = 0;
      modQuestions.forEach((q) => {
        const rec = questionMastery[q.question_id];
        if (!rec) return;
        if (rec.status === 'independent' || rec.status === 'mastered') {
          independentCount++;
        } else if (rec.status === 'hinted') {
          hintedCount++;
        }
      });

      return {
        mod,
        nodes,
        obsPct,
        livePracticePct,
        combinedPct,
        ratedInMod,
        attempts: cell.attempts,
        correct: cell.correct,
        accuracy,
        totalOnlineEver: gameStats[mod.id],
        modSolvedCards,
        modTotalCards: modChallengeIds.length,
        modTotalQuestions: modQuestions.length,
        independentCount,
        hintedCount,
        suggestion,
        upgradableNodes,
      };
    });
  }, [stageNodes, abilityRatings, gameStats, stagePractice, activeStageId, solvedSet, questions, questionMastery]);

  // Overall current-stage KPI summary across the 3 confirmed dimensions
  const stageDashboard = useMemo(() => {
    const totalAttempts = moduleProgress.reduce((s, m) => s + m.attempts, 0);
    const totalCorrect = moduleProgress.reduce((s, m) => s + m.correct, 0);
    const overallAccuracy =
      totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : null;
    const practicedModules = moduleProgress.filter(
      (m) => m.attempts > 0 || m.modSolvedCards > 0,
    ).length;

    // Interactive practice dimension score (coverage + accuracy)
    const practiceScore =
      totalAttempts === 0
        ? 0
        : Math.round(
            (practicedModules / 6) * 50 +
              Math.min(1, totalCorrect / 12) * 25 +
              ((overallAccuracy ?? 0) / 100) * 25,
          );

    // Composite stage completion: 40% interactive practice + 30% wooden task cards + 30% parent observation
    const overallCompletionPct = Math.round(
      practiceScore * 0.4 + stageChallengeSummary.pct * 0.3 + stageSummary.masteryPct * 0.3,
    );

    // Find priority focus module (lowest accuracy among practiced, or first unpracticed)
    const weakPracticed = moduleProgress
      .filter((m) => m.attempts >= 2 && (m.accuracy ?? 100) < 75)
      .sort((a, b) => (a.accuracy ?? 100) - (b.accuracy ?? 100))[0];

    const nextUnpracticed = moduleProgress.find((m) => m.attempts === 0 && m.modSolvedCards === 0);

    const readyForNextStage =
      overallCompletionPct >= 75 &&
      practicedModules >= 4 &&
      (overallAccuracy === null || overallAccuracy >= 75) &&
      Boolean(NEXT_STAGE_MAP[activeStageId]);

    const totalStageQuestions = moduleProgress.reduce((s, m) => s + m.modTotalQuestions, 0);
    const totalIndependent = moduleProgress.reduce((s, m) => s + m.independentCount, 0);
    const totalHinted = moduleProgress.reduce((s, m) => s + m.hintedCount, 0);

    return {
      totalAttempts,
      totalCorrect,
      overallAccuracy,
      practicedModules,
      practiceScore,
      overallCompletionPct,
      totalStageQuestions,
      totalIndependent,
      totalHinted,
      weakPracticed,
      nextUnpracticed,
      readyForNextStage,
    };
  }, [moduleProgress, stageChallengeSummary.pct, stageSummary.masteryPct, activeStageId]);

  const handleAdoptModuleSuggestion = (
    modName: string,
    nodesToUpgrade: Array<{ id: string }>,
    targetLevel: MasteryLevel,
  ) => {
    if (nodesToUpgrade.length === 0 || targetLevel === 'none') return;
    const updates: Record<string, MasteryLevel> = {};
    nodesToUpgrade.forEach((n) => {
      updates[n.id] = targetLevel;
    });
    onBatchSetAbilityRatings(updates);
    onNotify(
      `已将「${modName}」的 ${nodesToUpgrade.length} 项能力更新为 ${MASTERY_SHORT[targetLevel]}`,
      'success',
    );
  };

  const handleCopyReport = () => {
    const today = new Date().toLocaleDateString('zh-CN');
    const ageLine = childAgeBand
      ? `孩子年龄：${AGE_BAND_LABELS[childAgeBand]}${
          recommendedStageId ? `（系统推荐阶段：${recommendedStageId} ${STAGE_MAP[recommendedStageId].name}）` : ''
        }`
      : null;

    const lines: string[] = [
      `【抱抱羊·数感启蒙｜儿童数学能力成长档案】`,
      `记录日期：${today}`,
      ...(ageLine ? [ageLine] : []),
      `当前评估阶段：${stageMeta.id} ${stageMeta.name}（${stageMeta.ageRef}）`,
      `本阶段综合完成度：${stageDashboard.overallCompletionPct}%`,
      `· 互动练习：${
        stageDashboard.totalAttempts > 0
          ? `答对 ${stageDashboard.totalCorrect}/${stageDashboard.totalAttempts} 题（正确率 ${stageDashboard.overallAccuracy}% · 已覆盖 ${stageDashboard.practicedModules}/6 模块）`
          : '暂未开始本阶段线上练习'
      }`,
      `· 实木任务卡：已通关 ${stageChallengeSummary.solved}/${stageChallengeSummary.total} 张（${stageChallengeSummary.pct}%）`,
      `· 家长能力评估：已评估 ${stageSummary.rated}/${stageSummary.total} 项（L1 接触 ${stageSummary.l1} · L2 理解 ${stageSummary.l2} · L3 迁移 ${stageSummary.l3}）`,
      ``,
      `—— 六大数学模块实时表现与评估 ——`,
    ];

    moduleProgress.forEach(({ mod, nodes, attempts, correct, accuracy, modSolvedCards, modTotalCards, suggestion }) => {
      const pracText =
        attempts > 0
          ? `本阶段 ${correct}/${attempts} 题 · 正确率 ${accuracy}%`
          : '本阶段待练习';
      lines.push(
        `\n[${mod.code} ${mod.name}]（${pracText} · 实木卡 ${modSolvedCards}/${modTotalCards} · ${suggestion.statusLabel}）`,
      );
      nodes.forEach((n) => {
        const lvl = abilityRatings[n.id] || 'none';
        lines.push(`  · ${n.topic}：${MASTERY_TEXT[lvl]}`);
      });
    });

    lines.push(
      `\n说明：线上正确率与任务卡通关实时反映当前练习状态，L1–L3 最终评级由家长结合日常实体积木与生活操作确认。`,
    );

    const ok = copyTextSafe(lines.join('\n'));
    if (ok) {
      onNotify('成长档案报告已复制，可直接粘贴发送给家人或老师！', 'success');
    } else {
      onNotify('当前浏览器限制自动复制，请稍后重试', 'warn');
    }
  };

  const nextStageId = NEXT_STAGE_MAP[activeStageId];

  return (
    <div className="space-y-5">
      {/* ==================== HEADER + STAGE ADVISOR & REPORT ACTIONS ==================== */}
      <section className="p-5 rounded-2xl bg-white border border-[#E6DFD3] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#2D2118] tracking-tight flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-[#E85334]" />
              <span>儿童数学能力成长档案</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#6B5B4E]">
              实时汇总孩子线上练习正确率、实木任务卡通关与家长 L1–L3 观察评估，阶段与记录自动保存在本设备。
            </p>
            {(childAgeBand || recommendedStageId) && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5E4E41] pt-0.5">
                {childAgeBand && (
                  <span>
                    已记录年龄：<strong className="text-[#2D2118]">{AGE_BAND_LABELS[childAgeBand]}</strong>
                  </span>
                )}
                {childAgeBand && recommendedStageId && <span aria-hidden="true">·</span>}
                {recommendedStageId && (
                  <span>
                    系统建议起步：
                    <strong className="text-[#2F6B55]">
                      {recommendedStageId} {STAGE_MAP[recommendedStageId].name}
                    </strong>
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* 【阶段建议】 Button right beside the archive controls */}
            <button
              type="button"
              onClick={onOpenStageAdvisor}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FEF6F3] hover:bg-[#FDEAE3] border border-[#F4C4B7] text-[#C43C20] text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>阶段建议</span>
            </button>

            <button
              type="button"
              onClick={handleCopyReport}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#E85334] hover:bg-[#D14225] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>一键复制成长档案报告</span>
            </button>

            {confirmingReset ? (
              <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-[#FEF3F0] border border-[#F4C4B7]">
                <button
                  type="button"
                  onClick={() => {
                    onResetStageRatings(stageNodes.map((n) => n.id));
                    setConfirmingReset(false);
                    onNotify(`已重置 ${stageMeta.id} 阶段评估记录`);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#C43C20] text-white text-xs font-semibold whitespace-nowrap"
                >
                  确认清空本阶段
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingReset(false)}
                  className="px-2.5 py-1.5 rounded-lg bg-white text-[#5E4E41] text-xs font-medium whitespace-nowrap"
                >
                  取消
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingReset(true)}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#EFE9DF] border border-[#E6DFD3] text-xs font-semibold text-[#5E4E41] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>重置本阶段</span>
              </button>
            )}
          </div>
        </div>

        {/* Three-Tier Mastery Criteria Reference */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-[#EFE9DF] text-xs">
          <div className="p-3 rounded-xl bg-[#FFF8EE] border border-[#F3DFC1]">
            <div className="font-bold text-[#A45D18]">L1 接触 · 初步认识</div>
            <p className="text-[11px] text-[#6B5B4E] mt-0.5">在家长示范、手势或分步提示下能够完成操作。</p>
          </div>
          <div className="p-3 rounded-xl bg-[#EDF5F1] border border-[#C8E0D5]">
            <div className="font-bold text-[#235341]">L2 理解 · 独立操作</div>
            <p className="text-[11px] text-[#4C655A] mt-0.5">不依赖示范即可独立完成同类任务，并能说出原因。</p>
          </div>
          <div className="p-3 rounded-xl bg-[#FEF3F0] border border-[#F6D0C5]">
            <div className="font-bold text-[#C43C20]">L3 迁移 · 灵活应用</div>
            <p className="text-[11px] text-[#6B4E46] mt-0.5">换一种摆法、实体积木或生活情境，依然能独立解决。</p>
          </div>
        </div>
      </section>

      {/* ==================== CURRENT STAGE COMPLETION DASHBOARD ==================== */}
      <section className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E6DFD3] space-y-4">
        {/* Stage Switcher + Overall Completion Headline */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-[#ECE5D9] overflow-x-auto max-w-full">
            {DEVELOPMENTAL_STAGES.map((st) => {
              const isCurrent = activeStageId === st.id;
              const isRecommended = recommendedStageId === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    onChangeStage(st.id);
                    setConfirmingReset(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap transition-colors inline-flex items-center gap-1 ${
                    isCurrent
                      ? 'bg-white text-[#2D2118] font-bold shadow-xs'
                      : 'text-[#6B5B4E] font-medium hover:text-[#2D2118]'
                  }`}
                >
                  <span>
                    {st.id} · {st.name}
                  </span>
                  {isRecommended && (
                    <span className="text-[10px] font-bold text-[#E85334]">推荐</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <span className="text-[#6B5B4E]">本阶段综合完成度</span>
            <span className="text-lg font-extrabold font-mono tabular-nums text-[#E85334]">
              {stageDashboard.overallCompletionPct}%
            </span>
          </div>
        </div>

        {/* 3-Dimension Real-Time Stage KPI Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* KPI 1: Interactive Practice Accuracy & Coverage */}
          <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#2D2118] inline-flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-[#E85334]" />
                <span>互动练习实时表现</span>
              </span>
              <span className="font-mono tabular-nums font-bold text-[#2F6B55]">
                {stageDashboard.overallAccuracy !== null
                  ? `正确率 ${stageDashboard.overallAccuracy}%`
                  : '待开始'}
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-[#E8E0D4] overflow-hidden">
              <div
                className="h-full bg-[#2F6B55] rounded-full transition-all duration-300"
                style={{ width: `${stageDashboard.practiceScore}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#6B5B4E] font-mono tabular-nums">
              <span>
                答对 {stageDashboard.totalCorrect} / {stageDashboard.totalAttempts} 题
                {stageDashboard.totalStageQuestions > 0
                  ? ` · 独立过 ${stageDashboard.totalIndependent}/${stageDashboard.totalStageQuestions}`
                  : ''}
              </span>
              <span>已覆盖 {stageDashboard.practicedModules}/6 模块</span>
            </div>
          </div>

          {/* KPI 2: Wooden Block Task Card Progress */}
          <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#2D2118] inline-flex items-center gap-1.5">
                <Blocks className="w-3.5 h-3.5 text-[#E85334]" />
                <span>本阶段实木任务卡</span>
              </span>
              <span className="font-mono tabular-nums font-bold text-[#2D2118]">
                {stageChallengeSummary.solved} / {stageChallengeSummary.total} 张
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-[#E8E0D4] overflow-hidden">
              <div
                className="h-full bg-[#E85334] rounded-full transition-all duration-300"
                style={{ width: `${stageChallengeSummary.pct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#6B5B4E]">
              <span className="font-mono tabular-nums">通关率 {stageChallengeSummary.pct}%</span>
              <button
                type="button"
                onClick={() => onJumpToLab('M4', activeStageId, 'blocks')}
                className="font-semibold text-[#E85334] hover:underline whitespace-nowrap"
              >
                去拼搭闯关 →
              </button>
            </div>
          </div>

          {/* KPI 3: Parent L1-L3 Observation Mastery */}
          <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#2D2118] inline-flex items-center gap-1.5">
                <ClipboardCheck className="w-3.5 h-3.5 text-[#2F6B55]" />
                <span>家长能力评估进度</span>
              </span>
              <span className="font-mono tabular-nums font-bold text-[#2F6B55]">
                {stageSummary.rated} / {stageSummary.total} 项
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-[#E8E0D4] overflow-hidden">
              <div
                className="h-full bg-[#2F6B55] rounded-full transition-all duration-300"
                style={{ width: `${stageSummary.masteryPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#6B5B4E] font-mono tabular-nums">
              <span>理解/迁移 {stageSummary.l2 + stageSummary.l3} 项</span>
              <span>接触 {stageSummary.l1} 项</span>
            </div>
          </div>
        </div>

        {/* Dynamic Actionable Stage Guidance Strip */}
        {stageDashboard.readyForNextStage && nextStageId ? (
          <div className="px-4 py-3 rounded-xl bg-[#EDF5F1] border border-[#C5DFD2] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[#235341]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                <strong>本阶段基础扎实！</strong>
                孩子在 {stageMeta.id} 阶段综合完成度已达 {stageDashboard.overallCompletionPct}%，可以尝试进阶到下一阶段。
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                onChangeStage(nextStageId);
                onNotify(`已进阶至「${nextStageId} ${STAGE_MAP[nextStageId].name}」`, 'success');
              }}
              className="px-3 py-1.5 rounded-lg bg-[#2F6B55] hover:bg-[#235341] text-white font-semibold whitespace-nowrap transition-colors"
            >
              进入 {nextStageId} {STAGE_MAP[nextStageId].name} →
            </button>
          </div>
        ) : stageDashboard.weakPracticed ? (
          <div className="px-4 py-3 rounded-xl bg-[#FFF8EE] border border-[#F3DFC1] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[#8C4D11]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                <strong>优先巩固建议：</strong>「{stageDashboard.weakPracticed.mod.name}」本阶段正确率为{' '}
                <span className="font-mono font-bold">{stageDashboard.weakPracticed.accuracy}%</span>
                ，建议结合 3cm 实体积木带着孩子放慢再练 2–3 题。
              </span>
            </div>
            <button
              type="button"
              onClick={() => onJumpToLab(stageDashboard.weakPracticed!.mod.id, activeStageId)}
              className="font-bold text-[#A45D18] hover:underline whitespace-nowrap"
            >
              去巩固{stageDashboard.weakPracticed.mod.shortName} →
            </button>
          </div>
        ) : stageDashboard.nextUnpracticed ? (
          <div className="px-4 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E4E41]">
            <span>
              <strong className="text-[#2D2118]">下一步建议：</strong>
              {stageDashboard.totalAttempts === 0
                ? `开启 ${stageMeta.id} 阶段首轮练习，推荐先从「${stageDashboard.nextUnpracticed.mod.name}」入手。`
                : `本阶段还有 ${6 - stageDashboard.practicedModules} 个模块尚未练习，推荐下一步体验「${stageDashboard.nextUnpracticed.mod.name}」。`}
            </span>
            <button
              type="button"
              onClick={() => onJumpToLab(stageDashboard.nextUnpracticed!.mod.id, activeStageId)}
              className="font-semibold text-[#E85334] hover:underline whitespace-nowrap"
            >
              去{stageDashboard.nextUnpracticed.mod.shortName}练习 →
            </button>
          </div>
        ) : null}

        {/* 6-Module Dual-Track Compact Overview Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {moduleProgress.map(
            ({
              mod,
              nodes,
              combinedPct,
              ratedInMod,
              attempts,
              correct,
              accuracy,
              modSolvedCards,
              modTotalCards,
              suggestion,
            }) => {
              const barColor =
                suggestion.statusTone === 'great'
                  ? 'bg-[#E85334]'
                  : suggestion.statusTone === 'good'
                  ? 'bg-[#2F6B55]'
                  : suggestion.statusTone === 'warm'
                  ? 'bg-[#D68B3A]'
                  : 'bg-[#2F6B55]';

              const statusTextCls =
                suggestion.statusTone === 'great'
                  ? 'text-[#C43C20]'
                  : suggestion.statusTone === 'good'
                  ? 'text-[#2F6B55]'
                  : suggestion.statusTone === 'warm'
                  ? 'text-[#A45D18]'
                  : 'text-[#8A7968]';

              return (
                <div
                  key={mod.id}
                  className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-1 text-xs">
                    <span className="font-bold text-[#2D2118] truncate">{mod.name}</span>
                    <span className="font-mono tabular-nums text-[11px] font-bold text-[#2D2118]">
                      {combinedPct}%
                    </span>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-[#E8E0D4] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${combinedPct}%` }}
                    />
                  </div>

                  <div className={`text-[10px] font-semibold ${statusTextCls}`}>
                    {suggestion.statusLabel}
                    {accuracy !== null ? ` · ${accuracy}%` : ''}
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-[#6B5B4E] font-mono tabular-nums">
                    <span>
                      {attempts > 0 ? `练 ${correct}/${attempts}` : `卡 ${modSolvedCards}/${modTotalCards}`}
                    </span>
                    <span>观察 {ratedInMod}/{nodes.length}</span>
                  </div>
                </div>
              );
            },
          )}
        </div>
      </section>

      {/* ==================== MODULE-GROUPED DUAL-TRACK ASSESSMENT CARDS ==================== */}
      <div className="space-y-4">
        {moduleProgress.map(
          ({
            mod,
            nodes,
            attempts,
            correct,
            accuracy,
            totalOnlineEver,
            modSolvedCards,
            modTotalCards,
            modTotalQuestions,
            independentCount,
            hintedCount,
            suggestion,
            upgradableNodes,
          }) => {
            const hasLiveSignal = attempts > 0 || modSolvedCards > 0;
            return (
              <section
                key={mod.id}
                className="bg-white rounded-2xl border border-[#E6DFD3] overflow-hidden"
              >
                {/* Module Header */}
                <div className="px-4 sm:px-5 py-3 bg-[#FAF8F5] border-b border-[#EFE9DF] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#E85334]">{mod.code}</span>
                    <h2 className="text-sm font-extrabold text-[#2D2118]">{mod.name}</h2>
                    <span className="text-[#8A7968]" aria-hidden="true">·</span>
                    <span className="text-[#5E4E41] font-mono tabular-nums">
                      {attempts > 0
                        ? `本阶段 ${correct}/${attempts} 题（正确率 ${accuracy}%）`
                        : `本阶段待练习（全阶段累计 ${totalOnlineEver} 题）`}
                    </span>
                    {modTotalQuestions > 0 && (independentCount > 0 || hintedCount > 0) && (
                      <>
                        <span className="text-[#8A7968]" aria-hidden="true">·</span>
                        <span className="text-[#2F6B55] font-mono tabular-nums">
                          独立完成 {independentCount}/{modTotalQuestions}
                          {hintedCount > 0 ? ` · 提示完成 ${hintedCount}` : ''}
                        </span>
                      </>
                    )}
                    {modTotalCards > 0 && (
                      <>
                        <span className="text-[#8A7968]" aria-hidden="true">·</span>
                        <span className="text-[#6B5B4E] font-mono tabular-nums">
                          实木卡 {modSolvedCards}/{modTotalCards}
                        </span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onJumpToLab(mod.id, activeStageId)}
                    className="text-xs font-semibold text-[#E85334] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <span>去{mod.shortName}实验室练习</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Dual-Track System Evaluation Suggestion Banner (with One-Click Adoption) */}
                {hasLiveSignal && suggestion.level !== 'none' && (
                  <div className="px-4 sm:px-5 py-2.5 bg-[#FCFAF7] border-b border-[#F1EBE1] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                    <div className="flex items-start gap-2 min-w-0">
                      <Sparkles
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          suggestion.statusTone === 'great'
                            ? 'text-[#E85334]'
                            : suggestion.statusTone === 'good'
                            ? 'text-[#2F6B55]'
                            : 'text-[#A45D18]'
                        }`}
                      />
                      <div className="min-w-0">
                        <span className="font-bold text-[#2D2118]">{suggestion.headline}</span>
                        <span className="text-[#6B5B4E] ml-1.5">{suggestion.detail}</span>
                      </div>
                    </div>

                    {upgradableNodes.length > 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleAdoptModuleSuggestion(mod.name, upgradableNodes, suggestion.level)
                        }
                        className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#2D2118] hover:bg-[#1E1610] text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Check className="w-3.5 h-3.5 text-[#F69882]" />
                        <span>一键采纳为 {MASTERY_SHORT[suggestion.level]}</span>
                      </button>
                    ) : (
                      <span className="text-[11px] font-semibold text-[#2F6B55] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>已与建议同步</span>
                      </span>
                    )}
                  </div>
                )}

                {/* Skill Assessment Rows */}
                <div className="divide-y divide-[#F1EBE1]">
                  {nodes.map((node) => {
                    const current = abilityRatings[node.id] || 'none';
                    return (
                      <div
                        key={node.id}
                        className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2">
                            {current === 'L2' || current === 'L3' ? (
                              <CheckCircle2 className="w-4 h-4 text-[#2F6B55] shrink-0" />
                            ) : current === 'L1' ? (
                              <Sparkles className="w-3.5 h-3.5 text-[#A45D18] shrink-0" />
                            ) : (
                              <span className="w-2 h-2 rounded-full bg-[#D8CEC0] shrink-0 ml-1 mr-1" />
                            )}
                            <h3 className="text-sm font-bold text-[#2D2118]">{node.topic}</h3>
                          </div>
                          <p className="text-xs text-[#5E4E41] leading-relaxed pl-6">{node.goal}</p>
                          <p className="text-[11px] text-[#6B5B4E] pl-6">
                            <strong className="text-[#2F6B55]">家长观察要点：</strong>
                            {node.observeTip}
                          </p>
                        </div>

                        {/* 4-State Mastery Touch Selector (≥40px touch height) */}
                        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#F5F0E8] border border-[#E6DFD3] shrink-0 lg:w-[320px]">
                          {MASTERY_OPTIONS.map((opt) => {
                            const active = current === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => onSetAbilityRating(node.id, opt.value)}
                                className={`min-h-[40px] px-1.5 py-1.5 rounded-lg text-[11px] transition-all text-center whitespace-nowrap ${
                                  active
                                    ? opt.activeCls
                                    : 'text-[#6B5B4E] hover:text-[#2D2118] font-medium'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          },
        )}
      </div>
    </div>
  );
};
