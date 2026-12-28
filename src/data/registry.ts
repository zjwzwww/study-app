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
