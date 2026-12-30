import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Check,
  Clock,
  Eye,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ALL_FLASHCARDS,
  ALL_SCENARIOS,
  ALL_STAGE2_SUBITEMS,
  MODULE_DATASETS,
  findFlashcardById,
  findScenarioById,
  findStage2SubItemById,
} from '../data/registry';
import { MODULE_CONFIGS } from '../types/learning';
import type { ModuleId, ScriptEntry, StageId } from '../types/learning';
import {
  EBBINGHAUS_STAGE_LABELS,
  formatNextReviewLabel,
} from '../utils/ebbinghaus';
import { soundEngine } from '../utils/sound';
import { FuriganaText } from './FuriganaText';

type ReviewTab = 'ebbinghaus' | 'wrong' | 'favorites';

interface ReviewDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const ReviewDrawer: React.FC<ReviewDrawerProps> = ({ open, onClose }) => {
  const {
    state,
    dueReviews,
    completeReviewItem,
    toggleFavorite,
    jumpToItem,
  } = useApp();

  const [tab, setTab] = useState<ReviewTab>('ebbinghaus');
  const [expandedIds, setExpandedIds] = useState<string[]>([]);

  const allScripts = useMemo(() => {
    const list: (ScriptEntry & { module: ModuleId })[] = [];
    (['jp-teaching', 'en-trade', 'en-freight'] as ModuleId[]).forEach((mod) => {
      for (const item of MODULE_DATASETS[mod].stage2) {
        if (item.kind === 'script') {
          for (const scr of item.scripts) {
            list.push({ ...scr, module: mod });
          }
        }
      }
    });
    return list;
  }, []);

  if (!open) return null;

  const fuzzyFlashcards = ALL_FLASHCARDS.filter(
    (c) => state.flashcardMastery[c.id] === 'fuzzy'
  );
  const fuzzyStage2Items = ALL_STAGE2_SUBITEMS.filter(
    (s) => state.stage2ItemMastery[s.id] === 'fuzzy'
  );
  const wrongScenarioItems = ALL_SCENARIOS.filter((s) =>
    state.wrongScenarios.includes(s.id)
  );
  const totalWrong =
    fuzzyFlashcards.length + fuzzyStage2Items.length + wrongScenarioItems.length;

  const favFlashcards = ALL_FLASHCARDS.filter((c) => state.favorites.includes(c.id));
  const favScripts = allScripts.filter((s) => state.favorites.includes(s.id));
  const favScenarios = ALL_SCENARIOS.filter((s) => state.favorites.includes(s.id));
  const totalFavs = favFlashcards.length + favScripts.length + favScenarios.length;

  const validScheduledCount = Object.values(state.ebbinghaus).filter((r) => {
    if (r.itemType === 'flashcard') return Boolean(findFlashcardById(r.itemId));
    if (r.itemType === 'stage2_item') return Boolean(findStage2SubItemById(r.itemId));
    return Boolean(findScenarioById(r.itemId));
  }).length;

