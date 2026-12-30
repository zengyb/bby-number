export type PieceType =
  | 'cube_1u'
  | 'bar_2u'
  | 'bar_3u'
  | 'tri_half'
  | 'cyl_1u'
  | 'cyl_2u'
  | 'wedge_1u'
  | 'tile_half';

export type PieceShapeKind = 'poly' | 'circle' | 'cylinder_bar';

export type WoodType = 'beech' | 'maple' | 'cherry' | 'walnut';
export type WoodKey = WoodType;

export type Point2D = [number, number];

export interface PieceDef {
  id: PieceType;
  name: string;
  shortName: string;
  dimText: string;
  volume: number;
  heightU: number;
  wood: WoodType;
  shapeKind: PieceShapeKind;
  poly: Point2D[];
  tagline: string;
}

export interface PlacedPiece {
  uid: number;
  type: PieceType;
  x: number;
  y: number;
  rot: number;
  flip: boolean;
  z: number;
}

export interface SolutionPiece {
  type: PieceType;
  x: number;
  y: number;
  rot?: number;
  flip?: boolean;
  z?: number;
}

export type KitId = 'kit1' | 'kit2';

export type AgeGroup = '3-4' | '4-6' | '5-7';

export type StageId = 'S1' | 'S2' | 'S3' | 'S4';

export type MathModuleId = 'M1' | 'M2' | 'M3' | 'M4' | 'M5' | 'M6';

export type GameType = MathModuleId;

export type MasteryLevel = 'none' | 'L1' | 'L2' | 'L3';

export type CpaPhase = 'C' | 'P' | 'A';

export type NavTab = 'lab' | 'sandbox' | 'parent';
export type ParentSubTab = 'curriculum' | 'archive' | 'print' | 'pad' | 'account' | 'guide';
export type WorkshopMode = 'free' | 'demo';
export type ViewDimension = '2d' | '3d';
export type LabPlayMode = 'interactive' | 'blocks';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'dark' | 'success' | 'warn';
}

export interface GameStats {
  M1: number;
  M2: number;
  M3: number;
  M4: number;
  M5: number;
  M6: number;
  bestStreak: number;
}

export interface StoreChannel {
  platform: 'tmall' | 'jd' | 'xiaohongshu' | 'wechat' | 'custom';
  label: string;
  url: string;
  copyCode: string;
}

export interface KitSpec {
  id: KitId;
  name: string;
  shortName: string;
  ageGroup: AgeGroup;
  ageRange: string;
  stageLabel: string;
  stageCoverage: string;
  tagline: string;
  tip: string;
  priceText: string;
  totalCount: number;
  highlights: string;
  consumerSummary: string;
  boxSpec: string;
  milestones: string[];
  inventory: Partial<Record<PieceType, number>>;
  storeLinks: StoreChannel[];
}

export interface PrintPurchaseConfig {
  url: string;
  buttonText: string;
  subtitle: string;
}

export interface ShopConfig {
  enabled: boolean;
  drawerTitle: string;
  comparisonTip: string;
  kits: KitSpec[];
  printPurchase?: PrintPurchaseConfig;
  updatedAt: number;
}

export interface ChallengeCard {
  id: string;
  kitId: KitId;
  level: 1 | 2 | 3;
  title: string;
  mathConcept: string;
  desc: string;
  parentPrompt: string;
  targetPoly: Point2D[];
  targetArea: number;
  hintLines: Array<[Point2D, Point2D]>;
  solutionPieces: SolutionPiece[];
  checkExtra: (piecesInTarget: PlacedPiece[]) => { ok: boolean; msg: string };
}

export interface DemoPreset {
  id: string;
  dim: '2D' | '3D';
  title: string;
  subtitle: string;
  toast: string;
  parentPrompt: string;
  cam?: { theta: number; phi: number; radius: number };
  pieces: Array<{
    type: PieceType;
    x: number;
    y: number;
    rot?: number;
    flip?: boolean;
    z?: number;
  }>;
}

export interface CustomPrintCard {
  id: string;
  title: string;
  note: string;
  createdAt: number;
  kitId?: KitId;
  totalU: number;
  pieces: Array<{
    type: PieceType;
    x: number;
    y: number;
    rot: number;
    flip: boolean;
    uid?: number;
    z?: number;
  }>;
}

