import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import type {
  FlashcardChoiceQuiz,
  FlashcardJudgeQuiz,
  FlashcardQuiz,
  FlashcardQuizOption,
  ModuleId,
} from '../types/learning';
import { MODULE_CONFIGS } from '../types/learning';
import { shuffleWithSeed, VISUAL_LETTERS } from '../utils/shuffle';
import { soundEngine } from '../utils/sound';
import { FuriganaText } from './FuriganaText';

interface FlashcardQuizBoxProps {
  cardId: string;
  moduleId: ModuleId;
  quiz: FlashcardQuiz;
  showFurigana: boolean;
  onWrongAnswer: () => void;
}

function normalizeChoiceOptions(quiz: FlashcardChoiceQuiz): {
  options: FlashcardQuizOption[];
  correctId: string;
} {
  const options: FlashcardQuizOption[] = quiz.options.map((opt, idx) => {
    if (typeof opt === 'string') {
      return { id: VISUAL_LETTERS[idx] ?? String(idx), label: opt };
    }
    return opt;
  });

  // Match answer by id first, then fallback to exact label match for flexible JSON authoring
  const byId = options.find((o) => o.id === quiz.answer);
  if (byId) return { options, correctId: byId.id };
  const byLabel = options.find((o) => o.label === quiz.answer);
  if (byLabel) return { options, correctId: byLabel.id };
  return { options, correctId: quiz.answer };
}

function normalizeJudgeAnswer(ans: FlashcardJudgeQuiz['answer']): boolean {
  if (typeof ans === 'boolean') return ans;
  const s = String(ans).trim().toLowerCase();
  return s === 'true' || s === '正确' || s === '对';
}

