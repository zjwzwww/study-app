import React from 'react';
import { BookOpen, Briefcase, Ship } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MODULE_CONFIGS, MODULE_ORDER } from '../types/learning';
import type { ModuleId } from '../types/learning';

const ICONS: Record<ModuleId, React.ReactNode> = {
  'jp-teaching': <BookOpen className="h-5 w-5" />,
  'en-trade': <Briefcase className="h-5 w-5" />,
  'en-freight': <Ship className="h-5 w-5" />,
};

export const BottomNav: React.FC = () => {
  const { state, setActiveModule } = useApp();

  return (
    <nav
      aria-label="底部主模块导航"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 shadow-[0_-4px_16px_rgba(15,23,42,0.05)] backdrop-blur-md pb-safe md:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-3 px-2 py-1.5">
        {MODULE_ORDER.map((modId) => {
          const meta = MODULE_CONFIGS[modId];
          const isActive = state.activeModule === modId;
          return (
            <button
              key={modId}
              type="button"
              onClick={() => setActiveModule(modId)}
              className="flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-2xl py-1 transition-transform active:scale-95"
            >
              <div
                className={`flex h-7 w-12 items-center justify-center rounded-full transition-all duration-200 ${
                  isActive
                    ? `${meta.accentSoftBg} ${meta.accentText} scale-105`
                    : 'text-slate-400'
                }`}
              >
                {ICONS[modId]}
              </div>
              <span
                className={`whitespace-nowrap text-[11px] font-semibold transition-colors ${
                  isActive ? meta.accentText : 'text-slate-500'
                }`}
              >
                {meta.shortName}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
