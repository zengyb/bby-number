import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Package,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { DEVELOPMENTAL_STAGES, STAGE_MAP } from '../data/curriculum';
import { getKitById } from '../data/kits';
import { ChildAgeBand, KitId, KitSpec, StageId } from '../types/moduwood';

interface StageAdvisorModalProps {
  open: boolean;
  isFirstVisit: boolean;
  currentStageId: StageId;
  savedAgeBand: ChildAgeBand | null;
  shopKits?: KitSpec[];
  onApplyRecommendation: (stageId: StageId, kitId: KitId, ageBand: ChildAgeBand) => void;
  onDismiss: () => void;
}

interface QuickCheckQuestion {
  id: string;
  dimension: string;
  question: string;
  options: [
    { score: 0; label: string; desc: string },
    { score: 1; label: string; desc: string },
    { score: 2; label: string; desc: string },
  ];
}

interface AgeBandMeta {
  id: ChildAgeBand;
  label: string;
  baselineStage: StageId;
  summary: string;
  checks: [QuickCheckQuestion, QuickCheckQuestion];
}

export const AGE_BAND_LIST: AgeBandMeta[] = [
  {
    id: '2-3',
    label: '2–3 岁',
    baselineStage: 'S1',
    summary: '小数量感知 · 上下内外 · 3cm 防吞咽大颗粒启蒙',
    checks: [
      {
        id: 'q23_1',
        dimension: '观察 1 · 瞬时识数与点数',
        question: '桌上放 3 块积木，问孩子“这里有几块”，平时通常会怎么表现？',
        options: [
          { score: 0, label: '刚开始接触数数', desc: '喜欢抓握叠高，数数时常跳数或重复数' },
          { score: 1, label: '提示下能点数出 3', desc: '家长领着指一块数一个，能数到 1、2、3' },
          { score: 2, label: '一眼能认出并一一对应', desc: '看一眼就知道是 3 块，还能给 3 只玩偶各分 1 块' },
        ],
      },
      {
        id: 'q23_2',
        dimension: '观察 2 · 方位与多少直觉',
        question: '让孩子拿“更多的一堆积木”或把积木放到“盒子里面 / 长条上面”时？',
        options: [
          { score: 0, label: '需要先看大人示范', desc: '模仿动作很快，但纯听口头指令还不太确定' },
          { score: 1, label: '能听懂大部分方位词', desc: '知道上面、里面，遇到数量接近时偶有犹豫' },
          { score: 2, label: '独立完成且会简单分堆', desc: '轻松辨别明显多少，能把 4–5 块积木分成两小堆' },
        ],
      },
    ],
  },
  {
    id: '3-4',
    label: '3–4 岁',
    baselineStage: 'S2',
    summary: '1–5 基数守恒 · 5 的多种分法 · 对角三角拼方',
    checks: [
      {
        id: 'q34_1',
        dimension: '观察 1 · 基数与数量守恒',
        question: '两排各 4 块积木，把其中一排拉宽摆松后问“哪排更多”，孩子通常会？',
        options: [
          { score: 0, label: '5 以内点数仍易漏数', desc: '数完最后一块后，还需要重新从 1 开始数总数' },
          { score: 1, label: '会数但易被拉长迷惑', desc: '能准确数出 4 块，但拉宽后直观觉得长的一排更多' },
          { score: 2, label: '知道没拿走就一样多', desc: '明白摆松摆紧总数不变，还能把 5 块分成 2 和 3' },
        ],
      },
      {
        id: 'q34_2',
        dimension: '观察 2 · 图形拼合与规律',
        question: '给孩子 2 块直角三角积木去拼满正方形轮廓，或接续红蓝规律时？',
        options: [
          { score: 0, label: '偏好自由搭高', desc: '还没尝试旋转积木严丝合缝对齐边框' },
          { score: 1, label: '提示斜边对齐后能拼出', desc: '在家长提醒转一转后，能拼成完整正方形' },
          { score: 2, label: '独立互嵌且看懂规律', desc: '自己就能旋转两片拼方，并能顺着接出 AB/AAB 规律' },
        ],
      },
    ],
  },
  {
    id: '4-5',
    label: '4–5 岁',
    baselineStage: 'S3',
    summary: '10 以内分合凑十 · 积木单位测量 · 图形割补对称',
    checks: [
      {
        id: 'q45_1',
        dimension: '观察 1 · 10 以内分合与凑十',
        question: '桌上已有 6 块积木，问“再添几块刚好凑成 10 块”，孩子通常会？',
        options: [
          { score: 0, label: '超过 5 块常需从 1 重数', desc: '熟悉 5 以内分合，6–10 还需要一块块重头点数' },
          { score: 1, label: '摆实物积木能凑出 10', desc: '一边放一边数，能找出 6 和 4 凑成 10' },
          { score: 2, label: '能快速说出补数凑整', desc: '看到 6 很快想到差 4，甚至会算简单的生活找零' },
        ],
      },
      {
        id: 'q45_2',
        dimension: '观察 2 · 单位测量与立体观察',
        question: '用 3cm 小方块首尾紧挨测量玩具长度，或观察立体积木塔视图时？',
        options: [
          { score: 0, label: '摆尺容易留缝或歪斜', desc: '还没建立“起点对齐、紧挨不重叠”的测量意识' },
          { score: 1, label: '能对齐量出几块长', desc: '知道积木要紧挨着量，并能比出谁多几块' },
          { score: 2, label: '测量准确且具空间想象', desc: '会比长短差值，也能想象积木塔从上面或正面看到的轮廓' },
        ],
      },
    ],
  },
  {
    id: '5-6',
    label: '5–6 岁+',
    baselineStage: 'S4',
    summary: '多角度三视图 · 多步天平代换 · 幼小衔接思维迁移',
    checks: [
      {
        id: 'q56_1',
        dimension: '观察 1 · 立体遮挡与多角度视图',
        question: '看 4–6 块叠成的立体积木塔，数藏在底层的木块或判断三视图时？',
        options: [
          { score: 0, label: '容易漏算被遮挡木块', desc: '需要拿实体积木在手里转着看，才不容易数漏' },
          { score: 1, label: '提示后能看懂俯视/正视', desc: '会先算底层支撑木块，对左右侧视偶有混淆' },
          { score: 2, label: '能独立完成脑中视角转换', desc: '能区分俯视、正视与左右侧视，理解立体等积组合' },
        ],
      },
      {
        id: 'q56_2',
        dimension: '观察 2 · 等量代换与多解推理',
        question: '已知“1 根长条 = 2 颗方块”，问“2 根长条能换几颗方块”或一题多解时？',
        options: [
          { score: 0, label: '两步代换还容易绕晕', desc: '单步比较熟练，但连续替换需要家长拆解提示' },
          { score: 1, label: '借助积木比划能推出', desc: '边摆边讲能推出 2 根长条 = 4 颗方块' },
          { score: 2, label: '能口头推理并找多种拼法', desc: '轻松完成双天平代换，喜欢探索同一轮廓的不同组合' },
        ],
      },
    ],
  },
];

