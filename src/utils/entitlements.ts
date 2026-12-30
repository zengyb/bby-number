import type { AuthUser, KitId, StructuredQuestion } from '../types/moduwood';

/**
 * Unambiguous 32-character alphabet for 8-character redemption codes.
 * Excludes visually confusing characters (0, O, 1, I, L) for effortless mobile typing.
 * Entropy: 32^8 = 1,099,511,627,776 (> 1 trillion combinations).
 */
export const VOUCHER_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const VOUCHER_LENGTH = 8;

export const DEFAULT_PRINT_PURCHASE_CONFIG = {
  url: '',
  buttonText: '前往店铺获取终身兑换码',
  subtitle: '一次买断 · 永久解锁全阶段 1:1 打印底图及后续所有新题',
};

/**
 * Validate username:
 * - At least 4 characters OR at least 2 Chinese characters (weighted length >= 4, CJK = 2, ASCII = 1)
 * - Max 24 characters
 * - Only Chinese characters, English letters, digits, underscore, and hyphen
 * - Normalized to trimmed lowercase for global uniqueness
 */
export function validateUsername(
  raw: string,
): { ok: true; normalized: string } | { ok: false; error: string } {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return { ok: false, error: '请输入用户名' };
  }
  if (trimmed.length > 24) {
    return { ok: false, error: '用户名长度不能超过 24 个字符' };
  }
  if (!/^[\u4e00-\u9fa5a-zA-Z0-9_-]+$/.test(trimmed)) {
    return {
      ok: false,
      error: '用户名仅支持汉字、英文字母、数字、下划线或短横线，不能包含空格或特殊符号',
    };
  }
  let weighted = 0;
  for (const ch of trimmed) {
    weighted += /[\u4e00-\u9fa5]/.test(ch) ? 2 : 1;
  }
  if (weighted < 4) {
    return { ok: false, error: '用户名至少需要 4 个字符或 2 个汉字' };
  }
  return { ok: true, normalized: trimmed.toLowerCase() };
}

export function normalizeVoucherCode(raw: string): string {
  return String(raw || '')
    .replace(/[\s-]+/g, '')
    .toUpperCase();
}

export function isValidVoucherCodeFormat(raw: string): boolean {
  const code = normalizeVoucherCode(raw);
  return code.length === VOUCHER_LENGTH && /^[A-Z0-9]{8}$/.test(code);
}

/**
 * Generate a single cryptographically random 8-character voucher code using rejection sampling
 * to eliminate modulo bias (works in both Node.js >= 19 / Web Crypto / Cloudflare Workers).
 */
export function generateSecureVoucherCode(
  getRandomBytes: (len: number) => Uint8Array,
): string {
  const alphabetLen = VOUCHER_ALPHABET.length; // 32 (divides 256 evenly: 256 / 32 = 8, zero modulo bias!)
  const chars: string[] = [];
  while (chars.length < VOUCHER_LENGTH) {
    const buf = getRandomBytes(VOUCHER_LENGTH * 2);
    for (let i = 0; i < buf.length && chars.length < VOUCHER_LENGTH; i++) {
      chars.push(VOUCHER_ALPHABET[buf[i] % alphabetLen]);
    }
  }
  return chars.join('');
}

export function isPaidMember(user: AuthUser | null | undefined): boolean {
  if (!user || user.disabled) return false;
  return user.role === 'admin' || user.plan === 'pro';
}

/**
 * Registered Free Tier rules for 6-module structured questions:
 * - All S1 stage questions (all 6 modules)
 * - M01 (数与数量) across S2, S3, S4
 */
export function isQuestionFreeToPrint(
  q: Pick<StructuredQuestion, 'stage' | 'module_id'>,
): boolean {
  return q.stage === 'S1' || q.module_id === 'M01';
}

/**
 * Registered Free Tier rules for block pattern mats (积木拼搭底图):
 * - Basic kit (kit1) is free for registered users
 * - All other kits (kit2, etc.) require paid membership
 */
export function isKitChallengeFreeToPrint(kitId: KitId): boolean {
  return kitId === 'kit1';
}

export function canUserPrintQuestion(
  user: AuthUser | null | undefined,
  q: Pick<StructuredQuestion, 'stage' | 'module_id'>,
): boolean {
  if (!user || user.disabled) return false;
  if (isPaidMember(user)) return true;
  return isQuestionFreeToPrint(q);
}

export function canUserPrintKitChallenge(
  user: AuthUser | null | undefined,
  kitId: KitId,
): boolean {
  if (!user || user.disabled) return false;
  if (isPaidMember(user)) return true;
  return isKitChallengeFreeToPrint(kitId);
}

export function canUserPrintCustomCard(user: AuthUser | null | undefined): boolean {
  return Boolean(user && !user.disabled);
}
