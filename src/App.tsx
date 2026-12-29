/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Blocks,
  BookOpenCheck,
  Compass,
  ShoppingBag,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { KitShopDrawer } from './components/KitShopDrawer';
import { NumberSenseGamesView } from './components/NumberSenseGamesView';
import { PadMatModal } from './components/PadMatModal';
import { ParentCenterView } from './components/ParentCenterView';
import { ReturnToLabContext } from './components/PrintCenterView';
import { StageAdvisorModal } from './components/StageAdvisorModal';
import { WorkshopView } from './components/WorkshopView';
import { getAllChallenges } from './data/challenges';
import { STAGE_MAP, getChallengePedagogy } from './data/curriculum';
import { BUILTIN_QUESTIONS, createDefaultShopConfig } from './data/questionBank';
import {
  AuthUser,
  ChildAgeBand,
  CustomPrintCard,
  KitId,
  LabPlayMode,
  LocalAppProgress,
  MasteryLevel,
  MathModuleId,
  NavTab,
  ParentSubTab,
  PlacedPiece,
  QuestionMasteryRecord,
  QuestionMasteryStatus,
  ShopConfig,
  StageId,
  StructuredQuestion,
  ToastMessage,
  WorkshopMode,
} from './types/moduwood';
import { fetchBootstrap } from './utils/apiClient';
import { sanitizeQuestionList } from './utils/questionSanitizer';
import { playWoodSound } from './utils/audio';
import { loadLocalProgress, saveLocalProgress } from './utils/storage';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'lab', label: '数学实验室', icon: Compass },
  { id: 'sandbox', label: '自由拼搭', icon: Blocks },
  { id: 'parent', label: '家长中心', icon: BookOpenCheck },
];

