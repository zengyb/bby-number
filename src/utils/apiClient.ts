import {
  AuthUser,
  LocalAppProgress,
  ShopConfig,
  StructuredQuestion,
} from '../types/moduwood';

/**
 * Optional Cloudflare Workers API base URL.
 * When empty, falls back to same-origin `/api/*` served by Express (`server.ts`).
 */
const API_BASE = (import.meta.env.VITE_CLOUDFLARE_API_BASE || '').replace(/\/+$/, '');

// Session token is held strictly in JS/React memory (never persisted to localStorage/sessionStorage).
let memoryAuthToken: string | null = null;

export function setMemoryAuthToken(token: string | null): void {
  memoryAuthToken = token;
}

export function getMemoryAuthToken(): string | null {
  return memoryAuthToken;
}

/** Validates external links to block javascript:/data: schemes. */
export function sanitizeHttpUrl(raw: string): string | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export class ApiError extends Error {
  status?: number;
  code: 'timeout' | 'network' | 'non_json' | 'http';

  constructor(
    message: string,
    opts: { status?: number; code: 'timeout' | 'network' | 'non_json' | 'http' },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = opts.status;
    this.code = opts.code;
  }
}

const DEFAULT_TIMEOUT_MS = 12000;

function isUsingWorkersDevFromCustomDomain(): boolean {
  if (!API_BASE) return false;
  try {
    const apiHost = new URL(API_BASE).hostname.toLowerCase();
    const pageHost =
      typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';
    const isCustomPage =
      Boolean(pageHost) &&
      pageHost !== 'localhost' &&
      pageHost !== '127.0.0.1' &&
      !pageHost.endsWith('.workers.dev');
    return isCustomPage && apiHost.endsWith('.workers.dev');
  } catch {
    return false;
  }
}

async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    auth?: boolean;
    timeoutMs?: number;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.auth && memoryAuthToken) {
    headers.Authorization = `Bearer ${memoryAuthToken}`;
  }

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: 'no-store',
      signal: controller.signal,
    });
  } catch (err) {
    if (isUsingWorkersDevFromCustomDomain()) {
      throw new ApiError(
        '连接服务器超时：当前接口仍指向 workers.dev 默认域名，中国大陆免 VPN 需清空 VITE_CLOUDFLARE_API_BASE 并启用自有域名同源 /api 接口',
        { code: 'timeout' },
      );
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('连接服务器超时，请检查当前网络后重试', { code: 'timeout' });
    }
    throw new ApiError('无法连接到服务器，请检查网络连接或服务端域名配置后重试', {
      code: 'network',
    });
  } finally {
    window.clearTimeout(timer);
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const rawText = await res.text().catch(() => '');
  let data: unknown = {};
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      if (!contentType.includes('application/json')) {
        throw new ApiError('服务接口未返回 JSON 数据，请检查线上 API 地址配置或稍后重试', {
          status: res.status,
          code: 'non_json',
        });
      }
      throw new ApiError(`服务端返回数据格式异常 (${res.status})`, {
        status: res.status,
        code: 'non_json',
      });
    }
  } else if (!contentType.includes('application/json') && res.ok) {
    throw new ApiError('服务接口返回为空，请检查线上 API 路由配置', {
      status: res.status,
      code: 'non_json',
    });
  }

  if (!res.ok) {
    const msg =
      typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `请求失败 (${res.status})`;
    throw new ApiError(msg, { status: res.status, code: 'http' });
  }
  return data as T;
}

export interface BootstrapPayload {
  shopConfig: ShopConfig;
  questions: StructuredQuestion[];
  adminInitialized: boolean;
  storageBackend: 'cloudflare_d1' | 'local_server';
}

export async function fetchBootstrap(): Promise<BootstrapPayload> {
  return apiRequest<BootstrapPayload>('/api/bootstrap', { timeoutMs: 15000 });
}

