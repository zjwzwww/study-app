import type {
  FlashcardItem,
  ModuleId,
  PersistedState,
  ScenarioItem,
  Stage2Item,
  Stage3Item,
  Stage4Item,
  StageId,
} from '../types/learning';

import jpStage1 from '../../data/jp-teaching/stage1.json';
import jpStage2 from '../../data/jp-teaching/stage2.json';
import jpStage3 from '../../data/jp-teaching/stage3.json';
import jpStage4 from '../../data/jp-teaching/stage4.json';

import tradeStage1 from '../../data/en-trade/stage1.json';
import tradeStage2 from '../../data/en-trade/stage2.json';
import tradeStage3 from '../../data/en-trade/stage3.json';
import tradeStage4 from '../../data/en-trade/stage4.json';

import freightStage1 from '../../data/en-freight/stage1.json';
import freightStage2 from '../../data/en-freight/stage2.json';
import freightStage3 from '../../data/en-freight/stage3.json';
import freightStage4 from '../../data/en-freight/stage4.json';

export interface ModuleDataset {
  stage1: FlashcardItem[];
  stage2: Stage2Item[];
  stage3: Stage3Item[];
  stage4: Stage4Item[];
}

export const MODULE_DATASETS: Record<ModuleId, ModuleDataset> = {
  'jp-teaching': {
    stage1: jpStage1 as FlashcardItem[],
    stage2: jpStage2 as Stage2Item[],
    stage3: jpStage3 as Stage3Item[],
    stage4: jpStage4 as Stage4Item[],
  },
  'en-trade': {
    stage1: tradeStage1 as FlashcardItem[],
    stage2: tradeStage2 as Stage2Item[],
    stage3: tradeStage3 as Stage3Item[],
    stage4: tradeStage4 as Stage4Item[],
  },
  'en-freight': {
    stage1: freightStage1 as FlashcardItem[],
    stage2: freightStage2 as Stage2Item[],
    stage3: freightStage3 as Stage3Item[],
    stage4: freightStage4 as Stage4Item[],
  },
};

export const ALL_FLASHCARDS: FlashcardItem[] = [
  ...MODULE_DATASETS['jp-teaching'].stage1,
  ...MODULE_DATASETS['en-trade'].stage1,
  ...MODULE_DATASETS['en-freight'].stage1,
];

function extractStage3Scenarios(items: Stage3Item[]): (ScenarioItem & { kind: 'scenario' })[] {
  return items.filter((it): it is ScenarioItem & { kind: 'scenario' } => it.kind === 'scenario');
}

export const ALL_SCENARIOS: ScenarioItem[] = [
  ...extractStage3Scenarios(MODULE_DATASETS['jp-teaching'].stage3),
  ...MODULE_DATASETS['jp-teaching'].stage4,
  ...extractStage3Scenarios(MODULE_DATASETS['en-trade'].stage3),
  ...MODULE_DATASETS['en-trade'].stage4,
  ...extractStage3Scenarios(MODULE_DATASETS['en-freight'].stage3),
  ...MODULE_DATASETS['en-freight'].stage4,
];

export function findFlashcardById(id: string): FlashcardItem | undefined {
  return ALL_FLASHCARDS.find((c) => c.id === id);
}

export function findScenarioById(id: string): ScenarioItem | undefined {
  return ALL_SCENARIOS.find((s) => s.id === id);
}

export interface Stage2SubItemLookup {
  id: string;
  module: ModuleId;
  groupId: string;
  groupBadge: string;
  kind: 'script' | 'workflow_step';
  title: string;
  content: string;
  subContent: string;
  tip: string;
}

export function getStage2SubItemIds(item: Stage2Item): string[] {
  if (item.kind === 'script') {
    return item.scripts.map((s) => s.id);
  }
  return item.steps.map((st) => `${item.id}#step-${st.stepNo}`);
}

