import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Crown,
  Download,
  Edit3,
  ExternalLink,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Ticket,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  DIFFICULTY_META,
  DOC_MODULE_NAMES,
  INTERACTION_LABELS,
  KNOWLEDGE_GRAPH,
  STAGE_AGE_REF,
  getKnowledgeByModule,
} from '../data/knowledgeGraph';
import { validateStructuredQuestion } from '../data/questionBank';
import {
  AdminUserRecord,
  AuthUser,
  DocModuleId,
  LocalAppProgress,
  QuestionDifficulty,
  QuestionInteractionType,
  ShopConfig,
  StageId,
  StoreChannel,
  StructuredQuestion,
  VoucherRecord,
} from '../types/moduwood';
import {
  ApiError,
  deleteAdminQuestion,
  fetchAdminQuestions,
  fetchAdminUsers,
  fetchAdminVouchers,
  fetchAuthStatus,
  fetchCloudProgress,
  fetchCurrentUser,
  importAdminQuestions,
  loginAccount,
  logoutAccount,
  redeemVoucherCode,
  registerMemberAccount,
  resetAdminQuestions,
  sanitizeHttpUrl,
  saveAdminShopConfig,
  saveCloudProgress,
  setupInitialAdmin,
  toggleAdminQuestion,
  upsertAdminQuestion,
} from '../utils/apiClient';
import {
  DEFAULT_PRINT_PURCHASE_CONFIG,
  isPaidMember,
  isValidVoucherCodeFormat,
  normalizeVoucherCode,
  validateUsername,
} from '../utils/entitlements';
import { AccountSettingsModal } from './AccountSettingsModal';
import { AdminUsersPanel } from './AdminUsersPanel';
import { AdminVouchersPanel } from './AdminVouchersPanel';

interface AccountAdminViewProps {
  authUser: AuthUser | null;
  adminInitialized: boolean | null;
  storageBackend: 'cloudflare_d1' | 'local_server';
  shopConfig: ShopConfig;
  localProgress: LocalAppProgress;
  onAuthChange: (user: AuthUser | null, adminNowInitialized?: boolean) => void;
  onAdminInitializedChange: (initialized: boolean) => void;
  onShopConfigUpdated: (nextConfig: ShopConfig) => void;
  onQuestionsUpdated: (enabledQuestions: StructuredQuestion[]) => void;
  onRestoreProgress: (nextProgress: LocalAppProgress) => void;
  onNotify: (text: string, tone?: 'dark' | 'success' | 'warn') => void;
}

const DOC_MODULES: DocModuleId[] = ['M01', 'M02', 'M03', 'M04', 'M05', 'M06'];
const STAGES: StageId[] = ['S1', 'S2', 'S3', 'S4'];
const DIFFICULTIES: QuestionDifficulty[] = ['G1', 'G2', 'G3', 'G4'];
const INTERACTION_TYPES = Object.keys(INTERACTION_LABELS) as QuestionInteractionType[];

function createBlankQuestion(): StructuredQuestion {
  return {
    question_id: `M01-S2-${String(Date.now()).slice(-4)}`,
    title: '新互动题目',
    module_id: 'M01',
    module_name: '数与数量',
    knowledge_id: 'M01-01',
    knowledge_name: '感知明显数量差异',
    stage: 'S2',
    age_reference: '3–4岁半',
    difficulty: 'G2',
    enabled: true,
    target_ability: '通过直观比较判断两组积木的大小关系',
    prerequisites: [],
    story: '抱抱羊摆出了两盘不同形状的原木积木。',
    instruction: '比一比，哪一盘里的积木合起来更大？',
    materials: [{ material_id: 'B01', piece_type: 'cube_1u', count: 3 }],
    initial_state: {
      leftPieces: ['cube_1u', 'cube_1u'],
      rightPieces: ['bar_3u'],
      allowFlash: false,
    },
    target_conditions: ['准确判断左右大小'],
    interaction: { type: 'scale_compare', allow_reset: true },
    success_rule: { type: 'exact_choice', answer: 'right' },
    hint_levels: [
      '先分别看看左边和右边分别放了什么积木。',
      '把左边的两块小方块拼在一起，和右边的长条比一比长短。',
      '右边有 3 格长，左边合起来是 2 格长，所以右边更大！',
    ],
    feedback: {
      success: '太棒啦！你一眼就比出来了！',
      invalid: '再仔细看一看两盘积木的长度和大小哦。',
    },
    parent_guide: {
      recommended_question: '“你是怎么看出右边更大的呢？”',
      common_mistake: '引导孩子不要只数块数，要看真实大小。',
      next_extension: '用家里的实体积木摆一组类似的题目考考家长。',
    },
    assessment: {
      observe: ['是否能按等比例直观判断大小'],
      mastery_evidence: '独立选出正确选项并说出判断依据',
    },
  };
}

