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

async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    auth?: boolean;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.auth && memoryAuthToken) {
    headers.Authorization = `Bearer ${memoryAuthToken}`;
  }
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new Error('无法连接到服务器，请检查网络连接或稍后重试');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `请求失败 (${res.status})`;
    throw new Error(msg);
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
  return apiRequest<BootstrapPayload>('/api/bootstrap');
}

export async function fetchAuthStatus(): Promise<{
  adminInitialized: boolean;
  envPasscodeActive: boolean;
  storageBackend: 'cloudflare_d1' | 'local_server';
}> {
  return apiRequest('/api/auth/status');
}

export async function setupInitialAdmin(payload: {
  username: string;
  displayName: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/setup-admin', {
    method: 'POST',
    body: payload,
  });
  setMemoryAuthToken(res.token);
  return res;
}

export async function registerMemberAccount(payload: {
  username: string;
  displayName: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/register', {
    method: 'POST',
    body: payload,
  });
  setMemoryAuthToken(res.token);
  return res;
}

export async function loginAccount(payload: {
  username: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
    method: 'POST',
    body: payload,
  });
  setMemoryAuthToken(res.token);
  return res;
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
