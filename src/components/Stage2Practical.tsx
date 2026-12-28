import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  ListChecks,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MODULE_DATASETS } from '../data/registry';
import { MODULE_CONFIGS } from '../types/learning';
import type { Stage2Item } from '../types/learning';
import { soundEngine } from '../utils/sound';
import { copyTextReliable } from '../utils/clipboard';
import { DepthBadge, PitfallBox } from './DepthBadge';
import { FuriganaText, stripFuriganaMarkup } from './FuriganaText';

export const Stage2Practical: React.FC = () => {
  const { state, toggleFavorite, markPracticalCompleted, showToast } = useApp();
  const moduleId = state.activeModule;
  const meta = MODULE_CONFIGS[moduleId];
  const items = MODULE_DATASETS[moduleId].stage2;

  const [selectedId, setSelectedId] = useState<string>(items[0]?.id ?? '');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedId(items[0]?.id ?? '');
  }, [moduleId, items]);

  const activeItem: Stage2Item | undefined =
    items.find((it) => it.id === selectedId) ?? items[0];

  if (!activeItem) return null;

  const isCompleted = state.completedPracticalIds.includes(activeItem.id);
  const showFuri = moduleId === 'jp-teaching' && state.showFurigana;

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
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSelectedId(item.id);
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
              {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
            </button>
          );
        })}
      </div>

      {/* Header Intro + Depth + Pitfall + Mark Mastered */}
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
            </div>
            <h2 className="text-base font-bold text-slate-900">{activeItem.title}</h2>
            <p className="text-xs leading-relaxed text-slate-500">{activeItem.summary}</p>
          </div>

          <button
            type="button"
            onClick={() =>
              markPracticalCompleted(
                activeItem.id,
                moduleId,
                `已完成「${activeItem.badge}」掌握打卡！`
              )
            }
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
              isCompleted
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'bg-emerald-600 text-white shadow-xs hover:bg-emerald-700'
            }`}
          >
            <Check className="h-3.5 w-3.5" />
            {isCompleted ? '已掌握 ✓' : '标记已掌握 (+15 XP)'}
          </button>
        </div>

        <PitfallBox
          label={meta.pitfallLabel}
          text={activeItem.pitfall}
          showFurigana={showFuri}
        />
      </div>

      {/* Body: Workflow OR Script/Framework */}
      {activeItem.kind === 'workflow' && (
        <div className="space-y-3">
          {activeItem.steps.map((step) => (
            <div
              key={step.stepNo}
              className="relative flex gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs"
            >
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white ${meta.accentBg}`}
              >
                {String(step.stepNo).padStart(2, '0')}
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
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
                <p className="text-xs leading-relaxed text-slate-700">{step.keyAction}</p>
                <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                  <strong className="text-slate-700">高频要点：</strong>
                  {step.tip}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeItem.kind === 'script' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {activeItem.scripts.map((scr) => {
            const isFav = state.favorites.includes(scr.id);
            return (
              <div
                key={scr.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs"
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

                  <p className="text-sm leading-relaxed font-semibold text-slate-900">
                    <FuriganaText text={scr.expression} showFurigana={showFuri} />
                  </p>
                  <p className="text-xs leading-relaxed text-slate-600">{scr.translation}</p>
                </div>

                <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                  <strong className="text-slate-700">使用要点：</strong>
                  {scr.usageTip}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
