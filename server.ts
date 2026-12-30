import 'dotenv/config';
import crypto from 'crypto';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import {
  BUILTIN_QUESTIONS,
  createDefaultShopConfig,
  validateStructuredQuestion,
} from './src/data/questionBank';
import {
  DEFAULT_PRINT_PURCHASE_CONFIG,
  generateSecureVoucherCode,
  isValidVoucherCodeFormat,
  normalizeVoucherCode,
  validateUsername,
} from './src/utils/entitlements';
import {
  BUILTIN_QUESTION_SEED_VERSION,
  sanitizeQuestionList,
  sanitizeStructuredQuestion,
} from './src/utils/questionSanitizer';
import type {
  AdminUserRecord,
  AuthUser,
  LocalAppProgress,
  PrintPurchaseConfig,
  ShopConfig,
  StructuredQuestion,
  VoucherRecord,
  VoucherStatus,
} from './src/types/moduwood';

interface StoredUser {
  id: string;
  username: string;
  displayName: string;
  passwordHash: string;
  role: 'member' | 'admin';
  plan: 'free' | 'pro';
  disabled?: boolean;
  boundVoucherCode?: string | null;
  proActivatedAt?: number | null;
  createdAt: number;
}

interface PersistedStore {
  seedVersion?: string;
  shopConfig: ShopConfig;
  questions: StructuredQuestion[];
  users: StoredUser[];
  vouchers: VoucherRecord[];
  progressByUser: Record<string, LocalAppProgress>;
}

function readCliFlag(flag: string): string | undefined {
  for (let i = 0; i < process.argv.length; i++) {
    const arg = process.argv[i];
    if (arg === flag && i + 1 < process.argv.length) {
      return process.argv[i + 1];
    }
    if (arg.startsWith(`${flag}=`)) {
      return arg.slice(flag.length + 1);
    }
  }
  return undefined;
}

