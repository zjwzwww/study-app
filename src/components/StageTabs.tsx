import React from 'react';
import { CheckCircle2, Layers, MessageSquareQuote, Sparkles, Trophy, Wrench } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  getModuleExStats,
  getModuleMainlineStats,
  getStageProgress,
} from '../data/registry';
import { EX_STAGE_META, MAINLINE_STAGES, MODULE_CONFIGS } from '../types/learning';
import type { StageId } from '../types/learning';

const STAGE_ICONS: Record<StageId, React.ReactNode> = {
  stage1: <Layers className="h-3.5 w-3.5" />,
  stage2: <Wrench className="h-3.5 w-3.5" />,
  stage3: <MessageSquareQuote className="h-3.5 w-3.5" />,
  stage4: <Sparkles className="h-3.5 w-3.5" />,
};

export const StageTabs: React.FC = () => {
  const { state, setActiveStage } = useApp();
  const moduleId = state.activeModule;
  const activeStage = state.activeStageByModule[moduleId];
  const meta = MODULE_CONFIGS[moduleId];

  const mainline = getModuleMainlineStats(moduleId, state);
  const exStats = getModuleExStats(moduleId, state);

  return (
    <div className="space-y-2.5">
      {/* Mainline 3-Week Progress + Independent EX Stat Strip */}
      <div className="flex flex-col gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        {/* Mainline 100% Tracker */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-800">
              主线进度（Stage 1~3）
            </span>
            <span className={`text-xs font-extrabold ${meta.accentText}`}>
              {mainline.percent}%
            </span>
            <span className="text-[11px] text-slate-400">
              {mainline.done}/{mainline.total} 项
            </span>
            {mainline.isCleared && (
              <span className="animate-badge-pop inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                <Trophy className="h-3 w-3 text-amber-600" />
                主线 100% 通关
              </span>
            )}
          </div>
          <div className="mt-1.5 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-slate-100">
            <div
              className={`progress-smooth h-full rounded-full ${
                mainline.isCleared ? 'bg-emerald-500' : meta.accentBg
              }`}
              style={{ width: `${mainline.percent}%` }}
            />
          </div>
        </div>

        {/* Independent EX Mastery Pill */}
        <div className="flex shrink-0 items-center gap-2 border-t border-slate-100 pt-2 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-violet-600" />
            <span className="text-xs font-bold text-slate-700">EX 精进区</span>
            <span className="rounded-md bg-violet-50 px-1.5 py-0.5 text-[11px] font-bold text-violet-700">
              {exStats.done}/{exStats.total}
            </span>
          </div>
          {exStats.isCleared ? (
            <span className="rounded-full bg-violet-600 px-2 py-0.5 text-[10px] font-bold text-white">
              精进大师
            </span>
          ) : (
            <span className="text-[10px] text-slate-400">独立统计</span>
          )}
        </div>
      </div>

      {/* Mainline 3 Stages + Independent EX Tab (All Open, Zero Lock) */}
      <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-2xs">
        {MAINLINE_STAGES.map((stage) => {
          const isActive = activeStage === stage.id;
          const prog = getStageProgress(moduleId, stage.id, state);
          const stageDone = prog.total > 0 && prog.done >= prog.total;

          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => setActiveStage(moduleId, stage.id)}
              className={`flex flex-col items-center justify-center rounded-xl px-1.5 py-2.5 transition-all active:scale-[0.97] cursor-pointer sm:px-2.5 ${
                isActive
                  ? `${meta.accentBg} text-white shadow-xs`
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-1 text-[11px] font-bold sm:text-xs">
                {STAGE_ICONS[stage.id]}
                <span className="whitespace-nowrap">{stage.label}</span>
                {stageDone && (
                  <CheckCircle2
                    className={`h-3 w-3 shrink-0 ${
                      isActive ? 'text-white' : 'text-emerald-500'
                    }`}
                  />
                )}
              </span>
              <span
                className={`mt-0.5 text-[10px] font-medium sm:text-[11px] ${
                  isActive ? 'text-white/90' : 'text-slate-400'
                }`}
              >
                {stage.sub} · {prog.done}/{prog.total}
              </span>
            </button>
          );
        })}

        {/* Independent Stage 4 EX Mastery Button */}
        {(() => {
          const isActive = activeStage === EX_STAGE_META.id;
          const exDone = exStats.isCleared;
          return (
            <button
              type="button"
              onClick={() => setActiveStage(moduleId, EX_STAGE_META.id)}
              className={`flex flex-col items-center justify-center rounded-xl border px-1.5 py-2.5 transition-all active:scale-[0.97] cursor-pointer sm:px-2.5 ${
                isActive
                  ? 'border-violet-600 bg-violet-600 text-white shadow-xs'
                  : 'border-violet-200/80 bg-violet-50/60 text-violet-800 hover:bg-violet-50'
              }`}
            >
              <span className="flex items-center gap-1 text-[11px] font-bold sm:text-xs">
                {STAGE_ICONS.stage4}
                <span className="whitespace-nowrap">{EX_STAGE_META.label}</span>
                {exDone && (
                  <CheckCircle2
                    className={`h-3 w-3 shrink-0 ${
                      isActive ? 'text-white' : 'text-violet-600'
                    }`}
                  />
                )}
              </span>
              <span
                className={`mt-0.5 text-[10px] font-medium sm:text-[11px] ${
                  isActive ? 'text-violet-100' : 'text-violet-600/80'
                }`}
              >
                {EX_STAGE_META.sub} · {exStats.done}/{exStats.total}
              </span>
            </button>
          );
        })()}
      </div>
    </div>
  );
};
