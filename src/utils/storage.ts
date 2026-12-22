import { PIECE_DEFS, TRAY_H, TRAY_W } from '../data/kits';
import {
  ChildAgeBand,
  CustomPrintCard,
  KitId,
  LocalAppProgress,
  MasteryLevel,
  MathModuleId,
  PieceType,
  StageId,
  StageModulePractice,
  StagePracticeMap,
} from '../types/moduwood';

const STORAGE_KEY = 'baobaoyang_math_progress_v6';
const LEGACY_KEYS = [
  'baobaoyang_math_progress_v5',
  'baobaoyang_math_progress_v4',
  'baobaoyang_math_progress_v3',
  'moduwood_app_progress_v2',
];

const VALID_PIECE_TYPES = new Set<string>(Object.keys(PIECE_DEFS));
const STAGE_IDS: StageId[] = ['S1', 'S2', 'S3', 'S4'];
const MODULE_IDS: MathModuleId[] = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6'];
const VALID_AGE_BANDS: ChildAgeBand[] = ['2-3', '3-4', '4-5', '5-6'];

export function createEmptyStagePractice(): StagePracticeMap {
  const map = {} as StagePracticeMap;
  for (const st of STAGE_IDS) {
    const modMap = {} as Record<MathModuleId, StageModulePractice>;
    for (const m of MODULE_IDS) {
      modMap[m] = { attempts: 0, correct: 0, lastPracticedAt: null };
    }
    map[st] = modMap;
  }
  return map;
}

function sanitizeStagePractice(raw: unknown): StagePracticeMap {
  const clean = createEmptyStagePractice();
  if (!raw || typeof raw !== 'object') return clean;
  const obj = raw as Record<string, unknown>;
  for (const st of STAGE_IDS) {
    const stageRaw = obj[st];
    if (!stageRaw || typeof stageRaw !== 'object') continue;
    const stageObj = stageRaw as Record<string, unknown>;
    for (const m of MODULE_IDS) {
      const cell = stageObj[m];
      if (!cell || typeof cell !== 'object') continue;
      const c = cell as Partial<StageModulePractice>;
      const correct = Math.max(0, Math.floor(Number(c.correct) || 0));
      const attempts = Math.max(correct, Math.floor(Number(c.attempts) || 0));
      const lastPracticedAt =
        typeof c.lastPracticedAt === 'number' && Number.isFinite(c.lastPracticedAt)
          ? c.lastPracticedAt
          : null;
      clean[st][m] = { attempts, correct, lastPracticedAt };
    }
  }
  return clean;
}

function createDefaultProgress(): LocalAppProgress {
  return {
    solvedChallengeIds: [],
    gameStats: {
      M1: 0,
      M2: 0,
      M3: 0,
      M4: 0,
      M5: 0,
      M6: 0,
      bestStreak: 0,
    },
    stagePractice: createEmptyStagePractice(),
    questionMastery: {},
    customCards: [],
    abilityRatings: {},
    activeKitId: 'kit1',
    activeStageId: 'S2',
    childAgeBand: null,
    recommendedStageId: null,
    onboardingCompleted: false,
    soundEnabled: true,
    padPxPerCm: null,
  };
}

interface LegacyStats {
  M1?: number;
  M2?: number;
  M3?: number;
  M4?: number;
  M5?: number;
  M6?: number;
  estimateSolved?: number;
  logicSolved?: number;
  patternSolved?: number;
  lifeSolved?: number;
  bestStreak?: number;
}

function migrateKitId(rawKit: unknown): KitId {
  if (rawKit === 'kit1') return 'kit1';
  if (rawKit === 'kit2' || rawKit === 'kit3' || rawKit === 'kit4') return 'kit2';
  return 'kit1';
}

