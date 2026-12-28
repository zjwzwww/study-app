import React from 'react';
import {
  BookOpen,
  Briefcase,
  Flame,
  Inbox,
  Settings,
  Ship,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MODULE_CONFIGS, MODULE_ORDER } from '../types/learning';
import type { ModuleId } from '../types/learning';
import { getRankInfo } from '../utils/storage';

interface TopBarProps {
  onOpenReview: () => void;
  onOpenGrowth: () => void;
  onOpenSettings: () => void;
}

const MODULE_ICONS: Record<ModuleId, React.ReactNode> = {
  'jp-teaching': <BookOpen className="h-4 w-4" />,
  'en-trade': <Briefcase className="h-4 w-4" />,
  'en-freight': <Ship className="h-4 w-4" />,
};

export const TopBar: React.FC<TopBarProps> = ({
  onOpenReview,
  onOpenGrowth,
  onOpenSettings,
}) => {
  const { state, dueReviews, streakInfo, setActiveModule, toggleSoundMuted } = useApp();
  const activeMeta = MODULE_CONFIGS[state.activeModule];
  const activeXp = state.xpByModule[state.activeModule] ?? 0;
  const rank = getRankInfo(state.activeModule, activeXp);
  const avatarInitial = (state.profile.nickname.trim()[0] || '学').toUpperCase();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md pt-safe">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3.5 py-2.5 md:gap-3 md:px-6 md:py-3">
        {/* Left: Active Module + Rank Pill (Mobile) / Brand + 3 Flat Tabs (PC Web) */}
        <div className="flex min-w-0 items-center gap-2.5 md:gap-3">
          {/* Mobile Title & Rank */}
          <button
            type="button"
            onClick={onOpenGrowth}
            className="flex min-w-0 items-center gap-2 text-left md:hidden"
          >
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-xs ${activeMeta.accentBg}`}
            >
              {MODULE_ICONS[state.activeModule]}
            </div>
            <div className="min-w-0">
              <div className="whitespace-nowrap text-[13px] leading-tight font-bold text-slate-900">
                {activeMeta.name}
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                <span
                  className={`whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] leading-none font-semibold ${activeMeta.accentSoftBg} ${activeMeta.accentText}`}
                >
                  Lv.{rank.current.level} {rank.current.title}
                </span>
                <span className="whitespace-nowrap text-[10px] font-medium text-slate-400">
                  {activeXp} XP
                </span>
              </div>
            </div>
          </button>

          {/* Desktop Brand + Flat 3-Module Navigation */}
          <div className="hidden items-center gap-2.5 md:flex">
            <div className="flex shrink-0 items-center gap-2">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white ${activeMeta.accentBg}`}
              >
                {MODULE_ICONS[state.activeModule]}
              </div>
            </div>

            <nav
              aria-label="主模块切换"
              className="flex shrink-0 items-center gap-1 rounded-xl bg-slate-100/90 p-1"
            >
              {MODULE_ORDER.map((modId) => {
                const meta = MODULE_CONFIGS[modId];
                const isActive = state.activeModule === modId;
                return (
                  <button
                    key={modId}
                    type="button"
                    onClick={() => setActiveModule(modId)}
                    className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer lg:px-3 ${
                      isActive
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <span className={isActive ? meta.accentText : 'text-slate-400'}>
                      {MODULE_ICONS[modId]}
                    </span>
                    {meta.shortName}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Right: Desktop Rank + Check-in Streak + Review Hub + Sound Toggle (sm+) + Avatar/Settings */}
        <div className="flex shrink-0 items-center gap-1.5">
          {/* Desktop Rank Indicator */}
          <button
            type="button"
            onClick={onOpenGrowth}
            className="hidden shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-slate-200/80 bg-slate-50 px-2.5 py-1.5 text-left transition hover:bg-slate-100 cursor-pointer lg:flex"
            title="查看三赛道成长与打卡日历"
          >
            <span className={`text-xs font-semibold ${activeMeta.accentText}`}>
              Lv.{rank.current.level} {rank.current.title}
            </span>
            <span className="text-[11px] font-medium text-slate-500">{activeXp} XP</span>
          </button>

          {/* Daily Streak Pill */}
          <button
            type="button"
            onClick={onOpenGrowth}
            className={`flex h-9 items-center gap-1 rounded-xl border px-2 text-xs font-semibold transition cursor-pointer sm:px-2.5 ${
              streakInfo.checkedInToday
                ? 'border-amber-200 bg-amber-50 text-amber-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
            title="每日打卡与成长档案"
          >
            <Flame
              className={`h-3.5 w-3.5 ${
                streakInfo.checkedInToday ? 'fill-amber-500 text-amber-500' : 'text-slate-400'
              }`}
            />
            <span>{streakInfo.currentStreak}天</span>
          </button>

          {/* Review Hub (Ebbinghaus + Wrong Book + Favorites) */}
          <button
            type="button"
            onClick={onOpenReview}
            className="relative flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
            title="艾宾浩斯复习 / 错题本 / 收藏夹"
          >
            <Inbox className="h-4 w-4 text-slate-600" />
            <span className="hidden sm:inline">复习本</span>
            {dueReviews.length > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                {dueReviews.length}
              </span>
            )}
          </button>

          {/* Quick Sound Toggle (Desktop / Tablet; also synced in Settings Center for Mobile) */}
          <button
            type="button"
            onClick={toggleSoundMuted}
            aria-label={state.soundMuted ? '开启提示音' : '静音'}
            title={state.soundMuted ? '已静音（点击开启音效）' : '音效已开启（点击静音）'}
            className={`hidden h-9 w-9 items-center justify-center rounded-xl border transition cursor-pointer sm:flex ${
              state.soundMuted
                ? 'border-slate-200 bg-slate-100 text-slate-400'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {state.soundMuted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>

          {/* Personal Avatar / Settings Center Entry */}
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="打开个人与设置中心"
            title={`${state.profile.nickname} · 个人设置与进度备份`}
            className="relative flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1 pr-2 transition hover:bg-slate-50 cursor-pointer"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-indigo-500 to-sky-500 text-xs font-bold text-white">
              {state.profile.avatarDataUrl ? (
                <img
                  src={state.profile.avatarDataUrl}
                  alt={state.profile.nickname}
                  className="h-full w-full object-cover"
                />
              ) : (
                avatarInitial
              )}
            </span>
            <Settings className="h-3.5 w-3.5 text-slate-500" />
          </button>
        </div>
      </div>
    </header>
  );
};
