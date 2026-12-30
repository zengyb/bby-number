import worker, { type WorkerEnv } from '../../cloudflare/worker';

interface PagesFunctionContext {
  request: Request;
  env: WorkerEnv;
}

/**
 * Cloudflare Pages Functions 同源 `/api/*` 统一入口。
 *
 * 将自有域名下的 `/api/*` 请求直接交给 Cloudflare D1 后端处理，
 * 避免中国大陆用户因 `workers.dev` 域名受阻而登录超时，同时消除跨域名 TLS 握手与 CORS 预检延迟。
 *
 * 在 Cloudflare Pages 项目设置中仅需：
 * 1. 清空构建环境变量 `VITE_CLOUDFLARE_API_BASE`（前端自动走同源 `/api/*`）
 * 2. Functions -> D1 database bindings 绑定变量名 `DB` 到 `bby-number-db`
 * 3. Environment variables 配置加密密钥 `SESSION_SECRET`（以及可选 `ADMIN_USERNAME` / `ADMIN_PASSCODE`）
 */
export const onRequest = async (context: PagesFunctionContext): Promise<Response> => {
  return worker.fetch(context.request, context.env);
};
