/**
 * 抱抱羊数学实验室 · Cloudflare Workers / Pages Functions + D1 生产级 API 入口
 */

import {
  BUILTIN_QUESTIONS,
  createDefaultShopConfig,
  validateStructuredQuestion,
} from '../src/data/questionBank';
import {
  DEFAULT_PRINT_PURCHASE_CONFIG,
  generateSecureVoucherCode,
  isValidVoucherCodeFormat,
  normalizeVoucherCode,
  validateUsername,
} from '../src/utils/entitlements';
import {
  BUILTIN_QUESTION_SEED_VERSION,
  sanitizeQuestionList,
  sanitizeStructuredQuestion,
} from '../src/utils/questionSanitizer';
import type {
  AdminUserRecord,
  AuthUser,
  PrintPurchaseConfig,
  ShopConfig,
  StructuredQuestion,
  VoucherRecord,
  VoucherStatus,
} from '../src/types/moduwood';

interface D1RunResult {
  success: boolean;
  meta?: {
    changes?: number;
  };
}

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<D1RunResult>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<T[]>;
}

export interface WorkerEnv {
  DB: D1Database;
  ALLOWED_ORIGINS?: string;
  ADMIN_USERNAME?: string;
  ADMIN_PASSCODE?: string;
  SESSION_SECRET?: string;
}

type Env = WorkerEnv;

interface StoredUserRow {
  id: string;
  username: string;
  display_name: string;
  password_hash: string;
  role: 'member' | 'admin';
  plan: 'free' | 'pro';
  disabled?: number;
  bound_voucher_code?: string | null;
  pro_activated_at?: number | null;
  created_at: number;
}

interface VoucherRow {
  code: string;
  status: VoucherStatus;
  batch_note: string;
  bound_user_id: string | null;
  bound_username: string | null;
  bound_at: number | null;
  created_at: number;
  updated_at: number;
}

interface RateLimitRow {
  bucket_key: string;
  attempts: number;
  window_start: number;
  blocked_until: number;
  updated_at: number;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

const PBKDF2_ITERATIONS = 100000;

async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    key,
    256,
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toHex(salt)}$${toHex(new Uint8Array(bits))}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  let iterations = PBKDF2_ITERATIONS;
  let saltHex = '';
  let expectedHex = '';

  if (parts.length === 4 && parts[0] === 'pbkdf2') {
    const parsedIter = Number(parts[1]);
    if (!Number.isFinite(parsedIter) || parsedIter < 1000 || parsedIter > PBKDF2_ITERATIONS) {
      return false;
    }
    iterations = parsedIter;
    saltHex = parts[2];
    expectedHex = parts[3];
  } else if (parts.length === 3 && parts[0] === 'pbkdf2') {
    saltHex = parts[1];
    expectedHex = parts[2];
  } else {
    return false;
  }

  const saltBytes = fromHex(saltHex);
  const salt = new Uint8Array(new ArrayBuffer(saltBytes.byteLength));
  salt.set(saltBytes);
  const expected = fromHex(expectedHex);
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    key,
    256,
  );
  return timingSafeEqualBytes(new Uint8Array(bits), expected);
}

function encodeBase64Utf8(text: string): string {
  const bytes = enc.encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function decodeBase64Utf8(b64: string): string {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return dec.decode(bytes);
}

async function signToken(payload: AuthUser & { exp: number }, secret: string): Promise<string> {
  const body = encodeBase64Utf8(JSON.stringify(payload));
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  return `${body}.${toHex(new Uint8Array(sig))}`;
}

async function verifyToken(token: string, secret: string): Promise<AuthUser | null> {
  const [body, sigHex] = token.split('.');
  if (!body || !sigHex) return null;
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const expectedSig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(body)));
  if (!timingSafeEqualBytes(expectedSig, fromHex(sigHex))) return null;
  try {
    const parsed = JSON.parse(decodeBase64Utf8(body)) as AuthUser & { exp: number };
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return {
      id: parsed.id,
      username: parsed.username,
      displayName: parsed.displayName,
      role: parsed.role,
      plan: parsed.plan,
      disabled: Boolean(parsed.disabled),
      boundVoucherCode: parsed.boundVoucherCode ?? null,
      proActivatedAt: parsed.proActivatedAt ?? null,
      createdAt: parsed.createdAt,
    };
  } catch {
    return null;
  }
}

function sanitizeHttpUrl(raw: string): string | null {
  try {
    const u = new URL(String(raw || '').trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
}

function getClientIp(request: Request): string {
  const cfIp = (request.headers.get('CF-Connecting-IP') || '').trim();
  if (cfIp) return cfIp;
  const xff = (request.headers.get('X-Forwarded-For') || '').split(',')[0]?.trim();
  return xff || 'unknown';
}

function buildCorsHeaders(request: Request, env: Env): Record<string, string> {
  const rawOrigin = (request.headers.get('Origin') || '').trim();
  const normalizedOrigin = rawOrigin.replace(/\/+$/, '').toLowerCase();
  let requestOrigin = '';
  try {
    requestOrigin = new URL(request.url).origin.toLowerCase();
  } catch {
    requestOrigin = '';
  }
  const allowed = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, '').toLowerCase())
    .filter(Boolean);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
  if (
    normalizedOrigin &&
    (normalizedOrigin === requestOrigin || allowed.includes(normalizedOrigin))
  ) {
    headers['Access-Control-Allow-Origin'] = rawOrigin;
    headers['Vary'] = 'Origin';
  }
  return headers;
}

function jsonResponse(data: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(data), { status, headers });
}

function mapUserRow(row: StoredUserRow): AuthUser {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    plan: row.role === 'admin' ? 'pro' : row.plan,
    disabled: Boolean(row.disabled),
    boundVoucherCode: row.bound_voucher_code ?? null,
    proActivatedAt: row.pro_activated_at ?? null,
    createdAt: row.created_at,
  };
}

function mapAdminUserRow(row: StoredUserRow): AdminUserRecord {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    plan: row.role === 'admin' ? 'pro' : row.plan,
    disabled: Boolean(row.disabled),
    boundVoucherCode: row.bound_voucher_code ?? null,
    proActivatedAt: row.pro_activated_at ?? null,
    createdAt: row.created_at,
  };
}