export const FlashcardQuizBox: React.FC<FlashcardQuizBoxProps> = ({
  cardId,
  moduleId,
  quiz,
  showFurigana,
  onWrongAnswer,
}) => {
  const meta = MODULE_CONFIGS[moduleId];
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState<string | boolean | null>(null);
  const [retrySalt, setRetrySalt] = useState(0);

  const normalizedChoice = useMemo(() => {
    if (quiz.type !== 'choice') return null;
    return normalizeChoiceOptions(quiz);
  }, [quiz]);

  const shuffledOptions = useMemo(() => {
    if (!normalizedChoice) return [];
    return shuffleWithSeed(
      normalizedChoice.options,
      `${cardId}#quiz#v${retrySalt}`
    );
  }, [normalizedChoice, cardId, retrySalt]);

  const judgeCorrect = useMemo(() => {
    if (quiz.type !== 'judge') return true;
    return normalizeJudgeAnswer(quiz.answer);
  }, [quiz]);

  const isAnswered = selected !== null;
  const isCorrect =
    quiz.type === 'choice'
      ? isAnswered && selected === normalizedChoice?.correctId
      : isAnswered && selected === judgeCorrect;

  const displayedCorrectLetter = useMemo(() => {
    if (quiz.type !== 'choice' || !normalizedChoice) return '';
    const idx = shuffledOptions.findIndex(
      (o) => o.id === normalizedChoice.correctId
    );
    return idx >= 0
      ? VISUAL_LETTERS[idx] ?? normalizedChoice.correctId
      : normalizedChoice.correctId;
  }, [quiz.type, normalizedChoice, shuffledOptions]);

  const handleToggleExpand = () => {
    soundEngine.playClick();
    setExpanded((prev) => !prev);
  };

  const handlePickChoice = (optId: string) => {
    if (isAnswered || !normalizedChoice) return;
    setSelected(optId);
    if (optId === normalizedChoice.correctId) {
      soundEngine.playCorrect();
    } else {
      onWrongAnswer();
    }
  };

  const handlePickJudge = (val: boolean) => {
    if (isAnswered) return;
    setSelected(val);
    if (val === judgeCorrect) {
      soundEngine.playCorrect();
    } else {
      onWrongAnswer();
    }
  };

  const handleRetry = () => {
    soundEngine.playClick();
    setSelected(null);
    setRetrySalt((s) => s + 1);
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5"
    >
      {/* Collapsible Trigger Header */}
      <button
        type="button"
        onClick={handleToggleExpand}
        className="flex w-full items-center justify-between gap-2 text-left cursor-pointer"
        aria-expanded={expanded}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-900">
            📝 随堂测一题
          </span>
          <span
            className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${meta.accentSoftBg} ${meta.accentText}`}
          >
            {quiz.type === 'choice' ? '单选 4选1' : '辨析判断'}
          </span>
          {isAnswered && (
            <span
              className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                isCorrect
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-rose-100 text-rose-700'
              }`}
            >
              {isCorrect ? '已答对 ✓' : '已错 · 已收错题本'}
            </span>
          )}
        </div>
        <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-slate-500">
          {expanded ? '收起' : '展开自测'}
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </span>
      </button>

      {/* Expandable Quiz Body */}
      {expanded && (
        <div className="mt-3 space-y-3 border-t border-slate-200/70 pt-3 animate-fade-up">
          <p className="text-xs leading-relaxed font-bold text-slate-900 sm:text-sm">
            <FuriganaText text={quiz.question} showFurigana={showFurigana} />
          </p>

          {/* Choice 4-option */}
          {quiz.type === 'choice' && (
            <div className="space-y-2">
              {shuffledOptions.map((opt, idx) => {
                const visualLetter = VISUAL_LETTERS[idx] ?? opt.id;
                const isPicked = selected === opt.id;
                const isRightOption = opt.id === normalizedChoice?.correctId;

                let style =
                  'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50';
                if (isAnswered) {
                  if (isRightOption) {
                    style = 'border-emerald-400 bg-emerald-50/80';
                  } else if (isPicked && !isRightOption) {
                    style = 'border-rose-300 bg-rose-50/80';
                  } else {
                    style = 'border-slate-200/70 bg-white/60 opacity-60';
                  }
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isAnswered}
                    onClick={() => handlePickChoice(opt.id)}
                    className={`flex w-full items-start gap-2.5 rounded-xl border p-2.5 text-left transition ${
                      isAnswered ? 'cursor-default' : 'cursor-pointer'
                    } ${style}`}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-bold ${
                        isAnswered && isRightOption
                          ? 'bg-emerald-600 text-white'
                          : isAnswered && isPicked && !isRightOption
                          ? 'bg-rose-500 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {visualLetter}
                    </span>
                    <span className="min-w-0 flex-1 text-xs leading-relaxed font-medium text-slate-800">
                      <FuriganaText text={opt.label} showFurigana={showFurigana} />
                    </span>
                    {isAnswered && isRightOption && (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    )}
                    {isAnswered && isPicked && !isRightOption && (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Judge True/False */}
          {quiz.type === 'judge' && (
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { val: true, label: '正确' },
                  { val: false, label: '错误' },
                ] as const
              ).map((item) => {
                const isPicked = selected === item.val;
                const isRightOption = item.val === judgeCorrect;

                let style =
                  'border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50';
                if (isAnswered) {
                  if (isRightOption) {
                    style = 'border-emerald-400 bg-emerald-50/80 text-emerald-800';
                  } else if (isPicked && !isRightOption) {
                    style = 'border-rose-300 bg-rose-50/80 text-rose-800';
                  } else {
                    style = 'border-slate-200/70 bg-white/60 text-slate-400 opacity-60';
                  }
                }

                return (
                  <button
                    key={String(item.val)}
                    type="button"
                    disabled={isAnswered}
                    onClick={() => handlePickJudge(item.val)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold transition ${
                      isAnswered ? 'cursor-default' : 'cursor-pointer'
                    } ${style}`}
                  >
                    {isAnswered && isRightOption && (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    )}
                    {isAnswered && isPicked && !isRightOption && (
                      <XCircle className="h-4 w-4 text-rose-500" />
                    )}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Instant Feedback + Scoring Explanation + Retry */}
          {isAnswered && (
            <div className="space-y-2 rounded-xl border border-slate-200/80 bg-white p-3 animate-fade-up">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-bold ${
                    isCorrect ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {isCorrect
                    ? '回答正确！采分点抓得很稳~'
                    : quiz.type === 'choice'
                    ? `答错啦，正确答案为 ${displayedCorrectLetter}（已自动收入错题/模糊与艾宾浩斯队列）`
                    : `答错啦，正确判断为「${judgeCorrect ? '正确' : '错误'}」（已自动收入错题/模糊与艾宾浩斯队列）`}
                </span>
                <button
                  type="button"
                  onClick={handleRetry}
                  className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  重练
                </button>
              </div>
              <p className="text-xs leading-relaxed text-slate-700">
                <strong className="text-slate-900">采分点解析：</strong>
                <FuriganaText text={quiz.explanation} showFurigana={showFurigana} />
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
