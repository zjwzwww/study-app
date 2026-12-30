export type ModuleId = 'jp-teaching' | 'en-trade' | 'en-freight';
export type StageId = 'stage1' | 'stage2' | 'stage3' | 'stage4';
export type StageNumber = 1 | 2 | 3 | 4;
export type DepthLevel = 'basic' | 'high_freq' | 'practical' | 'mastery';
export type MasteryStatus = 'unseen' | 'fuzzy' | 'mastered';
export type ThemeMode = 'light' | 'dark' | 'system';
export type JpStage1GroupId = 'k1' | 'k2' | 'grammar';
export type JpViewMode = 'all' | 'written' | 'interview';

export interface UserProfile {
  nickname: string;
  avatarDataUrl: string | null;
}

export interface RankTier {
  level: number;
  title: string;
  minXp: number;
}

export interface ModuleMeta {
  id: ModuleId;
  shortName: string;
  name: string;
  tagline: string;
  accentHex: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  accentSoftBg: string;
  pitfallLabel: string;
  mnemonicLabel: string;
  ranks: RankTier[];
}

export interface DepthMeta {
  label: string;
  enLabel: string;
  badgeClass: string;
}

export const DEPTH_META: Record<DepthLevel, DepthMeta> = {
  basic: {
    label: '基础夯实',
    enLabel: 'basic',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200/80',
  },
  high_freq: {
    label: '高频必考',
    enLabel: 'high_freq',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
  },
  practical: {
    label: '实战实用',
    enLabel: 'practical',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  },
  mastery: {
    label: 'EX 精进',
    enLabel: 'mastery',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200/80',
  },
};

export interface BaseLearningItem {
  id: string;
  module: ModuleId;
  stage: StageNumber;
  depth: DepthLevel;
  pitfall: string;
}

export interface FlashcardExample {
  text: string;
  translation: string;
  note?: string;
}

export interface FlashcardQuizOption {
  id: string;
  label: string;
}

export interface FlashcardChoiceQuiz {
  type: 'choice';
  question: string;
  options: (FlashcardQuizOption | string)[];
  answer: string;
  explanation: string;
}

export interface FlashcardJudgeQuiz {
  type: 'judge';
  question: string;
  answer: boolean | 'true' | 'false' | '正确' | '错误';
  explanation: string;
}

export type FlashcardQuiz = FlashcardChoiceQuiz | FlashcardJudgeQuiz;

export interface FlashcardItem extends BaseLearningItem {
  category: string;
  frontTitle: string;
  frontSubtitle?: string;
  difficulty: '核心' | '高频' | '进阶';
  coreLogic: string;
  mnemonic?: string;
  examples: FlashcardExample[];
  tags: string[];
  quiz?: FlashcardQuiz;
}

export interface WorkflowStep {
  stepNo: number;
  title: string;
  subtitle: string;
  keyAction: string;
  keyTerm?: string;
  tip: string;
}

export interface ScriptEntry {
  id: string;
  situation: string;
  expression: string;
  translation: string;
  usageTip: string;
}

export interface MockPromptCard {
  id: string;
  topic: string;
  level: string;
  durationMinutes: number;
  lessonType: string;
  targetGrammar: string;
  studentProfile: string;
  checkpoints: string[];
  defenseQuestion?: string;
}

export interface BuilderOption {
  id: string;
  title: string;
  content: string;
  note?: string;
}

export interface BuilderSection {
  id: string;
  label: string;
  options: BuilderOption[];
}

export interface WorkflowPracticalItem extends BaseLearningItem {
  kind: 'workflow';
  title: string;
  badge: string;
  summary: string;
  steps: WorkflowStep[];
}

export interface ScriptPracticalItem extends BaseLearningItem {
  kind: 'script';
  title: string;
  badge: string;
  summary: string;
  scripts: ScriptEntry[];
}

export interface MockDeckPracticalItem extends BaseLearningItem {
  kind: 'mock_deck';
  title: string;
  badge: string;
  summary: string;
  defaultMinutes: 5 | 10;
  allowDurationSwitch?: boolean;
  mockCards: MockPromptCard[];
}

export interface BuilderPracticalItem extends BaseLearningItem {
  kind: 'builder';
  title: string;
  badge: string;
  summary: string;
  outputHint: string;
  sections: BuilderSection[];
}

export type Stage2Item = WorkflowPracticalItem | ScriptPracticalItem;

export interface ScenarioOption {
  id: string;
  label: string;
  subtext?: string;
}

export interface ScenarioItem extends BaseLearningItem {
  kind?: 'scenario';
  category: string;
  title: string;
  difficulty: '标准' | '实战' | '高压' | 'EX硬核';
  background: string;
  promptQuote: string;
  question: string;
  options: ScenarioOption[];
  correctOptionId: string;
  explanation: string;
  modelResponse: string;
}

export type Stage3Item =
  | MockDeckPracticalItem
  | BuilderPracticalItem
  | (ScenarioItem & { kind: 'scenario' });

export type Stage4Item = ScenarioItem & { kind: 'scenario' };