function resolvePort(): number {
  const cliPort = Number(readCliFlag('--port'));
  if (Number.isFinite(cliPort) && cliPort > 0) return cliPort;

  const defaultAppPort = Number(process.env.DEFAULT_APP_PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  const envPort = Number(process.env.PORT);

  // In AI Studio dev containers, PORT is often set to NGINX_PORT (8080) while the app must listen on DEFAULT_APP_PORT (3000).
  if (process.env.NODE_ENV !== 'production') {
    if (Number.isFinite(defaultAppPort) && defaultAppPort > 0) return defaultAppPort;
    if (Number.isFinite(envPort) && envPort > 0 && envPort !== nginxPort) return envPort;
    return 3000;
  }

  if (Number.isFinite(envPort) && envPort > 0) return envPort;
  return 3000;
}

const PORT = resolvePort();
const HOST = readCliFlag('--host') || '0.0.0.0';
const SESSION_SECRET =
  (process.env.SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');

const CF_ACCOUNT_ID = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
const CF_D1_DB_ID = (process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();
const CF_API_TOKEN = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
const USE_CLOUDFLARE_D1 = Boolean(CF_ACCOUNT_ID && CF_D1_DB_ID && CF_API_TOKEN);

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'baobaoyang_store.json');

const revokedTokens = new Set<string>();

/* ==================== Password & Session Cryptography ==================== */

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signToken(user: AuthUser): string {
  const payload = { ...user, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): AuthUser | null {
  if (!token || revokedTokens.has(token)) return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  if (!timingSafeStringEqual(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as AuthUser & {
      exp?: number;
    };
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

/* ==================== In-Memory Sliding Window Rate Limiter ==================== */

interface RateBucket {
  attempts: number;
  windowStart: number;
  blockedUntil: number;
}

const rateLimitStore = new Map<string, RateBucket>();

function getClientIp(req: Request): string {
  const cfIp = String(req.headers['cf-connecting-ip'] || '').trim();
  if (cfIp) return cfIp;
  const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0]?.trim();
  return xff || req.socket.remoteAddress || 'unknown';
}

function checkRateLimitBlocked(keys: string[]): number {
  const now = Date.now();
  let maxWait = 0;
  for (const key of keys) {
    const b = rateLimitStore.get(key);
    if (b && b.blockedUntil > now) {
      maxWait = Math.max(maxWait, b.blockedUntil - now);
    }
  }
  return maxWait;
}

function recordRateLimitHit(
  keys: string[],
  maxAttempts: number,
  windowMs: number,
  blockMs: number,
): void {
  const now = Date.now();
  for (const key of keys) {
    const prev = rateLimitStore.get(key);
    let attempts = 1;
    let windowStart = now;
    let blockedUntil = 0;
    if (prev && now - prev.windowStart <= windowMs) {
      attempts = prev.attempts + 1;
      windowStart = prev.windowStart;
    }
    if (attempts >= maxAttempts) {
      blockedUntil = now + blockMs;
    }
    rateLimitStore.set(key, { attempts, windowStart, blockedUntil });
  }
}

function clearRateLimit(keys: string[]): void {
  for (const key of keys) {
    rateLimitStore.delete(key);
  }
}

function toPublicUser(u: StoredUser): AuthUser {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    role: u.role,
    plan: u.role === 'admin' ? 'pro' : u.plan,
    disabled: Boolean(u.disabled),
    boundVoucherCode: u.boundVoucherCode ?? null,
    proActivatedAt: u.proActivatedAt ?? null,
    createdAt: u.createdAt,
  };
}

function toAdminUser(u: StoredUser): AdminUserRecord {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    role: u.role,
    plan: u.role === 'admin' ? 'pro' : u.plan,
    disabled: Boolean(u.disabled),
    boundVoucherCode: u.boundVoucherCode ?? null,
    proActivatedAt: u.proActivatedAt ?? null,
    createdAt: u.createdAt,
  };
}

/* ==================== Storage Abstraction (Cloudflare D1 REST / Local File) ==================== */

async function d1Query<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
    CF_ACCOUNT_ID,
  )}/d1/database/${encodeURIComponent(CF_D1_DB_ID)}/query`;
  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${CF_API_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ sql, params }),
  });
  const json = (await resp.json()) as {
    success?: boolean;
    result?: Array<{ results?: T[] }>;
    errors?: Array<{ message?: string }>;
  };
  if (!resp.ok || !json.success) {
    throw new Error(json.errors?.[0]?.message || `Cloudflare D1 error (${resp.status})`);
  }
  return json.result?.[0]?.results || [];
}

let cachedStore: PersistedStore | null = null;

function createSeedStore(): PersistedStore {
  return {
    seedVersion: BUILTIN_QUESTION_SEED_VERSION,
    shopConfig: {
      ...createDefaultShopConfig(),
      printPurchase: { ...DEFAULT_PRINT_PURCHASE_CONFIG },
    },
    questions: sanitizeQuestionList(BUILTIN_QUESTIONS.map((q) => ({ ...q }))),
    users: [],
    vouchers: [],
    progressByUser: {},
  };
}

function loadLocalStore(): PersistedStore {
  if (cachedStore) return cachedStore;
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedStore>;
      const existingQuestions =
        Array.isArray(parsed.questions) && parsed.questions.length > 0
          ? [...parsed.questions]
          : BUILTIN_QUESTIONS.map((q) => ({ ...q }));

      const builtinMap = new Map(BUILTIN_QUESTIONS.map((q) => [q.question_id, q]));
      const existingMap = new Map(existingQuestions.map((q) => [q.question_id, q]));
      const needsSeedRefresh = parsed.seedVersion !== BUILTIN_QUESTION_SEED_VERSION;
      let mutated = needsSeedRefresh;

      let mergedQuestions: StructuredQuestion[];
      if (needsSeedRefresh) {
        // Refresh all built-in questions to latest copy/layout while preserving enabled flags & custom admin questions
        const refreshedBuiltins = BUILTIN_QUESTIONS.map((bq) => {
          const prev = existingMap.get(bq.question_id);
          return sanitizeStructuredQuestion({
            ...bq,
            enabled: prev ? prev.enabled : bq.enabled,
          });
        });
        const customQuestions = existingQuestions
          .filter((q) => !builtinMap.has(q.question_id))
          .map((q) => sanitizeStructuredQuestion(q));
        mergedQuestions = [...refreshedBuiltins, ...customQuestions];
      } else {
        // Incremental seed merge for any newly added built-in question IDs
        const nextList = existingQuestions.map((q) => sanitizeStructuredQuestion(q));
        for (const bq of BUILTIN_QUESTIONS) {
          if (!existingMap.has(bq.question_id)) {
            nextList.push(sanitizeStructuredQuestion({ ...bq }));
            mutated = true;
          }
        }
        if (mutated) {
          const orderMap = new Map(BUILTIN_QUESTIONS.map((q, idx) => [q.question_id, idx]));
          nextList.sort((a, b) => {
            const oa = orderMap.has(a.question_id) ? orderMap.get(a.question_id)! : 9999;
            const ob = orderMap.has(b.question_id) ? orderMap.get(b.question_id)! : 9999;
            if (oa !== ob) return oa - ob;
            return a.question_id.localeCompare(b.question_id);
          });
        }
        mergedQuestions = nextList;
      }

      cachedStore = {
        seedVersion: BUILTIN_QUESTION_SEED_VERSION,
        shopConfig: {
          ...(parsed.shopConfig || createDefaultShopConfig()),
          printPurchase: {
            ...DEFAULT_PRINT_PURCHASE_CONFIG,
            ...(parsed.shopConfig?.printPurchase || {}),
          },
        },
        questions: mergedQuestions,
        users: Array.isArray(parsed.users) ? parsed.users : [],
        vouchers: Array.isArray(parsed.vouchers) ? parsed.vouchers : [],
        progressByUser:
          parsed.progressByUser && typeof parsed.progressByUser === 'object'
            ? parsed.progressByUser
            : {},
      };
      if (mutated) {
        persistLocalStore(cachedStore);
      }
      return cachedStore;
    }
  } catch {
    // Fall back to fresh seed
  }
  cachedStore = createSeedStore();
  persistLocalStore(cachedStore);
  return cachedStore;
}

function persistLocalStore(store: PersistedStore): void {
  cachedStore = store;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
  } catch {
    // Ignore read-only filesystem edge cases
  }
}

let d1Bootstrapped = false;

async function ensureD1Ready(): Promise<void> {
  if (!USE_CLOUDFLARE_D1 || d1Bootstrapped) return;
  await d1Query(
    'CREATE TABLE IF NOT EXISTS app_kv (key TEXT PRIMARY KEY, value_json TEXT NOT NULL, updated_at INTEGER NOT NULL)',
  );
  await d1Query(
    'CREATE TABLE IF NOT EXISTS questions (question_id TEXT PRIMARY KEY, module_id TEXT NOT NULL, stage TEXT NOT NULL, difficulty TEXT NOT NULL, knowledge_id TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0, payload_json TEXT NOT NULL, updated_at INTEGER NOT NULL)',
  );
  await d1Query(
    'CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, display_name TEXT NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT "member", plan TEXT NOT NULL DEFAULT "free", disabled INTEGER NOT NULL DEFAULT 0, bound_voucher_code TEXT, pro_activated_at INTEGER, created_at INTEGER NOT NULL)',
  );
  await d1Query(
    'CREATE TABLE IF NOT EXISTS user_progress (user_id TEXT PRIMARY KEY, progress_json TEXT NOT NULL, updated_at INTEGER NOT NULL)',
  );
  await d1Query(
    'CREATE TABLE IF NOT EXISTS vouchers (code TEXT PRIMARY KEY, status TEXT NOT NULL DEFAULT "active", batch_note TEXT NOT NULL DEFAULT "", bound_user_id TEXT, bound_username TEXT, bound_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)',
  );
  const cols = await d1Query<{ name: string }>('PRAGMA table_info(users)');
  const colNames = new Set(cols.map((c) => c.name));
  if (!colNames.has('disabled')) {
    await d1Query('ALTER TABLE users ADD COLUMN disabled INTEGER NOT NULL DEFAULT 0');
  }
  if (!colNames.has('bound_voucher_code')) {
    await d1Query('ALTER TABLE users ADD COLUMN bound_voucher_code TEXT');
  }
  if (!colNames.has('pro_activated_at')) {
    await d1Query('ALTER TABLE users ADD COLUMN pro_activated_at INTEGER');
  }

  const shopRows = await d1Query<{ key: string }>('SELECT key FROM app_kv WHERE key = ?', [
    'shop_config',
  ]);
  if (shopRows.length === 0) {
    await d1Query('INSERT OR IGNORE INTO app_kv (key, value_json, updated_at) VALUES (?, ?, ?)', [
      'shop_config',
      JSON.stringify(createDefaultShopConfig()),
      Date.now(),
    ]);
  }

  const seedVerRows = await d1Query<{ value_json: string }>(
    'SELECT value_json FROM app_kv WHERE key = ?',
    ['question_seed_version'],
  );
  const storedSeedVer = seedVerRows[0] ? String(seedVerRows[0].value_json).replace(/^"|"$/g, '') : '';
  const needsSeedRefresh = storedSeedVer !== BUILTIN_QUESTION_SEED_VERSION;

  const existingQRows = await d1Query<{ question_id: string; enabled: number }>(
    'SELECT question_id, enabled FROM questions',
  );
  const existingQMap = new Map(existingQRows.map((r) => [r.question_id, r.enabled !== 0]));
  for (let i = 0; i < BUILTIN_QUESTIONS.length; i++) {
    const rawQ = BUILTIN_QUESTIONS[i];
    const exists = existingQMap.has(rawQ.question_id);
    if (exists && !needsSeedRefresh) continue;
    const preservedEnabled = exists ? existingQMap.get(rawQ.question_id)! : rawQ.enabled !== false;
    const q = sanitizeStructuredQuestion({ ...rawQ, enabled: preservedEnabled });
    await d1Query(
      'INSERT INTO questions (question_id, module_id, stage, difficulty, knowledge_id, enabled, sort_order, payload_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(question_id) DO UPDATE SET module_id = excluded.module_id, stage = excluded.stage, difficulty = excluded.difficulty, knowledge_id = excluded.knowledge_id, sort_order = excluded.sort_order, payload_json = excluded.payload_json, updated_at = excluded.updated_at',
      [
        q.question_id,
        q.module_id,
        q.stage,
        q.difficulty,
        q.knowledge_id,
        q.enabled ? 1 : 0,
        i,
        JSON.stringify(q),
        Date.now(),
      ],
    );
  }
  if (needsSeedRefresh) {
    await d1Query(
      'INSERT INTO app_kv (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at',
      ['question_seed_version', JSON.stringify(BUILTIN_QUESTION_SEED_VERSION), Date.now()],
    );
  }
  d1Bootstrapped = true;
}

async function getShopConfig(): Promise<ShopConfig> {
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    const rows = await d1Query<{ value_json: string }>(
      'SELECT value_json FROM app_kv WHERE key = ?',
      ['shop_config'],
    );
    const base = rows[0]
      ? (JSON.parse(rows[0].value_json) as ShopConfig)
      : createDefaultShopConfig();
    return {
      ...base,
      printPurchase: {
        ...DEFAULT_PRINT_PURCHASE_CONFIG,
        ...(base.printPurchase || {}),
      },
    };
  }
  const base = loadLocalStore().shopConfig;
  return {
    ...base,
    printPurchase: {
      ...DEFAULT_PRINT_PURCHASE_CONFIG,
      ...(base.printPurchase || {}),
    },
  };
}

async function setShopConfig(config: ShopConfig): Promise<ShopConfig> {
  const saved: ShopConfig = { ...config, updatedAt: Date.now() };
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    await d1Query(
      'INSERT INTO app_kv (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at',
      ['shop_config', JSON.stringify(saved), saved.updatedAt],
    );
    return saved;
  }
  const store = loadLocalStore();
  store.shopConfig = saved;
  persistLocalStore(store);
  return saved;
}

async function listAllQuestions(): Promise<StructuredQuestion[]> {
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    const rows = await d1Query<{ payload_json: string }>(
      'SELECT payload_json FROM questions ORDER BY sort_order ASC, updated_at DESC',
    );
    return sanitizeQuestionList(rows.map((r) => JSON.parse(r.payload_json) as StructuredQuestion));
  }
  return sanitizeQuestionList(loadLocalStore().questions);
}

async function upsertQuestion(q: StructuredQuestion): Promise<StructuredQuestion[]> {
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    await d1Query(
      'INSERT INTO questions (question_id, module_id, stage, difficulty, knowledge_id, enabled, sort_order, payload_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(question_id) DO UPDATE SET module_id = excluded.module_id, stage = excluded.stage, difficulty = excluded.difficulty, knowledge_id = excluded.knowledge_id, enabled = excluded.enabled, payload_json = excluded.payload_json, updated_at = excluded.updated_at',
      [
        q.question_id,
        q.module_id,
        q.stage,
        q.difficulty,
        q.knowledge_id,
        q.enabled ? 1 : 0,
        999,
        JSON.stringify(q),
        Date.now(),
      ],
    );
    return listAllQuestions();
  }
  const store = loadLocalStore();
  const idx = store.questions.findIndex((item) => item.question_id === q.question_id);
  if (idx >= 0) {
    store.questions[idx] = q;
  } else {
    store.questions.push(q);
  }
  persistLocalStore(store);
  return store.questions;
}

async function toggleQuestion(questionId: string, enabled: boolean): Promise<StructuredQuestion[] | null> {
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    const rows = await d1Query<{ payload_json: string }>(
      'SELECT payload_json FROM questions WHERE question_id = ?',
      [questionId],
    );
    if (!rows[0]) return null;
    const parsed = JSON.parse(rows[0].payload_json) as StructuredQuestion;
    parsed.enabled = enabled;
    await d1Query(
      'UPDATE questions SET enabled = ?, payload_json = ?, updated_at = ? WHERE question_id = ?',
      [enabled ? 1 : 0, JSON.stringify(parsed), Date.now(), questionId],
    );
    return listAllQuestions();
  }
  const store = loadLocalStore();
  const target = store.questions.find((q) => q.question_id === questionId);
  if (!target) return null;
  target.enabled = enabled;
  persistLocalStore(store);
  return store.questions;
}

async function deleteQuestion(questionId: string): Promise<StructuredQuestion[]> {
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    await d1Query('DELETE FROM questions WHERE question_id = ?', [questionId]);
    return listAllQuestions();
  }
  const store = loadLocalStore();
  store.questions = store.questions.filter((q) => q.question_id !== questionId);
  persistLocalStore(store);
  return store.questions;
}

async function importQuestions(
  items: StructuredQuestion[],
  mode: 'merge' | 'replace',
): Promise<StructuredQuestion[]> {
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    if (mode === 'replace') {
      await d1Query('DELETE FROM questions');
    }
    for (let i = 0; i < items.length; i++) {
      const q = items[i];
      await d1Query(
        'INSERT INTO questions (question_id, module_id, stage, difficulty, knowledge_id, enabled, sort_order, payload_json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(question_id) DO UPDATE SET module_id = excluded.module_id, stage = excluded.stage, difficulty = excluded.difficulty, knowledge_id = excluded.knowledge_id, enabled = excluded.enabled, payload_json = excluded.payload_json, updated_at = excluded.updated_at',
        [
          q.question_id,
          q.module_id,
          q.stage,
          q.difficulty,
          q.knowledge_id,
          q.enabled ? 1 : 0,
          i,
          JSON.stringify(q),
          Date.now(),
        ],
      );
    }
    return listAllQuestions();
  }
  const store = loadLocalStore();
  if (mode === 'replace') {
    store.questions = [...items];
  } else {
    const map = new Map(store.questions.map((q) => [q.question_id, q]));
    for (const q of items) map.set(q.question_id, q);
    store.questions = Array.from(map.values());
  }
  persistLocalStore(store);
  return store.questions;
}

async function hasStoredAdmin(): Promise<boolean> {
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    const rows = await d1Query<{ id: string }>('SELECT id FROM users WHERE role = ? LIMIT 1', [
      'admin',
    ]);
    return rows.length > 0;
  }
  return loadLocalStore().users.some((u) => u.role === 'admin');
}

async function findUserByUsername(username: string): Promise<StoredUser | null> {
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    const rows = await d1Query<{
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
    }>('SELECT * FROM users WHERE username = ? LIMIT 1', [username]);
    const r = rows[0];
    if (!r) return null;
    return {
      id: r.id,
      username: r.username,
      displayName: r.display_name,
      passwordHash: r.password_hash,
      role: r.role,
      plan: r.plan,
      disabled: Boolean(r.disabled),
      boundVoucherCode: r.bound_voucher_code ?? null,
      proActivatedAt: r.pro_activated_at ?? null,
      createdAt: r.created_at,
    };
  }
  return loadLocalStore().users.find((u) => u.username === username) || null;
}

async function findUserById(userId: string): Promise<StoredUser | null> {
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    const rows = await d1Query<{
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
    }>('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);
    const r = rows[0];
    if (!r) return null;
    return {
      id: r.id,
      username: r.username,
      displayName: r.display_name,
      passwordHash: r.password_hash,
      role: r.role,
      plan: r.plan,
      disabled: Boolean(r.disabled),
      boundVoucherCode: r.bound_voucher_code ?? null,
      proActivatedAt: r.pro_activated_at ?? null,
      createdAt: r.created_at,
    };
  }
  return loadLocalStore().users.find((u) => u.id === userId) || null;
}

async function listAllUsers(): Promise<AdminUserRecord[]> {
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    const rows = await d1Query<{
      id: string;
      username: string;
      display_name: string;
      role: 'member' | 'admin';
      plan: 'free' | 'pro';
      disabled?: number;
      bound_voucher_code?: string | null;
      pro_activated_at?: number | null;
      created_at: number;
    }>('SELECT id, username, display_name, role, plan, disabled, bound_voucher_code, pro_activated_at, created_at FROM users ORDER BY created_at DESC');
    return rows.map((r) => ({
      id: r.id,
      username: r.username,
      displayName: r.display_name,
      role: r.role,
      plan: r.role === 'admin' ? 'pro' : r.plan,
      disabled: Boolean(r.disabled),
      boundVoucherCode: r.bound_voucher_code ?? null,
      proActivatedAt: r.pro_activated_at ?? null,
      createdAt: r.created_at,
    }));
  }
  return [...loadLocalStore().users]
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(toAdminUser);
}

async function createUser(user: StoredUser): Promise<void> {
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    await d1Query(
      'INSERT INTO users (id, username, display_name, password_hash, role, plan, disabled, bound_voucher_code, pro_activated_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        user.id,
        user.username,
        user.displayName,
        user.passwordHash,
        user.role,
        user.plan,
        user.disabled ? 1 : 0,
        user.boundVoucherCode ?? null,
        user.proActivatedAt ?? null,
        user.createdAt,
      ],
    );
    return;
  }
  const store = loadLocalStore();
  store.users.push(user);
  persistLocalStore(store);
}

async function updateOwnDisplayNameInStore(
  userId: string,
  displayName: string,
): Promise<StoredUser | null> {
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    await d1Query('UPDATE users SET display_name = ? WHERE id = ?', [displayName, userId]);
    return findUserById(userId);
  }
  const store = loadLocalStore();
  const target = store.users.find((u) => u.id === userId);
  if (!target) return null;
  target.displayName = displayName;
  persistLocalStore(store);
  return target;
}

async function updateOwnPasswordHashInStore(
  userId: string,
  passwordHash: string,
): Promise<boolean> {
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    await d1Query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, userId]);
    return true;
  }
  const store = loadLocalStore();
  const target = store.users.find((u) => u.id === userId);
  if (!target) return false;
  target.passwordHash = passwordHash;
  persistLocalStore(store);
  return true;
}

async function listAllVouchers(): Promise<VoucherRecord[]> {
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    const rows = await d1Query<{
      code: string;
      status: VoucherStatus;
      batch_note: string;
      bound_user_id: string | null;
      bound_username: string | null;
      bound_at: number | null;
      created_at: number;
      updated_at: number;
    }>('SELECT * FROM vouchers ORDER BY created_at DESC, code ASC');
    return rows.map((r) => ({
      code: r.code,
      status: r.status,
      batchNote: r.batch_note || '',
      boundUserId: r.bound_user_id ?? null,
      boundUsername: r.bound_username ?? null,
      boundAt: r.bound_at ?? null,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }
  return [...loadLocalStore().vouchers].sort(
    (a, b) => b.createdAt - a.createdAt || a.code.localeCompare(b.code),
  );
}

async function generateVouchersBatch(
  count: number,
  batchNote: string,
): Promise<{ created: VoucherRecord[]; vouchers: VoucherRecord[] }> {
  const existing = await listAllVouchers();
  const existingSet = new Set(existing.map((v) => v.code));
  const now = Date.now();
  const created: VoucherRecord[] = [];
  let guard = 0;
  while (created.length < count && guard < count * 10) {
    guard++;
    const code = generateSecureVoucherCode((n) => new Uint8Array(crypto.randomBytes(n)));
    if (existingSet.has(code)) continue;
    existingSet.add(code);
    created.push({
      code,
      status: 'active',
      batchNote,
      boundUserId: null,
      boundUsername: null,
      boundAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    for (const v of created) {
      await d1Query(
        'INSERT INTO vouchers (code, status, batch_note, bound_user_id, bound_username, bound_at, created_at, updated_at) VALUES (?, ?, ?, NULL, NULL, NULL, ?, ?)',
        [v.code, v.status, v.batchNote, v.createdAt, v.updatedAt],
      );
    }
    return { created, vouchers: await listAllVouchers() };
  }

  const store = loadLocalStore();
  store.vouchers.push(...created);
  persistLocalStore(store);
  return { created, vouchers: await listAllVouchers() };
}

async function redeemVoucherForUser(
  userId: string,
  username: string,
  code: string,
): Promise<{ ok: true; user: AuthUser } | { ok: false }> {
  const now = Date.now();
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    const rows = await d1Query<{ code: string; status: VoucherStatus }>(
      'SELECT code, status FROM vouchers WHERE code = ? LIMIT 1',
      [code],
    );
    if (!rows[0] || rows[0].status !== 'active') return { ok: false };
    await d1Query(
      'UPDATE vouchers SET status = ?, bound_user_id = ?, bound_username = ?, bound_at = ?, updated_at = ? WHERE code = ? AND status = ?',
      ['used', userId, username, now, now, code, 'active'],
    );
    await d1Query(
      'UPDATE users SET plan = ?, bound_voucher_code = ?, pro_activated_at = ? WHERE id = ?',
      ['pro', code, now, userId],
    );
    const updated = await findUserById(userId);
    if (!updated) return { ok: false };
    return { ok: true, user: toPublicUser(updated) };
  }

  const store = loadLocalStore();
  const voucher = store.vouchers.find((v) => v.code === code && v.status === 'active');
  const user = store.users.find((u) => u.id === userId);
  if (!voucher || !user) return { ok: false };

  voucher.status = 'used';
  voucher.boundUserId = user.id;
  voucher.boundUsername = user.username;
  voucher.boundAt = now;
  voucher.updatedAt = now;

  user.plan = 'pro';
  user.boundVoucherCode = code;
  user.proActivatedAt = now;

  persistLocalStore(store);
  return { ok: true, user: toPublicUser(user) };
}

async function setVoucherStatus(
  code: string,
  status: Extract<VoucherStatus, 'active' | 'revoked'>,
): Promise<VoucherRecord[] | null> {
  const now = Date.now();
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    const rows = await d1Query<{ status: VoucherStatus; bound_user_id: string | null }>(
      'SELECT status, bound_user_id FROM vouchers WHERE code = ? LIMIT 1',
      [code],
    );
    const existing = rows[0];
    if (!existing) return null;
    if (status === 'revoked') {
      await d1Query('UPDATE vouchers SET status = ?, updated_at = ? WHERE code = ?', [
        'revoked',
        now,
        code,
      ]);
      if (existing.bound_user_id) {
        await d1Query(
          'UPDATE users SET plan = ?, bound_voucher_code = NULL, pro_activated_at = NULL WHERE id = ? AND role != ? AND bound_voucher_code = ?',
          ['free', existing.bound_user_id, 'admin', code],
        );
      }
    } else {
      if (existing.bound_user_id && existing.status === 'used') {
        await d1Query(
          'UPDATE users SET plan = ?, bound_voucher_code = NULL, pro_activated_at = NULL WHERE id = ? AND role != ? AND bound_voucher_code = ?',
          ['free', existing.bound_user_id, 'admin', code],
        );
      }
      await d1Query(
        'UPDATE vouchers SET status = ?, bound_user_id = NULL, bound_username = NULL, bound_at = NULL, updated_at = ? WHERE code = ?',
        ['active', now, code],
      );
    }
    return listAllVouchers();
  }

  const store = loadLocalStore();
  const voucher = store.vouchers.find((v) => v.code === code);
  if (!voucher) return null;
  if (status === 'revoked') {
    voucher.status = 'revoked';
    voucher.updatedAt = now;
    if (voucher.boundUserId) {
      const u = store.users.find((x) => x.id === voucher.boundUserId);
      if (u && u.role !== 'admin' && u.boundVoucherCode === code) {
        u.plan = 'free';
        u.boundVoucherCode = null;
        u.proActivatedAt = null;
      }
    }
  } else {
    if (voucher.boundUserId && voucher.status === 'used') {
      const u = store.users.find((x) => x.id === voucher.boundUserId);
      if (u && u.role !== 'admin' && u.boundVoucherCode === code) {
        u.plan = 'free';
        u.boundVoucherCode = null;
        u.proActivatedAt = null;
      }
    }
    voucher.status = 'active';
    voucher.boundUserId = null;
    voucher.boundUsername = null;
    voucher.boundAt = null;
    voucher.updatedAt = now;
  }
  persistLocalStore(store);
  return listAllVouchers();
}

async function adminUpdateUser(
  userId: string,
  updates: { displayName?: string; disabled?: boolean },
): Promise<AdminUserRecord[] | null> {
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    const existing = await findUserById(userId);
    if (!existing) return null;
    const nextDisplay =
      typeof updates.displayName === 'string' && updates.displayName.trim()
        ? updates.displayName.trim().slice(0, 32)
        : existing.displayName;
    const nextDisabled =
      typeof updates.disabled === 'boolean' ? (updates.disabled ? 1 : 0) : existing.disabled ? 1 : 0;
    await d1Query('UPDATE users SET display_name = ?, disabled = ? WHERE id = ?', [
      nextDisplay,
      nextDisabled,
      userId,
    ]);
    return listAllUsers();
  }

  const store = loadLocalStore();
  const target = store.users.find((u) => u.id === userId);
  if (!target) return null;
  if (typeof updates.displayName === 'string' && updates.displayName.trim()) {
    target.displayName = updates.displayName.trim().slice(0, 32);
  }
  if (typeof updates.disabled === 'boolean') {
    target.disabled = updates.disabled;
  }
  persistLocalStore(store);
  return listAllUsers();
}

async function adminBindVoucher(
  userId: string,
  code: string,
): Promise<{ users: AdminUserRecord[]; vouchers: VoucherRecord[] } | { error: string }> {
  const now = Date.now();
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    const targetUser = await findUserById(userId);
    if (!targetUser) return { error: '目标用户不存在' };
    const rows = await d1Query<{ status: VoucherStatus }>(
      'SELECT status FROM vouchers WHERE code = ? LIMIT 1',
      [code],
    );
    if (!rows[0] || rows[0].status !== 'active') {
      return { error: '该兑换码不存在、已被使用或已作废，请先确保其处于可用状态' };
    }
    if (targetUser.boundVoucherCode && targetUser.boundVoucherCode !== code) {
      await d1Query('UPDATE vouchers SET status = ?, updated_at = ? WHERE code = ?', [
        'revoked',
        now,
        targetUser.boundVoucherCode,
      ]);
    }
    await d1Query(
      'UPDATE vouchers SET status = ?, bound_user_id = ?, bound_username = ?, bound_at = ?, updated_at = ? WHERE code = ?',
      ['used', targetUser.id, targetUser.username, now, now, code],
    );
    await d1Query(
      'UPDATE users SET plan = ?, bound_voucher_code = ?, pro_activated_at = ? WHERE id = ?',
      ['pro', code, now, targetUser.id],
    );
    return { users: await listAllUsers(), vouchers: await listAllVouchers() };
  }

  const store = loadLocalStore();
  const targetUser = store.users.find((u) => u.id === userId);
  if (!targetUser) return { error: '目标用户不存在' };
  const voucher = store.vouchers.find((v) => v.code === code && v.status === 'active');
  if (!voucher) {
    return { error: '该兑换码不存在、已被使用或已作废，请先确保其处于可用状态' };
  }
  if (targetUser.boundVoucherCode && targetUser.boundVoucherCode !== code) {
    const prevVoucher = store.vouchers.find((v) => v.code === targetUser.boundVoucherCode);
    if (prevVoucher) {
      prevVoucher.status = 'revoked';
      prevVoucher.updatedAt = now;
    }
  }
  voucher.status = 'used';
  voucher.boundUserId = targetUser.id;
  voucher.boundUsername = targetUser.username;
  voucher.boundAt = now;
  voucher.updatedAt = now;
  targetUser.plan = 'pro';
  targetUser.boundVoucherCode = code;
  targetUser.proActivatedAt = now;
  persistLocalStore(store);
  return { users: await listAllUsers(), vouchers: await listAllVouchers() };
}

async function adminUnbindVoucher(
  userId: string,
  revokeCode: boolean,
): Promise<{ users: AdminUserRecord[]; vouchers: VoucherRecord[] } | { error: string }> {
  const now = Date.now();
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    const targetUser = await findUserById(userId);
    if (!targetUser) return { error: '目标用户不存在' };
    const oldCode = targetUser.boundVoucherCode;
    await d1Query(
      'UPDATE users SET plan = ?, bound_voucher_code = NULL, pro_activated_at = NULL WHERE id = ?',
      [targetUser.role === 'admin' ? 'pro' : 'free', targetUser.id],
    );
    if (oldCode) {
      if (revokeCode) {
        await d1Query('UPDATE vouchers SET status = ?, updated_at = ? WHERE code = ?', [
          'revoked',
          now,
          oldCode,
        ]);
      } else {
        await d1Query(
          'UPDATE vouchers SET status = ?, bound_user_id = NULL, bound_username = NULL, bound_at = NULL, updated_at = ? WHERE code = ?',
          ['active', now, oldCode],
        );
      }
    }
    return { users: await listAllUsers(), vouchers: await listAllVouchers() };
  }

  const store = loadLocalStore();
  const targetUser = store.users.find((u) => u.id === userId);
  if (!targetUser) return { error: '目标用户不存在' };
  const oldCode = targetUser.boundVoucherCode;
  targetUser.plan = targetUser.role === 'admin' ? 'pro' : 'free';
  targetUser.boundVoucherCode = null;
  targetUser.proActivatedAt = null;
  if (oldCode) {
    const v = store.vouchers.find((item) => item.code === oldCode);
    if (v) {
      if (revokeCode) {
        v.status = 'revoked';
      } else {
        v.status = 'active';
        v.boundUserId = null;
        v.boundUsername = null;
        v.boundAt = null;
      }
      v.updatedAt = now;
    }
  }
  persistLocalStore(store);
  return { users: await listAllUsers(), vouchers: await listAllVouchers() };
}

async function getUserProgress(userId: string): Promise<LocalAppProgress | null> {
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    const rows = await d1Query<{ progress_json: string }>(
      'SELECT progress_json FROM user_progress WHERE user_id = ?',
      [userId],
    );
    return rows[0] ? (JSON.parse(rows[0].progress_json) as LocalAppProgress) : null;
  }
  return loadLocalStore().progressByUser[userId] || null;
}

async function setUserProgress(userId: string, progress: LocalAppProgress): Promise<void> {
  if (USE_CLOUDFLARE_D1) {
    await ensureD1Ready();
    await d1Query(
      'INSERT INTO user_progress (user_id, progress_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET progress_json = excluded.progress_json, updated_at = excluded.updated_at',
      [userId, JSON.stringify(progress), Date.now()],
    );
    return;
  }
  const store = loadLocalStore();
  store.progressByUser[userId] = progress;
  persistLocalStore(store);
}

/* ==================== Express App & Routes ==================== */

interface AuthedRequest extends Request {
  authUser?: AuthUser;
  authToken?: string;
  authDisabledError?: string;
}

async function extractAuth(req: AuthedRequest, _res: Response, next: NextFunction): Promise<void> {
  try {
    const header = req.headers.authorization || '';
    if (header.startsWith('Bearer ')) {
      const token = header.slice(7).trim();
      const tokenUser = verifyToken(token);
      if (tokenUser) {
        if (tokenUser.id === 'env_admin') {
          req.authUser = tokenUser;
          req.authToken = token;
        } else {
          const fresh = await findUserById(tokenUser.id);
          if (fresh && fresh.disabled) {
            req.authDisabledError = '该账号已被管理员禁用，无法继续使用';
          } else if (fresh) {
            req.authUser = toPublicUser(fresh);
            req.authToken = token;
          }
        }
      }
    }
  } catch {
    // Ignore auth extraction error and treat as unauthenticated
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (req.authDisabledError) {
    res.status(403).json({ error: req.authDisabledError });
    return;
  }
  if (!req.authUser) {
    res.status(401).json({ error: '请先登录账号' });
    return;
  }
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (req.authDisabledError) {
    res.status(403).json({ error: req.authDisabledError });
    return;
  }
  if (!req.authUser || req.authUser.role !== 'admin') {
    res.status(403).json({ error: '仅管理员可执行此操作' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', extractAuth);

  const envPasscodeActive = () => Boolean((process.env.ADMIN_PASSCODE || '').trim());
  const storageBackend: 'cloudflare_d1' | 'local_server' = USE_CLOUDFLARE_D1
    ? 'cloudflare_d1'
    : 'local_server';

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, storageBackend });
  });

  app.get('/api/bootstrap', async (_req, res) => {
    try {
      const [shopConfig, allQuestions, storedAdmin] = await Promise.all([
        getShopConfig(),
        listAllQuestions(),
        hasStoredAdmin(),
      ]);
      res.json({
        shopConfig,
        questions: allQuestions.filter((q) => q.enabled !== false),
        adminInitialized: envPasscodeActive() || storedAdmin,
        storageBackend,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : '加载配置失败' });
    }
  });

  app.get('/api/auth/status', async (_req, res) => {
    try {
      const storedAdmin = await hasStoredAdmin();
      res.json({
        adminInitialized: envPasscodeActive() || storedAdmin,
        envPasscodeActive: envPasscodeActive(),
        storageBackend,
      });
    } catch {
      res.status(500).json({ error: '获取账号状态失败' });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.authUser });
  });

  app.patch('/api/auth/profile', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const current = req.authUser!;
      if (current.id === 'env_admin') {
        res.status(400).json({ error: '环境变量配置的管理员账号暂不支持在线修改昵称' });
        return;
      }
      const displayName = String(req.body?.displayName || '').trim().slice(0, 32);
      if (!displayName) {
        res.status(400).json({ error: '显示昵称不能为空' });
        return;
      }
      const updated = await updateOwnDisplayNameInStore(current.id, displayName);
      if (!updated) {
        res.status(404).json({ error: '账号不存在' });
        return;
      }
      const user = toPublicUser(updated);
      res.json({ user, token: signToken(user) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : '修改昵称失败' });
    }
  });

  app.post('/api/auth/change-password', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const current = req.authUser!;
      if (current.id === 'env_admin') {
        res.status(400).json({ error: '环境变量配置的管理员账号请在部署配置中修改密码' });
        return;
      }
      const ip = getClientIp(req);
      const rlKeys = [`chgpwd:user:${current.id}`, `chgpwd:ip:${ip}`];
      const waitMs = checkRateLimitBlocked(rlKeys);
      if (waitMs > 0) {
        const mins = Math.max(1, Math.ceil(waitMs / 60000));
        res.status(429).json({ error: `密码验证失败次数过多，请 ${mins} 分钟后再试` });
        return;
      }

      const currentPassword = String(req.body?.currentPassword || '');
      const newPassword = String(req.body?.newPassword || '');
      if (!currentPassword || !newPassword) {
        res.status(400).json({ error: '请输入当前密码和新密码' });
        return;
      }
      if (newPassword.length < 6 || newPassword.length > 128) {
        res.status(400).json({ error: '新密码长度需在 6–128 位之间' });
        return;
      }
      if (newPassword === currentPassword) {
        res.status(400).json({ error: '新密码不能与当前密码相同' });
        return;
      }

      const stored = await findUserById(current.id);
      if (!stored) {
        res.status(404).json({ error: '账号不存在' });
        return;
      }
      if (!verifyPassword(currentPassword, stored.passwordHash)) {
        recordRateLimitHit(rlKeys, 5, 15 * 60_000, 15 * 60_000);
        res.status(400).json({ error: '当前密码不正确，请重新输入' });
        return;
      }

      clearRateLimit(rlKeys);
      const nextHash = hashPassword(newPassword);
      await updateOwnPasswordHashInStore(current.id, nextHash);
      const freshUser = toPublicUser(stored);
      res.json({ ok: true, user: freshUser, token: signToken(freshUser) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : '修改密码失败' });
    }
  });

  app.post('/api/auth/setup-admin', async (req, res) => {
    try {
      const alreadyInitialized = envPasscodeActive() || (await hasStoredAdmin());
      if (alreadyInitialized) {
        res.status(409).json({ error: '管理员账号已初始化，请直接登录' });
        return;
      }
      const userCheck = validateUsername(String(req.body?.username || ''));
      if (!userCheck.ok) {
        res.status(400).json({ error: userCheck.error });
        return;
      }
      const displayName = String(req.body?.displayName || '管理员').trim().slice(0, 32) || '管理员';
      const password = String(req.body?.password || '');
      if (password.length < 6) {
        res.status(400).json({ error: '密码至少需要 6 位字符' });
        return;
      }
      const existing = await findUserByUsername(userCheck.normalized);
      if (existing) {
        res.status(409).json({ error: '该用户名已被占用' });
        return;
      }
      const now = Date.now();
      const stored: StoredUser = {
        id: `adm_${crypto.randomUUID()}`,
        username: userCheck.normalized,
        displayName,
        passwordHash: hashPassword(password),
        role: 'admin',
        plan: 'pro',
        disabled: false,
        boundVoucherCode: null,
        proActivatedAt: now,
        createdAt: now,
      };
      await createUser(stored);
      const user = toPublicUser(stored);
      res.status(201).json({ token: signToken(user), user });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : '初始化管理员失败' });
    }
  });

  app.post('/api/auth/register', async (req, res) => {
    try {
      const ip = getClientIp(req);
      const rlKeys = [`register:ip:${ip}`];
      const waitMs = checkRateLimitBlocked(rlKeys);
      if (waitMs > 0) {
        const mins = Math.max(1, Math.ceil(waitMs / 60000));
        res.status(429).json({ error: `注册请求过于频繁，请 ${mins} 分钟后再试` });
        return;
      }

      const userCheck = validateUsername(String(req.body?.username || ''));
      if (!userCheck.ok) {
        res.status(400).json({ error: userCheck.error });
        return;
      }
      const displayName =
        String(req.body?.displayName || '').trim().slice(0, 32) || userCheck.normalized;
      const password = String(req.body?.password || '');
      if (password.length < 6) {
        res.status(400).json({ error: '密码至少需要 6 位字符' });
        return;
      }
      const presetUser = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
      if (userCheck.normalized === presetUser) {
        res.status(409).json({ error: '该用户名不可使用，请更换其他用户名' });
        return;
      }
      const existing = await findUserByUsername(userCheck.normalized);
      if (existing) {
        res.status(409).json({ error: '该用户名已被注册，请更换或直接登录' });
        return;
      }

      recordRateLimitHit(rlKeys, 8, 15 * 60_000, 15 * 60_000);
      const stored: StoredUser = {
        id: `usr_${crypto.randomUUID()}`,
        username: userCheck.normalized,
        displayName,
        passwordHash: hashPassword(password),
        role: 'member',
        plan: 'free',
        disabled: false,
        boundVoucherCode: null,
        proActivatedAt: null,
        createdAt: Date.now(),
      };
      await createUser(stored);
      const user = toPublicUser(stored);
      res.status(201).json({ token: signToken(user), user });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : '注册失败' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const username = String(req.body?.username || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      if (!username || !password) {
        res.status(400).json({ error: '请输入账号和密码' });
        return;
      }

      const ip = getClientIp(req);
      const rlKeys = [`login:ip:${ip}`, `login:user:${username}`];
      const waitMs = checkRateLimitBlocked(rlKeys);
      if (waitMs > 0) {
        const mins = Math.max(1, Math.ceil(waitMs / 60000));
        res.status(429).json({ error: `尝试次数过多，请 ${mins} 分钟后再试` });
        return;
      }

      const presetPass = (process.env.ADMIN_PASSCODE || '').trim();
      const presetUser = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
      if (presetPass && username === presetUser) {
        if (!timingSafeStringEqual(password, presetPass)) {
          recordRateLimitHit(rlKeys, 8, 15 * 60_000, 15 * 60_000);
          res.status(401).json({ error: '账号或密码不正确' });
          return;
        }
        clearRateLimit(rlKeys);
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
        res.json({ token: signToken(user), user });
        return;
      }

      const found = await findUserByUsername(username);
      if (!found || !verifyPassword(password, found.passwordHash)) {
        recordRateLimitHit(rlKeys, 8, 15 * 60_000, 15 * 60_000);
        res.status(401).json({ error: '账号或密码不正确' });
        return;
      }
      if (found.disabled) {
        res.status(403).json({ error: '该账号已被管理员禁用，请联系客服处理' });
        return;
      }
      clearRateLimit(rlKeys);
      const user = toPublicUser(found);
      res.json({ token: signToken(user), user });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : '登录失败' });
    }
  });

  app.post('/api/auth/logout', (req: AuthedRequest, res) => {
    if (req.authToken) revokedTokens.add(req.authToken);
    res.json({ ok: true });
  });

  app.post('/api/vouchers/redeem', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const current = req.authUser!;
      if (current.role === 'admin' || current.plan === 'pro') {
        res.status(400).json({ error: '您的账号已拥有终身打印权益，无需重复兑换' });
        return;
      }
      const ip = getClientIp(req);
      const rlKeys = [`redeem:user:${current.id}`, `redeem:ip:${ip}`];
      const waitMs = checkRateLimitBlocked(rlKeys);
      if (waitMs > 0) {
        const mins = Math.max(1, Math.ceil(waitMs / 60000));
        res.status(429).json({ error: `兑换失败次数过多，为了保障安全请 ${mins} 分钟后再试` });
        return;
      }
      const code = normalizeVoucherCode(String(req.body?.code || ''));
      if (!isValidVoucherCodeFormat(code)) {
        recordRateLimitHit(rlKeys, 5, 15 * 60_000, 15 * 60_000);
        res.status(400).json({ error: '兑换码无效、已被使用或已作废，请核对后重试' });
        return;
      }
      const result = await redeemVoucherForUser(current.id, current.username, code);
      if (!result.ok) {
        recordRateLimitHit(rlKeys, 5, 15 * 60_000, 15 * 60_000);
        res.status(400).json({ error: '兑换码无效、已被使用或已作废，请核对后重试' });
        return;
      }
      clearRateLimit(rlKeys);
      res.json({ user: result.user, token: signToken(result.user), voucherCode: code });
    } catch {
      res.status(500).json({ error: '兑换失败，请稍后重试' });
    }
  });

  app.get('/api/progress', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const progress = await getUserProgress(req.authUser!.id);
      res.json({ progress });
    } catch {
      res.status(500).json({ error: '读取云端进度失败' });
    }
  });

  app.put('/api/progress', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const progress = req.body?.progress as LocalAppProgress | undefined;
      if (!progress || typeof progress !== 'object') {
        res.status(400).json({ error: '无效的进度数据' });
        return;
      }
      await setUserProgress(req.authUser!.id, progress);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: '同步云端进度失败' });
    }
  });

  /* ==================== Admin Routes ==================== */

  app.put('/api/admin/shop-config', requireAdmin, async (req, res) => {
    try {
      const incoming = req.body?.shopConfig as ShopConfig | undefined;
      if (!incoming || !Array.isArray(incoming.kits) || incoming.kits.length === 0) {
        res.status(400).json({ error: '无效的套装配置数据' });
        return;
      }
      const sanitizedKits = incoming.kits.map((kit) => {
        const cleanLinks = (kit.storeLinks || []).map((link) => {
          const safeUrl = sanitizeHttpUrl(link.url);
          if (!safeUrl) {
            throw new Error(`平台链接必须为有效的 http/https 地址：${link.label || link.url}`);
          }
          return {
            platform: link.platform || 'custom',
            label: String(link.label || '官方店铺').trim(),
            url: safeUrl,
            copyCode: String(link.copyCode || '').trim(),
          };
        });
        return {
          ...kit,
          name: String(kit.name || '').trim() || kit.id,
          shortName: String(kit.shortName || kit.name || '').trim(),
          ageRange: String(kit.ageRange || '').trim(),
          priceText: String(kit.priceText || '').trim(),
          tagline: String(kit.tagline || '').trim(),
          highlights: String(kit.highlights || '').trim(),
          consumerSummary: String(kit.consumerSummary || '').trim(),
          boxSpec: String(kit.boxSpec || '').trim(),
          milestones: Array.isArray(kit.milestones)
            ? kit.milestones.map((m) => String(m || '').trim()).filter(Boolean)
            : [],
          storeLinks: cleanLinks,
        };
      });
      const existing = await getShopConfig();
      const saved = await setShopConfig({
        enabled: Boolean(incoming.enabled),
        drawerTitle: String(incoming.drawerTitle || '抱抱羊实木套装选购').trim(),
        comparisonTip: String(incoming.comparisonTip || '').trim(),
        kits: sanitizedKits,
        printPurchase: incoming.printPurchase || existing.printPurchase,
        updatedAt: Date.now(),
      });
      res.json({ shopConfig: saved });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : '保存套装配置失败' });
    }
  });

  app.put('/api/admin/print-purchase-config', requireAdmin, async (req, res) => {
    try {
      const incoming = (req.body?.printPurchase || {}) as Partial<PrintPurchaseConfig>;
      const rawUrl = String(incoming.url || '').trim();
      let safeUrl = '';
      if (rawUrl) {
        const checked = sanitizeHttpUrl(rawUrl);
        if (!checked) {
          res.status(400).json({ error: '购买链接必须为有效的 http:// 或 https:// 网址' });
          return;
        }
        safeUrl = checked;
      }
      const existing = await getShopConfig();
      const saved = await setShopConfig({
        ...existing,
        printPurchase: {
          url: safeUrl,
          buttonText:
            String(incoming.buttonText || '').trim().slice(0, 40) ||
            DEFAULT_PRINT_PURCHASE_CONFIG.buttonText,
          subtitle:
            String(incoming.subtitle || '').trim().slice(0, 120) ||
            DEFAULT_PRINT_PURCHASE_CONFIG.subtitle,
        },
        updatedAt: Date.now(),
      });
      res.json({ shopConfig: saved });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : '保存购买链接配置失败' });
    }
  });

  app.get('/api/admin/vouchers', requireAdmin, async (_req, res) => {
    try {
      res.json({ vouchers: await listAllVouchers() });
    } catch {
      res.status(500).json({ error: '加载卡券列表失败' });
    }
  });

  app.post('/api/admin/vouchers/generate', requireAdmin, async (req, res) => {
    try {
      const count = Math.floor(Number(req.body?.count || 0));
      if (!Number.isFinite(count) || count < 1 || count > 500) {
        res.status(400).json({ error: '单次批量生成数量需在 1 至 500 之间' });
        return;
      }
      const batchNote = String(req.body?.batchNote || '').trim().slice(0, 60);
      const result = await generateVouchersBatch(count, batchNote);
      res.status(201).json(result);
    } catch {
      res.status(500).json({ error: '批量生成兑换码失败' });
    }
  });

  app.patch('/api/admin/vouchers/:code/status', requireAdmin, async (req, res) => {
    try {
      const code = normalizeVoucherCode(decodeURIComponent(req.params.code));
      const status =
        req.body?.status === 'active'
          ? 'active'
          : req.body?.status === 'revoked'
          ? 'revoked'
          : null;
      if (!status) {
        res.status(400).json({ error: '无效的卡券状态' });
        return;
      }
      const vouchers = await setVoucherStatus(code, status);
      if (!vouchers) {
        res.status(404).json({ error: '兑换码不存在' });
        return;
      }
      res.json({ vouchers });
    } catch {
      res.status(500).json({ error: '更新卡券状态失败' });
    }
  });

  app.get('/api/admin/users', requireAdmin, async (_req, res) => {
    try {
      res.json({ users: await listAllUsers() });
    } catch {
      res.status(500).json({ error: '加载用户列表失败' });
    }
  });

  app.patch('/api/admin/users/:id', requireAdmin, async (req: AuthedRequest, res) => {
    try {
      const userId = decodeURIComponent(req.params.id);
      if (req.body?.disabled === true && userId === req.authUser?.id) {
        res.status(400).json({ error: '不能禁用当前正在登录的管理员账号' });
        return;
      }
      const users = await adminUpdateUser(userId, {
        displayName: typeof req.body?.displayName === 'string' ? req.body.displayName : undefined,
        disabled: typeof req.body?.disabled === 'boolean' ? req.body.disabled : undefined,
      });
      if (!users) {
        res.status(404).json({ error: '目标用户不存在' });
        return;
      }
      res.json({ users });
    } catch {
      res.status(500).json({ error: '更新用户信息失败' });
    }
  });

  app.post('/api/admin/users/:id/bind-voucher', requireAdmin, async (req, res) => {
    try {
      const userId = decodeURIComponent(req.params.id);
      const code = normalizeVoucherCode(String(req.body?.code || ''));
      if (!isValidVoucherCodeFormat(code)) {
        res.status(400).json({ error: '请输入有效的 8 位兑换码' });
        return;
      }
      const result = await adminBindVoucher(userId, code);
      if ('error' in result) {
        res.status(400).json({ error: result.error });
        return;
      }
      res.json(result);
    } catch {
      res.status(500).json({ error: '手动绑定兑换码失败' });
    }
  });

  app.post('/api/admin/users/:id/unbind-voucher', requireAdmin, async (req, res) => {
    try {
      const userId = decodeURIComponent(req.params.id);
      const revokeCode = req.body?.revokeCode !== false;
      const result = await adminUnbindVoucher(userId, revokeCode);
      if ('error' in result) {
        res.status(400).json({ error: result.error });
        return;
      }
      res.json(result);
    } catch {
      res.status(500).json({ error: '解绑兑换码失败' });
    }
  });

  app.get('/api/admin/questions', requireAdmin, async (_req, res) => {
    try {
      const questions = await listAllQuestions();
      res.json({ questions });
    } catch {
      res.status(500).json({ error: '加载题库失败' });
    }
  });

  app.post('/api/admin/questions', requireAdmin, async (req, res) => {
    try {
      const check = validateStructuredQuestion(req.body?.question);
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }
      const questions = await upsertQuestion(check.value);
      res.json({ questions });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : '保存题目失败' });
    }
  });

  app.patch('/api/admin/questions/:id/toggle', requireAdmin, async (req, res) => {
    try {
      const qid = decodeURIComponent(req.params.id);
      const enabled = Boolean(req.body?.enabled);
      const questions = await toggleQuestion(qid, enabled);
      if (!questions) {
        res.status(404).json({ error: '题目不存在' });
        return;
      }
      res.json({ questions });
    } catch {
      res.status(500).json({ error: '切换题目状态失败' });
    }
  });

  app.delete('/api/admin/questions/:id', requireAdmin, async (req, res) => {
    try {
      const qid = decodeURIComponent(req.params.id);
      const questions = await deleteQuestion(qid);
      res.json({ questions });
    } catch {
      res.status(500).json({ error: '删除题目失败' });
    }
  });

  app.post('/api/admin/questions/import', requireAdmin, async (req, res) => {
    try {
      const rawList = req.body?.questions;
      const mode: 'merge' | 'replace' = req.body?.mode === 'replace' ? 'replace' : 'merge';
      if (!Array.isArray(rawList) || rawList.length === 0) {
        res.status(400).json({ error: '请导入至少 1 道题目（JSON 数组格式）' });
        return;
      }
      const validated: StructuredQuestion[] = [];
      for (let i = 0; i < rawList.length; i++) {
        const check = validateStructuredQuestion(rawList[i], String(i + 1));
        if (!check.ok) {
          res.status(400).json({ error: check.error });
          return;
        }
        validated.push(check.value);
      }
      const questions = await importQuestions(validated, mode);
      res.json({ questions, importedCount: validated.length });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : '导入题库失败' });
    }
  });

  app.post('/api/admin/questions/reset', requireAdmin, async (_req, res) => {
    try {
      const questions = await importQuestions(
        BUILTIN_QUESTIONS.map((q) => ({ ...q })),
        'replace',
      );
      res.json({ questions });
    } catch {
      res.status(500).json({ error: '恢复默认题库失败' });
    }
  });

  // Dev Vite middleware vs Production static assets
  // Bind Express port immediately BEFORE loading Vite so container readiness probes pass instantly.
  const isProd = process.env.NODE_ENV === 'production';
  let viteServer: import('vite').ViteDevServer | null = null;
  let httpServer: import('http').Server;

  if (!isProd) {
    let viteReadyPromise: Promise<import('vite').ViteDevServer> | null = null;
    const getVite = () => {
      if (!viteReadyPromise) {
        viteReadyPromise = import('vite')
          .then(({ createServer }) =>
            createServer({
              server: {
                middlewareMode: true,
                allowedHosts: true,
                hmr: false,
                watch: null,
              },
              appType: 'spa',
            }),
          )
          .then((instance) => {
            viteServer = instance;
            return instance;
          });
      }
      return viteReadyPromise;
    };

    // Instant readiness response for container health probes (HEAD / or non-browser GET /)
    // while Vite finishes warming up in the background. Real browsers wait for Vite's transformIndexHtml.
    app.all('/', (req, res, next) => {
      if (!viteServer && (req.method === 'HEAD' || req.method === 'GET')) {
        const ua = String(req.headers['user-agent'] || '');
        const isBrowser = /mozilla|chrome|safari|firefox|edg/i.test(ua);
        if (req.method === 'HEAD' || !isBrowser) {
          res.status(200).type('text/html').send('<!doctype html><html><body>OK</body></html>');
          return;
        }
      }
      next();
    });

    app.use((req, res, next) => {
      getVite()
        .then((vite) => vite.middlewares(req, res, next))
        .catch((err) => next(err));
    });

    httpServer = app.listen(PORT, HOST, () => {
      console.log(
        `BaoBaoYang Math Lab server running on http://localhost:${PORT} (host: ${HOST}, storage: ${storageBackend})`,
      );
      // Warm up Vite right after port 3000 is open so the first browser request is fast.
      void getVite().catch((err) => {
        console.error('Vite middleware warmup failed:', err);
      });
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });

    httpServer = app.listen(PORT, HOST, () => {
      console.log(
        `BaoBaoYang Math Lab server running on http://localhost:${PORT} (host: ${HOST}, storage: ${storageBackend})`,
      );
    });
  }

  httpServer.on('error', (err) => {
    console.error('HTTP server failed to bind:', err);
    process.exit(1);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down server cleanly...`);
    const forceTimer = setTimeout(() => process.exit(0), 2500);
    forceTimer.unref();
    httpServer.close(() => {
      if (viteServer) {
        void viteServer.close().finally(() => process.exit(0));
      } else {
        process.exit(0);
      }
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
