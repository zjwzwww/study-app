import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  findFlashcardById,
  findScenarioById,
  getModuleExStats,
  getModuleMainlineStats,
} from '../data/registry';
import { MODULE_CONFIGS } from '../types/learning';
import type {
  EbbinghausRecord,
  MasteryStatus,
  ModuleId,
  PersistedState,
  StageId,
  ThemeMode,
  UserProfile,
} from '../types/learning';
import { isDueForReview, scheduleEbbinghaus } from '../utils/ebbinghaus';
import { soundEngine } from '../utils/sound';
import {
  buildBackupJson,
  calculateStreak,
  clearPersistedStorage,
  getDefaultState,
  getRankInfo,
  getTodayDateStr,
  loadPersistedState,
  parseBackupJson,
  savePersistedState,
} from '../utils/storage';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'neutral' | 'success' | 'levelup';
}

interface AppContextValue {
  state: PersistedState;
  resolvedTheme: 'light' | 'dark';
  toast: ToastMessage | null;
  dueReviews: EbbinghausRecord[];
  focusedItemId: string | null;
  streakInfo: {
    currentStreak: number;
    longestStreak: number;
    checkedInToday: boolean;
  };
  todayActionCount: number;
  dailyGoal: number;
  setActiveModule: (moduleId: ModuleId) => void;
  setActiveStage: (moduleId: ModuleId, stageId: StageId) => void;
  toggleSoundMuted: () => void;
  toggleFurigana: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  exportBackupJson: () => string;
  importBackupJson: (rawText: string) => { ok: boolean; error?: string };
  resetAllData: () => void;
  toggleFavorite: (itemId: string) => void;
  markFlashcard: (cardId: string, moduleId: ModuleId, status: MasteryStatus) => void;
  markPracticalCompleted: (
    itemId: string,
    moduleId: ModuleId,
    toastLabel?: string,
    xpAmount?: number
  ) => void;
  submitScenarioAnswer: (
    scenarioId: string,
    moduleId: ModuleId,
    selectedOptionId: string,
    isCorrect: boolean
  ) => void;
  completeReviewItem: (itemId: string, remembered: boolean) => void;
  manualCheckIn: () => void;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  jumpToItem: (moduleId: ModuleId, stageId: StageId, itemId?: string) => void;
  clearFocusedItem: () => void;
}

const DAILY_GOAL = 3;
const MAINLINE_CLEAR_BONUS_XP = 150;
const EX_CLEAR_BONUS_XP = 100;

