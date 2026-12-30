import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Flame,
  Search,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { getModuleExStats, getModuleMainlineStats } from './data/registry';
import { MODULE_CONFIGS } from './types/learning';
import { getRankInfo } from './utils/storage';
import { TopBar } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { StageTabs } from './components/StageTabs';
import { Stage1Flashcards } from './components/Stage1Flashcards';
import { Stage2Practical } from './components/Stage2Practical';
import { Stage3PracticalHub } from './components/Stage3PracticalHub';
import { Stage4ExMastery } from './components/Stage4ExMastery';
import { ReviewDrawer } from './components/ReviewDrawer';
import { GrowthModal } from './components/GrowthModal';
import { SettingsModal } from './components/SettingsModal';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { ToastBanner } from './components/ToastBanner';

const LearningShell: React.FC = () => {
  const { state, dueReviews, streakInfo, todayActionCount, dailyGoal } = useApp();
  const [reviewOpen, setReviewOpen] = useState(false);
  const [growthOpen, setGrowthOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const activeModule = state.activeModule;
  const rawActiveStage = state.activeStageByModule[activeModule];
  const activeStage =
    activeModule === 'jp-teaching' && state.jpViewMode === 'written'
      ? 'stage1'
      : rawActiveStage;
  const meta = MODULE_CONFIGS[activeModule];
  const activeXp = state.xpByModule[activeModule] ?? 0;
  const rank = getRankInfo(activeModule, activeXp);
  const mainline = getModuleMainlineStats(activeModule, state);
  const exStats = getModuleExStats(activeModule, state);
  const avatarInitial = (state.profile.nickname.trim()[0] || '学').toUpperCase();

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F4F6F9] text-slate-900">
      <TopBar
        onOpenReview={() => setReviewOpen(true)}
        onOpenGrowth={() => setGrowthOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <ToastBanner />

      <main className="mx-auto max-w-5xl px-3.5 pt-3.5 pb-24 sm:px-4 md:px-6 md:pt-5 md:pb-12">
        {/* Refined Personal Hero Dashboard Card */}
        <section className="mb-4 overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:p-5">
          <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
            {/* Left: Avatar + Nickname + Active Track Title */}
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-indigo-500 to-sky-500 text-base font-bold text-white shadow-xs transition active:scale-95 cursor-pointer sm:h-13 sm:w-13"
                title="点击编辑头像与个人设置"
              >
                {state.profile.avatarDataUrl ? (
                  <img
                    src={state.profile.avatarDataUrl}
                    alt={state.profile.nickname}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  avatarInitial
                )}
              </button>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="truncate text-xs font-semibold text-slate-500">
                    {state.profile.nickname}
                  </span>
                  <span className="text-slate-300">·</span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${meta.accentSoftBg} ${meta.accentText}`}
                  >
                    Lv.{rank.current.level} {rank.current.title}
                  </span>
                  {mainline.isCleared && (
                    <span className="animate-badge-pop inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                      <Trophy className="h-3 w-3 text-amber-600" />
                      主线通关
                    </span>
                  )}
                  {exStats.isCleared && (
                    <span className="animate-badge-pop inline-flex items-center gap-1 rounded-full bg-violet-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      <Sparkles className="h-3 w-3" />
                      EX 大师
                    </span>
                  )}
                </div>

                <h1 className="mt-0.5 truncate text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                  {meta.name}
                </h1>
                <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{meta.tagline}</p>
              </div>
            </div>

            {/* Right: 3-Tile Compact Dashboard Metrics */}
            <div className="grid grid-cols-3 gap-2 md:flex md:shrink-0 md:items-center">
              {/* Tile 1: Track XP & Rank Progress */}
              <button
                type="button"
                onClick={() => setGrowthOpen(true)}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-left transition hover:bg-slate-100 active:scale-[0.98] cursor-pointer md:min-w-[116px]"
              >
                <div className="flex items-center justify-between gap-1 text-[10px] font-medium text-slate-400">
                  <span>赛道经验</span>
                  <span className={`font-bold ${meta.accentText}`}>{rank.progressPercent}%</span>
                </div>
                <p className="mt-0.5 text-sm font-extrabold text-slate-900">
                  {activeXp} <span className="text-[10px] font-semibold text-slate-400">XP</span>
                </p>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
                  <div
                    className={`progress-smooth h-full rounded-full ${meta.accentBg}`}
                    style={{ width: `${Math.max(8, rank.progressPercent)}%` }}
                  />
                </div>
              </button>

              {/* Tile 2: Streak & Today Goal */}
              <button
                type="button"
                onClick={() => setGrowthOpen(true)}
                className={`flex flex-col justify-between rounded-2xl border px-3 py-2 text-left transition active:scale-[0.98] cursor-pointer md:min-w-[112px] ${
                  streakInfo.checkedInToday
                    ? 'border-amber-200 bg-amber-50'
                    : 'border-slate-200/80 bg-slate-50/80 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-1 text-[10px] font-medium text-slate-500">
                  <Flame
                    className={`h-3 w-3 ${
                      streakInfo.checkedInToday ? 'fill-amber-500 text-amber-500' : 'text-slate-400'
                    }`}
                  />
                  <span>连续打卡</span>
                </div>
                <p className="mt-0.5 text-sm font-extrabold text-slate-900">
                  {streakInfo.currentStreak}{' '}
                  <span className="text-[10px] font-semibold text-slate-500">天</span>
                </p>
                <p className="mt-1 text-[10px] font-medium text-slate-500">
                  今日 {Math.min(todayActionCount, dailyGoal)}/{dailyGoal}
                </p>
              </button>

              {/* Tile 3: Ebbinghaus Review Quick Trigger */}
              <button
                type="button"
                onClick={() => setReviewOpen(true)}
                className={`flex flex-col justify-between rounded-2xl border px-3 py-2 text-left transition active:scale-[0.98] cursor-pointer md:min-w-[116px] ${
                  dueReviews.length > 0
                    ? 'border-rose-200 bg-rose-50 hover:opacity-95'
                    : 'border-emerald-200 bg-emerald-50 hover:opacity-95'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[10px] font-semibold">
                  <span
                    className={
                      dueReviews.length > 0 ? 'text-rose-700' : 'text-emerald-700'
                    }
                  >
                    艾宾浩斯
                  </span>
                  {dueReviews.length > 0 ? (
                    <Clock className="h-3 w-3 text-rose-500" />
                  ) : (
                    <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                  )}
                </div>
                <p
                  className={`mt-0.5 text-sm font-extrabold ${
                    dueReviews.length > 0 ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {dueReviews.length > 0 ? `${dueReviews.length} 项待刷` : '已清零'}
                </p>
                <span className="mt-1 inline-flex items-center text-[10px] font-semibold text-slate-500">
                  复习与错题
                  <ChevronRight className="h-3 w-3" />
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* Compact Global Search Trigger */}
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="mb-3.5 flex w-full items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-2.5 text-left text-xs text-slate-400 shadow-2xs transition hover:border-slate-300 active:scale-[0.995] cursor-pointer"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="truncate">
              全局搜索知识点、术语、话术与情景题（如 科一 / 授受 / FOB / VGM）...
            </span>
          </span>
          <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
            全站秒查
          </span>
        </button>

        {/* 3 Mainline Stages + Independent EX Mastery Bar */}
        <div className="mb-5">
          <StageTabs />
        </div>

        {/* Active Stage Workspace */}
        {activeStage === 'stage1' && <Stage1Flashcards />}
        {activeStage === 'stage2' && <Stage2Practical />}
        {activeStage === 'stage3' && <Stage3PracticalHub />}
        {activeStage === 'stage4' && <Stage4ExMastery />}
      </main>

      {/* Mobile Fixed 3-Module Bottom Navigation */}
      <BottomNav />

      {/* Practical Tool Overlays */}
      <ReviewDrawer open={reviewOpen} onClose={() => setReviewOpen(false)} />
      <GrowthModal open={growthOpen} onClose={() => setGrowthOpen(false)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <LearningShell />
    </AppProvider>
  );
}

export default App;
