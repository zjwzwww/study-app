import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  CheckCircle2,
  CheckSquare,
  Copy,
  List,
  MessageSquareQuote,
  Pause,
  Play,
  Puzzle,
  RotateCcw,
  Shuffle,
  Square,
  Timer,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MODULE_DATASETS } from '../data/registry';
import { MODULE_CONFIGS } from '../types/learning';
import type {
  BuilderPracticalItem,
  MockDeckPracticalItem,
  ScenarioItem,
} from '../types/learning';
import { soundEngine } from '../utils/sound';
import { copyTextReliable } from '../utils/clipboard';
import { DepthBadge, PitfallBox } from './DepthBadge';
import { FuriganaText, stripFuriganaMarkup } from './FuriganaText';
import { ScenarioRunner } from './ScenarioRunner';

type Stage3SubTab =
  | { id: string; kind: 'mock_deck'; label: string; item: MockDeckPracticalItem }
  | { id: string; kind: 'builder'; label: string; item: BuilderPracticalItem }
  | {
      id: 'scenarios';
      kind: 'scenarios';
      label: string;
      scenarios: (ScenarioItem & { kind: 'scenario' })[];
    };

function resolveTabIdForFocus(
  focusId: string | null,
  subTabs: Stage3SubTab[]
): string | null {
  if (!focusId) return null;
  if (focusId.includes('::')) {
    const [targetTabId] = focusId.split('::');
    if (subTabs.some((t) => t.id === targetTabId)) return targetTabId;
  }
  if (
    subTabs.some(
      (t) => t.kind === 'scenarios' && t.scenarios.some((sc) => sc.id === focusId)
    )
  ) {
    return 'scenarios';
  }
  return null;
}

