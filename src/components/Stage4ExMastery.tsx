import React from 'react';
import { Award, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MODULE_DATASETS, getModuleExStats } from '../data/registry';
import { MODULE_CONFIGS } from '../types/learning';
import type { ModuleId } from '../types/learning';
import { ScenarioRunner } from './ScenarioRunner';

const EX_SUBTITLES: Record<ModuleId, string> = {
  'jp-teaching': '考官刁钻日语答辩救场 · 高考母语负迁移排雷 · 公开课亮眼跨学科导入',
  'en-trade': 'L/C 软条款审单排雷 · 汇率与阶梯报价博弈 · 防指定货代无单放货',
  'en-freight': '目的港弃货/无单放货止损 · 特种柜与危品红线 · 货损定责与理赔闭环',
};

export const Stage4ExMastery: React.FC = () => {
  const { state } = useApp();
  const moduleId = state.activeModule;
  const meta = MODULE_CONFIGS[moduleId];
  const exItems = MODULE_DATASETS[moduleId].stage4;
  const exStats = getModuleExStats(moduleId, state);

  return (
    <div className="space-y-4 animate-fade-up">
      {/* Independent EX Mastery Header Banner */}
      <div className="rounded-3xl border border-violet-200/90 bg-gradient-to-br from-violet-50 via-white to-indigo-50/70 p-4 shadow-2xs md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                <Sparkles className="h-3 w-3" />
                Stage 4 · EX 精进区
              </span>
              <span className="rounded-full border border-violet-200 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-violet-700">
                独立计分 · 不占主线 100% 进度
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-900">
              {meta.name} · 高阶破局与避雷专练
            </h2>
            <p className="text-xs leading-relaxed text-slate-600">
              {EX_SUBTITLES[moduleId]}
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-2xl border border-violet-200/80 bg-white px-3.5 py-2">
            <Award
              className={`h-5 w-5 ${
                exStats.isCleared ? 'text-violet-600' : 'text-slate-300'
              }`}
            />
            <div>
              <p className="text-[10px] font-medium text-slate-400">EX 独立进度</p>
              <p className="text-xs font-extrabold text-violet-800">
                {exStats.done} / {exStats.total}（{exStats.percent}%）
              </p>
            </div>
          </div>
        </div>
      </div>

      <ScenarioRunner scenarios={exItems} isExMode />
    </div>
  );
};