export const ALL_STAGE2_SUBITEMS: Stage2SubItemLookup[] = (() => {
  const list: Stage2SubItemLookup[] = [];
  (['jp-teaching', 'en-trade', 'en-freight'] as ModuleId[]).forEach((mod) => {
    for (const group of MODULE_DATASETS[mod].stage2) {
      if (group.kind === 'script') {
        for (const sc of group.scripts) {
          list.push({
            id: sc.id,
            module: mod,
            groupId: group.id,
            groupBadge: group.badge,
            kind: 'script',
            title: sc.situation,
            content: sc.expression,
            subContent: sc.translation,
            tip: sc.usageTip,
          });
        }
      } else if (group.kind === 'workflow') {
        for (const st of group.steps) {
          list.push({
            id: `${group.id}#step-${st.stepNo}`,
            module: mod,
            groupId: group.id,
            groupBadge: group.badge,
            kind: 'workflow_step',
            title: `${String(st.stepNo).padStart(2, '0')} · ${st.title}`,
            content: st.keyAction,
            subContent: st.subtitle,
            tip: st.tip,
          });
        }
      }
    }
  });
  return list;
})();

export function findStage2SubItemById(id: string): Stage2SubItemLookup | undefined {
  return ALL_STAGE2_SUBITEMS.find((s) => s.id === id);
}

export function findStage2GroupById(moduleId: ModuleId, groupId: string): Stage2Item | undefined {
  return MODULE_DATASETS[moduleId].stage2.find((g) => g.id === groupId);
}

export interface SearchIndexItem {
  id: string;
  module: ModuleId;
  stageId: StageId;
  stageLabel: string;
  category: string;
  title: string;
  snippet: string;
  searchBlob: string;
  focusId: string;
}

export const GLOBAL_SEARCH_INDEX: SearchIndexItem[] = (() => {
  const list: SearchIndexItem[] = [];
  (['jp-teaching', 'en-trade', 'en-freight'] as ModuleId[]).forEach((mod) => {
    const ds = MODULE_DATASETS[mod];

    // Stage 1 Flashcards
    for (const c of ds.stage1) {
      list.push({
        id: `search-s1-${c.id}`,
        module: mod,
        stageId: 'stage1',
        stageLabel: 'Stage 1 闪卡',
        category: c.category,
        title: c.frontTitle,
        snippet: c.frontSubtitle || c.coreLogic,
        searchBlob: [
          c.frontTitle,
          c.frontSubtitle ?? '',
          c.category,
          c.coreLogic,
          c.mnemonic ?? '',
          c.pitfall,
          ...c.tags,
        ]
          .join(' ')
          .toLowerCase(),
        focusId: c.id,
      });
    }

    // Stage 2 Scripts & Workflow Steps
    for (const g of ds.stage2) {
      if (g.kind === 'script') {
        for (const sc of g.scripts) {
          list.push({
            id: `search-s2-${sc.id}`,
            module: mod,
            stageId: 'stage2',
            stageLabel: 'Stage 2 高频',
            category: g.badge,
            title: sc.situation,
            snippet: sc.expression,
            searchBlob: [g.title, g.badge, sc.situation, sc.expression, sc.translation, sc.usageTip]
              .join(' ')
              .toLowerCase(),
            focusId: `${g.id}::${sc.id}`,
          });
        }
      } else if (g.kind === 'workflow') {
        for (const st of g.steps) {
          const stepId = `${g.id}#step-${st.stepNo}`;
          list.push({
            id: `search-s2-${stepId}`,
            module: mod,
            stageId: 'stage2',
            stageLabel: 'Stage 2 SOP',
            category: g.badge,
            title: st.title,
            snippet: st.keyAction,
            searchBlob: [g.title, g.badge, st.title, st.subtitle, st.keyAction, st.keyTerm ?? '', st.tip]
              .join(' ')
              .toLowerCase(),
            focusId: `${g.id}::${stepId}`,
          });
        }
      }
    }

    // Stage 3 Mock Cards & Scenarios
    for (const item of ds.stage3) {
      if (item.kind === 'scenario') {
        list.push({
          id: `search-s3-${item.id}`,
          module: mod,
          stageId: 'stage3',
          stageLabel: 'Stage 3 实战',
          category: item.category,
          title: item.title,
          snippet: item.pitfall,
          searchBlob: [
            item.category,
            item.title,
            item.background,
            item.promptQuote,
            item.explanation,
            item.pitfall,
            item.modelResponse,
          ]
            .join(' ')
            .toLowerCase(),
          focusId: item.id,
        });
      } else if (item.kind === 'mock_deck') {
        for (const mc of item.mockCards) {
          list.push({
            id: `search-s3-mock-${mc.id}`,
            module: mod,
            stageId: 'stage3',
            stageLabel: 'Stage 3 试讲',
            category: mc.lessonType,
            title: mc.topic,
            snippet: mc.targetGrammar,
            searchBlob: [mc.topic, mc.level, mc.lessonType, mc.targetGrammar, ...mc.checkpoints]
              .join(' ')
              .toLowerCase(),
            focusId: `${item.id}::${mc.id}`,
          });
        }
      }
    }

    // Stage 4 EX Mastery
    for (const ex of ds.stage4) {
      list.push({
        id: `search-s4-${ex.id}`,
        module: mod,
        stageId: 'stage4',
        stageLabel: 'Stage 4 EX',
        category: ex.category,
        title: ex.title,
        snippet: ex.pitfall,
        searchBlob: [
          ex.category,
          ex.title,
          ex.background,
          ex.promptQuote,
          ex.explanation,
          ex.pitfall,
          ex.modelResponse,
        ]
          .join(' ')
          .toLowerCase(),
        focusId: ex.id,
      });
    }
  });
  return list;
})();

