export type ExerciseType =
  | 'mc_meaning'
  | 'mc_synonym'
  | 'mc_antonym'
  | 'mc_cloze'
  | 'cloze_typed'
  | 'article_plural'
  | 'verb_forms'
  | 'verb_preposition'
  | 'preposition_case'
  | 'collocation_match'
  | 'word_formation'
  | 'confusable_choice'
  | 'error_correction'
  | 'negation_rewrite'
  | 'sentence_building'
  | 'translation_vi_de'
  | 'sorting'
  | 'dictation';

export type CefrLevel = 'A2' | 'B1' | 'B2' | 'C1';
export type ItemStatus = 'correct' | 'partial' | 'wrong';

export interface Section {
  id: string;
  title_de: string;
  title_vi: string;
  book_pages: number[];
}

export interface Chapter {
  id: string;
  roman: string;
  title_de: string;
  title_vi: string;
  level_range: string;
  book_pages: number[];
  focus_vi: string;
  sections: Section[];
}

export interface WordEntry {
  id: string;
  lemma: string;
  pos: string;
  level: CefrLevel;
  chapter: string;
  section: string;
  meaning_vi: string;
  article?: string;
  plural?: string;
  present?: string;
  preterite?: string;
  perfect?: string;
  reflexive?: boolean;
  constructions?: string[];
  synonyms?: string[];
  antonyms?: string[];
  related?: string[];
  derived_from?: string;
  note_vi?: string;
  example_de?: string;
  tags?: string[];
}

export interface PatternVariant {
  form: string;
  meaning_vi: string;
  example_de: string;
  note_vi?: string;
}

export interface ContrastSet {
  id: string;
  chapter: string;
  level: CefrLevel;
  title_de: string;
  title_vi: string;
  rule_vi: string;
  variants: PatternVariant[];
  vocab_ids?: string[];
}

export interface TheoryRuleBlock {
  kind: 'rule';
  title_vi: string;
  content_vi: string;
  formula_de?: string;
  examples_de?: string[];
}

export interface TheoryTableBlock {
  kind: 'table';
  title_vi: string;
  headers: string[];
  rows: string[][];
}

export interface TheoryTipBlock {
  kind: 'tip';
  title_vi: string;
  content_vi: string;
  examples_de?: string[];
}

export type TheoryBlock = TheoryRuleBlock | TheoryTableBlock | TheoryTipBlock;

export interface TheoryEntry {
  id: string;
  chapter: string;
  section?: string;
  level: CefrLevel;
  title_de: string;
  title_vi: string;
  summary_vi: string;
  blocks: TheoryBlock[];
  vocab_ids: string[];
  pattern_ids: string[];
}

export interface ExercisePair {
  left: string;
  right: string;
}

/** Dữ liệu nội bộ trên server — KHÔNG BAO GIỜ trả trực tiếp ra client trước khi chấm điểm */
export interface InternalExerciseItem {
  id: string;
  order: number;
  prompt: string;
  options?: string[];
  answer: string;
  accepted?: string[];
  keywords?: string[];
  pairs?: ExercisePair[];
  explanation_vi: string;
  hint?: string;
  tags?: string[];
  vocab_ids?: string[];
}

/** Dữ liệu công khai gửi cho client khi làm bài (đã loại bỏ answer/accepted/keywords/explanation_vi) */
export interface PublicExerciseItem {
  id: string;
  order: number;
  prompt: string;
  options: string[];
  hint: string | null;
  tags: string[];
  vocab_ids: string[];
}

export interface InternalExerciseSet {
  id: string;
  order: number;
  type: ExerciseType;
  chapter: string;
  level: CefrLevel;
  title_de: string;
  title_vi: string;
  instructions_de: string;
  instructions_vi: string;
  est_minutes: number;
  item_count: number;
  items: InternalExerciseItem[];
}

export interface ExerciseSetSummary {
  id: string;
  order: number;
  type: ExerciseType;
  chapter: string;
  chapterTitleVi: string;
  chapterRoman: string;
  level: CefrLevel;
  title_de: string;
  title_vi: string;
  instructions_de: string;
  instructions_vi: string;
  est_minutes: number;
  item_count: number;
  userProgress: {
    attemptedItems: number;
    correctItems: number;
    lastAttemptAt: string | null;
  };
}

export interface PublicExerciseSetDetail {
  id: string;
  order: number;
  type: ExerciseType;
  chapter: string;
  chapterTitleDe: string;
  chapterTitleVi: string;
  chapterRoman: string;
  level: CefrLevel;
  title_de: string;
  title_vi: string;
  instructions_de: string;
  instructions_vi: string;
  est_minutes: number;
  item_count: number;
  items: PublicExerciseItem[];
  prevSetId: string | null;
  nextSetId: string | null;
}

export interface ChapterSummary {
  id: string;
  roman: string;
  title_de: string;
  title_vi: string;
  level_range: string;
  focus_vi: string;
  sectionCount: number;
  theoryCount: number;
  vocabCount: number;
  patternCount: number;
  exerciseSetCount: number;
  itemCount: number;
  userProgress: {
    attemptedItems: number;
    correctItems: number;
    completionPercent: number;
  };
}

export interface ChapterDetailResponse {
  chapter: Chapter;
  theory: TheoryEntry[];
  patterns: ContrastSet[];
  vocabulary: WordEntry[];
  exerciseSets: ExerciseSetSummary[];
  prevChapter: { id: string; roman: string; title_vi: string } | null;
  nextChapter: { id: string; roman: string; title_vi: string } | null;
}

export interface DshOverviewResponse {
  stats: {
    chapters: number;
    sections: number;
    theory: number;
    vocabulary: number;
    patterns: number;
    exerciseSets: number;
    items: number;
  };
  userStats: {
    authenticated: boolean;
    attemptedItems: number;
    correctItems: number;
    accuracyPercent: number;
  };
  chapters: ChapterSummary[];
}

export interface ItemCheckResult {
  item_id: string;
  set_id: string;
  status: ItemStatus;
  correct: boolean;
  normalized_response: string;
  reference_answer: string;
  accepted: string[];
  keywords_matched: number;
  explanation_vi: string;
}

export interface SetCheckResult {
  set_id: string;
  total: number;
  correct: number;
  partial: number;
  wrong: number;
  score: number;
  scorePercent: number;
  results: ItemCheckResult[];
}

export interface UserAttemptRecord {
  id: string;
  user_id: string;
  item_id: string;
  response: string;
  status: ItemStatus;
  created_at: string;
}

export interface WortschatzDataset {
  chapters: Chapter[];
  vocabulary: WordEntry[];
  patterns: ContrastSet[];
  theory: TheoryEntry[];
  exerciseSets: InternalExerciseSet[];
}
