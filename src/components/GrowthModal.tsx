import React from 'react';
import { Award, Calendar, CheckCircle2, Flame, Sparkles, Trophy, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getModuleExStats, getModuleMainlineStats } from '../data/registry';
import { MODULE_CONFIGS, MODULE_ORDER } from '../types/learning';
import { getRankInfo, getTodayDateStr } from '../utils/storage';

interface GrowthModalProps {
  open: boolean;
  onClose: () => void;
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

export const GrowthModal: React.FC<GrowthModalProps> = ({ open, onClose }) => {
  const { state, streakInfo, todayActionCount, dailyGoal, manualCheckIn } = useApp();

  if (!open) return null;

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const todayStr = getTodayDateStr(now);

  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const checkInSet = new Set(state.checkInDates);

  const calendarCells: (number | null)[] = [
    ...Array.from({ length: firstDayOfWeek }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const todayProgressPct = Math.min(100, Math.round((todayActionCount / dailyGoal) * 100));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-[2px] md:items-center md:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-[#F6F7F9] shadow-2xl animate-fade-up md:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-indigo-500 to-sky-500 text-xs font-bold text-white">
              {state.profile.avatarDataUrl ? (
                <img
                  src={state.profile.avatarDataUrl}
                  alt={state.profile.nickname}
                  className="h-full w-full object-cover"
                />
              ) : (
                (state.profile.nickname.trim()[0] || '学').toUpperCase()
              )}
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {state.profile.nickname} · 成长档案与打卡
              </h2>
              <p className="text-xs text-slate-500">主线 100% 通关与 EX 精进独立统计，步步扎实可见</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 cursor-pointer"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 pb-safe">
          {/* Daily Check-in Summary */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-500">
                  <Flame className="h-6 w-6 fill-amber-400" />
                </div>
                <div>
                  <p className="text-xs text-slate-500">连续打卡</p>
                  <p className="text-xl font-bold text-slate-900">
                    {streakInfo.currentStreak}{' '}
                    <span className="text-xs font-medium text-slate-500">
                      天（最长 {streakInfo.longestStreak} 天）
                    </span>
                  </p>
                </div>
              </div>

              {streakInfo.checkedInToday ? (
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  今日已打卡
                </span>
              ) : (
                <button
                  type="button"
                  onClick={manualCheckIn}
                  className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-slate-800 cursor-pointer"
                >
                  立即打卡
                </button>
              )}
            </div>

            <div className="mt-3.5 space-y-1.5 border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">今日学习进度（完成 {dailyGoal} 次练习自动打卡）</span>
                <span className="font-bold text-slate-800">
                  {Math.min(todayActionCount, dailyGoal)} / {dailyGoal}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-amber-500 transition-all duration-300"
                  style={{ width: `${todayProgressPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* 3-Track Rank + Mainline 100% Badge + Independent EX Badge */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <div className="mb-3 flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Award className="h-4 w-4 text-slate-500" />
              <span>三赛道头衔与通关徽章</span>
            </div>

            <div className="space-y-3">
              {MODULE_ORDER.map((modId) => {
                const meta = MODULE_CONFIGS[modId];
                const xp = state.xpByModule[modId] ?? 0;
                const rank = getRankInfo(modId, xp);
                const mainline = getModuleMainlineStats(modId, state);
                const exStats = getModuleExStats(modId, state);

                return (
                  <div
                    key={modId}
                    className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${meta.accentSoftBg} ${meta.accentText}`}
                        >
                          {meta.shortName}
                        </span>
                        <span className="text-xs font-bold text-slate-900">
                          Lv.{rank.current.level} {rank.current.title}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-slate-500">{xp} XP</span>
                    </div>

                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200/70">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${meta.accentBg}`}
                        style={{ width: `${Math.max(6, rank.progressPercent)}%` }}
                      />
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                            mainline.isCleared
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-white text-slate-600'
                          }`}
                        >
                          <Trophy
                            className={`h-3 w-3 ${
                              mainline.isCleared ? 'text-amber-600' : 'text-slate-300'
                            }`}
                          />
                          主线 {mainline.percent}%
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                            exStats.isCleared
                              ? 'bg-violet-600 text-white'
                              : 'bg-violet-50 text-violet-700'
                          }`}
                        >
                          <Sparkles className="h-3 w-3" />
                          EX {exStats.done}/{exStats.total}
                        </span>
                      </div>
                      <span className="text-slate-400">
                        {rank.next ? `距「${rank.next.title}」差 ${rank.xpToNext} XP` : '已满级'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Minimalist Monthly Check-in Calendar */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Calendar className="h-4 w-4 text-slate-500" />
                <span>
                  {year} 年 {month + 1} 月打卡日历
                </span>
              </div>
              <span className="text-[11px] text-slate-400">
                累计打卡 {state.checkInDates.length} 天
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAYS.map((w) => (
                <div key={w} className="py-1 text-[11px] font-semibold text-slate-400">
                  {w}
                </div>
              ))}
              {calendarCells.map((day, idx) => {
                if (day === null) {
                  return <div key={`empty-${idx}`} className="h-8" />;
                }
                const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(
                  day
                ).padStart(2, '0')}`;
                const isChecked = checkInSet.has(dateStr);
                const isToday = dateStr === todayStr;
                return (
                  <div
                    key={dateStr}
                    className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold transition ${
                      isChecked
                        ? 'bg-emerald-500 text-white'
                        : isToday
                        ? 'border-2 border-slate-900 text-slate-900'
                        : 'text-slate-600'
                    }`}
                  >
                    {day}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
