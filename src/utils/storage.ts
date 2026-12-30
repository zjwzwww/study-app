import { MODULE_CONFIGS } from '../types/learning';
import type {
  EbbinghausRecord,
  JpStage1GroupId,
  JpViewMode,
  MasteryStatus,
  ModuleId,
  PersistedState,
  RankTier,
  StageId,
  ThemeMode,
  UserProfile,
} from '../types/learning';

const STORAGE_KEY = 'dual_track_learning_state_v1';
const VALID_MODULES: ModuleId[] = ['jp-teaching', 'en-trade', 'en-freight'];
const VALID_STAGES: StageId[] = ['stage1', 'stage2', 'stage3', 'stage4'];
const VALID_THEMES: ThemeMode[] = ['light', 'dark', 'system'];
const VALID_MASTERY: MasteryStatus[] = ['unseen', 'fuzzy', 'mastered'];
const VALID_JP_S1_GROUPS: JpStage1GroupId[] = ['k1', 'k2', 'grammar'];
const VALID_JP_VIEW_MODES: JpViewMode[] = ['all', 'written', 'interview'];

export interface BackupEnvelope {
  app: 'dual-track-learning-app';
  schemaVersion: 2;
  exportedAt: string;
  data: PersistedState;
}

export function getTodayDateStr(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDefaultProfile(): UserProfile {
  return {
    nickname: '双赛道学习者',
    avatarDataUrl: null,
  };
}

export function getDefaultState(): PersistedState {
  return {
    activeModule: 'jp-teaching',
    activeStageByModule: {
      'jp-teaching': 'stage1',
      'en-trade': 'stage1',
      'en-freight': 'stage1',
    },
    xpByModule: {
      'jp-teaching': 0,
      'en-trade': 0,
      'en-freight': 0,
    },
    flashcardMastery: {},
    stage2ItemMastery: {},
    completedPracticalIds: [],
    favorites: [],
    wrongScenarios: [],
    solvedScenarios: {},
    ebbinghaus: {},
    mainlineClearedModules: [],
    exClearedModules: [],
    checkInDates: [],
    dailyActionsByDate: {},
    soundMuted: false,
    showFurigana: true,
    themeMode: 'system',
    profile: getDefaultProfile(),
    lastFlashcardIdByModule: {},
    lastJpStage1Group: 'k1',
    jpViewMode: 'all',
    lastStage2GroupIdByModule: {},
    lastScenarioIdByBucket: {},
  };
}

function sanitizeStage(value: unknown): StageId {
  return typeof value === 'string' && (VALID_STAGES as string[]).includes(value)
    ? (value as StageId)
    : 'stage1';
}

function sanitizeTheme(value: unknown): ThemeMode {
  return typeof value === 'string' && (VALID_THEMES as string[]).includes(value)
    ? (value as ThemeMode)
    : 'system';
}

function sanitizeModuleArray(value: unknown): ModuleId[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value.filter(
        (m): m is ModuleId => typeof m === 'string' && (VALID_MODULES as string[]).includes(m)
      )
    )
  );
}

function sanitizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.filter((x): x is string => typeof x === 'string')));
}

function sanitizeProfile(value: unknown): UserProfile {
  const fallback = getDefaultProfile();
  if (!value || typeof value !== 'object') return fallback;
  const raw = value as Partial<UserProfile>;
  const nickname =
    typeof raw.nickname === 'string' && raw.nickname.trim().length > 0
      ? raw.nickname.trim().slice(0, 20)
      : fallback.nickname;
  const avatarDataUrl =
    typeof raw.avatarDataUrl === 'string' &&
    raw.avatarDataUrl.startsWith('data:image/') &&
    raw.avatarDataUrl.length <= 200 * 1024
      ? raw.avatarDataUrl
      : null;
  return { nickname, avatarDataUrl };
}

function sanitizeFlashcardMastery(value: unknown): Record<string, MasteryStatus> {
  if (!value || typeof value !== 'object') return {};
  const result: Record<string, MasteryStatus> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === 'string' && (VALID_MASTERY as string[]).includes(v)) {
      result[k] = v as MasteryStatus;
    }
  }
  return result;
}

function sanitizeSolvedScenarios(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object') return {};
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === 'string' && v.length > 0) {
      result[k] = v;
    }
  }
  return result;
}