export interface EbbinghausRecord {
  itemId: string;
  itemType: 'flashcard' | 'scenario' | 'stage2_item';
  module: ModuleId;
  stageIndex: number;
  nextReviewAt: number;
  lastReviewedAt: number;
}

export interface PersistedState {
  activeModule: ModuleId;
  activeStageByModule: Record<ModuleId, StageId>;
  xpByModule: Record<ModuleId, number>;
  flashcardMastery: Record<string, MasteryStatus>;
  stage2ItemMastery: Record<string, MasteryStatus>;
  completedPracticalIds: string[]; // Stage 2 & Stage 3 interactive tool completions
  favorites: string[];
  wrongScenarios: string[];
  solvedScenarios: Record<string, string>;
  ebbinghaus: Record<string, EbbinghausRecord>;
  mainlineClearedModules: ModuleId[];
  exClearedModules: ModuleId[];
  checkInDates: string[];
  dailyActionsByDate: Record<string, number>;
  soundMuted: boolean;
  showFurigana: boolean;
  themeMode: ThemeMode;
  profile: UserProfile;
  lastFlashcardIdByModule: Partial<Record<ModuleId, string>>;
  lastJpStage1Group: JpStage1GroupId;
  jpViewMode: JpViewMode;
  lastStage2GroupIdByModule: Partial<Record<ModuleId, string>>;
  lastScenarioIdByBucket: Record<string, string>;
}

export const MODULE_CONFIGS: Record<ModuleId, ModuleMeta> = {
  'jp-teaching': {
    id: 'jp-teaching',
    shortName: '高中日语教资',
    name: '高中日语教资',
    tagline: '科一科二必背 · 结构化问答 · 10分钟全日语试讲 · 答辩',
    accentHex: '#D94E41',
    accentBg: 'bg-[#D94E41]',
    accentText: 'text-[#C23E32]',
    accentBorder: 'border-[#F2CFCB]',
    accentSoftBg: 'bg-[#FDF3F2]',
    pitfallLabel: '考场失分雷区',
    mnemonicLabel: '备考速记口诀',
    ranks: [
      { level: 1, title: '教资萌新', minXp: 0 },
      { level: 2, title: '笔试稳过', minXp: 300 },
      { level: 3, title: '教案能手', minXp: 750 },
      { level: 4, title: '试讲达人', minXp: 1400 },
      { level: 5, title: '答辩稳控', minXp: 2200 },
      { level: 6, title: '持证高中日语名师', minXp: 3200 },
    ],
  },
  'en-trade': {
    id: 'en-trade',
    shortName: '英语外贸',
    name: '英语外贸',
    tagline: 'RFQ报价 · Incoterms · 谈判催单 · 风控审单',
    accentHex: '#1565C0',
    accentBg: 'bg-[#1565C0]',
    accentText: 'text-[#1255A3]',
    accentBorder: 'border-[#C8DDF5]',
    accentSoftBg: 'bg-[#F0F6FD]',
    pitfallLabel: '行业避雷提示',
    mnemonicLabel: '实战速记口诀',
    ranks: [
      { level: 1, title: '外贸新人', minXp: 0 },
      { level: 2, title: '跟单能手', minXp: 300 },
      { level: 3, title: '业务专员', minXp: 750 },
      { level: 4, title: '资深业务', minXp: 1400 },
      { level: 5, title: '谈判专家', minXp: 2200 },
      { level: 6, title: '大客户经理', minXp: 3200 },
    ],
  },
  'en-freight': {
    id: 'en-freight',
    shortName: '英语货代',
    name: '英语货代',
    tagline: '海空运单证 · 订舱提单 · 异常沟通 · 止损理赔',
    accentHex: '#0D7C66',
    accentBg: 'bg-[#0D7C66]',
    accentText: 'text-[#0A6654]',
    accentBorder: 'border-[#BFE5DC]',
    accentSoftBg: 'bg-[#EFF9F6]',
    pitfallLabel: 'OP 避雷红线',
    mnemonicLabel: '核单速记口诀',
    ranks: [
      { level: 1, title: '货代小白', minXp: 0 },
      { level: 2, title: '单证助理', minXp: 300 },
      { level: 3, title: '订舱专员', minXp: 750 },
      { level: 4, title: '资深操作', minXp: 1400 },
      { level: 5, title: '异常专家', minXp: 2200 },
      { level: 6, title: '资深OP', minXp: 3200 },
    ],
  },
};

export const MODULE_ORDER: ModuleId[] = ['jp-teaching', 'en-trade', 'en-freight'];

export const MAINLINE_STAGES: { id: StageId; num: 1 | 2 | 3; label: string; sub: string; weekHint: string }[] = [
  { id: 'stage1', num: 1, label: 'Stage 1', sub: '基础', weekHint: '第1周' },
  { id: 'stage2', num: 2, label: 'Stage 2', sub: '高频', weekHint: '第2周' },
  { id: 'stage3', num: 3, label: 'Stage 3', sub: '实用', weekHint: '第3周' },
];

export const EX_STAGE_META = {
  id: 'stage4' as StageId,
  num: 4 as const,
  label: 'EX',
  sub: '精进区',
};