function mapVoucherRow(row: VoucherRow): VoucherRecord {
  return {
    code: row.code,
    status: row.status,
    batchNote: row.batch_note || '',
    boundUserId: row.bound_user_id ?? null,
    boundUsername: row.bound_username ?? null,
    boundAt: row.bound_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

let isolateSchemaUpgraded = false;
let isolateSeededVersion: string | null = null;
let isolateAdminInitialized = false;

async function runBatchedStatements(
  env: Env,
  statements: D1PreparedStatement[],
  chunkSize = 25,
): Promise<void> {
  for (let i = 0; i < statements.length; i += chunkSize) {
    const chunk = statements.slice(i, i + chunkSize);
    if (chunk.length > 0) {
      await env.DB.batch(chunk);
    }
  }
}

async function ensureSchemaUpgraded(env: Env): Promise<void> {
  if (isolateSchemaUpgraded) return;

  await env.DB.batch([
    env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS vouchers (code TEXT PRIMARY KEY, status TEXT NOT NULL DEFAULT "active", batch_note TEXT NOT NULL DEFAULT "", bound_user_id TEXT, bound_username TEXT, bound_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)',
    ),
    env.DB.prepare(
      'CREATE INDEX IF NOT EXISTS idx_vouchers_status ON vouchers (status, created_at DESC)',
    ),
    env.DB.prepare(
      'CREATE INDEX IF NOT EXISTS idx_vouchers_bound_user ON vouchers (bound_user_id)',
    ),
    env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS rate_limits (bucket_key TEXT PRIMARY KEY, attempts INTEGER NOT NULL DEFAULT 0, window_start INTEGER NOT NULL, blocked_until INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL)',
    ),
  ]);

  const userCols = await env.DB.prepare('PRAGMA table_info(users)').all<{ name: string }>();
  const colSet = new Set((userCols.results || []).map((c) => c.name));
  if (!colSet.has('disabled')) {
    await env.DB.prepare('ALTER TABLE users ADD COLUMN disabled INTEGER NOT NULL DEFAULT 0').run();
  }
  if (!colSet.has('bound_voucher_code')) {
    await env.DB.prepare('ALTER TABLE users ADD COLUMN bound_voucher_code TEXT').run();
  }
  if (!colSet.has('pro_activated_at')) {
    await env.DB.prepare('ALTER TABLE users ADD COLUMN pro_activated_at INTEGER').run();
  }

  isolateSchemaUpgraded = true;
}

/* ==================== Persistent D1 Rate Limiter (Anti-Brute-Force) ==================== */

async function checkRateLimitBlocked(env: Env, keys: string[]): Promise<number> {
  const now = Date.now();
  let maxWaitMs = 0;
  for (const key of keys) {
    const row = await env.DB.prepare('SELECT blocked_until FROM rate_limits WHERE bucket_key = ?')
      .bind(key)
      .first<{ blocked_until: number }>();
    if (row && row.blocked_until > now) {
      maxWaitMs = Math.max(maxWaitMs, row.blocked_until - now);
    }
  }
  return maxWaitMs;
}

async function recordRateLimitHit(
  env: Env,
  keys: string[],
  maxAttempts: number,
  windowMs: number,
  blockMs: number,
): Promise<void> {
  const now = Date.now();
  for (const key of keys) {
    const row = await env.DB.prepare(
      'SELECT attempts, window_start, blocked_until FROM rate_limits WHERE bucket_key = ?',
    )
      .bind(key)
      .first<RateLimitRow>();

    let attempts = 1;
    let windowStart = now;
    let blockedUntil = 0;

    if (row && now - row.window_start <= windowMs) {
      attempts = row.attempts + 1;
      windowStart = row.window_start;
    }
    if (attempts >= maxAttempts) {
      blockedUntil = now + blockMs;
    }

    await env.DB.prepare(
      'INSERT INTO rate_limits (bucket_key, attempts, window_start, blocked_until, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(bucket_key) DO UPDATE SET attempts = excluded.attempts, window_start = excluded.window_start, blocked_until = excluded.blocked_until, updated_at = excluded.updated_at',
    )
      .bind(key, attempts, windowStart, blockedUntil, now)
      .run();
  }
}

async function clearRateLimit(env: Env, keys: string[]): Promise<void> {
  for (const key of keys) {
    await env.DB.prepare('DELETE FROM rate_limits WHERE bucket_key = ?').bind(key).run();
  }
}

async function ensureSeeded(env: Env): Promise<void> {
  await ensureSchemaUpgraded(env);
  if (isolateSeededVersion === BUILTIN_QUESTION_SEED_VERSION) {
    return;
  }

  const [existingShop, seedVerRow] = await Promise.all([
    env.DB.prepare('SELECT key FROM app_kv WHERE key = ?').bind('shop_config').first(),
    env.DB.prepare('SELECT value_json FROM app_kv WHERE key = ?')
      .bind('question_seed_version')
      .first<{ value_json: string }>(),
  ]);

  if (!existingShop) {
    const def = createDefaultShopConfig();
    await env.DB.prepare(
      'INSERT OR IGNORE INTO app_kv (key, value_json, updated_at) VALUES (?, ?, ?)',
    )
      .bind('shop_config', JSON.stringify(def), Date.now())
      .run();
  }

  const storedSeedVer = seedVerRow ? String(seedVerRow.value_json).replace(/^"|"$/g, '') : '';
  const needsSeedRefresh = storedSeedVer !== BUILTIN_QUESTION_SEED_VERSION;

  const existingQRows = await env.DB.prepare('SELECT question_id, enabled FROM questions').all<{
    question_id: string;
    enabled: number;
  }>();
  const existingMap = new Map(
    (existingQRows.results || []).map((r) => [r.question_id, r.enabled !== 0]),
  );

  const now = Date.now();
  const upsertStatements: D1PreparedStatement[] = [];
  for (let i = 0; i < BUILTIN_QUESTIONS.length; i++) {
    const rawQ = BUILTIN_QUESTIONS[i];
    const exists = existingMap.has(rawQ.question_id);
    if (exists && !needsSeedRefresh) continue;
    const preservedEnabled = exists ? existingMap.get(rawQ.question_id)! : rawQ.enabled !== false;
    const q = sanitizeStructuredQuestion({ ...rawQ, enabled: preservedEnabled });
    upsertStatements.push(
      env.DB.prepare(
        'INSERT INTO questions (question_id, module_id, stage, difficulty, knowledge_id, enabled, sort_order, payload_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(question_id) DO UPDATE SET module_id = excluded.module_id, stage = excluded.stage, difficulty = excluded.difficulty, knowledge_id = excluded.knowledge_id, sort_order = excluded.sort_order, payload_json = excluded.payload_json, updated_at = excluded.updated_at',
      ).bind(
        q.question_id,
        q.module_id,
        q.stage,
        q.difficulty,
        q.knowledge_id,
        q.enabled ? 1 : 0,
        i,
        JSON.stringify(q),
        now,
      ),
    );
  }

  if (upsertStatements.length > 0) {
    await runBatchedStatements(env, upsertStatements);
  }

  if (needsSeedRefresh) {
    await env.DB.prepare(
      'INSERT INTO app_kv (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at',
    )
      .bind('question_seed_version', JSON.stringify(BUILTIN_QUESTION_SEED_VERSION), Date.now())
      .run();
  }

  isolateSeededVersion = BUILTIN_QUESTION_SEED_VERSION;
}