function sanitizeDailyActions(value: unknown): Record<string, number> {
  if (!value || typeof value !== 'object') return {};
  const result: Record<string, number> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const n = Number(v);
    if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Number.isFinite(n) && n >= 0) {
      result[k] = Math.floor(n);
    }
  }
  return result;
}

function sanitizeJpStage1Group(value: unknown): JpStage1GroupId {
  return typeof value === 'string' && (VALID_JP_S1_GROUPS as string[]).includes(value)
    ? (value as JpStage1GroupId)
    : 'k1';
}

function sanitizeJpViewMode(value: unknown): JpViewMode {
  return typeof value === 'string' && (VALID_JP_VIEW_MODES as string[]).includes(value)
    ? (value as JpViewMode)
    : 'all';
}

function sanitizeStringMap(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object') return {};
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === 'string' && v.length > 0) {
      result[k] = v;
    }
  }
  return result;
}

function sanitizeModuleStringMap(value: unknown): Partial<Record<ModuleId, string>> {
  if (!value || typeof value !== 'object') return {};
  const result: Partial<Record<ModuleId, string>> = {};
  for (const mod of VALID_MODULES) {
    const v = (value as Record<string, unknown>)[mod];
    if (typeof v === 'string' && v.length > 0) {
      result[mod] = v;
    }
  }
  return result;
}

function sanitizeEbbinghaus(value: unknown): Record<string, EbbinghausRecord> {
  if (!value || typeof value !== 'object') return {};
  const result: Record<string, EbbinghausRecord> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (!v || typeof v !== 'object') continue;
    const rec = v as Partial<EbbinghausRecord>;
    if (
      typeof rec.itemId === 'string' &&
      (rec.itemType === 'flashcard' ||
        rec.itemType === 'scenario' ||
        rec.itemType === 'stage2_item') &&
      typeof rec.module === 'string' &&
      (VALID_MODULES as string[]).includes(rec.module) &&
      typeof rec.stageIndex === 'number' &&
      typeof rec.nextReviewAt === 'number' &&
      typeof rec.lastReviewedAt === 'number'
    ) {
      result[k] = {
        itemId: rec.itemId,
        itemType: rec.itemType,
        module: rec.module as ModuleId,
        stageIndex: Math.max(0, Math.min(5, Math.floor(rec.stageIndex))),
        nextReviewAt: rec.nextReviewAt,
        lastReviewedAt: rec.lastReviewedAt,
      };
    }
  }
  return result;
}

export function sanitizePersistedState(raw: unknown): PersistedState {
  const fallback = getDefaultState();
  if (!raw || typeof raw !== 'object') return fallback;
  const parsed = raw as Partial<PersistedState>;

  const activeModule: ModuleId =
    typeof parsed.activeModule === 'string' &&
    (VALID_MODULES as string[]).includes(parsed.activeModule)
      ? (parsed.activeModule as ModuleId)
      : fallback.activeModule;

  return {
    activeModule,
    activeStageByModule: {
      'jp-teaching': sanitizeStage(parsed.activeStageByModule?.['jp-teaching']),
      'en-trade': sanitizeStage(parsed.activeStageByModule?.['en-trade']),
      'en-freight': sanitizeStage(parsed.activeStageByModule?.['en-freight']),
    },
    xpByModule: {
      'jp-teaching': Math.max(0, Number(parsed.xpByModule?.['jp-teaching']) || 0),
      'en-trade': Math.max(0, Number(parsed.xpByModule?.['en-trade']) || 0),
      'en-freight': Math.max(0, Number(parsed.xpByModule?.['en-freight']) || 0),
    },
    flashcardMastery: sanitizeFlashcardMastery(parsed.flashcardMastery),
    stage2ItemMastery: sanitizeFlashcardMastery(parsed.stage2ItemMastery),
    completedPracticalIds: sanitizeStringArray(parsed.completedPracticalIds),
    favorites: sanitizeStringArray(parsed.favorites),
    wrongScenarios: sanitizeStringArray(parsed.wrongScenarios),
    solvedScenarios: sanitizeSolvedScenarios(parsed.solvedScenarios),
    ebbinghaus: sanitizeEbbinghaus(parsed.ebbinghaus),
    mainlineClearedModules: sanitizeModuleArray(parsed.mainlineClearedModules),
    exClearedModules: sanitizeModuleArray(parsed.exClearedModules),
    checkInDates: sanitizeStringArray(parsed.checkInDates).filter((d) =>
      /^\d{4}-\d{2}-\d{2}$/.test(d)
    ),
    dailyActionsByDate: sanitizeDailyActions(parsed.dailyActionsByDate),
    soundMuted: Boolean(parsed.soundMuted),
    showFurigana: parsed.showFurigana !== undefined ? Boolean(parsed.showFurigana) : true,
    themeMode: sanitizeTheme(parsed.themeMode),
    profile: sanitizeProfile(parsed.profile),
    lastFlashcardIdByModule: sanitizeModuleStringMap(parsed.lastFlashcardIdByModule),
    lastJpStage1Group: sanitizeJpStage1Group(parsed.lastJpStage1Group),
    jpViewMode: sanitizeJpViewMode(parsed.jpViewMode),
    lastStage2GroupIdByModule: sanitizeModuleStringMap(parsed.lastStage2GroupIdByModule),
    lastScenarioIdByBucket: sanitizeStringMap(parsed.lastScenarioIdByBucket),
  };
}

