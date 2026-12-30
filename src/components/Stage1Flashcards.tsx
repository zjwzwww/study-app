import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  HelpCircle,
  Lightbulb,
  List,
  RotateCw,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MODULE_DATASETS } from '../data/registry';
import { MODULE_CONFIGS } from '../types/learning';
import type { FlashcardItem, JpStage1GroupId } from '../types/learning';
import { soundEngine } from '../utils/sound';
import { DepthBadge, PitfallBox } from './DepthBadge';
import { FlashcardQuizBox } from './FlashcardQuizBox';
import { FuriganaText } from './FuriganaText';

type FilterMode = 'all' | 'fuzzy' | 'favorites';

const JP_STAGE1_GROUPS: {
  id: JpStage1GroupId;
  label: string;
  match: (card: FlashcardItem) => boolean;
}[] = [
  {
    id: 'k1',
    label: '科一 · 综合素质',
    match: (c) => c.category.startsWith('科一'),
  },
  {
    id: 'k2',
    label: '科二 · 教育知识',
    match: (c) => c.category.startsWith('科二'),
  },
  {
    id: 'grammar',
    label: '高中日语语法',
    match: (c) => !c.category.startsWith('科一') && !c.category.startsWith('科二'),
  },
];

function getJpGroupForCard(card: FlashcardItem): JpStage1GroupId {
  for (const grp of JP_STAGE1_GROUPS) {
    if (grp.match(card)) return grp.id;
  }
  return 'k1';
}