async function listAllQuestions(env: Env): Promise<StructuredQuestion[]> {
  const { results } = await env.DB.prepare(
    'SELECT payload_json FROM questions ORDER BY sort_order ASC, updated_at DESC',
  ).all<{ payload_json: string }>();
  return sanitizeQuestionList(results.map((r) => JSON.parse(r.payload_json) as StructuredQuestion));
}

async function getShopConfig(env: Env): Promise<ShopConfig> {
  const row = await env.DB.prepare('SELECT value_json FROM app_kv WHERE key = ?')
    .bind('shop_config')
    .first<{ value_json: string }>();
  const base = row ? (JSON.parse(row.value_json) as ShopConfig) : createDefaultShopConfig();
  return {
    ...base,
    printPurchase: {
      ...DEFAULT_PRINT_PURCHASE_CONFIG,
      ...(base.printPurchase || {}),
    },
  };
}

async function listAllVouchers(env: Env): Promise<VoucherRecord[]> {
  const { results } = await env.DB.prepare(
    'SELECT * FROM vouchers ORDER BY created_at DESC, code ASC',
  ).all<VoucherRow>();
  return (results || []).map(mapVoucherRow);
}

async function listAllUsers(env: Env): Promise<AdminUserRecord[]> {
  const { results } = await env.DB.prepare(
    'SELECT id, username, display_name, password_hash, role, plan, disabled, bound_voucher_code, pro_activated_at, created_at FROM users ORDER BY created_at DESC',
  ).all<StoredUserRow>();
  return (results || []).map(mapAdminUserRow);
}

async function checkAdminInitialized(env: Env, envPasscodeActive: boolean): Promise<boolean> {
  if (envPasscodeActive || isolateAdminInitialized) {
    return true;
  }
  const adminRow = await env.DB.prepare('SELECT id FROM users WHERE role = ? LIMIT 1')
    .bind('admin')
    .first();
  if (adminRow) {
    isolateAdminInitialized = true;
    return true;
  }
  return false;
}

/**
 * Authoritative real-time user lookup so disabled accounts and plan/voucher changes
 * take effect immediately on the very next request.
 */