export const Stage3PracticalHub: React.FC = () => {
  const { state, focusedItemId, clearFocusedItem, markPracticalCompleted, setLastScenario } =
    useApp();
  const moduleId = state.activeModule;
  const meta = MODULE_CONFIGS[moduleId];
  const rawItems = MODULE_DATASETS[moduleId].stage3;
  const subTabBucketKey = `${moduleId}:stage3_subtab`;

  const subTabs = useMemo<Stage3SubTab[]>(() => {
    const tabs: Stage3SubTab[] = [];
    const scenarios: (ScenarioItem & { kind: 'scenario' })[] = [];

    for (const item of rawItems) {
      if (item.kind === 'mock_deck') {
        tabs.push({ id: item.id, kind: 'mock_deck', label: item.badge, item });
      } else if (item.kind === 'builder') {
        tabs.push({ id: item.id, kind: 'builder', label: item.badge, item });
      } else if (item.kind === 'scenario') {
        scenarios.push(item);
      }
    }

    if (scenarios.length > 0) {
      tabs.push({
        id: 'scenarios',
        kind: 'scenarios',
        label:
          moduleId === 'jp-teaching'
            ? `答辩与实战 (${scenarios.length})`
            : `常规情景实战 (${scenarios.length})`,
        scenarios,
      });
    }
    return tabs;
  }, [rawItems, moduleId]);

  const [activeTabId, setActiveTabId] = useState<string>(() => {
    const fromFocus = resolveTabIdForFocus(focusedItemId, subTabs);
    if (fromFocus) return fromFocus;
    const savedTab = state.lastScenarioIdByBucket[subTabBucketKey];
    if (savedTab && subTabs.some((t) => t.id === savedTab)) return savedTab;
    return subTabs[0]?.id ?? '';
  });

  useEffect(() => {
    const resolved = resolveTabIdForFocus(focusedItemId, subTabs);
    if (resolved) {
      setActiveTabId(resolved);
      setLastScenario(subTabBucketKey, resolved);
      return;
    }
    const savedTab = state.lastScenarioIdByBucket[subTabBucketKey];
    if (savedTab && subTabs.some((t) => t.id === savedTab)) {
      setActiveTabId(savedTab);
      return;
    }
    setActiveTabId(subTabs[0]?.id ?? '');
    // Intentionally only reset on module switch — NOT when focusedItemId clears after consumption
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleId, subTabs]);

  useEffect(() => {
    const resolved = resolveTabIdForFocus(focusedItemId, subTabs);
    if (resolved) {
      setActiveTabId(resolved);
      setLastScenario(subTabBucketKey, resolved);
    }
  }, [focusedItemId, subTabs, subTabBucketKey, setLastScenario]);

  const activeTab = subTabs.find((t) => t.id === activeTabId) ?? subTabs[0];
  if (!activeTab) return null;

  const showFuri = moduleId === 'jp-teaching' && state.showFurigana;
  const focusedMockCardId =
    focusedItemId && focusedItemId.startsWith(`${activeTab.id}::`)
      ? focusedItemId.split('::')[1] ?? null
      : null;

  return (
    <div className="space-y-4 animate-fade-up">
      {/* Sub-tab Strip */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5 pr-2 sm:gap-2">
        {subTabs.map((tab) => {
          const isActive = tab.id === activeTab.id;
          let isDone = false;
          if (tab.kind === 'mock_deck' || tab.kind === 'builder') {
            isDone = state.completedPracticalIds.includes(tab.item.id);
          } else {
            isDone =
              tab.scenarios.length > 0 &&
              tab.scenarios.every((sc) => state.solvedScenarios[sc.id] === sc.correctOptionId);
          }

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTabId(tab.id);
                setLastScenario(subTabBucketKey, tab.id);
              }}
              className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition cursor-pointer sm:gap-1.5 sm:px-3.5 sm:py-2 ${
                isActive
                  ? `${meta.accentBorder} ${meta.accentSoftBg} ${meta.accentText}`
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.kind === 'mock_deck' && <Timer className="h-3.5 w-3.5" />}
              {tab.kind === 'builder' && <Puzzle className="h-3.5 w-3.5" />}
              {tab.kind === 'scenarios' && <MessageSquareQuote className="h-3.5 w-3.5" />}
              <span>{tab.label}</span>
              {isDone && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
            </button>
          );
        })}
      </div>

      {activeTab.kind === 'mock_deck' && (
        <MockTeachingDeckView
          item={activeTab.item}
          showFurigana={showFuri}
          isCompleted={state.completedPracticalIds.includes(activeTab.item.id)}
          focusedMockCardId={focusedMockCardId}
          onClearFocus={clearFocusedItem}
          onMarkCompleted={() =>
            markPracticalCompleted(
              activeTab.item.id,
              moduleId,
              '完成 10 分钟全日语模拟试讲演练！+20 XP',
              20
            )
          }
        />
      )}

      {activeTab.kind === 'builder' && (
        <Stage3BuilderView
          key={activeTab.item.id}
          item={activeTab.item}
          showFurigana={showFuri}
          isCompleted={state.completedPracticalIds.includes(activeTab.item.id)}
          onCompleteCopy={() =>
            markPracticalCompleted(
              activeTab.item.id,
              moduleId,
              '已复制积木拼装成品！实操演练 +15 XP',
              15
            )
          }
        />
      )}

      {activeTab.kind === 'scenarios' && (
        <ScenarioRunner scenarios={activeTab.scenarios} />
      )}
    </div>
  );
};

