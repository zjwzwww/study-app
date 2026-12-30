import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  List,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MODULE_CONFIGS } from '../types/learning';
import type { ScenarioItem } from '../types/learning';
import { soundEngine } from '../utils/sound';
import { copyTextReliable } from '../utils/clipboard';
import { shuffleWithSeed, VISUAL_LETTERS } from '../utils/shuffle';
import { DepthBadge, PitfallBox } from './DepthBadge';
import { FuriganaText, stripFuriganaMarkup } from './FuriganaText';

interface ScenarioRunnerProps {
  scenarios: ScenarioItem[];
  isExMode?: boolean;
}

export const ScenarioRunner: React.FC<ScenarioRunnerProps> = ({
  scenarios,
  isExMode = false,
}) => {
  const {
    state,
    focusedItemId,
    clearFocusedItem,
    submitScenarioAnswer,
    toggleFavorite,
    setLastScenario,
    showToast,
  } = useApp();
  const moduleId = state.activeModule;
  const meta = MODULE_CONFIGS[moduleId];
  const bucketKey = `${moduleId}:${isExMode ? 'stage4' : 'stage3'}`;

  const [index, setIndex] = useState<number>(() => {
    const savedId = state.lastScenarioIdByBucket[bucketKey];
    if (savedId) {
      const idx = scenarios.findIndex((s) => s.id === savedId);
      if (idx >= 0) return idx;
    }
    return 0;
  });
  const [localSelected, setLocalSelected] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [shuffleSaltById, setShuffleSaltById] = useState<Record<string, number>>({});
  const [copiedModel, setCopiedModel] = useState(false);
  const [directoryOpen, setDirectoryOpen] = useState(false);

  // Restore saved progress when switching module or EX mode
  useEffect(() => {
    const savedId = state.lastScenarioIdByBucket[bucketKey];
    const savedIdx = savedId ? scenarios.findIndex((s) => s.id === savedId) : -1;
    setIndex(savedIdx >= 0 ? savedIdx : 0);
    setLocalSelected(null);
    setRetrying(false);
    setDirectoryOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moduleId, isExMode, bucketKey]);

  // Explicit jump from Global Search or ReviewDrawer takes priority
  useEffect(() => {
    if (!focusedItemId) return;
    const matchIdx = scenarios.findIndex((s) => s.id === focusedItemId);
    if (matchIdx >= 0) {
      setIndex(matchIdx);
      setLastScenario(bucketKey, scenarios[matchIdx].id);
      setLocalSelected(null);
      setRetrying(state.wrongScenarios.includes(focusedItemId));
      clearFocusedItem();
    }
  }, [focusedItemId, scenarios, state.wrongScenarios, bucketKey, setLastScenario, clearFocusedItem]);

  const current = scenarios[index] ?? scenarios[0];

  const shuffleSalt = current ? shuffleSaltById[current.id] ?? 0 : 0;
  const shuffledOptions = useMemo(() => {
    if (!current) return [];
    return shuffleWithSeed(current.options, `${current.id}#v${shuffleSalt}`);
  }, [current, shuffleSalt]);

  if (!current) return null;

  const savedSelection = state.solvedScenarios[current.id];
  const chosenId = retrying ? localSelected : localSelected ?? savedSelection ?? null;
  const isAnswered = chosenId !== null;
  const isCorrect = chosenId === current.correctOptionId;
  const isFav = state.favorites.includes(current.id);
  const showFuri = moduleId === 'jp-teaching' && state.showFurigana;

  const correctVisualIdx = shuffledOptions.findIndex(
    (opt) => opt.id === current.correctOptionId
  );
  const displayedCorrectLetter =
    correctVisualIdx >= 0
      ? VISUAL_LETTERS[correctVisualIdx] ?? current.correctOptionId
      : current.correctOptionId;

  const handleSelectOption = (optionId: string) => {
    if (isAnswered) return;
    setLocalSelected(optionId);
    setRetrying(false);
    setLastScenario(bucketKey, current.id);
    submitScenarioAnswer(
      current.id,
      moduleId,
      optionId,
      optionId === current.correctOptionId
    );
  };

  const handleRetry = () => {
    soundEngine.playClick();
    setLocalSelected(null);
    setRetrying(true);
    setShuffleSaltById((prev) => ({
      ...prev,
      [current.id]: (prev[current.id] ?? 0) + 1,
    }));
  };

  const handleSwitchCase = (nextIndex: number) => {
    const safeIdx = Math.max(0, Math.min(nextIndex, scenarios.length - 1));
    soundEngine.playClick();
    setIndex(safeIdx);
    setLastScenario(bucketKey, scenarios[safeIdx].id);
    setLocalSelected(null);
    setRetrying(false);
  };

  const handleCopyModel = async () => {
    await copyTextReliable(stripFuriganaMarkup(current.modelResponse));
    soundEngine.playClick();
    setCopiedModel(true);
    showToast('已复制推荐标准表达', 'success');
    window.setTimeout(() => setCopiedModel(false), 1600);
  };

  const solvedCorrectCount = scenarios.filter(
    (sc) => state.solvedScenarios[sc.id] === sc.correctOptionId
  ).length;

  return (
    <div className="space-y-4">
      {/* Case Selector Strip + Directory Trigger */}
      <div className="flex items-center gap-2">
        <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-2 overflow-x-auto pb-0.5">
          {scenarios.map((sc, i) => {
            const isCurrent = i === index;
            const prevAns = state.solvedScenarios[sc.id];
            const doneCorrect = prevAns === sc.correctOptionId;
            const inWrong = state.wrongScenarios.includes(sc.id);
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => handleSwitchCase(i)}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  isCurrent
                    ? isExMode
                      ? 'border-violet-300 bg-violet-50 text-violet-800'
                      : `${meta.accentBorder} ${meta.accentSoftBg} ${meta.accentText}`
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>{isExMode ? `EX 案例 ${i + 1}` : `实战案例 ${i + 1}`}</span>
                {doneCorrect && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
                {inWrong && <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setDirectoryOpen(true);
          }}
          className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-slate-50 cursor-pointer"
          title="打开案例目录快速跳转"
        >
          <List className="h-3.5 w-3.5" />
          <span>目录</span>
          <span className="text-[11px] font-semibold text-slate-400">
            {index + 1}/{scenarios.length}
          </span>
        </button>
      </div>

      {/* Main Scenario Card */}
      <div
        className={`rounded-3xl border bg-white p-5 shadow-xs md:p-6 ${
          isExMode ? 'border-violet-200/90' : 'border-slate-200/90'
        }`}
      >
        {/* Meta Row */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-lg px-2.5 py-0.5 text-[11px] font-semibold ${
                  isExMode
                    ? 'bg-violet-50 text-violet-700'
                    : `${meta.accentSoftBg} ${meta.accentText}`
                }`}
              >
                {current.category}
              </span>
              <DepthBadge depth={current.depth} />
              <span
                className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                  current.difficulty === 'EX硬核'
                    ? 'bg-violet-600 text-white'
                    : current.difficulty === '高压'
                    ? 'bg-rose-50 text-rose-700'
                    : current.difficulty === '实战'
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {current.difficulty}
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-900 md:text-lg">
              <FuriganaText text={current.title} showFurigana={showFuri} />
            </h2>
          </div>

          <button
            type="button"
            onClick={() => toggleFavorite(current.id)}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition cursor-pointer ${
              isFav
                ? 'border-amber-300 bg-amber-50 text-amber-600'
                : 'border-slate-200 bg-white text-slate-400 hover:bg-slate-50'
            }`}
            title="收藏案例"
          >
            <Bookmark className={`h-4 w-4 ${isFav ? 'fill-amber-400 text-amber-500' : ''}`} />
          </button>
        </div>

        {/* Scene Context */}
        <p className="mt-3 text-xs leading-relaxed text-slate-600 md:text-sm">
          {current.background}
        </p>

        {/* Live Quote Box */}
        <div className="mt-3.5 rounded-2xl border border-slate-200/80 bg-slate-50 p-4">
          <p className="text-[11px] font-bold tracking-wide text-slate-400">现场原话 / 单证摘录</p>
          <p className="mt-1.5 text-sm leading-relaxed font-semibold text-slate-900">
            “<FuriganaText text={current.promptQuote} showFurigana={showFuri} />”
          </p>
        </div>

        {/* Question */}
        <p className="mt-4 text-sm font-bold text-slate-900">{current.question}</p>

        {/* Shuffled Choices */}
        <div className="mt-3 space-y-2.5">
          {shuffledOptions.map((opt, optIdx) => {
            const visualLetter = VISUAL_LETTERS[optIdx] ?? opt.id;
            const isPicked = chosenId === opt.id;
            const isRightOption = opt.id === current.correctOptionId;

            let cardStyle =
              'border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/60';
            if (isAnswered) {
              if (isRightOption) {
                cardStyle = 'border-emerald-400 bg-emerald-50/70';
              } else if (isPicked && !isRightOption) {
                cardStyle = 'border-rose-300 bg-rose-50/70';
              } else {
                cardStyle = 'border-slate-100 bg-slate-50/40 opacity-65';
              }
            }

            return (
              <button
                key={opt.id}
                type="button"
                disabled={isAnswered}
                onClick={() => handleSelectOption(opt.id)}
                className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition ${
                  !isAnswered ? 'cursor-pointer' : 'cursor-default'
                } ${cardStyle}`}
              >
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                    isAnswered && isRightOption
                      ? 'bg-emerald-600 text-white'
                      : isAnswered && isPicked && !isRightOption
                      ? 'bg-rose-500 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {visualLetter}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-relaxed font-semibold text-slate-900">
                    <FuriganaText text={opt.label} showFurigana={showFuri} />
                  </p>
                  {opt.subtext && (
                    <p className="mt-0.5 text-xs text-slate-500">{opt.subtext}</p>
                  )}
                </div>
                {isAnswered && isRightOption && (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                )}
                {isAnswered && isPicked && !isRightOption && (
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
                )}
              </button>
            );
          })}
        </div>

        {/* Feedback, Depth, Pitfall & Gold Model Response */}
        {isAnswered && (
          <div className="mt-5 space-y-3 border-t border-slate-100 pt-5 animate-fade-up">
            <div
              className={`flex items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs font-bold ${
                isCorrect
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'bg-rose-50 text-rose-800'
              }`}
            >
              <span>
                {isCorrect
                  ? isExMode
                    ? '硬核 EX 过关！你的高阶应变已经达到一线专家水准。'
                    : '判断精准！这是高分专业应对方案。'
                  : `本题最佳答案为 ${displayedCorrectLetter}，已自动收录到你的错题本。`}
              </span>
              <button
                type="button"
                onClick={handleRetry}
                className="flex shrink-0 items-center gap-1 rounded-lg bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-white cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                重练
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-400">核心解析</p>
                <DepthBadge depth={current.depth} />
              </div>
              <p className="text-sm leading-relaxed text-slate-800">{current.explanation}</p>
            </div>

            <PitfallBox
              label={meta.pitfallLabel}
              text={current.pitfall}
              showFurigana={showFuri}
            />

            <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-500">推荐标准回复 / 考场示范话术</p>
                <button
                  type="button"
                  onClick={handleCopyModel}
                  className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {copiedModel ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      已复制
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      复制话术
                    </>
                  )}
                </button>
              </div>
              <p className="mt-2 text-sm leading-relaxed font-medium text-slate-900">
                <FuriganaText text={current.modelResponse} showFurigana={showFuri} />
              </p>
            </div>

            {scenarios.length > 1 && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => handleSwitchCase((index + 1) % scenarios.length)}
                  className={`rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-xs transition cursor-pointer ${
                    isExMode ? 'bg-violet-600 hover:bg-violet-700' : meta.accentBg
                  }`}
                >
                  {isExMode ? '挑战下一个 EX 案例 →' : '进入下一个实战案例 →'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Scenario Directory Modal (portaled to body to prevent transform containing-block clipping) */}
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
                  <h3 className="text-sm font-bold text-slate-900">
                    {isExMode ? 'Stage 4 EX 精进目录' : 'Stage 3 实战案例目录'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    已答对 {solvedCorrectCount}/{scenarios.length} 题 · 点击任意案例直达
                  </p>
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
                {scenarios.map((sc, i) => {
                  const isCurrent = i === index;
                  const doneCorrect = state.solvedScenarios[sc.id] === sc.correctOptionId;
                  const inWrong = state.wrongScenarios.includes(sc.id);
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => {
                        handleSwitchCase(i);
                        setDirectoryOpen(false);
                      }}
                      className={`flex w-full items-start justify-between gap-2.5 rounded-2xl border p-3 text-left transition cursor-pointer ${
                        isCurrent
                          ? isExMode
                            ? 'border-violet-300 bg-violet-50'
                            : `${meta.accentBorder} ${meta.accentSoftBg}`
                          : 'border-slate-200/80 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-bold text-slate-400">
                            #{String(i + 1).padStart(2, '0')}
                          </span>
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            {sc.category}
                          </span>
                          {isCurrent && (
                            <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                              当前
                            </span>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs font-bold text-slate-900">
                          <FuriganaText text={sc.title} showFurigana={showFuri} />
                        </p>
                      </div>
                      <div className="mt-0.5 shrink-0">
                        {doneCorrect && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                        {!doneCorrect && inWrong && (
                          <AlertTriangle className="h-4 w-4 text-amber-500" />
                        )}
                      </div>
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