export default function App() {
  const [progress, setProgress] = useState<LocalAppProgress>(() => loadLocalProgress());
  const [activeTab, setActiveTab] = useState<NavTab>('lab');
  const [parentSubTab, setParentSubTab] = useState<ParentSubTab>('archive');

  // Dynamic backend config & structured question bank (defaults keep shop hidden & 48 built-in questions ready)
  const [shopConfig, setShopConfig] = useState<ShopConfig>(() => createDefaultShopConfig());
  const [questions, setQuestions] = useState<StructuredQuestion[]>(() => BUILTIN_QUESTIONS);
  const [adminInitialized, setAdminInitialized] = useState<boolean | null>(null);
  const [storageBackend, setStorageBackend] = useState<'cloudflare_d1' | 'local_server'>('local_server');
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  // First-visit & on-demand Stage Recommendation Modal
  const [stageAdvisorOpen, setStageAdvisorOpen] = useState<boolean>(
    () => !loadLocalProgress().onboardingCompleted,
  );
  const [stageAdvisorIsFirstVisit, setStageAdvisorIsFirstVisit] = useState<boolean>(
    () => !loadLocalProgress().onboardingCompleted,
  );

  // Cross-tab navigation requests
  const [sandboxReqMode, setSandboxReqMode] = useState<WorkshopMode | null>(null);
  const [labReqModule, setLabReqModule] = useState<MathModuleId | null>(null);
  const [labReqStage, setLabReqStage] = useState<StageId | null>(null);
  const [labReqPlayMode, setLabReqPlayMode] = useState<LabPlayMode | null>(null);
  const [labReqQuestionId, setLabReqQuestionId] = useState<string | null>(null);
  const [labReqChallengeId, setLabReqChallengeId] = useState<string | null>(null);
  const [printPreselectId, setPrintPreselectId] = useState<string | null>(null);
  const [printPreselectQuestion, setPrintPreselectQuestion] = useState<StructuredQuestion | null>(null);
  const [returnToLabContext, setReturnToLabContext] = useState<ReturnToLabContext | null>(null);

  // Shop Drawer state
  const [shopOpen, setShopOpen] = useState(false);
  const [shopFocusKit, setShopFocusKit] = useState<KitId>(progress.activeKitId);
  const [shopInitialTab, setShopInitialTab] = useState<'detail' | 'compare'>('detail');

  // Secondary Pad 1:1 Mat overlay state
  const [padOpen, setPadOpen] = useState(false);
  const [padSource, setPadSource] = useState<'question' | 'challenge' | 'board'>('challenge');
  const [padChallengeId, setPadChallengeId] = useState<string | undefined>(undefined);
  const [padQuestion, setPadQuestion] = useState<StructuredQuestion | undefined>(undefined);
  const [padBoardPieces, setPadBoardPieces] = useState<PlacedPiece[]>([]);

  // Toast state
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    saveLocalProgress(progress);
  }, [progress]);

  // Fetch live shop config & structured question bank from backend (Cloudflare D1 or local server)
  useEffect(() => {
    let active = true;
    fetchBootstrap()
      .then((data) => {
        if (!active) return;
        if (data.shopConfig) setShopConfig(data.shopConfig);
        if (Array.isArray(data.questions) && data.questions.length > 0) {
          setQuestions(sanitizeQuestionList(data.questions));
        }
        setAdminInitialized(Boolean(data.adminInitialized));
        setStorageBackend(data.storageBackend);
      })
      .catch(() => {
        // Silently keep built-in defaults if offline
      });
    return () => {
      active = false;
    };
  }, []);

  // Automatically close shop drawer if admin disables the shop
  useEffect(() => {
    if (!shopConfig.enabled && shopOpen) {
      setShopOpen(false);
    }
  }, [shopConfig.enabled, shopOpen]);

  const notify = useCallback((text: string, tone: 'dark' | 'success' | 'warn' = 'dark') => {
    setToast({ id: Date.now(), text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3000);
  }, []);

  const handleSelectKit = useCallback((kitId: KitId) => {
    setProgress((prev) => ({ ...prev, activeKitId: kitId }));
  }, []);

  const handleChangeStage = useCallback((stageId: StageId) => {
    setProgress((prev) => ({ ...prev, activeStageId: stageId }));
  }, []);

  const handleToggleSound = useCallback(() => {
    setProgress((prev) => {
      const nextSound = !prev.soundEnabled;
      if (nextSound) playWoodSound('rotate', true);
      return { ...prev, soundEnabled: nextSound };
    });
  }, []);

  const handleMarkChallengeSolved = useCallback((challengeId: string) => {
    setProgress((prev) => {
      if (prev.solvedChallengeIds.includes(challengeId)) return prev;
      return { ...prev, solvedChallengeIds: [...prev.solvedChallengeIds, challengeId] };
    });
  }, []);

  const handleRecordGameAttempt = useCallback(
    (
      stageId: StageId,
      moduleId: MathModuleId,
      isCorrect: boolean,
      newStreak: number,
      questionMeta?: { questionId: string; knowledgeId: string; usedHint: boolean },
    ) => {
      setProgress((prev) => {
        const prevStage = prev.stagePractice[stageId];
        const prevCell = prevStage?.[moduleId] || { attempts: 0, correct: 0, lastPracticedAt: null };

        // Update V1.0 Section 14 question mastery status (not_started -> exploring -> hinted -> independent -> mastered)
        let nextQuestionMastery = prev.questionMastery || {};
        if (questionMeta?.questionId) {
          const prevRec: QuestionMasteryRecord = nextQuestionMastery[questionMeta.questionId] || {
            questionId: questionMeta.questionId,
            knowledgeId: questionMeta.knowledgeId,
            status: 'not_started',
            attempts: 0,
            independentCompletions: 0,
            hintedCompletions: 0,
            lastPlayedAt: 0,
          };
          const nextAttempts = prevRec.attempts + 1;
          const nextIndependent =
            prevRec.independentCompletions + (isCorrect && !questionMeta.usedHint ? 1 : 0);
          const nextHinted = prevRec.hintedCompletions + (isCorrect && questionMeta.usedHint ? 1 : 0);

          let nextStatus: QuestionMasteryStatus = prevRec.status;
          if (nextIndependent >= 2) {
            nextStatus = 'mastered';
          } else if (nextIndependent >= 1) {
            nextStatus = 'independent';
          } else if (nextHinted >= 1) {
            nextStatus = 'hinted';
          } else {
            nextStatus = 'exploring';
          }

          nextQuestionMastery = {
            ...nextQuestionMastery,
            [questionMeta.questionId]: {
              questionId: questionMeta.questionId,
              knowledgeId: questionMeta.knowledgeId,
              status: nextStatus,
              attempts: nextAttempts,
              independentCompletions: nextIndependent,
              hintedCompletions: nextHinted,
              lastPlayedAt: Date.now(),
            },
          };
        }

        return {
          ...prev,
          gameStats: isCorrect
            ? {
                ...prev.gameStats,
                [moduleId]: (prev.gameStats[moduleId] || 0) + 1,
                bestStreak: Math.max(prev.gameStats.bestStreak, newStreak),
              }
            : prev.gameStats,
          stagePractice: {
            ...prev.stagePractice,
            [stageId]: {
              ...prevStage,
              [moduleId]: {
                attempts: prevCell.attempts + 1,
                correct: prevCell.correct + (isCorrect ? 1 : 0),
                lastPracticedAt: Date.now(),
              },
            },
          },
          questionMastery: nextQuestionMastery,
        };
      });
    },
    [],
  );

  const handleSetAbilityRating = useCallback((skillId: string, level: MasteryLevel) => {
    setProgress((prev) => ({
      ...prev,
      abilityRatings: {
        ...prev.abilityRatings,
        [skillId]: level,
      },
    }));
  }, []);

  const handleBatchSetAbilityRatings = useCallback((updates: Record<string, MasteryLevel>) => {
    setProgress((prev) => ({
      ...prev,
      abilityRatings: {
        ...prev.abilityRatings,
        ...updates,
      },
    }));
  }, []);

  const handleOpenStageAdvisor = useCallback(() => {
    setStageAdvisorIsFirstVisit(false);
    setStageAdvisorOpen(true);
  }, []);

  const handleApplyStageRecommendation = useCallback(
    (stageId: StageId, kitId: KitId, ageBand: ChildAgeBand) => {
      setProgress((prev) => ({
        ...prev,
        activeStageId: stageId,
        activeKitId: kitId,
        childAgeBand: ageBand,
        recommendedStageId: stageId,
        onboardingCompleted: true,
      }));
      setStageAdvisorOpen(false);
      setStageAdvisorIsFirstVisit(false);
      playWoodSound('success', progress.soundEnabled);
      notify(
        `已为您保存「${stageId} ${STAGE_MAP[stageId].name}」，下次进入将自动保留`,
        'success',
      );
    },
    [notify, progress.soundEnabled],
  );

  const handleDismissStageAdvisor = useCallback(() => {
    setProgress((prev) => (prev.onboardingCompleted ? prev : { ...prev, onboardingCompleted: true }));
    setStageAdvisorOpen(false);
    setStageAdvisorIsFirstVisit(false);
  }, []);

  const handleResetStageRatings = useCallback((skillIds: string[]) => {
    setProgress((prev) => {
      const next = { ...prev.abilityRatings };
      skillIds.forEach((id) => {
        delete next[id];
      });
      return { ...prev, abilityRatings: next };
    });
  }, []);

  const handleSaveCustomCard = useCallback(
    (card: CustomPrintCard) => {
      setProgress((prev) => ({
        ...prev,
        customCards: [card, ...prev.customCards].slice(0, 30),
      }));
      setPrintPreselectId(card.id);
      setParentSubTab('print');
      setActiveTab('parent');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      notify(`已保存「${card.title}」，可直接导出 1:1 实寸打印底图`, 'success');
    },
    [notify],
  );

  const handleDeleteCustomCard = useCallback(
    (id: string) => {
      setProgress((prev) => ({
        ...prev,
        customCards: prev.customCards.filter((c) => c.id !== id),
      }));
      notify('已删除该自创底图');
    },
    [notify],
  );

  const handlePrintChallenge = useCallback(
    (challengeId: string, context?: Partial<ReturnToLabContext>) => {
      const ch = getAllChallenges().find((c) => c.id === challengeId);
      const ped = ch ? getChallengePedagogy(ch) : null;
      setReturnToLabContext({
        stage: context?.stage || ped?.stageId || progress.activeStageId,
        module: context?.module || ped?.moduleId || 'M4',
        playMode: 'blocks',
        challengeId,
        title: context?.title || ch?.title || '原木拼搭实操',
      });
      setPrintPreselectId(challengeId);
      setParentSubTab('print');
      setActiveTab('parent');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [progress.activeStageId],
  );

  const handlePrintQuestion = useCallback(
    (q: StructuredQuestion, context?: Partial<ReturnToLabContext>) => {
      const shortMod = (`M${Number(q.module_id.slice(1)) || 1}`) as MathModuleId;
      setReturnToLabContext({
        stage: context?.stage || q.stage,
        module: context?.module || shortMod,
        playMode: 'interactive',
        questionId: q.question_id,
        title: q.title,
      });
      setPrintPreselectQuestion(q);
      setParentSubTab('print');
      setActiveTab('parent');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      notify(`已将「${q.title}」的 1:1 实物操作垫板载入打印中心`, 'success');
    },
    [notify],
  );

  const handleReturnToLab = useCallback(() => {
    if (!returnToLabContext) return;
    setProgress((prev) => ({ ...prev, activeStageId: returnToLabContext.stage }));
    setLabReqStage(returnToLabContext.stage);
    setLabReqModule(returnToLabContext.module);
    setLabReqPlayMode(returnToLabContext.playMode);
    setLabReqQuestionId(returnToLabContext.questionId || null);
    setLabReqChallengeId(returnToLabContext.challengeId || null);
    setReturnToLabContext(null);
    setActiveTab('lab');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [returnToLabContext]);

  const handleOpenPadMode = useCallback(
    (
      source: 'question' | 'challenge' | 'board',
      challengeId?: string,
      pieces?: PlacedPiece[],
      question?: StructuredQuestion,
    ) => {
      setPadSource(source);
      setPadChallengeId(challengeId);
      setPadQuestion(question);
      setPadBoardPieces(pieces || []);
      setPadOpen(true);
    },
    [],
  );

  const handleOpenShopDrawer = useCallback(
    (focusKitId?: KitId, initialTab: 'detail' | 'compare' = 'detail') => {
      if (!shopConfig.enabled) return;
      setShopFocusKit(focusKitId || progress.activeKitId);
      setShopInitialTab(initialTab);
      setShopOpen(true);
    },
    [progress.activeKitId, shopConfig.enabled],
  );

  const handleJumpToSandbox = useCallback((kitId: KitId) => {
    setProgress((prev) => ({ ...prev, activeKitId: kitId }));
    setSandboxReqMode('free');
    setActiveTab('sandbox');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleJumpToLab = useCallback(
    (moduleId: MathModuleId, stageId: StageId, preferredMode?: LabPlayMode) => {
      setProgress((prev) => ({ ...prev, activeStageId: stageId }));
      setLabReqModule(moduleId);
      setLabReqStage(stageId);
      setLabReqPlayMode(preferredMode || (moduleId === 'M4' ? 'blocks' : 'interactive'));
      setActiveTab('lab');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [],
  );

  const handleTryKitOnline = useCallback(
    (kitId: KitId) => {
      setProgress((prev) => ({ ...prev, activeKitId: kitId }));
      setSandboxReqMode('free');
      setActiveTab('sandbox');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      notify('已切换为该套装，开始免费线上自由拼搭吧', 'success');
    },
    [notify],
  );

  const handleAuthChange = useCallback((user: AuthUser | null, adminNowInitialized?: boolean) => {
    setAuthUser(user);
    if (adminNowInitialized) setAdminInitialized(true);
  }, []);

  const handleRestoreProgress = useCallback((nextProgress: LocalAppProgress) => {
    setProgress(nextProgress);
  }, []);

  const consumeSandboxReq = useCallback(() => {
    setSandboxReqMode(null);
  }, []);

  const consumeLabReq = useCallback(() => {
    setLabReqModule(null);
    setLabReqStage(null);
    setLabReqPlayMode(null);
    setLabReqQuestionId(null);
    setLabReqChallengeId(null);
  }, []);

  const consumePrintPreselect = useCallback(() => {
    setPrintPreselectId(null);
  }, []);

  const consumePrintPreselectQuestion = useCallback(() => {
    setPrintPreselectQuestion(null);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#2D2118]">
      {/* ==================== TOP BAR (3-Zone Desktop Contract / Compact 54px Mobile) ==================== */}
      <header className="no-print sticky top-0 z-30 h-[54px] md:h-16 bg-[#FAF8F5]/94 backdrop-blur-md border-b border-[#E6DFD3]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Logo + Single-line Wordmark */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('lab');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-2.5 text-base sm:text-lg font-extrabold tracking-tight text-[#2D2118] whitespace-nowrap shrink-0"
          >
            <img
              src="/assets/logo.jpg"
              alt="抱抱羊·数感启蒙"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-cover bg-white border border-[#EFE2DC] shrink-0"
            />
            <span>抱抱羊·数感启蒙</span>
          </button>

          {/* Zone 2: Desktop 3 Unified Top-Level Dimensions */}
          <nav className="hidden md:flex items-center gap-8" aria-label="主导航">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`relative py-1 text-sm transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'font-bold text-[#2D2118]'
                      : 'font-medium text-[#6B5B4E] hover:text-[#2D2118]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[19px] h-[2.5px] rounded-full bg-[#E85334]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Configurable Shop CTA (hidden when shopConfig.enabled is false) or Stage Advisor Quick Action */}
          <div className="shrink-0">
            {shopConfig.enabled ? (
              <button
                type="button"
                onClick={() => handleOpenShopDrawer(progress.activeKitId, 'detail')}
                className="px-3.5 sm:px-4 py-2 rounded-xl bg-[#2D2118] hover:bg-[#1E1610] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-[#F69882]" />
                <span>选购套装</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleOpenStageAdvisor}
                className="px-3.5 sm:px-4 py-2 rounded-xl bg-white hover:bg-[#F3EFE8] border border-[#DFD5C5] text-[#2D2118] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Compass className="w-3.5 h-3.5 text-[#E85334]" />
                <span>阶段建议</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ==================== MAIN CONTENT STAGE ==================== */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-6 pt-4 sm:pt-6 pb-24 md:pb-12">
        {activeTab === 'lab' && (
          <NumberSenseGamesView
            activeKitId={progress.activeKitId}
            activeStageId={progress.activeStageId}
            onChangeStage={handleChangeStage}
            questions={questions}
            questionMastery={progress.questionMastery || {}}
            requestedModule={labReqModule}
            requestedStage={labReqStage}
            requestedPlayMode={labReqPlayMode}
            requestedQuestionId={labReqQuestionId}
            requestedChallengeId={labReqChallengeId}
            onConsumeRequest={consumeLabReq}
            soundEnabled={progress.soundEnabled}
            gameStats={progress.gameStats}
            solvedChallengeIds={progress.solvedChallengeIds}
            onMarkChallengeSolved={handleMarkChallengeSolved}
            onRecordGameAttempt={handleRecordGameAttempt}
            onPrintChallenge={handlePrintChallenge}
            onPrintQuestion={handlePrintQuestion}
            onOpenPadMode={handleOpenPadMode}
            savedPxPerCm={progress.padPxPerCm}
            shopEnabled={shopConfig.enabled}
            shopKits={shopConfig.kits}
            onOpenShopDrawer={(kid) => handleOpenShopDrawer(kid, 'detail')}
            onNotify={notify}
          />
        )}

        {activeTab === 'sandbox' && (
          <WorkshopView
            activeKitId={progress.activeKitId}
            onSelectKit={handleSelectKit}
            soundEnabled={progress.soundEnabled}
            onSaveCustomCard={handleSaveCustomCard}
            onOpenPadMode={handleOpenPadMode}
            shopEnabled={shopConfig.enabled}
            shopKits={shopConfig.kits}
            onOpenShopDrawer={(kid) => handleOpenShopDrawer(kid, 'detail')}
            onNotify={notify}
            requestedMode={sandboxReqMode}
            onConsumeRequest={consumeSandboxReq}
          />
        )}

        {activeTab === 'parent' && (
          <ParentCenterView
            subTab={parentSubTab}
            onChangeSubTab={setParentSubTab}
            activeKitId={progress.activeKitId}
            activeStageId={progress.activeStageId}
            childAgeBand={progress.childAgeBand}
            recommendedStageId={progress.recommendedStageId}
            onChangeStage={handleChangeStage}
            onOpenStageAdvisor={handleOpenStageAdvisor}
            solvedChallengeIds={progress.solvedChallengeIds}
            gameStats={progress.gameStats}
            stagePractice={progress.stagePractice}
            abilityRatings={progress.abilityRatings}
            onSetAbilityRating={handleSetAbilityRating}
            onBatchSetAbilityRatings={handleBatchSetAbilityRatings}
            onResetStageRatings={handleResetStageRatings}
            customCards={progress.customCards}
            preselectedCardId={printPreselectId}
            preselectedQuestion={printPreselectQuestion}
            onConsumePreselect={consumePrintPreselect}
            onConsumePreselectedQuestion={consumePrintPreselectQuestion}
            onDeleteCustomCard={handleDeleteCustomCard}
            returnToLabContext={returnToLabContext}
            onReturnToLab={handleReturnToLab}
            onJumpToLab={handleJumpToLab}
            onJumpToSandbox={handleJumpToSandbox}
            onOpenPadMode={handleOpenPadMode}
            shopConfig={shopConfig}
            questions={questions}
            questionMastery={progress.questionMastery || {}}
            localProgress={progress}
            authUser={authUser}
            adminInitialized={adminInitialized}
            storageBackend={storageBackend}
            onAuthChange={handleAuthChange}
            onAdminInitializedChange={setAdminInitialized}
            onShopConfigUpdated={setShopConfig}
            onQuestionsUpdated={(next) => setQuestions(sanitizeQuestionList(next))}
            onRestoreProgress={handleRestoreProgress}
            onOpenShopDrawer={handleOpenShopDrawer}
            onNotify={notify}
          />
        )}
      </main>

      {/* ==================== QUIET FOOTER ==================== */}
      <footer className="no-print border-t border-[#E6DFD3] bg-[#FAF8F5] mb-14 md:mb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B5B4E]">
          <span>抱抱羊·数感启蒙 · 科学阶梯早期数学实验室</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleToggleSound}
              className="inline-flex items-center gap-1.5 hover:text-[#2D2118] transition-colors"
            >
              {progress.soundEnabled ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-[#E85334]" />
                  <span>原木音效：开</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5" />
                  <span>原木音效：关</span>
                </>
              )}
            </button>
            {shopConfig.enabled && (
              <button
                type="button"
                onClick={() => handleOpenShopDrawer(progress.activeKitId, 'compare')}
                className="hover:text-[#2D2118] transition-colors"
              >
                实木套装对比
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* ==================== MOBILE FIXED 3-DIMENSION THUMB TAB BAR ==================== */}
      <nav
        aria-label="移动端底部导航"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E6DFD3] pb-safe"
      >
        <div className="grid grid-cols-3 h-14">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                  active ? 'text-[#E85334] font-bold' : 'text-[#6B5B4E] font-medium'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] leading-tight whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* ==================== SHOP DETAIL & COMPARISON DRAWER ==================== */}
      <KitShopDrawer
        open={shopOpen}
        shopConfig={shopConfig}
        focusKitId={shopFocusKit}
        initialTab={shopInitialTab}
        onClose={() => setShopOpen(false)}
        onTryKitOnline={handleTryKitOnline}
        onNotify={notify}
      />

      {/* ==================== SECONDARY PAD 1:1 ELECTRONIC MAT OVERLAY ==================== */}
      <PadMatModal
        open={padOpen}
        initialSource={padSource}
        initialChallengeId={padChallengeId}
        initialQuestion={padQuestion}
        questions={questions}
        activeKitId={progress.activeKitId}
        activeStageId={progress.activeStageId}
        boardPieces={padBoardPieces}
        savedPxPerCm={progress.padPxPerCm}
        soundEnabled={progress.soundEnabled}
        onSavePxPerCm={(val) => setProgress((prev) => ({ ...prev, padPxPerCm: val }))}
        onClose={() => setPadOpen(false)}
        onNotify={notify}
      />

      {/* ==================== FIRST-VISIT & ON-DEMAND STAGE ADVISOR MODAL ==================== */}
      <StageAdvisorModal
        open={stageAdvisorOpen}
        isFirstVisit={stageAdvisorIsFirstVisit}
        currentStageId={progress.activeStageId}
        savedAgeBand={progress.childAgeBand}
        shopKits={shopConfig.kits}
        onApplyRecommendation={handleApplyStageRecommendation}
        onDismiss={handleDismissStageAdvisor}
      />

      {/* ==================== LIGHTWEIGHT TOAST NOTIFICATION ==================== */}
      {toast && (
        <div className="no-print fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[60] pointer-events-none">
          <div
            key={toast.id}
            className={`toast-enter px-4 py-2 rounded-xl text-xs sm:text-sm font-medium shadow-lg max-w-[90vw] text-center ${
              toast.tone === 'success'
                ? 'bg-[#2F6B55] text-white'
                : toast.tone === 'warn'
                ? 'bg-[#C43C20] text-white'
                : 'bg-[#2D2118] text-[#FAF8F5]'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}
    </div>
  );
}