const AppContext = createContext<AppContextValue | null>(null);

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(() => loadPersistedState());
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [focusedItemId, setFocusedItemId] = useState<string | null>(null);
  const [systemDark, setSystemDark] = useState<boolean>(() => getSystemPrefersDark());

  const resolvedTheme: 'light' | 'dark' =
    state.themeMode === 'system' ? (systemDark ? 'dark' : 'light') : state.themeMode;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    setSystemDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const isDark = resolvedTheme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0b1120' : '#ffffff');
    }
  }, [resolvedTheme]);

  useEffect(() => {
    soundEngine.setMuted(state.soundMuted);
  }, [state.soundMuted]);

  useEffect(() => {
    savePersistedState(state);
  }, [state]);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'neutral') => {
    const id = Date.now() + Math.random();
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3000);
  }, []);

  const scheduleToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'neutral', delay = 0) => {
      window.setTimeout(() => showToast(text, tone), delay);
    },
    [showToast]
  );

  const applyRewardAndMilestones = useCallback(
    (
      draft: PersistedState,
      moduleId: ModuleId,
      baseXpDelta: number,
      countAction = true,
      defaultToast?: { text: string; tone: ToastMessage['tone'] }
    ): PersistedState => {
      let extraXp = 0;
      let milestoneMsg: string | null = null;
      let nextMainlineCleared = draft.mainlineClearedModules;
      let nextExCleared = draft.exClearedModules;

      // Check Mainline 100% completion (Stage 1~3 ONLY)
      const mainlineStats = getModuleMainlineStats(moduleId, draft);
      if (mainlineStats.isCleared && !draft.mainlineClearedModules.includes(moduleId)) {
        nextMainlineCleared = [...draft.mainlineClearedModules, moduleId];
        extraXp += MAINLINE_CLEAR_BONUS_XP;
        milestoneMsg = `🎉 恭喜「${MODULE_CONFIGS[moduleId].shortName}」主线 100% 通关！点亮通关徽章 +${MAINLINE_CLEAR_BONUS_XP} XP`;
      }

      // Check Independent EX Mastery completion (Stage 4 ONLY)
      const exStats = getModuleExStats(moduleId, draft);
      if (exStats.isCleared && !draft.exClearedModules.includes(moduleId)) {
        nextExCleared = [...draft.exClearedModules, moduleId];
        extraXp += EX_CLEAR_BONUS_XP;
        milestoneMsg =
          milestoneMsg ??
          `🏆 恭喜「${MODULE_CONFIGS[moduleId].shortName}」EX 精进区全通关！获得精进徽章 +${EX_CLEAR_BONUS_XP} XP`;
      }

      const totalXpDelta = baseXpDelta + extraXp;
      const prevXp = draft.xpByModule[moduleId] ?? 0;
      const nextXp = prevXp + totalXpDelta;
      const beforeRank = getRankInfo(moduleId, prevXp).current;
      const afterRank = getRankInfo(moduleId, nextXp).current;

      const today = getTodayDateStr();
      const prevActions = draft.dailyActionsByDate[today] ?? 0;
      const nextActions = countAction ? prevActions + 1 : prevActions;

      const hasCheckedToday = draft.checkInDates.includes(today);
      const shouldAutoCheckIn = !hasCheckedToday && nextActions >= DAILY_GOAL;
      const nextCheckIns = shouldAutoCheckIn
        ? [...draft.checkInDates, today]
        : draft.checkInDates;

      if (milestoneMsg) {
        soundEngine.playLevelUp();
        scheduleToast(milestoneMsg, 'levelup', 60);
      } else if (afterRank.level > beforeRank.level) {
        soundEngine.playLevelUp();
        scheduleToast(
          `${MODULE_CONFIGS[moduleId].shortName}晋升为 Lv.${afterRank.level}「${afterRank.title}」！`,
          'levelup',
          60
        );
      } else if (shouldAutoCheckIn) {
        scheduleToast('今日学习目标达成，已自动完成每日打卡！', 'success', 60);
      } else if (defaultToast) {
        scheduleToast(defaultToast.text, defaultToast.tone, 0);
      }

      return {
        ...draft,
        xpByModule: {
          ...draft.xpByModule,
          [moduleId]: nextXp,
        },
        mainlineClearedModules: nextMainlineCleared,
        exClearedModules: nextExCleared,
        dailyActionsByDate: {
          ...draft.dailyActionsByDate,
          [today]: nextActions,
        },
        checkInDates: nextCheckIns,
      };
    },
    [scheduleToast]
  );

  const setActiveModule = useCallback((moduleId: ModuleId) => {
    soundEngine.playClick();
    setFocusedItemId(null);
    setState((prev) => ({ ...prev, activeModule: moduleId }));
  }, []);

  const setActiveStage = useCallback((moduleId: ModuleId, stageId: StageId) => {
    soundEngine.playClick();
    setFocusedItemId(null);
    setState((prev) => ({
      ...prev,
      activeStageByModule: {
        ...prev.activeStageByModule,
        [moduleId]: stageId,
      },
    }));
  }, []);

  const jumpToItem = useCallback((moduleId: ModuleId, stageId: StageId, itemId?: string) => {
    soundEngine.playClick();
    setFocusedItemId(itemId ?? null);
    setState((prev) => ({
      ...prev,
      activeModule: moduleId,
      activeStageByModule: {
        ...prev.activeStageByModule,
        [moduleId]: stageId,
      },
    }));
  }, []);

  const clearFocusedItem = useCallback(() => {
    setFocusedItemId(null);
  }, []);

  const toggleSoundMuted = useCallback(() => {
    setState((prev) => {
      const nextMuted = !prev.soundMuted;
      soundEngine.setMuted(nextMuted);
      if (!nextMuted) {
        soundEngine.playClick();
      }
      return { ...prev, soundMuted: nextMuted };
    });
  }, []);

  const toggleFurigana = useCallback(() => {
    soundEngine.playClick();
    setState((prev) => ({ ...prev, showFurigana: !prev.showFurigana }));
  }, []);

  const setThemeMode = useCallback(
    (mode: ThemeMode) => {
      soundEngine.playClick();
      setState((prev) => ({ ...prev, themeMode: mode }));
      const labels: Record<ThemeMode, string> = {
        light: '已切换为浅色主题',
        dark: '已切换为深色主题',
        system: '已设为跟随系统外观',
      };
      showToast(labels[mode], 'neutral');
    },
    [showToast]
  );

  const updateProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      setState((prev) => {
        const nextNickname =
          patch.nickname !== undefined
            ? patch.nickname.trim().slice(0, 20) || '双赛道学习者'
            : prev.profile.nickname;
        const nextAvatar =
          patch.avatarDataUrl !== undefined ? patch.avatarDataUrl : prev.profile.avatarDataUrl;
        return {
          ...prev,
          profile: {
            nickname: nextNickname,
            avatarDataUrl: nextAvatar,
          },
        };
      });
    },
    []
  );

  const exportBackupJson = useCallback(() => {
    return buildBackupJson(state);
  }, [state]);

  const importBackupJson = useCallback(
    (rawText: string): { ok: boolean; error?: string } => {
      const res = parseBackupJson(rawText);
      if (!res.ok) {
        return { ok: false, error: res.error };
      }
      soundEngine.setMuted(res.state.soundMuted);
      soundEngine.playLevelUp();
      setFocusedItemId(null);
      setState(res.state);
      showToast('全部学习进度与个人设置已成功恢复！', 'success');
      return { ok: true };
    },
    [showToast]
  );

  const resetAllData = useCallback(() => {
    clearPersistedStorage();
    const fresh = getDefaultState();
    soundEngine.setMuted(false);
    soundEngine.playClick();
    setFocusedItemId(null);
    setState(fresh);
    showToast('已清空全部本地学习数据并恢复初始状态', 'neutral');
  }, [showToast]);

  const toggleFavorite = useCallback(
    (itemId: string) => {
      soundEngine.playClick();
      setState((prev) => {
        const exists = prev.favorites.includes(itemId);
        const nextFavs = exists
          ? prev.favorites.filter((id) => id !== itemId)
          : [...prev.favorites, itemId];
        scheduleToast(exists ? '已取消收藏' : '已加入收藏夹', 'neutral');
        return { ...prev, favorites: nextFavs };
      });
    },
    [scheduleToast]
  );

  const markFlashcard = useCallback(
    (cardId: string, moduleId: ModuleId, status: MasteryStatus) => {
      if (status === 'mastered') {
        soundEngine.playCorrect();
      } else {
        soundEngine.playFlip();
      }

      setState((prev) => {
        const prevStatus = prev.flashcardMastery[cardId];
        const xpGain = status === 'mastered' ? (prevStatus === 'mastered' ? 4 : 15) : 6;
        const nextRecord = scheduleEbbinghaus(
          prev.ebbinghaus[cardId],
          cardId,
          'flashcard',
          moduleId,
          status === 'mastered'
        );

        const draft: PersistedState = {
          ...prev,
          flashcardMastery: {
            ...prev.flashcardMastery,
            [cardId]: status,
          },
          ebbinghaus: {
            ...prev.ebbinghaus,
            [cardId]: nextRecord,
          },
        };

        return applyRewardAndMilestones(draft, moduleId, xpGain, true, {
          text:
            status === 'mastered'
              ? `标记已掌握 +${xpGain} XP（已加入艾宾浩斯复习计划）`
              : `标记模糊 +${xpGain} XP（已加入待巩固队列）`,
          tone: status === 'mastered' ? 'success' : 'neutral',
        });
      });
    },
    [applyRewardAndMilestones]
  );

  const markPracticalCompleted = useCallback(
    (itemId: string, moduleId: ModuleId, toastLabel?: string, xpAmount = 15) => {
      soundEngine.playCorrect();
      setState((prev) => {
        const alreadyDone = prev.completedPracticalIds.includes(itemId);
        const xpGain = alreadyDone ? 5 : xpAmount;
        const draft: PersistedState = {
          ...prev,
          completedPracticalIds: alreadyDone
            ? prev.completedPracticalIds
            : [...prev.completedPracticalIds, itemId],
        };
        return applyRewardAndMilestones(draft, moduleId, xpGain, true, {
          text: toastLabel ?? `实操演练完成！+${xpGain} XP`,
          tone: 'success',
        });
      });
    },
    [applyRewardAndMilestones]
  );

  const submitScenarioAnswer = useCallback(
    (scenarioId: string, moduleId: ModuleId, selectedOptionId: string, isCorrect: boolean) => {
      if (isCorrect) {
        soundEngine.playCorrect();
      } else {
        soundEngine.playWrong();
      }

      setState((prev) => {
        const scenario = findScenarioById(scenarioId);
        const alreadyCorrect =
          scenario !== undefined && prev.solvedScenarios[scenarioId] === scenario.correctOptionId;
        const isEx = scenario?.stage === 4;
        const xpGain = isCorrect ? (alreadyCorrect ? 8 : isEx ? 35 : 25) : 8;

        const nextWrong = isCorrect
          ? prev.wrongScenarios.filter((id) => id !== scenarioId)
          : Array.from(new Set([...prev.wrongScenarios, scenarioId]));

        const nextRecord = scheduleEbbinghaus(
          prev.ebbinghaus[scenarioId],
          scenarioId,
          'scenario',
          moduleId,
          isCorrect
        );

        const draft: PersistedState = {
          ...prev,
          solvedScenarios: {
            ...prev.solvedScenarios,
            [scenarioId]: selectedOptionId,
          },
          wrongScenarios: nextWrong,
          ebbinghaus: {
            ...prev.ebbinghaus,
            [scenarioId]: nextRecord,
          },
        };

        return applyRewardAndMilestones(draft, moduleId, xpGain, true, {
          text: isCorrect
            ? isEx
              ? `EX 精进挑战成功！+${xpGain} XP`
              : `实战答对！+${xpGain} XP`
            : `已记入错题本并安排复习 +${xpGain} XP`,
          tone: isCorrect ? 'success' : 'neutral',
        });
      });
    },
    [applyRewardAndMilestones]
  );

  const completeReviewItem = useCallback(
    (itemId: string, remembered: boolean) => {
      if (remembered) {
        soundEngine.playCorrect();
      } else {
        soundEngine.playFlip();
      }
      setState((prev) => {
        const record = prev.ebbinghaus[itemId];
        if (!record) return prev;
        const nextRecord = scheduleEbbinghaus(
          record,
          record.itemId,
          record.itemType,
          record.module,
          remembered
        );
        const nextWrong =
          remembered && record.itemType === 'scenario'
            ? prev.wrongScenarios.filter((id) => id !== itemId)
            : prev.wrongScenarios;

        // Also sync solvedScenarios to correctOptionId when a wrong scenario is mastered via Ebbinghaus review
        let nextSolved = prev.solvedScenarios;
        if (remembered && record.itemType === 'scenario') {
          const scenario = findScenarioById(itemId);
          if (scenario) {
            nextSolved = {
              ...prev.solvedScenarios,
              [itemId]: scenario.correctOptionId,
            };
          }
        }

        const nextMastery =
          record.itemType === 'flashcard'
            ? {
                ...prev.flashcardMastery,
                [itemId]: (remembered ? 'mastered' : 'fuzzy') as MasteryStatus,
              }
            : prev.flashcardMastery;

        const draft: PersistedState = {
          ...prev,
          ebbinghaus: {
            ...prev.ebbinghaus,
            [itemId]: nextRecord,
          },
          wrongScenarios: nextWrong,
          solvedScenarios: nextSolved,
          flashcardMastery: nextMastery,
        };

        return applyRewardAndMilestones(draft, record.module, remembered ? 12 : 4, true, {
          text: remembered ? '复习巩固成功！+12 XP' : '已留在待复习列表，稍后再刷一遍~',
          tone: remembered ? 'success' : 'neutral',
        });
      });
    },
    [applyRewardAndMilestones]
  );

  const manualCheckIn = useCallback(() => {
    const today = getTodayDateStr();
    setState((prev) => {
      if (prev.checkInDates.includes(today)) {
        scheduleToast('今天已经打过卡啦，继续保持！', 'neutral');
        return prev;
      }
      soundEngine.playCorrect();
      const draft: PersistedState = {
        ...prev,
        checkInDates: [...prev.checkInDates, today],
      };
      return applyRewardAndMilestones(draft, prev.activeModule, 10, false, {
        text: '今日打卡成功！+10 XP',
        tone: 'success',
      });
    });
  }, [applyRewardAndMilestones, scheduleToast]);

  // Filter out stale IDs gracefully for backwards compatibility with old caches
  const dueReviews = useMemo(() => {
    const now = Date.now();
    return Object.values(state.ebbinghaus)
      .filter((r) => {
        const exists =
          r.itemType === 'flashcard'
            ? Boolean(findFlashcardById(r.itemId))
            : Boolean(findScenarioById(r.itemId));
        return exists && isDueForReview(r, now);
      })
      .sort((a, b) => a.nextReviewAt - b.nextReviewAt);
  }, [state.ebbinghaus]);

  const streakInfo = useMemo(
    () => calculateStreak(state.checkInDates),
    [state.checkInDates]
  );

  const todayActionCount = state.dailyActionsByDate[getTodayDateStr()] ?? 0;

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      resolvedTheme,
      toast,
      dueReviews,
      focusedItemId,
      streakInfo,
      todayActionCount,
      dailyGoal: DAILY_GOAL,
      setActiveModule,
      setActiveStage,
      toggleSoundMuted,
      toggleFurigana,
      setThemeMode,
      updateProfile,
      exportBackupJson,
      importBackupJson,
      resetAllData,
      toggleFavorite,
      markFlashcard,
      markPracticalCompleted,
      submitScenarioAnswer,
      completeReviewItem,
      manualCheckIn,
      showToast,
      jumpToItem,
      clearFocusedItem,
    }),
    [
      state,
      resolvedTheme,
      toast,
      dueReviews,
      focusedItemId,
      streakInfo,
      todayActionCount,
      setActiveModule,
      setActiveStage,
      toggleSoundMuted,
      toggleFurigana,
      setThemeMode,
      updateProfile,
      exportBackupJson,
      importBackupJson,
      resetAllData,
      toggleFavorite,
      markFlashcard,
      markPracticalCompleted,
      submitScenarioAnswer,
      completeReviewItem,
      manualCheckIn,
      showToast,
      jumpToItem,
      clearFocusedItem,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