export async function fetchAuthStatus(): Promise<{
  adminInitialized: boolean;
  envPasscodeActive: boolean;
  storageBackend: 'cloudflare_d1' | 'local_server';
}> {
  return apiRequest('/api/auth/status', { timeoutMs: 10000 });
}

export async function setupInitialAdmin(payload: {
  username: string;
  displayName: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await apiRequest<{ token?: string; user?: AuthUser }>('/api/auth/setup-admin', {
    method: 'POST',
    body: payload,
  });
  if (!res.token || !res.user) {
    throw new ApiError('服务端未返回有效登录凭据，请稍后重试', { code: 'non_json' });
  }
  setMemoryAuthToken(res.token);
  return { token: res.token, user: res.user };
}

export async function registerMemberAccount(payload: {
  username: string;
  displayName: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await apiRequest<{ token?: string; user?: AuthUser }>('/api/auth/register', {
    method: 'POST',
    body: payload,
  });
  if (!res.token || !res.user) {
    throw new ApiError('服务端未返回有效登录凭据，请稍后重试', { code: 'non_json' });
  }
  setMemoryAuthToken(res.token);
  return { token: res.token, user: res.user };
}

export async function loginAccount(payload: {
  username: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await apiRequest<{ token?: string; user?: AuthUser }>('/api/auth/login', {
    method: 'POST',
    body: payload,
  });
  if (!res.token || !res.user) {
    throw new ApiError('服务端未返回有效登录凭据，请稍后重试', { code: 'non_json' });
  }
  setMemoryAuthToken(res.token);
  return { token: res.token, user: res.user };
}

export async function logoutAccount(): Promise<void> {
  try {
    if (memoryAuthToken) {
      await apiRequest('/api/auth/logout', { method: 'POST', auth: true });
    }
  } finally {
    setMemoryAuthToken(null);
  }
}

export async function fetchCloudProgress(): Promise<{ progress: LocalAppProgress | null }> {
  return apiRequest('/api/progress', { auth: true });
}

export async function saveCloudProgress(progress: LocalAppProgress): Promise<{ ok: boolean }> {
  return apiRequest('/api/progress', {
    method: 'PUT',
    body: { progress },
    auth: true,
  });
}

/* ==================== Admin APIs ==================== */

export async function fetchAdminQuestions(): Promise<{ questions: StructuredQuestion[] }> {
  return apiRequest('/api/admin/questions', { auth: true });
}

export async function saveAdminShopConfig(config: ShopConfig): Promise<{ shopConfig: ShopConfig }> {
  return apiRequest('/api/admin/shop-config', {
    method: 'PUT',
    body: { shopConfig: config },
    auth: true,
  });
}

export async function upsertAdminQuestion(
  question: StructuredQuestion,
): Promise<{ questions: StructuredQuestion[] }> {
  return apiRequest('/api/admin/questions', {
    method: 'POST',
    body: { question },
    auth: true,
  });
}

export async function toggleAdminQuestion(
  questionId: string,
  enabled: boolean,
): Promise<{ questions: StructuredQuestion[] }> {
  return apiRequest(`/api/admin/questions/${encodeURIComponent(questionId)}/toggle`, {
    method: 'PATCH',
    body: { enabled },
    auth: true,
  });
}

export async function deleteAdminQuestion(
  questionId: string,
): Promise<{ questions: StructuredQuestion[] }> {
  return apiRequest(`/api/admin/questions/${encodeURIComponent(questionId)}`, {
    method: 'DELETE',
    auth: true,
  });
}

export async function importAdminQuestions(
  questions: StructuredQuestion[],
  mode: 'merge' | 'replace',
): Promise<{ questions: StructuredQuestion[]; importedCount: number }> {
  return apiRequest('/api/admin/questions/import', {
    method: 'POST',
    body: { questions, mode },
    auth: true,
  });
}

export async function resetAdminQuestions(): Promise<{ questions: StructuredQuestion[] }> {
  return apiRequest('/api/admin/questions/reset', {
    method: 'POST',
    auth: true,
  });
}