/**
 * Loads persisted state with strict backwards compatibility for earlier caches.
 */
export function loadPersistedState(): PersistedState {
  const fallback = getDefaultState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    return sanitizePersistedState(JSON.parse(raw));
  } catch {
    return fallback;
  }
}

export function savePersistedState(state: PersistedState): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearPersistedStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export function buildBackupJson(state: PersistedState): string {
  const envelope: BackupEnvelope = {
    app: 'dual-track-learning-app',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    data: state,
  };
  return JSON.stringify(envelope, null, 2);
}

export function parseBackupJson(rawText: string): {
  ok: true;
  state: PersistedState;
  exportedAt?: string;
} | {
  ok: false;
  error: string;
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, error: '备份内容为空，请先粘贴或选择备份文件' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: 'JSON 格式无效，请确认粘贴了完整的备份文本' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: '备份结构不合法，未识别到有效的学习进度数据' };
  }

  const obj = parsed as Record<string, unknown>;
  let payload: unknown = obj;
  let exportedAt: string | undefined;

  if (obj.app === 'dual-track-learning-app' && obj.data && typeof obj.data === 'object') {
    payload = obj.data;
    exportedAt = typeof obj.exportedAt === 'string' ? obj.exportedAt : undefined;
  } else {
    // Also accept raw PersistedState exports if it has recognizable keys
    const hasCoreKey =
      'xpByModule' in obj ||
      'flashcardMastery' in obj ||
      'solvedScenarios' in obj ||
      'checkInDates' in obj;
    if (!hasCoreKey) {
      return { ok: false, error: '该 JSON 不是本软件的进度备份文件' };
    }
  }

  return {
    ok: true,
    state: sanitizePersistedState(payload),
    exportedAt,
  };
}

export function getRankInfo(moduleId: ModuleId, xp: number): {
  current: RankTier;
  next: RankTier | null;
  progressPercent: number;
  xpToNext: number;
} {
  const tiers = MODULE_CONFIGS[moduleId].ranks;
  let current = tiers[0];
  let next: RankTier | null = tiers[1] ?? null;

  for (let i = 0; i < tiers.length; i++) {
    if (xp >= tiers[i].minXp) {
      current = tiers[i];
      next = tiers[i + 1] ?? null;
    }
  }

  if (!next) {
    return { current, next: null, progressPercent: 100, xpToNext: 0 };
  }

  const span = next.minXp - current.minXp;
  const gained = xp - current.minXp;
  const progressPercent = Math.min(100, Math.max(0, Math.round((gained / span) * 100)));
  return {
    current,
    next,
    progressPercent,
    xpToNext: Math.max(0, next.minXp - xp),
  };
}

export function calculateStreak(checkInDates: string[]): {
  currentStreak: number;
  longestStreak: number;
  checkedInToday: boolean;
} {
  const uniqueSet = new Set(checkInDates);
  const today = getTodayDateStr();
  const checkedInToday = uniqueSet.has(today);

  let currentStreak = 0;
  const cursor = new Date();
  if (!checkedInToday) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (uniqueSet.has(getTodayDateStr(cursor))) {
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  const sorted = Array.from(uniqueSet).sort();
  let longestStreak = 0;
  let run = 0;
  let prevTime: number | null = null;

  for (const dateStr of sorted) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const t = new Date(y, m - 1, d).getTime();
    if (prevTime !== null && Math.round((t - prevTime) / (24 * 60 * 60 * 1000)) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevTime = t;
  }

  return { currentStreak, longestStreak, checkedInToday };
}