function sanitizeCustomCards(rawCards: unknown): CustomPrintCard[] {
  if (!Array.isArray(rawCards)) return [];
  const clean: CustomPrintCard[] = [];
  for (const card of rawCards) {
    if (!card || typeof card !== 'object') continue;
    const rawPieces = Array.isArray((card as CustomPrintCard).pieces)
      ? (card as CustomPrintCard).pieces
      : [];
    const validPieces: CustomPrintCard['pieces'] = rawPieces.filter(
      (p) =>
        p &&
        typeof p === 'object' &&
        VALID_PIECE_TYPES.has(String(p.type)) &&
        typeof p.x === 'number' &&
        typeof p.y === 'number' &&
        p.x >= 0 &&
        p.x < TRAY_W &&
        p.y >= 0 &&
        p.y < TRAY_H,
    );
    if (validPieces.length === 0) continue;
    const totalU =
      Math.round(
        validPieces.reduce((s, p) => s + (PIECE_DEFS[p.type as PieceType]?.volume || 1), 0) * 10,
      ) / 10;
    clean.push({
      id: String((card as CustomPrintCard).id || `custom_${Date.now()}`),
      title: String((card as CustomPrintCard).title || '自创底图'),
      note: String((card as CustomPrintCard).note || ''),
      createdAt: Number((card as CustomPrintCard).createdAt) || Date.now(),
      totalU,
      pieces: validPieces,
    });
  }
  return clean;
}

export function loadLocalProgress(): LocalAppProgress {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    let fromLegacy = false;
    if (!raw) {
      for (const k of LEGACY_KEYS) {
        const legacy = localStorage.getItem(k);
        if (legacy) {
          raw = legacy;
          fromLegacy = true;
          break;
        }
      }
    }
    if (!raw) {
      return createDefaultProgress();
    }

    const parsed = JSON.parse(raw) as Omit<Partial<LocalAppProgress>, 'gameStats' | 'activeKitId'> & {
      activeKitId?: unknown;
      gameStats?: LegacyStats;
    };
    const validRatings: MasteryLevel[] = ['none', 'L1', 'L2', 'L3'];

    const gs: LegacyStats = parsed.gameStats || {};
    const cleanRatings: Record<string, MasteryLevel> = {};
    if (parsed.abilityRatings && typeof parsed.abilityRatings === 'object') {
      for (const [k, v] of Object.entries(parsed.abilityRatings)) {
        if (validRatings.includes(v as MasteryLevel)) {
          cleanRatings[k] = v as MasteryLevel;
        }
      }
    }

    const activeStageId: StageId =
      parsed.activeStageId && STAGE_IDS.includes(parsed.activeStageId) ? parsed.activeStageId : 'S2';

    const childAgeBand: ChildAgeBand | null =
      parsed.childAgeBand && VALID_AGE_BANDS.includes(parsed.childAgeBand)
        ? parsed.childAgeBand
        : null;

    const recommendedStageId: StageId | null =
      parsed.recommendedStageId && STAGE_IDS.includes(parsed.recommendedStageId)
        ? parsed.recommendedStageId
        : null;

    const gameStats = {
      M1: Number(gs.M1 ?? gs.estimateSolved) || 0,
      M2: Number(gs.M2 ?? gs.lifeSolved) || 0,
      M3: Number(gs.M3) || 0,
      M4: Number(gs.M4) || 0,
      M5: Number(gs.M5 ?? gs.patternSolved) || 0,
      M6: Number(gs.M6 ?? gs.logicSolved) || 0,
      bestStreak: Number(gs.bestStreak) || 0,
    };

    const solvedChallengeIds = Array.isArray(parsed.solvedChallengeIds)
      ? parsed.solvedChallengeIds
      : [];

    const hasLegacyActivity =
      fromLegacy &&
      (solvedChallengeIds.length > 0 ||
        Object.keys(cleanRatings).length > 0 ||
        gameStats.M1 + gameStats.M2 + gameStats.M3 + gameStats.M4 + gameStats.M5 + gameStats.M6 > 0);

    const onboardingCompleted =
      typeof parsed.onboardingCompleted === 'boolean'
        ? parsed.onboardingCompleted
        : hasLegacyActivity;

    const questionMastery =
      parsed.questionMastery && typeof parsed.questionMastery === 'object'
        ? parsed.questionMastery
        : {};

    return {
      solvedChallengeIds,
      gameStats,
      stagePractice: sanitizeStagePractice(parsed.stagePractice),
      questionMastery,
      customCards: sanitizeCustomCards(parsed.customCards),
      abilityRatings: cleanRatings,
      activeKitId: migrateKitId(parsed.activeKitId),
      activeStageId,
      childAgeBand,
      recommendedStageId,
      onboardingCompleted,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      padPxPerCm: typeof parsed.padPxPerCm === 'number' ? parsed.padPxPerCm : null,
    };
  } catch {
    return createDefaultProgress();
  }
}

export function saveLocalProgress(progress: LocalAppProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or private mode errors
  }
}
