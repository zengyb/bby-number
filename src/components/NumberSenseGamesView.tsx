import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Blocks,
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Flame,
  Hash,
  PlusCircle,
  Ruler,
  Scale,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import {
  DEVELOPMENTAL_STAGES,
  MATH_MODULES,
  MATH_MODULE_MAP,
  STAGE_MAP,
  getStageModuleChallenges,
} from '../data/curriculum';
import { SHORT_MODULE_TO_DOC } from '../data/knowledgeGraph';
import {
  GameStats,
  KitId,
  KitSpec,
  LabPlayMode,
  MathModuleId,
  PlacedPiece,
  QuestionMasteryRecord,
  StageId,
  StructuredQuestion,
} from '../types/moduwood';
import { playWoodSound } from '../utils/audio';
import { BlockChallengeBoard } from './BlockChallengeBoard';
import { ReturnToLabContext } from './PrintCenterView';
import { StructuredQuestionPlayer } from './StructuredQuestionPlayer';

interface NumberSenseGamesViewProps {
  activeKitId: KitId;
  activeStageId: StageId;
  onChangeStage: (stage: StageId) => void;
  questions: StructuredQuestion[];
  questionMastery: Record<string, QuestionMasteryRecord>;
  requestedModule?: MathModuleId | null;
  requestedStage?: StageId | null;
  requestedPlayMode?: LabPlayMode | null;
  requestedQuestionId?: string | null;
  requestedChallengeId?: string | null;
  onConsumeRequest?: () => void;
  soundEnabled: boolean;
  gameStats: GameStats;
  solvedChallengeIds: string[];
  onMarkChallengeSolved: (challengeId: string) => void;
  onRecordGameAttempt: (
    stageId: StageId,
    moduleId: MathModuleId,
    isCorrect: boolean,
    newStreak: number,
    questionMeta?: { questionId: string; knowledgeId: string; usedHint: boolean },
  ) => void;
  onPrintChallenge: (challengeId: string, context?: Partial<ReturnToLabContext>) => void;
  onPrintQuestion: (question: StructuredQuestion, context?: Partial<ReturnToLabContext>) => void;
  onOpenPadMode: (
    source: 'question' | 'challenge' | 'board',
    challengeId?: string,
    pieces?: PlacedPiece[],
    question?: StructuredQuestion,
  ) => void;
  savedPxPerCm: number | null;
  shopEnabled: boolean;
  shopKits?: KitSpec[];
  onOpenShopDrawer: (focusKitId?: KitId) => void;
  onNotify: (text: string, tone?: 'dark' | 'success' | 'warn') => void;
}

const MODULE_ICONS: Record<MathModuleId, React.FC<{ className?: string }>> = {
  M1: Hash,
  M2: PlusCircle,
  M3: Compass,
  M4: Box,
  M5: Ruler,
  M6: Scale,
};