async function resolveFreshAuthUser(
  env: Env,
  tokenUser: AuthUser | null,
): Promise<{ user: AuthUser | null; disabledError?: string }> {
  if (!tokenUser) return { user: null };
  if (tokenUser.id === 'env_admin') {
    return { user: tokenUser };
  }
  await ensureSchemaUpgraded(env);
  const row = await env.DB.prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
    .bind(tokenUser.id)
    .first<StoredUserRow>();
  if (!row) return { user: null };
  if (row.disabled) {
    return { user: null, disabledError: '该账号已被管理员禁用，无法继续使用' };
  }
  return { user: mapUserRow(row) };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = buildCorsHeaders(request, env);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    try {
      const url = new URL(request.url);
      const pathname = url.pathname;
      const clientIp = getClientIp(request);

      if (request.method === 'GET' && pathname === '/api/health') {
        const hasSessionSecret = Boolean((env.SESSION_SECRET || '').trim());
        const hasDatabase = Boolean(env.DB);
        return jsonResponse(
          {
            ok: hasSessionSecret && hasDatabase,
            hasSessionSecret,
            hasDatabase,
            storageBackend: 'cloudflare_d1',
          },
          200,
          cors,
        );
      }

      const secret = env.SESSION_SECRET;
      if (!secret) {
        return jsonResponse({ error: '服务端未配置 SESSION_SECRET' }, 500, cors);
      }

      if (!env.DB) {
        return jsonResponse({ error: '服务端未绑定 D1 数据库 (DB)' }, 500, cors);
      }

      const authHeader = request.headers.get('Authorization') || '';
      const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const tokenUser = bearer ? await verifyToken(bearer, secret) : null;
      const resolvedAuth = await resolveFreshAuthUser(env, tokenUser);
      const currentUser = resolvedAuth.user;
      const envPasscodeActive = Boolean((env.ADMIN_PASSCODE || '').trim());

      if (request.method === 'GET' && pathname === '/api/bootstrap') {
        await ensureSeeded(env);
        const [shopConfig, allQuestions, adminInitialized] = await Promise.all([
          getShopConfig(env),
          listAllQuestions(env),
          checkAdminInitialized(env, envPasscodeActive),
        ]);
        return jsonResponse(
          {
            shopConfig,
            questions: allQuestions.filter((q) => q.enabled !== false),
            adminInitialized,
            storageBackend: 'cloudflare_d1',
          },
          200,
          cors,
        );
      }

      if (request.method === 'GET' && pathname === '/api/auth/status') {
        const adminInitialized = await checkAdminInitialized(env, envPasscodeActive);
        return jsonResponse(
          { adminInitialized, envPasscodeActive, storageBackend: 'cloudflare_d1' },
          200,
          cors,
        );
      }

      if (request.method === 'GET' && pathname === '/api/auth/me') {
        if (resolvedAuth.disabledError) {
          return jsonResponse({ error: resolvedAuth.disabledError }, 403, cors);
        }
        if (!currentUser) {
          return jsonResponse({ error: '请先登录账号' }, 401, cors);
        }
        return jsonResponse({ user: currentUser }, 200, cors);
      }

      if (request.method === 'PATCH' && pathname === '/api/auth/profile') {
        if (resolvedAuth.disabledError) {
          return jsonResponse({ error: resolvedAuth.disabledError }, 403, cors);
        }
        if (!currentUser) {
          return jsonResponse({ error: '请先登录账号' }, 401, cors);
        }
        if (currentUser.id === 'env_admin') {
          return jsonResponse({ error: '环境变量配置的管理员账号暂不支持在线修改昵称' }, 400, cors);
        }
        await ensureSchemaUpgraded(env);
        const body = (await request.json().catch(() => ({}))) as { displayName?: string };
        const displayName = String(body.displayName || '').trim().slice(0, 32);
        if (!displayName) {
          return jsonResponse({ error: '显示昵称不能为空' }, 400, cors);
        }
        await env.DB.prepare('UPDATE users SET display_name = ? WHERE id = ?')
          .bind(displayName, currentUser.id)
          .run();
        const updatedRow = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
          .bind(currentUser.id)
          .first<StoredUserRow>();
        if (!updatedRow) {
          return jsonResponse({ error: '账号不存在' }, 404, cors);
        }
        const user = mapUserRow(updatedRow);
        const token = await signToken({ ...user, exp: Date.now() + 7 * 86400_000 }, secret);
        return jsonResponse({ user, token }, 200, cors);
      }

      if (request.method === 'POST' && pathname === '/api/auth/change-password') {
        if (resolvedAuth.disabledError) {
          return jsonResponse({ error: resolvedAuth.disabledError }, 403, cors);
        }
        if (!currentUser) {
          return jsonResponse({ error: '请先登录账号' }, 401, cors);
        }
        if (currentUser.id === 'env_admin') {
          return jsonResponse(
            { error: '环境变量配置的管理员账号请在部署环境变量中修改密码' },
            400,
            cors,
          );
        }
        await ensureSchemaUpgraded(env);

        const rlKeys = [`chgpwd:user:${currentUser.id}`, `chgpwd:ip:${clientIp}`];
        const waitMs = await checkRateLimitBlocked(env, rlKeys);
        if (waitMs > 0) {
          const mins = Math.max(1, Math.ceil(waitMs / 60000));
          return jsonResponse(
            { error: `密码验证失败次数过多，请 ${mins} 分钟后再试` },
            429,
            cors,
          );
        }

        const body = (await request.json().catch(() => ({}))) as {
          currentPassword?: string;
          newPassword?: string;
        };
        const currentPassword = String(body.currentPassword || '');
        const newPassword = String(body.newPassword || '');
        if (!currentPassword || !newPassword) {
          return jsonResponse({ error: '请输入当前密码和新密码' }, 400, cors);
        }
        if (newPassword.length < 6 || newPassword.length > 128) {
          return jsonResponse({ error: '新密码长度需在 6–128 位之间' }, 400, cors);
        }
        if (newPassword === currentPassword) {
          return jsonResponse({ error: '新密码不能与当前密码相同' }, 400, cors);
        }

        const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?')
          .bind(currentUser.id)
          .first<StoredUserRow>();
        if (!row) {
          return jsonResponse({ error: '账号不存在' }, 404, cors);
        }
        if (!(await verifyPassword(currentPassword, row.password_hash))) {
          await recordRateLimitHit(env, rlKeys, 5, 15 * 60_000, 15 * 60_000);
          return jsonResponse({ error: '当前密码不正确，请重新输入' }, 400, cors);
        }

        await clearRateLimit(env, rlKeys);
        const nextHash = await hashPassword(newPassword);
        await env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?')
          .bind(nextHash, currentUser.id)
          .run();
        const user = mapUserRow(row);
        const token = await signToken({ ...user, exp: Date.now() + 7 * 86400_000 }, secret);
        return jsonResponse({ ok: true, user, token }, 200, cors);
      }

      if (request.method === 'POST' && pathname === '/api/auth/setup-admin') {
        await ensureSchemaUpgraded(env);
        const adminInitialized = await checkAdminInitialized(env, envPasscodeActive);
        if (adminInitialized) {
          return jsonResponse({ error: '管理员账号已初始化，无法重复认领' }, 409, cors);
        }
        const body = (await request.json().catch(() => ({}))) as Record<string, string>;
        const userCheck = validateUsername(String(body.username || ''));
        if (!userCheck.ok) {
          return jsonResponse({ error: userCheck.error }, 400, cors);
        }
        const displayName = String(body.displayName || '管理员').trim().slice(0, 32) || '管理员';
        const password = String(body.password || '');
        if (password.length < 6) {
          return jsonResponse({ error: '密码至少需要 6 位字符' }, 400, cors);
        }
        const passwordHash = await hashPassword(password);
        const user: AuthUser = {
          id: `adm_${crypto.randomUUID()}`,
          username: userCheck.normalized,
          displayName,
          role: 'admin',
          plan: 'pro',
          disabled: false,
          boundVoucherCode: null,
          proActivatedAt: Date.now(),
          createdAt: Date.now(),
        };
        await env.DB.prepare(
          'INSERT INTO users (id, username, display_name, password_hash, role, plan, disabled, bound_voucher_code, pro_activated_at, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, NULL, ?, ?)',
        )
          .bind(
            user.id,
            user.username,
            user.displayName,
            passwordHash,
            user.role,
            user.plan,
            user.proActivatedAt,
            user.createdAt,
          )
          .run();
        isolateAdminInitialized = true;
        const token = await signToken({ ...user, exp: Date.now() + 7 * 86400_000 }, secret);
        return jsonResponse({ token, user }, 201, cors);
      }

      if (request.method === 'POST' && pathname === '/api/auth/register') {
        await ensureSchemaUpgraded(env);
        const rlKeys = [`register:ip:${clientIp}`];
        const waitMs = await checkRateLimitBlocked(env, rlKeys);
        if (waitMs > 0) {
          const mins = Math.max(1, Math.ceil(waitMs / 60000));
          return jsonResponse({ error: `注册请求过于频繁，请 ${mins} 分钟后再试` }, 429, cors);
        }

        const body = (await request.json().catch(() => ({}))) as Record<string, string>;
        const userCheck = validateUsername(String(body.username || ''));
        if (!userCheck.ok) {
          return jsonResponse({ error: userCheck.error }, 400, cors);
        }
        const displayName =
          String(body.displayName || '').trim().slice(0, 32) || userCheck.normalized;
        const password = String(body.password || '');
        if (password.length < 6) {
          return jsonResponse({ error: '密码至少需要 6 位字符' }, 400, cors);
        }

        const presetUser = (env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
        if (userCheck.normalized === presetUser) {
          return jsonResponse({ error: '该用户名不可使用，请更换其他用户名' }, 409, cors);
        }

        const exists = await env.DB.prepare('SELECT id FROM users WHERE username = ?')
          .bind(userCheck.normalized)
          .first();
        if (exists) {
          return jsonResponse({ error: '该用户名已被注册，请更换或直接登录' }, 409, cors);
        }

        await recordRateLimitHit(env, rlKeys, 8, 15 * 60_000, 15 * 60_000);
        const passwordHash = await hashPassword(password);
        const user: AuthUser = {
          id: `usr_${crypto.randomUUID()}`,
          username: userCheck.normalized,
          displayName,
          role: 'member',
          plan: 'free',
          disabled: false,
          boundVoucherCode: null,
          proActivatedAt: null,
          createdAt: Date.now(),
        };
        await env.DB.prepare(
          'INSERT INTO users (id, username, display_name, password_hash, role, plan, disabled, bound_voucher_code, pro_activated_at, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, NULL, NULL, ?)',
        )
          .bind(
            user.id,
            user.username,
            user.displayName,
            passwordHash,
            user.role,
            user.plan,
            user.createdAt,
          )
          .run();
        const token = await signToken({ ...user, exp: Date.now() + 7 * 86400_000 }, secret);
        return jsonResponse({ token, user }, 201, cors);
      }

      if (request.method === 'POST' && pathname === '/api/auth/login') {
        await ensureSchemaUpgraded(env);
        const body = (await request.json().catch(() => ({}))) as Record<string, string>;
        const username = String(body.username || '').trim().toLowerCase();
        const password = String(body.password || '');
        if (!username || !password) {
          return jsonResponse({ error: '请输入账号和密码' }, 400, cors);
        }

        const rlKeys = [`login:ip:${clientIp}`, `login:user:${username}`];
        const waitMs = await checkRateLimitBlocked(env, rlKeys);
        if (waitMs > 0) {
          const mins = Math.max(1, Math.ceil(waitMs / 60000));
          return jsonResponse({ error: `尝试次数过多，请 ${mins} 分钟后再试` }, 429, cors);
        }

        const presetUser = (env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
        const presetPass = (env.ADMIN_PASSCODE || '').trim();
        if (presetPass && username === presetUser) {
          const ok = timingSafeEqualBytes(enc.encode(password), enc.encode(presetPass));
          if (!ok) {
            await recordRateLimitHit(env, rlKeys, 8, 15 * 60_000, 15 * 60_000);
            return jsonResponse({ error: '账号或密码不正确' }, 401, cors);
          }
          await clearRateLimit(env, rlKeys);
          const user: AuthUser = {
            id: 'env_admin',
            username: presetUser,
            displayName: '系统管理员',
            role: 'admin',
            plan: 'pro',
            disabled: false,
            boundVoucherCode: null,
            proActivatedAt: null,
            createdAt: Date.now(),
          };
          const token = await signToken({ ...user, exp: Date.now() + 7 * 86400_000 }, secret);
          return jsonResponse({ token, user }, 200, cors);
        }

        const row = await env.DB.prepare('SELECT * FROM users WHERE username = ?')
          .bind(username)
          .first<StoredUserRow>();
        if (!row || !(await verifyPassword(password, row.password_hash))) {
          await recordRateLimitHit(env, rlKeys, 8, 15 * 60_000, 15 * 60_000);
          return jsonResponse({ error: '账号或密码不正确' }, 401, cors);
        }
        if (row.disabled) {
          return jsonResponse({ error: '该账号已被管理员禁用，请联系客服处理' }, 403, cors);
        }
        await clearRateLimit(env, rlKeys);
        const user = mapUserRow(row);
        const token = await signToken({ ...user, exp: Date.now() + 7 * 86400_000 }, secret);
        return jsonResponse({ token, user }, 200, cors);
      }

      if (request.method === 'POST' && pathname === '/api/auth/logout') {
        return jsonResponse({ ok: true }, 200, cors);
      }

      // Voucher Redemption (Authenticated member + strict anti-brute-force + atomic single-use update)
      if (request.method === 'POST' && pathname === '/api/vouchers/redeem') {
        if (resolvedAuth.disabledError) {
          return jsonResponse({ error: resolvedAuth.disabledError }, 403, cors);
        }
        if (!currentUser) {
          return jsonResponse({ error: '请先登录账号后再兑换卡券' }, 401, cors);
        }
        await ensureSchemaUpgraded(env);

        if (currentUser.role === 'admin' || currentUser.plan === 'pro') {
          return jsonResponse({ error: '您的账号已拥有终身打印权益，无需重复兑换' }, 400, cors);
        }

        const rlKeys = [`redeem:user:${currentUser.id}`, `redeem:ip:${clientIp}`];
        const waitMs = await checkRateLimitBlocked(env, rlKeys);
        if (waitMs > 0) {
          const mins = Math.max(1, Math.ceil(waitMs / 60000));
          return jsonResponse(
            { error: `兑换失败次数过多，为了保障安全请 ${mins} 分钟后再试` },
            429,
            cors,
          );
        }

        const body = (await request.json().catch(() => ({}))) as { code?: string };
        const code = normalizeVoucherCode(String(body.code || ''));
        if (!isValidVoucherCodeFormat(code)) {
          await recordRateLimitHit(env, rlKeys, 5, 15 * 60_000, 15 * 60_000);
          return jsonResponse({ error: '兑换码无效、已被使用或已作废，请核对后重试' }, 400, cors);
        }

        const now = Date.now();
        // Atomic conditional update guarantees a voucher can NEVER be redeemed twice under concurrency
        const updateRes = await env.DB.prepare(
          'UPDATE vouchers SET status = ?, bound_user_id = ?, bound_username = ?, bound_at = ?, updated_at = ? WHERE code = ? AND status = ?',
        )
          .bind('used', currentUser.id, currentUser.username, now, now, code, 'active')
          .run();

        if (!updateRes.meta || (updateRes.meta.changes ?? 0) < 1) {
          await recordRateLimitHit(env, rlKeys, 5, 15 * 60_000, 15 * 60_000);
          return jsonResponse({ error: '兑换码无效、已被使用或已作废，请核对后重试' }, 400, cors);
        }

        await env.DB.prepare(
          'UPDATE users SET plan = ?, bound_voucher_code = ?, pro_activated_at = ? WHERE id = ?',
        )
          .bind('pro', code, now, currentUser.id)
          .run();

        await clearRateLimit(env, rlKeys);
        const updatedRow = await env.DB.prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
          .bind(currentUser.id)
          .first<StoredUserRow>();
        const updatedUser = updatedRow
          ? mapUserRow(updatedRow)
          : { ...currentUser, plan: 'pro' as const, boundVoucherCode: code, proActivatedAt: now };
        const token = await signToken({ ...updatedUser, exp: Date.now() + 7 * 86400_000 }, secret);
        return jsonResponse({ user: updatedUser, token, voucherCode: code }, 200, cors);
      }

      // Authenticated progress sync
      if (pathname === '/api/progress') {
        if (resolvedAuth.disabledError) {
          return jsonResponse({ error: resolvedAuth.disabledError }, 403, cors);
        }
        if (!currentUser) return jsonResponse({ error: '请先登录账号' }, 401, cors);
        if (request.method === 'GET') {
          const row = await env.DB.prepare('SELECT progress_json FROM user_progress WHERE user_id = ?')
            .bind(currentUser.id)
            .first<{ progress_json: string }>();
          return jsonResponse({ progress: row ? JSON.parse(row.progress_json) : null }, 200, cors);
        }
        if (request.method === 'PUT') {
          const body = (await request.json().catch(() => ({}))) as { progress?: unknown };
          await env.DB.prepare(
            'INSERT INTO user_progress (user_id, progress_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET progress_json = excluded.progress_json, updated_at = excluded.updated_at',
          )
            .bind(currentUser.id, JSON.stringify(body.progress || {}), Date.now())
            .run();
          return jsonResponse({ ok: true }, 200, cors);
        }
      }

      // Admin routes
      if (pathname.startsWith('/api/admin/')) {
        if (resolvedAuth.disabledError) {
          return jsonResponse({ error: resolvedAuth.disabledError }, 403, cors);
        }
        if (!currentUser || currentUser.role !== 'admin') {
          return jsonResponse({ error: '需要管理员权限' }, 403, cors);
        }
        await ensureSeeded(env);

        if (request.method === 'PUT' && pathname === '/api/admin/shop-config') {
          const body = (await request.json().catch(() => ({}))) as { shopConfig?: ShopConfig };
          const incoming = body.shopConfig;
          if (!incoming || !Array.isArray(incoming.kits)) {
            return jsonResponse({ error: '无效的套装配置数据' }, 400, cors);
          }
          for (const kit of incoming.kits) {
            for (const link of kit.storeLinks || []) {
              if (!sanitizeHttpUrl(link.url)) {
                return jsonResponse(
                  { error: `跳转链接必须为有效的 http/https 地址：${link.label}` },
                  400,
                  cors,
                );
              }
            }
          }
          const existingCfg = await getShopConfig(env);
          const saved: ShopConfig = {
            ...incoming,
            printPurchase: incoming.printPurchase || existingCfg.printPurchase,
            updatedAt: Date.now(),
          };
          await env.DB.prepare(
            'INSERT INTO app_kv (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at',
          )
            .bind('shop_config', JSON.stringify(saved), saved.updatedAt)
            .run();
          return jsonResponse({ shopConfig: saved }, 200, cors);
        }

        if (request.method === 'PUT' && pathname === '/api/admin/print-purchase-config') {
          const body = (await request.json().catch(() => ({}))) as {
            printPurchase?: Partial<PrintPurchaseConfig>;
          };
          const rawUrl = String(body.printPurchase?.url || '').trim();
          let safeUrl = '';
          if (rawUrl) {
            const checked = sanitizeHttpUrl(rawUrl);
            if (!checked) {
              return jsonResponse({ error: '购买链接必须为有效的 http:// 或 https:// 网址' }, 400, cors);
            }
            safeUrl = checked;
          }
          const existingCfg = await getShopConfig(env);
          const nextPurchase: PrintPurchaseConfig = {
            url: safeUrl,
            buttonText:
              String(body.printPurchase?.buttonText || '').trim().slice(0, 40) ||
              DEFAULT_PRINT_PURCHASE_CONFIG.buttonText,
            subtitle:
              String(body.printPurchase?.subtitle || '').trim().slice(0, 120) ||
              DEFAULT_PRINT_PURCHASE_CONFIG.subtitle,
          };
          const saved: ShopConfig = {
            ...existingCfg,
            printPurchase: nextPurchase,
            updatedAt: Date.now(),
          };
          await env.DB.prepare(
            'INSERT INTO app_kv (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at',
          )
            .bind('shop_config', JSON.stringify(saved), saved.updatedAt)
            .run();
          return jsonResponse({ shopConfig: saved }, 200, cors);
        }

        /* ----- Admin Vouchers ----- */

        if (request.method === 'GET' && pathname === '/api/admin/vouchers') {
          return jsonResponse({ vouchers: await listAllVouchers(env) }, 200, cors);
        }

        if (request.method === 'POST' && pathname === '/api/admin/vouchers/generate') {
          const body = (await request.json().catch(() => ({}))) as {
            count?: number;
            batchNote?: string;
          };
          const count = Math.floor(Number(body.count || 0));
          if (!Number.isFinite(count) || count < 1 || count > 500) {
            return jsonResponse({ error: '单次批量生成数量需在 1 至 500 之间' }, 400, cors);
          }
          const batchNote = String(body.batchNote || '').trim().slice(0, 60);
          const existingRows = await env.DB.prepare('SELECT code FROM vouchers').all<{ code: string }>();
          const existingSet = new Set((existingRows.results || []).map((r) => r.code));

          const now = Date.now();
          const created: VoucherRecord[] = [];
          const stmts: D1PreparedStatement[] = [];
          let guard = 0;
          while (created.length < count && guard < count * 10) {
            guard++;
            const code = generateSecureVoucherCode((n) => crypto.getRandomValues(new Uint8Array(n)));
            if (existingSet.has(code)) continue;
            existingSet.add(code);
            const rec: VoucherRecord = {
              code,
              status: 'active',
              batchNote,
              boundUserId: null,
              boundUsername: null,
              boundAt: null,
              createdAt: now,
              updatedAt: now,
            };
            created.push(rec);
            stmts.push(
              env.DB.prepare(
                'INSERT INTO vouchers (code, status, batch_note, bound_user_id, bound_username, bound_at, created_at, updated_at) VALUES (?, ?, ?, NULL, NULL, NULL, ?, ?)',
              ).bind(rec.code, rec.status, rec.batchNote, rec.createdAt, rec.updatedAt),
            );
          }
          await runBatchedStatements(env, stmts);
          return jsonResponse({ created, vouchers: await listAllVouchers(env) }, 201, cors);
        }

        const voucherStatusMatch = pathname.match(/^\/api\/admin\/vouchers\/([^/]+)\/status$/);
        if (request.method === 'PATCH' && voucherStatusMatch) {
          const code = normalizeVoucherCode(decodeURIComponent(voucherStatusMatch[1]));
          const body = (await request.json().catch(() => ({}))) as { status?: string };
          const nextStatus = body.status === 'active' ? 'active' : body.status === 'revoked' ? 'revoked' : null;
          if (!nextStatus) {
            return jsonResponse({ error: '无效的卡券状态' }, 400, cors);
          }
          const existing = await env.DB.prepare('SELECT * FROM vouchers WHERE code = ? LIMIT 1')
            .bind(code)
            .first<VoucherRow>();
          if (!existing) {
            return jsonResponse({ error: '兑换码不存在' }, 404, cors);
          }

          const now = Date.now();
          if (nextStatus === 'revoked') {
            await env.DB.prepare('UPDATE vouchers SET status = ?, updated_at = ? WHERE code = ?')
              .bind('revoked', now, code)
              .run();
            if (existing.bound_user_id) {
              await env.DB.prepare(
                'UPDATE users SET plan = ?, bound_voucher_code = NULL, pro_activated_at = NULL WHERE id = ? AND role != ? AND bound_voucher_code = ?',
              )
                .bind('free', existing.bound_user_id, 'admin', code)
                .run();
            }
          } else {
            // Re-enabling a revoked code resets binding fields so it becomes a clean active voucher
            if (existing.bound_user_id && existing.status === 'used') {
              await env.DB.prepare(
                'UPDATE users SET plan = ?, bound_voucher_code = NULL, pro_activated_at = NULL WHERE id = ? AND role != ? AND bound_voucher_code = ?',
              )
                .bind('free', existing.bound_user_id, 'admin', code)
                .run();
            }
            await env.DB.prepare(
              'UPDATE vouchers SET status = ?, bound_user_id = NULL, bound_username = NULL, bound_at = NULL, updated_at = ? WHERE code = ?',
            )
              .bind('active', now, code)
              .run();
          }

          return jsonResponse({ vouchers: await listAllVouchers(env) }, 200, cors);
        }

        /* ----- Admin Users ----- */

        if (request.method === 'GET' && pathname === '/api/admin/users') {
          return jsonResponse({ users: await listAllUsers(env) }, 200, cors);
        }

        const userBindMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)\/bind-voucher$/);
        if (request.method === 'POST' && userBindMatch) {
          const userId = decodeURIComponent(userBindMatch[1]);
          const body = (await request.json().catch(() => ({}))) as { code?: string };
          const code = normalizeVoucherCode(String(body.code || ''));
          if (!isValidVoucherCodeFormat(code)) {
            return jsonResponse({ error: '请输入有效的 8 位兑换码' }, 400, cors);
          }

          const targetUser = await env.DB.prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
            .bind(userId)
            .first<StoredUserRow>();
          if (!targetUser) {
            return jsonResponse({ error: '目标用户不存在' }, 404, cors);
          }

          const now = Date.now();
          const updateRes = await env.DB.prepare(
            'UPDATE vouchers SET status = ?, bound_user_id = ?, bound_username = ?, bound_at = ?, updated_at = ? WHERE code = ? AND status = ?',
          )
            .bind('used', targetUser.id, targetUser.username, now, now, code, 'active')
            .run();
          if (!updateRes.meta || (updateRes.meta.changes ?? 0) < 1) {
            return jsonResponse({ error: '该兑换码不存在、已被使用或已作废，请先确保其处于可用状态' }, 400, cors);
          }

          // If user already had another voucher, revoke the previous voucher cleanly
          if (targetUser.bound_voucher_code && targetUser.bound_voucher_code !== code) {
            await env.DB.prepare('UPDATE vouchers SET status = ?, updated_at = ? WHERE code = ?')
              .bind('revoked', now, targetUser.bound_voucher_code)
              .run();
          }

          await env.DB.prepare(
            'UPDATE users SET plan = ?, bound_voucher_code = ?, pro_activated_at = ? WHERE id = ?',
          )
            .bind('pro', code, now, targetUser.id)
            .run();

          return jsonResponse(
            { users: await listAllUsers(env), vouchers: await listAllVouchers(env) },
            200,
            cors,
          );
        }

        const userUnbindMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)\/unbind-voucher$/);
        if (request.method === 'POST' && userUnbindMatch) {
          const userId = decodeURIComponent(userUnbindMatch[1]);
          const body = (await request.json().catch(() => ({}))) as { revokeCode?: boolean };
          const revokeCode = body.revokeCode !== false;

          const targetUser = await env.DB.prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
            .bind(userId)
            .first<StoredUserRow>();
          if (!targetUser) {
            return jsonResponse({ error: '目标用户不存在' }, 404, cors);
          }

          const now = Date.now();
          const oldCode = targetUser.bound_voucher_code;
          await env.DB.prepare(
            'UPDATE users SET plan = ?, bound_voucher_code = NULL, pro_activated_at = NULL WHERE id = ?',
          )
            .bind(targetUser.role === 'admin' ? 'pro' : 'free', targetUser.id)
            .run();

          if (oldCode) {
            if (revokeCode) {
              await env.DB.prepare('UPDATE vouchers SET status = ?, updated_at = ? WHERE code = ?')
                .bind('revoked', now, oldCode)
                .run();
            } else {
              await env.DB.prepare(
                'UPDATE vouchers SET status = ?, bound_user_id = NULL, bound_username = NULL, bound_at = NULL, updated_at = ? WHERE code = ?',
              )
                .bind('active', now, oldCode)
                .run();
            }
          }

          return jsonResponse(
            { users: await listAllUsers(env), vouchers: await listAllVouchers(env) },
            200,
            cors,
          );
        }

        const userPatchMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
        if (request.method === 'PATCH' && userPatchMatch) {
          const userId = decodeURIComponent(userPatchMatch[1]);
          const body = (await request.json().catch(() => ({}))) as {
            displayName?: string;
            disabled?: boolean;
          };
          const targetUser = await env.DB.prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
            .bind(userId)
            .first<StoredUserRow>();
          if (!targetUser) {
            return jsonResponse({ error: '目标用户不存在' }, 404, cors);
          }
          if (typeof body.disabled === 'boolean' && body.disabled && targetUser.id === currentUser.id) {
            return jsonResponse({ error: '不能禁用当前正在登录的管理员账号' }, 400, cors);
          }
          const nextDisplay =
            typeof body.displayName === 'string' && body.displayName.trim()
              ? body.displayName.trim().slice(0, 32)
              : targetUser.display_name;
          const nextDisabled =
            typeof body.disabled === 'boolean' ? (body.disabled ? 1 : 0) : targetUser.disabled ? 1 : 0;

          await env.DB.prepare('UPDATE users SET display_name = ?, disabled = ? WHERE id = ?')
            .bind(nextDisplay, nextDisabled, userId)
            .run();
          return jsonResponse({ users: await listAllUsers(env) }, 200, cors);
        }

        /* ----- Admin Questions ----- */

        if (request.method === 'GET' && pathname === '/api/admin/questions') {
          return jsonResponse({ questions: await listAllQuestions(env) }, 200, cors);
        }

        if (request.method === 'POST' && pathname === '/api/admin/questions') {
          const body = (await request.json().catch(() => ({}))) as { question?: unknown };
          const check = validateStructuredQuestion(body.question);
          if (!check.ok) return jsonResponse({ error: check.error }, 400, cors);
          const q = check.value;
          await env.DB.prepare(
            'INSERT INTO questions (question_id, module_id, stage, difficulty, knowledge_id, enabled, sort_order, payload_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(question_id) DO UPDATE SET module_id = excluded.module_id, stage = excluded.stage, difficulty = excluded.difficulty, knowledge_id = excluded.knowledge_id, enabled = excluded.enabled, payload_json = excluded.payload_json, updated_at = excluded.updated_at',
          )
            .bind(
              q.question_id,
              q.module_id,
              q.stage,
              q.difficulty,
              q.knowledge_id,
              q.enabled ? 1 : 0,
              999,
              JSON.stringify(q),
              Date.now(),
            )
            .run();
          return jsonResponse({ questions: await listAllQuestions(env) }, 200, cors);
        }

        const toggleMatch = pathname.match(/^\/api\/admin\/questions\/([^/]+)\/toggle$/);
        if (request.method === 'PATCH' && toggleMatch) {
          const qid = decodeURIComponent(toggleMatch[1]);
          const body = (await request.json().catch(() => ({}))) as { enabled?: boolean };
          const row = await env.DB.prepare('SELECT payload_json FROM questions WHERE question_id = ?')
            .bind(qid)
            .first<{ payload_json: string }>();
          if (!row) return jsonResponse({ error: '题目不存在' }, 404, cors);
          const parsed = JSON.parse(row.payload_json) as StructuredQuestion;
          parsed.enabled = Boolean(body.enabled);
          await env.DB.prepare(
            'UPDATE questions SET enabled = ?, payload_json = ?, updated_at = ? WHERE question_id = ?',
          )
            .bind(parsed.enabled ? 1 : 0, JSON.stringify(parsed), Date.now(), qid)
            .run();
          return jsonResponse({ questions: await listAllQuestions(env) }, 200, cors);
        }

        const deleteMatch = pathname.match(/^\/api\/admin\/questions\/([^/]+)$/);
        if (request.method === 'DELETE' && deleteMatch) {
          const qid = decodeURIComponent(deleteMatch[1]);
          await env.DB.prepare('DELETE FROM questions WHERE question_id = ?').bind(qid).run();
          return jsonResponse({ questions: await listAllQuestions(env) }, 200, cors);
        }

        if (request.method === 'POST' && pathname === '/api/admin/questions/import') {
          const body = (await request.json().catch(() => ({}))) as {
            questions?: unknown[];
            mode?: 'merge' | 'replace';
          };
          if (!Array.isArray(body.questions) || body.questions.length === 0) {
            return jsonResponse({ error: '请提供非空题目数组' }, 400, cors);
          }
          const validated: StructuredQuestion[] = [];
          for (let i = 0; i < body.questions.length; i++) {
            const check = validateStructuredQuestion(body.questions[i], String(i + 1));
            if (!check.ok) return jsonResponse({ error: check.error }, 400, cors);
            validated.push(check.value);
          }
          if (body.mode === 'replace') {
            await env.DB.prepare('DELETE FROM questions').run();
          }
          const importNow = Date.now();
          const importStmts = validated.map((q, i) =>
            env.DB.prepare(
              'INSERT INTO questions (question_id, module_id, stage, difficulty, knowledge_id, enabled, sort_order, payload_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(question_id) DO UPDATE SET module_id = excluded.module_id, stage = excluded.stage, difficulty = excluded.difficulty, knowledge_id = excluded.knowledge_id, enabled = excluded.enabled, payload_json = excluded.payload_json, updated_at = excluded.updated_at',
            ).bind(
              q.question_id,
              q.module_id,
              q.stage,
              q.difficulty,
              q.knowledge_id,
              q.enabled ? 1 : 0,
              i,
              JSON.stringify(q),
              importNow,
            ),
          );
          await runBatchedStatements(env, importStmts);
          return jsonResponse(
            { questions: await listAllQuestions(env), importedCount: validated.length },
            200,
            cors,
          );
        }

        if (request.method === 'POST' && pathname === '/api/admin/questions/reset') {
          await env.DB.prepare('DELETE FROM questions').run();
          const resetNow = Date.now();
          const resetStmts = BUILTIN_QUESTIONS.map((q, i) => {
            const cleanQ = sanitizeStructuredQuestion(q);
            return env.DB.prepare(
              'INSERT INTO questions (question_id, module_id, stage, difficulty, knowledge_id, enabled, sort_order, payload_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            ).bind(
              cleanQ.question_id,
              cleanQ.module_id,
              cleanQ.stage,
              cleanQ.difficulty,
              cleanQ.knowledge_id,
              cleanQ.enabled ? 1 : 0,
              i,
              JSON.stringify(cleanQ),
              resetNow,
            );
          });
          await runBatchedStatements(env, resetStmts);
          return jsonResponse({ questions: await listAllQuestions(env) }, 200, cors);
        }
      }

      return jsonResponse({ error: 'Not Found' }, 404, cors);
    } catch (err) {
      console.error('[baobaoyang-worker] unhandled error:', err);
      return jsonResponse({ error: '服务暂时不可用，请稍后重试' }, 500, cors);
    }
  },
};