export interface EquivalencyInsight {
  tag: string;
  eq: string;
  desc: string;
}

export type AppTab = NavTab;

export type ChildAgeBand = '2-3' | '3-4' | '4-5' | '5-6';

export interface StageModulePractice {
  attempts: number;
  correct: number;
  lastPracticedAt: number | null;
}

export type StagePracticeMap = Record<StageId, Record<MathModuleId, StageModulePractice>>;

/* ==================== V1.0 Structured Curriculum & Question Bank Types ==================== */

export type DocModuleId = 'M01' | 'M02' | 'M03' | 'M04' | 'M05' | 'M06';
export type QuestionDifficulty = 'G1' | 'G2' | 'G3' | 'G4';

export type QuestionInteractionType =
  | 'scale_compare'
  | 'conservation_compare'
  | 'drag_count'
  | 'basket_decompose'
  | 'missing_part'
  | 'balance_equalize'
  | 'predict_change'
  | 'grid_position'
  | 'path_navigation'
  | 'tower_views'
  | 'tower_count'
  | 'pattern_complete'
  | 'unit_measure'
  | 'logic_filter'
  | 'balance_deduce'
  | 'single_choice';

export type QuestionMasteryStatus =
  | 'not_started'
  | 'exploring'
  | 'hinted'
  | 'independent'
  | 'mastered';

export interface QuestionMasteryRecord {
  questionId: string;
  knowledgeId: string;
  attempts: number;
  independentCompletions: number;
  hintedCompletions: number;
  status: QuestionMasteryStatus;
  lastPlayedAt: number;
}

export interface StructuredQuestionMaterial {
  material_id: string;
  piece_type?: PieceType;
  count: number;
}

export interface StructuredQuestion {
  question_id: string;
  title: string;
  module_id: DocModuleId;
  module_name: string;
  knowledge_id: string;
  knowledge_name: string;
  stage: StageId;
  age_reference: string;
  difficulty: QuestionDifficulty;
  enabled: boolean;
  target_ability: string;
  prerequisites: string[];
  story: string;
  instruction: string;
  materials: StructuredQuestionMaterial[];
  initial_state: Record<string, unknown>;
  target_conditions: string[];
  interaction: {
    type: QuestionInteractionType;
    allow_move?: boolean;
    allow_undo?: boolean;
    allow_reset?: boolean;
    allow_record?: boolean;
  };
  success_rule: {
    type: string;
    answer?: string | number | string[];
    required_solution_count?: number;
    solution_equivalence?: string;
    [key: string]: unknown;
  };
  hint_levels: [string, string, string] | string[];
  feedback: {
    success: string;
    incomplete?: string;
    invalid: string;
  };
  parent_guide?: {
    recommended_question: string;
    common_mistake: string;
    next_extension: string;
  };
  assessment: {
    observe: string[];
    mastery_evidence: string;
  };
}

/* ==================== Unified Account & RBAC Types ==================== */

export type UserRole = 'member' | 'admin';
export type UserPlan = 'free' | 'pro';

export type VoucherStatus = 'active' | 'used' | 'revoked';

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  plan: UserPlan;
  disabled?: boolean;
  boundVoucherCode?: string | null;
  proActivatedAt?: number | null;
  createdAt: number;
}

export interface VoucherRecord {
  code: string;
  status: VoucherStatus;
  batchNote: string;
  boundUserId: string | null;
  boundUsername: string | null;
  boundAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface AdminUserRecord {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  plan: UserPlan;
  disabled: boolean;
  boundVoucherCode: string | null;
  proActivatedAt: number | null;
  createdAt: number;
}

export interface LocalAppProgress {
  solvedChallengeIds: string[];
  gameStats: GameStats;
  stagePractice: StagePracticeMap;
  questionMastery?: Record<string, QuestionMasteryRecord>;
  customCards: CustomPrintCard[];
  abilityRatings: Record<string, MasteryLevel>;
  activeKitId: KitId;
  activeStageId: StageId;
  childAgeBand: ChildAgeBand | null;
  recommendedStageId: StageId | null;
  onboardingCompleted: boolean;
  soundEnabled: boolean;
  padPxPerCm: number | null;
}