/* --- 10-Minute / 5-Minute Switchable Mock Teaching Draw Card --- */
const MockTeachingDeckView: React.FC<{
  item: MockDeckPracticalItem;
  showFurigana: boolean;
  isCompleted: boolean;
  focusedMockCardId: string | null;
  onClearFocus: () => void;
  onMarkCompleted: () => void;
}> = ({
  item,
  showFurigana,
  isCompleted,
  focusedMockCardId,
  onClearFocus,
  onMarkCompleted,
}) => {
  const { state, setLastScenario } = useApp();
  const meta = MODULE_CONFIGS[item.module];
  const cards = item.mockCards;
  const deckBucketKey = `${item.module}:mock_deck:${item.id}`;

  const [mockIdx, setMockIdx] = useState<number>(() => {
    const savedId = state.lastScenarioIdByBucket[deckBucketKey];
    if (savedId) {
      const idx = cards.findIndex((c) => c.id === savedId);
      if (idx >= 0) return idx;
    }
    return 0;
  });
  const [durationMin, setDurationMin] = useState<5 | 10>(item.defaultMinutes ?? 10);
  const [secondsLeft, setSecondsLeft] = useState((item.defaultMinutes ?? 10) * 60);
  const [running, setRunning] = useState(false);
  const [checkedPoints, setCheckedPoints] = useState<number[]>([]);
  const [directoryOpen, setDirectoryOpen] = useState(false);

  useEffect(() => {
    if (!focusedMockCardId) return;
    const matchIdx = cards.findIndex((c) => c.id === focusedMockCardId);
    if (matchIdx >= 0) {
      setMockIdx(matchIdx);
      setLastScenario(deckBucketKey, cards[matchIdx].id);
      setRunning(false);
      setSecondsLeft(durationMin * 60);
      setCheckedPoints([]);
      onClearFocus();
    }
  }, [focusedMockCardId, cards, deckBucketKey, durationMin, setLastScenario, onClearFocus]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          soundEngine.playLevelUp();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  const activeCard = cards[mockIdx] ?? cards[0];
  if (!activeCard) return null;

  const handleSwitchDuration = (mins: 5 | 10) => {
    soundEngine.playClick();
    setDurationMin(mins);
    setRunning(false);
    setSecondsLeft(mins * 60);
  };

  const selectMockIndex = (next: number) => {
    const safe = Math.max(0, Math.min(next, cards.length - 1));
    setMockIdx(safe);
    setLastScenario(deckBucketKey, cards[safe].id);
    setRunning(false);
    setSecondsLeft(durationMin * 60);
    setCheckedPoints([]);
  };

  const handleDrawRandom = () => {
    if (cards.length <= 1) return;
    soundEngine.playFlip();
    selectMockIndex((mockIdx + 1) % cards.length);
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${meta.accentSoftBg} ${meta.accentText}`}
              >
                {item.badge}
              </span>
              <DepthBadge depth={item.depth} />
            </div>
            <h2 className="text-base font-bold text-slate-900">{item.title}</h2>
            <p className="text-xs leading-relaxed text-slate-500">{item.summary}</p>
          </div>
          <button
            type="button"
            onClick={onMarkCompleted}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
              isCompleted
                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'bg-emerald-600 text-white shadow-xs hover:bg-emerald-700'
            }`}
          >
            <Check className="h-3.5 w-3.5" />
            {isCompleted ? '已完成试讲 ✓' : '完成试讲打卡 (+20 XP)'}
          </button>
        </div>

        <PitfallBox
          label={meta.pitfallLabel}
          text={item.pitfall}
          showFurigana={showFurigana}
        />
      </div>

      {/* Interactive Draw Card + 5/10 Min Switchable Timer */}
      <div className={`rounded-3xl border p-4 md:p-5 ${meta.accentBorder} ${meta.accentSoftBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Timer className={`h-4 w-4 ${meta.accentText}`} />
            <span className={`text-sm font-bold ${meta.accentText}`}>
              模拟抽题纸 {mockIdx + 1}/{cards.length}
            </span>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              {activeCard.level}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* 5 min / 10 min Switch */}
            {item.allowDurationSwitch && (
              <div className="flex items-center rounded-full border border-slate-200 bg-white p-0.5">
                {([5, 10] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleSwitchDuration(m)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      durationMin === m
                        ? `${meta.accentBg} text-white`
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {m}分钟
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setDirectoryOpen(true);
              }}
              className="flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 cursor-pointer"
            >
              <List className="h-3.5 w-3.5" />
              目录
            </button>

            <button
              type="button"
              onClick={handleDrawRandom}
              className="flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50 cursor-pointer"
            >
              <Shuffle className="h-3.5 w-3.5" />
              换一道抽题
            </button>
          </div>
        </div>

        <div className="mt-3 rounded-2xl bg-white p-4 shadow-2xs md:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-1.5">
              <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                课型：{activeCard.lessonType}
              </span>
              <h3 className="text-base font-bold text-slate-900">
                <FuriganaText text={activeCard.topic} showFurigana={showFurigana} />
              </h3>
              <p className="text-xs font-medium text-slate-700">
                核心目标：
                <FuriganaText text={activeCard.targetGrammar} showFurigana={showFurigana} />
              </p>
              <p className="text-xs text-slate-400">学情设定：{activeCard.studentProfile}</p>
            </div>

            {/* Countdown Clock */}
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <span
                className={`font-mono text-xl font-extrabold ${
                  secondsLeft <= 60 ? 'text-rose-600' : 'text-slate-900'
                }`}
              >
                {mm}:{ss}
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setRunning((r) => !r);
                }}
                className={`flex h-9 w-9 items-center justify-center rounded-xl text-white cursor-pointer ${meta.accentBg}`}
                aria-label={running ? '暂停计时' : '开始计时'}
              >
                {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setRunning(false);
                  setSecondsLeft(durationMin * 60);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 cursor-pointer"
                aria-label="重置计时"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Checkpoints */}
          <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3">
            <p className="text-[11px] font-bold text-slate-400">试讲评分自检清单（可勾选）</p>
            {activeCard.checkpoints.map((cp, idx) => {
              const done = checkedPoints.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setCheckedPoints((prev) =>
                      prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]
                    );
                  }}
                  className="flex w-full items-start gap-2 rounded-xl px-2 py-1.5 text-left text-xs transition hover:bg-slate-50 cursor-pointer"
                >
                  {done ? (
                    <CheckSquare className={`mt-0.5 h-4 w-4 shrink-0 ${meta.accentText}`} />
                  ) : (
                    <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                  )}
                  <span className={done ? 'text-slate-400 line-through' : 'text-slate-700'}>
                    {cp}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Optional Examiner Defense Preview */}
          {activeCard.defenseQuestion && (
            <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
              <FuriganaText text={activeCard.defenseQuestion} showFurigana={showFurigana} />
            </div>
          )}
        </div>
      </div>

      {/* Mock Deck Directory Modal (portaled to body to prevent transform containing-block clipping) */}
      {directoryOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 backdrop-blur-[2px] md:items-center md:p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setDirectoryOpen(false);
            }}
          >
            <div className="flex max-h-[82vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-[#F6F7F9] shadow-2xl animate-fade-up md:rounded-3xl">
              <div className="flex items-center justify-between border-b border-slate-200/80 bg-white px-5 py-3.5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">10 分钟全日语试讲抽题目录</h3>
                  <p className="text-[11px] text-slate-500">共 {cards.length} 套真题抽题纸 · 点击直达</p>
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
              <div className="flex-1 space-y-2 overflow-y-auto p-3.5 pb-safe">
                {cards.map((card, i) => {
                  const isCurrent = i === mockIdx;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        selectMockIndex(i);
                        setDirectoryOpen(false);
                      }}
                      className={`w-full rounded-2xl border p-3 text-left transition cursor-pointer ${
                        isCurrent
                          ? `${meta.accentBorder} ${meta.accentSoftBg}`
                          : 'border-slate-200/80 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-bold text-slate-400">
                          #{String(i + 1).padStart(2, '0')}
                        </span>
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {card.lessonType}
                        </span>
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                          {card.level}
                        </span>
                        {isCurrent && (
                          <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            当前
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-bold text-slate-900">
                        <FuriganaText text={card.topic} showFurigana={showFurigana} />
                      </p>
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

/* --- Interactive Email / Lesson Plan Block Builder --- */
const Stage3BuilderView: React.FC<{
  item: BuilderPracticalItem;
  showFurigana: boolean;
  isCompleted: boolean;
  onCompleteCopy: () => void;
}> = ({ item, showFurigana, isCompleted, onCompleteCopy }) => {
  const meta = MODULE_CONFIGS[item.module];

  const initialSelection = useMemo(() => {
    const map: Record<string, string> = {};
    for (const sec of item.sections) {
      if (sec.options[0]) {
        map[sec.id] = sec.options[0].id;
      }
    }
    return map;
  }, [item.sections]);

  const [selectedBySection, setSelectedBySection] =
    useState<Record<string, string>>(initialSelection);
  const [justCopied, setJustCopied] = useState(false);

  const assembledParts = useMemo(() => {
    return item.sections
      .map((sec) => {
        const chosenId = selectedBySection[sec.id];
        return sec.options.find((o) => o.id === chosenId) ?? sec.options[0];
      })
      .filter(Boolean);
  }, [item.sections, selectedBySection]);

  const assembledRaw = assembledParts.map((p) => p.content).join('\n\n');

  const handleRandomize = () => {
    soundEngine.playFlip();
    const next: Record<string, string> = {};
    for (const sec of item.sections) {
      const pick = sec.options[Math.floor(Math.random() * sec.options.length)];
      if (pick) next[sec.id] = pick.id;
    }
    setSelectedBySection(next);
  };

  const handleCopyAll = async () => {
    const cleanText = stripFuriganaMarkup(assembledRaw);
    await copyTextReliable(cleanText);
    setJustCopied(true);
    onCompleteCopy();
    window.setTimeout(() => setJustCopied(false), 1800);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${meta.accentSoftBg} ${meta.accentText}`}
            >
              {item.badge}
            </span>
            <DepthBadge depth={item.depth} />
            {isCompleted && (
              <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                已完成演练 ✓
              </span>
            )}
          </div>
        </div>
        <h2 className="text-base font-bold text-slate-900">{item.title}</h2>
        <p className="text-xs leading-relaxed text-slate-500">{item.summary}</p>
        <PitfallBox
          label={meta.pitfallLabel}
          text={item.pitfall}
          showFurigana={showFurigana}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Block Picker */}
        <div className="space-y-3 lg:col-span-7">
          {item.sections.map((section) => (
            <div
              key={section.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs"
            >
              <p className="mb-2.5 text-xs font-bold text-slate-700">{section.label}</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {section.options.map((opt) => {
                  const isSelected = selectedBySection[section.id] === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedBySection((prev) => ({
                          ...prev,
                          [section.id]: opt.id,
                        }));
                      }}
                      className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                        isSelected
                          ? `${meta.accentBorder} ${meta.accentSoftBg} ring-1 ring-inset ring-black/5`
                          : 'border-slate-200/80 bg-slate-50/50 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-bold ${
                            isSelected ? meta.accentText : 'text-slate-800'
                          }`}
                        >
                          {opt.title}
                        </span>
                        {isSelected && (
                          <Check className={`h-3.5 w-3.5 shrink-0 ${meta.accentText}`} />
                        )}
                      </div>
                      {opt.note && (
                        <p className="mt-1 text-[11px] text-slate-500">{opt.note}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Right / Bottom: Live Preview */}
        <div className="lg:col-span-5">
          <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-xs font-bold text-slate-900">实时拼装成品预览</h3>
                <p className="text-[11px] text-slate-400">{item.outputHint}</p>
              </div>
              <button
                type="button"
                onClick={handleRandomize}
                className="flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5" />
                随机搭配
              </button>
            </div>

            <div className="mt-3 max-h-[360px] space-y-3 overflow-y-auto rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-800 whitespace-pre-wrap">
              {assembledParts.map((part) => (
                <div key={part.id}>
                  <FuriganaText text={part.content} showFurigana={showFurigana} />
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleCopyAll}
              className={`mt-3 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-xs font-bold text-white shadow-xs transition cursor-pointer ${meta.accentBg} hover:opacity-95`}
            >
              {justCopied ? (
                <>
                  <Check className="h-4 w-4" />
                  已复制到剪贴板！
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  一键复制成品 (+15 XP)
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