  const toggleExpand = (id: string) => {
    soundEngine.playClick();
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-[2px] md:items-center md:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-[#F6F7F9] shadow-2xl animate-fade-up md:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 bg-white px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">复习与巩固工具箱</h2>
            <p className="text-xs text-slate-500">
              艾宾浩斯遗忘曲线提醒 · 错题本 · 跨赛道收藏夹
            </p>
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

        {/* Tab Strip */}
        <div className="grid grid-cols-3 gap-1.5 border-b border-slate-200/80 bg-white px-4 py-2.5">
          {(
            [
              {
                id: 'ebbinghaus',
                label: '艾宾浩斯复习',
                count: dueReviews.length,
                icon: <Clock className="h-3.5 w-3.5" />,
              },
              {
                id: 'wrong',
                label: '错题/模糊',
                count: totalWrong,
                icon: <AlertCircle className="h-3.5 w-3.5" />,
              },
              {
                id: 'favorites',
                label: '收藏夹',
                count: totalFavs,
                icon: <Bookmark className="h-3.5 w-3.5" />,
              },
            ] as {
              id: ReviewTab;
              label: string;
              count: number;
              icon: React.ReactNode;
            }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setTab(t.id);
              }}
              className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition cursor-pointer ${
                tab === t.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100/80 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                  tab === t.id
                    ? 'bg-white/20 text-white dark:bg-slate-900/15 dark:text-slate-900'
                    : 'bg-white text-slate-600'
                }`}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 pb-safe">
          {/* TAB 1: Ebbinghaus Review Queue */}
          {tab === 'ebbinghaus' && (
            <>
              <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 text-xs text-slate-600">
                复习节点按遗忘曲线自动排期：
                <span className="font-semibold text-slate-800">
                  {' '}
                  20分钟 → 第1天 → 第2天 → 第4天 → 第7天 → 第15天
                </span>
                。当前已纳管 <strong className="text-slate-900">{validScheduledCount}</strong> 项，
                今日待巩固 <strong className="text-rose-600">{dueReviews.length}</strong> 项。
              </div>

              {dueReviews.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                  <p className="text-sm font-bold text-slate-700">当前没有到期的复习项啦</p>
                  <p className="mt-1 text-xs text-slate-400">
                    在 Stage 1 / Stage 2 标记「模糊 / 已掌握」或在 Stage 3 / EX 做题后，会自动生成复习排期。
                  </p>
                </div>
              ) : (
                dueReviews.map((rec) => {
                  const meta = MODULE_CONFIGS[rec.module];
                  const isOpen = expandedIds.includes(rec.itemId);
                  const card =
                    rec.itemType === 'flashcard' ? findFlashcardById(rec.itemId) : undefined;
                  const stage2Sub =
                    rec.itemType === 'stage2_item'
                      ? findStage2SubItemById(rec.itemId)
                      : undefined;
                  const scenario =
                    rec.itemType === 'scenario' ? findScenarioById(rec.itemId) : undefined;

                  if (!card && !stage2Sub && !scenario) return null;

                  const showFuri = rec.module === 'jp-teaching' && state.showFurigana;
                  const displayTitle = card
                    ? card.frontTitle
                    : stage2Sub
                    ? stage2Sub.title
                    : scenario!.title;

                  return (
                    <div
                      key={rec.itemId}
                      className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${meta.accentSoftBg} ${meta.accentText}`}
                        >
                          {meta.shortName}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {card
                            ? 'Stage 1 闪卡'
                            : stage2Sub
                            ? `Stage 2 · ${stage2Sub.groupBadge}`
                            : scenario?.stage === 4
                            ? 'EX 精进案例'
                            : 'Stage 3 实战'}
                        </span>
                        <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-600">
                          {EBBINGHAUS_STAGE_LABELS[rec.stageIndex]} · {formatNextReviewLabel(rec)}
                        </span>
                      </div>

                      <p className="mt-2 text-sm font-bold text-slate-900">
                        <FuriganaText text={displayTitle} showFurigana={showFuri} />
                      </p>

                      {isOpen ? (
                        <div className="mt-2.5 space-y-2 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                          {card ? (
                            <>
                              <p>{card.coreLogic}</p>
                              {card.mnemonic && (
                                <p className={`font-semibold ${meta.accentText}`}>
                                  口诀：{card.mnemonic}
                                </p>
                              )}
                              <p className="font-semibold text-amber-800">
                                避雷：{card.pitfall}
                              </p>
                            </>
                          ) : stage2Sub ? (
                            <>
                              <p className="font-semibold text-slate-900">
                                <FuriganaText
                                  text={stage2Sub.content}
                                  showFurigana={showFuri}
                                />
                              </p>
                              {stage2Sub.subContent && (
                                <p className="text-slate-600">{stage2Sub.subContent}</p>
                              )}
                              <p className="font-semibold text-amber-800">
                                要点：{stage2Sub.tip}
                              </p>
                            </>
                          ) : (
                            <>
                              <p>{scenario!.explanation}</p>
                              <p className="font-semibold text-amber-800">
                                避雷：{scenario!.pitfall}
                              </p>
                            </>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleExpand(rec.itemId)}
                          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          查看解析与要点提示
                        </button>
                      )}

