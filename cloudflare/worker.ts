/**
 * 抱抱羊数学实验室 · Cloudflare Workers + D1 生产级 API 入口
 * 部署步骤：
 * 1. wrangler d1 create baobaoyang-db 并填入 cloudflare/wrangler.toml
 * 2. wrangler d1 execute baobaoyang-db --file=./cloudflare/schema.sql
 * 3. wrangler secret put SESSION_SECRET
 * 4. (可选) wrangler secret put ADMIN_PASSCODE
 * 5. wrangler deploy --config ./cloudflare/wrangler.toml
 */

import {
  BUILTIN_QUESTIONS,
  createDefaultShopConfig,
  validateStructuredQuestion,
} from '../src/data/questionBank';
import {
  BUILTIN_QUESTION_SEED_VERSION,
  sanitizeQuestionList,
  sanitizeStructuredQuestion,
} from '../src/utils/questionSanitizer';
import type {
  AuthUser,
  ShopConfig,
  StructuredQuestion,
} from '../src/types/moduwood';

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean }>;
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
  created_at: number;
}

const enc = new TextEncoder();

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

const dec = new TextDecoder();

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

let isolateSeededVersion: string | null = null;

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

async function ensureSeeded(env: Env): Promise<void> {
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
  return row ? (JSON.parse(row.value_json) as ShopConfig) : createDefaultShopConfig();
}

let isolateAdminInitialized = false;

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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = buildCorsHeaders(request, env);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    try {
      const url = new URL(request.url);
      const pathname = url.pathname;

      if (request.method === 'GET' && pathname === '/api/health') {
        return jsonResponse({ ok: true, storageBackend: 'cloudflare_d1' }, 200, cors);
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
      const currentUser = bearer ? await verifyToken(bearer, secret) : null;
      const envPasscodeActive = Boolean((env.ADMIN_PASSCODE || '').trim());

      // Public bootstrap (seeds questions/shop only on bootstrap & admin routes, never blocking auth routes)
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

    if (request.method === 'POST' && pathname === '/api/auth/setup-admin') {
      const adminInitialized = await checkAdminInitialized(env, envPasscodeActive);
      if (adminInitialized) {
        return jsonResponse({ error: '管理员账号已初始化，无法重复认领' }, 409, cors);
      }
      const body = (await request.json().catch(() => ({}))) as Record<string, string>;
      const username = String(body.username || '').trim().toLowerCase();
      const displayName = String(body.displayName || '管理员').trim();
      const password = String(body.password || '');
      if (username.length < 3 || password.length < 6) {
        return jsonResponse({ error: '账号至少 3 位，密码至少 6 位' }, 400, cors);
      }
      const passwordHash = await hashPassword(password);
      const user: AuthUser = {
        id: `adm_${crypto.randomUUID()}`,
        username,
        displayName,
        role: 'admin',
        plan: 'pro',
        createdAt: Date.now(),
      };
      await env.DB.prepare(
        'INSERT INTO users (id, username, display_name, password_hash, role, plan, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
        .bind(user.id, user.username, user.displayName, passwordHash, user.role, user.plan, user.createdAt)
        .run();
      isolateAdminInitialized = true;
      const token = await signToken({ ...user, exp: Date.now() + 7 * 86400_000 }, secret);
      return jsonResponse({ token, user }, 201, cors);
    }

    if (request.method === 'POST' && pathname === '/api/auth/register') {
      const body = (await request.json().catch(() => ({}))) as Record<string, string>;
      const username = String(body.username || '').trim().toLowerCase();
      const displayName = String(body.displayName || username).trim();
      const password = String(body.password || '');
      if (username.length < 3 || password.length < 6) {
        return jsonResponse({ error: '账号至少 3 位，密码至少 6 位' }, 400, cors);
      }
      const exists = await env.DB.prepare('SELECT id FROM users WHERE username = ?')
        .bind(username)
        .first();
      if (exists) {
        return jsonResponse({ error: '该账号已存在，请直接登录' }, 409, cors);
      }
      const passwordHash = await hashPassword(password);
      const user: AuthUser = {
        id: `usr_${crypto.randomUUID()}`,
        username,
        displayName,
        role: 'member',
        plan: 'free',
        createdAt: Date.now(),
      };
      await env.DB.prepare(
        'INSERT INTO users (id, username, display_name, password_hash, role, plan, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
        .bind(user.id, user.username, user.displayName, passwordHash, user.role, user.plan, user.createdAt)
        .run();
      const token = await signToken({ ...user, exp: Date.now() + 7 * 86400_000 }, secret);
      return jsonResponse({ token, user }, 201, cors);
    }

    if (request.method === 'POST' && pathname === '/api/auth/login') {
      const body = (await request.json().catch(() => ({}))) as Record<string, string>;
      const username = String(body.username || '').trim().toLowerCase();
      const password = String(body.password || '');

      const presetUser = (env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
      const presetPass = (env.ADMIN_PASSCODE || '').trim();
      if (presetPass && username === presetUser) {
        const ok = timingSafeEqualBytes(enc.encode(password), enc.encode(presetPass));
        if (!ok) return jsonResponse({ error: '账号或密码不正确' }, 401, cors);
        const user: AuthUser = {
          id: 'env_admin',
          username: presetUser,
          displayName: '系统管理员',
          role: 'admin',
          plan: 'pro',
          createdAt: Date.now(),
        };
        const token = await signToken({ ...user, exp: Date.now() + 7 * 86400_000 }, secret);
        return jsonResponse({ token, user }, 200, cors);
      }

      const row = await env.DB.prepare('SELECT * FROM users WHERE username = ?')
        .bind(username)
        .first<StoredUserRow>();
      if (!row || !(await verifyPassword(password, row.password_hash))) {
        return jsonResponse({ error: '账号或密码不正确' }, 401, cors);
      }
      const user: AuthUser = {
        id: row.id,
        username: row.username,
        displayName: row.display_name,
        role: row.role,
        plan: row.plan,
        createdAt: row.created_at,
      };
      const token = await signToken({ ...user, exp: Date.now() + 7 * 86400_000 }, secret);
      return jsonResponse({ token, user }, 200, cors);
    }

    if (request.method === 'POST' && pathname === '/api/auth/logout') {
      return jsonResponse({ ok: true }, 200, cors);
    }

    // Authenticated progress sync
    if (pathname === '/api/progress') {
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
              return jsonResponse({ error: `跳转链接必须为有效的 http/https 地址：${link.label}` }, 400, cors);
            }
          }
        }
        const saved: ShopConfig = { ...incoming, updatedAt: Date.now() };
        await env.DB.prepare(
          'INSERT INTO app_kv (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at',
        )
          .bind('shop_config', JSON.stringify(saved), saved.updatedAt)
          .run();
        return jsonResponse({ shopConfig: saved }, 200, cors);
      }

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
