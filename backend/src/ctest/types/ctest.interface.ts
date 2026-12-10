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

export interface InternalGap {
  order: number;
  prefix: string;
  answer: string;
  word: string;
}

export interface InternalExercise {
  id: string;
  book: number;
  sourceNo: number;
  title: string;
  chapter: number;
  level: QuizLevel;
  difficulty: number;
  topicSlug: string;
  topicNameDe: string;
  topicNameVi: string;
  wordCount: number;
  gapCount: number;
  estMinutes: number;
  maskedBody: string;
  gaps: InternalGap[];
}

export interface InternalExamSet {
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
  exercises: InternalExercise[];
}

export interface ExamSetTopicTag {
  slug: string;
  nameDe: string;
  nameVi: string;
}

export interface ExamSetUserProgress {
  attemptCount: number;
  bestScorePercent: number | null;
  lastScorePercent: number | null;
  lastPassed: boolean | null;
  lastAttemptAt: string | null;
}

export interface ExamSetCommunitySummary {
  totalAttempts: number;
  averageScorePercent: number | null;
  averageDurationSeconds: number | null;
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
  userProgress: ExamSetUserProgress;
  community: ExamSetCommunitySummary;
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
  /** Obfuscated payload containing ClientExamText[] */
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
