import React, { useEffect, useState } from 'react';
import { Check, KeyRound, Lock, User, X } from 'lucide-react';
import { AuthUser } from '../types/moduwood';
import { changeOwnPassword, updateOwnProfile } from '../utils/apiClient';

interface AccountSettingsModalProps {
  open: boolean;
  authUser: AuthUser;
  onClose: () => void;
  onAuthUpdated: (nextUser: AuthUser) => void;
  onNotify: (text: string, tone?: 'dark' | 'success' | 'warn') => void;
}

export const AccountSettingsModal: React.FC<AccountSettingsModalProps> = ({
  open,
  authUser,
  onClose,
  onAuthUpdated,
  onNotify,
}) => {
  const isEnvAdmin = authUser.id === 'env_admin';

  // Nickname state
  const [displayName, setDisplayName] = useState(authUser.displayName);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdError, setPwdError] = useState('');

  useEffect(() => {
    if (open) {
      setDisplayName(authUser.displayName);
      setProfileError('');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwdError('');
    }
  }, [open, authUser.displayName]);

  if (!open) return null;

  const handleSaveNickname = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    const trimmed = displayName.trim();
    if (!trimmed) {
      setProfileError('请输入显示昵称');
      return;
    }
    if (trimmed === authUser.displayName) {
      onNotify('昵称未发生变化');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await updateOwnProfile(trimmed);
      onAuthUpdated(res.user);
      onNotify('显示昵称已更新', 'success');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : '修改昵称失败');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    if (!currentPassword) {
      setPwdError('请输入当前密码');
      return;
    }
    if (newPassword.length < 6) {
      setPwdError('新密码至少需要 6 位字符');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('两次输入的新密码不一致');
      return;
    }
    if (newPassword === currentPassword) {
      setPwdError('新密码不能与当前密码相同');
      return;
    }
    setSavingPwd(true);
    try {
      const res = await changeOwnPassword({ currentPassword, newPassword });
      onAuthUpdated(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onNotify('登录密码已更新，下次请使用新密码登录', 'success');
    } catch (err) {
      setPwdError(err instanceof Error ? err.message : '修改密码失败');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white border border-[#E6DFD3] shadow-xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#EFE9DF] flex items-center justify-between shrink-0">
          <div className="text-sm font-extrabold text-[#2D2118]">修改昵称与密码</div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="p-1.5 rounded-lg text-[#8A7968] hover:text-[#2D2118] hover:bg-[#FAF8F5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-6 overflow-y-auto">
          {/* Read-only Account Identifier */}
          <div className="space-y-1.5">
            <label className="flex items-center justify-between text-xs font-bold text-[#2D2118]">
              <span>登录账号</span>
              <span className="font-normal text-[11px] text-[#8A7968] inline-flex items-center gap-1">
                <Lock className="w-3 h-3" />
                不可修改
              </span>
            </label>
            <input
              type="text"
              readOnly
              disabled
              value={authUser.username}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3EFE8] border border-[#E6DFD3] font-mono text-sm text-[#7D6C5D] cursor-not-allowed"
            />
          </div>

          {isEnvAdmin ? (
            <div className="p-3.5 rounded-xl bg-[#FFFBF2] border border-[#EFE0BC] text-xs text-[#6B4E1B] leading-relaxed">
              当前管理员账号通过服务端环境变量配置登录，如需调整管理员凭据请在部署环境变量中更新。
            </div>
          ) : (
            <>
              {/* Section 1: Update Display Name */}
              <form onSubmit={handleSaveNickname} className="space-y-3 pt-1 border-t border-[#F0EAE0]">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#2D2118]">
                  <User className="w-3.5 h-3.5 text-[#2F6B55]" />
                  修改显示昵称
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    maxLength={32}
                    value={displayName}
                    onChange={(e) => {
                      setDisplayName(e.target.value);
                      if (profileError) setProfileError('');
                    }}
                    placeholder="输入新昵称"
                    className="flex-1 px-3.5 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-sm text-[#2D2118] focus:outline-none focus:border-[#2D2118]"
                  />
                  <button
                    type="submit"
                    disabled={savingProfile || !displayName.trim()}
                    className="px-4 py-2 rounded-xl bg-[#2D2118] hover:bg-[#1E1610] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {savingProfile ? '保存中' : '保存'}
                  </button>
                </div>
                {profileError && (
                  <div className="text-xs font-semibold text-[#C43C20]">{profileError}</div>
                )}
              </form>

              {/* Section 2: Change Password */}
              <form
                onSubmit={handleChangePassword}
                className="space-y-3 pt-4 border-t border-[#F0EAE0]"
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#2D2118]">
                  <KeyRound className="w-3.5 h-3.5 text-[#E85334]" />
                  修改登录密码
                </div>

                <div className="space-y-2.5">
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => {
                      setCurrentPassword(e.target.value);
                      if (pwdError) setPwdError('');
                    }}
                    placeholder="当前密码"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-sm text-[#2D2118] focus:outline-none focus:border-[#2D2118]"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    maxLength={128}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (pwdError) setPwdError('');
                    }}
                    placeholder="新密码（至少 6 位字符）"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-sm text-[#2D2118] focus:outline-none focus:border-[#2D2118]"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    maxLength={128}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (pwdError) setPwdError('');
                    }}
                    placeholder="再次输入新密码"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-sm text-[#2D2118] focus:outline-none focus:border-[#2D2118]"
                  />
                </div>

                {pwdError && (
                  <div className="p-2.5 rounded-xl bg-[#FEF3F0] border border-[#F4C4B7] text-xs font-semibold text-[#C43C20]">
                    {pwdError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingPwd}
                  className="w-full py-2.5 rounded-xl bg-[#2D2118] hover:bg-[#1E1610] disabled:opacity-50 text-white text-xs font-bold transition-colors"
                >
                  {savingPwd ? '更新密码中...' : '确认修改密码'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
