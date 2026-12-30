import React, { useMemo, useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Crown,
  Edit3,
  Link2,
  RefreshCw,
  Search,
  ShieldCheck,
  Ticket,
  Unlink,
  UserCheck,
  X,
} from 'lucide-react';
import { AdminUserRecord, VoucherRecord } from '../types/moduwood';
import {
  bindAdminUserVoucher,
  unbindAdminUserVoucher,
  updateAdminUser,
} from '../utils/apiClient';
import { isValidVoucherCodeFormat, normalizeVoucherCode } from '../utils/entitlements';

interface AdminUsersPanelProps {
  currentAdminId: string;
  users: AdminUserRecord[];
  vouchers: VoucherRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onUsersAndVouchersChange: (users: AdminUserRecord[], vouchers?: VoucherRecord[]) => void;
  onNotify: (text: string, tone?: 'dark' | 'success' | 'warn') => void;
}

function formatDateTime(ts?: number): string {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export const AdminUsersPanel: React.FC<AdminUsersPanelProps> = ({
  currentAdminId,
  users,
  vouchers,
  loading,
  onRefresh,
  onUsersAndVouchersChange,
  onNotify,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [planFilter, setPlanFilter] = useState<'all' | 'pro' | 'free'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'disabled'>('all');

  // Inline nickname editor
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [draftDisplayName, setDraftDisplayName] = useState('');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  // Manual bind modal
  const [bindTarget, setBindTarget] = useState<AdminUserRecord | null>(null);
  const [bindCodeInput, setBindCodeInput] = useState('');
  const [bindError, setBindError] = useState('');
  const [bindBusy, setBindBusy] = useState(false);

  // Manual unbind modal
  const [unbindTarget, setUnbindTarget] = useState<AdminUserRecord | null>(null);
  const [revokeOldCode, setRevokeOldCode] = useState(true);
  const [unbindBusy, setUnbindBusy] = useState(false);

  const activeVouchers = useMemo(
    () => vouchers.filter((v) => v.status === 'active'),
    [vouchers],
  );

  const stats = useMemo(() => {
    let proCount = 0;
    let freeCount = 0;
    let disabledCount = 0;
    for (const u of users) {
      if (u.disabled) disabledCount += 1;
      if (u.role === 'admin' || u.plan === 'pro') proCount += 1;
      else freeCount += 1;
    }
    return { total: users.length, proCount, freeCount, disabledCount };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const kw = searchTerm.trim().toLowerCase();
    return users.filter((u) => {
      if (planFilter === 'pro' && u.role !== 'admin' && u.plan !== 'pro') return false;
      if (planFilter === 'free' && (u.role === 'admin' || u.plan === 'pro')) return false;
      if (statusFilter === 'active' && u.disabled) return false;
      if (statusFilter === 'disabled' && !u.disabled) return false;
      if (kw) {
        const hay = `${u.username} ${u.displayName} ${u.boundVoucherCode || ''}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [users, searchTerm, planFilter, statusFilter]);

  const handleSaveNickname = async (userId: string) => {
    const trimmed = draftDisplayName.trim();
    if (!trimmed) {
      onNotify('昵称不能为空', 'warn');
      return;
    }
    setBusyUserId(userId);
    try {
      const res = await updateAdminUser(userId, { displayName: trimmed });
      onUsersAndVouchersChange(res.users);
      setEditingUserId(null);
      onNotify('已更新用户显示昵称', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '修改昵称失败', 'warn');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleToggleDisabled = async (user: AdminUserRecord) => {
    if (user.id === currentAdminId) return;
    const nextDisabled = !user.disabled;
    setBusyUserId(user.id);
    try {
      const res = await updateAdminUser(user.id, { disabled: nextDisabled });
      onUsersAndVouchersChange(res.users);
      onNotify(
        nextDisabled
          ? `已禁用账号 @${user.username}，该账号将立即无法登录与调用接口`
          : `已重新启用账号 @${user.username}`,
        'success',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '更新账号状态失败', 'warn');
    } finally {
      setBusyUserId(null);
    }
  };

  const openBindModal = (user: AdminUserRecord) => {
    setBindTarget(user);
    setBindCodeInput(activeVouchers[0]?.code || '');
    setBindError('');
  };

  const handleConfirmBind = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bindTarget) return;
    const code = normalizeVoucherCode(bindCodeInput);
    if (!isValidVoucherCodeFormat(code)) {
      setBindError('请输入有效的 8 位兑换码（仅含数字与大写字母）');
      return;
    }
    setBindBusy(true);
    setBindError('');
    try {
      const res = await bindAdminUserVoucher(bindTarget.id, code);
      onUsersAndVouchersChange(res.users, res.vouchers);
      onNotify(`已为 @${bindTarget.username} 绑定兑换码 ${code} 并开通终身打印权益`, 'success');
      setBindTarget(null);
    } catch (err) {
      setBindError(err instanceof Error ? err.message : '绑定失败，请核对兑换码状态');
    } finally {
      setBindBusy(false);
    }
  };

  const handleConfirmUnbind = async () => {
    if (!unbindTarget) return;
    setUnbindBusy(true);
    try {
      const res = await unbindAdminUserVoucher(unbindTarget.id, revokeOldCode);
      onUsersAndVouchersChange(res.users, res.vouchers);
      onNotify(
        revokeOldCode
          ? `已解绑 @${unbindTarget.username} 的付费权益并将原兑换码设为作废`
          : `已解绑 @${unbindTarget.username} 的付费权益，原兑换码已恢复可用`,
        'success',
      );
      setUnbindTarget(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '解绑失败', 'warn');
    } finally {
      setUnbindBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-white border border-[#E6DFD3]">
          <div className="text-[11px] text-[#7D6C5D]">全部注册账号</div>
          <div className="text-xl font-extrabold text-[#2D2118] tabular-nums mt-0.5">
            {stats.total}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-[#F4FAF6] border border-[#D5E9DC]">
          <div className="text-[11px] text-[#2F6B55] font-semibold">终身会员 / 管理员</div>
          <div className="text-xl font-extrabold text-[#215442] tabular-nums mt-0.5">
            {stats.proCount}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-[#E6DFD3]">
          <div className="text-[11px] text-[#5E4E41] font-semibold">免费家长账号</div>
          <div className="text-xl font-extrabold text-[#2D2118] tabular-nums mt-0.5">
            {stats.freeCount}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-[#FEF6F4] border border-[#F4D5CC]">
          <div className="text-[11px] text-[#B3391E] font-semibold">已禁用账号</div>
          <div className="text-xl font-extrabold text-[#A63119] tabular-nums mt-0.5">
            {stats.disabledCount}
          </div>
        </div>
      </div>

      {/* Main Card */}
      <section className="p-5 rounded-2xl bg-white border border-[#E6DFD3] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8A7968] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="搜账号名 / 昵称 / 兑换码"
                className="pl-8 pr-3 py-1.5 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-xs text-[#2D2118] w-48 sm:w-56 focus:outline-none focus:border-[#2D2118]"
              />
            </div>

            <div className="inline-flex p-1 rounded-xl bg-[#ECE5D9] text-xs">
              {(
                [
                  { id: 'all', label: '全部权益' },
                  { id: 'pro', label: '终身会员' },
                  { id: 'free', label: '免费版' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPlanFilter(opt.id)}
                  className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
                    planFilter === opt.id
                      ? 'bg-white text-[#2D2118] font-bold shadow-xs'
                      : 'text-[#6B5B4E]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="inline-flex p-1 rounded-xl bg-[#ECE5D9] text-xs">
              {(
                [
                  { id: 'all', label: '全部状态' },
                  { id: 'active', label: '正常' },
                  { id: 'disabled', label: '已禁用' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatusFilter(opt.id)}
                  className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
                    statusFilter === opt.id
                      ? 'bg-white text-[#2D2118] font-bold shadow-xs'
                      : 'text-[#6B5B4E]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void onRefresh()}
            className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#E2D8C8] text-xs font-semibold text-[#5E4E41] inline-flex items-center gap-1"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            刷新列表
          </button>
        </div>

        {/* Users Table */}
        <div className="overflow-x-auto border border-[#EFE9DF] rounded-xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF8F5] text-[#6B5B4E] border-b border-[#EFE9DF]">
                <th className="py-2.5 px-3.5 font-bold">账号与昵称</th>
                <th className="py-2.5 px-3 font-bold">打印权益与绑定兑换码</th>
                <th className="py-2.5 px-3 font-bold">账号状态</th>
                <th className="py-2.5 px-3 font-bold">注册时间</th>
                <th className="py-2.5 px-3.5 font-bold text-right">管理操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3EDE3]">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#8A7968]">
                    {loading ? '正在加载用户列表...' : '暂无符合条件的账号记录'}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isSelf = u.id === currentAdminId;
                  const isAdmin = u.role === 'admin';
                  const isEditing = editingUserId === u.id;
                  const busy = busyUserId === u.id;

                  return (
                    <tr
                      key={u.id}
                      className={`transition-colors ${
                        u.disabled ? 'bg-[#FDF8F7] opacity-85' : 'hover:bg-[#FCFBF9]'
                      }`}
                    >
                      <td className="py-3 px-3.5">
                        <div className="space-y-1">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                maxLength={32}
                                value={draftDisplayName}
                                onChange={(e) => setDraftDisplayName(e.target.value)}
                                className="px-2 py-1 rounded-lg bg-white border border-[#2D2118] text-xs font-semibold text-[#2D2118] w-32"
                              />
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleSaveNickname(u.id)}
                                className="p-1 rounded-md bg-[#2F6B55] text-white"
                                title="保存昵称"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingUserId(null)}
                                className="p-1 rounded-md bg-[#EFE9DF] text-[#5E4E41]"
                                title="取消"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-[#2D2118]">{u.displayName}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingUserId(u.id);
                                  setDraftDisplayName(u.displayName);
                                }}
                                title="修改显示昵称"
                                className="p-0.5 rounded text-[#9A8978] hover:text-[#2D2118]"
                              >
                                <Edit3 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                          <div className="flex items-center gap-1.5 text-[11px] text-[#7D6C5D]">
                            <span className="font-mono">@{u.username}</span>
                            <span aria-hidden="true">·</span>
                            {isAdmin ? (
                              <span className="font-semibold text-[#E85334] inline-flex items-center gap-0.5">
                                <ShieldCheck className="w-3 h-3" />
                                管理员{isSelf ? '（当前）' : ''}
                              </span>
                            ) : (
                              <span>家长账号</span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        {isAdmin ? (
                          <span className="font-semibold text-[#2F6B55]">全站管理与打印权限</span>
                        ) : u.plan === 'pro' ? (
                          <div className="space-y-0.5">
                            <div className="inline-flex items-center gap-1 font-bold text-[#2F6B55]">
                              <Crown className="w-3.5 h-3.5 text-[#E85334]" />
                              终身打印会员
                            </div>
                            <div className="text-[11px] text-[#6B5B4E] flex items-center gap-1.5">
                              <span className="font-mono font-semibold text-[#2D2118]">
                                {u.boundVoucherCode || '人工开通'}
                              </span>
                              {u.proActivatedAt && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="tabular-nums">
                                    {formatDateTime(u.proActivatedAt)}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[#7D6C5D]">基础免费版（S1 + 全阶 M01）</span>
                        )}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        {u.disabled ? (
                          <span className="inline-flex items-center gap-1 font-bold text-[#A63119]">
                            <Ban className="w-3.5 h-3.5" />
                            已禁用
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#2F6B55]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            正常
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap text-[#7D6C5D] tabular-nums">
                        {formatDateTime(u.createdAt)}
                      </td>

                      <td className="py-3 px-3.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {!isAdmin && u.plan !== 'pro' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => openBindModal(u)}
                              className="px-2.5 py-1 rounded-lg bg-[#F0F8F3] hover:bg-[#E1F1E7] text-[#245C48] font-semibold inline-flex items-center gap-1"
                            >
                              <Link2 className="w-3 h-3" />
                              绑定卡券
                            </button>
                          )}

                          {!isAdmin && (u.plan === 'pro' || u.boundVoucherCode) && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setUnbindTarget(u);
                                setRevokeOldCode(true);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#FFF6EB] hover:bg-[#FCEAD5] text-[#9A5210] font-semibold inline-flex items-center gap-1"
                            >
                              <Unlink className="w-3 h-3" />
                              解绑卡券
                            </button>
                          )}

                          {!isSelf && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleToggleDisabled(u)}
                              className={`px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1 disabled:opacity-50 ${
                                u.disabled
                                  ? 'bg-[#F0F8F3] hover:bg-[#E1F1E7] text-[#245C48]'
                                  : 'bg-[#FEF3F0] hover:bg-[#FCE4DD] text-[#B3391E]'
                              }`}
                            >
                              {u.disabled ? (
                                <>
                                  <UserCheck className="w-3 h-3" />
                                  启用
                                </>
                              ) : (
                                <>
                                  <Ban className="w-3 h-3" />
                                  禁用
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Manual Bind Modal */}
      {bindTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !bindBusy && setBindTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#E6DFD3] shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#EFE9DF] flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#2D2118]">
                <Ticket className="w-4 h-4 text-[#2F6B55]" />
                手动为用户绑定兑换码
              </div>
              <button
                type="button"
                onClick={() => setBindTarget(null)}
                className="p-1 rounded-lg text-[#8A7968] hover:bg-[#FAF8F5]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmBind} className="p-5 space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] text-[#5E4E41]">
                目标账号：<strong className="text-[#2D2118]">{bindTarget.displayName}</strong>{' '}
                <span className="font-mono">(@{bindTarget.username})</span>
              </div>

              {activeVouchers.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block font-bold text-[#2D2118]">从可用兑换码中快速选择</label>
                  <select
                    value={activeVouchers.some((v) => v.code === bindCodeInput) ? bindCodeInput : ''}
                    onChange={(e) => {
                      if (e.target.value) setBindCodeInput(e.target.value);
                      setBindError('');
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] font-mono text-xs text-[#2D2118]"
                  >
                    <option value="">-- 可选：从 {activeVouchers.length} 枚待使用卡券中挑取 --</option>
                    {activeVouchers.slice(0, 60).map((v) => (
                      <option key={v.code} value={v.code}>
                        {v.code}
                        {v.batchNote ? ` (${v.batchNote})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block font-bold text-[#2D2118]">8 位兑换码</label>
                <input
                  type="text"
                  maxLength={12}
                  value={bindCodeInput}
                  onChange={(e) => {
                    setBindCodeInput(e.target.value.toUpperCase());
                    setBindError('');
                  }}
                  placeholder="输入 8 位可用兑换码"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] font-mono text-sm font-bold tracking-widest text-[#2D2118] focus:outline-none focus:border-[#2D2118]"
                />
                {activeVouchers.length === 0 && (
                  <p className="text-[11px] text-[#8A7968]">
                    当前暂无待使用的兑换码，请先前往「兑换卡券管理」批量生成。
                  </p>
                )}
              </div>

              {bindError && (
                <div className="p-2.5 rounded-xl bg-[#FEF3F0] border border-[#F4C4B7] text-[#C43C20] font-semibold">
                  {bindError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBindTarget(null)}
                  className="px-4 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] font-semibold text-[#5E4E41]"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={bindBusy || !bindCodeInput.trim()}
                  className="px-4 py-2 rounded-xl bg-[#2D2118] hover:bg-[#1E1610] disabled:opacity-50 text-white font-bold"
                >
                  {bindBusy ? '绑定中...' : '确认绑定并开通终身权益'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Unbind Modal */}
      {unbindTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !unbindBusy && setUnbindTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#E6DFD3] shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#EFE9DF] flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#2D2118]">
                <Unlink className="w-4 h-4 text-[#C43C20]" />
                解绑用户兑换码与付费权益
              </div>
              <button
                type="button"
                onClick={() => setUnbindTarget(null)}
                className="p-1 rounded-lg text-[#8A7968] hover:bg-[#FAF8F5]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <p className="text-[#5E4E41] leading-relaxed">
                确认将 <strong className="text-[#2D2118]">{unbindTarget.displayName}</strong>{' '}
                <span className="font-mono">(@{unbindTarget.username})</span> 恢复为基础免费版
                {unbindTarget.boundVoucherCode
                  ? `，并解除其绑定的兑换码 ${unbindTarget.boundVoucherCode}`
                  : ''}
                吗？
              </p>

              {unbindTarget.boundVoucherCode && (
                <div className="space-y-2">
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#E6DFD3] bg-[#FAF8F5] cursor-pointer">
                    <input
                      type="radio"
                      checked={revokeOldCode}
                      onChange={() => setRevokeOldCode(true)}
                      className="mt-0.5 accent-[#E85334]"
                    />
                    <div>
                      <div className="font-bold text-[#2D2118]">
                        同时作废原兑换码（推荐：电商退款场景）
                      </div>
                      <div className="text-[11px] text-[#7D6C5D] mt-0.5">
                        防止已退款订单的旧兑换码再次被其他账号激活。
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#E6DFD3] bg-white cursor-pointer">
                    <input
                      type="radio"
                      checked={!revokeOldCode}
                      onChange={() => setRevokeOldCode(false)}
                      className="mt-0.5 accent-[#2F6B55]"
                    />
                    <div>
                      <div className="font-bold text-[#2D2118]">
                        恢复原兑换码为「待使用」（仅用于误绑更正）
                      </div>
                      <div className="text-[11px] text-[#7D6C5D] mt-0.5">
                        该兑换码将重新回到可用池中，可重新绑定给正确账号。
                      </div>
                    </div>
                  </label>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUnbindTarget(null)}
                  className="px-4 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] font-semibold text-[#5E4E41]"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={unbindBusy}
                  onClick={() => void handleConfirmUnbind()}
                  className="px-4 py-2 rounded-xl bg-[#C43C20] hover:bg-[#A63119] disabled:opacity-50 text-white font-bold"
                >
                  {unbindBusy ? '处理中...' : '确认解绑'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
