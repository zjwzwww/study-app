import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { GLOBAL_SEARCH_INDEX } from '../data/registry';
import { MODULE_CONFIGS, MODULE_ORDER } from '../types/learning';
import type { ModuleId } from '../types/learning';
import { soundEngine } from '../utils/sound';
import { FuriganaText } from './FuriganaText';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
}

type SearchScope = 'all' | ModuleId;

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({ open, onClose }) => {
  const { state, jumpToItem } = useApp();
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base =
      scope === 'all'
        ? GLOBAL_SEARCH_INDEX
        : GLOBAL_SEARCH_INDEX.filter((item) => item.module === scope);

    if (!q) {
      return base.slice(0, 12);
    }

    const tokens = q.split(/\s+/).filter(Boolean);
    return base
      .filter((item) => tokens.every((tk) => item.searchBlob.includes(tk)))
      .slice(0, 40);
  }, [query, scope]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[2px] md:items-start md:pt-16 md:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-[#F4F6F9] shadow-2xl animate-fade-up md:rounded-3xl">
        {/* Search Input Header */}
        <div className="border-b border-slate-200/80 bg-white px-4 pt-4 pb-3">
          <div className="flex items-center gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 focus-within:border-indigo-400">
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜关键词：如 科一 / 授受动词 / FOB / L/C / Demurrage / 甩柜..."
                className="min-w-0 flex-1 bg-transparent text-xs font-medium text-slate-900 outline-none sm:text-sm"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
                  aria-label="清空搜索词"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 cursor-pointer"
              aria-label="关闭搜索"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Module Scope Filter */}
          <div className="no-scrollbar mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'all', label: `全站 (${GLOBAL_SEARCH_INDEX.length})` },
                ...MODULE_ORDER.map((m) => ({
                  id: m,
                  label: MODULE_CONFIGS[m].shortName,
                })),
              ] as { id: SearchScope; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setScope(opt.id);
                }}
                className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  scope === opt.id
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Results List */}
        <div className="flex-1 space-y-2 overflow-y-auto p-3.5 pb-safe">
          <div className="flex items-center justify-between px-1 text-[11px] text-slate-400">
            <span>
              {query.trim()
                ? `匹配到 ${results.length}${results.length >= 40 ? '+' : ''} 条相关内容`
                : '输入关键词秒查全站 3 赛道知识点、话术与案例'}
            </span>
            <span>点击直达</span>
          </div>

          {results.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="text-sm font-bold text-slate-700">没有找到匹配的内容</p>
              <p className="mt-1 text-xs text-slate-400">
                试试更短的关键词（如 `皮亚杰`、`FOB`、`VGM`、`敬语`、`甩柜`）
              </p>
            </div>
          ) : (
            results.map((item) => {
              const meta = MODULE_CONFIGS[item.module];
              const showFuri = item.module === 'jp-teaching' && state.showFurigana;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    jumpToItem(item.module, item.stageId, item.focusId);
                    onClose();
                  }}
                  className="flex w-full items-start justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-3.5 text-left transition hover:border-slate-300 active:scale-[0.99] cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${meta.accentSoftBg} ${meta.accentText}`}
                      >
                        {meta.shortName}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {item.stageLabel}
                      </span>
                      <span className="truncate text-[10px] font-medium text-slate-400">
                        {item.category}
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-1 text-xs font-bold text-slate-900 sm:text-sm">
                      <FuriganaText text={item.title} showFurigana={showFuri} />
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                      <FuriganaText text={item.snippet} showFurigana={false} />
                    </p>
                  </div>
                  <ChevronRight className="mt-2 h-4 w-4 shrink-0 text-slate-400" />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