export const AGE_BAND_LABELS: Record<ChildAgeBand, string> = {
  '2-3': '2–3 岁',
  '3-4': '3–4 岁',
  '4-5': '4–5 岁',
  '5-6': '5–6 岁+',
};

function computeStageRecommendation(
  ageBand: ChildAgeBand,
  score1: number,
  score2: number,
): { stageId: StageId; reason: string; badge: string } {
  const total = score1 + score2; // 0..4
  if (ageBand === '2-3') {
    if (total >= 3) {
      return {
        stageId: 'S2',
        badge: '发展超前 · 推荐跃升起步',
        reason: '宝宝在 1–3 瞬时识数与基础方位上已很稳健，可直接从 S2 数量建构期起步，开始探索 5 以内分合与三角拼方。',
      };
    }
    return {
      stageId: 'S1',
      badge: '适龄稳步 · 最佳匹配',
      reason: '从 S1 感知萌芽期开始最舒适：用 3cm 防吞咽大颗粒建立 1–3 瞬时识数、一一对应与空间动作经验。',
    };
  }

  if (ageBand === '3-4') {
    if (total === 0) {
      return {
        stageId: 'S1',
        badge: '夯实基础 · 温和起步',
        reason: '建议先在 S1 感知萌芽期玩 1–2 周巩固手口一致点数与基础方位，建立自信后再平滑进入 S2。',
      };
    }
    if (total >= 3) {
      return {
        stageId: 'S3',
        badge: '数感突出 · 推荐进阶',
        reason: '孩子已具备良好的数量守恒与图形旋转直觉，推荐直接开启 S3 关系分解期，挑战 10 以内凑十与原木测量。',
      };
    }
    return {
      stageId: 'S2',
      badge: '适龄稳步 · 最佳匹配',
      reason: '精准匹配 S2 数量建构期：重点突破“数量守恒”经典误区、玩透 5 的多种分法，并通过三角柱感知一半概念。',
    };
  }

  if (ageBand === '4-5') {
    if (total === 0) {
      return {
        stageId: 'S2',
        badge: '巩固跃升 · 建议先补基数',
        reason: '先在 S2 数量建构期把 5 以内分合与守恒练熟，再无缝衔接 S3 的 10 以内凑十与测量会事半功倍。',
      };
    }
    if (total >= 3) {
      return {
        stageId: 'S4',
        badge: '思维领先 · 推荐高阶迁移',
        reason: '孩子的凑十直觉与空间测量表现都很出色，推荐进入 S4 抽象迁移期，体验多角度三视图与多步天平代换。',
      };
    }
    return {
      stageId: 'S3',
      badge: '适龄稳步 · 最佳匹配',
      reason: '精准匹配 S3 关系分解期：借助全龄套 3 单位长条与 1.5cm 薄片，把 10 以内补数、单位测量和图形割补一次打通。',
    };
  }

  // 5-6
  if (total <= 1) {
    return {
      stageId: 'S3',
      badge: '查漏补缺 · 过渡衔接',
      reason: '建议先用 S3 关系分解期梳理 10 以内分合、单位测量与基础视图，很快就能轻松进阶到 S4 幼小衔接冲刺。',
    };
  }
  return {
    stageId: 'S4',
    badge: '幼小衔接 · 最佳匹配',
    reason: '精准匹配 S4 抽象迁移期：重点打磨多角度三视图、多步天平代换与一题多解，为小学一年级数感与几何思维筑牢底座。',
  };
}