export const Stage1Flashcards: React.FC = () => {
  const {
    state,
    focusedItemId,
    clearFocusedItem,
    markFlashcard,
    recordFlashcardQuizWrong,
    toggleFavorite,
    toggleFurigana,
    setLastFlashcard,
    setLastJpStage1Group,
    setLastScenario,
  } = useApp();
  const moduleId = state.activeModule;
  const meta = MODULE_CONFIGS[moduleId];
  const allModuleCards = MODULE_DATASETS[moduleId].stage1;

  const jpViewMode = moduleId === 'jp-teaching' ? state.jpViewMode ?? 'all' : 'all';

  const visibleJpGroups = useMemo(() => {
    if (jpViewMode === 'written') {
      return JP_STAGE1_GROUPS.filter((g) => g.id === 'k1' || g.id === 'k2');
    }
    if (jpViewMode === 'interview') {
      return JP_STAGE1_GROUPS.filter((g) => g.id === 'grammar');
    }
    return JP_STAGE1_GROUPS;
  }, [jpViewMode]);

  const savedJpGroup: JpStage1GroupId = state.lastJpStage1Group ?? 'k1';
  const activeJpGroup: JpStage1GroupId = visibleJpGroups.some((g) => g.id === savedJpGroup)
    ? savedJpGroup
    : visibleJpGroups[0]?.id ?? 'k1';

  const groupScopeKey =
    moduleId === 'jp-teaching' ? `${moduleId}:${activeJpGroup}` : `${moduleId}:default`;
  const filterBucketKey = `s1_filter:${groupScopeKey}`;

  const rawSavedFilter = state.lastScenarioIdByBucket[filterBucketKey];
  const filter: FilterMode =
    rawSavedFilter === 'fuzzy' || rawSavedFilter === 'favorites' ? rawSavedFilter : 'all';

  const cardBucketKey = `s1_card:${groupScopeKey}:${filter}`;

  const groupCards = useMemo(() => {
    if (moduleId !== 'jp-teaching') return allModuleCards;
    const grp =
      visibleJpGroups.find((g) => g.id === activeJpGroup) ??
      visibleJpGroups[0] ??
      JP_STAGE1_GROUPS[0];
    return allModuleCards.filter(grp.match);
  }, [moduleId, allModuleCards, visibleJpGroups, activeJpGroup]);

  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [fallbackIndex, setFallbackIndex] = useState(0);

  const cards = useMemo(() => {
    if (filter === 'fuzzy') {
      return groupCards.filter((c) => state.flashcardMastery[c.id] === 'fuzzy');
    }
    if (filter === 'favorites') {
      return groupCards.filter((c) => state.favorites.includes(c.id));
    }
    return groupCards;
  }, [groupCards, filter, state.flashcardMastery, state.favorites]);

  // Reset flip state cleanly when switching group/module/filter without overwriting saved buckets
  useEffect(() => {
    setFlipped(false);
    setFallbackIndex(0);
  }, [groupScopeKey, filter]);

  // Derive active index directly from persisted per-(group, filter) bucket — zero cross-group overwrite!
  const savedCardIdForBucket =
    state.lastScenarioIdByBucket[cardBucketKey] ??
    (filter === 'all' ? state.lastFlashcardIdByModule[moduleId] : undefined);

  const resolvedSavedIdx = savedCardIdForBucket
    ? cards.findIndex((c) => c.id === savedCardIdForBucket)
    : -1;

  const safeIndex =
    cards.length === 0
      ? 0
      : resolvedSavedIdx >= 0
      ? resolvedSavedIdx
      : Math.min(fallbackIndex, cards.length - 1);

  const current = cards[safeIndex];

  const selectCardAt = (targetIdx: number) => {
    if (cards.length === 0) return;
    const clamped = ((targetIdx % cards.length) + cards.length) % cards.length;
    const targetCard = cards[clamped];
    setFallbackIndex(clamped);
    setFlipped(false);
    if (targetCard) {
      setLastScenario(cardBucketKey, targetCard.id);
      if (filter === 'all') {
        setLastFlashcard(moduleId, targetCard.id);
      }
    }
  };

  // Switch filter mode (all / fuzzy / favorites) with independent persisted resume per filter!
  const handleChangeFilter = (nextFilter: FilterMode) => {
    soundEngine.playClick();
    setFlipped(false);
    setFallbackIndex(0);
    setLastScenario(filterBucketKey, nextFilter);
  };

  // Handle explicit jump from Global Search or ReviewDrawer
  useEffect(() => {
    if (!focusedItemId) return;
    const targetCard = allModuleCards.find((c) => c.id === focusedItemId);
    if (!targetCard) return;

    if (moduleId === 'jp-teaching') {
      const targetGroup = getJpGroupForCard(targetCard);
      const targetScope = `${moduleId}:${targetGroup}`;
      if (targetGroup !== activeJpGroup) {
        setLastJpStage1Group(targetGroup);
      }
      setLastScenario(`s1_filter:${targetScope}`, 'all');
      setLastScenario(`s1_card:${targetScope}:all`, focusedItemId);
      setLastFlashcard(moduleId, focusedItemId);
      setFlipped(false);
      clearFocusedItem();
    } else {
      const targetScope = `${moduleId}:default`;
      setLastScenario(`s1_filter:${targetScope}`, 'all');
      setLastScenario(`s1_card:${targetScope}:all`, focusedItemId);
      setLastFlashcard(moduleId, focusedItemId);
      setFlipped(false);
      clearFocusedItem();
    }
  }, [
    focusedItemId,
    allModuleCards,
    moduleId,
    activeJpGroup,
    setLastJpStage1Group,
    setLastScenario,
    setLastFlashcard,
    clearFocusedItem,
  ]);

  const masteredCount = groupCards.filter(
    (c) => state.flashcardMastery[c.id] === 'mastered'
  ).length;
  const fuzzyCount = groupCards.filter(
    (c) => state.flashcardMastery[c.id] === 'fuzzy'
  ).length;
  const favCount = groupCards.filter((c) => state.favorites.includes(c.id)).length;

  const handleFlip = () => {
    soundEngine.playFlip();
    setFlipped((f) => !f);
  };

  const handleGo = (nextIdx: number) => {
    if (cards.length <= 1) return;
    soundEngine.playClick();
    selectCardAt(nextIdx);
  };

  return (
    <div className="space-y-4 animate-fade-up">
      {/* JP-Teaching Stage 1: Group Pill Bar (filtered purely by jpViewMode) */}
      {moduleId === 'jp-teaching' && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
          {visibleJpGroups.map((grp) => {
            const grpList = allModuleCards.filter(grp.match);
            const grpMastered = grpList.filter(
              (c) => state.flashcardMastery[c.id] === 'mastered'
            ).length;
            const isActive = activeJpGroup === grp.id;
            const isDone = grpList.length > 0 && grpMastered >= grpList.length;

            return (
              <button
                key={grp.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setLastJpStage1Group(grp.id);
                }}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-xs font-semibold transition active:scale-[0.98] cursor-pointer ${
                  isActive
                    ? `${meta.accentBorder} ${meta.accentSoftBg} ${meta.accentText}`
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>{grp.label}</span>
                <span className="text-[11px] opacity-80">
                  ({grpMastered}/{grpList.length})
                </span>
                {isDone && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
              </button>
            );
          })}
        </div>
      )}

      {/* Top Filter + Directory Button + Progress + Furigana Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `全部 (${groupCards.length})` },
              { id: 'fuzzy', label: `模糊 (${fuzzyCount})` },
              { id: 'favorites', label: `收藏 (${favCount})` },
            ] as { id: FilterMode; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleChangeFilter(item.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                filter === item.id
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500">
            已掌握 <strong className="text-slate-900">{masteredCount}</strong>/{groupCards.length}
          </span>

          {/* Directory Drawer Trigger (Accessible on both Mobile & Desktop) */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setDirectoryOpen(true);
            }}
            className="flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
            title="打开闪卡目录快速跳题"
          >
            <List className="h-3.5 w-3.5" />
            <span>目录</span>
          </button>

          {moduleId === 'jp-teaching' && (
            <button
              type="button"
              onClick={toggleFurigana}
              className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                state.showFurigana
                  ? `${meta.accentBorder} ${meta.accentSoftBg} ${meta.accentText}`
                  : 'border-slate-200 bg-white text-slate-500'
              }`}
            >
              {state.showFurigana ? (
                <Eye className="h-3.5 w-3.5" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" />
              )}
              假名{state.showFurigana ? '开' : '关'}
            </button>
          )}
        </div>
      </div>

      {!current ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-semibold text-slate-700">当前筛选下暂无闪卡</p>
          <p className="mt-1 text-xs text-slate-400">
            切换回「全部」即可继续学习，或先标记几张模糊/收藏卡片。
          </p>
          <button
            type="button"
            onClick={() => handleChangeFilter('all')}
            className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            查看全部闪卡
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left / Main Flashcard Column */}
          <div className="space-y-3 lg:col-span-8">
            <div
              role="button"
              tabIndex={0}
              onClick={handleFlip}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleFlip();
                }
              }}
              className="group relative min-h-[340px] cursor-pointer rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all duration-200 hover:border-slate-300 active:scale-[0.995] md:p-7"
            >
              {/* Card Header Meta */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-lg px-2.5 py-0.5 text-[11px] font-semibold ${meta.accentSoftBg} ${meta.accentText}`}
                  >
                    {current.category}
                  </span>
                  <DepthBadge depth={current.depth} showKey={flipped} />
                  {state.flashcardMastery[current.id] === 'mastered' && (
                    <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      已掌握
                    </span>
                  )}
                  {state.flashcardMastery[current.id] === 'fuzzy' && (
                    <span className="rounded-lg bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                      模糊 · 待巩固
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-400">
                  <span>
                    {safeIndex + 1} / {cards.length}
                  </span>
                  <RotateCw className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-90" />
                </div>
              </div>

              {!flipped ? (
                /* FRONT SIDE */
                <div
                  key={`front-${current.id}`}
                  className="animate-card-flip flex min-h-[250px] flex-col items-center justify-center py-8 text-center"
                >
                  <h2 className="text-xl leading-relaxed font-bold text-slate-900 sm:text-2xl">
                    <FuriganaText
                      text={current.frontTitle}
                      showFurigana={moduleId === 'jp-teaching' && state.showFurigana}
                    />
                  </h2>
                  {current.frontSubtitle && (
                    <p className="mt-3 max-w-md text-sm text-slate-500">
                      {current.frontSubtitle}
                    </p>
                  )}
                  <div className="mt-5 flex flex-wrap justify-center gap-1.5">
                    {current.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-500"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                  <div className="mt-8 inline-flex items-center gap-1.5 rounded-full bg-slate-100/90 px-3.5 py-1.5 text-xs font-medium text-slate-500">
                    <RotateCw className="h-3.5 w-3.5" />
                    点击卡片翻转查看核心逻辑、口诀与避雷提示
                  </div>
                </div>
              ) : (
                /* BACK SIDE */
                <div key={`back-${current.id}`} className="animate-card-flip mt-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <h3 className="text-base font-bold text-slate-900">
                      <FuriganaText
                        text={current.frontTitle}
                        showFurigana={moduleId === 'jp-teaching' && state.showFurigana}
                      />
                    </h3>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
                      Stage {current.stage} · {current.depth}
                    </span>
                  </div>

                  {/* Core Logic */}
                  <div className="space-y-1">
                    <p className="text-xs font-bold tracking-wide text-slate-400">核心逻辑</p>
                    <p className="text-sm leading-relaxed text-slate-800">
                      <FuriganaText
                        text={current.coreLogic}
                        showFurigana={moduleId === 'jp-teaching' && state.showFurigana}
                      />
                    </p>
                  </div>

                  {/* Mnemonic */}
                  {current.mnemonic && (
                    <div
                      className={`rounded-2xl border p-3.5 ${meta.accentBorder} ${meta.accentSoftBg}`}
                    >
                      <div
                        className={`flex items-center gap-1.5 text-xs font-bold ${meta.accentText}`}
                      >
                        <Lightbulb className="h-3.5 w-3.5" />
                        {meta.mnemonicLabel}
                      </div>
                      <p className="mt-1 text-sm leading-relaxed font-medium text-slate-800">
                        <FuriganaText
                          text={current.mnemonic}
                          showFurigana={moduleId === 'jp-teaching' && state.showFurigana}
                        />
                      </p>
                    </div>
                  )}

                  {/* Pitfall Callout */}
                  <PitfallBox
                    label={meta.pitfallLabel}
                    text={current.pitfall}
                    showFurigana={moduleId === 'jp-teaching' && state.showFurigana}
                  />

                  {/* Examples */}
                  <div className="space-y-2">
                    <p className="text-xs font-bold tracking-wide text-slate-400">实战例句 / 答题示范</p>
                    {current.examples.map((ex, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-slate-100 bg-slate-50/80 p-3"
                      >
                        <p className="text-sm leading-relaxed font-semibold text-slate-900">
                          <FuriganaText
                            text={ex.text}
                            showFurigana={moduleId === 'jp-teaching' && state.showFurigana}
                          />
                        </p>
                        <p className="mt-1 text-xs text-slate-600">{ex.translation}</p>
                        {ex.note && (
                          <p className="mt-1 text-[11px] font-medium text-slate-400">
                            注：{ex.note}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Optional Collapsible Inline Quick Quiz (only shown when card has `quiz`) */}
                  {current.quiz && (
                    <FlashcardQuizBox
                      key={current.id}
                      cardId={current.id}
                      moduleId={moduleId}
                      quiz={current.quiz}
                      showFurigana={moduleId === 'jp-teaching' && state.showFurigana}
                      onWrongAnswer={() => recordFlashcardQuizWrong(current.id, moduleId)}
                    />
                  )}
                </div>
              )}
            </div>

            {/* Action Bar */}
            <div className="flex items-center justify-between gap-1.5 sm:gap-2">
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleGo(safeIndex - 1)}
                  disabled={cards.length <= 1}
                  className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 disabled:opacity-40 cursor-pointer sm:h-11 sm:w-11"
                  aria-label="上一张"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleGo(safeIndex + 1)}
                  disabled={cards.length <= 1}
                  className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 disabled:opacity-40 cursor-pointer sm:h-11 sm:w-11"
                  aria-label="下一张"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>

              <div className="flex items-center justify-end gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => toggleFavorite(current.id)}
                  className={`flex h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-2xl border px-2.5 text-xs font-semibold transition cursor-pointer sm:h-11 sm:gap-1.5 sm:px-3.5 ${
                    state.favorites.includes(current.id)
                      ? 'border-amber-300 bg-amber-50 text-amber-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Bookmark
                    className={`h-4 w-4 ${
                      state.favorites.includes(current.id) ? 'fill-amber-400 text-amber-500' : ''
                    }`}
                  />
                  收藏
                </button>

                <button
                  type="button"
                  onClick={() => markFlashcard(current.id, moduleId, 'fuzzy')}
                  className="flex h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-2xl border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 cursor-pointer sm:h-11 sm:gap-1.5 sm:px-4"
                >
                  <HelpCircle className="h-4 w-4" />
                  模糊
                </button>

                <button
                  type="button"
                  onClick={() => {
                    markFlashcard(current.id, moduleId, 'mastered');
                    setFlipped(false);
                    if (filter === 'fuzzy') {
                      const remaining = cards.filter((c) => c.id !== current.id);
                      if (remaining.length > 0) {
                        const nextRemainingIdx = Math.min(safeIndex, remaining.length - 1);
                        setFallbackIndex(nextRemainingIdx);
                        setLastScenario(cardBucketKey, remaining[nextRemainingIdx].id);
                      }
                    } else if (cards.length > 1) {
                      selectCardAt(safeIndex + 1);
                    }
                  }}
                  className="flex h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-2xl bg-emerald-600 px-3 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 cursor-pointer sm:h-11 sm:gap-1.5 sm:px-4"
                >
                  <Check className="h-4 w-4" />
                  已掌握
                </button>
              </div>
            </div>
          </div>

          {/* Right Deck List (Desktop Web Convenience) */}
          <aside className="hidden space-y-2 lg:col-span-4 lg:block">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xs font-bold tracking-wide text-slate-500">Stage 1 闪卡目录</h3>
                <span className="text-[11px] text-slate-400">点击直达</span>
              </div>
              <div className="max-h-[560px] space-y-1.5 overflow-y-auto pr-1">
                {cards.map((card, i) => {
                  const status = state.flashcardMastery[card.id] ?? 'unseen';
                  const isCurrent = i === safeIndex;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        selectCardAt(i);
                      }}
                      className={`flex w-full items-start justify-between gap-2 rounded-xl border p-3 text-left transition cursor-pointer ${
                        isCurrent
                          ? `${meta.accentBorder} ${meta.accentSoftBg}`
                          : 'border-slate-100 bg-slate-50/60 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900">
                          <span className="mr-1 font-mono text-[10px] text-slate-400">
                            {String(i + 1).padStart(2, '0')}
                          </span>
                          <FuriganaText text={card.frontTitle} showFurigana={false} />
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                          {card.category} · {card.difficulty}
                        </p>
                      </div>
                      <span
                        className={`mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          status === 'mastered'
                            ? 'bg-emerald-100 text-emerald-700'
                            : status === 'fuzzy'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-slate-200/70 text-slate-500'
                        }`}
                      >
                        {status === 'mastered' ? '已掌握' : status === 'fuzzy' ? '模糊' : '未学'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile & Desktop Quick Directory Drawer (portaled to body to avoid transform containing-block traps) */}
      {directoryOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[2px] md:items-center md:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setDirectoryOpen(false);
            }}
          >
            <div className="flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-[#F4F6F9] shadow-2xl animate-fade-up md:rounded-3xl">
              <div className="flex items-center justify-between border-b border-slate-200/80 bg-white px-5 py-3.5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    闪卡目录（共 {cards.length} 张）
                  </h3>
                  <p className="text-[11px] text-slate-500">点击任意条目立即跳转学习</p>
                </div>
                <button
                  type="button"
                  onClick={() => setDirectoryOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 cursor-pointer"
                  aria-label="关闭目录"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-1.5 overflow-y-auto p-3.5 pb-safe">
                {cards.map((card, i) => {
                  const status = state.flashcardMastery[card.id] ?? 'unseen';
                  const isCurrent = i === safeIndex;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        selectCardAt(i);
                        setDirectoryOpen(false);
                      }}
                      className={`flex w-full items-start justify-between gap-2 rounded-2xl border p-3 text-left transition cursor-pointer ${
                        isCurrent
                          ? `${meta.accentBorder} ${meta.accentSoftBg}`
                          : 'border-slate-200/80 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900">
                          <span className="mr-1.5 font-mono text-[11px] text-slate-400">
                            {String(i + 1).padStart(2, '0')}
                          </span>
                          <FuriganaText text={card.frontTitle} showFurigana={false} />
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                          {card.category} · {card.difficulty}
                        </p>
                      </div>
                      <span
                        className={`mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          status === 'mastered'
                            ? 'bg-emerald-100 text-emerald-700'
                            : status === 'fuzzy'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {status === 'mastered' ? '已掌握' : status === 'fuzzy' ? '模糊' : '未学'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
