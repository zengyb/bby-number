import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Play, ShoppingBag, X } from 'lucide-react';
import { PIECE_DEFS, PIECE_ORDER, WOOD_META } from '../data/kits';
import { KitId, ShopConfig } from '../types/moduwood';
import { sanitizeHttpUrl } from '../utils/apiClient';
import { copyTextSafe } from '../utils/audio';
import { PieceGlyph } from './PieceGlyph';

interface KitShopDrawerProps {
  open: boolean;
  shopConfig: ShopConfig;
  focusKitId: KitId;
  initialTab?: 'detail' | 'compare';
  onClose: () => void;
  onTryKitOnline: (kitId: KitId) => void;
  onNotify: (text: string, tone?: 'dark' | 'success' | 'warn') => void;
}

export const KitShopDrawer: React.FC<KitShopDrawerProps> = ({
  open,
  shopConfig,
  focusKitId,
  initialTab = 'detail',
  onClose,
  onTryKitOnline,
  onNotify,
}) => {
  const [selectedKitId, setSelectedKitId] = useState<KitId>(focusKitId);
  const [drawerTab, setDrawerTab] = useState<'detail' | 'compare'>(initialTab);

  useEffect(() => {
    if (!open) return;
    setSelectedKitId(focusKitId);
    setDrawerTab(initialTab);
  }, [open, focusKitId, initialTab]);

  if (!open || !shopConfig.enabled || shopConfig.kits.length === 0) return null;

  const kits = shopConfig.kits;
  const kit = kits.find((k) => k.id === selectedKitId) || kits[0];
  const pieceRows = PIECE_ORDER.filter((t) => (kit.inventory[t] || 0) > 0);
  const safeChannels = (kit.storeLinks || []).map((ch) => ({
    ...ch,
    safeUrl: sanitizeHttpUrl(ch.url),
  }));
  const primaryChannel = safeChannels.find((c) => Boolean(c.safeUrl)) || null;

  const handleCopyCode = (code: string, label: string) => {
    const ok = copyTextSafe(code);
    onNotify(ok ? `已复制「${label}」口令，打开对应 App 即可直达` : '请长按手动复制', ok ? 'success' : 'warn');
  };

  return (
    <div className="fixed inset-0 z-50 no-print flex items-end sm:items-stretch sm:justify-end bg-black/45">
      {/* Backdrop click */}
      <div className="fixed inset-0" onClick={onClose} />

      {/* Responsive Bottom Sheet (Mobile) / Right Side Drawer (Desktop) */}
      <div className="relative z-10 w-full sm:max-w-xl bg-[#FAF8F5] rounded-t-3xl sm:rounded-t-none sm:rounded-l-2xl border-t sm:border-t-0 sm:border-l border-[#E6DFD3] shadow-2xl max-h-[90vh] sm:max-h-screen flex flex-col overflow-hidden">
        {/* Mobile grab handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-white">
          <div className="w-10 h-1 rounded-full bg-[#D8CFC2]" />
        </div>

        {/* Drawer Header */}
        <div className="px-5 py-3.5 bg-white border-b border-[#EFE9DF] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="text-base font-bold text-[#2D2118] whitespace-nowrap truncate">
              {shopConfig.drawerTitle || '抱抱羊实木套装选购'}
            </h2>
            <div className="inline-flex p-0.5 rounded-lg bg-[#EFE9DF] text-xs shrink-0">
              <button
                type="button"
                onClick={() => setDrawerTab('detail')}
                className={`px-2.5 py-1 rounded-md whitespace-nowrap transition-colors ${
                  drawerTab === 'detail'
                    ? 'bg-white text-[#2D2118] font-semibold shadow-xs'
                    : 'text-[#6B5B4E]'
                }`}
              >
                套装详情
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('compare')}
                className={`px-2.5 py-1 rounded-md whitespace-nowrap transition-colors ${
                  drawerTab === 'compare'
                    ? 'bg-white text-[#2D2118] font-semibold shadow-xs'
                    : 'text-[#6B5B4E]'
                }`}
              >
                双套对比
              </button>
            </div>
          </div>

          <button
            type="button"
            aria-label="关闭选购抽屉"
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] rounded-full hover:bg-[#F3EFE8] flex items-center justify-center text-[#6B5B4E] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {drawerTab === 'detail' ? (
            <>
              {/* Kit Switcher */}
              <div className="grid grid-cols-2 gap-2.5">
                {kits.map((k) => {
                  const active = k.id === kit.id;
                  return (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => setSelectedKitId(k.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        active
                          ? 'bg-white border-[#2D2118] shadow-xs'
                          : 'bg-white/70 border-[#E6DFD3] hover:bg-white'
                      }`}
                    >
                      <div className="text-[11px] text-[#6B5B4E]">{k.ageRange}</div>
                      <div className="text-xs font-bold text-[#2D2118] mt-0.5 truncate">{k.name}</div>
                      <div className="text-xs font-mono tabular-nums font-bold text-[#E85334] mt-0.5">
                        {k.priceText}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Kit Hero Overview Card */}
              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E6DFD3] space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#6B5B4E]">
                      {kit.ageRange} · 共 {kit.totalCount} 块天然原木 · 3cm 标准模数
                    </div>
                    <h3 className="text-lg font-extrabold text-[#2D2118] mt-0.5">{kit.name}</h3>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xl font-extrabold font-mono tabular-nums text-[#2D2118]">
                      {kit.priceText}
                    </div>
                    <div className="text-[11px] text-[#2F6B55] font-medium">含原木收纳底盘</div>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-[#5E4E41] leading-relaxed">{kit.consumerSummary}</p>

                {kit.milestones.length > 0 && (
                  <div className="pt-2 border-t border-[#F1EBE1] space-y-1.5">
                    {kit.milestones.map((m, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-xs text-[#2D2118]">
                        <Check className="w-3.5 h-3.5 text-[#2F6B55] shrink-0" />
                        <span>{m}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t border-[#F1EBE1] flex items-center justify-between text-xs text-[#6B5B4E]">
                  <span>{kit.boxSpec}</span>
                  <button
                    type="button"
                    onClick={() => {
                      onTryKitOnline(kit.id);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-[#2F6B55] hover:underline whitespace-nowrap"
                  >
                    <Play className="w-3 h-3" />
                    线上试玩这套
                  </button>
                </div>
              </div>

              {/* Visual Piece Composition Gallery */}
              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E6DFD3] space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-[#2D2118]">盒内实木积木一览</h4>
                  <span className="text-xs font-mono tabular-nums text-[#6B5B4E]">
                    {pieceRows.length} 种构型 · {kit.totalCount} 块
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {pieceRows.map((type) => {
                    const def = PIECE_DEFS[type];
                    const wood = WOOD_META[def.wood];
                    const qty = kit.inventory[type] || 0;
                    return (
                      <div
                        key={type}
                        className="p-2.5 rounded-xl bg-[#FAF8F5] border border-[#EAE3D7] flex items-center gap-2.5"
                      >
                        <PieceGlyph type={type} className="w-10 h-7" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-[#2D2118] truncate">{def.name}</span>
                            <span className="text-xs font-mono tabular-nums font-bold text-[#2F6B55] shrink-0">
                              ×{qty}
                            </span>
                          </div>
                          <div className="text-[10px] text-[#6B5B4E] truncate">
                            {wood.label} · {def.dimText}cm
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <p className="text-[11px] text-[#6B5B4E] leading-relaxed">
                  全套严选欧洲榉木、北美硬枫、樱桃木与黑胡桃木，以天然木色区分比例，无油漆、无化学印墨，圆润手工倒角护手。
                </p>
              </div>

              {/* External Store Purchase Channels */}
              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E6DFD3] space-y-3">
                <div className="flex items-center gap-1.5 text-sm font-bold text-[#2D2118]">
                  <ShoppingBag className="w-4 h-4 text-[#B8642B]" />
                  前往官方店铺购买实体套装
                </div>
                {safeChannels.length === 0 ? (
                  <p className="text-xs text-[#6B5B4E]">暂未配置购买平台链接，请在家长中心后台添加。</p>
                ) : (
                  <div className="space-y-2">
                    {safeChannels.map((ch, idx) => (
                      <div
                        key={`${ch.platform}-${idx}`}
                        className="p-2.5 rounded-xl bg-[#FAF8F5] border border-[#EAE3D7] flex items-center justify-between gap-2"
                      >
                        {ch.safeUrl ? (
                          <a
                            href={ch.safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 text-xs font-bold text-[#2D2118] hover:text-[#2F6B55] inline-flex items-center gap-1.5 py-1"
                          >
                            <span>{ch.label}</span>
                            <ExternalLink className="w-3.5 h-3.5 text-[#6B5B4E]" />
                          </a>
                        ) : (
                          <span className="flex-1 text-xs font-bold text-[#6B5B4E] py-1">
                            {ch.label}（链接待配置）
                          </span>
                        )}
                        {ch.copyCode && (
                          <button
                            type="button"
                            onClick={() => handleCopyCode(ch.copyCode, ch.label)}
                            className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DFD5C5] hover:bg-[#F3EFE8] text-[11px] font-semibold text-[#5E4E41] inline-flex items-center gap-1 shrink-0"
                          >
                            <Copy className="w-3 h-3" />
                            复制口令
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            /* 2-Kit Comparison Matrix */
            <div className="space-y-4">
              <p className="text-xs text-[#6B5B4E]">
                两款套装均基于同一套 3cm 标准模数体系（单块最长 3u = 9cm），所有线上免费关卡与 A4 1:1 打印底图均可无缝搭配。
              </p>

              <div className="bg-white rounded-2xl border border-[#E6DFD3] overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[380px] text-xs">
                  <thead>
                    <tr className="border-b border-[#EFE9DF] bg-[#FAF8F5] text-[#6B5B4E]">
                      <th className="py-3 px-3 font-semibold">对比维度</th>
                      {kits.map((k) => (
                        <th key={k.id} className="py-3 px-3 font-bold text-[#2D2118]">
                          {k.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3EDE3]">
                    <tr>
                      <td className="py-2.5 px-3 text-[#6B5B4E] font-medium">建议年龄</td>
                      {kits.map((k) => (
                        <td key={k.id} className="py-2.5 px-3 font-semibold text-[#2D2118]">
                          {k.ageRange}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 text-[#6B5B4E] font-medium">木块数量</td>
                      {kits.map((k) => (
                        <td key={k.id} className="py-2.5 px-3 font-mono tabular-nums font-semibold">
                          {k.totalCount} 块
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 text-[#6B5B4E] font-medium">构型种类</td>
                      {kits.map((k) => (
                        <td key={k.id} className="py-2.5 px-3 font-mono tabular-nums">
                          {Object.keys(k.inventory).length} 种
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 text-[#6B5B4E] font-medium">核心数感</td>
                      {kits.map((k) => (
                        <td key={k.id} className="py-2.5 px-3 text-[#5E4E41] leading-snug">
                          {k.highlights}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3 text-[#6B5B4E] font-medium">参考价格</td>
                      {kits.map((k) => (
                        <td
                          key={k.id}
                          className="py-2.5 px-3 font-mono tabular-nums font-extrabold text-[#2F6B55]"
                        >
                          {k.priceText}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 px-3 text-[#6B5B4E] font-medium">选择操作</td>
                      {kits.map((k) => (
                        <td key={k.id} className="py-3 px-3">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedKitId(k.id);
                              setDrawerTab('detail');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#2D2118] text-white text-[11px] font-semibold hover:bg-[#1E1610] whitespace-nowrap"
                          >
                            选这套
                          </button>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>

              {shopConfig.comparisonTip && (
                <div className="p-4 rounded-xl bg-[#EDF5F1] border border-[#C5DDD2] text-xs text-[#235341] leading-relaxed">
                  <strong>选购建议：</strong>
                  {shopConfig.comparisonTip}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Bottom Quick Purchase Bar */}
        {drawerTab === 'detail' && primaryChannel?.safeUrl && (
          <div className="px-5 py-3.5 bg-white border-t border-[#EFE9DF] flex items-center justify-between gap-3 shrink-0 pb-safe">
            <div>
              <div className="text-[11px] text-[#6B5B4E]">{kit.name}</div>
              <div className="text-base font-extrabold font-mono tabular-nums text-[#2D2118]">
                {kit.priceText}
              </div>
            </div>
            <a
              href={primaryChannel.safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-2.5 rounded-xl bg-[#E85334] hover:bg-[#D14225] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              前往官方店铺选购
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
};