export const StageAdvisorModal: React.FC<StageAdvisorModalProps> = ({
  open,
  isFirstVisit,
  currentStageId,
  savedAgeBand,
  shopKits,
  onApplyRecommendation,
  onDismiss,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedAge, setSelectedAge] = useState<ChildAgeBand>(savedAgeBand || '3-4');
  const [ans1, setAns1] = useState<number | null>(null);
  const [ans2, setAns2] = useState<number | null>(null);
  const [manualStageOverride, setManualStageOverride] = useState<StageId | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setSelectedAge(savedAgeBand || '3-4');
    setAns1(null);
    setAns2(null);
    setManualStageOverride(null);
  }, [open, savedAgeBand]);

  const ageMeta = useMemo(
    () => AGE_BAND_LIST.find((a) => a.id === selectedAge) || AGE_BAND_LIST[1],
    [selectedAge],
  );

  const recommendation = useMemo(() => {
    const s1 = ans1 ?? 1;
    const s2 = ans2 ?? 1;
    return computeStageRecommendation(selectedAge, s1, s2);
  }, [selectedAge, ans1, ans2]);

  const chosenStageId: StageId = manualStageOverride || recommendation.stageId;
  const stageMeta = STAGE_MAP[chosenStageId];
  const fallbackKit = getKitById(stageMeta.recommendedKitId);
  const configuredKit = shopKits?.find((k) => k.id === stageMeta.recommendedKitId);
  const recommendedKit = configuredKit
    ? { ...fallbackKit, ...configuredKit, inventory: fallbackKit.inventory }
    : fallbackKit;

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#2D2118]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stage-advisor-title"
    >
      <div className="w-full sm:max-w-[580px] bg-[#FAF8F5] rounded-t-3xl sm:rounded-2xl border border-[#E6DFD3] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Top Modal Header */}
        <div className="px-5 sm:px-6 py-4 bg-white border-b border-[#EFE9DF] flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-[#6B5B4E]">
              <Compass className="w-3.5 h-3.5 text-[#E85334]" />
              <span className="font-semibold text-[#E85334]">
                {isFirstVisit ? '首次访问 · 15 秒科学定阶' : '儿童数感阶段建议'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">步骤 {step} / 3</span>
            </div>
            <h2
              id="stage-advisor-title"
              className="text-lg sm:text-xl font-extrabold text-[#2D2118] tracking-tight"
            >
              {step === 1 && '宝宝现在几岁啦？'}
              {step === 2 && `做 2 道日常观察小快测（${ageMeta.label}）`}
              {step === 3 && '为您定制的科学起步阶段'}
            </h2>
          </div>

          <button
            type="button"
            aria-label="关闭阶段建议"
            onClick={onDismiss}
            className="min-w-[38px] min-h-[38px] rounded-full hover:bg-[#F3EFE8] flex items-center justify-center text-[#6B5B4E] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean Step Progress Bar */}
        <div className="h-1 w-full bg-[#ECE5D9] shrink-0">
          <div
            className="h-full bg-[#E85334] transition-all duration-200"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {/* ==================== STEP 1: AGE BAND SELECTION ==================== */}
          {step === 1 && (
            <>
              <p className="text-xs sm:text-sm text-[#5E4E41] leading-relaxed">
                不同孩子的发展节奏不同。先选择年龄段，再回答 2 道生活观察题，即可自动匹配最合适的学习阶段并保存在本设备，下次进入自动恢复。
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {AGE_BAND_LIST.map((band) => {
                  const active = selectedAge === band.id;
                  const baseStage = STAGE_MAP[band.baselineStage];
                  return (
                    <button
                      key={band.id}
                      type="button"
                      onClick={() => {
                        setSelectedAge(band.id);
                        setAns1(null);
                        setAns2(null);
                        setManualStageOverride(null);
                      }}
                      className={`p-4 rounded-2xl border text-left transition-all ${
                        active
                          ? 'bg-white border-[#E85334] shadow-[0_4px_16px_rgba(232,83,52,0.12)]'
                          : 'bg-white/80 border-[#E6DFD3] hover:border-[#CBBBA3] hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-extrabold text-[#2D2118]">{band.label}</span>
                        <span className="text-[11px] font-mono tabular-nums text-[#6B5B4E]">
                          参考 {baseStage.id} · {baseStage.name}
                        </span>
                      </div>
                      <p className="text-xs text-[#6B5B4E] mt-1.5 leading-relaxed">{band.summary}</p>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* ==================== STEP 2: 2 BEHAVIORAL QUICK CHECKS ==================== */}
          {step === 2 && (
            <div className="space-y-4">
              {ageMeta.checks.map((chk, idx) => {
                const picked = idx === 0 ? ans1 : ans2;
                const setPicked = idx === 0 ? setAns1 : setAns2;
                return (
                  <div
                    key={chk.id}
                    className="p-4 rounded-2xl bg-white border border-[#E6DFD3] space-y-3"
                  >
                    <div>
                      <div className="text-[11px] font-bold text-[#E85334]">{chk.dimension}</div>
                      <h3 className="text-sm font-bold text-[#2D2118] mt-0.5 leading-snug">
                        {chk.question}
                      </h3>
                    </div>

                    <div className="space-y-2">
                      {chk.options.map((opt) => {
                        const active = picked === opt.score;
                        return (
                          <button
                            key={opt.score}
                            type="button"
                            onClick={() => setPicked(opt.score)}
                            className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left transition-all flex items-start justify-between gap-2.5 ${
                              active
                                ? 'bg-[#FEF6F3] border-[#E85334]'
                                : 'bg-[#FAF8F5] border-[#EAE2D6] hover:bg-white'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#2D2118]">{opt.label}</div>
                              <div className="text-[11px] text-[#6B5B4E] mt-0.5 leading-snug">
                                {opt.desc}
                              </div>
                            </div>
                            <span
                              className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                                active
                                  ? 'bg-[#E85334] border-[#E85334] text-white'
                                  : 'bg-white border-[#CFC5B6]'
                              }`}
                            >
                              {active && <CheckCircle2 className="w-3.5 h-3.5" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ==================== STEP 3: PERSONALIZED RECOMMENDATION RESULT ==================== */}
          {step === 3 && (
            <div className="space-y-4">
              {/* Primary Recommendation Card */}
              <div className="p-5 rounded-2xl bg-white border border-[#E6DFD3] space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[#2F6B55] inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#E85334]" />
                    <span>
                      {manualStageOverride ? '已手动微调目标阶段' : recommendation.badge}
                    </span>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[#6B5B4E]">
                    孩子年龄：{ageMeta.label}
                  </span>
                </div>

                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="text-2xl font-extrabold font-mono text-[#E85334]">
                    {stageMeta.id}
                  </span>
                  <h3 className="text-xl font-extrabold text-[#2D2118]">{stageMeta.name}</h3>
                  <span className="text-xs text-[#6B5B4E]">
                    {stageMeta.ageRef} · {stageMeta.authorityAlign}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-[#4A3D33] leading-relaxed">
                  {manualStageOverride ? stageMeta.tagline : recommendation.reason}
                </p>

                <div className="pt-3 border-t border-[#F1EBE1] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-1">
                    <div className="font-bold text-[#2D2118] inline-flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5 text-[#E85334]" />
                      <span>同步适配积木套装</span>
                    </div>
                    <div className="text-[#5E4E41] font-semibold">
                      {recommendedKit.name}（{recommendedKit.totalCount} 块 · 3cm 实木）
                    </div>
                    <p className="text-[11px] text-[#6B5B4E] leading-snug">
                      {recommendedKit.stageCoverage}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE2D6] space-y-1">
                    <div className="font-bold text-[#2D2118]">每日亲子起步节奏</div>
                    <p className="text-[11px] text-[#5E4E41] leading-relaxed">
                      {stageMeta.dailyRoutine}
                    </p>
                  </div>
                </div>
              </div>

              {/* Optional Quick Stage Override Strip */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#6B5B4E]">
                  <span>也可按实际情况微调阶段（随时可在档案或实验室切换）</span>
                  {currentStageId && !isFirstVisit && (
                    <span className="font-mono">当前：{currentStageId}</span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {DEVELOPMENTAL_STAGES.map((st) => {
                    const active = chosenStageId === st.id;
                    const isSysRec = recommendation.stageId === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() =>
                          setManualStageOverride(st.id === recommendation.stageId ? null : st.id)
                        }
                        className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-left transition-colors ${
                          active
                            ? 'bg-[#2D2118] border-[#2D2118] text-white'
                            : 'bg-white border-[#E6DFD3] text-[#2D2118] hover:border-[#CBBBA3]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-xs font-bold">
                          <span>{st.id}</span>
                          {isSysRec && (
                            <span
                              className={`text-[10px] font-semibold ${
                                active ? 'text-[#F69882]' : 'text-[#E85334]'
                              }`}
                            >
                              推荐
                            </span>
                          )}
                        </div>
                        <div
                          className={`text-[11px] truncate ${
                            active ? 'text-[#E6DDD0]' : 'text-[#6B5B4E]'
                          }`}
                        >
                          {st.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 sm:px-6 py-3.5 bg-white border-t border-[#EFE9DF] flex items-center justify-between gap-2 shrink-0">
          {step === 1 && (
            <>
              <button
                type="button"
                onClick={onDismiss}
                className="min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold text-[#6B5B4E] hover:bg-[#F3EFE8] transition-colors whitespace-nowrap"
              >
                {isFirstVisit ? '暂不设置，先看看' : '取消'}
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#E85334] hover:bg-[#D14225] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <span>下一步：2 道快测</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          )}

          {step === 2 && (
            <>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold text-[#5E4E41] hover:bg-[#F3EFE8] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>重选年龄</span>
              </button>
              <button
                type="button"
                disabled={ans1 === null || ans2 === null}
                onClick={() => setStep(3)}
                className={`min-h-[42px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  ans1 === null || ans2 === null
                    ? 'bg-[#DED6C9] text-[#8E8173] cursor-not-allowed'
                    : 'bg-[#E85334] hover:bg-[#D14225] text-white'
                }`}
              >
                <span>查看专属阶段建议</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          )}

          {step === 3 && (
            <>
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setManualStageOverride(null);
                }}
                className="min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold text-[#5E4E41] hover:bg-[#F3EFE8] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>重新测算</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onApplyRecommendation(chosenStageId, stageMeta.recommendedKitId, selectedAge)
                }
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#E85334] hover:bg-[#D14225] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shadow-xs"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>采纳并保存（{chosenStageId}）</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
