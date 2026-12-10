export type ExamProfile =
  | 'frankfurt_5x25'
  | 'muenchen_3x25'
  | 'hannover_4x25'
  | 'leipzig_2x50'
  | 'practice';

export interface PracticeFilterSummary {
  totalExercises: number;
  topics: Array<{
    slug: string;
    nameDe: string;
    nameVi: string;
    count: number;
  }>;
  difficulties: Array<{
    level: number;
    count: number;
  }>;
}

export type QuizLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type AttemptMode = 'exam' | 'practice';

export interface ExamSetTopicTag {
  slug: string;
  nameDe: string;
  nameVi: string;
}

export interface ExamSetSummary {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  profile: ExamProfile;
  profileLabel: string;
  targetSchools: string[];
  level: QuizLevel;
  difficulty: number;
  totalGaps: number;
  textCount: number;
  timeLimitMinutes: number;
  passThresholdPercent: number;
  topics: ExamSetTopicTag[];
  userProgress: {
    attemptCount: number;
    bestScorePercent: number | null;
    lastScorePercent: number | null;
    lastPassed: boolean | null;
    lastAttemptAt: string | null;
  };
  community: {
    totalAttempts: number;
    averageScorePercent: number | null;
    averageDurationSeconds: number | null;
  };
}

export type ClientSegment =
  | { type: 'text'; value: string }
  | { type: 'gap'; order: number; prefix: string; hintLength: number };

export interface ClientExamText {
  textIndex: number;
  label: string;
  topicNameDe: string;
  topicNameVi: string;
  gapCount: number;
  segments: ClientSegment[];
}

export interface ExamStartResponse {
  set: Omit<ExamSetSummary, 'userProgress' | 'community'>;
  startedAt: string;
  watermark: string;
  nonce: string;
  payload: string;
}

export interface GapCheckResult {
  order: number;
  prefix: string;
  given: string;
  expected: string;
  word: string;
  correct: boolean;
}

export interface PracticeTextCheckResult {
  textIndex: number;
  totalGaps: number;
  correctGaps: number;
  scorePercent: number;
  rows: GapCheckResult[];
}

export interface TextGradeResult {
  textIndex: number;
  label: string;
  topicNameDe: string;
  topicNameVi: string;
  totalGaps: number;
  correctGaps: number;
  scorePercent: number;
  segments: Array<
    | { type: 'text'; value: string }
    | {
        type: 'gap';
        order: number;
        prefix: string;
        given: string;
        expected: string;
        word: string;
        correct: boolean;
      }
  >;
  rows: GapCheckResult[];
}

export interface ComparisonMetrics {
  passThresholdPercent: number;
  deltaFromPass: number;
  previousAttempt: {
    attemptId: string;
    scorePercent: number;
    durationSeconds: number;
    deltaScorePercent: number;
    deltaDurationSeconds: number;
    createdAt: string;
  } | null;
  personalBest: {
    scorePercent: number;
    isNewRecord: boolean;
  };
  community: {
    totalAttempts: number;
    averageScorePercent: number | null;
    averageDurationSeconds: number | null;
    percentile: number | null;
  };
}

export interface SubmitAttemptResponse {
  attemptId: string;
  examSetId: string;
  examSetTitle: string;
  examSetCode: string;
  examProfile: ExamProfile;
  mode: AttemptMode;
  totalGaps: number;
  correctGaps: number;
  wrongGaps: number;
  scorePercent: number;
  germanGrade: number;
  passed: boolean;
  durationSeconds: number;
  timeLimitSeconds: number;
  createdAt: string;
  comparison: ComparisonMetrics;
  textResults: TextGradeResult[];
}

export interface AttemptHistoryItem {
  id: string;
  examSetId: string;
  examSetCode: string;
  examSetTitle: string;
  examProfile: ExamProfile;
  mode: AttemptMode;
  totalGaps: number;
  correctGaps: number;
  scorePercent: number;
  germanGrade: number;
  passed: boolean;
  durationSeconds: number;
  timeLimitSeconds: number;
  createdAt: string;
}

export interface UserCtestOverview {
  totalAttempts: number;
  uniqueSetsCompleted: number;
  passRatePercent: number;
  averageScorePercent: number;
  bestGermanGrade: number | null;
  attempts: AttemptHistoryItem[];
}

export const CTEST_ERROR_MESSAGES: Record<string, string> = {
  UNAUTHORIZED: 'Bạn cần đăng nhập để truy cập phòng luyện thi C-Test.',
  INVALID_OR_EXPIRED_TOKEN:
    'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để tiếp tục.',
  EXAM_SET_NOT_FOUND: 'Không tìm thấy bộ đề này.',
  ATTEMPT_NOT_FOUND: 'Không tìm thấy lịch sử bài làm này.',
  NO_MATCHING_EXERCISES: 'Không có bài tập phù hợp với bộ lọc đã chọn.',
  PRACTICE_SESSION_EXPIRED: 'Phiên luyện tập đã hết hạn. Vui lòng tạo bài mới.',
  CTEST_RATE_LIMIT_EXCEEDED:
    'Bạn đã mở quá nhiều đề trong thời gian ngắn. Vui lòng chờ vài phút rồi thử lại.',
  CANNOT_CONNECT_TO_SERVER:
    'Không thể kết nối đến máy chủ luyện thi. Vui lòng thử lại sau.',
  INTERNAL_SERVER_ERROR: 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại.',
};

export function getCtestErrorMessage(code?: string): string {
  if (!code) return 'Đã xảy ra lỗi không xác định.';
  return CTEST_ERROR_MESSAGES[code] || `Lỗi: ${code}`;
}

/**
 * Giải mã payload đề thi đã mã hóa theo nonce trong bộ nhớ trình duyệt
 */
export function decodeExamPayload(
  nonce: string,
  payload: string,
): ClientExamText[] {
  const binary = atob(payload);
  const encBytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    encBytes[i] = binary.charCodeAt(i);
  }
  const keyBytes = new TextEncoder().encode(nonce);
  const decBytes = new Uint8Array(encBytes.length);
  for (let i = 0; i < encBytes.length; i++) {
    decBytes[i] = encBytes[i] ^ keyBytes[i % keyBytes.length];
  }
  const json = new TextDecoder().decode(decBytes);
  return JSON.parse(json) as ClientExamText[];
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