export const NumberSenseGamesView: React.FC<NumberSenseGamesViewProps> = ({
  activeKitId,
  activeStageId,
  onChangeStage,
  questions,
  questionMastery,
  requestedModule,
  requestedStage,
  requestedPlayMode,
  requestedQuestionId,
  requestedChallengeId,
  onConsumeRequest,
  soundEnabled,
  gameStats,
  solvedChallengeIds,
  onMarkChallengeSolved,
  onRecordGameAttempt,
  onPrintChallenge,
  onPrintQuestion,
  onOpenPadMode,
  savedPxPerCm,
  shopEnabled,
  shopKits,
  onOpenShopDrawer,
  onNotify,
}) => {
  const [activeModule, setActiveModule] = useState<MathModuleId>('M1');
  const [playMode, setPlayMode] = useState<LabPlayMode>('interactive');
  const [questionIdx, setQuestionIdx] = useState(0);
  const [roundNonce, setRoundNonce] = useState(0);
  const [streak, setStreak] = useState(0);
  const [pendingQuestionId, setPendingQuestionId] = useState<string | null>(null);

  // Sticky single-line collapsed header state on scroll
  const headerSentinelRef = useRef<HTMLDivElement | null>(null);
  const [isHeaderCollapsed, setIsHeaderCollapsed] = useState(false);
  const [quickSwitcherOpen, setQuickSwitcherOpen] = useState(false);

  useEffect(() => {
    const sentinel = headerSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const collapsed = !entry.isIntersecting && entry.boundingClientRect.top < 80;
        setIsHeaderCollapsed(collapsed);
        if (!collapsed) setQuickSwitcherOpen(false);
      },
      { rootMargin: '-66px 0px 0px 0px', threshold: 0 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  // Consume external jump requests (e.g. from Parent Center -> Ability Archive or Return-from-Print)
  useEffect(() => {
    if (
      !requestedModule &&
      !requestedStage &&
      !requestedPlayMode &&
      !requestedQuestionId &&
      !requestedChallengeId
    ) {
      return;
    }
    if (requestedStage) onChangeStage(requestedStage);
    if (requestedModule) setActiveModule(requestedModule);
    if (requestedPlayMode) setPlayMode(requestedPlayMode);
    if (requestedQuestionId) {
      setPendingQuestionId(requestedQuestionId);
    } else {
      setQuestionIdx(0);
    }
    onConsumeRequest?.();
  }, [
    requestedModule,
    requestedStage,
    requestedPlayMode,
    requestedQuestionId,
    requestedChallengeId,
    onChangeStage,
    onConsumeRequest,
  ]);

  const currentStageMeta = STAGE_MAP[activeStageId];
  const currentModuleMeta = MATH_MODULE_MAP[activeModule];
  const currentDocModule = SHORT_MODULE_TO_DOC[activeModule];

  // Filter enabled structured questions for active stage + module
  const stageModuleQuestions = useMemo(
    () =>
      questions.filter(
        (q) => q.enabled !== false && q.stage === activeStageId && q.module_id === currentDocModule,
      ),
    [questions, activeStageId, currentDocModule],
  );

  // Physical wood block challenges for this stage + module
  const stageModuleChallenges = useMemo(
    () => getStageModuleChallenges(activeStageId, activeModule),
    [activeStageId, activeModule],
  );

  const hasBlockChallenges = stageModuleChallenges.length > 0;

  // Restore exact question index when returning from Print Center
  useEffect(() => {
    if (!pendingQuestionId) return;
    const foundIdx = stageModuleQuestions.findIndex((q) => q.question_id === pendingQuestionId);
    if (foundIdx >= 0) {
      setQuestionIdx(foundIdx);
      setPendingQuestionId(null);
    }
  }, [pendingQuestionId, stageModuleQuestions]);

  // Reset playMode, question index, and variation round smoothly when switching module or stage manually
  useEffect(() => {
    if (!pendingQuestionId) {
      setQuestionIdx(0);
      setRoundNonce(0);
    }
    if (!hasBlockChallenges && playMode === 'blocks') {
      setPlayMode('interactive');
    }
  }, [activeStageId, activeModule, hasBlockChallenges, playMode, pendingQuestionId]);

  const safeQuestionIdx = Math.min(questionIdx, Math.max(0, stageModuleQuestions.length - 1));
  const currentQuestion = stageModuleQuestions[safeQuestionIdx] || null;

  const totalInteractiveSolved =
    gameStats.M1 + gameStats.M2 + gameStats.M3 + gameStats.M4 + gameStats.M5 + gameStats.M6;

  const handleSelectModule = (modId: MathModuleId) => {
    setActiveModule(modId);
    setQuestionIdx(0);
    setRoundNonce(0);
    const modChallenges = getStageModuleChallenges(activeStageId, modId);
    setPlayMode(modId === 'M4' && modChallenges.length > 0 ? 'blocks' : 'interactive');
    playWoodSound('rotate', soundEnabled);
  };

  const handleSwitchQuestion = (nextIdx: number) => {
    if (stageModuleQuestions.length === 0) return;
    if (nextIdx >= stageModuleQuestions.length) {
      const nextRound = roundNonce + 1;
      setRoundNonce(nextRound);
      setQuestionIdx(0);
      playWoodSound('success', soundEnabled);
      onNotify(`已完成本轮全部题目，已自动换新数值开启第 ${nextRound + 1} 轮练习`, 'success');
      return;
    }
    const normalized = (nextIdx + stageModuleQuestions.length) % stageModuleQuestions.length;
    setQuestionIdx(normalized);
    playWoodSound('rotate', soundEnabled);
  };

  const handleAttemptResult = (
    question: StructuredQuestion,
    isCorrect: boolean,
    usedHint: boolean,
  ) => {
    const nextStreak = isCorrect ? streak + 1 : 0;
    setStreak(nextStreak);
    onRecordGameAttempt(activeStageId, activeModule, isCorrect, nextStreak, {
      questionId: question.question_id,
      knowledgeId: question.knowledge_id,
      usedHint,
    });
  };

  return (
    <div className="space-y-3.5">
      {/* ==================== COMPACT EXPANDED HEADER: STAGE SELECTOR & PROGRESS ==================== */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-lg sm:text-xl font-extrabold text-[#2D2118] tracking-tight">
            抱抱羊数学实验室
          </h1>
          <div className="flex items-center gap-2.5 text-xs text-[#6B5B4E] font-mono tabular-nums">
            <span className="inline-flex items-center gap-1 text-[#E85334] font-semibold">
              <Flame className="w-3.5 h-3.5" />
              连胜 {streak}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              已通 <strong className="text-[#2D2118]">{solvedChallengeIds.length}</strong> 关
            </span>
            <span aria-hidden="true">·</span>
            <span>
              互动 <strong className="text-[#2D2118]">{totalInteractiveSolved}</strong> 题
            </span>
          </div>
        </div>

        <div className="inline-flex p-1 rounded-2xl bg-[#ECE5D9] overflow-x-auto max-w-full self-start lg:self-auto">
          {DEVELOPMENTAL_STAGES.map((st) => {
            const active = st.id === activeStageId;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  onChangeStage(st.id);
                  playWoodSound('rotate', soundEnabled);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs whitespace-nowrap transition-all ${
                  active
                    ? 'bg-white text-[#2D2118] font-bold shadow-xs'
                    : 'text-[#6B5B4E] font-medium hover:text-[#2D2118]'
                }`}
              >
                {st.id} · {st.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== 6 COMPACT MODULE CARDS ==================== */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
        {MATH_MODULES.map((mod, idx) => {
          const Icon = MODULE_ICONS[mod.id];
          const active = activeModule === mod.id;
          const docModId = SHORT_MODULE_TO_DOC[mod.id];
          const modStageQuestions = questions.filter(
            (q) => q.enabled !== false && q.stage === activeStageId && q.module_id === docModId,
          );
          const independentDone = modStageQuestions.filter((q) => {
            const rec = questionMastery[q.question_id];
            return rec && (rec.status === 'independent' || rec.status === 'mastered');
          }).length;
          const modChallenges = getStageModuleChallenges(activeStageId, mod.id);
          const solvedModChallenges = modChallenges.filter((c) =>
            solvedChallengeIds.includes(c.id),
          ).length;

          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => handleSelectModule(mod.id)}
              className={`px-2.5 py-2 rounded-2xl border text-left transition-all flex flex-col justify-between gap-1.5 ${
                active
                  ? 'bg-white border-[#E85334] ring-1 ring-[#E85334]/20 shadow-xs'
                  : 'bg-white/75 border-[#E6DFD3] hover:bg-white hover:border-[#CBBCA6]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                    active ? 'bg-[#FEF3F0] text-[#E85334]' : 'bg-[#F5EFE6] text-[#6B5B4E]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <span className="text-[11px] font-mono tabular-nums text-[#8A7968]">
                  {mod.id === 'M4' && modChallenges.length > 0
                    ? `拼搭 ${solvedModChallenges}/${modChallenges.length}`
                    : `${independentDone}/${modStageQuestions.length}`}
                </span>
              </div>

              <div>
                <div className="text-xs font-extrabold text-[#2D2118] flex items-center gap-1">
                  <span className="font-mono text-[10px] text-[#8A7968]">0{idx + 1}</span>
                  <span className="truncate">{mod.name}</span>
                </div>
                <p className="text-[11px] text-[#6B5B4E] truncate leading-tight mt-0.5">
                  {mod.labSubtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Sentinel watched by IntersectionObserver to collapse header into sticky single-line bar */}
      <div ref={headerSentinelRef} className="h-px w-full" aria-hidden="true" />

      {/* ==================== STICKY SINGLE-LINE COLLAPSED BAR ON SCROLL ==================== */}
      {isHeaderCollapsed && (
        <div className="sticky top-[54px] md:top-16 z-20 -mx-3.5 sm:-mx-6 px-3.5 sm:px-6 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E6DFD3] shadow-[0_4px_14px_rgba(45,33,24,0.06)]">
          <div className="max-w-7xl mx-auto py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2 text-xs min-w-0">
              <span className="font-extrabold text-[#E85334] whitespace-nowrap shrink-0">
                {currentStageMeta.id} {currentStageMeta.name}
              </span>
              <span className="text-[#C7BBA9] shrink-0" aria-hidden="true">
                ·
              </span>
              <span className="font-bold text-[#2D2118] whitespace-nowrap shrink-0">
                {currentModuleMeta.name}
              </span>
              <span className="text-[#C7BBA9] shrink-0" aria-hidden="true">
                ·
              </span>
              <span className="text-[#6B5B4E] truncate">
                {playMode === 'blocks' && hasBlockChallenges
                  ? `原木拼搭实操（${stageModuleChallenges.length}关）`
                  : currentQuestion
                  ? `第 ${safeQuestionIdx + 1}/${stageModuleQuestions.length} 题 · ${currentQuestion.title}`
                  : '互动题'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setQuickSwitcherOpen((v) => !v)}
              className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#F5EFE6] border border-[#DFD5C5] text-xs font-semibold text-[#2D2118] inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            >
              <span>{quickSwitcherOpen ? '收起' : '展开切换'}</span>
              {quickSwitcherOpen ? (
                <ChevronUp className="w-3.5 h-3.5 text-[#E85334]" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[#6B5B4E]" />
              )}
            </button>
          </div>

          {/* Expandable In-Place Stage & Module Quick Switcher */}
          {quickSwitcherOpen && (
            <div className="max-w-7xl mx-auto pb-3 pt-1.5 border-t border-[#EFE9DF] space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-[#8A7968] mr-1">阶段：</span>
                {DEVELOPMENTAL_STAGES.map((st) => {
                  const active = st.id === activeStageId;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        onChangeStage(st.id);
                        setQuickSwitcherOpen(false);
                        playWoodSound('rotate', soundEnabled);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs transition-colors ${
                        active
                          ? 'bg-[#2D2118] text-white font-bold'
                          : 'bg-white border border-[#E6DFD3] text-[#5E4E41] hover:bg-[#FAF8F5]'
                      }`}
                    >
                      {st.id} · {st.name}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-[#8A7968] mr-1">模块：</span>
                {MATH_MODULES.map((mod) => {
                  const active = mod.id === activeModule;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => {
                        handleSelectModule(mod.id);
                        setQuickSwitcherOpen(false);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs transition-colors ${
                        active
                          ? 'bg-[#E85334] text-white font-bold'
                          : 'bg-white border border-[#E6DFD3] text-[#5E4E41] hover:bg-[#FAF8F5]'
                      }`}
                    >
                      {mod.name}
                    </button>
                  );
                })}

                {hasBlockChallenges && (
                  <button
                    type="button"
                    onClick={() => {
                      setPlayMode((m) => (m === 'blocks' ? 'interactive' : 'blocks'));
                      setQuickSwitcherOpen(false);
                      playWoodSound('rotate', soundEnabled);
                    }}
                    className="ml-auto px-2.5 py-1 rounded-lg bg-[#FEF3F0] border border-[#F4C4B7] text-[#C43C20] text-xs font-bold whitespace-nowrap"
                  >
                    {playMode === 'blocks' ? '切回趣味互动题' : '切到原木拼搭实操'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== ACTIVE LAB WORKSPACE CARD ==================== */}
      <section className="rounded-3xl bg-white border border-[#E6DFD3] overflow-hidden shadow-xs">
        {/* Top Context & Mode Bar */}
        <div className="px-4 sm:px-6 py-2.5 bg-[#FAF8F5] border-b border-[#EFE9DF] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
            <span className="font-extrabold text-[#2D2118]">
              {currentDocModule} {currentModuleMeta.name}实验室
            </span>
            <span className="text-[#C7BBA9]" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-[#6B5B4E]">
              {currentStageMeta.id} {currentStageMeta.name}（{currentStageMeta.ageRef}）
            </span>
          </div>

          {/* Play Mode Switcher anchored cleanly on the right — zero horizontal shift across modes */}
          {hasBlockChallenges && (
            <div className="inline-flex p-0.5 rounded-xl bg-[#ECE5D9] text-xs shrink-0">
              <button
                type="button"
                onClick={() => {
                  setPlayMode('interactive');
                  playWoodSound('rotate', soundEnabled);
                }}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
                  playMode === 'interactive'
                    ? 'bg-white text-[#2D2118] font-bold shadow-xs'
                    : 'text-[#6B5B4E] hover:text-[#2D2118]'
                }`}
              >
                趣味互动题（{stageModuleQuestions.length}）
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlayMode('blocks');
                  playWoodSound('rotate', soundEnabled);
                }}
                className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                  playMode === 'blocks'
                    ? 'bg-white text-[#E85334] font-bold shadow-xs'
                    : 'text-[#6B5B4E] hover:text-[#2D2118]'
                }`}
              >
                <Blocks className="w-3.5 h-3.5" />
                原木拼搭实操（{stageModuleChallenges.length}关）
              </button>
            </div>
          )}
        </div>

        {/* Workspace Stage Content */}
        {playMode === 'blocks' && hasBlockChallenges ? (
          <BlockChallengeBoard
            challenges={stageModuleChallenges}
            stageId={activeStageId}
            moduleId={activeModule}
            requestedChallengeId={requestedChallengeId}
            soundEnabled={soundEnabled}
            solvedChallengeIds={solvedChallengeIds}
            onMarkChallengeSolved={onMarkChallengeSolved}
            onPrintChallenge={(chId) =>
              onPrintChallenge(chId, {
                stage: activeStageId,
                module: activeModule,
                playMode: 'blocks',
                challengeId: chId,
                title: stageModuleChallenges.find((c) => c.id === chId)?.title,
              })
            }
            onOpenPadMode={onOpenPadMode}
            savedPxPerCm={savedPxPerCm}
            shopEnabled={shopEnabled}
            shopKits={shopKits}
            onOpenShopDrawer={onOpenShopDrawer}
            onNotify={onNotify}
          />
        ) : currentQuestion ? (
          <>
            {/* Clean Stage-Progressive Question Selector Strip with anchored < 1/N > controls on right */}
            {stageModuleQuestions.length > 1 && (
              <div className="px-4 sm:px-6 py-2.5 bg-[#FDFBF8] border-b border-[#F2ECE2] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 overflow-x-auto min-w-0 flex-1">
                  {stageModuleQuestions.map((q, idx) => {
                    const active = idx === safeQuestionIdx;
                    const rec = questionMastery[q.question_id];
                    const done = rec && (rec.status === 'independent' || rec.status === 'mastered');
                    const hinted = rec && rec.status === 'hinted';
                    return (
                      <button
                        key={q.question_id}
                        type="button"
                        onClick={() => handleSwitchQuestion(idx)}
                        className={`px-3 py-1.5 rounded-xl text-xs whitespace-nowrap transition-colors border inline-flex items-center gap-1.5 shrink-0 ${
                          active
                            ? 'bg-[#2D2118] border-[#2D2118] text-white font-bold'
                            : 'bg-white border-[#E6DFD3] text-[#5E4E41] hover:bg-[#FAF8F5]'
                        }`}
                      >
                        <span className="font-mono text-[11px] tabular-nums opacity-70">
                          0{idx + 1}
                        </span>
                        <span className="max-w-[160px] truncate">{q.title}</span>
                        {done && (
                          <span className={active ? 'text-[#86E2B8]' : 'text-[#2F6B55]'}>✓</span>
                        )}
                        {!done && hinted && (
                          <span className={active ? 'text-[#FCD34D]' : 'text-[#B26B27]'}>·</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="inline-flex items-center gap-1 shrink-0 pl-2 border-l border-[#EFE9DF]">
                  <button
                    type="button"
                    aria-label="上一题"
                    onClick={() => handleSwitchQuestion(safeQuestionIdx - 1)}
                    className="min-w-[32px] min-h-[32px] rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#E2D8C8] flex items-center justify-center text-[#2D2118]"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-1.5 text-xs font-mono tabular-nums text-[#6B5B4E]">
                    {safeQuestionIdx + 1}/{stageModuleQuestions.length}
                  </span>
                  <button
                    type="button"
                    aria-label="下一题"
                    onClick={() => handleSwitchQuestion(safeQuestionIdx + 1)}
                    className="min-w-[32px] min-h-[32px] rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#E2D8C8] flex items-center justify-center text-[#2D2118]"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            <StructuredQuestionPlayer
              question={currentQuestion}
              questionIndex={safeQuestionIdx}
              totalInPool={stageModuleQuestions.length}
              mastery={questionMastery[currentQuestion.question_id]}
              soundEnabled={soundEnabled}
              autoVariationNonce={roundNonce}
              onAttemptResult={handleAttemptResult}
              onNextQuestion={() => handleSwitchQuestion(safeQuestionIdx + 1)}
              onPrintQuestion={(q) =>
                onPrintQuestion(q, {
                  stage: activeStageId,
                  module: activeModule,
                  playMode: 'interactive',
                  questionId: q.question_id,
                  title: q.title,
                })
              }
              onOpenPadQuestion={(q) => onOpenPadMode('question', undefined, undefined, q)}
            />
          </>
        ) : (
          <div className="p-10 text-center space-y-2 text-sm text-[#6B5B4E]">
            <p className="font-bold text-[#2D2118]">当前阶段与模块暂无已启用的互动题</p>
            <p className="text-xs">
              您可以切换其他阶段，或由管理员在「家长中心 → 账号与管理」中启用/导入新题目。
            </p>
          </div>
        )}
      </section>

      {/* Optional Shop Banner — strictly hidden when shopEnabled is false (default) */}
      {shopEnabled && playMode === 'interactive' && (
        <div className="p-4 rounded-2xl bg-[#F5EFE6] border border-[#E6DCCE] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-[#5E4E41]">
            <Sparkles className="w-4 h-4 text-[#E85334] shrink-0" />
            <span>
              线上练完后，搭配 3cm 实木积木亲手摆一摆，触觉与视觉结合记忆更深！
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenShopDrawer(currentStageMeta.recommendedKitId || activeKitId)}
            className="px-4 py-2 rounded-xl bg-[#2D2118] hover:bg-[#1E1610] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#F69882]" />
            查看配套实体积木
          </button>
        </div>
      )}
    </div>
  );
};
