import React from 'react';
import {
  ArrowLeft,
  ClipboardCheck,
  Compass,
  Printer,
  Ruler,
  ShieldCheck,
  Tablet,
  UserCog,
} from 'lucide-react';
import { CHALLENGES_BY_KIT } from '../data/challenges';
import {
  AuthUser,
  ChildAgeBand,
  CustomPrintCard,
  GameStats,
  KitId,
  LabPlayMode,
  LocalAppProgress,
  MasteryLevel,
  MathModuleId,
  ParentSubTab,
  PlacedPiece,
  QuestionMasteryRecord,
  ShopConfig,
  StageId,
  StagePracticeMap,
  StructuredQuestion,
} from '../types/moduwood';
import { AbilityArchiveView } from './AbilityArchiveView';
import { AccountAdminView } from './AccountAdminView';
import { CurriculumSystemView } from './CurriculumSystemView';
import { PrintCenterView, ReturnToLabContext } from './PrintCenterView';

interface ParentCenterViewProps {
  subTab: ParentSubTab;
  onChangeSubTab: (tab: ParentSubTab) => void;
  activeKitId: KitId;
  activeStageId: StageId;
  childAgeBand: ChildAgeBand | null;
  recommendedStageId: StageId | null;
  onChangeStage: (stage: StageId) => void;
  onOpenStageAdvisor: () => void;
  solvedChallengeIds: string[];
  gameStats: GameStats;
  stagePractice: StagePracticeMap;
  abilityRatings: Record<string, MasteryLevel>;
  onSetAbilityRating: (skillId: string, level: MasteryLevel) => void;
  onBatchSetAbilityRatings: (updates: Record<string, MasteryLevel>) => void;
  onResetStageRatings: (skillIds: string[]) => void;
  customCards: CustomPrintCard[];
  preselectedCardId: string | null;
  preselectedQuestion: StructuredQuestion | null;
  onConsumePreselect: () => void;
  onConsumePreselectedQuestion: () => void;
  onDeleteCustomCard: (id: string) => void;
  returnToLabContext?: ReturnToLabContext | null;
  onReturnToLab?: () => void;
  onJumpToLab: (moduleId: MathModuleId, stageId: StageId, preferredMode?: LabPlayMode) => void;
  onJumpToSandbox: (kitId: KitId) => void;
  onOpenPadMode: (
    source: 'question' | 'challenge' | 'board',
    challengeId?: string,
    pieces?: PlacedPiece[],
    question?: StructuredQuestion,
  ) => void;
  shopConfig: ShopConfig;
  questions: StructuredQuestion[];
  questionMastery: Record<string, QuestionMasteryRecord>;
  localProgress: LocalAppProgress;
  authUser: AuthUser | null;
  adminInitialized: boolean | null;
  storageBackend: 'cloudflare_d1' | 'local_server';
  onAuthChange: (user: AuthUser | null, adminNowInitialized?: boolean) => void;
  onAdminInitializedChange: (initialized: boolean) => void;
  onShopConfigUpdated: (nextConfig: ShopConfig) => void;
  onQuestionsUpdated: (enabledQuestions: StructuredQuestion[]) => void;
  onRestoreProgress: (nextProgress: LocalAppProgress) => void;
  onOpenShopDrawer: (focusKitId?: KitId, initialTab?: 'detail' | 'compare') => void;
  onNotify: (text: string, tone?: 'dark' | 'success' | 'warn') => void;
}

const SUB_TABS: Array<{
  id: ParentSubTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'archive', label: '能力成长档案', icon: ClipboardCheck },
  { id: 'curriculum', label: '科学体系与图谱', icon: Compass },
  { id: 'print', label: '1:1 打印底图', icon: Printer },
  { id: 'pad', label: '平板 1:1 垫板', icon: Tablet },
  { id: 'account', label: '账号与管理', icon: UserCog },
];