                      <div className="mt-3 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                        <button
                          type="button"
                          onClick={() => completeReviewItem(rec.itemId, false)}
                          className="flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          还模糊
                        </button>
                        <button
                          type="button"
                          onClick={() => completeReviewItem(rec.itemId, true)}
                          className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          记住了 (+12 XP)
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}

          {/* TAB 2: Wrong Book & Fuzzy Cards */}
          {tab === 'wrong' && (
            <>
              {totalWrong === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                  <p className="text-sm font-bold text-slate-700">错题本干干净净 ✨</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Stage 1 / Stage 2 标记为「模糊」的知识点，和 Stage 3 / EX 答错的案例都会自动归集到这里。
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {wrongScenarioItems.map((sc) => {
                    const meta = MODULE_CONFIGS[sc.module];
                    const targetStage: StageId = sc.stage === 4 ? 'stage4' : 'stage3';
                    return (
                      <div
                        key={sc.id}
                        className="rounded-2xl border border-slate-200/80 bg-white p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                              sc.stage === 4
                                ? 'bg-violet-50 text-violet-700'
                                : `${meta.accentSoftBg} ${meta.accentText}`
                            }`}
                          >
                            {meta.shortName} · {sc.stage === 4 ? 'EX 错题' : '实战错题'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              jumpToItem(sc.module, targetStage, sc.id);
                              onClose();
                            }}
                            className="text-xs font-semibold text-slate-600 underline hover:text-slate-900 cursor-pointer"
                          >
                            去重练 →
                          </button>
                        </div>
                        <p className="mt-2 text-sm font-bold text-slate-900">
                          <FuriganaText
                            text={sc.title}
                            showFurigana={sc.module === 'jp-teaching' && state.showFurigana}
                          />
                        </p>
                        <p className="mt-1 text-xs text-amber-800">避雷：{sc.pitfall}</p>
                      </div>
                    );
                  })}

                  {fuzzyFlashcards.map((card) => {
                    const meta = MODULE_CONFIGS[card.module];
                    return (
                      <div
                        key={card.id}
                        className="rounded-2xl border border-slate-200/80 bg-white p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${meta.accentSoftBg} ${meta.accentText}`}
                          >
                            {meta.shortName} · 模糊闪卡
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              jumpToItem(card.module, 'stage1', card.id);
                              onClose();
                            }}
                            className="text-xs font-semibold text-slate-600 underline hover:text-slate-900 cursor-pointer"
                          >
                            去巩固 →
                          </button>
                        </div>
                        <p className="mt-2 text-sm font-bold text-slate-900">
                          <FuriganaText
                            text={card.frontTitle}
                            showFurigana={card.module === 'jp-teaching' && state.showFurigana}
                          />
                        </p>
                        <p className="mt-1 text-xs text-slate-500">{card.coreLogic}</p>
                      </div>
                    );
                  })}

                  {fuzzyStage2Items.map((sub) => {
                    const meta = MODULE_CONFIGS[sub.module];
                    const showFuri = sub.module === 'jp-teaching' && state.showFurigana;
                    return (
                      <div
                        key={sub.id}
                        className="rounded-2xl border border-slate-200/80 bg-white p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${meta.accentSoftBg} ${meta.accentText}`}
                          >
                            {meta.shortName} · Stage 2 模糊 · {sub.groupBadge}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              jumpToItem(sub.module, 'stage2', `${sub.groupId}::${sub.id}`);
                              onClose();
                            }}
                            className="text-xs font-semibold text-slate-600 underline hover:text-slate-900 cursor-pointer"
                          >
                            去巩固 →
                          </button>
                        </div>
                        <p className="mt-2 text-sm font-bold text-slate-900">
                          <FuriganaText text={sub.title} showFurigana={showFuri} />
                        </p>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                          <FuriganaText text={sub.content} showFurigana={showFuri} />
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* TAB 3: Favorites */}
          {tab === 'favorites' && (
            <>
              {totalFavs === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                  <p className="text-sm font-bold text-slate-700">还没有收藏内容</p>
                  <p className="mt-1 text-xs text-slate-400">
                    学习闪卡、高频话术或实战/EX 案例时点击书签图标，即可随手收藏。
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {favFlashcards.map((card) => {
                    const meta = MODULE_CONFIGS[card.module];
                    return (
                      <div
                        key={card.id}
                        className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4"
                      >
                        <div className="min-w-0">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${meta.accentSoftBg} ${meta.accentText}`}
                          >
                            {meta.shortName} · Stage 1 闪卡
                          </span>
                          <p className="mt-1.5 text-sm font-bold text-slate-900">
                            <FuriganaText
                              text={card.frontTitle}
                              showFurigana={card.module === 'jp-teaching' && state.showFurigana}
                            />
                          </p>
                          {card.mnemonic && (
                            <p className="mt-1 text-xs text-slate-500">{card.mnemonic}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleFavorite(card.id)}
                          className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-500 cursor-pointer"
                          title="移出收藏"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}

                  {favScripts.map((scr) => {
                    const meta = MODULE_CONFIGS[scr.module];
                    return (
                      <div
                        key={scr.id}
                        className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4"
                      >
                        <div className="min-w-0">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${meta.accentSoftBg} ${meta.accentText}`}
                          >
                            {meta.shortName} · 高频话术 · {scr.situation}
                          </span>
                          <p className="mt-1.5 text-sm font-semibold text-slate-900">
                            <FuriganaText
                              text={scr.expression}
                              showFurigana={scr.module === 'jp-teaching' && state.showFurigana}
                            />
                          </p>
                          <p className="mt-1 text-xs text-slate-500">{scr.translation}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleFavorite(scr.id)}
                          className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-500 cursor-pointer"
                          title="移出收藏"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}

                  {favScenarios.map((sc) => {
                    const meta = MODULE_CONFIGS[sc.module];
                    return (
                      <div
                        key={sc.id}
                        className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4"
                      >
                        <div className="min-w-0">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                              sc.stage === 4
                                ? 'bg-violet-50 text-violet-700'
                                : `${meta.accentSoftBg} ${meta.accentText}`
                            }`}
                          >
                            {meta.shortName} · {sc.stage === 4 ? 'EX 精进案例' : '实战案例'}
                          </span>
                          <p className="mt-1.5 text-sm font-bold text-slate-900">
                            <FuriganaText
                              text={sc.title}
                              showFurigana={sc.module === 'jp-teaching' && state.showFurigana}
                            />
                          </p>
                          <p className="mt-1 text-xs text-slate-500">{sc.pitfall}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleFavorite(sc.id)}
                          className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-500 cursor-pointer"
                          title="移出收藏"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
