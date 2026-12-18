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

export interface PublicExerciseItem {
  id: string;
  order: number;
  prompt: string;
  options: string[];
  hint: string | null;
  tags: string[];
  vocab_ids: string[];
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

export const EXERCISE_TYPE_LABELS: Record<ExerciseType, string> = {
  mc_meaning: 'Trắc nghiệm nghĩa',
  mc_synonym: 'Từ đồng nghĩa',
  mc_antonym: 'Từ trái nghĩa',
  mc_cloze: 'Điền từ trắc nghiệm',
  cloze_typed: 'Điền từ tự luận',
  article_plural: 'Mạo từ & Số nhiều',
  verb_forms: 'Chia 3 dạng động từ',
  verb_preposition: 'Động từ + Giới từ',
  preposition_case: 'Giới từ & Cách',
  collocation_match: 'Cụm từ cố định',
  word_formation: 'Cấu tạo từ',
  confusable_choice: 'Phân biệt từ dễ nhầm',
  error_correction: 'Sửa lỗi sai',
  negation_rewrite: 'Viết lại câu phủ định',
  sentence_building: 'Xây dựng câu',
  translation_vi_de: 'Dịch Việt → Đức',
  sorting: 'Phân loại',
  dictation: 'Nghe chép chính tả',
};

export const POS_LABELS: Record<string, string> = {
  noun: 'Danh từ',
  verb: 'Động từ',
  adj: 'Tính từ',
  adv: 'Trạng từ',
  prep: 'Giới từ',
  phrase: 'Cụm từ',
  wordfamily: 'Họ từ',
  foreign: 'Từ ngoại lai',
};

/**
 * Rule 14: Frontend ánh xạ toàn bộ mã lỗi từ Backend sang thông báo tiếng Việt thân thiện.
 */
const DSH_ERROR_MESSAGES: Record<string, string> = {
  WS_CHAPTER_NOT_FOUND: 'Không tìm thấy chương học này trong bộ dữ liệu.',
  WS_SET_NOT_FOUND: 'Không tìm thấy bộ bài tập yêu cầu.',
  WS_ITEM_NOT_FOUND: 'Không tìm thấy câu hỏi cần chấm điểm.',
  WS_INVALID_ITEM_ID: 'Mã câu hỏi không hợp lệ.',
  WS_INVALID_RESPONSE: 'Câu trả lời gửi lên không hợp lệ.',
  WS_RESPONSE_TOO_LONG: 'Câu trả lời vượt quá độ dài tối đa cho phép (600 ký tự).',
  WS_INVALID_RESPONSES: 'Dữ liệu bài làm gửi lên không đúng định dạng.',
  WS_RATE_LIMIT_EXCEEDED:
    'Bạn thao tác chấm điểm quá nhanh. Vui lòng chờ vài phút rồi thử lại.',
  CANNOT_CONNECT_TO_SERVER:
    'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối và thử lại.',
  INTERNAL_SERVER_ERROR:
    'Hệ thống đang gặp sự cố tạm thời. Vui lòng thử lại sau ít phút.',
};

export function getDshErrorMessage(code?: string): string {
  if (!code) return DSH_ERROR_MESSAGES.INTERNAL_SERVER_ERROR;
  return (
    DSH_ERROR_MESSAGES[code] ||
    (code.startsWith('BACKEND_UNAVAILABLE')
      ? DSH_ERROR_MESSAGES.CANNOT_CONNECT_TO_SERVER
      : DSH_ERROR_MESSAGES.INTERNAL_SERVER_ERROR)
  );
}