export function getStageProgress(
  moduleId: ModuleId,
  stageId: StageId,
  state: PersistedState
): { done: number; total: number; percent: number } {
  const ds = MODULE_DATASETS[moduleId];
  const practicalSet = new Set(state.completedPracticalIds);

  if (stageId === 'stage1') {
    const total = ds.stage1.length;
    const done = ds.stage1.filter((c) => state.flashcardMastery[c.id] === 'mastered').length;
    return { done, total, percent: total > 0 ? Math.round((done / total) * 100) : 0 };
  }

  if (stageId === 'stage2') {
    const total = ds.stage2.length;
    const done = ds.stage2.filter((it) => practicalSet.has(it.id)).length;
    return { done, total, percent: total > 0 ? Math.round((done / total) * 100) : 0 };
  }

  if (stageId === 'stage3') {
    const total = ds.stage3.length;
    const done = ds.stage3.filter((it) => {
      if (it.kind === 'scenario') {
        return state.solvedScenarios[it.id] === it.correctOptionId;
      }
      return practicalSet.has(it.id);
    }).length;
    return { done, total, percent: total > 0 ? Math.round((done / total) * 100) : 0 };
  }

  // Stage 4 (EX Mastery) — strictly independent
  const total = ds.stage4.length;
  const done = ds.stage4.filter(
    (sc) => state.solvedScenarios[sc.id] === sc.correctOptionId
  ).length;
  return { done, total, percent: total > 0 ? Math.round((done / total) * 100) : 0 };
}

/**
 * Computes Mainline completion (Stage 1 + Stage 2 + Stage 3 ONLY).
 * Stage 4 EX Mastery is intentionally excluded from Mainline 100%.
 */
export function getModuleMainlineStats(
  moduleId: ModuleId,
  state: PersistedState
): { done: number; total: number; percent: number; isCleared: boolean } {
  const s1 = getStageProgress(moduleId, 'stage1', state);
  const s2 = getStageProgress(moduleId, 'stage2', state);
  const s3 = getStageProgress(moduleId, 'stage3', state);
  const done = s1.done + s2.done + s3.done;
  const total = s1.total + s2.total + s3.total;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  const isCleared = total > 0 && done >= total;
  return { done, total, percent, isCleared };
}

/**
 * Computes Stage 4 EX Mastery progress independently from Mainline.
 */
export function getModuleExStats(
  moduleId: ModuleId,
  state: PersistedState
): { done: number; total: number; percent: number; isCleared: boolean } {
  const s4 = getStageProgress(moduleId, 'stage4', state);
  const isCleared = s4.total > 0 && s4.done >= s4.total;
  return { ...s4, isCleared };
}
