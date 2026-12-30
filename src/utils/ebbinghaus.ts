import type { EbbinghausRecord, ModuleId } from '../types/learning';

// Ebbinghaus spaced repetition intervals (in milliseconds)
// Stage 0 (fuzzy / wrong): 20 minutes
// Stage 1: 1 day, Stage 2: 2 days, Stage 3: 4 days, Stage 4: 7 days, Stage 5: 15 days
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

export const EBBINGHAUS_INTERVALS_MS = [
  20 * MINUTE,
  1 * DAY,
  2 * DAY,
  4 * DAY,
  7 * DAY,
  15 * DAY,
];

export const EBBINGHAUS_STAGE_LABELS = [
  '20分钟后',
  '第 1 天',
  '第 2 天',
  '第 4 天',
  '第 7 天',
  '第 15 天',
];

export function scheduleEbbinghaus(
  existing: EbbinghausRecord | undefined,
  itemId: string,
  itemType: 'flashcard' | 'scenario' | 'stage2_item',
  module: ModuleId,
  remembered: boolean,
  now = Date.now()
): EbbinghausRecord {
  const nextStage = remembered
    ? Math.min((existing ? existing.stageIndex + 1 : 1), EBBINGHAUS_INTERVALS_MS.length - 1)
    : 0;

  return {
    itemId,
    itemType,
    module,
    stageIndex: nextStage,
    lastReviewedAt: now,
    nextReviewAt: now + EBBINGHAUS_INTERVALS_MS[nextStage],
  };
}

export function isDueForReview(record: EbbinghausRecord, now = Date.now()): boolean {
  // Stage 0 items (fuzzy / wrong) are shown immediately in the review queue so users can reinforce them anytime
  if (record.stageIndex === 0) return true;
  return record.nextReviewAt <= now;
}

export function formatNextReviewLabel(record: EbbinghausRecord, now = Date.now()): string {
  if (record.stageIndex === 0) return '需尽快巩固';
  const diff = record.nextReviewAt - now;
  if (diff <= 0) return '今日已到期';
  const hours = Math.ceil(diff / (60 * MINUTE));
  if (hours < 24) return `${hours} 小时后复习`;
  const days = Math.ceil(diff / DAY);
  return `${days} 天后复习`;
}
