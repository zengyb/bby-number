import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Ticket,
  XCircle,
} from 'lucide-react';
import { PrintPurchaseConfig, ShopConfig, VoucherRecord, VoucherStatus } from '../types/moduwood';
import {
  generateAdminVouchers,
  sanitizeHttpUrl,
  saveAdminPrintPurchaseConfig,
  updateAdminVoucherStatus,
} from '../utils/apiClient';
import { DEFAULT_PRINT_PURCHASE_CONFIG } from '../utils/entitlements';

interface AdminVouchersPanelProps {
  shopConfig: ShopConfig;
  vouchers: VoucherRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onVouchersChange: (vouchers: VoucherRecord[]) => void;
  onShopConfigUpdated: (nextConfig: ShopConfig) => void;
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

function escapeCsvCell(value: string): string {
  const str = String(value ?? '');
  // Guard against spreadsheet formula injection when exporting user/admin free-text
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function triggerTextDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const STATUS_LABEL: Record<VoucherStatus, string> = {
  active: '待使用（已启用）',
  used: '已绑定使用',
  revoked: '已作废',
};

export const AdminVouchersPanel: React.FC<AdminVouchersPanelProps> = ({
  shopConfig,
  vouchers,
  loading,
  onRefresh,
  onVouchersChange,
  onShopConfigUpdated,
  onNotify,
}) => {
  // 1) Universal E-Commerce Purchase Link Config
  const [purchaseDraft, setPurchaseDraft] = useState<PrintPurchaseConfig>(
    () => shopConfig.printPurchase || DEFAULT_PRINT_PURCHASE_CONFIG,
  );
  const [savingPurchase, setSavingPurchase] = useState(false);

  useEffect(() => {
    setPurchaseDraft(shopConfig.printPurchase || DEFAULT_PRINT_PURCHASE_CONFIG);
  }, [shopConfig.printPurchase]);

  // 2) Batch Generator
  const [genCount, setGenCount] = useState<number>(20);
  const [batchNote, setBatchNote] = useState<string>('');
  const [generating, setGenerating] = useState(false);
  const [lastBatch, setLastBatch] = useState<VoucherRecord[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // 3) Ledger Filters & Row Busy
  const [statusFilter, setStatusFilter] = useState<'all' | VoucherStatus>('all');
  const [batchFilter, setBatchFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [updatingCode, setUpdatingCode] = useState<string | null>(null);

  const sanitizedPreviewUrl = sanitizeHttpUrl(purchaseDraft.url);
  const urlHasError = Boolean(purchaseDraft.url.trim()) && !sanitizedPreviewUrl;

  const stats = useMemo(() => {
    let active = 0;
    let used = 0;
    let revoked = 0;
    for (const v of vouchers) {
      if (v.status === 'active') active += 1;
      else if (v.status === 'used') used += 1;
      else if (v.status === 'revoked') revoked += 1;
    }
    return { total: vouchers.length, active, used, revoked };
  }, [vouchers]);

  const batchOptions = useMemo(() => {
    const set = new Set<string>();
    for (const v of vouchers) {
      if (v.batchNote) set.add(v.batchNote);
    }
    return Array.from(set);
  }, [vouchers]);

  const filteredVouchers = useMemo(() => {
    const kw = searchTerm.trim().toLowerCase();
    return vouchers.filter((v) => {
      if (statusFilter !== 'all' && v.status !== statusFilter) return false;
      if (batchFilter !== 'all' && (v.batchNote || '') !== batchFilter) return false;
      if (kw) {
        const hay = `${v.code} ${v.batchNote || ''} ${v.boundUsername || ''}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [vouchers, statusFilter, batchFilter, searchTerm]);

  const handleSavePurchaseConfig = async () => {
    if (urlHasError) {
      onNotify('购买链接必须以 http:// 或 https:// 开头', 'warn');
      return;
    }
    setSavingPurchase(true);
    try {
      const res = await saveAdminPrintPurchaseConfig({
        url: purchaseDraft.url.trim(),
        buttonText: purchaseDraft.buttonText.trim() || DEFAULT_PRINT_PURCHASE_CONFIG.buttonText,
        subtitle: purchaseDraft.subtitle.trim() || DEFAULT_PRINT_PURCHASE_CONFIG.subtitle,
      });
      onShopConfigUpdated(res.shopConfig);
      onNotify('打印权益电商购买链接已保存，前台弹窗立即生效', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '保存购买链接失败', 'warn');
    } finally {
      setSavingPurchase(false);
    }
  };

  const handleGenerateBatch = async () => {
    const count = Math.max(1, Math.min(500, Math.floor(Number(genCount) || 0)));
    setGenerating(true);
    try {
      const res = await generateAdminVouchers({
        count,
        batchNote: batchNote.trim(),
      });
      setLastBatch(res.created);
      onVouchersChange(res.vouchers);
      onNotify(`已成功生成 ${res.created.length} 枚 8 位唯一兑换码，可直接导出至电商自动发货`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '批量生成失败', 'warn');
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleVoucherStatus = async (
    code: string,
    nextStatus: Extract<VoucherStatus, 'active' | 'revoked'>,
  ) => {
    setUpdatingCode(code);
    try {
      const res = await updateAdminVoucherStatus(code, nextStatus);
      onVouchersChange(res.vouchers);
      onNotify(
        nextStatus === 'revoked' ? `兑换码 ${code} 已作废` : `兑换码 ${code} 已重新启用`,
        'success',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '更新状态失败', 'warn');
    } finally {
      setUpdatingCode(null);
    }
  };

  const copyText = async (text: string, key: string, successMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(key);
      onNotify(successMsg, 'success');
      window.setTimeout(() => setCopiedCode((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      onNotify('当前浏览器未授权剪贴板，请使用导出 TXT 功能', 'warn');
    }
  };

  const exportTxt = (rows: VoucherRecord[], prefix: string) => {
    if (rows.length === 0) {
      onNotify('当前没有可导出的兑换码', 'warn');
      return;
    }
    const content = rows.map((r) => r.code).join('\n');
    const stamp = new Date().toISOString().slice(0, 10);
    triggerTextDownload(`${prefix}_${rows.length}条_${stamp}.txt`, content, 'text/plain;charset=utf-8');
    onNotify(`已导出 ${rows.length} 条纯文本兑换码（每行一码，适配淘宝/小红书自动发卡）`, 'success');
  };

  const exportCsv = (rows: VoucherRecord[]) => {
    if (rows.length === 0) {
      onNotify('当前没有可导出的兑换码', 'warn');
      return;
    }
    const header = ['兑换码', '状态', '批次备注', '绑定账号', '绑定时间', '创建时间'];
    const lines = [
      header.map(escapeCsvCell).join(','),
      ...rows.map((r) =>
        [
          r.code,
          STATUS_LABEL[r.status],
          r.batchNote || '',
          r.boundUsername || '',
          formatDateTime(r.boundAt || undefined),
          formatDateTime(r.createdAt),
        ]
          .map(escapeCsvCell)
          .join(','),
      ),
    ];
    const stamp = new Date().toISOString().slice(0, 10);
    // Add UTF-8 BOM so Excel displays Chinese headers properly
    triggerTextDownload(
      `抱抱羊兑换码台账_${rows.length}条_${stamp}.csv`,
      `\uFEFF${lines.join('\n')}`,
      'text/csv;charset=utf-8',
    );
    onNotify(`已导出 ${rows.length} 条 CSV 对账明细`, 'success');
  };

  return (
    <div className="space-y-5">
      {/* Section A: Universal E-Commerce Purchase Link Config */}
      <section className="p-5 rounded-2xl bg-white border border-[#E6DFD3] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#2D2118]">
              <Link2 className="w-4 h-4 text-[#E85334]" />
              付费解锁电商下单链接配置
            </div>
            <p className="text-xs text-[#6B5B4E] leading-relaxed">
              配置后将统一展示在打印中心「解锁全部题库」弹窗与家长账号权益页中，引导家长前往淘宝、小红书等店铺自助下单获取兑换码。
            </p>
          </div>
          {sanitizedPreviewUrl && (
            <a
              href={sanitizedPreviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#F1EAE0] border border-[#E2D8C8] text-xs font-semibold text-[#2D2118] inline-flex items-center gap-1.5"
            >
              测试打开链接
              <ExternalLink className="w-3.5 h-3.5 text-[#8A7968]" />
            </a>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5 md:col-span-2">
            <label className="block text-xs font-bold text-[#2D2118]">
              通用购买链接（淘宝 / 小红书 / 微店商品页 URL）
            </label>
            <input
              type="url"
              value={purchaseDraft.url}
              onChange={(e) => setPurchaseDraft((prev) => ({ ...prev, url: e.target.value }))}
              placeholder="https://item.taobao.com/... 或小红书店铺商品链接（留空则仅展示兑换码输入区）"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-xs sm:text-sm text-[#2D2118] focus:outline-none focus:border-[#2D2118]"
            />
            {urlHasError && (
              <div className="text-[11px] font-semibold text-[#C43C20]">
                请输入有效的 http:// 或 https:// 网址
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#2D2118]">下单按钮文案</label>
            <input
              type="text"
              maxLength={40}
              value={purchaseDraft.buttonText}
              onChange={(e) => setPurchaseDraft((prev) => ({ ...prev, buttonText: e.target.value }))}
              placeholder="前往店铺获取终身打印兑换码"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-xs sm:text-sm text-[#2D2118] focus:outline-none focus:border-[#2D2118]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#2D2118]">发卡指引副标题</label>
            <input
              type="text"
              maxLength={120}
              value={purchaseDraft.subtitle}
              onChange={(e) => setPurchaseDraft((prev) => ({ ...prev, subtitle: e.target.value }))}
              placeholder="下单后平台自动私信发送 8 位兑换码，回本站绑定即可终身解锁"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-xs sm:text-sm text-[#2D2118] focus:outline-none focus:border-[#2D2118]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={savingPurchase || urlHasError}
            onClick={handleSavePurchaseConfig}
            className="px-4 py-2 rounded-xl bg-[#2D2118] hover:bg-[#1E1610] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            {savingPurchase ? '保存中...' : '保存购买链接配置'}
          </button>
        </div>
      </section>

      {/* Section B: Batch Generate 8-Char Vouchers */}
      <section className="p-5 rounded-2xl bg-white border border-[#E6DFD3] space-y-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#2D2118]">
            <Ticket className="w-4 h-4 text-[#2F6B55]" />
            批量生成 8 位随机兑换码
          </div>
          <p className="text-xs text-[#6B5B4E] leading-relaxed">
            系统使用加密随机数生成 8 位无规律唯一码（自动剔除 0/O、1/I 等易混淆字符），生成后立即生效，一键导出 TXT 即可上传至淘宝/小红书自动发货工具。
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4 space-y-1.5">
            <label className="block text-xs font-bold text-[#2D2118]">生成数量（单次 1–500 枚）</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={500}
                value={genCount}
                onChange={(e) => setGenCount(Math.max(1, Math.min(500, Number(e.target.value) || 1)))}
                className="w-24 px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-sm font-bold text-[#2D2118] tabular-nums focus:outline-none focus:border-[#2D2118]"
              />
              <div className="flex items-center gap-1">
                {[10, 50, 100].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setGenCount(preset)}
                    className={`px-2.5 py-2 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                      genCount === preset
                        ? 'bg-[#2D2118] text-white'
                        : 'bg-[#FAF8F5] text-[#6B5B4E] border border-[#E6DFD3] hover:bg-[#F1EAE0]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="md:col-span-5 space-y-1.5">
            <label className="block text-xs font-bold text-[#2D2118]">批次备注（便于按渠道对账）</label>
            <input
              type="text"
              maxLength={80}
              value={batchNote}
              onChange={(e) => setBatchNote(e.target.value)}
              placeholder="例如：淘宝自动发卡第 1 批 / 小红书春季"
              className="w-full px-3.5 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-xs sm:text-sm text-[#2D2118] focus:outline-none focus:border-[#2D2118]"
            />
          </div>

          <div className="md:col-span-3">
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerateBatch}
              className="w-full py-2.5 px-4 rounded-xl bg-[#E85334] hover:bg-[#D44426] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              {generating ? '生成中...' : `立即生成 ${genCount} 枚`}
            </button>
          </div>
        </div>

        {/* Freshly generated batch box */}
        {lastBatch.length > 0 && (
          <div className="p-4 rounded-xl bg-[#F4FAF6] border border-[#CBE5D4] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#215442] tabular-nums">
                本批新生成 {lastBatch.length} 枚兑换码{lastBatch[0]?.batchNote ? ` · ${lastBatch[0].batchNote}` : ''}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      lastBatch.map((v) => v.code).join('\n'),
                      'last_batch',
                      `已复制本批 ${lastBatch.length} 枚兑换码（每行一码）`,
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#EDF6F0] border border-[#BBDAC6] text-xs font-semibold text-[#215442] inline-flex items-center gap-1.5"
                >
                  {copiedCode === 'last_batch' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  复制全部
                </button>
                <button
                  type="button"
                  onClick={() => exportTxt(lastBatch, '抱抱羊新生成发卡码')}
                  className="px-3 py-1.5 rounded-lg bg-[#2F6B55] hover:bg-[#245644] text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  导出本批 TXT（发卡专用）
                </button>
              </div>
            </div>
            <div className="max-h-28 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-1.5 pt-1">
              {lastBatch.map((v) => (
                <div
                  key={v.code}
                  className="px-2.5 py-1 rounded-lg bg-white border border-[#D4E9DC] font-mono text-xs font-bold text-[#2D2118] text-center tracking-wider"
                >
                  {v.code}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Section C: Voucher Ledger */}
      <section className="p-5 rounded-2xl bg-white border border-[#E6DFD3] space-y-4">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6]">
            <div className="text-[11px] text-[#7D6C5D]">全部卡券</div>
            <div className="text-xl font-extrabold text-[#2D2118] tabular-nums mt-0.5">
              {stats.total}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F4FAF6] border border-[#D5E9DC]">
            <div className="text-[11px] text-[#2F6B55] font-semibold">待使用（已启用）</div>
            <div className="text-xl font-extrabold text-[#215442] tabular-nums mt-0.5">
              {stats.active}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6]">
            <div className="text-[11px] text-[#5E4E41] font-semibold">已绑定用户</div>
            <div className="text-xl font-extrabold text-[#2D2118] tabular-nums mt-0.5">
              {stats.used}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#FEF6F4] border border-[#F4D5CC]">
            <div className="text-[11px] text-[#B3391E] font-semibold">已作废</div>
            <div className="text-xl font-extrabold text-[#A63119] tabular-nums mt-0.5">
              {stats.revoked}
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-[#ECE5D9] text-xs">
              {(
                [
                  { id: 'all', label: '全部' },
                  { id: 'active', label: '已启用' },
                  { id: 'used', label: '已使用' },
                  { id: 'revoked', label: '已作废' },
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

            {batchOptions.length > 0 && (
              <select
                value={batchFilter}
                onChange={(e) => setBatchFilter(e.target.value)}
                aria-label="按批次筛选"
                className="px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-xs font-semibold text-[#2D2118] focus:outline-none"
              >
                <option value="all">全部批次</option>
                {batchOptions.map((note) => (
                  <option key={note} value={note}>
                    {note}
                  </option>
                ))}
              </select>
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8A7968] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="搜兑换码 / 绑定账号"
                className="pl-8 pr-3 py-1.5 rounded-xl bg-[#FAF8F5] border border-[#E2D8C8] text-xs text-[#2D2118] w-44 sm:w-52 focus:outline-none focus:border-[#2D2118]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportTxt(filteredVouchers, '抱抱羊筛选发卡码')}
              className="px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#F1EAE0] border border-[#E2D8C8] text-xs font-semibold text-[#2D2118] inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#2F6B55]" />
              导出 TXT（{filteredVouchers.length}）
            </button>
            <button
              type="button"
              onClick={() => exportCsv(filteredVouchers)}
              className="px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#F1EAE0] border border-[#E2D8C8] text-xs font-semibold text-[#2D2118] inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#E85334]" />
              导出 CSV
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void onRefresh()}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#E2D8C8] text-xs font-semibold text-[#5E4E41] inline-flex items-center gap-1"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              刷新
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto border border-[#EFE9DF] rounded-xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF8F5] text-[#6B5B4E] border-b border-[#EFE9DF]">
                <th className="py-2.5 px-3.5 font-bold">8 位兑换码</th>
                <th className="py-2.5 px-3 font-bold">状态</th>
                <th className="py-2.5 px-3 font-bold">批次备注</th>
                <th className="py-2.5 px-3 font-bold">绑定账号与时间</th>
                <th className="py-2.5 px-3 font-bold">生成时间</th>
                <th className="py-2.5 px-3.5 font-bold text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3EDE3]">
              {filteredVouchers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#8A7968]">
                    {loading ? '正在加载兑换码台账...' : '暂无符合条件的兑换码，可在上方批量生成'}
                  </td>
                </tr>
              ) : (
                filteredVouchers.map((v) => {
                  const busy = updatingCode === v.code;
                  return (
                    <tr key={v.code} className="hover:bg-[#FCFBF9] transition-colors">
                      <td className="py-2.5 px-3.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="font-mono font-bold text-[#2D2118] tracking-wider text-[13px]">
                            {v.code}
                          </span>
                          <button
                            type="button"
                            title="复制兑换码"
                            onClick={() => void copyText(v.code, v.code, `已复制 ${v.code}`)}
                            className="p-1 rounded-md text-[#8A7968] hover:text-[#2D2118] hover:bg-[#EFE9DF]"
                          >
                            {copiedCode === v.code ? (
                              <Check className="w-3.5 h-3.5 text-[#2F6B55]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {v.status === 'active' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#2F6B55]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            待使用
                          </span>
                        )}
                        {v.status === 'used' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#2D2118]">
                            <Ticket className="w-3.5 h-3.5 text-[#E85334]" />
                            已绑定
                          </span>
                        )}
                        {v.status === 'revoked' && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#A63119]">
                            <XCircle className="w-3.5 h-3.5" />
                            已作废
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-[#5E4E41] max-w-[180px] truncate">
                        {v.batchNote || <span className="text-[#B4A696]">—</span>}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {v.boundUsername ? (
                          <div className="space-y-0.5">
                            <div className="font-mono font-semibold text-[#2D2118]">
                              @{v.boundUsername}
                            </div>
                            <div className="text-[11px] text-[#8A7968] tabular-nums">
                              {formatDateTime(v.boundAt || undefined)}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[#B4A696]">未绑定</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-[#7D6C5D] tabular-nums">
                        {formatDateTime(v.createdAt)}
                      </td>
                      <td className="py-2.5 px-3.5 whitespace-nowrap text-right">
                        {v.status === 'active' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleVoucherStatus(v.code, 'revoked')}
                            className="px-2.5 py-1 rounded-lg bg-[#FEF3F0] hover:bg-[#FCE4DD] text-[#B3391E] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <Ban className="w-3 h-3" />
                            作废
                          </button>
                        )}
                        {v.status === 'revoked' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleVoucherStatus(v.code, 'active')}
                            className="px-2.5 py-1 rounded-lg bg-[#F0F8F3] hover:bg-[#E1F1E7] text-[#245C48] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <RotateCcw className="w-3 h-3" />
                            重新启用
                          </button>
                        )}
                        {v.status === 'used' && (
                          <span className="text-[11px] text-[#8A7968]">可在用户管理解绑</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