export const ParentCenterView: React.FC<ParentCenterViewProps> = ({
  subTab,
  onChangeSubTab,
  activeKitId,
  activeStageId,
  childAgeBand,
  recommendedStageId,
  onChangeStage,
  onOpenStageAdvisor,
  solvedChallengeIds,
  gameStats,
  stagePractice,
  abilityRatings,
  onSetAbilityRating,
  onBatchSetAbilityRatings,
  onResetStageRatings,
  customCards,
  preselectedCardId,
  preselectedQuestion,
  onConsumePreselect,
  onConsumePreselectedQuestion,
  onDeleteCustomCard,
  returnToLabContext = null,
  onReturnToLab,
  onJumpToLab,
  onJumpToSandbox,
  onOpenPadMode,
  shopConfig,
  questions,
  questionMastery,
  localProgress,
  authUser,
  adminInitialized,
  storageBackend,
  onAuthChange,
  onAdminInitializedChange,
  onShopConfigUpdated,
  onQuestionsUpdated,
  onRestoreProgress,
  onOpenShopDrawer,
  onNotify,
}) => {
  const firstKitChallengeId = CHALLENGES_BY_KIT[activeKitId]?.[0]?.id;

  return (
    <div className="space-y-5">
      {/* Clean 5-Tab Segmented Sub-Navigation inside 家长中心 (能力成长档案 is 1st & default) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E6DFD3]">
        <div className="inline-flex p-1 rounded-2xl bg-[#ECE5D9] overflow-x-auto max-w-full">
          {SUB_TABS.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeSubTab(t.id)}
                className={`px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap transition-all ${
                  active
                    ? 'bg-white text-[#2D2118] font-bold shadow-xs'
                    : 'text-[#6B5B4E] font-medium hover:text-[#2D2118]'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-[#E85334]' : 'text-[#6B5B4E]'}`} />
                <span>{t.label}</span>
                {t.id === 'account' && authUser && (
                  <span
                    className={`ml-0.5 text-[10px] font-bold ${
                      authUser.role === 'admin' || authUser.plan === 'pro'
                        ? 'text-[#2F6B55]'
                        : 'text-[#8A7968]'
                    }`}
                  >
                    {authUser.role === 'admin'
                      ? '管理员'
                      : authUser.plan === 'pro'
                      ? '终身会员'
                      : '免费版'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {subTab === 'print' && returnToLabContext && onReturnToLab && (
          <button
            type="button"
            onClick={onReturnToLab}
            title={`返回：${returnToLabContext.title}`}
            className="px-3.5 py-2 rounded-xl bg-[#2D2118] hover:bg-[#1E1610] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            返回刚才的题目
          </button>
        )}
      </div>

      {/* Sub-Tab 1 (Default): Child Math Ability Growth Archive */}
      {subTab === 'archive' && (
        <AbilityArchiveView
          activeStageId={activeStageId}
          childAgeBand={childAgeBand}
          recommendedStageId={recommendedStageId}
          onChangeStage={onChangeStage}
          onOpenStageAdvisor={onOpenStageAdvisor}
          abilityRatings={abilityRatings}
          onSetAbilityRating={onSetAbilityRating}
          onBatchSetAbilityRatings={onBatchSetAbilityRatings}
          onResetStageRatings={onResetStageRatings}
          gameStats={gameStats}
          stagePractice={stagePractice}
          solvedChallengeIds={solvedChallengeIds}
          questions={questions}
          questionMastery={questionMastery}
          onJumpToLab={onJumpToLab}
          onNotify={onNotify}
        />
      )}

      {/* Sub-Tab 2: Scientific Theory & Interactive Curriculum Map */}
      {subTab === 'curriculum' && (
        <CurriculumSystemView
          activeStageId={activeStageId}
          onChangeStage={onChangeStage}
          abilityRatings={abilityRatings}
          onJumpToLab={onJumpToLab}
          onJumpToSandbox={onJumpToSandbox}
          onOpenArchive={() => onChangeSubTab('archive')}
          shopEnabled={shopConfig.enabled}
          shopKits={shopConfig.kits}
          onOpenShopDrawer={(kid) => onOpenShopDrawer(kid, 'detail')}
        />
      )}

      {/* Sub-Tab 3: 1:1 Print Center */}
      {subTab === 'print' && (
        <PrintCenterView
          activeKitId={activeKitId}
          activeStageId={activeStageId}
          questions={questions}
          customCards={customCards}
          preselectedCardId={preselectedCardId}
          preselectedQuestion={preselectedQuestion}
          onConsumePreselect={onConsumePreselect}
          onConsumePreselectedQuestion={onConsumePreselectedQuestion}
          onDeleteCustomCard={onDeleteCustomCard}
          returnToLabContext={returnToLabContext}
          onReturnToLab={onReturnToLab}
          shopEnabled={shopConfig.enabled}
          printPurchaseConfig={shopConfig.printPurchase}
          authUser={authUser}
          onAuthChange={(nextUser) => onAuthChange(nextUser)}
          onGoToAccount={() => onChangeSubTab('account')}
          onOpenShopDrawer={(kid) => onOpenShopDrawer(kid, 'detail')}
          onNotify={onNotify}
        />
      )}

      {/* Sub-Tab 4: Demoted Secondary Pad 1:1 Electronic Mat Launch Panel */}
      {subTab === 'pad' && (
        <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-[#E6DFD3] p-5 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#E85334]">大屏平板专属辅助工具</div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#2D2118] tracking-tight">
              平板 1:1 电子底图垫板
            </h1>
            <p className="text-xs sm:text-sm text-[#6B5B4E] leading-relaxed">
              如果手边暂时没有打印机，可以在 iPad 或其他大屏平板上开启 1:1 电子垫板。经过 3 秒实物比例校准并锁定触控后，即可把 3cm 实体原木积木直接摆在屏幕轮廓上玩耍。
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-1.5">
              <Ruler className="w-4 h-4 text-[#E85334]" />
              <div className="text-xs font-bold text-[#2D2118]">3 秒实物校准</div>
              <p className="text-[11px] text-[#6B5B4E] leading-relaxed">
                拿一颗 3×3cm 的 1 单位方块直接贴在屏幕上方比对点选，自动记住当前设备 1:1 缩放比例。
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-1.5">
              <ShieldCheck className="w-4 h-4 text-[#2F6B55]" />
              <div className="text-xs font-bold text-[#2D2118]">防误触锁定</div>
              <p className="text-[11px] text-[#6B5B4E] leading-relaxed">
                开启全屏与防误触锁屏后，孩子放积木时不会误点按钮或拖动画面。
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-1.5">
              <Tablet className="w-4 h-4 text-[#6B5B4E]" />
              <div className="text-xs font-bold text-[#2D2118]">仅推荐平板端</div>
              <p className="text-[11px] text-[#6B5B4E] leading-relaxed">
                手机屏幕较小，更推荐切换到「1:1 打印底图」打印 A4/A5 纸质底卡，护眼且活动空间大。
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                const firstStageQ =
                  questions.find((q) => q.enabled !== false && q.stage === activeStageId) ||
                  questions.find((q) => q.enabled !== false);
                if (firstStageQ) {
                  onOpenPadMode('question', undefined, undefined, firstStageQ);
                } else {
                  onOpenPadMode('challenge', firstKitChallengeId);
                }
              }}
              className="px-5 py-3 rounded-xl bg-[#2D2118] hover:bg-[#1E1610] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Tablet className="w-4 h-4" />
              启动 Pad 1:1 互动题垫板
            </button>
            <button
              type="button"
              onClick={() => onOpenPadMode('challenge', firstKitChallengeId)}
              className="px-4 py-3 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#DFD5C5] text-xs sm:text-sm font-semibold text-[#2D2118]"
            >
              打开几何拼搭底图卡
            </button>
            <button
              type="button"
              onClick={() => onChangeSubTab('print')}
              className="px-4 py-3 rounded-xl bg-[#FAF8F5] hover:bg-[#EFE9DF] border border-[#E6DFD3] text-xs sm:text-sm font-semibold text-[#2D2118]"
            >
              还是打印纸质底图更护眼 →
            </button>
          </div>
        </div>
      )}

      {/* Sub-Tab 5: Unified Account Login & Admin Configuration Console */}
      {subTab === 'account' && (
        <AccountAdminView
          authUser={authUser}
          adminInitialized={adminInitialized}
          storageBackend={storageBackend}
          shopConfig={shopConfig}
          localProgress={localProgress}
          onAuthChange={onAuthChange}
          onAdminInitializedChange={onAdminInitializedChange}
          onShopConfigUpdated={onShopConfigUpdated}
          onQuestionsUpdated={onQuestionsUpdated}
          onRestoreProgress={onRestoreProgress}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};

