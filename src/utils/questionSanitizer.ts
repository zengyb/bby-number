import type { StructuredQuestion } from '../types/moduwood';

/**
 * Bump this seed version whenever built-in question wording or layout metadata changes
 * so persisted stores (local JSON & Cloudflare D1) automatically refresh built-in questions
 * while preserving each question's `enabled` toggle and all admin-created custom questions.
 */
export const BUILTIN_QUESTION_SEED_VERSION = '2026-12-29-print-opts-car-v4';

/**
 * Clean legacy engineer unit abbreviations (`1u`, `2u`, `3u`, `0.5u`, `当量`) from user-facing copy
 * without ever touching internal piece identifiers like `cube_1u` or `bar_3u`.
 */
export function sanitizeUnitTerminology(text: string): string {
  if (!text) return text;
  return text
    // 0.5u -> 半单位
    .replace(/(?<![a-zA-Z0-9_])0\.5\s*[uU](?![a-zA-Z0-9_])/g, '半单位')
    // Nu -> N 单位 (keep clean spacing with neighboring Chinese/ASCII text)
    .replace(/(?<![a-zA-Z0-9_])(\d+(?:\.\d+)?)\s*[uU](?![a-zA-Z0-9_])/g, '$1 单位')
    // Legacy engineering terminology
    .replace(/当量总和/g, '总单位数')
    .replace(/总当量/g, '总单位数')
    .replace(/单位当量/g, '单位数')
    // Tidy accidental spaces right after opening punctuation or before closing punctuation
    .replace(/([「（(])\s+/g, '$1')
    .replace(/\s+([」），。！？：；、)])/g, '$1')
    .replace(/ {2,}/g, ' ');
}

const SKIP_KEYS = new Set([
  'question_id',
  'module_id',
  'stage',
  'difficulty',
  'knowledge_id',
  'material_id',
  'piece_type',
  'pieceType',
  'leftPieces',
  'rightPieces',
  'pieces',
  'sequence',
  'choices',
  'targetPiece',
  'unitPiece',
  'questionLeft',
  'left',
  'right',
  'answer',
  'id',
  'type',
  'mode',
  'displayMode',
  'compareLayout',
  'deltaSide',
  'grid',
  'heights',
  'start',
  'goal',
  'obstacles',
  'view',
  'target',
  'origin',
  'objectIcon',
  'objectKind',
]);

function sanitizeDeepValue(val: unknown, key?: string): unknown {
  if (key && SKIP_KEYS.has(key)) return val;
  if (typeof val === 'string') return sanitizeUnitTerminology(val);
  if (Array.isArray(val)) return val.map((item) => sanitizeDeepValue(item));
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      out[k] = sanitizeDeepValue(v, k);
    }
    return out;
  }
  return val;
}

export function sanitizeStructuredQuestion(q: StructuredQuestion): StructuredQuestion {
  return sanitizeDeepValue(q) as StructuredQuestion;
}

export function sanitizeQuestionList(list: StructuredQuestion[]): StructuredQuestion[] {
  return list.map(sanitizeStructuredQuestion);
}

/**
 * Shared predicate determining whether a `scale_compare` question compares linear lengths
 * (e.g. "拼长龙比长短") and should render as stacked top/bottom left-aligned tracks instead
 * of side-by-side left/right trays.
 */
export function isStackedLengthCompare(q: StructuredQuestion): boolean {
  if (q.interaction?.type !== 'scale_compare') return false;
  const st = (q.initial_state || {}) as Record<string, unknown>;
  if (st.compareLayout === 'stacked_tracks') return true;
  if (st.compareLayout === 'side_by_side') return false;
  const text = `${q.title || ''} ${q.instruction || ''} ${q.story || ''}`;
  return /长短|长龙|更长|哪一列|哪一条/.test(text);
}
