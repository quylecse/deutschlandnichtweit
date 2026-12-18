import type {
  InternalExerciseItem,
  InternalExerciseSet,
  ItemCheckResult,
  ItemStatus,
  PublicExerciseItem,
  SetCheckResult,
} from '../types/dsh.interface.js';

/**
 * Chuẩn hóa đáp án tiếng Đức khớp chính xác với hàm SQL public.ws_normalize_answer()
 * trong 220ws/wortschatz-data/sql/schema.sql:
 * lowercase → ä=ae, ö=oe, ü=ue, ß=ss → gộp khoảng trắng → chuẩn hóa dấu phẩy → bỏ dấu câu cuối câu.
 */
export function normalizeWortschatzAnswer(input: string): string {
  return String(input ?? '')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*/g, ', ')
    .replace(/[.!?]+\s*$/, '')
    .trim();
}

export function collectAcceptedAnswers(
  item: Pick<InternalExerciseItem, 'answer' | 'accepted'>,
): string[] {
  const seen = new Set<string>([item.answer, ...(item.accepted ?? [])]);
  return [...seen].filter(Boolean);
}

/**
 * Chấm điểm 1 câu hỏi (logic thuần, dùng thống nhất cho cả chấm từng câu và chấm cả bộ).
 */
export function gradeWortschatzItem(
  setId: string,
  item: Pick<
    InternalExerciseItem,
    'id' | 'answer' | 'accepted' | 'keywords' | 'explanation_vi'
  >,
  response: string,
): ItemCheckResult {
  const normalized = normalizeWortschatzAnswer(response);
  const targets = collectAcceptedAnswers(item).map(normalizeWortschatzAnswer);
  const accepted = item.accepted ?? [];
  const keywords = item.keywords ?? [];

  let status: ItemStatus = 'wrong';
  let hits = 0;

  if (normalized.length > 0 && targets.includes(normalized)) {
    status = 'correct';
  } else if (normalized.length > 0 && keywords.length > 0) {
    hits = keywords.filter((k) =>
      normalized.includes(normalizeWortschatzAnswer(k)),
    ).length;
    if (hits === keywords.length) {
      status = 'correct';
    } else if (hits > 0) {
      status = 'partial';
    }
  }

  return {
    item_id: item.id,
    set_id: setId,
    status,
    correct: status === 'correct',
    normalized_response: normalized,
    reference_answer: item.answer,
    accepted,
    keywords_matched: hits,
    explanation_vi: item.explanation_vi,
  };
}

/**
 * Chấm điểm toàn bộ một bộ bài tập.
 */
export function gradeWortschatzSet(
  set: Pick<InternalExerciseSet, 'id' | 'items'>,
  responses: Record<string, string>,
): SetCheckResult {
  const results = set.items.map((item) =>
    gradeWortschatzItem(set.id, item, responses[item.id] ?? ''),
  );
  const total = results.length;
  const correct = results.filter((r) => r.status === 'correct').length;
  const partial = results.filter((r) => r.status === 'partial').length;
  const wrong = total - correct - partial;
  const score = total === 0 ? 0 : Math.round((correct / total) * 1000) / 1000;
  const scorePercent = total === 0 ? 0 : Math.round((correct / total) * 100);

  return {
    set_id: set.id,
    total,
    correct,
    partial,
    wrong,
    score,
    scorePercent,
    results,
  };
}

/**
 * Loại bỏ tuyệt đối đáp án, từ khóa và giải thích trước khi gửi câu hỏi cho client.
 */
export function toPublicExerciseItem(
  item: InternalExerciseItem,
): PublicExerciseItem {
  return {
    id: item.id,
    order: item.order,
    prompt: item.prompt,
    options: Array.isArray(item.options) ? [...item.options] : [],
    hint: item.hint ?? null,
    tags: Array.isArray(item.tags) ? [...item.tags] : [],
    vocab_ids: Array.isArray(item.vocab_ids) ? [...item.vocab_ids] : [],
  };
}
