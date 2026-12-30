import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  findFlashcardById,
  findScenarioById,
  findStage2GroupById,
  findStage2SubItemById,
  getModuleExStats,
  getModuleMainlineStats,
  getStage2SubItemIds,
} from '../data/registry';
import { MODULE_CONFIGS } from '../types/learning';
import type {
  EbbinghausRecord,
  JpStage1GroupId,
  JpViewMode,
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
  recordFlashcardQuizWrong: (cardId: string, moduleId: ModuleId) => void;
  markStage2SubItem: (
    subItemId: string,
    groupId: string,
    moduleId: ModuleId,
    status: MasteryStatus
  ) => void;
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
  setLastFlashcard: (moduleId: ModuleId, cardId: string) => void;
  setLastJpStage1Group: (group: JpStage1GroupId) => void;
  setJpViewMode: (mode: JpViewMode) => void;
  setLastStage2Group: (moduleId: ModuleId, groupId: string) => void;
  setLastScenario: (bucketKey: string, scenarioId: string) => void;
}

const DAILY_GOAL = 10;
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
    setState((prev) => {
      let nextJpViewMode = prev.jpViewMode;
      if (moduleId === 'jp-teaching' && prev.jpViewMode !== 'all') {
        const targetCard =
          stageId === 'stage1' && itemId ? findFlashcardById(itemId) : undefined;
        const isWrittenCard = targetCard
          ? targetCard.category.startsWith('科一') || targetCard.category.startsWith('科二')
          : false;

        if (prev.jpViewMode === 'written') {
          if (stageId !== 'stage1' || (targetCard && !isWrittenCard)) {
            nextJpViewMode = 'all';
          }
        } else if (prev.jpViewMode === 'interview') {
          if (stageId === 'stage1' && targetCard && isWrittenCard) {
            nextJpViewMode = 'all';
          }
        }
      }

      return {
        ...prev,
        activeModule: moduleId,
        jpViewMode: nextJpViewMode,
        activeStageByModule: {
          ...prev.activeStageByModule,
          [moduleId]: stageId,
        },
      };
    });
  }, []);

  const clearFocusedItem = useCallback(() => {
    setFocusedItemId(null);
  }, []);

  const setLastFlashcard = useCallback((moduleId: ModuleId, cardId: string) => {
    setState((prev) => {
      if (prev.lastFlashcardIdByModule[moduleId] === cardId) return prev;
      return {
        ...prev,
        lastFlashcardIdByModule: {
          ...prev.lastFlashcardIdByModule,
          [moduleId]: cardId,
        },
      };
    });
  }, []);

  const setLastJpStage1Group = useCallback((group: JpStage1GroupId) => {
    setState((prev) => {
      const nextBuckets =
        group === 'k1' || group === 'k2'
          ? { ...prev.lastScenarioIdByBucket, jp_written_last_group: group }
          : prev.lastScenarioIdByBucket;
      if (
        prev.lastJpStage1Group === group &&
        nextBuckets === prev.lastScenarioIdByBucket
      ) {
        return prev;
      }
      return {
        ...prev,
        lastJpStage1Group: group,
        lastScenarioIdByBucket: nextBuckets,
      };
    });
  }, []);

  const setJpViewMode = useCallback((mode: JpViewMode) => {
    soundEngine.playClick();
    setFocusedItemId(null);
    setState((prev) => {
      let nextStage = prev.activeStageByModule['jp-teaching'];
      let nextGroup = prev.lastJpStage1Group;
      let nextBuckets = prev.lastScenarioIdByBucket;

      // Remember last written group (k1 or k2) & last interview stage before switching away
      if (prev.lastJpStage1Group === 'k1' || prev.lastJpStage1Group === 'k2') {
        nextBuckets = { ...nextBuckets, jp_written_last_group: prev.lastJpStage1Group };
      }
      if (prev.jpViewMode === 'interview') {
        nextBuckets = { ...nextBuckets, jp_interview_last_stage: nextStage };
      }

      if (mode === 'written') {
        if (nextStage !== 'stage1') {
          nextStage = 'stage1';
        }
        if (nextGroup === 'grammar') {
          const savedWritten = nextBuckets['jp_written_last_group'];
          nextGroup = savedWritten === 'k2' ? 'k2' : 'k1';
        }
      } else if (mode === 'interview') {
        const savedInterviewStage = nextBuckets['jp_interview_last_stage'];
        if (
          prev.jpViewMode === 'written' &&
          (savedInterviewStage === 'stage1' ||
            savedInterviewStage === 'stage2' ||
            savedInterviewStage === 'stage3' ||
            savedInterviewStage === 'stage4')
        ) {
          nextStage = savedInterviewStage;
        }
        if (nextStage === 'stage1' && (nextGroup === 'k1' || nextGroup === 'k2')) {
          nextGroup = 'grammar';
        }
      }

      return {
        ...prev,
        jpViewMode: mode,
        lastJpStage1Group: nextGroup,
        lastScenarioIdByBucket: nextBuckets,
        activeStageByModule: {
          ...prev.activeStageByModule,
          'jp-teaching': nextStage,
        },
      };
    });
  }, []);

  const setLastStage2Group = useCallback((moduleId: ModuleId, groupId: string) => {
    setState((prev) => {
      if (prev.lastStage2GroupIdByModule[moduleId] === groupId) return prev;
      return {
        ...prev,
        lastStage2GroupIdByModule: {
          ...prev.lastStage2GroupIdByModule,
          [moduleId]: groupId,
        },
      };
    });
  }, []);

  const setLastScenario = useCallback((bucketKey: string, scenarioId: string) => {
    setState((prev) => {
      if (prev.lastScenarioIdByBucket[bucketKey] === scenarioId) return prev;
      return {
        ...prev,
        lastScenarioIdByBucket: {
          ...prev.lastScenarioIdByBucket,
          [bucketKey]: scenarioId,
        },
      };
    });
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

  const recordFlashcardQuizWrong = useCallback(
    (cardId: string, moduleId: ModuleId) => {
      soundEngine.playWrong();
      setState((prev) => {
        const nextRecord = scheduleEbbinghaus(
          prev.ebbinghaus[cardId],
          cardId,
          'flashcard',
          moduleId,
          false
        );
        return {
          ...prev,
          flashcardMastery: {
            ...prev.flashcardMastery,
            [cardId]: 'fuzzy',
          },
          ebbinghaus: {
            ...prev.ebbinghaus,
            [cardId]: nextRecord,
          },
        };
      });
      scheduleToast('随堂小测答错啦，已自动加入错题/模糊与艾宾浩斯复习队列~', 'neutral');
    },
    [scheduleToast]
  );

  const markStage2SubItem = useCallback(
    (subItemId: string, groupId: string, moduleId: ModuleId, status: MasteryStatus) => {
      if (status === 'mastered') {
        soundEngine.playCorrect();
      } else {
        soundEngine.playFlip();
      }

      setState((prev) => {
        const prevStatus = prev.stage2ItemMastery[subItemId];
        const xpGain = status === 'mastered' ? (prevStatus === 'mastered' ? 2 : 6) : 3;

        const nextStage2Mastery: Record<string, MasteryStatus> = {
          ...prev.stage2ItemMastery,
          [subItemId]: status,
        };

        const nextRecord = scheduleEbbinghaus(
          prev.ebbinghaus[subItemId],
          subItemId,
          'stage2_item',
          moduleId,
          status === 'mastered'
        );

        // If all items in this Stage 2 group are mastered, auto-mark the group completed
        const groupObj = findStage2GroupById(moduleId, groupId);
        let nextCompleted = prev.completedPracticalIds;
        let autoGroupCompleted = false;
        if (groupObj) {
          const allIds = getStage2SubItemIds(groupObj);
          const allMastered =
            allIds.length > 0 && allIds.every((id) => nextStage2Mastery[id] === 'mastered');
          if (allMastered && !prev.completedPracticalIds.includes(groupId)) {
            nextCompleted = [...prev.completedPracticalIds, groupId];
            autoGroupCompleted = true;
          }
        }

        const draft: PersistedState = {
          ...prev,
          stage2ItemMastery: nextStage2Mastery,
          completedPracticalIds: nextCompleted,
          ebbinghaus: {
            ...prev.ebbinghaus,
            [subItemId]: nextRecord,
          },
        };

        return applyRewardAndMilestones(draft, moduleId, xpGain + (autoGroupCompleted ? 10 : 0), true, {
          text: autoGroupCompleted
            ? `本组全部条目已掌握！小组通关 +${xpGain + 10} XP`
            : status === 'mastered'
            ? `单条已掌握 +${xpGain} XP`
            : `已标模糊 +${xpGain} XP（已加入复习本）`,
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

        // If this is a Stage 2 group, sync all its sub-items to mastered as well
        const groupObj = findStage2GroupById(moduleId, itemId);
        let nextStage2Mastery = prev.stage2ItemMastery;
        if (groupObj) {
          nextStage2Mastery = { ...prev.stage2ItemMastery };
          for (const subId of getStage2SubItemIds(groupObj)) {
            nextStage2Mastery[subId] = 'mastered';
          }
        }

        const draft: PersistedState = {
          ...prev,
          stage2ItemMastery: nextStage2Mastery,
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

        const nextStage2Mastery =
          record.itemType === 'stage2_item'
            ? {
                ...prev.stage2ItemMastery,
                [itemId]: (remembered ? 'mastered' : 'fuzzy') as MasteryStatus,
              }
            : prev.stage2ItemMastery;

        const draft: PersistedState = {
          ...prev,
          ebbinghaus: {
            ...prev.ebbinghaus,
            [itemId]: nextRecord,
          },
          wrongScenarios: nextWrong,
          solvedScenarios: nextSolved,
          flashcardMastery: nextMastery,
          stage2ItemMastery: nextStage2Mastery,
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
            : r.itemType === 'stage2_item'
            ? Boolean(findStage2SubItemById(r.itemId))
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
      recordFlashcardQuizWrong,
      markStage2SubItem,
      markPracticalCompleted,
      submitScenarioAnswer,
      completeReviewItem,
      manualCheckIn,
      showToast,
      jumpToItem,
      clearFocusedItem,
      setLastFlashcard,
      setLastJpStage1Group,
      setJpViewMode,
      setLastStage2Group,
      setLastScenario,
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
      recordFlashcardQuizWrong,
      markStage2SubItem,
      markPracticalCompleted,
      submitScenarioAnswer,
      completeReviewItem,
      manualCheckIn,
      showToast,
      jumpToItem,
      clearFocusedItem,
      setLastFlashcard,
      setLastJpStage1Group,
      setJpViewMode,
      setLastStage2Group,
      setLastScenario,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
