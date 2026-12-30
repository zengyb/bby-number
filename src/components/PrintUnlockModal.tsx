import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Gift,
  KeyRound,
  Lock,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import type { AuthUser, PrintPurchaseConfig } from '../types/moduwood';
import { redeemVoucherCode, sanitizeHttpUrl } from '../utils/apiClient';
import {
  DEFAULT_PRINT_PURCHASE_CONFIG,
  isValidVoucherCodeFormat,
  normalizeVoucherCode,
} from '../utils/entitlements';

interface PrintUnlockModalProps {
  open: boolean;
  mode: 'guest_register' | 'upgrade_pro';
  contextLabel?: string;
  authUser: AuthUser | null;
  purchaseConfig?: PrintPurchaseConfig;
  onClose: () => void;
  onGoToAccount: () => void;
  onAuthChange: (user: AuthUser) => void;
  onNotify: (text: string, tone?: 'dark' | 'success' | 'warn') => void;
}

export const PrintUnlockModal: React.FC<PrintUnlockModalProps> = ({
  open,
  mode,
  contextLabel,
  authUser,
  purchaseConfig,
  onClose,
  onGoToAccount,
  onAuthChange,
  onNotify,
}) => {
  const [voucherInput, setVoucherInput] = useState('');
  const [redeemBusy, setRedeemBusy] = useState(false);
  const [redeemError, setRedeemError] = useState('');

  if (!open) return null;

  const cfg: PrintPurchaseConfig = {
    ...DEFAULT_PRINT_PURCHASE_CONFIG,
    ...(purchaseConfig || {}),
  };
  const safePurchaseUrl = sanitizeHttpUrl(cfg.url);

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setRedeemError('');
    const normalized = normalizeVoucherCode(voucherInput);
    if (!isValidVoucherCodeFormat(normalized)) {
      setRedeemError('请输入完整的 8 位字母+数字兑换码');
      return;
    }
    setRedeemBusy(true);
    try {
      const res = await redeemVoucherCode(normalized);
      onAuthChange(res.user);
      setVoucherInput('');
      onNotify('兑换成功！已为您终身解锁全部 1:1 打印底图及后续所有新题', 'success');
      onClose();
    } catch (err) {
      setRedeemError(err instanceof Error ? err.message : '兑换失败，请检查兑换码后重试');
    } finally {
      setRedeemBusy(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-[#1F1711]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg bg-white rounded-2xl border border-[#E6DFD3] shadow-xl overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-[#EFE9DF] flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#E85334]">
              {mode === 'guest_register' ? (
                <>
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>免费注册 · 立即开启 1:1 打印体验</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>抱抱羊终身打印权益 · 一次解锁无续费</span>
                </>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#2D2118] leading-snug">
              {mode === 'guest_register'
                ? '注册家长账号，免费打印启蒙全套垫板'
                : '一次解锁，陪孩子从 3 岁玩到 7 岁'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="p-1.5 rounded-lg text-[#8A7968] hover:text-[#2D2118] hover:bg-[#FAF8F5] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-5">
          {mode === 'guest_register' ? (
            <>
              <p className="text-xs sm:text-sm text-[#5E4E41] leading-relaxed">
                为方便保存孩子的成长档案并同步打印权限，导出 1:1 实物操作垫板前请先免费注册或登录家长账号。
              </p>

              <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-2.5">
                <div className="text-xs font-bold text-[#2D2118]">注册即可免费享有：</div>
                <ul className="space-y-2 text-xs text-[#5E4E41]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#2F6B55] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#2D2118]">S1 阶段全套 6 大模块</strong>
                      所有 1:1 实寸打印垫板无限次导出
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#2F6B55] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#2D2118]">S2–S4 阶段「数与数量」模块</strong>
                      与<strong className="text-[#2D2118]">基础套装拼搭底图</strong>免费打印
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#2F6B55] shrink-0 mt-0.5" />
                    <span>云端同步孩子的答题掌握度与阶段成长档案</span>
                  </li>
                </ul>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToAccount();
                  }}
                  className="flex-1 py-3 px-4 rounded-xl bg-[#E85334] hover:bg-[#D14225] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                  立即免费注册 / 登录
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="py-3 px-4 rounded-xl bg-[#FAF8F5] hover:bg-[#EFE9DF] border border-[#E2D8C8] text-xs font-semibold text-[#5E4E41] transition-colors"
                >
                  先继续预览
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-1.5">
                {contextLabel && (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#8A7968]">
                    <Lock className="w-3.5 h-3.5 text-[#E85334]" />
                    <span>「{contextLabel}」属于终身打印权益范围</span>
                  </div>
                )}
                <p className="text-xs sm:text-sm text-[#5E4E41] leading-relaxed">
                  {cfg.subtitle || DEFAULT_PRINT_PURCHASE_CONFIG.subtitle}
                </p>
              </div>

              {/* High-trust value breakdown */}
              <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-2.5">
                <div className="text-xs font-bold text-[#2D2118]">解锁后立刻开启全部权益：</div>
                <ul className="space-y-2 text-xs text-[#5E4E41]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#2F6B55] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#2D2118]">全 4 阶 × 6 大模块实寸垫板</strong>：含空间三视图、等量代换、规律测量、逻辑推理等全套进阶题卡
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#2F6B55] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#2D2118]">全套装几何拼搭底图</strong>：含基础与进阶套装全部 1:1 实木拼搭轮廓卡
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#2F6B55] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#2D2118]">永久买断 · 后续新题免费无限次打印</strong>：未来持续上新的每一道题目均自动免费解锁，无任何二次收费
                    </span>
                  </li>
                </ul>
              </div>

              {/* Primary E-Commerce Purchase CTA */}
              <div className="space-y-2">
                {safePurchaseUrl ? (
                  <a
                    href={safePurchaseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 px-4 rounded-xl bg-[#E85334] hover:bg-[#D14225] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors shadow-xs"
                  >
                    <Gift className="w-4 h-4" />
                    <span>{cfg.buttonText || DEFAULT_PRINT_PURCHASE_CONFIG.buttonText}</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-90" />
                  </a>
                ) : (
                  <div className="p-3 rounded-xl bg-[#FEF7F4] border border-[#F3D5C9] text-xs text-[#9E4229] leading-relaxed">
                    请在官方店铺下单获取 8 位专属兑换码（管理员可在「账号与管理 → 兑换卡券管理」中配置店铺直达链接）。
                  </div>
                )}
                <div className="text-[11px] text-center text-[#8A7968]">
                  官方店铺下单自动发送 8 位兑换码，回本页粘贴即可秒开终身权益
                </div>
              </div>

              {/* Inline Redemption Form (Right inside modal so parents never lose context) */}
              {authUser && (
                <form
                  onSubmit={handleRedeem}
                  className="pt-4 border-t border-[#EFE9DF] space-y-2.5"
                >
                  <label className="flex items-center gap-1.5 text-xs font-bold text-[#2D2118]">
                    <KeyRound className="w-3.5 h-3.5 text-[#2F6B55]" />
                    <span>已有兑换码？直接输入立即激活</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={voucherInput}
                      onChange={(e) => {
                        setVoucherInput(e.target.value.toUpperCase());
                        if (redeemError) setRedeemError('');
                      }}
                      maxLength={12}
                      placeholder="输入 8 位兑换码，如 7K9P2M4X"
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-sm font-mono tracking-widest uppercase text-[#2D2118] focus:outline-none focus:border-[#2D2118]"
                    />
                    <button
                      type="submit"
                      disabled={redeemBusy || !voucherInput.trim()}
                      className="px-4 py-2.5 rounded-xl bg-[#2D2118] hover:bg-[#1E1610] disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap transition-colors"
                    >
                      {redeemBusy ? '核验中...' : '立即激活'}
                    </button>
                  </div>
                  {redeemError && (
                    <div className="text-xs font-semibold text-[#C43C20]">{redeemError}</div>
                  )}
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