export const AccountAdminView: React.FC<AccountAdminViewProps> = ({
  authUser,
  adminInitialized,
  storageBackend,
  shopConfig,
  localProgress,
  onAuthChange,
  onAdminInitializedChange,
  onShopConfigUpdated,
  onQuestionsUpdated,
  onRestoreProgress,
  onNotify,
}) => {
  /* ==================== Auth Form States ==================== */
  // Only enter setup_admin when server has explicitly confirmed adminInitialized === false.
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'setup_admin'>(
    adminInitialized === false ? 'setup_admin' : 'login',
  );
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [syncBusy, setSyncBusy] = useState(false);
  const [statusState, setStatusState] = useState<'checking' | 'ready' | 'error'>(
    adminInitialized === null ? 'checking' : 'ready',
  );
  const [statusError, setStatusError] = useState('');

  const verifyServerAuthStatus = React.useCallback(async () => {
    setStatusState('checking');
    setStatusError('');
    try {
      const res = await fetchAuthStatus();
      onAdminInitializedChange(Boolean(res.adminInitialized));
      setStatusState('ready');
      if (res.adminInitialized) {
        setAuthMode((prev) => (prev === 'setup_admin' ? 'login' : prev));
      } else {
        setAuthMode((prev) => (prev === 'register' ? prev : 'setup_admin'));
      }
    } catch (err) {
      setStatusState('error');
      setStatusError(
        err instanceof Error ? err.message : '暂时无法连接到账号服务，请检查网络后重试',
      );
      setAuthMode((prev) => (prev === 'setup_admin' ? 'login' : prev));
    }
  }, [onAdminInitializedChange]);

  useEffect(() => {
    if (!authUser) {
      void verifyServerAuthStatus();
    }
  }, [authUser, verifyServerAuthStatus]);

  useEffect(() => {
    if (adminInitialized === true && authMode === 'setup_admin') {
      setAuthMode('login');
    }
  }, [adminInitialized, authMode]);

  /* ==================== Member Voucher Redemption & Account Settings States ==================== */
  const [voucherInput, setVoucherInput] = useState('');
  const [redeemingVoucher, setRedeemingVoucher] = useState(false);
  const [voucherError, setVoucherError] = useState('');
  const [accountSettingsOpen, setAccountSettingsOpen] = useState(false);

  /* ==================== Admin Workspace States ==================== */
  const [adminTab, setAdminTab] = useState<'vouchers' | 'users' | 'questions' | 'shop'>('vouchers');
  const [draftShop, setDraftShop] = useState<ShopConfig>(() => shopConfig);
  const [savingShop, setSavingShop] = useState(false);

  // Admin Vouchers & Users states
  const [adminVouchers, setAdminVouchers] = useState<VoucherRecord[]>([]);
  const [loadingVouchers, setLoadingVouchers] = useState(false);
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // Admin Question Bank states
  const [adminQuestions, setAdminQuestions] = useState<StructuredQuestion[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [filterModule, setFilterModule] = useState<'all' | DocModuleId>('all');
  const [filterStage, setFilterStage] = useState<'all' | StageId>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'enabled' | 'disabled'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Question Editor Modal
  const [editingQuestion, setEditingQuestion] = useState<StructuredQuestion | null>(null);
  const [editorInitialStateText, setEditorInitialStateText] = useState('');
  const [editorSuccessRuleText, setEditorSuccessRuleText] = useState('');
  const [editorError, setEditorError] = useState('');
  const [savingQuestion, setSavingQuestion] = useState(false);

  // JSON Import Modal
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importError, setImportError] = useState('');
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraftShop(shopConfig);
  }, [shopConfig]);

  // Refresh live user entitlement/status when opening Account Center while logged in
  useEffect(() => {
    if (!authUser) return;
    let active = true;
    fetchCurrentUser()
      .then((res) => {
        if (!active) return;
        const fresh = res.user;
        if (
          fresh.plan !== authUser.plan ||
          fresh.displayName !== authUser.displayName ||
          fresh.boundVoucherCode !== authUser.boundVoucherCode ||
          fresh.disabled !== authUser.disabled
        ) {
          onAuthChange(fresh);
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          onAuthChange(null);
          onNotify(err.message || '当前会话已失效，请重新登录', 'warn');
        }
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser?.id]);

  const refreshAdminVouchers = React.useCallback(async () => {
    setLoadingVouchers(true);
    try {
      const res = await fetchAdminVouchers();
      setAdminVouchers(res.vouchers);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '加载兑换码台账失败', 'warn');
    } finally {
      setLoadingVouchers(false);
    }
  }, [onNotify]);

  const refreshAdminUsers = React.useCallback(async () => {
    setLoadingUsers(true);
    try {
      const res = await fetchAdminUsers();
      setAdminUsers(res.users);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '加载用户账号列表失败', 'warn');
    } finally {
      setLoadingUsers(false);
    }
  }, [onNotify]);

  useEffect(() => {
    if (authUser?.role === 'admin') {
      setLoadingQuestions(true);
      fetchAdminQuestions()
        .then((res) => setAdminQuestions(res.questions))
        .catch((err) => onNotify(err instanceof Error ? err.message : '加载题库失败', 'warn'))
        .finally(() => setLoadingQuestions(false));
      void refreshAdminVouchers();
      void refreshAdminUsers();
    }
  }, [authUser?.id, authUser?.role, onNotify, refreshAdminUsers, refreshAdminVouchers]);

  /* ==================== Auth Handlers ==================== */

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (authMode === 'login') {
      if (!username.trim() || !password) {
        setAuthError('请输入账号和密码');
        return;
      }
    } else {
      const check = validateUsername(username);
      if (!check.ok) {
        setAuthError(check.error);
        return;
      }
      if (password.length < 6) {
        setAuthError('密码至少需要 6 位字符');
        return;
      }
    }

    setAuthBusy(true);
    try {
      if (authMode === 'setup_admin') {
        const res = await setupInitialAdmin({
          username: username.trim(),
          displayName: displayName.trim() || '管理员',
          password,
        });
        onAuthChange(res.user, true);
        setPassword('');
        onNotify('管理员账号已安全初始化并登录，可开始配置卡券、用户与题库', 'success');
      } else if (authMode === 'register') {
        const res = await registerMemberAccount({
          username: username.trim(),
          displayName: displayName.trim() || username.trim(),
          password,
        });
        onAuthChange(res.user);
        setPassword('');
        onNotify(`欢迎加入，${res.user.displayName}！已为您开通免费打印与云同步权限`, 'success');
      } else {
        const res = await loginAccount({ username: username.trim(), password });
        onAuthChange(res.user);
        setPassword('');
        onNotify(
          res.user.role === 'admin'
            ? '管理员验证通过，已进入后台配置中心'
            : `欢迎回来，${res.user.displayName}`,
          'success',
        );
      }
    } catch (err) {
      if (authMode === 'setup_admin' && err instanceof ApiError && err.status === 409) {
        onAdminInitializedChange(true);
        setAuthMode('login');
        setAuthError('管理员账号已由其他设备完成初始化，已为您切换为「账号登录」，请直接登录。');
      } else {
        setAuthError(err instanceof Error ? err.message : '操作失败，请检查账号和密码');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleMemberRedeemVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setVoucherError('');
    const normalized = normalizeVoucherCode(voucherInput);
    if (!isValidVoucherCodeFormat(normalized)) {
      setVoucherError('请输入完整的 8 位兑换码（由字母与数字组成）');
      return;
    }
    setRedeemingVoucher(true);
    try {
      const res = await redeemVoucherCode(normalized);
      onAuthChange(res.user);
      setVoucherInput('');
      onNotify(`兑换成功！已为您终身解锁全部 1:1 打印题卡与后续新题`, 'success');
    } catch (err) {
      setVoucherError(err instanceof Error ? err.message : '兑换码校验未通过，请核对后重试');
    } finally {
      setRedeemingVoucher(false);
    }
  };

  const handleLogout = async () => {
    await logoutAccount();
    onAuthChange(null);
    onNotify('已安全退出当前账号');
  };

  const handlePushProgress = async () => {
    setSyncBusy(true);
    try {
      await saveCloudProgress(localProgress);
      onNotify('当前设备的学习进度与成长档案已同步到云端', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '同步失败', 'warn');
    } finally {
      setSyncBusy(false);
    }
  };

  const handlePullProgress = async () => {
    setSyncBusy(true);
    try {
      const res = await fetchCloudProgress();
      if (!res.progress) {
        onNotify('云端暂无历史档案，请先点击「同步到云端」保存', 'warn');
      } else {
        onRestoreProgress(res.progress);
        onNotify('已从云端恢复学习进度与成长档案', 'success');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '读取失败', 'warn');
    } finally {
      setSyncBusy(false);
    }
  };

  /* ==================== Shop Config Handlers ==================== */

  const handleSaveShopConfig = async () => {
    for (const kit of draftShop.kits) {
      for (const link of kit.storeLinks) {
        if (!sanitizeHttpUrl(link.url)) {
          onNotify(`请填写以 http:// 或 https:// 开头的有效链接（${kit.name} - ${link.label}）`, 'warn');
          return;
        }
      }
    }
    setSavingShop(true);
    try {
      const res = await saveAdminShopConfig(draftShop);
      onShopConfigUpdated(res.shopConfig);
      onNotify(
        res.shopConfig.enabled
          ? '选购套装配置已保存并已在前台生效展示'
          : '选购套装配置已保存（前台已设为隐藏，保持纯净体验）',
        'success',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '保存失败', 'warn');
    } finally {
      setSavingShop(false);
    }
  };

  const updateKitField = (kitIdx: number, patch: Partial<ShopConfig['kits'][number]>) => {
    setDraftShop((prev) => ({
      ...prev,
      kits: prev.kits.map((k, idx) => (idx === kitIdx ? { ...k, ...patch } : k)),
    }));
  };

  const updateStoreLink = (kitIdx: number, linkIdx: number, patch: Partial<StoreChannel>) => {
    setDraftShop((prev) => ({
      ...prev,
      kits: prev.kits.map((k, idx) =>
        idx === kitIdx
          ? {
              ...k,
              storeLinks: k.storeLinks.map((ch, cIdx) => (cIdx === linkIdx ? { ...ch, ...patch } : ch)),
            }
          : k,
      ),
    }));
  };

  const addStoreLink = (kitIdx: number) => {
    setDraftShop((prev) => ({
      ...prev,
      kits: prev.kits.map((k, idx) =>
        idx === kitIdx
          ? {
              ...k,
              storeLinks: [
                ...k.storeLinks,
                {
                  platform: 'custom',
                  label: '官方微信小店',
                  url: 'https://example.com/',
                  copyCode: `${k.name} 3cm 实木积木`,
                },
              ],
            }
          : k,
      ),
    }));
  };

  const removeStoreLink = (kitIdx: number, linkIdx: number) => {
    setDraftShop((prev) => ({
      ...prev,
      kits: prev.kits.map((k, idx) =>
        idx === kitIdx
          ? { ...k, storeLinks: k.storeLinks.filter((_, cIdx) => cIdx !== linkIdx) }
          : k,
      ),
    }));
  };

  /* ==================== Question Bank Handlers ==================== */

  const filteredQuestions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return adminQuestions.filter((item) => {
      if (filterModule !== 'all' && item.module_id !== filterModule) return false;
      if (filterStage !== 'all' && item.stage !== filterStage) return false;
      if (filterStatus === 'enabled' && item.enabled === false) return false;
      if (filterStatus === 'disabled' && item.enabled !== false) return false;
      if (q) {
        const hay = `${item.question_id} ${item.title} ${item.knowledge_id} ${item.knowledge_name} ${item.instruction}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [adminQuestions, filterModule, filterStage, filterStatus, searchTerm]);

  const syncUpdatedQuestions = (all: StructuredQuestion[]) => {
    setAdminQuestions(all);
    onQuestionsUpdated(all.filter((q) => q.enabled !== false));
  };

  const openEditor = (q: StructuredQuestion) => {
    setEditingQuestion({
      ...q,
      hint_levels: [
        q.hint_levels[0] || '',
        q.hint_levels[1] || '',
        q.hint_levels[2] || '',
      ],
      parent_guide: {
        recommended_question: q.parent_guide?.recommended_question || '',
        common_mistake: q.parent_guide?.common_mistake || '',
        next_extension: q.parent_guide?.next_extension || '',
      },
    });
    setEditorInitialStateText(JSON.stringify(q.initial_state || {}, null, 2));
    setEditorSuccessRuleText(JSON.stringify(q.success_rule || {}, null, 2));
    setEditorError('');
  };

  const handleSaveEditedQuestion = async () => {
    if (!editingQuestion) return;
    setEditorError('');
    let parsedInitial: Record<string, unknown>;
    let parsedRule: StructuredQuestion['success_rule'];
    try {
      parsedInitial = JSON.parse(editorInitialStateText || '{}');
    } catch {
      setEditorError('初始状态 initial_state 不是有效的 JSON 格式');
      return;
    }
    try {
      parsedRule = JSON.parse(editorSuccessRuleText || '{}');
    } catch {
      setEditorError('判题规则 success_rule 不是有效的 JSON 格式');
      return;
    }
    const candidate: StructuredQuestion = {
      ...editingQuestion,
      module_name: DOC_MODULE_NAMES[editingQuestion.module_id],
      age_reference: STAGE_AGE_REF[editingQuestion.stage],
      initial_state: parsedInitial,
      success_rule: parsedRule,
    };
    const check = validateStructuredQuestion(candidate);
    if (!check.ok) {
      setEditorError(check.error);
      return;
    }
    setSavingQuestion(true);
    try {
      const res = await upsertAdminQuestion(check.value);
      syncUpdatedQuestions(res.questions);
      setEditingQuestion(null);
      onNotify(`题目「${check.value.title}」已保存并实时生效`, 'success');
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleToggleQuestion = async (q: StructuredQuestion) => {
    try {
      const nextEnabled = q.enabled === false;
      const res = await toggleAdminQuestion(q.question_id, nextEnabled);
      syncUpdatedQuestions(res.questions);
      onNotify(
        nextEnabled ? `已启用「${q.title}」` : `已停用「${q.title}」，前台将不再展示`,
        'dark',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '操作失败', 'warn');
    }
  };

  const handleDuplicateQuestion = (q: StructuredQuestion) => {
    openEditor({
      ...q,
      question_id: `${q.module_id}-${q.stage}-${String(Date.now()).slice(-4)}`,
      title: `${q.title}（变式）`,
    });
  };

  const handleDeleteQuestion = async (qid: string) => {
    try {
      const res = await deleteAdminQuestion(qid);
      syncUpdatedQuestions(res.questions);
      setConfirmDeleteId(null);
      onNotify('已删除该题目');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '删除失败', 'warn');
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(adminQuestions, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `baobaoyang-questions-v1-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`已导出全部 ${adminQuestions.length} 道结构化题目 JSON`, 'success');
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImportJsonText(String(reader.result || ''));
      setImportError('');
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleExecuteImport = async () => {
    setImportError('');
    let parsed: unknown;
    try {
      parsed = JSON.parse(importJsonText);
    } catch {
      setImportError('JSON 解析失败，请检查括号与逗号格式');
      return;
    }
    const list = Array.isArray(parsed) ? parsed : [parsed];
    const validated: StructuredQuestion[] = [];
    for (let i = 0; i < list.length; i++) {
      const check = validateStructuredQuestion(list[i], String(i + 1));
      if (!check.ok) {
        setImportError(check.error);
        return;
      }
      validated.push(check.value);
    }
    setImporting(true);
    try {
      const res = await importAdminQuestions(validated, importMode);
      syncUpdatedQuestions(res.questions);
      setImportModalOpen(false);
      setImportJsonText('');
      onNotify(`成功导入 ${res.importedCount} 道结构化题目并实时生效`, 'success');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : '导入失败');
    } finally {
      setImporting(false);
    }
  };

  const handleResetDefaultBank = async () => {
    try {
      const res = await resetAdminQuestions();
      syncUpdatedQuestions(res.questions);
      setConfirmReset(false);
      onNotify('已恢复内置 48 道四阶六模块标准题库', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '恢复失败', 'warn');
    }
  };

  /* ==================== RENDER: NOT LOGGED IN ==================== */

  if (!authUser) {
    return (
      <div className="max-w-md mx-auto">
        <div className="p-6 sm:p-7 rounded-2xl bg-white border border-[#E6DFD3] space-y-5 shadow-xs">
          <div className="space-y-1.5">
            <h2 className="text-lg sm:text-xl font-extrabold text-[#2D2118] tracking-tight">
              {authMode === 'setup_admin'
                ? '初始化管理员账号'
                : authMode === 'register'
                ? '注册家长账号'
                : '账号登录'}
            </h2>
            <p className="text-xs text-[#6B5B4E] leading-relaxed">
              登录后可跨设备云端同步孩子的能力成长档案、练习进度与自创 1:1 底图。
            </p>
          </div>

          {statusState === 'error' && statusError && (
            <div className="p-3.5 rounded-xl bg-[#FEF3F0] border border-[#F4C4B7] text-xs text-[#A63119] space-y-2">
              <div className="font-semibold leading-relaxed">{statusError}</div>
              <button
                type="button"
                onClick={() => void verifyServerAuthStatus()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#EAB5A6] text-[#A63119] font-bold hover:bg-[#FFF8F6] transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                重新检测服务连接
              </button>
            </div>
          )}

          <div className="inline-flex p-1 rounded-xl bg-[#ECE5D9] text-xs">
            {statusState === 'ready' && adminInitialized === false && (
              <button
                type="button"
                onClick={() => {
                  setAuthMode('setup_admin');
                  setAuthError('');
                }}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
                  authMode === 'setup_admin'
                    ? 'bg-white text-[#C43C20] font-bold shadow-xs'
                    : 'text-[#6B5B4E]'
                }`}
              >
                首次设置管理员
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError('');
              }}
              className={`px-3.5 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
                authMode === 'login'
                  ? 'bg-white text-[#2D2118] font-bold shadow-xs'
                  : 'text-[#6B5B4E]'
              }`}
            >
              账号登录
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError('');
              }}
              className={`px-3.5 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
                authMode === 'register'
                  ? 'bg-white text-[#2D2118] font-bold shadow-xs'
                  : 'text-[#6B5B4E]'
              }`}
            >
              注册家长账号
            </button>
          </div>

          {authMode === 'setup_admin' && statusState === 'ready' && adminInitialized === false && (
            <div className="p-3.5 rounded-xl bg-[#FFFBF2] border border-[#EFE0BC] text-xs text-[#6B4E1B] leading-relaxed">
              <strong>首次启用指引：</strong>
              请设置初始管理员账号与密码，设置完成后此入口将自动锁定。
            </div>
          )}

          <form onSubmit={handleAuthSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#2D2118]">
                {authMode === 'setup_admin'
                  ? '管理员账号'
                  : authMode === 'register'
                  ? '登录账号'
                  : '登录账号'}
              </label>
              <input
                type="text"
                maxLength={24}
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (authError) setAuthError('');
                }}
                placeholder={
                  authMode === 'setup_admin'
                    ? '例如 admin'
                    : authMode === 'register'
                    ? '至少 4 个字符或 2 个汉字，如 乐乐 或 mama01'
                    : '请输入登录账号'
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-sm text-[#2D2118] focus:outline-none focus:border-[#2D2118]"
              />
            </div>

            {authMode !== 'login' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#2D2118]">显示昵称</label>
                <input
                  type="text"
                  maxLength={32}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={authMode === 'setup_admin' ? '例如 抱抱羊教研管理员' : '例如 乐乐妈妈'}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-sm text-[#2D2118] focus:outline-none focus:border-[#2D2118]"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#2D2118]">密码</label>
              <input
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (authError) setAuthError('');
                }}
                placeholder="至少 6 位字符"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-sm text-[#2D2118] focus:outline-none focus:border-[#2D2118]"
              />
            </div>

            {authError && (
              <div className="p-3 rounded-xl bg-[#FEF3F0] border border-[#F4C4B7] text-xs font-semibold text-[#C43C20]">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3 rounded-xl bg-[#2D2118] hover:bg-[#1E1610] disabled:opacity-50 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {authMode === 'setup_admin' ? (
                <>
                  <KeyRound className="w-4 h-4 text-[#F69882]" />
                  {authBusy ? '初始化中...' : '认领并登录管理员后台'}
                </>
              ) : authMode === 'register' ? (
                <>
                  <UserPlus className="w-4 h-4 text-[#F69882]" />
                  {authBusy ? '注册中...' : '创建家长账号'}
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4 text-[#F69882]" />
                  {authBusy ? '验证中...' : '登录账号'}
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  /* ==================== RENDER: LOGGED IN MEMBER ==================== */

  if (authUser.role !== 'admin') {
    const paid = isPaidMember(authUser);
    const purchaseCfg = shopConfig.printPurchase || DEFAULT_PRINT_PURCHASE_CONFIG;
    const purchaseUrl = sanitizeHttpUrl(purchaseCfg.url);
    const activatedDateText = authUser.proActivatedAt
      ? new Date(authUser.proActivatedAt).toLocaleDateString('zh-CN', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        })
      : null;

    const benefitRows = [
      {
        label: 'S1 启蒙阶段全套 1:1 题卡打印',
        free: '免费无限次',
        pro: '终身无限次',
        proHighlight: false,
      },
      {
        label: 'S2–S4「数与数量 (M01)」题卡打印',
        free: '免费无限次',
        pro: '终身无限次',
        proHighlight: false,
      },
      {
        label: '基础套装积木拼搭底图与自创底图',
        free: '免费无限次',
        pro: '终身无限次',
        proHighlight: false,
      },
      {
        label: 'S2–S4 其余五大模块（运算/空间/几何/测量/逻辑）',
        free: '需升级解锁',
        pro: '全套无限次打印',
        proHighlight: true,
      },
      {
        label: '进阶 / 高阶 / 全能套装 1:1 拼搭轮廓底图',
        free: '需升级解锁',
        pro: '全套装无限次打印',
        proHighlight: true,
      },
      {
        label: '后续持续更新的新增题卡与底图',
        free: '仅免费区间',
        pro: '永久免费同步解锁',
        proHighlight: true,
      },
    ];

    return (
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Top Identity & Membership Card */}
        <section
          className={`rounded-2xl border p-6 space-y-5 ${
            paid
              ? 'bg-gradient-to-br from-[#F4FAF6] via-white to-[#FFFBF4] border-[#C6E2D1]'
              : 'bg-white border-[#E6DFD3]'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#EFE9DF]">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {paid ? (
                  <span className="font-bold text-[#2F6B55] inline-flex items-center gap-1">
                    <Crown className="w-4 h-4 text-[#E85334]" />
                    终身打印权益会员
                  </span>
                ) : (
                  <span className="font-semibold text-[#6B5B4E]">家长账号 · 基础免费版</span>
                )}
                <span aria-hidden="true" className="text-[#C8BBA8]">
                  ·
                </span>
                <span className="font-mono text-[#6B5B4E]">@{authUser.username}</span>
              </div>
              <h2 className="text-xl font-extrabold text-[#2D2118]">{authUser.displayName}</h2>
              {paid ? (
                <div className="text-xs text-[#2F6B55] flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    已永久解锁全阶段题卡、全套装底图及后续所有更新题目
                  </span>
                  {authUser.boundVoucherCode && (
                    <>
                      <span aria-hidden="true" className="text-[#9EC4AE]">
                        ·
                      </span>
                      <span className="font-mono text-[#4B6B5C]">
                        绑定兑换码 {authUser.boundVoucherCode}
                        {activatedDateText ? `（${activatedDateText} 激活）` : ''}
                      </span>
                    </>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#6B5B4E]">
                  当前可免费打印 S1 全阶段与 S2–S4「数与数量」题卡；输入 8 位兑换码即可一次开通终身全题库打印。
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAccountSettingsOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#E2D8C8] text-xs font-semibold text-[#2D2118] inline-flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#E85334]" />
                修改昵称 / 密码
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="px-3.5 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#EFE9DF] border border-[#E2D8C8] text-xs font-semibold text-[#5E4E41] inline-flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                退出登录
              </button>
            </div>
          </div>

          {/* Voucher Redemption Box (prominent for Free Users) */}
          {!paid && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div className="lg:col-span-7 p-4 sm:p-5 rounded-xl bg-[#FAF8F5] border border-[#E6DFD3] space-y-3">
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#2D2118]">
                  <Ticket className="w-4 h-4 text-[#E85334]" />
                  输入 8 位兑换码 · 立即开通终身打印权益
                </div>
                <p className="text-xs text-[#6B5B4E] leading-relaxed">
                  在店铺下单获取 8 位兑换码后填入下方，验证通过即刻绑定至当前账号，永久无限次打印全部现有与后续新增题卡。
                </p>
                <form onSubmit={handleMemberRedeemVoucher} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    maxLength={12}
                    value={voucherInput}
                    onChange={(e) => {
                      setVoucherInput(e.target.value.toUpperCase());
                      if (voucherError) setVoucherError('');
                    }}
                    placeholder="输入 8 位兑换码（如 8K3M9P2X）"
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-[#DFD5C5] font-mono text-sm font-bold tracking-widest text-[#2D2118] focus:outline-none focus:border-[#2D2118]"
                  />
                  <button
                    type="submit"
                    disabled={redeemingVoucher || !voucherInput.trim()}
                    className="px-5 py-2.5 rounded-xl bg-[#2D2118] hover:bg-[#1E1610] disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap transition-colors"
                  >
                    {redeemingVoucher ? '核验激活中...' : '立即激活权益'}
                  </button>
                </form>
                {voucherError && (
                  <div className="p-2.5 rounded-xl bg-[#FEF3F0] border border-[#F4C4B7] text-xs font-semibold text-[#C43C20]">
                    {voucherError}
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 p-4 sm:p-5 rounded-xl bg-[#FFF7F3] border border-[#F4D5C8] flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#2D2118]">
                    <Sparkles className="w-4 h-4 text-[#E85334]" />
                    还没有兑换码？
                  </div>
                  <p className="text-xs text-[#6B5B4E] leading-relaxed">
                    {purchaseCfg.subtitle || DEFAULT_PRINT_PURCHASE_CONFIG.subtitle}
                  </p>
                </div>
                {purchaseUrl ? (
                  <a
                    href={purchaseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-4 rounded-xl bg-[#E85334] hover:bg-[#D44426] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span>{purchaseCfg.buttonText || DEFAULT_PRINT_PURCHASE_CONFIG.buttonText}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <div className="text-[11px] text-[#8A7968] leading-relaxed">
                    请联系抱抱羊官方店铺客服获取专属 8 位兑换码，拿到后直接在左侧激活即可。
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Free vs Paid Entitlement Comparison Table */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#2D2118]">免费版 vs 终身打印权益对比</h3>
              <span className="text-[11px] text-[#7D6C5D]">一次兑换 · 终身有效 · 无续费</span>
            </div>
            <div className="overflow-x-auto border border-[#EFE9DF] rounded-xl bg-white">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAF8F5] text-[#6B5B4E] border-b border-[#EFE9DF]">
                    <th className="py-2.5 px-3.5 font-bold">功能与题卡范围</th>
                    <th className="py-2.5 px-3 font-bold text-center">基础免费版</th>
                    <th className="py-2.5 px-3.5 font-bold text-center text-[#2F6B55]">
                      终身打印会员
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EDE3]">
                  {benefitRows.map((row) => (
                    <tr key={row.label}>
                      <td className="py-2.5 px-3.5 font-medium text-[#2D2118]">{row.label}</td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        {row.proHighlight ? (
                          <span className="inline-flex items-center gap-1 text-[#9A8978]">
                            <Lock className="w-3 h-3" />
                            {row.free}
                          </span>
                        ) : (
                          <span className="text-[#5E4E41]">{row.free}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 text-center whitespace-nowrap font-bold text-[#2F6B55]">
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {row.pro}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Cloud Progress Sync Section */}
        <section className="bg-white rounded-2xl border border-[#E6DFD3] p-6 space-y-4">
          <div className="text-sm font-extrabold text-[#2D2118]">跨设备学习档案云同步</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-2">
              <div className="text-sm font-bold text-[#2D2118]">同步当前进度到云端</div>
              <p className="text-xs text-[#6B5B4E] leading-relaxed">
                将当前浏览器里的答题掌握状态、阶段练习正确率、L1–L3 观察评估及自创 1:1 底图保存到云端。
              </p>
              <button
                type="button"
                disabled={syncBusy}
                onClick={handlePushProgress}
                className="mt-1 px-4 py-2 rounded-xl bg-[#2D2118] hover:bg-[#1E1610] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Cloud className="w-3.5 h-3.5" />
                {syncBusy ? '同步中...' : '同步当前进度到云端'}
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-2">
              <div className="text-sm font-bold text-[#2D2118]">从云端恢复档案</div>
              <p className="text-xs text-[#6B5B4E] leading-relaxed">
                更换手机或平板后，一键拉取您账号下最新保存的儿童数学学习进度。
              </p>
              <button
                type="button"
                disabled={syncBusy}
                onClick={handlePullProgress}
                className="mt-1 px-4 py-2 rounded-xl bg-white hover:bg-[#F3EFE8] border border-[#DFD5C5] text-[#2D2118] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                拉取云端档案
              </button>
            </div>
          </div>
        </section>

        <AccountSettingsModal
          open={accountSettingsOpen}
          authUser={authUser}
          onClose={() => setAccountSettingsOpen(false)}
          onAuthUpdated={(nextUser) => onAuthChange(nextUser)}
          onNotify={onNotify}
        />
      </div>
    );
  }

  /* ==================== RENDER: LOGGED IN ADMIN CONSOLE ==================== */

  return (
    <div className="space-y-5">
      {/* Admin Header Strip */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E6DFD3] flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5B4E]">
            <span className="font-bold text-[#E85334] inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              管理员后台配置中心
            </span>
            <span aria-hidden="true">·</span>
            <span>{authUser.displayName} (@{authUser.username})</span>
            <span aria-hidden="true">·</span>
            <span>
              {storageBackend === 'cloudflare_d1' ? 'Cloudflare D1 已连接' : '本地服务端持久化'}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#2D2118]">
            卡券发卡、用户权限、题库与选购套装管理
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap p-1 rounded-xl bg-[#ECE5D9] text-xs gap-0.5">
            <button
              type="button"
              onClick={() => setAdminTab('vouchers')}
              className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                adminTab === 'vouchers'
                  ? 'bg-white text-[#2D2118] font-bold shadow-xs'
                  : 'text-[#6B5B4E]'
              }`}
            >
              <Ticket className="w-3.5 h-3.5 text-[#E85334]" />
              兑换卡券（{adminVouchers.length}）
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('users')}
              className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                adminTab === 'users'
                  ? 'bg-white text-[#2D2118] font-bold shadow-xs'
                  : 'text-[#6B5B4E]'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-[#2F6B55]" />
              用户账号（{adminUsers.length}）
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('questions')}
              className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                adminTab === 'questions'
                  ? 'bg-white text-[#2D2118] font-bold shadow-xs'
                  : 'text-[#6B5B4E]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 text-[#2F6B55]" />
              题目库（{adminQuestions.length}）
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('shop')}
              className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                adminTab === 'shop'
                  ? 'bg-white text-[#2D2118] font-bold shadow-xs'
                  : 'text-[#6B5B4E]'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#E85334]" />
              选购套装
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAccountSettingsOpen(true)}
            className="px-3 py-2 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#E2D8C8] text-xs font-semibold text-[#2D2118] inline-flex items-center gap-1"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#E85334]" />
            改昵称/密码
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="px-3 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#EFE9DF] border border-[#E2D8C8] text-xs font-semibold text-[#5E4E41] inline-flex items-center gap-1"
          >
            <LogOut className="w-3.5 h-3.5" />
            退出
          </button>
        </div>
      </div>

      <AccountSettingsModal
        open={accountSettingsOpen}
        authUser={authUser}
        onClose={() => setAccountSettingsOpen(false)}
        onAuthUpdated={(nextUser) => onAuthChange(nextUser)}
        onNotify={onNotify}
      />

      {/* ==================== ADMIN TAB: VOUCHERS & PURCHASE LINK ==================== */}
      {adminTab === 'vouchers' && (
        <AdminVouchersPanel
          shopConfig={shopConfig}
          vouchers={adminVouchers}
          loading={loadingVouchers}
          onRefresh={refreshAdminVouchers}
          onVouchersChange={setAdminVouchers}
          onShopConfigUpdated={onShopConfigUpdated}
          onNotify={onNotify}
        />
      )}

      {/* ==================== ADMIN TAB: USERS MANAGEMENT ==================== */}
      {adminTab === 'users' && (
        <AdminUsersPanel
          currentAdminId={authUser.id}
          users={adminUsers}
          vouchers={adminVouchers}
          loading={loadingUsers}
          onRefresh={async () => {
            await Promise.all([refreshAdminUsers(), refreshAdminVouchers()]);
          }}
          onUsersAndVouchersChange={(nextUsers, nextVouchers) => {
            setAdminUsers(nextUsers);
            if (nextVouchers) setAdminVouchers(nextVouchers);
          }}
          onNotify={onNotify}
        />
      )}

      {/* ==================== ADMIN TAB 1: SHOP CONFIGURATION ==================== */}
      {adminTab === 'shop' && (
        <div className="space-y-5">
          {/* Master Visibility Toggle Card */}
          <div className="p-5 rounded-2xl bg-white border border-[#E6DFD3] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 max-w-2xl">
              <div className="text-sm font-extrabold text-[#2D2118]">
                前台是否展示「选购套装」引导入口
              </div>
              <p className="text-xs text-[#6B5B4E] leading-relaxed">
                关闭时（默认推荐用于前期纯体验阶段），将自动隐藏顶部导航「选购套装」按钮、页脚套装对比入口，以及实验室/自由拼搭/打印中心内的实体购买引导卡片；开启后立即按下方套装信息与平台链接全站展示。
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                role="switch"
                aria-checked={draftShop.enabled}
                onClick={() => setDraftShop((prev) => ({ ...prev, enabled: !prev.enabled }))}
                className={`relative w-14 h-8 rounded-full transition-colors ${
                  draftShop.enabled ? 'bg-[#2F6B55]' : 'bg-[#D3C8B8]'
                }`}
              >
                <span
                  className={`absolute top-1 left-1 w-6 h-6 rounded-full bg-white shadow-sm transition-transform ${
                    draftShop.enabled ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
              <span
                className={`text-xs font-bold ${
                  draftShop.enabled ? 'text-[#2F6B55]' : 'text-[#8A7968]'
                }`}
              >
                {draftShop.enabled ? '已开启展示' : '已隐藏（专注体验）'}
              </span>
            </div>
          </div>

          {/* Global Drawer Copy */}
          <div className="p-5 rounded-2xl bg-white border border-[#E6DFD3] grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#2D2118]">选购抽屉标题</label>
              <input
                type="text"
                value={draftShop.drawerTitle}
                onChange={(e) => setDraftShop((p) => ({ ...p, drawerTitle: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-xs sm:text-sm text-[#2D2118]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#2D2118]">双套对比选购建议文案</label>
              <input
                type="text"
                value={draftShop.comparisonTip}
                onChange={(e) => setDraftShop((p) => ({ ...p, comparisonTip: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-xs sm:text-sm text-[#2D2118]"
              />
            </div>
          </div>

          {/* Per-Kit Cards */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {draftShop.kits.map((kit, kitIdx) => (
              <div
                key={kit.id}
                className="p-5 rounded-2xl bg-white border border-[#E6DFD3] space-y-4"
              >
                <div className="flex items-center justify-between border-b border-[#EFE9DF] pb-3">
                  <div>
                    <div className="text-[11px] font-mono text-[#8A7968]">套装编码：{kit.id}</div>
                    <h3 className="text-base font-extrabold text-[#2D2118]">{kit.name}</h3>
                  </div>
                  <span className="text-xs font-mono text-[#6B5B4E]">
                    实木共 {kit.totalCount} 块
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1">
                    <label className="font-bold text-[#5E4E41]">套装名称</label>
                    <input
                      type="text"
                      value={kit.name}
                      onChange={(e) => updateKitField(kitIdx, { name: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-[#5E4E41]">参考价格</label>
                    <input
                      type="text"
                      value={kit.priceText}
                      onChange={(e) => updateKitField(kitIdx, { priceText: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-[#5E4E41]">适龄范围</label>
                    <input
                      type="text"
                      value={kit.ageRange}
                      onChange={(e) => updateKitField(kitIdx, { ageRange: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-[#5E4E41]">礼盒规格说明</label>
                    <input
                      type="text"
                      value={kit.boxSpec}
                      onChange={(e) => updateKitField(kitIdx, { boxSpec: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8]"
                    />
                  </div>
                </div>

                <div className="space-y-1 text-xs">
                  <label className="font-bold text-[#5E4E41]">套装卖点简介</label>
                  <textarea
                    rows={2}
                    value={kit.consumerSummary}
                    onChange={(e) => updateKitField(kitIdx, { consumerSummary: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] leading-relaxed"
                  />
                </div>

                {/* Store Purchase Channels */}
                <div className="space-y-2.5 pt-2 border-t border-[#EFE9DF]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#2D2118]">
                      外部购买平台跳转链接（{kit.storeLinks.length}）
                    </span>
                    <button
                      type="button"
                      onClick={() => addStoreLink(kitIdx)}
                      className="text-xs font-semibold text-[#2F6B55] hover:underline inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      添加平台链接
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {kit.storeLinks.map((ch, linkIdx) => {
                      const urlValid = Boolean(sanitizeHttpUrl(ch.url));
                      return (
                        <div
                          key={linkIdx}
                          className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-2 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <select
                              value={ch.platform}
                              onChange={(e) =>
                                updateStoreLink(kitIdx, linkIdx, {
                                  platform: e.target.value as StoreChannel['platform'],
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DFD5C5] text-xs"
                            >
                              <option value="tmall">天猫</option>
                              <option value="jd">京东</option>
                              <option value="xiaohongshu">小红书</option>
                              <option value="wechat">微信小店</option>
                              <option value="custom">自定义平台</option>
                            </select>
                            <input
                              type="text"
                              value={ch.label}
                              onChange={(e) =>
                                updateStoreLink(kitIdx, linkIdx, { label: e.target.value })
                              }
                              placeholder="平台展示名称"
                              className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#DFD5C5]"
                            />
                            <button
                              type="button"
                              aria-label="删除该渠道"
                              onClick={() => removeStoreLink(kitIdx, linkIdx)}
                              className="p-1.5 rounded-lg text-[#A24E37] hover:bg-[#FDF2EE]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="url"
                              value={ch.url}
                              onChange={(e) =>
                                updateStoreLink(kitIdx, linkIdx, { url: e.target.value })
                              }
                              placeholder="https://..."
                              className={`px-2.5 py-1.5 rounded-lg bg-white border font-mono text-[11px] ${
                                urlValid ? 'border-[#DFD5C5]' : 'border-[#E85334]'
                              }`}
                            />
                            <input
                              type="text"
                              value={ch.copyCode}
                              onChange={(e) =>
                                updateStoreLink(kitIdx, linkIdx, { copyCode: e.target.value })
                              }
                              placeholder="淘口令 / 搜索词"
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DFD5C5] text-[11px]"
                            />
                          </div>
                          {!urlValid && (
                            <div className="text-[11px] text-[#C43C20]">
                              链接必须以 https:// 或 http:// 开头
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingShop}
              onClick={handleSaveShopConfig}
              className="px-6 py-3 rounded-xl bg-[#E85334] hover:bg-[#D14225] disabled:opacity-50 text-white text-sm font-bold inline-flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              {savingShop ? '正在保存...' : '保存套装配置并立即生效'}
            </button>
          </div>
        </div>
      )}

      {/* ==================== ADMIN TAB 2: QUESTION BANK MANAGEMENT ==================== */}
      {adminTab === 'questions' && (
        <div className="space-y-4">
          {/* Filters & Bulk Actions Bar */}
          <div className="p-4 rounded-2xl bg-white border border-[#E6DFD3] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#8A7968] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="搜索题号、标题或知识点..."
                    className="pl-8 pr-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-xs w-52"
                  />
                </div>

                <select
                  value={filterModule}
                  onChange={(e) => setFilterModule(e.target.value as 'all' | DocModuleId)}
                  className="px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8]"
                >
                  <option value="all">全部模块</option>
                  {DOC_MODULES.map((m) => (
                    <option key={m} value={m}>
                      {m} {DOC_MODULE_NAMES[m]}
                    </option>
                  ))}
                </select>

                <select
                  value={filterStage}
                  onChange={(e) => setFilterStage(e.target.value as 'all' | StageId)}
                  className="px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8]"
                >
                  <option value="all">全部阶段</option>
                  {STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s} ({STAGE_AGE_REF[s]})
                    </option>
                  ))}
                </select>

                <select
                  value={filterStatus}
                  onChange={(e) =>
                    setFilterStatus(e.target.value as 'all' | 'enabled' | 'disabled')
                  }
                  className="px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8]"
                >
                  <option value="all">全部状态</option>
                  <option value="enabled">仅已启用</option>
                  <option value="disabled">仅已停用</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditor(createBlankQuestion())}
                  className="px-3.5 py-2 rounded-xl bg-[#E85334] hover:bg-[#D14225] text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  新建题目
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImportError('');
                    setImportModalOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#2D2118] hover:bg-[#1E1610] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  导入 JSON
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="px-3 py-2 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#E2D8C8] text-[#2D2118] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  导出 JSON
                </button>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="px-3 py-2 rounded-xl bg-[#FAF8F5] hover:bg-[#EFE9DF] border border-[#E2D8C8] text-[#6B5B4E] text-xs font-medium"
                  >
                    恢复默认题库
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleResetDefaultBank}
                      className="px-2.5 py-2 rounded-xl bg-[#C43C20] text-white text-xs font-bold"
                    >
                      确认覆盖恢复 48 题
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-2 py-2 rounded-xl bg-white border border-[#E2D8C8] text-xs text-[#6B5B4E]"
                    >
                      取消
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="text-[11px] text-[#8A7968] font-mono tabular-nums">
              共筛选出 {filteredQuestions.length} 道题（题库总计 {adminQuestions.length} 道，当前启用{' '}
              {adminQuestions.filter((q) => q.enabled !== false).length} 道）
            </div>
          </div>

          {/* Questions List Table */}
          <div className="rounded-2xl bg-white border border-[#E6DFD3] overflow-x-auto">
            {loadingQuestions ? (
              <div className="p-8 text-center text-xs text-[#8A7968]">正在加载题库...</div>
            ) : filteredQuestions.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#8A7968]">
                没有匹配的题目，可放宽筛选条件或点击「新建题目 / 导入 JSON」。
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[780px] text-xs">
                <thead>
                  <tr className="bg-[#FAF8F5] border-b border-[#EFE9DF] text-[#6B5B4E]">
                    <th className="py-3 px-4 font-semibold">题号与名称</th>
                    <th className="py-3 px-3 font-semibold">模块 · 阶段 · 难度</th>
                    <th className="py-3 px-3 font-semibold">主知识点</th>
                    <th className="py-3 px-3 font-semibold">交互题型</th>
                    <th className="py-3 px-3 font-semibold">状态</th>
                    <th className="py-3 px-4 font-semibold text-right">管理操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EDE3]">
                  {filteredQuestions.map((q) => {
                    const isEnabled = q.enabled !== false;
                    return (
                      <tr key={q.question_id} className="hover:bg-[#FDFBF8]">
                        <td className="py-3 px-4">
                          <div className="font-bold text-[#2D2118]">{q.title}</div>
                          <div className="text-[11px] font-mono text-[#8A7968]">{q.question_id}</div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-[#5E4E41] font-mono">
                          {q.module_id} · {q.stage} · {q.difficulty}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-mono text-[#2D2118]">{q.knowledge_id}</div>
                          <div className="text-[11px] text-[#6B5B4E] truncate max-w-[160px]">
                            {q.knowledge_name}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[#5E4E41] whitespace-nowrap">
                          {INTERACTION_LABELS[q.interaction.type] || q.interaction.type}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleToggleQuestion(q)}
                            className={`px-2.5 py-1 rounded-lg font-semibold border transition-colors ${
                              isEnabled
                                ? 'bg-[#EDF5F1] border-[#B7D8C9] text-[#235341]'
                                : 'bg-[#F5F1EB] border-[#DFD5C5] text-[#8A7968]'
                            }`}
                          >
                            {isEnabled ? '已启用' : '已停用'}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditor(q)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#FAF8F5] hover:bg-[#EFE9DF] border border-[#E2D8C8] text-[#2D2118] font-semibold inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3 h-3" />
                              编辑
                            </button>
                            <button
                              type="button"
                              title="复制为新变式"
                              onClick={() => handleDuplicateQuestion(q)}
                              className="p-1.5 rounded-lg bg-[#FAF8F5] hover:bg-[#EFE9DF] border border-[#E2D8C8] text-[#5E4E41]"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            {confirmDeleteId === q.question_id ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteQuestion(q.question_id)}
                                className="px-2 py-1.5 rounded-lg bg-[#C43C20] text-white font-bold"
                              >
                                确认删
                              </button>
                            ) : (
                              <button
                                type="button"
                                title="删除题目"
                                onClick={() => setConfirmDeleteId(q.question_id)}
                                className="p-1.5 rounded-lg bg-[#FDF2EE] hover:bg-[#F9E2DA] border border-[#F0CFC4] text-[#A24E37]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODAL: VISUAL QUESTION EDITOR ==================== */}
      {editingQuestion && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[90vh] bg-[#FAF8F5] rounded-2xl border border-[#E6DFD3] shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 bg-white border-b border-[#EFE9DF] flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-extrabold text-[#2D2118]">
                编辑结构化题目（V1.0 规范）
              </h3>
              <button
                type="button"
                onClick={() => setEditingQuestion(null)}
                className="p-1.5 rounded-full hover:bg-[#F3EFE8] text-[#6B5B4E]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#2D2118]">题目 ID (唯一)</label>
                  <input
                    type="text"
                    value={editingQuestion.question_id}
                    onChange={(e) =>
                      setEditingQuestion((p) => (p ? { ...p, question_id: e.target.value } : p))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2D8C8] font-mono"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="font-bold text-[#2D2118]">题目标题</label>
                  <input
                    type="text"
                    value={editingQuestion.title}
                    onChange={(e) =>
                      setEditingQuestion((p) => (p ? { ...p, title: e.target.value } : p))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2D8C8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#2D2118]">模块</label>
                  <select
                    value={editingQuestion.module_id}
                    onChange={(e) => {
                      const mod = e.target.value as DocModuleId;
                      const firstNode = getKnowledgeByModule(mod)[0];
                      setEditingQuestion((p) =>
                        p
                          ? {
                              ...p,
                              module_id: mod,
                              module_name: DOC_MODULE_NAMES[mod],
                              knowledge_id: firstNode?.id || `${mod}-01`,
                              knowledge_name: firstNode?.level3 || '',
                            }
                          : p,
                      );
                    }}
                    className="w-full px-2.5 py-2 rounded-xl bg-white border border-[#E2D8C8]"
                  >
                    {DOC_MODULES.map((m) => (
                      <option key={m} value={m}>
                        {m} {DOC_MODULE_NAMES[m]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#2D2118]">认知阶段</label>
                  <select
                    value={editingQuestion.stage}
                    onChange={(e) =>
                      setEditingQuestion((p) =>
                        p ? { ...p, stage: e.target.value as StageId } : p,
                      )
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-white border border-[#E2D8C8]"
                  >
                    {STAGES.map((s) => (
                      <option key={s} value={s}>
                        {s} ({STAGE_AGE_REF[s]})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#2D2118]">任务难度</label>
                  <select
                    value={editingQuestion.difficulty}
                    onChange={(e) =>
                      setEditingQuestion((p) =>
                        p ? { ...p, difficulty: e.target.value as QuestionDifficulty } : p,
                      )
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-white border border-[#E2D8C8]"
                  >
                    {DIFFICULTIES.map((d) => (
                      <option key={d} value={d}>
                        {DIFFICULTY_META[d].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#2D2118]">交互题型</label>
                  <select
                    value={editingQuestion.interaction.type}
                    onChange={(e) =>
                      setEditingQuestion((p) =>
                        p
                          ? {
                              ...p,
                              interaction: {
                                ...p.interaction,
                                type: e.target.value as QuestionInteractionType,
                              },
                            }
                          : p,
                      )
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-white border border-[#E2D8C8]"
                  >
                    {INTERACTION_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {INTERACTION_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#2D2118]">主知识点（三级图谱）</label>
                <select
                  value={editingQuestion.knowledge_id}
                  onChange={(e) => {
                    const node = KNOWLEDGE_GRAPH.find((k) => k.id === e.target.value);
                    setEditingQuestion((p) =>
                      p
                        ? {
                            ...p,
                            knowledge_id: e.target.value,
                            knowledge_name: node?.level3 || e.target.value,
                          }
                        : p,
                    );
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2D8C8]"
                >
                  {getKnowledgeByModule(editingQuestion.module_id).map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.id} · {k.level1} / {k.level2} / {k.level3}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#2D2118]">情境故事（给孩子听）</label>
                  <textarea
                    rows={2}
                    value={editingQuestion.story}
                    onChange={(e) =>
                      setEditingQuestion((p) => (p ? { ...p, story: e.target.value } : p))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2D8C8]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#2D2118]">儿童友好指令（要做什么）</label>
                  <textarea
                    rows={2}
                    value={editingQuestion.instruction}
                    onChange={(e) =>
                      setEditingQuestion((p) => (p ? { ...p, instruction: e.target.value } : p))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2D8C8]"
                  />
                </div>
              </div>

              {/* 3-Level Progressive Hints */}
              <div className="p-3.5 rounded-xl bg-white border border-[#E6DFD3] space-y-2">
                <div className="font-bold text-[#2D2118]">三级渐进提示（观察 → 方向 → 关键线索）</div>
                {[0, 1, 2].map((idx) => (
                  <input
                    key={idx}
                    type="text"
                    value={editingQuestion.hint_levels[idx] || ''}
                    onChange={(e) => {
                      const nextHints = [...editingQuestion.hint_levels];
                      nextHints[idx] = e.target.value;
                      setEditingQuestion((p) => (p ? { ...p, hint_levels: nextHints } : p));
                    }}
                    placeholder={`第 ${idx + 1} 级提示`}
                    className="w-full px-3 py-1.5 rounded-lg bg-[#FAF8F5] border border-[#E2D8C8]"
                  />
                ))}
              </div>

              {/* Feedback & Parent Guide */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#2F6B55]">答对鼓励反馈</label>
                  <input
                    type="text"
                    value={editingQuestion.feedback.success}
                    onChange={(e) =>
                      setEditingQuestion((p) =>
                        p ? { ...p, feedback: { ...p.feedback, success: e.target.value } } : p,
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2D8C8]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#C43C20]">错误温和引导</label>
                  <input
                    type="text"
                    value={editingQuestion.feedback.invalid}
                    onChange={(e) =>
                      setEditingQuestion((p) =>
                        p ? { ...p, feedback: { ...p.feedback, invalid: e.target.value } } : p,
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2D8C8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#2D2118]">家长推荐提问</label>
                  <input
                    type="text"
                    value={editingQuestion.parent_guide?.recommended_question || ''}
                    onChange={(e) =>
                      setEditingQuestion((p) =>
                        p
                          ? {
                              ...p,
                              parent_guide: {
                                recommended_question: e.target.value,
                                common_mistake: p.parent_guide?.common_mistake || '',
                                next_extension: p.parent_guide?.next_extension || '',
                              },
                            }
                          : p,
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2D8C8]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#2D2118]">真理解判断标准</label>
                  <input
                    type="text"
                    value={editingQuestion.assessment.mastery_evidence}
                    onChange={(e) =>
                      setEditingQuestion((p) =>
                        p
                          ? {
                              ...p,
                              assessment: { ...p.assessment, mastery_evidence: e.target.value },
                            }
                          : p,
                      )
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2D8C8]"
                  />
                </div>
              </div>

              {/* Advanced JSON State & Rule */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#2D2118]">初始状态 JSON (initial_state)</label>
                  <textarea
                    rows={5}
                    value={editorInitialStateText}
                    onChange={(e) => setEditorInitialStateText(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2D8C8] font-mono text-[11px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#2D2118]">判题规则 JSON (success_rule)</label>
                  <textarea
                    rows={5}
                    value={editorSuccessRuleText}
                    onChange={(e) => setEditorSuccessRuleText(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2D8C8] font-mono text-[11px]"
                  />
                </div>
              </div>

              {editorError && (
                <div className="p-3 rounded-xl bg-[#FEF3F0] border border-[#F4C4B7] text-[#C43C20] font-semibold">
                  {editorError}
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-white border-t border-[#EFE9DF] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingQuestion(null)}
                className="px-4 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-xs font-semibold text-[#5E4E41]"
              >
                取消
              </button>
              <button
                type="button"
                disabled={savingQuestion}
                onClick={handleSaveEditedQuestion}
                className="px-5 py-2 rounded-xl bg-[#E85334] hover:bg-[#D14225] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                {savingQuestion ? '保存中...' : '保存题目'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: JSON BULK IMPORT ==================== */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-[#FAF8F5] rounded-2xl border border-[#E6DFD3] shadow-2xl overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 bg-white border-b border-[#EFE9DF] flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-extrabold text-[#2D2118]">
                批量导入结构化题目 JSON（符合文档 V1.0 格式）
              </h3>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#F3EFE8] text-[#6B5B4E]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex p-1 rounded-xl bg-[#ECE5D9]">
                  <button
                    type="button"
                    onClick={() => setImportMode('merge')}
                    className={`px-3 py-1.5 rounded-lg ${
                      importMode === 'merge' ? 'bg-white font-bold text-[#2D2118]' : 'text-[#6B5B4E]'
                    }`}
                  >
                    增量合并（同 ID 覆盖，新 ID 追加）
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMode('replace')}
                    className={`px-3 py-1.5 rounded-lg ${
                      importMode === 'replace'
                        ? 'bg-white font-bold text-[#C43C20]'
                        : 'text-[#6B5B4E]'
                    }`}
                  >
                    整库替换
                  </button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-white border border-[#E2D8C8] font-semibold text-[#2D2118] inline-flex items-center gap-1"
                >
                  <Upload className="w-3.5 h-3.5" />
                  选择本地 .json 文件
                </button>
              </div>

              <textarea
                rows={10}
                value={importJsonText}
                onChange={(e) => setImportJsonText(e.target.value)}
                placeholder='请粘贴 JSON 数组或单题 JSON 对象（先点一次「导出 JSON」即可查看完整字段示例）'
                className="w-full p-3 rounded-xl bg-white border border-[#E2D8C8] font-mono text-[11px]"
              />

              {importError && (
                <div className="p-3 rounded-xl bg-[#FEF3F0] border border-[#F4C4B7] text-[#C43C20] font-semibold">
                  {importError}
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-white border-t border-[#EFE9DF] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-xs font-semibold text-[#5E4E41]"
              >
                取消
              </button>
              <button
                type="button"
                disabled={importing || !importJsonText.trim()}
                onClick={handleExecuteImport}
                className="px-5 py-2 rounded-xl bg-[#2D2118] hover:bg-[#1E1610] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {importing ? '校验并导入中...' : '校验并立即导入'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
