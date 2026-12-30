import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  HelpCircle,
  ListChecks,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getStage2SubItemIds, MODULE_DATASETS } from '../data/registry';
import { MODULE_CONFIGS } from '../types/learning';
import type { Stage2Item } from '../types/learning';
import { soundEngine } from '../utils/sound';
import { copyTextReliable } from '../utils/clipboard';
import { DepthBadge, PitfallBox } from './DepthBadge';
import { FuriganaText, stripFuriganaMarkup } from './FuriganaText';

export const Stage2Practical: React.FC = () => {
  const {
    state,
    focusedItemId,
    clearFocusedItem,
    toggleFavorite,
    markStage2SubItem,
    markPracticalCompleted,
    setLastStage2Group,
    showToast,
  } = useApp();
  const moduleId = state.activeModule;
  const meta = MODULE_CONFIGS[moduleId];
  const items = MODULE_DATASETS[moduleId].stage2;

  const [selectedId, setSelectedId] = useState<string>(() => {
    const saved = state.lastStage2GroupIdByModule[moduleId];
    if (saved && items.some((it) => it.id === saved)) return saved;
    return items[0]?.id ?? '';
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [maskMode, setMaskMode] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [highlightedSubId, setHighlightedSubId] = useState<string | null>(null);

  // Resume saved group when switching module
  useEffect(() => {
    const saved = state.lastStage2GroupIdByModule[moduleId];
    if (saved && items.some((it) => it.id === saved)) {
      setSelectedId(saved);
    } else {
      setSelectedId(items[0]?.id ?? '');
    }
    setRevealedIds({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleId, items]);

  // Handle explicit jump from Global Search or ReviewDrawer ("groupId::subItemId" or "groupId")
  useEffect(() => {
    if (!focusedItemId) return;
    const [targetGroupId, targetSubId] = focusedItemId.includes('::')
      ? focusedItemId.split('::')
      : [focusedItemId, ''];

    const matchGroup = items.find((it) => it.id === targetGroupId);
    if (!matchGroup) return;

    setSelectedId(matchGroup.id);
    setLastStage2Group(moduleId, matchGroup.id);
    clearFocusedItem();

    if (targetSubId) {
      setHighlightedSubId(targetSubId);
      setRevealedIds((prev) => ({ ...prev, [targetSubId]: true }));
      window.setTimeout(() => {
        const el = document.getElementById(`s2-sub-${targetSubId}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 80);
      window.setTimeout(() => {
        setHighlightedSubId((curr) => (curr === targetSubId ? null : curr));
      }, 2400);
    }
  }, [focusedItemId, items, moduleId, setLastStage2Group, clearFocusedItem]);

  const activeItem: Stage2Item | undefined =
    items.find((it) => it.id === selectedId) ?? items[0];

  const activeSubIds = useMemo(
    () => (activeItem ? getStage2SubItemIds(activeItem) : []),
    [activeItem]
  );

  if (!activeItem) return null;

  const isCompleted = state.completedPracticalIds.includes(activeItem.id);
  const showFuri = moduleId === 'jp-teaching' && state.showFurigana;

  const getSubStatus = (subId: string, groupDone: boolean) => {
    const explicit = state.stage2ItemMastery[subId];
    if (explicit) return explicit;
    return groupDone ? 'mastered' : 'unseen';
  };

  const masteredInGroup = activeSubIds.filter(
    (id) => getSubStatus(id, isCompleted) === 'mastered'
  ).length;
  const fuzzyInGroup = activeSubIds.filter(
    (id) => getSubStatus(id, isCompleted) === 'fuzzy'
  ).length;

  const allRevealed =
    activeSubIds.length > 0 && activeSubIds.every((id) => Boolean(revealedIds[id]));

  const toggleReveal = (subId: string) => {
    if (!maskMode) return;
    soundEngine.playClick();
    setRevealedIds((prev) => ({ ...prev, [subId]: !prev[subId] }));
  };

  const handleToggleMaskMode = () => {
    soundEngine.playClick();
    setMaskMode((prev) => {
      const next = !prev;
      setRevealedIds({});
      return next;
    });
  };

  const handleToggleRevealAll = () => {
    soundEngine.playClick();
    if (allRevealed) {
      setRevealedIds({});
    } else {
      const all: Record<string, boolean> = {};
      for (const id of activeSubIds) all[id] = true;
      setRevealedIds(all);
    }
  };

  const handleCopyScript = async (id: string, rawText: string) => {
    const clean = stripFuriganaMarkup(rawText);
    await copyTextReliable(clean);
    soundEngine.playClick();
    setCopiedId(id);
    showToast('已复制该条高频模板/话术', 'success');
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="space-y-4 animate-fade-up">
      {/* Sub-mode Pill Selector */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
        {items.map((item) => {
          const isActive = item.id === activeItem.id;
          const done = state.completedPracticalIds.includes(item.id);
          const subIds = getStage2SubItemIds(item);
          const subDone = subIds.filter((id) => getSubStatus(id, done) === 'mastered').length;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSelectedId(item.id);
                setLastStage2Group(moduleId, item.id);
                setRevealedIds({});
              }}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                isActive
                  ? `${meta.accentBorder} ${meta.accentSoftBg} ${meta.accentText}`
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {item.kind === 'workflow' ? (
                <ListChecks className="h-3.5 w-3.5" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>{item.badge}</span>
              {done ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              ) : subDone > 0 ? (
                <span className="rounded-full bg-slate-100 px-1.5 py-0.2 text-[10px] font-bold text-slate-600">
                  {subDone}/{subIds.length}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Header Intro + Depth + Pitfall + Mask Self-Test & Mark Group */}
      <div className="scroll-mt-20 space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${meta.accentSoftBg} ${meta.accentText}`}
              >
                {activeItem.badge}
              </span>
              <DepthBadge depth={activeItem.depth} />
              <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                本组已掌握 {masteredInGroup}/{activeSubIds.length}
                {fuzzyInGroup > 0 ? ` · 模糊 ${fuzzyInGroup}` : ''}
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-900">{activeItem.title}</h2>
            <p className="text-xs leading-relaxed text-slate-500">{activeItem.summary}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleMaskMode}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                maskMode
                  ? `${meta.accentBorder} ${meta.accentSoftBg} ${meta.accentText}`
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
              title="遮住核心表达/动作，先自己背诵再点击揭晓"
            >
              {maskMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {maskMode ? '退出遮罩' : '遮罩自测'}
            </button>

            {maskMode && (
              <button
                type="button"
                onClick={handleToggleRevealAll}
                className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                {allRevealed ? (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" />
                    重新遮罩
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    全部揭晓
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                markPracticalCompleted(
                  activeItem.id,
                  moduleId,
                  `已完成「${activeItem.badge}」整组掌握打卡！`
                )
              }
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                isCompleted
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'bg-emerald-600 text-white shadow-xs hover:bg-emerald-700'
              }`}
            >
              <Check className="h-3.5 w-3.5" />
              {isCompleted ? '整组已掌握 ✓' : '一键全标本组 (+15 XP)'}
            </button>
          </div>
        </div>

        {maskMode && (
          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] font-medium ${meta.accentBorder} ${meta.accentSoftBg} ${meta.accentText}`}
          >
            <span>遮罩背诵模式已开启：看场景提示先在心里背一遍，点击遮罩区域即可揭晓核对。</span>
          </div>
        )}

        <PitfallBox
          label={meta.pitfallLabel}
          text={activeItem.pitfall}
          showFurigana={showFuri}
        />
      </div>

      {/* Body: Workflow OR Script/Framework */}
      {activeItem.kind === 'workflow' && (
        <div className="space-y-3">
          {activeItem.steps.map((step) => {
            const subId = `${activeItem.id}#step-${step.stepNo}`;
            const status = getSubStatus(subId, isCompleted);
            const isMasked = maskMode && !revealedIds[subId];
            const isHighlighted = highlightedSubId === subId;

            return (
              <div
                key={step.stepNo}
                id={`s2-sub-${subId}`}
                className={`relative flex gap-3.5 rounded-2xl border bg-white p-4 shadow-2xs transition ${
                  isHighlighted
                    ? 'border-indigo-400 ring-2 ring-indigo-300/60'
                    : status === 'mastered'
                    ? 'border-emerald-200/80'
                    : status === 'fuzzy'
                    ? 'border-amber-200/90'
                    : 'border-slate-200/80'
                }`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white ${
                    status === 'mastered' ? 'bg-emerald-600' : meta.accentBg
                  }`}
                >
                  {String(step.stepNo).padStart(2, '0')}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{step.title}</h3>
                      <p className="text-[11px] font-medium text-slate-400">{step.subtitle}</p>
                    </div>
                    {step.keyTerm && (
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${meta.accentSoftBg} ${meta.accentText}`}
                      >
                        <FuriganaText text={step.keyTerm} showFurigana={showFuri} />
                      </span>
                    )}
                  </div>

                  {/* Core Action & Tip (maskable) */}
                  <div
                    onClick={() => toggleReveal(subId)}
                    role={maskMode ? 'button' : undefined}
                    tabIndex={maskMode ? 0 : undefined}
                    onKeyDown={(e) => {
                      if (maskMode && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        toggleReveal(subId);
                      }
                    }}
                    className={`relative space-y-1.5 rounded-xl transition ${
                      maskMode ? 'cursor-pointer select-none' : ''
                    }`}
                  >
                    <p
                      className={`text-xs leading-relaxed text-slate-700 transition ${
                        isMasked ? 'blur-[6px] opacity-40' : ''
                      }`}
                    >
                      {step.keyAction}
                    </p>
                    <p
                      className={`rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500 transition ${
                        isMasked ? 'blur-[6px] opacity-35' : ''
                      }`}
                    >
                      <strong className="text-slate-700">高频要点：</strong>
                      {step.tip}
                    </p>
                    {isMasked && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white/95 px-3 py-1 text-[11px] font-bold text-slate-700 shadow-xs">
                          <Eye className="h-3.5 w-3.5" />
                          点击揭晓核心动作与要点
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Per-item Mastery Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                    <span className="text-[11px] font-medium text-slate-400">
                      {status === 'mastered'
                        ? '已掌握 · 已排入复习曲线'
                        : status === 'fuzzy'
                        ? '标记模糊 · 已加入错题本与艾宾浩斯'
                        : '单条自检打卡'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          markStage2SubItem(subId, activeItem.id, moduleId, 'fuzzy')
                        }
                        className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          status === 'fuzzy'
                            ? 'border-amber-300 bg-amber-50 text-amber-800'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-amber-50/70'
                        }`}
                      >
                        <HelpCircle className="h-3 w-3" />
                        模糊
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          markStage2SubItem(subId, activeItem.id, moduleId, 'mastered')
                        }
                        className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          status === 'mastered'
                            ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                      >
                        <Check className="h-3 w-3" />
                        {status === 'mastered' ? '已掌握 ✓' : '已掌握'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeItem.kind === 'script' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {activeItem.scripts.map((scr) => {
            const isFav = state.favorites.includes(scr.id);
            const status = getSubStatus(scr.id, isCompleted);
            const isMasked = maskMode && !revealedIds[scr.id];
            const isHighlighted = highlightedSubId === scr.id;

            return (
              <div
                key={scr.id}
                id={`s2-sub-${scr.id}`}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-2xs transition ${
                  isHighlighted
                    ? 'border-indigo-400 ring-2 ring-indigo-300/60'
                    : status === 'mastered'
                    ? 'border-emerald-200/80'
                    : status === 'fuzzy'
                    ? 'border-amber-200/90'
                    : 'border-slate-200/80'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      {scr.situation}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleCopyScript(scr.id, scr.expression)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                        title="复制表达"
                      >
                        {copiedId === scr.id ? (
                          <Check className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(scr.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 cursor-pointer"
                        title="收藏话术"
                      >
                        <Bookmark
                          className={`h-4 w-4 ${
                            isFav ? 'fill-amber-400 text-amber-500' : 'text-slate-400'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Maskable Core Expression */}
                  <div
                    onClick={() => toggleReveal(scr.id)}
                    role={maskMode ? 'button' : undefined}
                    tabIndex={maskMode ? 0 : undefined}
                    onKeyDown={(e) => {
                      if (maskMode && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        toggleReveal(scr.id);
                      }
                    }}
                    className={`relative rounded-xl transition ${
                      maskMode ? 'cursor-pointer select-none py-1' : ''
                    }`}
                  >
                    <p
                      className={`text-sm leading-relaxed font-semibold text-slate-900 transition ${
                        isMasked ? 'blur-[7px] opacity-35' : ''
                      }`}
                    >
                      <FuriganaText text={scr.expression} showFurigana={showFuri} />
                    </p>
                    {isMasked && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white/95 px-3 py-1 text-[11px] font-bold text-slate-700 shadow-xs">
                          <Eye className="h-3.5 w-3.5" />
                          点击揭晓核心表达
                        </span>
                      </div>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-slate-600">{scr.translation}</p>
                </div>

                <div className="mt-3 space-y-2.5">
                  <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                    <strong className="text-slate-700">使用要点：</strong>
                    {scr.usageTip}
                  </p>

                  {/* Per-item Mastery Row */}
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                    <span className="text-[11px] font-medium text-slate-400">
                      {status === 'mastered'
                        ? '已掌握'
                        : status === 'fuzzy'
                        ? '已送错题/复习'
                        : '逐条自检'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          markStage2SubItem(scr.id, activeItem.id, moduleId, 'fuzzy')
                        }
                        className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          status === 'fuzzy'
                            ? 'border-amber-300 bg-amber-50 text-amber-800'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-amber-50/70'
                        }`}
                      >
                        <HelpCircle className="h-3 w-3" />
                        模糊
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          markStage2SubItem(scr.id, activeItem.id, moduleId, 'mastered')
                        }
                        className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                          status === 'mastered'
                            ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                      >
                        <Check className="h-3 w-3" />
                        {status === 'mastered' ? '已掌握 ✓' : '已掌握'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
